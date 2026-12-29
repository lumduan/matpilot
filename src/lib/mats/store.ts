/**
 * Mats kept in this browser (ADR 0016, D5), in IndexedDB: a WRO mat's PDF is about 9 MB and its
 * picture a few more, too much for localStorage. Two stores: `mats` holds each mat's description
 * (./mat.ts), `mat-files` its source file and its drawn picture. Nothing leaves the browser.
 *
 * Safari keeps no Blob in a private window ("Blobs are not supported in private browsing yet",
 * https://github.com/WebKit/WebKit/blob/50c57dd6cd0774563449fed4a0b8dd603a2c2109/Source/WebCore/bindings/js/SerializedScriptValue.cpp#L4733),
 * so no mat could be added there, not even the example. The same files are then kept as bytes.
 * Which it is must be asked first (`keepsBlobs`): a Blob refused in a transaction that also writes
 * something else leaves that transaction open for good, even when aborted, and every later one
 * waits behind it (tried in WebKit 27.2 on Linux, Playwright's build, 2026-12-27).
 */
import { MatError, matData, readMat, type Mat } from './mat';

const DB_NAME = 'matpilot';
const DB_VERSION = 1;
const MATS = 'mats';
const FILES = 'mat-files';

export interface MatFiles {
  /** The PDF or picture the mat was made from. */
  readonly source: Blob;
  /** The mat drawn at real size (PNG). */
  readonly picture: Blob;
}

/** The files as bytes with their types, for a browser that keeps no Blob. */
interface MatFileBytes {
  readonly source: ArrayBuffer;
  readonly sourceType: string;
  readonly picture: ArrayBuffer;
  readonly pictureType: string;
}

let opening: Promise<IDBDatabase> | null = null;
/** The database once it is open, for a save that cannot wait (a page being left). */
let opened: IDBDatabase | null = null;

function database(): Promise<IDBDatabase> {
  opening ??= new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(MATS)) db.createObjectStore(MATS, { keyPath: 'id' });
      if (!db.objectStoreNames.contains(FILES)) db.createObjectStore(FILES);
    };
    request.onsuccess = () => {
      opened = request.result;
      resolve(request.result);
    };
    request.onerror = () => {
      opening = null;
      reject(request.error ?? new MatError({ key: 'mats.error.noStorage' }));
    };
  });
  return opening;
}

function finish(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onerror = () =>
      reject(transaction.error ?? new MatError({ key: 'mats.error.notSaved' }));
    transaction.onabort = () =>
      reject(transaction.error ?? new MatError({ key: 'mats.error.noSpace' }));
  });
}

function result<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new MatError({ key: 'mats.error.notRead' }));
  });
}

/** Every mat's description, oldest first. */
export async function listMats(): Promise<Mat[]> {
  const db = await database();
  const all = await result(db.transaction(MATS, 'readonly').objectStore(MATS).getAll());
  return (all as unknown[]).map(readMat).filter((mat): mat is Mat => mat !== null);
}

let blobsKept: Promise<boolean> | null = null;

/** Whether this browser keeps a Blob: a tiny one, alone in a transaction that is always undone. */
function keepsBlobs(db: IDBDatabase): Promise<boolean> {
  blobsKept ??= new Promise((resolve) => {
    let kept = false;
    const transaction = db.transaction(FILES, 'readwrite');
    transaction.onabort = () => resolve(kept);
    const request = transaction.objectStore(FILES).put(new Blob(['?']), 'keeps-blobs');
    request.onsuccess = () => {
      kept = true;
      transaction.abort();
    };
    request.onerror = () => transaction.abort();
  });
  return blobsKept;
}

async function asBytes({ source, picture }: MatFiles): Promise<MatFileBytes> {
  return {
    source: await source.arrayBuffer(),
    sourceType: source.type,
    picture: await picture.arrayBuffer(),
    pictureType: picture.type,
  };
}

/**
 * Saves a mat's description, and its files when given. A description is written before this
 * returns, once the database is open, and committed without waiting for its requests' events: as a
 * page is left there is no time after.
 */
export async function saveMat(mat: Mat, files?: MatFiles): Promise<void> {
  const db = opened ?? (await database());
  // Made ready before the transaction opens: one left waiting closes by itself.
  const kept =
    files &&
    ((await keepsBlobs(db))
      ? { source: files.source, picture: files.picture }
      : await asBytes(files));
  const transaction = db.transaction([MATS, FILES], 'readwrite');
  transaction.objectStore(MATS).put(matData(mat));
  if (kept) transaction.objectStore(FILES).put(kept, mat.id);
  else transaction.commit();
  await finish(transaction);
}

const blobOf = (value: unknown, type: unknown): Blob | null => {
  if (value instanceof Blob) return value;
  if (!(value instanceof ArrayBuffer)) return null;
  return new Blob([value], { type: typeof type === 'string' ? type : '' });
};

export async function matFiles(id: string): Promise<MatFiles | null> {
  const db = await database();
  const value = (await result(db.transaction(FILES, 'readonly').objectStore(FILES).get(id))) as
    Partial<Record<keyof MatFileBytes, unknown>> | undefined;
  const source = blobOf(value?.source, value?.sourceType);
  const picture = blobOf(value?.picture, value?.pictureType);
  return source && picture ? { source, picture } : null;
}

export async function deleteMat(id: string): Promise<void> {
  const db = await database();
  const transaction = db.transaction([MATS, FILES], 'readwrite');
  transaction.objectStore(MATS).delete(id);
  transaction.objectStore(FILES).delete(id);
  await finish(transaction);
}
