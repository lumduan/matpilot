/**
 * What the debug bar's values card shows (ADR 0036): the sensors the debug copy reads, then the
 * program's variables and a block of your own's inputs, each with its latest value and whether it
 * changed at the last step. The page puts them into words (src/components/blocks/DebugBar.tsx).
 */
import { shownName } from '../blocks/names-shown';
import type { DebugSensor, HubDebugCopy } from './copy';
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
      /** As the blocks name it (../blocks/names-shown.ts), not as the Python does. */
      readonly name: string;
      /** The tab it is in, when another tab has one Python calls the same: two of one name. */
      readonly tab: string | null;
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

/**
 * Whose value a name is, from the block it was last reported at: the child's own name for it, and
 * the tab when that is needed to tell it from another's. Every tab's variables are its own, and the
 * hub reports both as `count`.
 */
function whose(
  key: string,
  step: number | undefined,
  blocks: HubDebugCopy['blocks'],
): { readonly name: string; readonly tab: string | null } {
  const at = step === undefined ? undefined : blocks[step];
  const name = shownName(key, at?.names);
  // A shared variable, or an input of a block of your own: no tab's.
  if (!at?.names.has(key) || key.startsWith('setup.')) return { name, tab: null };
  const twin = blocks.some((block) => block.file !== at.file && block.names.has(key));
  return { name, tab: twin ? at.file.replace(/\.py$/, '') : null };
}

/** The rows of the values card: sensors in the copy's order, then variables as they first came. */
export function debugRows(
  snapshot: DebugSnapshot,
  { sensors, blocks }: Pick<HubDebugCopy, 'sensors' | 'blocks'>,
): DebugRow[] {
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
      ...whose(key, snapshot.reportedAt.get(key), blocks),
      value,
      changed: snapshot.changed.has(key),
    });
  }
  return rows;
}
