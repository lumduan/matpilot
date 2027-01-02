/**
 * A block program as a link (ADR 0042): the whole program stands in the address, after the `#`,
 * which a browser never sends to the site's host. Nothing is uploaded and nothing is kept
 * anywhere: the link is the program.
 *
 *     https://matpilot.org/blocks#share=1.<the program, packed>.z
 *
 * The version in front and the end mark are ./part.ts's. What is packed is an ordinary program file
 * (../blocks/program-file.ts, ADR 0011) less what a friend does not need: the Python (made again
 * from the blocks), who saved it and when, the notes on its robot, and the blocks' ids that nothing
 * in the program names. A program file never has a robot's LEGO model, a key or a GitHub name.
 *
 * What a link holds comes from anybody. `unpackProgram` gives back the text of a program file, no
 * more: the page opens it exactly as it opens a file, with the same checks (`parseProgramFile`,
 * ../blocks/upgrade.ts), and never runs it.
 */
import { countBlocks } from '../blocks/count-blocks';
import {
  parseProgramFile,
  refuse,
  type ProgramTabState,
  type Refusal,
} from '../blocks/program-file';
import { SHARE_LIMITS, packPart, unpackPart } from './part';
import { WORDS_1 } from './words';

/** Before the packed program, in the address. */
const KEY = '#share=';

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

const tooManyBlocks = (tabs: readonly ProgramTabState[]) =>
  countBlocks(tabs, SHARE_LIMITS.blocks) > SHARE_LIMITS.blocks;

export type PackedProgram = { readonly ok: true; readonly packed: string } | Refusal;

/** A program file's text (`serializeProgramFile`) as the part of a link after `#share=`. */
export async function packProgram(fileText: string): Promise<PackedProgram> {
  const made = await packPart(() => leanFile(fileText), WORDS_1);
  if (made.ok) return made;
  return refuse({ key: made.why === 'no-streams' ? 'share.oldBrowserMake' : 'share.tooBigLink' });
}

/** The program file as a link holds it: less what a friend does not need. */
function leanFile(fileText: string): string {
  const file = JSON.parse(fileText) as Record<string, unknown>;
  // A link that no page would open is not made (./part.ts takes a failure here as too big).
  if (tooManyBlocks(file.tabs as ProgramTabState[])) throw new Error('too many blocks for a link');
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
  const unpacked = await unpackPart(part, WORDS_1);
  if (!unpacked.ok) {
    const said = {
      broken: 'share.broken',
      newer: 'files.newer',
      'too-big': 'share.tooBigOpen',
      'no-streams': 'share.oldBrowserOpen',
    } as const;
    return refuse({ key: said[unpacked.why] });
  }
  const file = parseProgramFile(unpacked.text, '');
  if (!file.ok) {
    // "Made by a newer MatPilot" holds for a link too; the rest speaks of a damaged file.
    return file.said.key === 'files.newer' ? file : refuse({ key: 'share.broken' });
  }
  if (tooManyBlocks(file.tabs)) return refuse({ key: 'share.tooBigOpen' });
  return { ok: true, name: file.name, text: unpacked.text };
}
