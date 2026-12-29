/**
 * What stands in a shared link after its key (ADR 0042, D1), whatever it holds: a program
 * (./link.ts) or a level someone made (./level-link.ts).
 *
 *     1.<the text, packed>.z
 *
 * - `1` is the version of the packing (./pack.ts and the table of what is packed). A page that
 *   meets a higher one asks for a reload.
 * - `.z` ends it, so a link always ends in a letter: some programs leave a `-` or `_` at the end
 *   out of a link they make of a text (GitHub Flavored Markdown, "Extended www autolink", leaves
 *   out a trailing `_`). Without the end the link was cut.
 */
import { canPack, pack, unpack, type Unreadable } from './pack';

const VERSION = 1;
const END = '.z';

export const SHARE_LIMITS = {
  /**
   * The packed text, in characters: with an address in front, the link stays under 4,000, so
   * it fits in one message (LINE's messages for programs take 5,000, WhatsApp's 4,096; Discord's
   * take 2,000, and say so). Measured: a stack of 1,000 moves, each another distance, takes 3,207.
   */
  packed: 3900,
  /** The file it unpacks to, in characters: as much as Learn hands over (from-learn.ts). */
  text: 500_000,
} as const;

/**
 * The biggest QR code shown: 117 modules on a side, 1,273 characters. At 6 m from a picture 1.5 m
 * high, one module is then about two and a half pixels of a camera's picture, which is about as
 * small as a reader can use (ADR 0042, D6: worked out, not tried in a class).
 */
export const SHARE_QR_MAX_VERSION = 25;

export type PackedPart =
  | { readonly ok: true; readonly packed: string }
  | { readonly ok: false; readonly why: 'no-streams' | 'too-big' };

/**
 * What `text` makes, as the part of a link after its key. `text` is a function because making it
 * can fail: with thousands of blocks in one stack, JSON.stringify runs out of the call stack.
 */
export async function packPart(text: () => string, table: readonly string[]): Promise<PackedPart> {
  if (!canPack()) return { ok: false, why: 'no-streams' };
  let whole: string;
  try {
    whole = text();
  } catch {
    return { ok: false, why: 'too-big' };
  }
  if (whole.length > SHARE_LIMITS.text) return { ok: false, why: 'too-big' };
  const packed = await pack(whole, table);
  if (packed.length > SHARE_LIMITS.packed) return { ok: false, why: 'too-big' };
  return { ok: true, packed: `${VERSION}.${packed}${END}` };
}

export type UnpackedPart =
  | { readonly ok: true; readonly text: string }
  | { readonly ok: false; readonly why: Unreadable | 'newer' };

/** The text in the part of a link after its key, or why it cannot be read. */
export async function unpackPart(part: string, table: readonly string[]): Promise<UnpackedPart> {
  const [, version, rest] = /^(\d{1,6})\.(.*)$/s.exec(part) ?? [];
  if (version === undefined || rest === undefined) return { ok: false, why: 'broken' };
  if (Number(version) > VERSION) return { ok: false, why: 'newer' };
  if (Number(version) !== VERSION || !rest.endsWith(END)) return { ok: false, why: 'broken' };
  if (rest.length - END.length > SHARE_LIMITS.packed) return { ok: false, why: 'too-big' };
  return unpack(rest.slice(0, -END.length), SHARE_LIMITS.text, table);
}
