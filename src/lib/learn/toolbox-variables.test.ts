/**
 * A Learn level's toolbox is drawn before its program's variables are loaded
 * (`../blocks/editor.ts`), so the blocks it offers must name their variables themselves: a block
 * that named its variable by id alone got a name Blockly made up, and a level offering two
 * variables (11-10, 2026-12-12) did not open at all.
 */
import * as Blockly from 'blockly/core';
import { beforeAll, describe, expect, it } from 'vitest';
import { registerBlocks } from '../blocks/register';
import { hasProgram } from './level';
import { ALL_LEVELS } from './projects';

beforeAll(() => registerBlocks());

// A guide and a race (ADR 0040) have no toolbox: levels.test.ts checks that they offer no block.
const offered = ALL_LEVELS.filter(hasProgram).map((level) => [level.id, level] as const);

describe.each(offered)('level %s’s toolbox', (_, level) => {
  it('draws on an empty workspace, its variables with the level’s own names', () => {
    const workspace = new Blockly.Workspace();
    try {
      for (const item of level.blocks) {
        if (item.kind !== 'block') continue;
        const state = Object.fromEntries(Object.entries(item).filter(([key]) => key !== 'kind'));
        expect(() =>
          Blockly.serialization.blocks.append(
            state as unknown as Blockly.serialization.blocks.State,
            workspace,
          ),
        ).not.toThrow();
      }
      const names = workspace
        .getVariableMap()
        .getAllVariables()
        .map((variable) => variable.getName())
        .filter((name) => !(level.variables ?? []).includes(name));
      // Device variables (motors, sensors) have names of their own; no made-up "i" or "j".
      expect(names.filter((name) => /^[a-z]$/.test(name))).toEqual([]);
    } finally {
      workspace.dispose();
    }
  });
});
