/**
 * A Learn level's mat in words, to set it up for the real robot (ADR 0022): every coloured area,
 * line, parcel and block with its size and place in millimetres, counted from the mat's
 * bottom-left corner (x across, y up, as the course's mats are), and where to put the robot down.
 * The places the goals check but the mat does not draw (hidden zones) are left out.
 *
 * Said in the namer's language (ADR 0029 step 2d): the sentences are the word tables'
 * `learn2d.sheet.*`, and the things on the mat are named by the namer. English by default.
 */
import type { Locale } from '../i18n/locales';
import { translate, type WordKey } from '../i18n/words';
import { ENGLISH, say, type Namer, type SaidValue } from './said';
import type { Scene, SceneColour } from './scene';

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
  /** The mat's size alone: "1200 × 900 mm", as it prints. */
  readonly size: string;
  readonly items: readonly SheetItem[];
  /** Where and which way the robot is put down. */
  readonly robot: string;
}

const COLOUR_WORDS: Record<SceneColour, WordKey> = {
  green: 'learn2d.colour.green',
  red: 'learn2d.colour.red',
  blue: 'learn2d.colour.blue',
  yellow: 'learn2d.colour.yellow',
  grey: 'learn2d.colour.grey',
  orange: 'learn2d.colour.orange',
  purple: 'learn2d.colour.purple',
};

const mm = (value: number) => `${Math.round(value)}`;

/** Which way the robot faces, in words, counter-clockwise from facing right (+x). */
export function facingWords(headingDeg: number, locale: Locale = 'en'): string {
  const heading = ((Math.round(headingDeg) % 360) + 360) % 360;
  const named: Record<number, WordKey> = {
    0: 'learn2d.sheet.facingRight',
    90: 'learn2d.sheet.facingUp',
    180: 'learn2d.sheet.facingLeft',
    270: 'learn2d.sheet.facingDown',
  };
  if (named[heading]) return translate(locale, named[heading]);
  const nearest = (Math.round(heading / 90) * 90) % 360;
  const off = heading - nearest > 180 ? heading - nearest - 360 : heading - nearest;
  return translate(locale, off > 0 ? 'learn2d.sheet.turnedLeft' : 'learn2d.sheet.turnedRight', {
    facing: translate(locale, named[nearest]!),
    deg: Math.abs(off),
  });
}

export function matSheet(
  scene: Scene,
  start: { readonly xMm: number; readonly yMm: number; readonly headingDeg: number },
  namer: Namer = ENGLISH,
): MatSheet {
  const words = (key: WordKey, values: Readonly<Record<string, SaidValue>> = {}) =>
    say({ key, values }, namer);
  const point = ([x, y]: readonly [number, number]) =>
    words('learn2d.sheet.point', { x: mm(x), y: mm(y) });
  const colour = (each: SceneColour) => words(COLOUR_WORDS[each]);
  const items: SheetItem[] = [];
  for (const zone of scene.zones.filter((each) => !each.hidden)) {
    items.push({
      what: namer.label(zone.label),
      looks: words('learn2d.sheet.zoneLooks', {
        colour: colour(zone.colour),
        w: mm(zone.widthMm),
        h: mm(zone.heightMm),
      }),
      place: words('learn2d.sheet.zonePlace', {
        left: mm(zone.xMm),
        right: mm(zone.xMm + zone.widthMm),
        bottom: mm(zone.yMm),
        top: mm(zone.yMm + zone.heightMm),
      }),
    });
  }
  for (const road of scene.roads) {
    const first = road.points[0]!;
    const last = road.points.at(-1)!;
    const straight = road.points.length === 2;
    items.push({
      what: words(straight ? 'learn2d.sheet.line' : 'learn2d.sheet.bendLine'),
      looks: words('learn2d.sheet.lineLooks', { w: mm(road.widthMm) }),
      place: straight
        ? words('learn2d.sheet.linePlace', { from: point(first), to: point(last) })
        : words('learn2d.sheet.bendPlace', {
            from: point(first),
            to: point(last),
            n: road.points.length - 2,
          }),
    });
  }
  for (const parcel of scene.parcels) {
    items.push({
      what: namer.label(parcel.label),
      looks: words('learn2d.sheet.parcelLooks', {
        colour: colour(parcel.colour),
        size: mm(parcel.sizeMm),
        h: mm(parcel.heightMm),
        g: mm(parcel.massG),
      }),
      place: words('learn2d.sheet.middleAt', { point: point([parcel.xMm, parcel.yMm]) }),
    });
  }
  for (const block of scene.obstacles) {
    items.push({
      what: namer.label(block.label),
      looks: words('learn2d.sheet.blockLooks', {
        l: mm(block.lengthMm),
        w: mm(block.widthMm),
        h: mm(block.heightMm),
      }),
      place: words('learn2d.sheet.middleAt', { point: point([block.xMm, block.yMm]) }),
    });
  }
  const size = words('learn2d.sheet.size', { w: mm(scene.widthMm), h: mm(scene.heightMm) });
  return {
    mat: words('learn2d.sheet.mat', {
      size,
      grid: scene.grid ? words('learn2d.sheet.grid') : '',
      walls: scene.walls ? words('learn2d.sheet.walls') : '',
    }),
    size,
    items,
    robot: words('learn2d.sheet.robot', {
      point: point([start.xMm, start.yMm]),
      facing: facingWords(start.headingDeg, namer.locale),
    }),
  };
}
