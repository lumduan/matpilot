/**
 * What is still to be measured on a robot (the maintainer's ask of 2026-12-30: the Robots page as
 * pictures). A new robot starts with MatPilot's own numbers, which look measured and are not: each
 * of its lengths has a mark until a number was typed for it, or the mark was pressed because the
 * number is right as it is. A robot with no list (from a file, an example, a copy, or made before
 * there were marks) has no marks.
 *
 * Only the marks are kept here, by the robot's id, never in the robot: its file, its copy in a
 * program and how two robots are compared stay as they were.
 */
import { ROBOT_MEASURES, type RobotMeasure } from './measures';

/** For each robot made on the page: the lengths still to measure; none left is an empty list. */
export type ToMeasure = Readonly<Record<string, readonly RobotMeasure[]>>;

/** The marks as they were kept; anything that is not one is left out. */
export function readToMeasure(raw: string | null): ToMeasure {
  let data: unknown;
  try {
    data = JSON.parse(raw ?? '{}');
  } catch {
    return {};
  }
  if (typeof data !== 'object' || data === null || Array.isArray(data)) return {};
  return Object.fromEntries(
    Object.entries(data)
      .filter((entry): entry is [string, unknown[]] => Array.isArray(entry[1]))
      .map(([id, left]) => [id, ROBOT_MEASURES.filter((measure) => left.includes(measure))]),
  );
}

/** A new robot: everything is to be measured. */
export const startMeasuring = (marks: ToMeasure, id: string): ToMeasure => ({
  ...marks,
  [id]: ROBOT_MEASURES,
});

/** These lengths are measured, or (`done` false) are not after all. Another robot's marks stay. */
export function setMeasured(
  marks: ToMeasure,
  id: string,
  measures: readonly RobotMeasure[],
  done = true,
): ToMeasure {
  const left = marks[id];
  if (!left) return marks;
  const next = ROBOT_MEASURES.filter((each) =>
    measures.includes(each) ? !done : left.includes(each),
  );
  return next.length === left.length && next.every((each) => left.includes(each))
    ? marks
    : { ...marks, [id]: next };
}

/** The marks of the robots there are: a deleted robot's go with it. */
export const onlyFor = (marks: ToMeasure, ids: readonly string[]): ToMeasure =>
  Object.fromEntries(Object.entries(marks).filter(([id]) => ids.includes(id)));
