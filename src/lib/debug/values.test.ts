import { describe, expect, it } from 'vitest';
import type { DebugSensor } from './copy';
import { DEBUG_OFF, type DebugSnapshot } from './session';
import { colourOf, debugRows } from './values';

const SENSORS: DebugSensor[] = [
  { key: '#Dr', port: 'D', kind: 'ColorSensor', reading: 'reflection', name: 'eye' },
  { key: '#Dc', port: 'D', kind: 'ColorSensor', reading: 'color', name: 'eye' },
  { key: '#Ed', port: 'E', kind: 'UltrasonicSensor', reading: 'distance', name: 'sonar' },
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
      changed: new Set(['setup.score', '#Dr']),
    };
    const rows = debugRows(snapshot, SENSORS);
    expect(rows.map((row) => [row.kind, row.key, row.value, row.changed])).toEqual([
      ['sensor', '#Dr', 45, true],
      ['sensor', '#Dc', 'Color.BLACK', false],
      ['variable', 'count', 2, false],
      ['variable', 'setup.score', 10, true],
    ]);
    // A shared variable is named as the blocks name it.
    expect(rows.at(-1)).toMatchObject({ name: 'score' });
  });

  it('names the colours the hub prints, and nothing else', () => {
    expect(colourOf('Color.BLACK')).toBe('BLACK');
    expect(colourOf('Color.NONE')).toBe('NONE');
    expect(colourOf('Color(h=1, s=2, v=3)')).toBeNull();
    expect(colourOf('Color.PINK')).toBeNull();
    expect(colourOf(3)).toBeNull();
  });
});
