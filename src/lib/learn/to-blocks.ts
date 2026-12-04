/**
 * A Learn level's program handed to the Blocks page (ADR 0022), to run on the real robot: the
 * Blocks page connects to the hub. The hand-over is an ordinary program file
 * (../blocks/program-file.ts) with the course robot, kept in this browser until the Blocks page
 * opens it or it is dismissed. Opening it there replaces the program open on that page, which its
 * Undo brings back.
 */
import {
  MAIN_TAB_NAME,
  PROGRAM_FILE_EXTENSION,
  cleanProgramName,
  parseProgramFile,
  serializeProgramFile,
  type ProgramPythonFile,
} from '../blocks/program-file';
import type { RobotProfile } from '../robots/profile';
import { levelById, levelNumber } from './course';
import type { Level } from './level';
import type { WorkspaceState } from './program';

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

/** "Learn 8-4 A and B work the claw"; a made level (ADR 0023) has no number: "Learn Go green". */
export const learnProgramName = (level: Level): string =>
  cleanProgramName(
    levelById(level.id) ? `Learn ${levelNumber(level)} ${level.title}` : `Learn ${level.title}`,
  );

/** The file name the Blocks page opens it as. */
export const fromLearnFileName = (handed: FromLearn): string =>
  `${handed.name}${PROGRAM_FILE_EXTENSION}`;

/** The hand-over for a level's program as it is now, with its Python and the course robot. */
export function fromLearnData(
  level: Level,
  state: WorkspaceState,
  robot: RobotProfile,
  python: readonly ProgramPythonFile[],
  savedAt: string,
): string {
  const name = learnProgramName(level);
  const text = serializeProgramFile({
    name,
    tabs: [{ name: MAIN_TAB_NAME, workspace: state }],
    savedBy: '',
    savedAt,
    robot,
    python,
  });
  return JSON.stringify({ from: 'learn', level: level.id, name, text } satisfies FromLearn);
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
  if (each.from !== 'learn' || typeof each.level !== 'string' || typeof each.text !== 'string') {
    return null;
  }
  if (each.text.length > MAX_TEXT) return null;
  const parsed = parseProgramFile(each.text, 'Learn');
  if (!parsed.ok) return null;
  return { from: 'learn', level: each.level, name: parsed.name, text: each.text };
}
