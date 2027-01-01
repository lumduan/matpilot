import * as Blockly from 'blockly/core';
import { describe, expect, it } from 'vitest';
import { loadWorkspace, registerBlocks } from '../blocks/register';
import { hasProgram, solutionWorkspace, startWorkspace } from './level';
import { programShape, programWorkspace, type WorkspaceState } from './program';
import { ALL_LEVELS } from './projects';
import { isStart } from './start-program';

/** A program as the editor keeps it: with ids, places and every value written out. */
function edited(
  state: WorkspaceState,
  change: (workspace: Blockly.Workspace) => void = () => undefined,
): WorkspaceState {
  registerBlocks();
  const workspace = new Blockly.Workspace();
  try {
    loadWorkspace(workspace, state);
    change(workspace);
    return Blockly.serialization.workspaces.save(workspace) as WorkspaceState;
  } finally {
    workspace.dispose();
  }
}

const LEVELS = ALL_LEVELS.filter(hasProgram);

describe('a program kept as the level starts', () => {
  it('is seen in every level, as the editor keeps it, and the solution is not it', () => {
    for (const level of LEVELS) {
      const start = startWorkspace(level);
      expect(isStart(edited(start), start), level.id).toBe(true);
      const solution = solutionWorkspace(level);
      if (JSON.stringify(solution) !== JSON.stringify(start)) {
        expect(isStart(edited(solution), start), level.id).toBe(false);
      }
    }
  });

  it('is not one with a changed value, a loose block or a block less', () => {
    const level = LEVELS.find((each) => programShape(startWorkspace(each)).blocks.length > 1)!;
    const start = startWorkspace(level);
    const number = edited(start, (workspace) => {
      workspace.getBlocksByType('math_number', false)[0]!.setFieldValue(987, 'NUM');
    });
    const loose = edited(start, (workspace) => {
      Blockly.serialization.blocks.append({ type: 'mp_move', x: 300, y: 300 }, workspace);
    });
    const less = edited(start, (workspace) => {
      workspace.getBlocksByType('mp_program', false)[0]!.getNextBlock()!.dispose(true);
    });
    for (const own of [number, loose, less]) expect(isStart(own, start)).toBe(false);
  });

  it('tells one variable from another', () => {
    const set = (name: string) =>
      programWorkspace(
        [{ type: 'variables_set', fields: { VAR: { id: `var-${name}` } } }],
        [],
        ['a', 'b'],
      );
    expect(isStart(edited(set('a')), set('a'))).toBe(true);
    expect(isStart(edited(set('b')), set('a'))).toBe(false);
  });
});
