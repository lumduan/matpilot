import * as Blockly from 'blockly/core';
import { beforeAll, describe, expect, it } from 'vitest';
import { registerBlocks } from '../blocks/register';
import { FieldPort } from '../blocks/fields/port';
import { DEVICES } from '../blocks/pybricks';
import {
  colourIs,
  colourSeen,
  followBetweenUntil,
  ifElse,
  lineUp,
  move,
  moveUntil,
} from './blocks';
import {
  COLOUR_PORT_FIELDS,
  fromBefore,
  keptProgram,
  namesColourPorts,
  readKeptProgram,
  swapColourPorts,
} from './old-ports';
import { programWorkspace, type WorkspaceState } from './program';

beforeAll(() => registerBlocks());

/** A child's program of before: C is the left sensor, D the right one. */
const BEFORE = programWorkspace([
  moveUntil('RED', 'C'),
  ifElse(colourIs('BLUE', 'D'), [followBetweenUntil('C', 'D')], [move(100), lineUp()]),
]);

describe('programs from before the course robot’s left colour sensor moved to D', () => {
  it('knows every field of every block that names a colour sensor’s port', () => {
    const workspace = new Blockly.Workspace();
    const found: Record<string, string[]> = {};
    for (const type of Object.keys(Blockly.Blocks)) {
      let block: Blockly.Block;
      try {
        block = workspace.newBlock(type);
      } catch {
        continue; // Blockly's own blocks that need more to be made; none names a port.
      }
      for (const input of block.inputList) {
        for (const field of input.fieldRow) {
          const colour =
            (field instanceof FieldPort && field.deviceKind() === 'color') ||
            (type === DEVICES.ColorSensor.setupBlock && field.name === 'PORT');
          if (colour) (found[type] ??= []).push(field.name!);
        }
      }
    }
    workspace.dispose();
    expect(found).toEqual(COLOUR_PORT_FIELDS);
  });

  it('changes C and D over wherever a colour sensor is, and nothing else', () => {
    const now = readKeptProgram(BEFORE);
    const text = JSON.stringify(now);
    expect(text).toContain('"PORT":"D","TARGET":"RED"');
    expect(text).toContain('"PORT":"C","COLOR":"BLUE"');
    expect(text).toContain('"LEFT_PORT":"D","RIGHT_PORT":"C"');
    const withMotor = programWorkspace([
      { type: 'mp_motor_stop', fields: { PORT: 'C' } },
      { type: 'mp_sensor_distance', fields: { PORT: 'D' } },
    ]);
    expect(swapColourPorts(withMotor)).toEqual(withMotor);
  });

  it('changes a program once: one kept since is left as it is', () => {
    const now = readKeptProgram(BEFORE);
    expect(fromBefore(BEFORE)).toBe(true);
    expect(fromBefore(now)).toBe(false);
    expect(readKeptProgram(now)).toBe(now);
    expect(readKeptProgram(JSON.parse(JSON.stringify(now)) as WorkspaceState)).toEqual(now);
    expect(swapColourPorts(swapColourPorts(BEFORE))).toEqual(BEFORE);
  });

  it('leaves the program it was given alone', () => {
    const text = JSON.stringify(BEFORE);
    swapColourPorts(BEFORE);
    expect(JSON.stringify(BEFORE)).toBe(text);
  });

  it('is passed over by Blockly’s loader', () => {
    const workspace = new Blockly.Workspace();
    const kept = keptProgram(programWorkspace([moveUntil('LINE')]));
    Blockly.serialization.workspaces.load(kept as unknown as Record<string, unknown>, workspace);
    expect(workspace.getAllBlocks(false).map((block) => block.type)).toContain('mp_move_until');
    expect(Blockly.serialization.workspaces.save(workspace)).not.toHaveProperty('robotPorts');
    workspace.dispose();
  });

  it('says whether a program names a colour sensor on C or D', () => {
    expect(namesColourPorts(BEFORE)).toBe(true);
    expect(namesColourPorts(programWorkspace([move(100)]))).toBe(false);
    expect(namesColourPorts(programWorkspace([colourSeen('F')]))).toBe(false);
    expect(namesColourPorts(null)).toBe(false);
  });

  it('reads whatever was stored without breaking', () => {
    for (const odd of [
      {},
      { blocks: null },
      { blocks: { blocks: 'x' } },
      { blocks: { blocks: [1, null, { type: 'constructor', fields: {} }] } },
    ]) {
      expect(() => readKeptProgram(odd as unknown as WorkspaceState)).not.toThrow();
    }
    let deep: Record<string, unknown> = { type: 'mp_move' };
    for (let k = 0; k < 50_000; k += 1) deep = { type: 'mp_move', next: { block: deep } };
    expect(() =>
      readKeptProgram({ blocks: { blocks: [deep] } } as unknown as WorkspaceState),
    ).not.toThrow();
  });
});
