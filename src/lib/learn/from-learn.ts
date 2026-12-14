/**
 * A Learn level's program handed to the Blocks page (ADR 0022; the level page writes it, through
 * ./to-blocks.ts): the side that reads it. The Blocks and Mats pages import this module, which
 * does not load the course's 180 levels (the 2026-12-14 review, P2: they loaded all of them, with
 * their solutions and hints, only to name a program).
 */
import { PROGRAM_FILE_EXTENSION, parseProgramFile } from '../blocks/program-file';

export const FROM_LEARN_KEY = 'matpilot.blocks.fromLearn.v1';

/** A program file is at most this long (the Blocks page's own limit for a file is larger). */
const MAX_TEXT = 500_000;

export interface FromLearn {
  readonly from: 'learn';
  /** The level's id, e.g. "controller-4". */
  readonly level: string;
  /** The program's name, e.g. "Learn 8-4 A and B work the claw". */
  readonly name: string;
  /** The program file's text. */
  readonly text: string;
}

/** The file name the Blocks page opens it as. */
export const fromLearnFileName = (handed: FromLearn): string =>
  `${handed.name}${PROGRAM_FILE_EXTENSION}`;

/** The hand-over read back strictly: anything that is not a program file is refused. */
export function readFromLearn(raw: string | null): FromLearn | null {
  if (!raw || raw.length > MAX_TEXT * 2) return null;
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof data !== 'object' || data === null) return null;
  const each = data as Record<string, unknown>;
  if (each.from !== 'learn' || typeof each.level !== 'string' || typeof each.text !== 'string') {
    return null;
  }
  if (each.text.length > MAX_TEXT) return null;
  const parsed = parseProgramFile(each.text, 'Learn');
  if (!parsed.ok) return null;
  return { from: 'learn', level: each.level, name: parsed.name, text: each.text };
}
