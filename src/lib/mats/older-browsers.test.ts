import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { withResolvers } from './older-browsers';

describe('pdf.js in older browsers', () => {
  it('gives a promise that is settled from outside', async () => {
    const good = withResolvers<number>();
    good.resolve(7);
    await expect(good.promise).resolves.toBe(7);
    const bad = withResolvers<number>();
    bad.reject(new Error('no'));
    await expect(bad.promise).rejects.toThrow('no');
  });

  it('is the build for older browsers on the page and in the worker, after what it lacks', () => {
    for (const file of ['picture.ts', 'pdf-worker.ts']) {
      const code = readFileSync(`src/lib/mats/${file}`, 'utf8');
      const builds = [...code.matchAll(/(?:from|import\()\s*'(pdfjs-dist\/[^']+)'/g)];
      expect(
        builds.map(([, path]) => path!.startsWith('pdfjs-dist/legacy/build/')),
        file,
      ).toEqual([true]);
      const first = code.search(/import(?:\(| )'\.\/older-browsers'/);
      expect(first, file).toBeGreaterThan(0);
      expect(first, file).toBeLessThan(builds[0]!.index);
    }
  });
});
