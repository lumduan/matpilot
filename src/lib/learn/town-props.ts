/**
 * Parcel Town in 3D (ADR 0022): little models for the look only, which nothing meets. A house
 * stands beside each house zone (not on it, where the robot stops), flowers grow in a flower bed,
 * trees in a park, and a building fills a city block the robot drives round.
 */
import type { Prop, RulerSnap } from '../ldraw/view3d';
import type { Goal } from './level';
import { SCENE_RGB, type Scene, type Zone } from './scene';

export const hexColour = (rgb: readonly [number, number, number]) =>
  (rgb[0] << 16) | (rgb[1] << 8) | rgb[2];

/** Half a house's size, and the room kept from the mat's edge, mm. */
const HOUSE = 40;
const EDGE = 10;

/**
 * Where a house stands beside its zone: on the mat, and on the side facing away from where the
 * robot starts, so a robot driving into the zone does not drive through the house first (a house
 * above a zone the robot reaches from above stood in its way).
 */
function besideZone(
  scene: Scene,
  zone: Zone,
  start: { readonly xMm: number; readonly yMm: number } | null,
): { xMm: number; yMm: number } | null {
  const cx = zone.xMm + zone.widthMm / 2;
  const cy = zone.yMm + zone.heightMm / 2;
  const spots = [
    { xMm: cx, yMm: zone.yMm + zone.heightMm + HOUSE + 5 },
    { xMm: zone.xMm + zone.widthMm + HOUSE + 5, yMm: cy },
    { xMm: zone.xMm - HOUSE - 5, yMm: cy },
    { xMm: cx, yMm: zone.yMm - HOUSE - 5 },
  ].filter(
    (at) =>
      at.xMm - HOUSE >= EDGE &&
      at.xMm + HOUSE <= scene.widthMm - EDGE &&
      at.yMm - HOUSE >= EDGE &&
      at.yMm + HOUSE <= scene.heightMm - EDGE,
  );
  if (!start) return spots[0] ?? null;
  // The way from the start to the zone, carried on past it: the spot most along it.
  const away = (at: { xMm: number; yMm: number }) =>
    (at.xMm - cx) * (cx - start.xMm) + (at.yMm - cy) * (cy - start.yMm);
  return spots.reduce<{ xMm: number; yMm: number } | null>(
    (best, at) => (!best || away(at) > away(best) ? at : best),
    null,
  );
}

/**
 * What stands on a zone, by the zone's name alone, in English, Thai or Spanish: a child who names a zone
 * "flower bed" (แปลงดอกไม้) sees flowers there, whatever else is chosen for it.
 */
function standsOn(name: string): 'house' | 'flowers' | 'trees' | 'building' | null {
  const has = (...words: readonly string[]) => words.some((word) => name.includes(word));
  if (has('house', 'บ้าน') || /\bcasas?\b/.test(name)) return 'house';
  // Before the park: สวนดอกไม้, a flower garden, has both words.
  if (has('flower', 'ดอกไม้', 'jardinera') || /\bflor(es)?\b/.test(name)) return 'flowers';
  // A park, not a car park nor a parking space.
  if ((/\bparks?\b/.test(name) && !/\bcar parks?\b/.test(name)) || has('สวน')) return 'trees';
  if (/\bparques?\b/.test(name)) return 'trees';
  if (/\b(block|cuadra)\b/.test(name) || has('building', 'ตึก', 'อาคาร', 'edificio')) {
    return 'building';
  }
  return null;
}

const FLOWERS = [SCENE_RGB.red, SCENE_RGB.yellow, SCENE_RGB.purple, SCENE_RGB.orange];

/** The zones these goals send the robot or a parcel to, where no tree or building may stand. */
const wanted = (goals: readonly Goal[]) =>
  new Set(goals.flatMap((goal) => ('zone' in goal && goal.kind !== 'avoid' ? [goal.zone] : [])));

/**
 * The props of a level's mat; `start`, where the robot starts, puts each house out of its way, and
 * `goals` keep trees and buildings off the zones the robot is sent to.
 */
export function townProps(
  scene: Scene,
  start: { readonly xMm: number; readonly yMm: number } | null = null,
  goals: readonly Goal[] = [],
): Prop[] {
  const props: Prop[] = [];
  const reached = wanted(goals);
  for (const zone of scene.zones.filter((each) => !each.hidden)) {
    const stands = standsOn(zone.label.toLowerCase());
    const colour = hexColour(SCENE_RGB[zone.colour]);
    if (stands === 'house') {
      const at =
        zone.kind === 'plain'
          ? { xMm: zone.xMm + zone.widthMm / 2, yMm: zone.yMm + zone.heightMm / 2 }
          : besideZone(scene, zone, start);
      if (at) props.push({ kind: 'house', ...at, colour });
    } else if (stands === 'flowers') {
      let n = 0;
      for (let y = zone.yMm + 35; y < zone.yMm + zone.heightMm - 20; y += 60) {
        for (let x = zone.xMm + 35; x < zone.xMm + zone.widthMm - 20; x += 60) {
          props.push({ kind: 'flower', xMm: x, yMm: y, colour: hexColour(FLOWERS[n % 4]!) });
          n += 1;
        }
      }
    } else if (stands === 'trees' && !reached.has(zone.id)) {
      for (const [fx, fy] of [
        [0.28, 0.3],
        [0.72, 0.35],
        [0.45, 0.72],
      ] as const) {
        props.push({
          kind: 'tree',
          xMm: zone.xMm + zone.widthMm * fx,
          yMm: zone.yMm + zone.heightMm * fy,
        });
      }
    } else if (stands === 'building' && !reached.has(zone.id)) {
      props.push({
        kind: 'building',
        xMm: zone.xMm + zone.widthMm / 2,
        yMm: zone.yMm + zone.heightMm / 2,
        sizeMm: Math.min(zone.widthMm, zone.heightMm) * 0.75,
        colour,
      });
    }
  }
  return props;
}

/** How the ruler's places begin, before their own names: ./ruler-words.ts says them in each language. */
export const ZONE_MIDDLE = 'the middle of the ';
export const THING = 'the ';

/**
 * Where the ruler's ends snap to (ADR 0022): the middle of each zone that is drawn and of each
 * parcel. (The robot's middle is always one too: the 3D view adds it.)
 */
export function rulerSnaps(scene: Scene): RulerSnap[] {
  return [
    ...scene.zones
      .filter((zone) => !zone.hidden)
      .map((zone) => ({
        xMm: zone.xMm + zone.widthMm / 2,
        yMm: zone.yMm + zone.heightMm / 2,
        label: `${ZONE_MIDDLE}${zone.label}`,
      })),
    ...scene.parcels.map((parcel) => ({
      xMm: parcel.xMm,
      yMm: parcel.yMm,
      label: `${THING}${parcel.label}`,
    })),
  ];
}
