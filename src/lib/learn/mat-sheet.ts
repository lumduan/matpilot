/**
 * A Learn level's mat in words, to set it up for the real robot (ADR 0022): every coloured area,
 * line, parcel and block with its size and place in millimetres, counted from the mat's
 * bottom-left corner (x across, y up, as the course's mats are), and where to put the robot down.
 * The places the goals check but the mat does not draw (hidden zones) are left out.
 */
import type { Scene } from './scene';

export interface SheetItem {
  /** What it is: "Blue house", "black line", "parcel". */
  readonly what: string;
  /** Its colour and size in words: "blue, 200 × 200 mm". */
  readonly looks: string;
  /** Where it goes: "from 350 to 550 mm across, 650 to 850 mm up". */
  readonly place: string;
}

export interface MatSheet {
  /** The mat itself: "1200 × 900 mm, white, with a 100 mm grid". */
  readonly mat: string;
  readonly items: readonly SheetItem[];
  /** Where and which way the robot is put down. */
  readonly robot: string;
}

const mm = (value: number) => `${Math.round(value)}`;
const point = ([x, y]: readonly [number, number]) => `${mm(x)} across, ${mm(y)} up`;

/** Which way the robot faces, in words, counter-clockwise from facing right (+x). */
export function facingWords(headingDeg: number): string {
  const heading = ((Math.round(headingDeg) % 360) + 360) % 360;
  const named: Record<number, string> = {
    0: 'facing right (along the mat)',
    90: 'facing up the mat',
    180: 'facing left',
    270: 'facing down the mat',
  };
  if (named[heading]) return named[heading];
  const nearest = (Math.round(heading / 90) * 90) % 360;
  const off = heading - nearest > 180 ? heading - nearest - 360 : heading - nearest;
  return `${named[nearest]}, turned ${Math.abs(off)}° to the ${off > 0 ? 'left' : 'right'}`;
}

export function matSheet(
  scene: Scene,
  start: { readonly xMm: number; readonly yMm: number; readonly headingDeg: number },
): MatSheet {
  const items: SheetItem[] = [];
  for (const zone of scene.zones.filter((each) => !each.hidden)) {
    items.push({
      what: zone.label,
      looks: `${zone.colour}, ${mm(zone.widthMm)} × ${mm(zone.heightMm)} mm`,
      place: `from ${mm(zone.xMm)} to ${mm(zone.xMm + zone.widthMm)} mm across, ${mm(zone.yMm)} to ${mm(zone.yMm + zone.heightMm)} mm up`,
    });
  }
  for (const road of scene.roads) {
    const first = road.points[0]!;
    const last = road.points.at(-1)!;
    const straight = road.points.length === 2;
    items.push({
      what: straight ? 'black line' : 'black line that bends',
      looks: `${mm(road.widthMm)} mm wide`,
      place: straight
        ? `from ${point(first)} to ${point(last)}`
        : `from ${point(first)} to ${point(last)}, through ${road.points.length - 2} points between: the mat picture has its exact shape`,
    });
  }
  for (const parcel of scene.parcels) {
    items.push({
      what: parcel.label,
      looks: `${parcel.colour}, a box ${mm(parcel.sizeMm)} × ${mm(parcel.sizeMm)} mm and ${mm(parcel.heightMm)} mm tall, about ${mm(parcel.massG)} g`,
      place: `its middle at ${point([parcel.xMm, parcel.yMm])}`,
    });
  }
  for (const block of scene.obstacles) {
    items.push({
      what: block.label,
      looks: `a solid block ${mm(block.lengthMm)} mm across × ${mm(block.widthMm)} mm up, ${mm(block.heightMm)} mm tall`,
      place: `its middle at ${point([block.xMm, block.yMm])}`,
    });
  }
  return {
    mat: `${mm(scene.widthMm)} × ${mm(scene.heightMm)} mm, white${scene.grid ? `, with a 100 mm grid (only a help: it can be left out)` : ''}${scene.walls ? ', with a wall round all four sides' : ''}`,
    items,
    robot: `the middle between its wheels at ${point([start.xMm, start.yMm])}, ${facingWords(start.headingDeg)}`,
  };
}
