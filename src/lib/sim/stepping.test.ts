import { describe, expect, it } from 'vitest';
import type { TaskGroup } from './runner';
import {
  momentAt,
  nextOfBlock,
  runCounts,
  runningAt,
  stepAtTime,
  stepsOf,
  valuesAt,
  type StepBlockRef,
  type StepMark,
  type StepReading,
} from './stepping';

const block = (n: number, blockId: string, line: number): StepBlockRef => ({
  n,
  tabId: 'main',
  blockId,
  file: 'main.py',
  line,
});

// "set crossings to 0, repeat until crossings = 3: move until red, change crossings by 1".
const BLOCKS = [
  block(0, 'start', 18),
  block(1, 'set', 19),
  block(2, 'loop', 20),
  block(3, 'until', 21),
  block(4, 'change', 24),
];
const MARKS: StepMark[] = [
  { n: 0, timeMs: 0, part: null },
  { n: 1, timeMs: 0, part: null },
  { n: 2, timeMs: 0, part: null, variables: { crossings: 0 } },
  { n: 3, timeMs: 0, part: null },
  { n: 4, timeMs: 850, part: null },
  { n: 2, timeMs: 850, part: null, variables: { crossings: 1 } },
  { n: 3, timeMs: 850, part: null },
  { n: 4, timeMs: 1750, part: null },
  { n: 2, timeMs: 1750, part: null, variables: { crossings: 2 } },
];
const READINGS: StepReading[] = [
  { timeMs: 0, port: 'D', kind: 'color', value: 'white' },
  { timeMs: 850, port: 'D', kind: 'color', value: 'red' },
  { timeMs: 900, port: 'D', kind: 'color', value: 'white' },
  { timeMs: 1750, port: 'D', kind: 'color', value: 'red' },
];

describe('the steps of a run', () => {
  const steps = stepsOf(MARKS, BLOCKS);

  it('are each block each time it ran, in order, with its line', () => {
    expect(steps.map((step) => step.blockId)).toEqual([
      'start',
      'set',
      'loop',
      'until',
      'change',
      'loop',
      'until',
      'change',
      'loop',
    ]);
    expect(steps[4]).toMatchObject({ index: 4, line: 24, timeMs: 850, file: 'main.py' });
  });

  it('leave out a note whose block is not in the table', () => {
    expect(stepsOf([{ n: 99, timeMs: 0, part: null }, ...MARKS], BLOCKS)).toHaveLength(9);
  });

  it('find the step at a time: the last one started by then', () => {
    expect(stepAtTime(steps, 0)).toBe(3);
    expect(stepAtTime(steps, 400)).toBe(3);
    expect(stepAtTime(steps, 850)).toBe(6);
    expect(stepAtTime(steps, 99_999)).toBe(8);
    expect(stepAtTime([], 5)).toBe(0);
  });

  it('jump to the next time a block runs, or back to its first', () => {
    expect(nextOfBlock(steps, 'change', 0)).toBe(4);
    expect(nextOfBlock(steps, 'change', 4)).toBe(7);
    expect(nextOfBlock(steps, 'change', 7)).toBe(4);
    expect(nextOfBlock(steps, 'nowhere', 0)).toBeNull();
  });

  it('count how many times each block has run so far', () => {
    const counts = runCounts(steps, 6);
    expect(counts.get('loop')).toBe(2);
    expect(counts.get('until')).toBe(2);
    expect(counts.get('change')).toBe(1);
    expect(runCounts(steps, 0).get('set')).toBeUndefined();
  });

  it('give the values as a block starts, and what changed', () => {
    const at5 = valuesAt(steps, READINGS, 5);
    expect(at5.variables).toEqual([['crossings', 1]]);
    expect(at5.changed.has('crossings')).toBe(true);
    expect(at5.readings).toEqual([{ timeMs: 850, port: 'D', kind: 'color', value: 'red' }]);
    const at6 = valuesAt(steps, READINGS, 6);
    expect(at6.changed.has('crossings')).toBe(false);
    // Same time as step 5: the reading did not change since.
    expect(at6.changed.has('D:color')).toBe(false);
    const at7 = valuesAt(steps, READINGS, 7);
    expect(at7.changed.has('D:color')).toBe(true);
    expect(valuesAt(steps, READINGS, 0).variables).toEqual([]);
  });
});

