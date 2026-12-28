import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Mat } from './mat';

const MAT: Mat = {
  id: 'm-1',
  name: 'Town',
  widthMm: 2362,
  heightMm: 1143,
  source: { kind: 'pdf', fileName: 'town.pdf', page: 1, pageCount: 1, sizeFrom: 'trim' },
  rulesId: null,
  areas: [],
  placement: null,
  lines: [],
  lineId: null,
  walls: true,
};

type Refuses = (value: unknown) => boolean;

interface FakeRequest {
  result?: unknown;
  onsuccess: (() => void) | null;
  onerror: (() => void) | null;
}

/**
 * As much of IndexedDB as the store uses, in memory. A value it refuses is met as WebKit 27.2 does
 * with a Blob in a private window: alone in its transaction it gives an error, and the transaction
 * ends when aborted; beside another write the transaction never ends, and nothing after it runs.
 */
function fakeIndexedDb(refuses: Refuses) {
  const stores = new Map<string, Map<string, unknown>>();
  const later = (run: () => void) => void setTimeout(run, 0);
  let stuck = false;
  const db = {
    objectStoreNames: { contains: (name: string) => stores.has(name) },
    createObjectStore: (name: string) => void stores.set(name, new Map()),
    transaction: () => {
      const writes: (() => void)[] = [];
      let ended = false;
      let refused = false;
      const transaction = {
        error: null as Error | null,
        oncomplete: null as (() => void) | null,
        onerror: null as (() => void) | null,
        onabort: null as (() => void) | null,
        commit: () => {
          for (const write of writes.splice(0)) write();
        },
        abort: () => {
          if (ended || stuck) return;
          ended = true;
          later(() => transaction.onabort?.());
        },
        objectStore: (name: string) => ({
          put: (value: unknown, key?: string) => {
            const request: FakeRequest = { onsuccess: null, onerror: null };
            const alone = writes.length === 0;
            writes.push(() => stores.get(name)?.set(key ?? (value as { id: string }).id, value));
            const no = refuses(value);
            refused ||= no;
            later(() => {
              if (stuck) return;
              if (no && !alone) stuck = true;
              if (!no) return request.onsuccess?.();
              transaction.error = new Error('Error preparing Blob/File data');
              request.onerror?.();
              transaction.onerror?.();
            });
            return request;
          },
          get: (key: string) => {
            const request: FakeRequest = {
              result: stores.get(name)?.get(key),
              onsuccess: null,
              onerror: null,
            };
            later(() => request.onsuccess?.());
            return request;
          },
        }),
      };
      later(() =>
        later(() => {
          if (ended || stuck || refused) return;
          ended = true;
          for (const write of writes) write();
          transaction.oncomplete?.();
        }),
      );
      return transaction;
    },
  };
  return {
    stores,
    open: () => {
      const request = {
        result: db,
        onupgradeneeded: () => undefined,
        onsuccess: () => undefined,
      };
      later(() => {
        request.onupgradeneeded();
        request.onsuccess();
      });
      return request;
    },
  };
}

const holdsBlob: Refuses = (value) =>
  value instanceof Blob ||
  Object.values(value as Record<string, unknown>).some((each) => each instanceof Blob);

async function storeWith(refuses: Refuses) {
  const fake = fakeIndexedDb(refuses);
  vi.stubGlobal('indexedDB', fake);
  return { fake, ...(await import('./store')) };
}

const FILES = {
  source: new Blob(['a pdf'], { type: 'application/pdf' }),
  picture: new Blob(['a picture'], { type: 'image/png' }),
};

describe('the mats kept in this browser', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.unstubAllGlobals();
  });

  it('keeps the files as they are where the browser can', async () => {
    const { fake, saveMat, matFiles } = await storeWith(() => false);
    await saveMat(MAT, FILES);
    expect(fake.stores.get('mat-files')?.get('m-1')).toEqual(FILES);
    expect(await matFiles('m-1')).toEqual(FILES);
  });

  it('leaves nothing behind from asking whether the browser keeps files', async () => {
    const { fake, saveMat } = await storeWith(() => false);
    await saveMat(MAT, FILES);
    expect([...fake.stores.get('mat-files')!.keys()]).toEqual(['m-1']);
  });

  it('keeps them as bytes in a private Safari window, and gives the same files back', async () => {
    const { fake, saveMat, matFiles } = await storeWith(holdsBlob);
    await saveMat(MAT, FILES);
    expect(fake.stores.get('mats')?.has('m-1')).toBe(true);
    expect(holdsBlob(fake.stores.get('mat-files')?.get('m-1'))).toBe(false);
    const files = await matFiles('m-1');
    expect([files?.source.type, await files?.source.text()]).toEqual(['application/pdf', 'a pdf']);
    expect([files?.picture.type, await files?.picture.text()]).toEqual(['image/png', 'a picture']);
    await saveMat({ ...MAT, name: 'Town again' });
    expect(fake.stores.get('mats')?.get('m-1')).toMatchObject({ name: 'Town again' });
  });

  it('writes a change before the call returns: a page being left has no time after it', async () => {
    const { fake, saveMat } = await storeWith(() => false);
    await saveMat(MAT, FILES);
    void saveMat({ ...MAT, walls: false });
    expect(fake.stores.get('mats')?.get('m-1')).toMatchObject({ walls: false });
  });

  it('still says why when the browser keeps nothing at all', async () => {
    const { saveMat } = await storeWith(() => true);
    await expect(saveMat(MAT, FILES)).rejects.toThrow('Error preparing Blob/File data');
  });

  it('has no files for a mat it does not know', async () => {
    const { matFiles } = await storeWith(() => false);
    expect(await matFiles('m-2')).toBeNull();
  });
});
