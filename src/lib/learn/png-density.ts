/**
 * A PNG's physical size: its pHYs chunk (pixels per metre), so a printer or a print shop prints
 * the mat picture at its real size. The chunk follows IHDR, as the PNG specification allows
 * (pHYs must come before the first IDAT). Its CRC is the PNG CRC-32 over the chunk's type and
 * data.
 */

const SIGNATURE = [137, 80, 78, 71, 13, 10, 26, 10];

let table: Uint32Array | null = null;
function crcTable(): Uint32Array {
  if (table) return table;
  table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
}

export function crc32(bytes: Uint8Array): number {
  const t = crcTable();
  let c = 0xffffffff;
  for (const byte of bytes) c = t[(c ^ byte) & 0xff]! ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

const isPng = (png: Uint8Array) => SIGNATURE.every((byte, i) => png[i] === byte);
const typeAt = (png: Uint8Array, at: number) =>
  String.fromCharCode(png[at + 4]!, png[at + 5]!, png[at + 6]!, png[at + 7]!);
const lengthAt = (png: Uint8Array, at: number) =>
  new DataView(png.buffer, png.byteOffset + at, 4).getUint32(0);

/** The PNG with its density set to `pixelsPerMm` (an existing pHYs chunk is replaced). */
export function withDensity(png: Uint8Array, pixelsPerMm: number): Uint8Array<ArrayBuffer> {
  if (!isPng(png) || typeAt(png, 8) !== 'IHDR') throw new Error('This is not a PNG picture.');
  const afterIhdr = 8 + 12 + lengthAt(png, 8);
  // Drop a pHYs chunk the encoder may have written.
  const chunks: Uint8Array[] = [];
  for (let at = afterIhdr; at < png.length;) {
    const end = at + 12 + lengthAt(png, at);
    if (typeAt(png, at) !== 'pHYs') chunks.push(png.subarray(at, end));
    at = end;
  }
  const perMetre = Math.round(pixelsPerMm * 1000);
  const chunk = new Uint8Array(21);
  const view = new DataView(chunk.buffer);
  view.setUint32(0, 9);
  chunk.set([0x70, 0x48, 0x59, 0x73], 4); // "pHYs"
  view.setUint32(8, perMetre);
  view.setUint32(12, perMetre);
  chunk[16] = 1; // the unit is the metre
  view.setUint32(17, crc32(chunk.subarray(4, 17)));
  const total = afterIhdr + chunk.length + chunks.reduce((sum, each) => sum + each.length, 0);
  const out = new Uint8Array(total);
  out.set(png.subarray(0, afterIhdr), 0);
  out.set(chunk, afterIhdr);
  let at = afterIhdr + chunk.length;
  for (const each of chunks) {
    out.set(each, at);
    at += each.length;
  }
  return out;
}

/** The density a PNG says, in pixels per mm, or null when it says none. */
export function densityOf(png: Uint8Array): number | null {
  if (!isPng(png)) return null;
  for (let at = 8; at < png.length;) {
    const length = lengthAt(png, at);
    if (typeAt(png, at) === 'pHYs' && png[at + 16] === 1) {
      return new DataView(png.buffer, png.byteOffset + at + 8, 4).getUint32(0) / 1000;
    }
    at += 12 + length;
  }
  return null;
}
