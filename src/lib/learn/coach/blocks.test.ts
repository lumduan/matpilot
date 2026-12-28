import { describe, expect, it } from 'vitest';
import { move, turn } from '../blocks';
import { programWorkspace, type BlockState } from '../program';
import { numberIn, programBlocks, programKey, withBlocks, withChoice, withNumber } from './blocks';

const named = (block: BlockState, id: string): BlockState => ({ ...block, id });
const program = programWorkspace([named(turn(-45), 'a'), named(move(570), 'b')]);

describe('the child’s program as blocks to change', () => {
  it('reads the blocks under the start, from the top, and puts others there', () => {
    expect(programBlocks(program).map((block) => block.id)).toEqual(['a', 'b']);
    expect(programBlocks(program).every((block) => block.next === undefined)).toBe(true);
    const [a, b] = programBlocks(program);
    expect(programBlocks(withBlocks(program, [b!, a!])).map((block) => block.id)).toEqual([
      'b',
      'a',
    ]);
    expect(programBlocks(withBlocks(program, []))).toEqual([]);
    expect(programBlocks(null)).toEqual([]);
  });

  it('leaves blocks that are not joined where they are', () => {
    const loose = { ...move(100), id: 'loose', x: 300, y: 40 };
    const state = { blocks: { blocks: [...program.blocks!.blocks!, loose] } };
    expect(programBlocks(state).map((block) => block.id)).toEqual(['a', 'b']);
    expect(withBlocks(state, []).blocks!.blocks!.at(-1)).toEqual(loose);
  });

  it('reads and changes a block’s number, typed or dragged, and leaves the block it came from', () => {
    expect(numberIn(turn(-45))).toEqual({ kind: 'angle', value: -45 });
    expect(numberIn(move(570))).toEqual({ kind: 'mm', value: 570 });
    const before = move(570);
    expect(numberIn(withNumber(before, 90))).toEqual({ kind: 'mm', value: 90 });
    expect(numberIn(before)).toEqual({ kind: 'mm', value: 570 });
    // A number block of its own in the block, over the shadow.
    const typed: BlockState = {
      ...turn(90),
      inputs: { ANGLE: { block: { type: 'math_number', fields: { NUM: 30 } } } },
    };
    expect(numberIn(withNumber(typed, -30))).toEqual({ kind: 'angle', value: -30 });
    // Rotations and seconds are not millimetres: that number is not one to work out.
    expect(numberIn(withChoice(move(5), 'UNIT', 'ROTATIONS'))).toBeNull();
  });

  it('knows a program from another by what it does, not by where its blocks stand', () => {
    const [top] = program.blocks!.blocks!;
    const moved = { blocks: { blocks: [{ ...top!, x: 400, y: 9 }] } };
    expect(programKey(moved)).toBe(programKey(program));
    expect(programKey(programWorkspace([turn(-45), move(571)]))).not.toBe(programKey(program));
  });
});
