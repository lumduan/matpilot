/**
 * A Learn level's program handed to the Blocks page (ADR 0022), to run on the real robot: the
 * Blocks page connects to the hub. The hand-over is an ordinary program file
 * (../blocks/program-file.ts) with the course robot, kept in this browser until the Blocks page
 * opens it or it is dismissed. Opening it there replaces the program open on that page, which its
 * Undo brings back.
 *
 * This is the level page's side, which names the program by the level's number in the course.
 * The side that reads the hand-over, on the Blocks and Mats pages, is ./from-learn.ts, which does
 * not load the course (the 2026-12-14 review, P2).
 */
import {
  MAIN_TAB_NAME,
  cleanProgramName,
  serializeProgramFile,
  type ProgramPythonFile,
} from '../blocks/program-file';
import type { RobotProfile } from '../robots/profile';
import type { FromLearn } from './from-learn';
import type { Level } from './level';
import { unlocked, type WorkspaceState } from './program';
import { placeNumber } from './projects';

export { FROM_LEARN_KEY, fromLearnFileName, readFromLearn, type FromLearn } from './from-learn';

/**
 * "Learn 8-4 A and B work the claw", "Learn P1-2 Smooth steering" (a project's, ADR 0033); a
 * made level (ADR 0023) has no number: "Learn Go green".
 */
export const learnProgramName = (level: Level): string => {
  const number = placeNumber(level);
  return cleanProgramName(number ? `Learn ${number} ${level.title}` : `Learn ${level.title}`);
};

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
    // On the Blocks page every block is the child's own: a level's locked stack too.
    tabs: [{ name: MAIN_TAB_NAME, workspace: unlocked(state) }],
    savedBy: '',
    savedAt,
    robot,
    python,
  });
  return JSON.stringify({ from: 'learn', level: level.id, name, text } satisfies FromLearn);
}
