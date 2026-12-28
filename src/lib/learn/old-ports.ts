/**
 * Programs kept from before 2026-12-23, when the course robot's left colour sensor was on port C
 * and its right one on D (ADR 0022 D5, amended): they are changed as they are read, so a child's
 * program does what it did, with the same sensor under each block.
 *
 * A program says which ports it was made for: `robotPorts: 2` beside its blocks. Blockly's loader
 * reads only the parts of a saved workspace that it knows, so it passes this one over. One without
 * it is from before, and its colour sensors' C and D change places, once. It is written in the
 * program, not beside it, because a tab still open on the MatPilot of before drops whatever it
 * does not know around a program, and what that tab keeps is a program of before.
 */
import type { WorkspaceState } from './program';

/** The course robot's ports as they are now (./course-robot.ts COURSE_PORTS). */
export const ROBOT_PORTS = 2;

/** A program that says which ports of the course robot it was made for. */
export interface KeptProgram extends WorkspaceState {
  readonly robotPorts?: number;
}

/**
 * The fields that name a colour sensor's port, by block type. old-ports.test.ts asks the blocks
 * themselves, so a type missing here fails.
 */
export const COLOUR_PORT_FIELDS: Readonly<Record<string, readonly string[]>> = {
  mp_move_until: ['PORT'],
  mp_follow_line: ['PORT'],
  mp_follow_line_until: ['PORT', 'STOP_PORT'],
  mp_follow_between: ['LEFT_PORT', 'RIGHT_PORT'],
  mp_follow_between_until: ['LEFT_PORT', 'RIGHT_PORT'],
  mp_line_up: ['LEFT_PORT', 'RIGHT_PORT'],
  mp_sensor_color_is: ['PORT'],
  mp_sensor_color: ['PORT'],
  mp_sensor_reflection: ['PORT'],
  mp_setup_color_sensor: ['PORT'],
};

const OTHER_SIDE: Readonly<Record<string, string>> = { C: 'D', D: 'C' };

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** Every colour sensor's port in a saved program, given to `each`, whatever its shape. */
function colourPorts(
  state: unknown,
  each: (fields: Record<string, unknown>, name: string, port: 'C' | 'D') => void,
): void {
  const tops = isObject(state) && isObject(state.blocks) ? state.blocks.blocks : undefined;
  const left: unknown[] = Array.isArray(tops) ? [...tops] : [];
  while (left.length > 0) {
    const block = left.pop();
    if (!isObject(block)) continue;
    const type = typeof block.type === 'string' ? block.type : '';
    if (isObject(block.fields) && Object.hasOwn(COLOUR_PORT_FIELDS, type)) {
      for (const name of COLOUR_PORT_FIELDS[type]!) {
        const port = Object.hasOwn(block.fields, name) ? block.fields[name] : undefined;
        if (port === 'C' || port === 'D') each(block.fields, name, port);
      }
    }
    const under = isObject(block.inputs) ? Object.values(block.inputs) : [];
    for (const input of [...under, block.next]) {
      if (isObject(input)) left.push(input.block, input.shadow);
    }
  }
}

/** Whether a program names a colour sensor on C or D, so that it matters which is the left one. */
export function namesColourPorts(state: WorkspaceState | null | undefined): boolean {
  let found = false;
  colourPorts(state, () => {
    found = true;
  });
  return found;
}

/** The program with its colour sensors' C and D changed over. */
export function swapColourPorts(state: WorkspaceState): WorkspaceState {
  const copy = structuredClone(state);
  colourPorts(copy, (fields, name, port) => {
    fields[name] = OTHER_SIDE[port];
  });
  return copy;
}

/** The program as it is kept: with the ports it was made for. */
export const keptProgram = (state: WorkspaceState): KeptProgram => ({
  ...state,
  robotPorts: ROBOT_PORTS,
});

/** Whether a kept program was made for the ports of before. */
export const fromBefore = (state: WorkspaceState): boolean => {
  const ports = (state as KeptProgram).robotPorts;
  return typeof ports !== 'number' || ports < ROBOT_PORTS;
};

/** A kept program, for the course robot as it is now: one from before is changed over. */
export function readKeptProgram(state: WorkspaceState): KeptProgram {
  if (!fromBefore(state)) return state;
  try {
    return keptProgram(swapColourPorts(state));
  } catch {
    // Nested too deep to copy: no program of MatPilot's, and nothing Blockly can open either.
    return state;
  }
}
