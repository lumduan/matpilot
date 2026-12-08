/**
 * The marked copy of a block program (ADR 0028, "Step through a run", step 18a): the same Python
 * with a call before every statement block's code, `_mp_step(n, …)`, that only the simulation
 * runs. Each marker is a line of its own, so taking the marker lines out gives the plain Python
 * exactly (./step-marks.ts makes the copy, ./generator.ts checks this rule every time).
 *
 * This module imports nothing at run time, so the hub's upload (../pybricks/upload.ts) and the
 * page can use it without loading the block editor.
 */
import type { SteppedProgram } from './generator';

/**
 * The marker's name: a builtin that the simulation installs before main.py runs
 * (../sim/pybricks.ts, `_steps.py`). A name that starts with `_` can never be a block of your own
 * (./tabs.ts, `PYTHON_NAME`) or a variable (it is one of the generator's reserved words).
 */
export const STEP_CALL = '_mp_step';

/** What the hub's upload refuses (../pybricks/upload.ts): any program that contains it. */
const STEP_CALL_OPEN = `${STEP_CALL}(`;

/** A line that is only a marker call, indented as the code it stands before. */
const MARKER_LINE = /^[ \t]*_mp_step\(.*\)[ \t]*$/;

export const isStepMarkerLine = (line: string): boolean => MARKER_LINE.test(line);

/** `code` without its marker lines: for a file of the marked copy, the plain file. */
export function withoutStepMarkers(code: string): string {
  return code
    .split('\n')
    .filter((line) => !isStepMarkerLine(line))
    .join('\n');
}

/** Whether `code` contains `_mp_step(` anywhere: Python that must never be sent to a hub. */
export const hasStepMarkers = (code: string): boolean => code.includes(STEP_CALL_OPEN);

/** The 1-based line of the first `_mp_step(` in `code`, or `null` when there is none. */
export function firstStepMarkerLine(code: string): number | null {
  const at = code.indexOf(STEP_CALL_OPEN);
  return at < 0 ? null : code.slice(0, at).split('\n').length;
}

/**
 * The line in the plain file for a line of the marked file: what a run of the marked copy reports
 * (an error's line, ../sim/runner.ts `readTraceback`), as the Python view and the Mats page show
 * the plain file. A marker line maps to the line of the code it stands before. A file that is not
 * the program's (a file of the simulated `pybricks` package) keeps its line.
 */
export function plainLine(stepped: SteppedProgram, file: string, line: number): number {
  const marked = stepped.files.find((each) => each.name === file);
  if (!marked) return line;
  const lines = marked.code.split('\n');
  let markers = 0;
  for (let i = 0; i < Math.min(line - 1, lines.length); i += 1) {
    if (isStepMarkerLine(lines[i]!)) markers += 1;
  }
  return line - markers;
}
