/**
 * The run's timeline (ADR 0025): the simulation notes each `multitask`'s parts as a generated
 * program runs, and they are named in the blocks' words.
 */
import * as Blockly from 'blockly/core';
import { beforeAll, describe, expect, it } from 'vitest';
import { WHEN_BLOCK } from '../blocks/events';
import { generateTabs } from '../blocks/generator';
import { loadWorkspace, registerBlocks } from '../blocks/register';
import { MAIN_TAB_ID, type ProgramTab } from '../blocks/tabs';
import { TASKS_BLOCK } from '../blocks/tasks';
import { runResultOnTestMat } from './expect-runs';
import { seconds, timelineGroups } from './timeline';

type State = Record<string, unknown>;
const num = (value: number) => ({ shadow: { type: 'math_number', fields: { NUM: value } } });
const waitFor = (s: number): State => ({ type: 'mp_wait_seconds', inputs: { SECONDS: num(s) } });
const chain = (blocks: State[]): State | undefined =>
  blocks.reduceRight<State | undefined>(
    (next, block) => (next ? { ...block, next: { block: next } } : block),
    undefined,
  );

function python(program: State[], tops: State[] = []): string {
  const workspace = new Blockly.Workspace();
  try {
    const body = chain(program);
    loadWorkspace(workspace, {
      blocks: {
        languageVersion: 0,
        blocks: [
          { type: 'mp_program', x: 0, y: 0, ...(body ? { next: { block: body } } : {}) },
          ...tops,
        ],
      },
    });
    const tabs: ProgramTab[] = [{ id: MAIN_TAB_ID, name: 'main', workspace }];
    return generateTabs(tabs).code;
  } finally {
    workspace.dispose();
  }
}

const together = (places: State[][], mode: 'ALL' | 'RACE'): State => ({
  type: TASKS_BLOCK,
  fields: { MODE: mode },
  extraState: { parts: places.length },
  inputs: Object.fromEntries(places.map((blocks, i) => [`DO${i}`, { block: chain(blocks) }])),
});

beforeAll(() => registerBlocks());

describe('the run’s timeline', () => {
  it('has a row for each place: “wait for all” waits for the longest', async () => {
    const result = await runResultOnTestMat(
      python([together([[waitFor(1)], [waitFor(2)]], 'ALL'), waitFor(0.5)]),
    );
    const groups = timelineGroups(result.tasks ?? [], result.timeMs);
    expect(groups).toHaveLength(1);
    expect(groups[0]!.title).toBe('at the same time, wait for all');
    const [one, two] = groups[0]!.rows;
    expect([one!.label, one!.ending, two!.label, two!.ending]).toEqual([
      'place 1',
      'done',
      'place 2',
      'done',
    ]);
    // One second and two seconds long, to a round of the run loop.
    expect(Math.abs(one!.to - one!.from - 1000)).toBeLessThanOrEqual(10);
    expect(Math.abs(two!.to - two!.from - 2000)).toBeLessThanOrEqual(10);
  });

  it('shows the parts “until the first one finishes” stops', async () => {
    const result = await runResultOnTestMat(
      python([
        together(
          [[waitFor(1)], [{ type: 'mp_forever', inputs: { DO: { block: waitFor(0.1) } } }]],
          'RACE',
        ),
      ]),
    );
    const [group] = timelineGroups(result.tasks ?? [], result.timeMs);
    expect(group!.title).toBe('at the same time, until the first one finishes');
    expect(group!.rows.map((row) => row.ending)).toEqual(['done', 'stopped']);
    expect(Math.abs(group!.rows[1]!.to - group!.rows[0]!.to)).toBeLessThanOrEqual(10);
  });

  it('names the program and its “when” blocks, stopped when the program ends', async () => {
    const when: State = {
      type: WHEN_BLOCK,
      x: 0,
      y: 300,
      inputs: { CONDITION: { block: { type: 'logic_boolean', fields: { BOOL: 'FALSE' } } } },
      next: { block: { type: 'mp_sound_beep' } },
    };
    const result = await runResultOnTestMat(python([waitFor(1.5)], [when]));
    const [group] = timelineGroups(result.tasks ?? [], result.timeMs);
    expect(group!.title).toBe('The program and its “when” blocks');
    expect(group!.rows.map((row) => [row.label, row.ending])).toEqual([
      ['the program', 'done'],
      ['“when” block 1', 'stopped'],
    ]);
  });

  it('has none for a program that does one thing at a time, and counts places per block', () => {
    expect(timelineGroups([], 1000)).toEqual([]);
    const groups = timelineGroups(
      [
        {
          race: false,
          start: 0,
          tasks: [
            { name: 'part_3', end: 500, cut: false },
            { name: 'part_4', end: null, cut: false },
          ],
        },
      ],
      800,
    );
    expect(groups[0]!.rows).toEqual([
      { label: 'place 1', from: 0, to: 500, ending: 'done' },
      { label: 'place 2', from: 0, to: 800, ending: 'running' },
    ]);
    expect(seconds(2449)).toBe('2.4 s');
  });

  it('names the navigator beside the program (ADR 0027)', () => {
    const groups = timelineGroups(
      [
        {
          race: true,
          start: 0,
          tasks: [
            { name: 'main', end: 3000, cut: false },
            { name: 'navigator', end: 3000, cut: true },
            { name: 'when_1', end: 3000, cut: true },
          ],
        },
      ],
      3000,
    );
    expect(groups[0]!.title).toBe('The program, the navigator and the “when” blocks');
    expect(groups[0]!.rows.map((row) => row.label)).toEqual([
      'the program',
      'the navigator',
      '“when” block 1',
    ]);
    const alone = timelineGroups(
      [
        {
          race: true,
          start: 0,
          tasks: [
            { name: 'main', end: 3000, cut: false },
            { name: 'navigator', end: 3000, cut: true },
          ],
        },
      ],
      3000,
    );
    expect(alone[0]!.title).toBe(
      'The program and the navigator, which keeps track of where the robot is',
    );
  });
});
