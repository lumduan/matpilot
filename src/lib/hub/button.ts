/**
 * The colours of the hub's round button in every picture of a run. The nine a block offers are the
 * swatches a child picks on it (../blocks/fields/images.ts), so the light has the colour of the
 * block. The other `pybricks.parameters.Color` names are by their hue and brightness:
 * https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/pybricks/parameters/pb_type_color.c#L21-L81
 * (brown is orange at half brightness, grey is white at half).
 */
import { SWATCH_COLOURS } from '../blocks/fields/images';

const DIMMER: Readonly<Record<string, string>> = { BROWN: '#a1662f', GRAY: '#9e9e9e' };

/** The button's colour as `#rrggbb`, or `null` when it is dark (`null`, or a name there is not). */
export function buttonColour(name: string | null): string | null {
  if (name === null) return null;
  if (Object.hasOwn(SWATCH_COLOURS, name)) return SWATCH_COLOURS[name]!;
  return Object.hasOwn(DIMMER, name) ? DIMMER[name]! : null;
}
