/**
 * A Learn level's program handed to the Blocks page (ADR 0022; the level page writes it, through
 * ./to-blocks.ts): the side that reads it. The Blocks and Mats pages import this module, which
 * does not load the course's 180 levels (the 2026-12-14 review, P2: they loaded all of them, with
 * their solutions and hints, only to name a program).
 *
 * A backup restored on the Learn map hands its Blocks page program over the same way, when that
 * page has a program of its own (ADR 0031, D5): one place asks, and one Undo brings back.
 */
import {
  PROGRAM_FILE_EXTENSION,
  parseProgramFile,
  serializeProgramFile,
  type ProgramFile,
} from '../blocks/program-file';

export const FROM_LEARN_KEY = 'matpilot.blocks.fromLearn.v1';

/** A program file is at most this long (the Blocks page's own limit for a file is larger). */
const MAX_TEXT = 500_000;

export interface FromLearn {
  /** A Learn level's program, or the one in a backup restored on the Learn map. */
  readonly from: 'learn' | 'backup';
  /** The level's id, e.g. "controller-4"; empty for a backup's. */
  readonly level: string;
  /** The program's name, e.g. "Learn 8-4 A and B work the claw". */
  readonly name: string;
  /** The program file's text. */
  readonly text: string;
}

/** The file name the Blocks page opens it as. */
export const fromLearnFileName = (handed: FromLearn): string =>
  `${handed.name}${PROGRAM_FILE_EXTENSION}`;

/** The hand-over of a backup's program; null when it is longer than a hand-over may be. */
export function fromBackupData(file: ProgramFile): string | null {
  const text = serializeProgramFile({ ...file, python: [] });
  if (text.length > MAX_TEXT) return null;
  return JSON.stringify({ from: 'backup', level: '', name: file.name, text } satisfies FromLearn);
}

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
  const { from } = each;
  if (from !== 'learn' && from !== 'backup') return null;
  if (typeof each.level !== 'string' || typeof each.text !== 'string') return null;
  if (each.text.length > MAX_TEXT) return null;
  const parsed = parseProgramFile(each.text, 'Learn');
  if (!parsed.ok) return null;
  return { from, level: each.level, name: parsed.name, text: each.text };
}
