/**
 * A long text made short enough to stand in an address, and back (ADR 0042, D2): a words table
 * (./words.ts for a program, ./level-words.ts for a made level), then the browser's own
 * `CompressionStream`, then base64url, which holds only letters, digits, `-` and `_`, so no app
 * changes it on the way.
 *
 * The format is `deflate`, which is DEFLATE in its zlib wrapping (RFC 1950): the wrapping ends
 * with a checksum the browser verifies, so a text cut short or changed is refused, never read as
 * another program. Every browser MatPilot supports has it: Chrome and Edge 80, Safari 16.4,
 * Firefox 113 (MDN's browser-compat-data, api/CompressionStream.json).
 */

/** What a packed text can be refused for. */
export type Unreadable = 'broken' | 'too-big' | 'no-streams';

export type Unpacked =
  { readonly ok: true; readonly text: string } | { readonly ok: false; readonly why: Unreadable };

/** Whether this browser can pack and unpack. */
export const canPack = () =>
  typeof CompressionStream === 'function' && typeof DecompressionStream === 'function';

/**
 * The packed bytes go in this many at a time, and the next only when what came out was taken: 256
 * bytes unpack to at most about 264,000 (DEFLATE's most is 1032 to 1), so a text made to unpack
 * into something huge is stopped soon after the limit.
 */
const STEP = 256;

/** The bytes through a stream of the browser's, or `null` once more than `limit` come out. */
async function through(
  bytes: Uint8Array<ArrayBuffer>,
  stream: CompressionStream | DecompressionStream,
  limit: number,
): Promise<Uint8Array | null> {
  let at = 0;
  const source = new ReadableStream<Uint8Array<ArrayBuffer>>(
    {
      pull(controller) {
        if (at >= bytes.length) {
          controller.close();
          return;
        }
        controller.enqueue(bytes.slice(at, at + STEP));
        at += STEP;
      },
    },
    { highWaterMark: 0 },
  );
  const reader = source.pipeThrough(stream).getReader();
  const parts: Uint8Array[] = [];
  let length = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    length += value.length;
    if (length > limit) {
      // Nothing more is wanted: what the stream says about being stopped does not matter.
      reader.cancel().catch(() => undefined);
      return null;
    }
    parts.push(value);
  }
  const out = new Uint8Array(length);
  let place = 0;
  for (const part of parts) {
    out.set(part, place);
    place += part.length;
  }
  return out;
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(text: string): Uint8Array<ArrayBuffer> | null {
  if (!/^[\w-]+$/.test(text)) return null;
  try {
    const binary = atob(text.replace(/-/g, '+').replace(/_/g, '/'));
    return Uint8Array.from(binary, (character) => character.charCodeAt(0));
  } catch {
    return null;
  }
}

/**
 * JSON as it is packed with the table `table`, at most 32 pieces: `text` must hold none of U+0000
 * to U+001F, as `JSON.stringify` gives it.
 */
export async function pack(text: string, table: readonly string[]): Promise<string> {
  let short = text;
  table.forEach((word, i) => {
    short = short.replaceAll(word, String.fromCharCode(i));
  });
  const bytes = new TextEncoder().encode(short);
  const packed = await through(bytes, new CompressionStream('deflate'), Infinity);
  return toBase64Url(packed!);
}

/** The text back, unless it is damaged or would be longer than `limit` characters. */
export async function unpack(
  packed: string,
  limit: number,
  table: readonly string[],
): Promise<Unpacked> {
  if (!canPack()) return { ok: false, why: 'no-streams' };
  const bytes = fromBase64Url(packed);
  if (!bytes) return { ok: false, why: 'broken' };
  let short: string;
  try {
    // A character is at most three bytes of UTF-8 for each of its places in a JavaScript text.
    const out = await through(bytes, new DecompressionStream('deflate'), limit * 3);
    if (!out) return { ok: false, why: 'too-big' };
    short = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(out);
  } catch {
    return { ok: false, why: 'broken' };
  }
  // The words make it longer again: counted before any of it is made.
  let length = short.length;
  for (let i = 0; i < short.length; i += 1) {
    const word = table[short.charCodeAt(i)];
    if (word !== undefined) length += word.length - 1;
    if (length > limit) return { ok: false, why: 'too-big' };
  }
  return {
    ok: true,
    text: short.replace(/[\u0000-\u001f]/g, (character) => table[character.charCodeAt(0)] ?? ''),
  };
}
