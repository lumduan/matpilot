/**
 * Which things on a Learn level's mat need their colour's name written beside them, when "Colours'
 * names" is switched on (ADR 0052; src/lib/theme/colour-names.ts): each parcel whose colour says
 * which it is (it has no words on it), and each coloured zone. A zone whose own name on the mat says its colour ("Green house")
 * needs it only while that name is too small in the view to be read (`printedMm`, which the 3D
 * view decides: src/lib/ldraw/tag-places.ts). Grey is the mat's "no colour" (a start area, a depot):
 * never named.
 *
 * Only for the eye: the words lie over the 3D view, so the scene, its picture and what the robot's
 * colour sensor reads (./scene.ts, `scenePixels`) know nothing of them.
 */
import type { ViewTag } from '../ldraw/tag-places';
import { nameHeightMm } from './scene-picture';
import type { Scene, SceneColour } from './scene';

/** Whether a name, as the levels are written in English, says this colour: "Green card 2". */
export const saysColour = (label: string, colour: SceneColour): boolean =>
  new RegExp(`\\b${colour}\\b`, 'i').test(label);

/** The colours' names a level's mat needs, each at its zone or over its parcel. */
export function colourTags(
  scene: Scene,
  nameOf: (colour: SceneColour) => string,
): readonly ViewTag[] {
  const zones = scene.zones
    .filter((zone) => !zone.hidden && zone.colour !== 'grey')
    .map((zone) => ({
      id: zone.id,
      text: nameOf(zone.colour),
      xMm: zone.xMm + zone.widthMm / 2,
      yMm: zone.yMm + zone.heightMm / 2,
      widthMm: zone.widthMm,
      heightMm: zone.heightMm,
      ...(saysColour(zone.label, zone.colour) ? { printedMm: nameHeightMm(zone) } : {}),
    }));
  // Parcels of one colour, called "parcel 1" and "parcel 2", are not asked for by it.
  const mixed = new Set(scene.parcels.map((parcel) => parcel.colour)).size > 1;
  const parcels = scene.parcels
    .filter(({ label, colour }) => colour !== 'grey' && (mixed || saysColour(label, colour)))
    .map((parcel) => ({
      id: parcel.id,
      text: nameOf(parcel.colour),
      xMm: parcel.xMm,
      yMm: parcel.yMm,
      onSolid: true as const,
    }));
  return [...zones, ...parcels];
}

/** A capital letter alone is read on the mat from this height in the view, CSS pixels. */
const LETTER_PX = 7;

/**
 * A, B and C over the areas of a predict level's answers, for a window where the letters on the mat
 * are too small: on a phone they were 5 px high, and the question asks for them. Answers with a name of
 * their own ("spot 1") are found by their colour or place.
 */
export const answerTags = (scene: Scene, choices: readonly string[]): readonly ViewTag[] =>
  scene.zones
    .filter((zone) => choices.includes(zone.id) && /^[A-Z]$/.test(zone.label))
    .map((zone) => ({
      id: `answer-${zone.id}`,
      text: zone.label,
      xMm: zone.xMm + zone.widthMm / 2,
      yMm: zone.yMm + zone.heightMm / 2,
      widthMm: zone.widthMm,
      heightMm: zone.heightMm,
      printedMm: nameHeightMm(zone),
      readPx: LETTER_PX,
    }));
