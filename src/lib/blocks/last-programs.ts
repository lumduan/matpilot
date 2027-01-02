/**
 * The last programs of the Blocks page (ADR 0031, "the last programs on this computer"): the page
 * holds one program, and opening another, or Start over, took the one before it away for good once
 * the page was left. Now what was there is put on a shelf in this browser, and the Load window
 * shows it: a child who comes back to a computer that somebody else used finds their program.
 *
 * Only a program with something in it goes on the shelf, never the starter program or an empty page. It holds the
 * last few, each once; it gives its room away when the browser's storage is full (../storage/keep.ts),
 * since what the page shows now comes before what it showed once.
 */
import { readRobot, robotData, type RobotProfile } from '../robots/profile';
import {
  DEFAULT_PROGRAM_NAME,
  MAIN_TAB_NAME,
  MAX_TABS,
  cleanProgramName,
  type ProgramTabState,
} from './program-file';
import { programContents } from './starter';

export const LAST_PROGRAMS_KEY = 'matpilot.blocks.last.v1';
/** How many the shelf holds: what a class uses on one computer in a day or two. */
export const MAX_LAST = 12;
/** Of those, how many are the page's own program as it was when somebody came back to it. */
export const MAX_VISITS = 4;
/** The most letters the shelf takes of the few million a browser gives a site. */
export const MAX_LETTERS = 400_000;

export interface LastProgram {
  /** When it was put here, as an ISO 8601 time. */
  readonly at: string;
  readonly name: string;
  readonly tabs: readonly ProgramTabState[];
  readonly robot: RobotProfile | null;
  /** The page's own program as it was when somebody came to the page, not one that was replaced. */
  readonly visit: boolean;
}

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** A saved block, not a variable a block names: that is its id alone, or has a name too. */
const isBlock = (value: unknown) =>
  isObject(value) && typeof value.type === 'string' && !('name' in value);

/**
 * The program as text, less what a child does not see as another program: the blocks' ids (Blockly
 * gives new ones to blocks made again) and where a stack stands on the page.
 */
const blocksText = (tabs: readonly ProgramTabState[]) =>
  JSON.stringify(tabs, function (this: unknown, key, value: unknown) {
    return (key === 'id' || key === 'x' || key === 'y') && isBlock(this) ? undefined : value;
  });

/** A stack of thousands of blocks is too deep to be written as text so: it is then like no other. */
function sameBlocks(a: Pick<LastProgram, 'tabs'>, b: Pick<LastProgram, 'tabs'>): boolean {
  try {
    return blocksText(a.tabs) === blocksText(b.tabs);
  } catch {
    return false;
  }
}

/** The shelf as it is kept; anything unexpected in it is left out. */
export function readLast(text: string | null): LastProgram[] {
  let data: unknown;
  try {
    data = JSON.parse(text ?? '[]');
  } catch {
    return [];
  }
  if (!Array.isArray(data)) return [];
  return (data as unknown[])
    .flatMap((each): LastProgram[] => {
      if (!isObject(each) || !Array.isArray(each.tabs)) return [];
      const tabs = (each.tabs as unknown[]).filter(
        (tab): tab is ProgramTabState =>
          isObject(tab) && typeof tab.name === 'string' && isObject(tab.workspace),
      );
      if (tabs.length === 0 || tabs.length > MAX_TABS || tabs[0]!.name !== MAIN_TAB_NAME) return [];
      const at = typeof each.at === 'string' && !Number.isNaN(Date.parse(each.at)) ? each.at : '';
      const name = typeof each.name === 'string' ? cleanProgramName(each.name) : '';
      return [
        {
          at,
          name: name || DEFAULT_PROGRAM_NAME,
          tabs: tabs.map(({ name: tab, workspace }) => ({ name: tab, workspace })),
          robot: readRobot(each.robot),
          visit: each.visit === true,
        },
      ];
    })
    .slice(0, MAX_LAST);
}

/** The shelf as text, for storage: the newest first, as many as the letters allow; one too long for
 * it takes no other's place. */
export function lastText(list: readonly LastProgram[], most = MAX_LETTERS): string {
  const parts: string[] = [];
  let letters = 2;
  for (const each of list) {
    const { robot, visit, ...rest } = each;
    const part = JSON.stringify({
      ...rest,
      ...(robot ? { robot: robotData(robot) } : {}),
      ...(visit ? { visit } : {}),
    });
    if (letters + part.length + 1 > most) continue;
    parts.push(part);
    letters += part.length + 1;
  }
  return `[${parts.join(',')}]`;
}

/** The shelf with a program put on it: in front, once, and the oldest ones gone. */
export function withProgram(
  list: readonly LastProgram[],
  program: LastProgram,
): readonly LastProgram[] {
  if (programContents(program.tabs) !== 'own') return list;
  let visits = 0;
  return [program, ...list.filter((each) => !sameBlocks(each, program))]
    .filter((each) => !each.visit || (visits += 1) <= MAX_VISITS)
    .slice(0, MAX_LAST);
}

/** What the window shows: all but the program that is on the page now. */
export const lastBeside = (
  list: readonly LastProgram[],
  now: readonly ProgramTabState[],
): readonly LastProgram[] => list.filter((each) => !sameBlocks(each, { tabs: now }));

type Shelf = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
const browserShelf = (): Shelf => window.localStorage;

/** What is on the shelf in this browser; nothing where the browser keeps nothing. */
export function storedLast(storage: () => Shelf = browserShelf): LastProgram[] {
  try {
    return readLast(storage().getItem(LAST_PROGRAMS_KEY));
  } catch {
    return [];
  }
}

/**
 * Puts a program on the shelf of this browser. Where there is no room for all, the oldest go; where
 * there is none at all, nothing is kept, and nothing is said: the page shows the program it has,
 * and its own notice says when that one is not kept. It never throws: the page opens without it.
 */
export function putOnShelf(program: LastProgram, storage: () => Shelf = browserShelf): void {
  for (let most = MAX_LETTERS; most >= MAX_LETTERS / 16; most /= 2) {
    try {
      const text = lastText(withProgram(storedLast(storage), program), most);
      if (text !== '[]') storage().setItem(LAST_PROGRAMS_KEY, text);
      return;
    } catch {
      // Full, or turned off: fewer of them, then none.
    }
  }
}

/** Takes everything off the shelf; false when the browser would not. */
export function clearShelf(storage: () => Shelf = browserShelf): boolean {
  try {
    storage().removeItem(LAST_PROGRAMS_KEY);
    return true;
  } catch {
    return false;
  }
}
