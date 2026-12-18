/**
 * What the debug bar's values card shows (ADR 0036): the sensors the debug copy reads, then the
 * program's variables and a block of your own's inputs, each with its latest value and whether it
 * changed at the last step. The page puts them into words (src/components/blocks/DebugBar.tsx).
 */
import type { DebugSensor } from './copy';
import type { DebugValue } from './lines';
import type { DebugSnapshot } from './session';

export type DebugRow =
  | {
      readonly kind: 'sensor';
      readonly key: string;
      readonly sensor: DebugSensor;
      readonly value: DebugValue;
      readonly changed: boolean;
    }
  | {
      readonly kind: 'variable';
      readonly key: string;
      /** As the blocks name it: a shared variable's `setup.` is left out. */
      readonly name: string;
      readonly value: DebugValue;
      readonly changed: boolean;
    };

/** The colours Pybricks names a reading by (`Color.BLACK`), as the debug bar's words name them. */
export const COLOURS = [
  'BLACK',
  'BLUE',
  'BROWN',
  'CYAN',
  'GRAY',
  'GREEN',
  'MAGENTA',
  'NONE',
  'ORANGE',
  'RED',
  'VIOLET',
  'WHITE',
  'YELLOW',
] as const;

export type Colour = (typeof COLOURS)[number];

/** The colour a value names (`Color.RED`, as the hub prints one), or null. */
export function colourOf(value: DebugValue): Colour | null {
  if (typeof value !== 'string') return null;
  const match = /^Color\.([A-Z]+)$/.exec(value);
  const name = match?.[1] as Colour | undefined;
  return name && COLOURS.includes(name) ? name : null;
}

/** The rows of the values card: sensors in the copy's order, then variables as they first came. */
export function debugRows(snapshot: DebugSnapshot, sensors: readonly DebugSensor[]): DebugRow[] {
  const rows: DebugRow[] = [];
  for (const sensor of sensors) {
    if (!snapshot.values.has(sensor.key)) continue;
    rows.push({
      kind: 'sensor',
      key: sensor.key,
      sensor,
      value: snapshot.values.get(sensor.key) ?? null,
      changed: snapshot.changed.has(sensor.key),
    });
  }
  for (const [key, value] of snapshot.values) {
    if (key.startsWith('#')) continue;
    rows.push({
      kind: 'variable',
      key,
      name: key.replace(/^setup\./, ''),
      value,
      changed: snapshot.changed.has(key),
    });
  }
  return rows;
}
