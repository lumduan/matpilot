import { describe, expect, it } from 'vitest';
import { addToList, forEachIn, howManyIn, move, takeOut, turn, variable } from '../blocks';
import { solutionWorkspace } from '../level';
import { programWorkspace, type BlockState, type WorkspaceState } from '../program';
import { findLevel } from '../projects';
import { programOutline } from './outline';

const written = (state: WorkspaceState) =>
  programOutline(state).map((part) => ({
    kind: part.kind,
    lines: part.lines.map((line) => '  '.repeat(line.depth) + line.text + (line.off ? ' OFF' : '')),
  }));

const level = (id: string) => written(solutionWorkspace(findLevel(id)!));

describe('a program in the words on its blocks', () => {
  it('writes a block a line, the blocks inside one a step further in', () => {
    const [start] = level('loops-3');
    expect(start!.kind).toBe('start');
    expect(start!.lines[0]).toBe('when the program starts');
    expect(start!.lines[1]).toMatch(/^repeat \d+ times/);
    expect(start!.lines[2]).toMatch(/^ {2}move forward/);
  });

  it('puts a block of your own after the program, and no ⊕ button’s words', () => {
    const parts = level('functions-3');
    expect(parts.map((part) => part.kind)).toEqual(['start', 'define']);
    for (const id of ['functions-3', 'claw-4', 'together-3', 'inputs-3']) {
      const all = level(id).flatMap((part) => part.lines);
      expect(all.join('\n'), id).not.toMatch(/Add an? /);
    }
  });

  it('writes a message without spaces inside its quotes', () => {
    const all = level('team-3').flatMap((part) => part.lines);
    expect(all.join('\n')).toMatch(/“\S[^”]*\S”/);
    expect(all.join('\n')).not.toMatch(/“\s|\s”/);
  });

  it('names a list on its blocks, the blocks of “for each” a step further in (ADR 0041)', () => {
    const [start] = written(
      programWorkspace([
        addToList('route', 90),
        forEachIn('route', 'item', [move(100), addToList('back', variable('item'))]),
        { type: 'mp_print', inputs: { VALUE: { block: takeOut('back', 'LAST') } } },
        { type: 'mp_print', inputs: { VALUE: { block: howManyIn('back') } } },
      ]),
    );
    expect(start!.lines).toEqual([
      'when the program starts',
      'add 90 to route',
      'for each item in route',
      '  move forward for 100 mm',
      '  add item to back',
      'print take out the last of back',
      'print how many in back',
    ]);
  });

  it('says which blocks do not run: loose ones, and ones turned off', () => {
    const off = { ...turn(90), disabledReasons: ['MANUALLY_DISABLED'] } as BlockState;
    const state = programWorkspace([off]);
    const loose = {
      ...state,
      blocks: {
        ...state.blocks,
        blocks: [...state.blocks!.blocks!, { ...turn(90), x: 400, y: 10 }],
      },
    };
    const parts = written(loose);
    expect(parts[0]!.lines).toHaveLength(2);
    expect(parts[0]!.lines[1]).toMatch(/^turn right.*OFF$/);
    expect(parts[1]!.kind).toBe('loose');
    expect(parts[1]!.lines[0]).not.toMatch(/OFF/);
  });
});
