import { describe, expect, it, vi } from 'vitest';
import { builtFile, isGone, scriptsGone } from './renewed';

const HERE = 'https://matpilot.org';

describe('builtFile', () => {
  it('names a script or stylesheet of the build', () => {
    const src = `${HERE}/_next/static/chunks/1abc.js`;
    const href = `${HERE}/_next/static/chunks/2abc.css`;
    expect(builtFile({ tagName: 'SCRIPT', src }, HERE)).toBe(src);
    expect(builtFile({ tagName: 'LINK', href }, HERE)).toBe(href);
  });

  it('leaves everything else that fails alone', () => {
    expect(builtFile({ tagName: 'IMG', src: `${HERE}/_next/static/media/a.png` }, HERE)).toBeNull();
    expect(builtFile({ tagName: 'SCRIPT', src: `${HERE}/vendor/a.js` }, HERE)).toBeNull();
    expect(
      builtFile({ tagName: 'SCRIPT', src: 'https://other.example/_next/static/a.js' }, HERE),
    ).toBeNull();
    // An error thrown by a script has the window as its target.
    expect(builtFile({}, HERE)).toBeNull();
    expect(builtFile(null, HERE)).toBeNull();
  });
});

describe('isGone', () => {
  it('is true only when the host says the file is not there', async () => {
    const ask = vi.fn(async () => ({ status: 404 }));
    expect(await isGone('a', ask)).toBe(true);
    expect(ask).toHaveBeenCalledWith('a', { method: 'HEAD', cache: 'no-store' });
    expect(await isGone('a', async () => ({ status: 200 }))).toBe(false);
    expect(await isGone('a', async () => ({ status: 503 }))).toBe(false);
  });

  it('is false without the internet: the page’s own words are right then', async () => {
    expect(await isGone('a', () => Promise.reject(new TypeError('Failed to fetch')))).toBe(false);
  });
});

describe('scriptsGone', () => {
  const script = (path: string) => ({ tagName: 'SCRIPT', src: path && `${HERE}${path}` });

  it('asks for each of the build’s scripts once, and for no other', async () => {
    const gone = vi.fn(async () => false);
    const page = [
      '/_next/static/a.js',
      '',
      '/vendor/b.js',
      '/_next/static/c.js',
      '/_next/static/a.js',
    ];
    expect(await scriptsGone(page.map(script), HERE, gone)).toBe(false);
    expect(gone.mock.calls).toEqual([[`${HERE}/_next/static/a.js`], [`${HERE}/_next/static/c.js`]]);
  });

  it('is true when one of them is gone', async () => {
    const page = ['/_next/static/a.js', '/_next/static/c.js'].map(script);
    expect(await scriptsGone(page, HERE, async (address) => address.endsWith('c.js'))).toBe(true);
  });
});
