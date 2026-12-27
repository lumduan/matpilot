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

/**
 * As much of IndexedDB as the store uses, in memory. A value it refuses aborts the whole
 * transaction, as Safari does with a Blob in a private window.
 */
function fakeIndexedDb(refuses: Refuses) {
  const stores = new Map<string, Map<string, unknown>>();
  const later = (run: () => void) => void setTimeout(run, 0);
  const db = {
    objectStoreNames: { contains: (name: string) => stores.has(name) },
    createObjectStore: (name: string) => void stores.set(name, new Map()),
    transaction: () => {
      const writes: (() => void)[] = [];
      let failed = false;
      const transaction = {
        error: null as Error | null,
        oncomplete: null as (() => void) | null,
        onerror: null as (() => void) | null,
        onabort: null as (() => void) | null,
        objectStore: (name: string) => ({
          put: (value: unknown, key?: string) => {
            if (refuses(value)) failed = true;
            writes.push(() => stores.get(name)?.set(key ?? (value as { id: string }).id, value));
          },
          get: (key: string) => {
            const request = { result: stores.get(name)?.get(key), onsuccess: () => undefined };
            later(() => request.onsuccess());
            return request;
          },
        }),
      };
      later(() => {
        if (failed) {
          transaction.error = new Error('Error preparing Blob/File data');
          transaction.onabort?.();
          return;
        }
        for (const write of writes) write();
        transaction.oncomplete?.();
      });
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

  it('keeps them as bytes in a private Safari window, and gives the same files back', async () => {
    const { fake, saveMat, matFiles } = await storeWith(holdsBlob);
    await saveMat(MAT, FILES);
    expect(fake.stores.get('mats')?.has('m-1')).toBe(true);
    expect(holdsBlob(fake.stores.get('mat-files')?.get('m-1'))).toBe(false);
    const files = await matFiles('m-1');
    expect([files?.source.type, await files?.source.text()]).toEqual(['application/pdf', 'a pdf']);
    expect([files?.picture.type, await files?.picture.text()]).toEqual(['image/png', 'a picture']);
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
