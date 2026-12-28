import * as Blockly from 'blockly/core';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import type { BlockCue } from '../../sound/block-cues';
import { referenceEntries } from '../reference';
import { registerBlocks } from '../register';
import { watchBlockSounds } from '../sound-events';
import { joinToProgram, programEnd } from './join';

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
function add(workspace: Blockly.Workspace, state: State): { joined: boolean; id: string } {
  Blockly.Events.setGroup(true);
  try {
    const block = Blockly.serialization.blocks.append({ x: 24, y: 900, ...state }, workspace, {
      recordUndo: true,
    });
    return { joined: joinToProgram(block), id: block.id };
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
