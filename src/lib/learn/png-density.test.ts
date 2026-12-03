import { deflateSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { crc32, densityOf, withDensity } from './png-density';

const ascii = (text: string) => new Uint8Array([...text].map((c) => c.charCodeAt(0)));

function chunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length);
  const view = new DataView(out.buffer);
  view.setUint32(0, data.length);
  out.set(ascii(type), 4);
  out.set(data, 8);
  view.setUint32(8 + data.length, crc32(out.subarray(4, 8 + data.length)));
  return out;
}

/** A 1 × 1 red PNG, as an encoder writes one. */
function tinyPng(): Uint8Array {
  const ihdr = new Uint8Array(13);
  const view = new DataView(ihdr.buffer);
  view.setUint32(0, 1);
  view.setUint32(4, 1);
  ihdr.set([8, 2, 0, 0, 0], 8);
  const idat = deflateSync(Buffer.from([0, 255, 0, 0]));
  const parts = [
    new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', new Uint8Array(idat)),
    chunk('IEND', new Uint8Array(0)),
  ];
  const out = new Uint8Array(parts.reduce((sum, each) => sum + each.length, 0));
  let at = 0;
  for (const each of parts) {
    out.set(each, at);
    at += each.length;
  }
  return out;
}

/** Each chunk's type, checking its CRC. */
function chunkTypes(png: Uint8Array): string[] {
  const types: string[] = [];
  for (let at = 8; at < png.length;) {
    const view = new DataView(png.buffer, png.byteOffset);
    const length = view.getUint32(at);
    const type = String.fromCharCode(...png.subarray(at + 4, at + 8));
    expect(view.getUint32(at + 8 + length), type).toBe(
      crc32(png.subarray(at + 4, at + 8 + length)),
    );
    types.push(type);
    at += 12 + length;
  }
  return types;
}

describe('a PNG’s printed size', () => {
  it('uses the PNG CRC-32', () => {
    // The well-known CRC of the IEND chunk, which every PNG ends with.
    expect(crc32(ascii('IEND'))).toBe(0xae426082);
  });

  it('adds a pHYs chunk after IHDR, in pixels per metre', () => {
    const png = tinyPng();
    expect(densityOf(png)).toBeNull();
    const printed = withDensity(png, 4);
    expect(chunkTypes(printed)).toEqual(['IHDR', 'pHYs', 'IDAT', 'IEND']);
    expect(densityOf(printed)).toBe(4);
  });

  it('replaces a pHYs chunk already there', () => {
    const twice = withDensity(withDensity(tinyPng(), 2), 4);
    expect(chunkTypes(twice)).toEqual(['IHDR', 'pHYs', 'IDAT', 'IEND']);
    expect(densityOf(twice)).toBe(4);
  });

  it('refuses what is not a PNG', () => {
    expect(() => withDensity(new Uint8Array([1, 2, 3]), 4)).toThrow('This is not a PNG picture.');
  });
});
