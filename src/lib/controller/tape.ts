/**
 * A recorded controller (ADR 0022, unit 8): what a driver did with the Xbox controller, moment by
 * moment, played back to a program in the simulation in place of a real controller. Each moment
 * holds until the next one; the time counts from when the program connects the controller.
 *
 * The values are as Pybricks' XboxController gives them (cited in ../blocks/pybricks.ts): the
 * sticks' x and y from -100 to 100, y counted up; the triggers from 0 to 100; the pressed buttons
 * by their Button names.
 */
import { XBOX_BUTTONS, type XboxButtonName } from './xbox';

export interface ControllerMoment {
  /** When it starts, ms after the controller connects. */
  readonly atMs: number;
  /** The left stick, (x, y): x to the right, y up, each -100 to 100. Absent: let go (0, 0). */
  readonly left?: readonly [number, number];
  readonly right?: readonly [number, number];
  /** The left and right triggers, each 0 to 100. Absent: let go. */
  readonly triggers?: readonly [number, number];
  /** The buttons held down. Absent: none. */
  readonly buttons?: readonly XboxButtonName[];
  /** What the driver does, in words, for the level page. */
  readonly words: string;
}

export type ControllerTape = readonly ControllerMoment[];

export interface ControllerState {
  /** Left x, left y, right x, right y, left trigger, right trigger. */
  readonly values: readonly [number, number, number, number, number, number];
  readonly buttons: readonly XboxButtonName[];
}

const NEUTRAL: ControllerState = { values: [0, 0, 0, 0, 0, 0], buttons: [] };

/** The moment of the tape at `ms` after connecting: the last one that has started. */
export function momentAt(tape: ControllerTape, ms: number): ControllerMoment | null {
  let found: ControllerMoment | null = null;
  for (const moment of tape) {
    if (moment.atMs <= ms) found = moment;
    else break;
  }
  return found;
}

/** The controller as a program reads it at `ms` after connecting. */
export function stateAt(tape: ControllerTape, ms: number): ControllerState {
  const moment = momentAt(tape, ms);
  if (!moment) return NEUTRAL;
  const left = moment.left ?? [0, 0];
  const right = moment.right ?? [0, 0];
  const triggers = moment.triggers ?? [0, 0];
  return {
    values: [left[0], left[1], right[0], right[1], triggers[0], triggers[1]],
    buttons: moment.buttons ?? [],
  };
}

/** Whether a tape is well made: moments in time order from 0, values in range, known buttons. */
export function tapeProblems(tape: ControllerTape): string[] {
  const problems: string[] = [];
  const known = new Set<string>(XBOX_BUTTONS.map((button) => button.python));
  if (tape[0]?.atMs !== 0) problems.push('the first moment is not at 0 ms');
  tape.forEach((moment, index) => {
    const at = `moment ${index + 1}`;
    if (index > 0 && moment.atMs <= tape[index - 1]!.atMs)
      problems.push(`${at} is not after the one before`);
    for (const stick of [moment.left, moment.right]) {
      if (stick && stick.some((value) => value < -100 || value > 100))
        problems.push(`${at}: a stick is past ±100`);
    }
    if (moment.triggers?.some((value) => value < 0 || value > 100))
      problems.push(`${at}: a trigger is outside 0 to 100`);
    for (const button of moment.buttons ?? []) {
      if (!known.has(button)) problems.push(`${at}: no button ${button}`);
    }
  });
  return problems;
}
