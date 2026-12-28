import { describe, expect, it } from 'vitest';
import { call, define, move, repeat, turn } from '../blocks';
import { programWorkspace, type BlockState } from '../program';
import { treeOf } from './blocks';
import { partAt, spellAt, spellToShow, spellsOf } from './spells';

const named = (block: BlockState, id: string): BlockState => ({ ...block, id });
/** Step marks as "block time" pairs, in order. */
const marks = (text: string, part: string | null = null) =>
  text.split(', ').map((each) => {
    const [blockId, timeMs] = each.split(' ');
    return { blockId: blockId!, timeMs: Number(timeMs), part };
  });
const brief = (spells: ReturnType<typeof spellsOf>) =>
  spells.map(
    (spell) => `${spell.blockId} ${spell.startMs}-${spell.endMs}${spell.cut ? ' cut' : ''}`,
  );

describe('the times a block was done (ADR 0039)', () => {
  const looped = treeOf(
    programWorkspace([
      named(turn(90), 'a'),
      named(repeat(2, [named(move(1), 'b'), named(turn(1), 'c')]), 'loop'),
      named(move(5), 'd'),
    ]),
  );
  // A loop is noted as it starts and again at the end of each round.
  const run = marks('a 0, loop 10, b 10, c 20, loop 30, b 30, c 40, loop 50, d 50');

  it('are its start and its end, a loop’s around all of its rounds', () => {
    const spells = spellsOf(looped, run, 60, true);
    expect(brief(spells)).toEqual([
      'a 0-10',
      'loop 10-50',
      'b 10-20',
      'c 20-30',
      'b 30-40',
      'c 40-50',
      'd 50-60',
    ]);
    expect(spells[1]!.rounds).toEqual([30, 50]);
    expect(spells[0]!.rounds).toBeUndefined();
  });

  it('are cut when the run ended first, the loop’s too', () => {
    const spells = spellsOf(looped, run.slice(0, 4), 25, false);
    expect(brief(spells)).toEqual(['a 0-10', 'loop 10-25 cut', 'b 10-20', 'c 20-25 cut']);
  });

  it('go into what a block calls', () => {
    const tree = treeOf(
      programWorkspace(
        [named(call('corner'), 'use'), named(move(5), 'after')],
        [define('corner', [named(move(1), 'in')])],
      ),
    );
    const id = tree[1]!.block.id!;
    const spells = spellsOf(tree, marks(`use 0, ${id} 0, in 0, after 10`), 20, true);
    expect(brief(spells)).toEqual(['use 0-10', `${id} 0-10`, 'in 0-10', 'after 10-20']);
  });

  it('are kept apart for two stacks that run beside each other', () => {
    const both = [
      { blockId: 'a', timeMs: 0, part: null },
      { blockId: 'x', timeMs: 5, part: 'when' },
      { blockId: 'd', timeMs: 10, part: null },
    ];
    expect(brief(spellsOf(looped, both, 20, true))).toEqual(['a 0-10', 'x 5-20', 'd 10-20']);
  });

  it('show the round where the run began to differ, else the first', () => {
    const spells = spellsOf(looped, run, 60, true);
    const start = (blockId: string, differ: number) =>
      spellToShow(spells, blockId, differ)?.startMs;
    expect(start('b', 12)).toBe(10);
    expect(start('b', 35)).toBe(30);
    expect(start('d', 12)).toBe(50);
    expect(start('nothing', 12)).toBeUndefined();
    const moment = { timeMs: 40, when: 'after' } as const;
    expect(spellAt(spells, { blockId: 'b', idea: 'distance', moment })?.startMs).toBe(30);
    expect(
      spellAt(spells, { blockId: 'b', idea: 'distance', moment: { ...moment, timeMs: 41 } }),
    ).toBeNull();
  });

  it('two runs differ from the first moment the robots are apart, or as one of them ends', () => {
    const frames = (...x: number[]) =>
      x.map((xMm, index) => ({ t: index * 10, pose: { xMm, yMm: 0, headingDeg: 0 } })) as never;
    expect(partAt(frames(0, 10, 20, 30), frames(0, 10, 40, 60))).toBe(20);
    expect(partAt(frames(0, 10, 20), frames(0, 10, 20))).toBe(20);
  });
});
