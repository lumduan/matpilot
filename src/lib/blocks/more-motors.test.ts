import * as Blockly from 'blockly/core';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { NO_HINTS, hintsFromKey, setPortHints } from './fields/hints';
import { generateProgram } from './generator';
import { MAX_MOTORS, addMotor, motorsOf, removeMotor } from './more-motors';
import { loadWorkspace, registerBlocks } from './register';
import { upgradeWorkspace } from './upgrade';

let workspace: Blockly.Workspace;

beforeAll(() => registerBlocks());
afterEach(() => workspace?.dispose());

/** Lets Blockly fire the events it queued, so Undo sees them. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

/** A workspace with a block that drives (so A and B are the wheels) and the given block. */
function withBlock(state: Blockly.serialization.blocks.State): Blockly.Block {
  workspace = new Blockly.Workspace();
  Blockly.serialization.blocks.append({ type: 'mp_move_stop', x: 0, y: 300 }, workspace);
  return Blockly.serialization.blocks.append(state, workspace);
}

const RUN_FOR = {
  type: 'mp_motor_run_for',
  fields: { PORT: 'C', DIRECTION: 'CLOCKWISE', UNIT: 'ROTATIONS' },
  inputs: { AMOUNT: { shadow: { type: 'math_number', fields: { NUM: 1 } } } },
};

const words = (block: Blockly.Block) =>
  block.inputList
    .flatMap((input) => input.fieldRow)
    .map((field) => field.name ?? field.getText())
    .filter((text) => text !== '');

describe('⊕ on the motor blocks', () => {
  it('starts with one motor, saved exactly as before', () => {
    const block = withBlock(RUN_FOR);
    const saved = Blockly.serialization.blocks.save(block)!;
    expect(saved.extraState).toBeUndefined();
    expect(saved.fields).toEqual({ PORT: 'C', DIRECTION: 'CLOCKWISE', UNIT: 'ROTATIONS' });
    expect(block.getField('ADD')).toBeTruthy();
    expect(block.getField('REMOVE')).toBeNull();
  });

  it('adds a motor on the next free port, off the wheels, after the first motor', () => {
    const block = withBlock(RUN_FOR);
    addMotor(block);
    addMotor(block);
    // A and B drive the robot and C is taken: D, then E, each ↻ until changed.
    expect(motorsOf(block)).toEqual([
      { port: 'C', reverse: false },
      { port: 'D', reverse: false },
      { port: 'E', reverse: false },
    ]);
    expect(words(block)).toEqual([
      'motor',
      'PORT',
      'run',
      'DIRECTION',
      'AND1',
      'PORT1',
      'DIRECTION1',
      'AND2',
      'PORT2',
      'DIRECTION2',
      'REMOVE',
      'ADD',
      'for',
      'UNIT',
    ]);
    block.setFieldValue('COUNTERCLOCKWISE', 'DIRECTION1');
    expect(Blockly.serialization.blocks.save(block)?.extraState).toEqual({
      more: [
        { port: 'D', direction: 'COUNTERCLOCKWISE' },
        { port: 'E', direction: 'CLOCKWISE' },
      ],
    });
    removeMotor(block);
    expect(motorsOf(block).map((motor) => motor.port)).toEqual(['C', 'D']);
  });

  it('brings back the same motor when ⊖ is undone', async () => {
    const block = withBlock(RUN_FOR);
    addMotor(block);
    block.setFieldValue('F', 'PORT1');
    block.setFieldValue('COUNTERCLOCKWISE', 'DIRECTION1');
    await settle();
    removeMotor(block);
    expect(block.getField('PORT1')).toBeNull();
    await settle();
    workspace.undo(false);
    await settle();
    expect(motorsOf(block)).toEqual([
      { port: 'C', reverse: false },
      { port: 'F', reverse: true },
    ]);
  });

  it('gives "stop" ports only, and stops at six motors', () => {
    const block = withBlock({ type: 'mp_motor_stop_simple', fields: { PORT: 'C' } });
    for (let i = 0; i < MAX_MOTORS + 2; i += 1) addMotor(block);
    expect(motorsOf(block).map((motor) => motor.port)).toEqual(['C', 'D', 'E', 'F', 'A', 'B']);
    expect(block.getField('DIRECTION1')).toBeNull();
    expect(block.getField('ADD')).toBeNull();
    expect(words(block).slice(-3)).toEqual(['PORT5', 'REMOVE', 'stop']);
  });

  it('prefers a motor the hub sees, then the port after the last motor', () => {
    workspace = new Blockly.Workspace();
    const block = Blockly.serialization.blocks.append(
      { ...RUN_FOR, fields: { ...RUN_FOR.fields, PORT: 'D' } },
      workspace,
    );
    // No wheels known and no hub: after D comes E, then F, then A.
    addMotor(block);
    addMotor(block);
    addMotor(block);
    expect(motorsOf(block).map((motor) => motor.port)).toEqual(['D', 'E', 'F', 'A']);
    setPortHints(hintsFromKey('A=motor:48 B=motor:48 C=motor:49 D=motor:48 E=- F=-'));
    try {
      removeMotor(block);
      removeMotor(block);
      removeMotor(block);
      // The hub sees motors on A, B and C, so one of those, the first after D going round: A.
      addMotor(block);
      expect(motorsOf(block).map((motor) => motor.port)).toEqual(['D', 'A']);
    } finally {
      setPortHints(NO_HINTS);
    }
  });

  it('saves and loads its motors, and the program turns them together', () => {
    const block = withBlock(RUN_FOR);
    addMotor(block);
    block.setFieldValue('COUNTERCLOCKWISE', 'DIRECTION1');
    const saved = Blockly.serialization.blocks.save(block)!;
    const again = new Blockly.Workspace();
    try {
      loadWorkspace(again, {
        blocks: {
          languageVersion: 0,
          blocks: [{ type: 'mp_program', x: 0, y: 0, next: { block: saved } }],
        },
      });
      const loaded = again.getBlocksByType('mp_motor_run_for', false)[0]!;
      expect(motorsOf(loaded)).toEqual([
        { port: 'C', reverse: false },
        { port: 'D', reverse: true },
      ]);
      expect(generateProgram(again).code).toContain(
        [
          '    motor_c.run_angle(motor_c_speed, 360, wait=False)',
          '    motor_d.run_angle(motor_d_speed, -360, wait=False)',
          '    wait_for_motors(motor_c, motor_d)',
        ].join('\n'),
      );
    } finally {
      again.dispose();
    }
  });
});

