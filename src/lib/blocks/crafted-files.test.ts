/**
 * Programs from files crafted to put Python of their own into the generated program (a security
 * review, 2026-12-04). A program made on the page never holds these; a file can. Each must come
 * out as the blocks show it, with nothing run that the blocks do not show.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { programPython } from '@/lib/learn/own-proof';
import { compilePython } from '@/lib/pybricks/compiler';
import { newRobot } from '@/lib/robots/profile';
import { cleanInputs } from './functions';
import { cleanComment } from './generator';

const workspace = (blocks: object[]) => ({ blocks: { languageVersion: 0, blocks } });
const MOTOR_LINE = 'Motor(Port.C).run(1000)';
const PAYLOAD = `x):\n    pass\nfrom pybricks.pupdevices import Motor\nfrom pybricks.parameters import Port\n${MOTOR_LINE}\ndef _y(z`;

/** Whether some line of the code, outside a comment, runs the motor. */
const runsMotor = (code: string) =>
  code.split(/\r\n?|\n/).some((line) => line.trim().startsWith(MOTOR_LINE));

beforeEach(() => vi.stubGlobal('fetch', undefined));
afterEach(() => vi.unstubAllGlobals());

describe('an input name from a file', () => {
  it('becomes a Python name before it reaches the def line', async () => {
    const program = programPython(
      workspace([
        { type: 'mp_program', x: 0, y: 0 },
        {
          type: 'mp_func_define',
          x: 4000,
          y: 0,
          collapsed: true,
          fields: { NAME: 'dance' },
          // No INPUT_q field, so Blockly never runs the field's validator.
          extraState: { inputs: [{ id: 'q', name: PAYLOAD }] },
        },
      ]) as never,
      newRobot(),
    );
    expect(runsMotor(program.code)).toBe(false);
    const def = program.code.split('\n').find((line) => line.startsWith('def dance('));
    expect(def).toMatch(/^def dance\([A-Za-z][A-Za-z0-9_]*\):$/);
    expect((await compilePython(program.code, { sourceName: 'main.py' })).ok).toBe(true);
  });

  it('is cleaned, kept short, never reserved, and never twice', () => {
    const inputs = cleanInputs([
      { id: 'a', name: 'speed' },
      { id: 'b', name: 'speed' },
      { id: 'c', name: 'print' },
      { id: 'd', name: '' },
      { id: 'e', name: 'x'.repeat(40) },
      { id: 'f', name: 'too many' },
    ]);
    expect(inputs).toHaveLength(5);
    expect(new Set(inputs.map((input) => input.name)).size).toBe(5);
    expect(inputs.map((input) => input.name)).toEqual([
      'speed',
      'speed2',
      'print',
      'x4',
      'x'.repeat(20),
    ]);
  });

  it('is one line, with nothing in it that cannot be seen or that turns the text round', () => {
    const [name] = cleanInputs([{ id: 'a', name: 'ระยะ\n\u202e\u200b ทาง\u0000 ' }]);
    expect(name?.name).toBe('ระยะ ทาง');
  });

  it('is a name and nothing else, on the block and in the Python, whatever it holds', async () => {
    for (const name of [
      PAYLOAD,
      'ระยะ"); import os',
      "'''",
      '# x',
      '\\',
      '__import__',
      'ก'.repeat(99),
    ]) {
      const program = programPython(
        workspace([
          {
            type: 'mp_program',
            x: 0,
            y: 0,
            next: {
              block: {
                type: 'mp_func_call',
                fields: { FUNC: 'def' },
                extraState: { name, inputs: [{ id: 'q', name }] },
              },
            },
          },
          {
            type: 'mp_func_define',
            id: 'def',
            x: 4000,
            y: 0,
            fields: { NAME: name },
            extraState: { inputs: [{ id: 'q', name }] },
            inputs: {
              DO: {
                block: {
                  type: 'mp_print',
                  inputs: {
                    VALUE: {
                      block: { type: 'mp_func_input', extraState: { input: 'q', name } },
                    },
                  },
                },
              },
            },
          },
        ]) as never,
        newRobot(),
      );
      expect(program.problems, name).toEqual([]);
      expect(program.code, name).toMatch(
        /^def [A-Za-z]\w*\([A-Za-z]\w*\):\n {4}print\([A-Za-z]\w*\)$/m,
      );
      expect(program.code, name).toMatch(/^[\n\x20-\x7e]*$/);
      expect(runsMotor(program.code)).toBe(false);
      expect((await compilePython(program.code, { sourceName: 'main.py' })).ok, name).toBe(true);
    }
  });

  it('in an input block outside its define, gives no Python of its own', () => {
    const program = programPython(
      workspace([
        {
          type: 'mp_program',
          x: 0,
          y: 0,
          next: {
            block: {
              type: 'mp_print',
              inputs: {
                VALUE: {
                  block: {
                    type: 'mp_func_input',
                    extraState: { input: 'z', name: "__import__('os')" },
                  },
                },
              },
            },
          },
        },
      ]) as never,
      newRobot(),
    );
    expect(program.code).not.toContain('__import__');
  });
});

describe('a block comment from a file', () => {
  const withComment = (text: string) =>
    programPython(
      workspace([
        {
          type: 'mp_program',
          x: 0,
          y: 0,
          icons: { comment: { text, pinned: false, height: 80, width: 160 } },
          next: {
            block: {
              type: 'mp_print',
              icons: { comment: { text, pinned: false, height: 80, width: 160 } },
              inputs: {
                VALUE: {
                  shadow: {
                    type: 'text',
                    icons: { comment: { text, pinned: false, height: 80, width: 160 } },
                    fields: { TEXT: 'hello' },
                  },
                },
              },
            },
          },
        },
      ]) as never,
      newRobot(),
    );

  it('stays a comment when it holds a lone carriage return', async () => {
    const text = `go\rfrom pybricks.pupdevices import Motor\ngo\rfrom pybricks.parameters import Port\ngo\r${MOTOR_LINE}`;
    const program = withComment(text);
    expect(program.code).not.toContain('\r');
    expect(runsMotor(program.code)).toBe(false);
    // The carriage return is a line break of the comment: the line after it is a comment too.
    expect(program.code).toContain(`# go\n# ${MOTOR_LINE}\n`);
    expect((await compilePython(program.code, { sourceName: 'main.py' })).ok).toBe(true);
  });

  it('keeps a comment typed on the page as it was', () => {
    expect(cleanComment('turn left\nthen right')).toBe('turn left\nthen right');
    expect(cleanComment('a\r\nb\rc d\u0000e')).toBe('a\nb\nc d e');
  });
});
