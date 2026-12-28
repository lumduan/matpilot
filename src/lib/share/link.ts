/**
 * A block program as a link (ADR 0042): the whole program stands in the address, after the `#`,
 * which a browser never sends to the site's host. Nothing is uploaded and nothing is kept
 * anywhere: the link is the program.
 *
 *     https://matpilot.org/blocks#share=1.<the program, packed>.z
 *
 * - `1` is the version of the packing (./pack.ts, ./words.ts). A page that meets a higher one
 *   asks for a reload.
 * - What is packed is an ordinary program file (../blocks/program-file.ts, ADR 0011) less what a
 *   friend does not need: the Python (made again from the blocks), who saved it and when, the
 *   notes on its robot, and the blocks' ids that nothing in the program names. A program file
 *   never has a robot's LEGO model, a key or a GitHub name.
 * - `.z` ends it, so a link always ends in a letter: some programs leave a `-` or `_` at the end
 *   out of a link they make of a text (GitHub Flavored Markdown, "Extended www autolink", leaves
 *   out a trailing `_`). Without the end the link was cut.
 *
 * What a link holds comes from anybody. `unpackProgram` gives back the text of a program file, no
 * more: the page opens it exactly as it opens a file, with the same checks (`parseProgramFile`,
 * ../blocks/upgrade.ts), and never runs it.
 */
import {
  parseProgramFile,
  refuse,
  type ProgramTabState,
  type Refusal,
} from '../blocks/program-file';
import { canPack, pack, unpack } from './pack';

/** Before the packed program, in the address. */
const KEY = '#share=';
const VERSION = 1;
const END = '.z';

export const SHARE_LIMITS = {
  /**
   * The packed program, in characters: with an address in front, the link stays under 4,000, so
   * it fits in one message (LINE's messages for programs take 5,000, WhatsApp's 4,096; Discord's
   * take 2,000, and say so). Measured: a stack of 1,000 moves, each another distance, takes 3,207.
   */
  packed: 3900,
  /** The program file it unpacks to, in characters: as much as Learn hands over (from-learn.ts). */
  text: 500_000,
} as const;

/**
 * The biggest QR code shown: 117 modules on a side, 1,273 characters. At 6 m from a picture 1.5 m
 * high, one module is then about two and a half pixels of a camera's picture, which is about as
 * small as a reader can use (ADR 0042, D6: worked out, not tried in a class).
 */
export const SHARE_QR_MAX_VERSION = 25;

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/**
 * The tabs without the block ids that nothing else in the program names: 20 random characters on
 * every block, which cannot be made shorter. Blockly gives a block without one a new id. A "define"
 * block keeps its own, by which the calls find it.
 */
export function leanTabs(tabs: readonly ProgramTabState[]): ProgramTabState[] {
  const lean = JSON.parse(JSON.stringify(tabs)) as ProgramTabState[];
  // A list, not recursion: a stack can be thousands of blocks long.
  const todo: unknown[] = lean.flatMap((tab) => {
    const { blocks } = tab.workspace as { blocks?: { blocks?: unknown } };
    return Array.isArray(blocks?.blocks) ? (blocks.blocks as unknown[]) : [];
  });
  const ids: [block: Record<string, unknown>, id: string][] = [];
  while (todo.length > 0) {
    const block = todo.pop();
    if (!isObject(block)) continue;
    if (typeof block.id === 'string') {
      ids.push([block, block.id]);
      delete block.id;
    }
    if (isObject(block.next)) todo.push(block.next.block, block.next.shadow);
    if (isObject(block.inputs)) {
      for (const input of Object.values(block.inputs)) {
        if (isObject(input)) todo.push(input.block, input.shadow);
      }
    }
  }
  const rest = JSON.stringify(lean);
  for (const [block, id] of ids) {
    if (rest.includes(JSON.stringify(id).slice(1, -1))) block.id = id;
  }
  return lean;
}

export type PackedProgram = { readonly ok: true; readonly packed: string } | Refusal;

/** A program file's text (`serializeProgramFile`) as the part of a link after `#share=`. */
export async function packProgram(fileText: string): Promise<PackedProgram> {
  if (!canPack()) return refuse({ key: 'share.oldBrowserMake' });
  let text: string;
  try {
    text = leanFile(fileText);
  } catch {
    // Thousands of blocks in one stack: JSON.stringify runs out of the call stack.
    return refuse({ key: 'share.tooBigLink' });
  }
  if (text.length > SHARE_LIMITS.text) return refuse({ key: 'share.tooBigLink' });
  const packed = await pack(text);
  if (packed.length > SHARE_LIMITS.packed) return refuse({ key: 'share.tooBigLink' });
  return { ok: true, packed: `${VERSION}.${packed}${END}` };
}

/** The program file as a link holds it: less what a friend does not need. */
function leanFile(fileText: string): string {
  const file = JSON.parse(fileText) as Record<string, unknown>;
  const robot = isObject(file.robot) ? { ...file.robot } : null;
  if (robot) delete robot.notes;
  // In the order the words table knows (./words.ts).
  return JSON.stringify({
    format: file.format,
    version: file.version,
    name: file.name,
    ...(robot ? { robot } : {}),
    tabs: leanTabs(file.tabs as ProgramTabState[]),
  });
}

/** The link: `page` is the Blocks page's address, without a `#`. */
export const shareLink = (page: string, packed: string): string => `${page}${KEY}${packed}`;

/** What stands in the address's `#…` for a shared program, or `null` when it is something else. */
export const sharedPart = (hash: string): string | null =>
  hash.startsWith(KEY) ? hash.slice(KEY.length) : null;

export type SharedProgram =
  /** `text`: a program file, for the editor to open with a file's checks. */
  { readonly ok: true; readonly name: string; readonly text: string } | Refusal;

/** The program in a link, or why it cannot be read. */
export async function unpackProgram(part: string): Promise<SharedProgram> {
  const [, version, rest] = /^(\d{1,6})\.(.*)$/s.exec(part) ?? [];
  if (version === undefined || rest === undefined) return refuse({ key: 'share.broken' });
  if (Number(version) > VERSION) return refuse({ key: 'files.newer' });
  if (Number(version) !== VERSION || !rest.endsWith(END)) return refuse({ key: 'share.broken' });
  if (rest.length - END.length > SHARE_LIMITS.packed) return refuse({ key: 'share.tooBigOpen' });
  const unpacked = await unpack(rest.slice(0, -END.length), SHARE_LIMITS.text);
  if (!unpacked.ok) {
    const said = { broken: 'share.broken', 'too-big': 'share.tooBigOpen' } as const;
    return refuse({
      key: unpacked.why === 'no-streams' ? 'share.oldBrowserOpen' : said[unpacked.why],
    });
  }
  const file = parseProgramFile(unpacked.text, '');
  if (!file.ok) {
    // "Made by a newer MatPilot" holds for a link too; the rest speaks of a damaged file.
    return file.said.key === 'files.newer' ? file : refuse({ key: 'share.broken' });
  }
  return { ok: true, name: file.name, text: unpacked.text };
}
