import type { Words } from '../i18n/words';
import type { Measured } from '../ldraw/view3d';
import { ROBOT_MIDDLE } from '../ldraw/ruler';
import { THING, ZONE_MIDDLE } from './town-props';

/** A place the ruler's end snapped to, in the language shown: what it is, and its own name there. */
function placeWords(label: string, words: Words, name: (label: string) => string): string {
  if (label === ROBOT_MIDDLE) return words('measure.robotMiddle');
  if (label.startsWith(ZONE_MIDDLE)) {
    return words('measure.zoneMiddle', { name: name(label.slice(ZONE_MIDDLE.length)) });
  }
  if (label.startsWith(THING)) {
    return words('measure.thing', { name: name(label.slice(THING.length)) });
  }
  return name(label);
}

/**
 * What the ruler says under the mat. Its length and way are written on the mat, at the line's end;
 * here they are in words, with the names of the places its ends snapped to, in the language shown.
 */
export function measureWords(
  measured: Measured | null,
  words: Words,
  /** A zone's or a thing's name in the language shown (src/lib/learn/texts/). */
  name: (label: string) => string,
): string {
  const place = (label: string) => placeWords(label, words, name);
  if (!measured) return words('measure.start');
  if (!measured.to || measured.mm === null) {
    return measured.from.label
      ? words('measure.fromThen', { from: place(measured.from.label) })
      : words('measure.then');
  }
  const names = [
    measured.from.label && words('measure.from', { name: place(measured.from.label) }),
    measured.to.label && words('measure.to', { name: place(measured.to.label) }),
  ].filter(Boolean);
  const line = words('measure.line', {
    mm: measured.mm,
    names: names.length > 0 ? ` ${names.join(' ')}` : '',
    angle: measured.angleDeg ?? 0,
  });
  if (measured.turnDeg === null) return line;
  const turn = measured.turnDeg;
  const face =
    Math.abs(turn) < 1
      ? words('measure.straight')
      : words(turn > 0 ? 'measure.turnLeft' : 'measure.turnRight', { deg: Math.abs(turn) });
  return `${line} ${face}`;
}
