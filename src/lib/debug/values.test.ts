import { describe, expect, it } from 'vitest';
import type { DebugSensor } from './copy';
import { DEBUG_OFF, type DebugSnapshot } from './session';
import type { HubDebugCopy } from './copy';
import { colourOf, debugRows } from './values';

const SENSORS: DebugSensor[] = [
  { key: '#Dr', port: 'D', kind: 'ColorSensor', reading: 'reflection', name: 'eye' },
  { key: '#Dc', port: 'D', kind: 'ColorSensor', reading: 'color', name: 'eye' },
  { key: '#Ed', port: 'E', kind: 'UltrasonicSensor', reading: 'distance', name: 'sonar' },
];

/** Step n's block, in a file whose child gave these names. */
const step = (
  n: number,
  file: string,
  names: Record<string, string>,
): HubDebugCopy['blocks'][number] => ({
  n,
  tabId: file,
  blockId: `b${n}`,
  file,
  line: n + 1,
  names: new Map(Object.entries(names)),
});
const BLOCKS = [
  step(0, 'main.py', { count: 'count', _E0_B8_81: 'ก', 'setup.score': 'score' }),
  step(1, 'arm.py', { count: 'Count!', 'setup.score': 'score' }),
  // Inside a block of your own with an input called "side".
  step(2, 'arm.py', { count: 'Count!', 'setup.score': 'score' }),
];

describe('the values card (ADR 0036)', () => {
  it('lists the sensors read, in order, then the variables as they first came', () => {
    const snapshot: DebugSnapshot = {
      ...DEBUG_OFF,
      values: new Map<string, string | number>([
        ['count', 2],
        ['#Dc', 'Color.BLACK'],
        ['setup.score', 10],
        ['#Dr', 45],
      ]),
      reportedAt: new Map([
        ['count', 0],
        ['setup.score', 0],
      ]),
      changed: new Set(['setup.score', '#Dr']),
    };
    const rows = debugRows(snapshot, { sensors: SENSORS, blocks: BLOCKS });
    expect(rows.map((row) => [row.kind, row.key, row.value, row.changed])).toEqual([
      ['sensor', '#Dr', 45, true],
      ['sensor', '#Dc', 'Color.BLACK', false],
      ['variable', 'count', 2, false],
      ['variable', 'setup.score', 10, true],
    ]);
    // A shared variable is named as the blocks name it.
    expect(rows.at(-1)).toMatchObject({ name: 'score' });
  });

  it('names a value as the child does, by the tab it was last reported from', () => {
    const at = (reportedAt: [string, number][]) =>
      debugRows(
        {
          ...DEBUG_OFF,
          values: new Map(reportedAt.map(([key]) => [key, 1])),
          reportedAt: new Map(reportedAt),
        },
        { sensors: SENSORS, blocks: BLOCKS },
      ).map((row) => (row.kind === 'variable' ? [row.name, row.tab] : null));
    expect(
      at([
        ['_E0_B8_81', 0],
        ['setup.score', 1],
        ['side', 2],
      ]),
    ).toEqual([
      ['ก', null],
      ['score', null],
      ['side', null],
    ]);
    // Both tabs have a variable Python calls `count`: the row says whose value it has now.
    expect(at([['count', 0]])).toEqual([['count', 'main']]);
    expect(at([['count', 1]])).toEqual([['Count!', 'arm']]);
  });

  it('names the colours the hub prints, and nothing else', () => {
    expect(colourOf('Color.BLACK')).toBe('BLACK');
    expect(colourOf('Color.NONE')).toBe('NONE');
    expect(colourOf('Color(h=1, s=2, v=3)')).toBeNull();
    expect(colourOf('Color.PINK')).toBeNull();
    expect(colourOf(3)).toBeNull();
  });
});
