import * as Blockly from 'blockly/core';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import type { BlockCue } from '../../sound/block-cues';
import { referenceEntries } from '../reference';
import { registerBlocks } from '../register';
import { watchBlockSounds } from '../sound-events';
import { fitsAt, joinToProgram, programEnd, programInside } from './join';

type State = Blockly.serialization.blocks.State;
const opened: Blockly.Workspace[] = [];
beforeAll(() => registerBlocks());
afterEach(() => {
  for (const workspace of opened.splice(0)) workspace.dispose();
});

const BEEP: State = { type: 'mp_sound_beep' };
const FOREVER: State = { type: 'mp_forever' };

/** A tab with these blocks, the first at the top. */
function tab(...blocks: State[]): Blockly.Workspace {
  const workspace = new Blockly.Workspace();
  opened.push(workspace);
  Blockly.serialization.workspaces.load(
    { blocks: { languageVersion: 0, blocks: blocks.map((b, k) => ({ x: 40, y: 200 * k, ...b })) } },
    workspace,
  );
  return workspace;
}

/** "when the program starts", then these, joined. */
const program = (...stack: State[]): State => ({
  type: 'mp_program',
  ...stack.reduceRight<Partial<State>>(
    (next, block) => ({ next: { block: { ...block, ...next } } }),
    {},
  ),
});

/** What the card's Add does with a toolbox block, less the page: one group of events. */
function add(
  workspace: Blockly.Workspace,
  state: State,
  inside = false,
): { joined: boolean; id: string } {
  Blockly.Events.setGroup(true);
  try {
    const block = Blockly.serialization.blocks.append({ x: 24, y: 900, ...state }, workspace, {
      recordUndo: true,
    });
    return { joined: joinToProgram(block, inside), id: block.id };
  } finally {
    Blockly.Events.setGroup(false);
  }
}

const types = (workspace: Blockly.Workspace) =>
  workspace.getTopBlocks(true).map((top) => {
    const stack = [top.type];
    for (let next = top.getNextBlock(); next; next = next.getNextBlock()) stack.push(next.type);
    return stack;
  });
const settled = () => new Promise((resolve) => setTimeout(resolve, 20));

describe('Add to the program, on a touch screen’s help card', () => {
  it('joins the block to the end of the program', () => {
    const workspace = tab(program());
    expect(add(workspace, BEEP).joined).toBe(true);
    expect(add(workspace, { type: 'mp_move' }).joined).toBe(true);
    expect(types(workspace)).toEqual([['mp_program', 'mp_sound_beep', 'mp_move']]);
  });

  it('takes one Undo', async () => {
    const workspace = tab(program(BEEP));
    await settled();
    workspace.clearUndo();
    add(workspace, BEEP);
    await settled();
    expect(types(workspace)).toEqual([['mp_program', 'mp_sound_beep', 'mp_sound_beep']]);
    workspace.undo(false);
    await settled();
    expect(types(workspace)).toEqual([['mp_program', 'mp_sound_beep']]);
    expect(workspace.getAllBlocks(false)).toHaveLength(2);
  });

  it('sounds once, as a block snapped on', async () => {
    const workspace = tab(program(BEEP));
    await settled();
    const cues: BlockCue[] = [];
    watchBlockSounds(workspace, (cue) => cues.push(cue));
    add(workspace, BEEP);
    await settled();
    expect(cues).toEqual([{ kind: 'snap' }]);
  });

  it('leaves it loose after “repeat forever”, and where there is no program', () => {
    const forever = tab(program(FOREVER));
    expect(programEnd(forever)).toBeNull();
    expect(add(forever, BEEP).joined).toBe(false);
    expect(types(forever)).toEqual([['mp_program', 'mp_forever'], ['mp_sound_beep']]);
    expect(add(tab({ type: 'mp_func_define' }), BEEP).joined).toBe(false);
  });

  it('joins every block that has a place under another, and no other', () => {
    const wrong: string[] = [];
    for (const { block } of referenceEntries()) {
      const workspace = tab(program(BEEP));
      const { joined, id } = add(workspace, { type: block.type });
      const added = workspace.getBlockById(id)!;
      if (joined !== Boolean(added.previousConnection)) wrong.push(block.type);
      if (joined !== (added.getRootBlock().type === 'mp_program')) wrong.push(block.type);
    }
    expect(wrong.filter((type) => type !== 'mp_program')).toEqual([]);
  });
});

describe('Add inside, when the program ends with a block that holds others', () => {
  const REPEAT: State = { type: 'controls_repeat_ext' };
  /** What is inside a block's places, by type. */
  const held = (block: Blockly.Block | null | undefined): string[][] =>
    (block?.inputList ?? []).flatMap((input) => {
      if (input.type !== Blockly.inputs.inputTypes.STATEMENT) return [];
      const stack: string[] = [];
      let at = input.connection?.targetBlock();
      for (; at; at = at.getNextBlock()) stack.push(at.type);
      return [stack];
    });
  const last = (workspace: Blockly.Workspace) => programInside(workspace)?.getSourceBlock();

  it('has nowhere to go in a program that ends with a plain block', () => {
    expect(programInside(tab(program()))).toBeNull();
    expect(programInside(tab(program(BEEP)))).toBeNull();
    expect(programInside(tab(program(REPEAT, BEEP)))).toBeNull();
    expect(programInside(tab({ type: 'mp_func_define' }))).toBeNull();
  });

  it('goes in an empty “repeat”, then after what is in it', () => {
    const workspace = tab(program(BEEP, REPEAT));
    expect(last(workspace)?.type).toBe('controls_repeat_ext');
    expect(add(workspace, { type: 'mp_move' }, true).joined).toBe(true);
    expect(add(workspace, BEEP, true).joined).toBe(true);
    const repeat = workspace.getBlocksByType('controls_repeat_ext')[0];
    expect(held(repeat)).toEqual([['mp_move', 'mp_sound_beep']]);
    expect(types(workspace)).toEqual([['mp_program', 'mp_sound_beep', 'controls_repeat_ext']]);
    // Under it, it ends the program: the next one has no inside any more.
    expect(add(workspace, BEEP).joined).toBe(true);
    expect(programInside(workspace)).toBeNull();
  });

  it('goes in an empty “repeat” inside another, and after it once that is full', () => {
    const workspace = tab(program(REPEAT));
    add(workspace, REPEAT, true);
    add(workspace, BEEP, true);
    add(workspace, { type: 'mp_move' }, true);
    const outer = workspace.getTopBlocks(false)[0]!.getNextBlock();
    expect(held(outer)).toEqual([['controls_repeat_ext', 'mp_move']]);
    expect(held(outer!.getInputTargetBlock('DO'))).toEqual([['mp_sound_beep']]);
  });

  it('goes in “repeat forever”, which takes nothing under it', () => {
    const workspace = tab(program(FOREVER));
    expect(programEnd(workspace)).toBeNull();
    expect(add(workspace, BEEP, true).joined).toBe(true);
    expect(held(workspace.getBlocksByType('mp_forever')[0])).toEqual([['mp_sound_beep']]);
  });

  it('says what fits before it is added: no other “when …”', () => {
    const workspace = tab(program(REPEAT));
    const [beep, when] = tab(BEEP, { type: 'mp_program' }).getTopBlocks(true);
    expect(fitsAt(programInside(workspace), beep!)).toBe(true);
    expect(fitsAt(programInside(workspace), when!)).toBe(false);
    expect(fitsAt(null, beep!)).toBe(false);
  });
});
