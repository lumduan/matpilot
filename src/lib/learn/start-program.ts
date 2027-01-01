/**
 * Whether a program kept for a level is only what the level starts with. The editor keeps a program as
 * soon as its level is opened, so a child who looked at a level and went on has one that says nothing
 * of theirs (two at one computer, ./pair.ts).
 *
 * Blockly is imported here: a page loads this module only when it has to ask.
 */
import * as Blockly from 'blockly/core';
import { loadWorkspace, registerBlocks } from '../blocks/register';
import type { WorkspaceState } from './program';

/** The whole workspace as Blockly keeps it, less the blocks' own ids and places. */
function asKept(state: WorkspaceState): string {
  registerBlocks();
  const workspace = new Blockly.Workspace();
  try {
    loadWorkspace(workspace, state);
    return JSON.stringify(
      Blockly.serialization.workspaces.save(workspace),
      function (this: unknown, key, value: unknown) {
        const block = typeof this === 'object' && this !== null && 'type' in this;
        return block && ['id', 'x', 'y'].includes(key) ? undefined : value;
      },
    );
  } finally {
    workspace.dispose();
  }
}

/** The same blocks with the same values, loose ones and blocks of your own as well. */
export const isStart = (kept: WorkspaceState, start: WorkspaceState): boolean =>
  asKept(kept) === asKept(start);