describe('which block each part is at (D5 B)', () => {
  // "at the same time": place 1 drives 1.5 s, place 2 opens the claw 0.6 s; then close.
  const blocks = [
    block(0, 'start', 1),
    block(1, 'tasks', 2),
    block(2, 'drive', 3),
    block(3, 'open', 5),
    block(4, 'close', 8),
  ];
  const marks: StepMark[] = [
    { n: 0, timeMs: 0, part: 'main' },
    { n: 1, timeMs: 0, part: 'main' },
    { n: 2, timeMs: 0, part: 'part_1' },
    { n: 3, timeMs: 0, part: 'part_2' },
    { n: 4, timeMs: 1500, part: 'main' },
  ];
  const tasks: TaskGroup[] = [
    {
      race: false,
      start: 0,
      tasks: [
        { name: 'part_1', end: 1500, cut: false },
        { name: 'part_2', end: 600, cut: false },
      ],
    },
  ];
  const steps = stepsOf(marks, blocks);
  const waits = (id: string) => id === 'tasks';
  const glow = (index: number) =>
    runningAt(steps, index, tasks, 2100, waits).map(
      (each) => `${each.blockId}${each.current ? '*' : ''}`,
    );

  it('keeps every running place glowing, not the block that waits for them', () => {
    expect(glow(2)).toEqual(['drive*']);
    expect(glow(3)).toEqual(['open*', 'drive']);
  });

  it('lets a place go when it has finished', () => {
    // At 1.5 s both places are done; main closes the claw.
    expect(glow(4)).toEqual(['close*']);
  });

  it('is only the step’s block without run_task', () => {
    const plain = stepsOf(MARKS, BLOCKS);
    expect(runningAt(plain, 4, [], 2000)).toEqual([
      { blockId: 'change', part: null, index: 4, current: true },
    ]);
  });

  it('keeps the program’s block glowing beside a "when" block', () => {
    const whenMarks: StepMark[] = [
      { n: 0, timeMs: 0, part: 'main' },
      { n: 2, timeMs: 0, part: 'main' },
      { n: 3, timeMs: 400, part: 'when_1' },
    ];
    const program: TaskGroup[] = [
      {
        race: true,
        start: 0,
        tasks: [
          { name: 'main', end: null, cut: false },
          { name: 'when_1', end: null, cut: false },
        ],
      },
    ];
    const whenSteps = stepsOf(whenMarks, blocks);
    expect(
      runningAt(whenSteps, 2, program, 3000).map((each) => [each.blockId, each.current]),
    ).toEqual([
      ['open', true],
      ['drive', false],
    ]);
  });
});

describe('the run at a step’s time', () => {
  const pose = (xMm: number) => ({ xMm, yMm: 100, headingDeg: 90 });
  const frames = [
    { t: 0, pose: pose(0), parts: [0] },
    { t: 20, pose: pose(4), parts: [10] },
    { t: 40, pose: pose(8), parts: [20] },
  ];
  const events = [
    { t: 0, kind: 'light' as const, text: 'green' },
    { t: 10, kind: 'print' as const, text: 'hello' },
    { t: 30, kind: 'sound' as const, text: 'beep' },
  ];

  it('is the last frame and the last light, display and sound by then', () => {
    expect(momentAt(frames, events, 25)).toEqual({
      pose: pose(4),
      parts: [10],
      light: 'green',
      display: null,
      sound: null,
    });
    expect(momentAt(frames, events, 99).sound).toBe('beep');
    expect(momentAt([], [], 5)).toEqual({
      pose: null,
      parts: [],
      light: null,
      display: null,
      sound: null,
    });
  });
});
