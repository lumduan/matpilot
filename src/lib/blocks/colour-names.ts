/**
 * The colours' names on the blocks (ADR 0052): "colour sensor D sees ●", "●" and "set button light
 * to ●" show a colour as a circle alone, and the red and the green one look the same to somebody
 * without green cones. With "Colours' names" switched on (src/lib/theme/colour-names.ts) each circle has its
 * name beside it, on the block and in its list, in the language the blocks speak.
 *
 * Only the picture changes, as with the blocks' language (./language.ts): the values, the program
 * and its Python are the same, and the editor makes its blocks again when the switch is pressed
 * (./editor.ts).
 */
import { colourNames } from '../theme/colour-names';
import type { BlockJson } from './definitions';
import { namedSwatch, type Picture } from './fields/images';

const isSwatch = (label: unknown): label is Picture =>
  typeof label === 'object' && label !== null && 'swatch' in label;

/** A JSON block with each of its colour circles named; one with none is the same object. */
export function nameColours(json: BlockJson): BlockJson {
  let named: BlockJson | null = null;
  for (const [key, args] of Object.entries(json)) {
    if (!/^args\d+$/.test(key) || !Array.isArray(args)) continue;
    const fields = args as readonly {
      readonly options?: readonly (readonly [unknown, string])[];
    }[];
    if (!fields.some((field) => field.options?.some?.(([label]) => isSwatch(label)))) continue;
    named = {
      ...(named ?? json),
      [key]: fields.map((field) =>
        field.options?.some?.(([label]) => isSwatch(label))
          ? {
              ...field,
              options: field.options.map(([label, value]) => [
                isSwatch(label) ? namedSwatch(label) : label,
                value,
              ]),
            }
          : field,
      ),
    };
  }
  return named ?? json;
}

/** The block as it is shown now: with the names while they are switched on. */
export const withColourNames = (json: BlockJson): BlockJson =>
  colourNames() ? nameColours(json) : json;
