import { describe, expect, it } from 'vitest';
import { controllerDrive, forever, move, repeat, setNumber, turn } from '../blocks';
import { programWorkspace, type BlockState, type WorkspaceState } from '../program';
import {
  copyOf,
  menusIn,
  numberIn,
  numbersIn,
  programBlocks,
  programKey,
  programRows,
  rowsOf,
  smallerPiece,
  treeOf,
  withAt,
  withChoice,
  withNumber,
  withTree,
} from './blocks';

const named = (block: BlockState, id: string): BlockState => ({ ...block, id });
const program = programWorkspace([named(turn(-45), 'a'), named(move(570), 'b')]);
/** turn, repeat (move, turn), move. */
const looped = programWorkspace([
  named(turn(-45), 'a'),
  named(repeat(4, [named(move(100), 'c'), named(turn(90), 'd')]), 'b'),
  named(move(570), 'e'),
]);
const read = (state: WorkspaceState) =>
  programRows(state).map(({ id, depth }) => `${'-'.repeat(depth)}${id}`);

describe('the child’s program as blocks to change', () => {
  it('reads the blocks under the start, from the top, and puts others there', () => {
    expect(read(program)).toEqual(['a', 'b']);
    expect(programBlocks(program).every((block) => block.next === undefined)).toBe(true);
    const tree = copyOf(treeOf(program));
    tree[0]!.mouths[0]!.nodes.reverse();
    expect(read(withTree(program, tree))).toEqual(['b', 'a']);
    tree[0]!.mouths[0]!.nodes.splice(0);
    expect(read(withTree(program, tree))).toEqual([]);
    // The program it came from is as it was.
    expect(read(program)).toEqual(['a', 'b']);
    expect(read({})).toEqual([]);
    expect(programBlocks(null)).toEqual([]);
  });

  it('numbers the blocks inside a loop after the loop, in reading order', () => {
    expect(read(looped)).toEqual(['a', 'b', '-c', '-d', 'e']);
    const tree = copyOf(treeOf(looped));
    const loop = rowsOf(tree)[1]!;
    // The last block of the loop comes out of it.
    loop.list.splice(loop.index + 1, 0, loop.node.mouths[0]!.nodes.pop()!);
    expect(read(withTree(looped, tree))).toEqual(['a', 'b', '-c', 'd', 'e']);
  });

  it('counts the blocks of your own after the program', () => {
    const define: BlockState = {
      type: 'mp_func_define',
      id: 'corner',
      x: 400,
      y: 0,
      inputs: { DO: { block: named(move(50), 'inside') } },
    };
    const state = { blocks: { blocks: [define, ...program.blocks!.blocks!] } };
    expect(read(state)).toEqual(['a', 'b', 'corner', '-inside']);
    expect(read(withTree(state, copyOf(treeOf(state))))).toEqual(read(state));
  });

  it('leaves blocks that are not joined where they are', () => {
    const loose = { ...move(100), id: 'loose', x: 300, y: 40 };
    const state = { blocks: { blocks: [...program.blocks!.blocks!, loose] } };
    expect(read(state)).toEqual(['a', 'b']);
    const tree = copyOf(treeOf(state));
    tree[0]!.mouths[0]!.nodes.splice(0);
    expect(withTree(state, tree).blocks!.blocks!.at(-1)).toEqual(loose);
  });

  it('reads and changes a block’s number, typed or dragged, and leaves the block it came from', () => {
    expect(numberIn(turn(-45))).toMatchObject({ kind: 'angle', value: -45 });
    expect(numberIn(move(570))).toMatchObject({ kind: 'mm', value: 570 });
    expect(numberIn(repeat(4, []))).toMatchObject({ kind: 'times', value: 4 });
    const before = move(570);
    expect(numberIn(withNumber(before, 90))).toMatchObject({ kind: 'mm', value: 90 });
    expect(numberIn(before)).toMatchObject({ kind: 'mm', value: 570 });
    // A number block of its own in the block, over the shadow.
    const typed: BlockState = {
      ...turn(90),
      inputs: { ANGLE: { block: { type: 'math_number', fields: { NUM: 30 } } } },
    };
    expect(numberIn(withNumber(typed, -30))).toMatchObject({ kind: 'angle', value: -30 });
    // Rotations and seconds are not millimetres: that number is not one to work out.
    expect(numberIn(withChoice(move(5), 'UNIT', 'ROTATIONS'))?.kind).not.toBe('mm');
  });

  it('reads the numbers and choices of a question inside a block’s line', () => {
    const until: BlockState = {
      type: 'controls_whileUntil',
      fields: { MODE: 'UNTIL' },
      inputs: {
        BOOL: {
          block: {
            type: 'mp_sensor_closer',
            fields: { PORT: 'E' },
            inputs: { DISTANCE: { shadow: { type: 'math_number', fields: { NUM: 120 } } } },
          },
        },
        DO: { block: move(10) },
      },
    };
    const [node] = rowsOf(treeOf(programWorkspace([until]))).map((row) => row.node);
    const [number] = numbersIn(node!.block);
    expect(number).toMatchObject({ kind: 'limit', value: 120 });
    expect(menusIn(node!.block).map(({ field, value }) => [field, value])).toEqual([
      ['MODE', 'UNTIL'],
      ['PORT', 'E'],
    ]);
    const nearer = withAt(node!.block, number!.path, 60);
    expect(numbersIn(nearer)[0]!.value).toBe(60);
    expect(numbersIn(node!.block)[0]!.value).toBe(120);
  });

  it('knows a program from another by what it does, not by where its blocks stand', () => {
    const [top] = program.blocks!.blocks!;
    const moved = { blocks: { blocks: [{ ...top!, x: 400, y: 9 }] } };
    expect(programKey(moved)).toBe(programKey(program));
    expect(programKey(programWorkspace([turn(-45), move(571)]))).not.toBe(programKey(program));
    // The same blocks, one of them after the loop and not in it.
    const inside = programWorkspace([repeat(4, [move(100), turn(90)])]);
    const under = programWorkspace([repeat(4, [move(100)]), turn(90)]);
    expect(programKey(inside)).not.toBe(programKey(under));
  });

  it('has a smaller piece to look at: what the robot does first', () => {
    expect(smallerPiece(looped)).toEqual({ kind: 'one', block: 'a' });
    expect(smallerPiece(program)).toEqual({ kind: 'one', block: 'a' });
    const three = [named(turn(1), 'a'), named(move(1), 'b'), named(move(2), 'c')];
    expect(smallerPiece(programWorkspace(three))).toEqual({ kind: 'two', block: 'b' });
    const first = programWorkspace([named(repeat(2, three), 'r')]);
    expect(smallerPiece(first)).toEqual({ kind: 'round', block: 'r' });
    // A block that takes the robot nowhere has no end to look at; with a move after it, two have.
    const set = named(setNumber('lines', 0), 's');
    expect(smallerPiece(programWorkspace([set, ...three]))).toEqual({ kind: 'two', block: 'a' });
    expect(smallerPiece(programWorkspace([set, named(repeat(2, three), 'r')]))).toBeNull();
    expect(smallerPiece(programWorkspace([forever([controllerDrive()])]))).toBeNull();
    // One block is all there is.
    expect(smallerPiece(programWorkspace([move(1)]))).toBeNull();
    expect(smallerPiece(null)).toBeNull();
  });
});
