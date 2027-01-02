/**
 * What stands in a shared link after its key (ADR 0042, D1), whatever it holds: a program
 * (./link.ts), a level someone made (./level-link.ts) or a learner's stars (./stars-link.ts, which
 * pack themselves, and take only the version and the end from here).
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
   * take 2,000, and say so). Measured: a stack of 1,000 moves, each another distance, takes 3,207,
   * which is more blocks than a link may hold since 2027-01-02.
   */
  packed: 3900,
  /** The file it unpacks to, in characters: as much as Learn hands over (from-learn.ts). */
  text: 500_000,
  /**
   * The blocks of a program in all its tabs, with their values (../blocks/count-blocks.ts): as many as
   * a level someone made may have. The same blocks again and again pack so well that a link of a few
   * hundred characters held thousands, which froze the page that opened them, and again at each visit
   * (a review of 2027-01-02). A child's program has a few hundred at most.
   */
  blocks: 1500,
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
  return { ok: true, packed: wholePart(packed) };
}

/** What was packed, between its version and its end. */
export const wholePart = (packed: string): string => `${VERSION}.${packed}${END}`;

/** What stands between the version and the end, or why this page cannot read it. */
export function partInside(
  part: string,
):
  | { readonly ok: true; readonly packed: string }
  | { readonly ok: false; readonly why: 'broken' | 'newer' | 'too-big' } {
  const [, version, rest] = /^(\d{1,6})\.(.*)$/s.exec(part) ?? [];
  if (version === undefined || rest === undefined) return { ok: false, why: 'broken' };
  if (Number(version) > VERSION) return { ok: false, why: 'newer' };
  if (Number(version) !== VERSION || !rest.endsWith(END)) return { ok: false, why: 'broken' };
  if (rest.length - END.length > SHARE_LIMITS.packed) return { ok: false, why: 'too-big' };
  return { ok: true, packed: rest.slice(0, -END.length) };
}

export type UnpackedPart =
  | { readonly ok: true; readonly text: string }
  | { readonly ok: false; readonly why: Unreadable | 'newer' };

/** The text in the part of a link after its key, or why it cannot be read. */
export async function unpackPart(part: string, table: readonly string[]): Promise<UnpackedPart> {
  const inside = partInside(part);
  return inside.ok ? unpack(inside.packed, SHARE_LIMITS.text, table) : inside;
}
