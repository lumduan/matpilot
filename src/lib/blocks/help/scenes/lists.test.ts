// @vitest-environment jsdom
/**
 * The list blocks' pictures (./lists.ts, ADR 0041): every list block, made as the toolbox makes it,
 * has its picture, with the list's name, the place and the thing the child typed.
 */
import * as Blockly from 'blockly/core';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { addToList, forEachIn, itemOf, setItemOf, takeOut, variable } from '../../../learn/blocks';
import type { BlockState } from '../../../learn/program';
import { LIST_CONTENTS } from '../../lists';
import { LIST_BLOCKS } from '../../names';
import { registerBlocks } from '../../register';
import { sceneSourceOf } from '../card';
import { drawScene } from '../draw';
import { sceneOf } from '../scene';
import { LISTS } from './lists';

let workspace: Blockly.Workspace;

beforeAll(() => {
  registerBlocks();
  workspace = new Blockly.Workspace();
});

afterAll(() => workspace.dispose());

const scene = (state: BlockState) =>
  sceneOf(
    sceneSourceOf(
      Blockly.serialization.blocks.append(
        state as unknown as Blockly.serialization.blocks.State,
        workspace,
      ),
    ),
  );
/** The words of a picture: numbers, and what the child typed. */
const wordsOf = (state: BlockState) =>
  [...drawScene(scene(state)!).querySelectorAll('text')].map((text) => text.textContent);

describe('the list blocks’ pictures', () => {
  it('picture every list block of the toolbox, with its list’s name', () => {
    const seen = new Set<string>();
    for (const item of LIST_CONTENTS) {
      if (item.type === 'variables_get') continue;
      const { kind: _kind, ...state } = item;
      void _kind;
      const block = state as unknown as BlockState;
      expect(scene(block), block.type).toMatchObject({ group: 'lists', list: 'my_list' });
      expect(wordsOf(block)).toContain('my_list');
      seen.add(block.type);
    }
    expect([...seen].sort()).toEqual([...LISTS.types].sort());
    expect(LISTS.types).toEqual(Object.values(LIST_BLOCKS));
  });

  it('show what was typed: the thing, the place and the end', () => {
    expect(scene(addToList('route', -90))).toMatchObject({ kind: 'add', value: '-90' });
    expect(wordsOf(addToList('route', -90))).toContain('-90');
    // A thing that is not typed in is a shape.
    expect(scene(addToList('route', variable('n')))).toMatchObject({ kind: 'add', value: null });
    expect(scene(forEachIn('route', 'stop'))).toMatchObject({ kind: 'each', item: 'stop' });
    expect(scene(takeOut('route', 'FIRST'))).toMatchObject({ kind: 'take', end: 'FIRST' });
    expect(scene(takeOut('route', 'LAST'))).toMatchObject({ kind: 'take', end: 'LAST' });
    expect(scene(setItemOf('route', 2, 45))).toMatchObject({ kind: 'set', place: 2, value: '45' });
  });

  it('number the boxes from 1, and reach a place further on', () => {
    expect(wordsOf(itemOf('route', 2))).toEqual(['route', '1', '2', '3', '4']);
    expect(wordsOf(itemOf('route', 12))).toEqual(['route', '10', '11', '12', '13']);
    // A place no list has is drawn as the first.
    expect(scene(itemOf('route', 0))).toMatchObject({ place: 1 });
  });
});
