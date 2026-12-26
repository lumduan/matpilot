import * as Blockly from 'blockly/core';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { loadWorkspace, registerBlocks } from './register';
import { STARTER_WORKSPACE, programContents } from './starter';

const opened: Blockly.Workspace[] = [];
beforeAll(() => registerBlocks());
afterEach(() => opened.splice(0).forEach((workspace) => workspace.dispose()));

/** A program as the editor holds it, changed by `change`, and saved as the editor saves it. */
function saved(state: object, change: (workspace: Blockly.Workspace) => void = () => undefined) {
  const workspace = new Blockly.Workspace();
  opened.push(workspace);
  loadWorkspace(workspace, state);
  change(workspace);
  return [{ workspace: Blockly.serialization.workspaces.save(workspace) }];
}
const EMPTY = { blocks: { languageVersion: 0, blocks: [] } };

describe('what a program is', () => {
  it('the starter program, also moved about, is nobody’s work', () => {
    expect(programContents(saved(STARTER_WORKSPACE))).toBe('starter');
    expect(
      programContents(
        saved(STARTER_WORKSPACE, (workspace) => {
          workspace.getTopBlocks(false)[0]!.moveBy(120, 60);
        }),
      ),
    ).toBe('starter');
  });

  it('one number changed, a block more or a tab more makes it somebody’s', () => {
    expect(
      programContents(
        saved(STARTER_WORKSPACE, (workspace) => {
          workspace.getBlocksByType('math_number', false)[0]!.setFieldValue('5', 'NUM');
        }),
      ),
    ).toBe('own');
    expect(
      programContents(saved(STARTER_WORKSPACE, (workspace) => void workspace.newBlock('mp_print'))),
    ).toBe('own');
    expect(programContents([...saved(STARTER_WORKSPACE), { workspace: EMPTY }])).toBe('own');
  });

  it('only the first block, or no block at all, is an empty program', () => {
    expect(programContents(saved(EMPTY))).toBe('empty');
    expect(programContents([{ workspace: EMPTY }, { workspace: EMPTY }])).toBe('empty');
    expect(programContents(saved(EMPTY, (workspace) => void workspace.newBlock('mp_print')))).toBe(
      'own',
    );
  });
});