describe('programs saved with the "motors …" blocks of 2026-11-29', () => {
  it('open as motor blocks with the same motors, ports, order and directions', () => {
    const saved = {
      blocks: {
        languageVersion: 0,
        blocks: [
          {
            type: 'mp_program',
            x: 0,
            y: 0,
            next: {
              block: {
                type: 'mp_forever',
                inputs: {
                  DO: {
                    block: {
                      type: 'mp_motors_run_for',
                      fields: { MOTORS: 'C+D-', UNIT: 'SECONDS' },
                      inputs: { AMOUNT: { shadow: { type: 'math_number', fields: { NUM: 2 } } } },
                      next: {
                        block: {
                          type: 'mp_motors_start',
                          fields: { MOTORS: 'E-' },
                          next: { block: { type: 'mp_motors_stop', fields: { MOTORS: 'C+E+' } } },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
        ],
      },
    };
    const upgraded = JSON.stringify(upgradeWorkspace(saved));
    expect(upgraded).not.toContain('mp_motors_');
    expect(upgraded).toContain(
      '"type":"mp_motor_run_for","fields":{"UNIT":"SECONDS","PORT":"C","DIRECTION":"CLOCKWISE","PORT1":"D","DIRECTION1":"COUNTERCLOCKWISE"},"inputs":{"AMOUNT"',
    );
    workspace = new Blockly.Workspace();
    loadWorkspace(workspace, saved);
    const { code, problems } = generateProgram(workspace);
    expect(problems).toEqual([]);
    expect(code).toContain(
      [
        '        motor_c.run_time(motor_c_speed, 2000, wait=False)',
        '        motor_d.run_time(-motor_d_speed, 2000, wait=False)',
        '        wait_for_motors(motor_c, motor_d)',
        '        motor_e.run(-motor_e_speed)',
        '        motor_c.brake()',
        '        motor_e.brake()',
      ].join('\n'),
    );
    // A workspace without blocks, or with the current blocks, is left as it was.
    expect(upgradeWorkspace({ variables: [] })).toEqual({ variables: [] });
  });
});
