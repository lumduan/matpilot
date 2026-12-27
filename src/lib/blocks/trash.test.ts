// @vitest-environment jsdom
import * as Blockly from 'blockly/core';
import * as En from 'blockly/msg/en';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { hideShutBinScrollbar } from './trash';

/** The bars of every flyout that are shown: the toolbox's and the bin's. */
const shownBars = () =>
  [...document.querySelectorAll('.blocklyFlyoutScrollbar')].filter(
    (bar) => bar.getAttribute('display') !== 'none',
  );

function workspaceWithBin(horizontalLayout: boolean): Blockly.WorkspaceSvg {
  const element = document.createElement('div');
  document.body.append(element);
  return Blockly.inject(element, { horizontalLayout, trashcan: true, sounds: false });
}

beforeAll(() => Blockly.setLocale(En as unknown as Record<string, string>));
afterEach(() => document.body.replaceChildren());

describe('the bin’s scrollbar while the bin is shut', () => {
  it.each([
    ['above the blocks, as on a phone', true],
    ['beside them', false],
  ])('is not over the toolbox (the toolbox %s)', (_, horizontal) => {
    const workspace = workspaceWithBin(horizontal);
    // Blockly's own oversight, which this puts right: when an upgrade mends it, this fails, and
    // `hideShutBinScrollbar` can go.
    expect(shownBars()).toHaveLength(1);
    hideShutBinScrollbar(workspace);
    expect(shownBars()).toHaveLength(0);
    workspace.dispose();
  });

  it('comes back when the bin is opened, and goes again with it', () => {
    const workspace = workspaceWithBin(true);
    hideShutBinScrollbar(workspace);
    const flyout = workspace.trashcan!.flyout!;
    const told: boolean[] = [];
    const bar = flyout.getWorkspace().scrollbar!;
    const tell = bar.setContainerVisible.bind(bar);
    bar.setContainerVisible = (visible) => {
      told.push(visible);
      tell(visible);
    };
    flyout.setVisible(true);
    flyout.setVisible(false);
    expect(told).toEqual([true, false]);
    workspace.dispose();
  });

  it('is nothing to a workspace without a bin', () => {
    const element = document.createElement('div');
    document.body.append(element);
    const workspace = Blockly.inject(element, { trashcan: false, sounds: false });
    expect(() => hideShutBinScrollbar(workspace)).not.toThrow();
    workspace.dispose();
  });
});
