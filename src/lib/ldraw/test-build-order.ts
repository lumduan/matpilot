/**
 * Whether each pin of a model can go in when its step comes (the maintainer's rule, 2026-12-17,
 * after building the claw robot from its guide: "every pin must be insertable in the order of the
 * steps, given the parts already placed"). For the tests: it reads the LDraw library's holes
 * (./test-connections.ts) and the parts' sizes (third_party/ldraw/boxes.json).
 *
 * The build order is the order of the model's parts: its lines in file order, a submodel's parts
 * where it is placed. A part is in place when its line comes before the pin's.
 *
 * A pin (2780, 6558) has a collar a stud from its −X end, which no hole lets through (both
 * library files: the collar of `confric5.dat`/`confric8.dat` at x = 0 and x = −10). So it goes in
 * along its axis, one end first, and:
 * - every part already in place that it joins is on that end's side of the collar, and none on
 *   the other side;
 * - a part put on it later comes from a free end: on the other side, or past the parts already in
 *   place; and a part nearer the collar goes on before one further out;
 * - the way it comes in is clear: the stretch of its axis from the collar back as far as the pin
 *   travels, the pin's width round it, is outside every part already in place. A beam is the
 *   stud-sized cells round its holes (so the open middle of a frame or an L is free); any other
 *   part, its box.
 * A pin that joins no part already in place goes into the next part in the builder's hand first.
 */
import type { LdrawModel, Vec3 } from './model';
import { partBox } from './parts';
import { libraryFiles, partHoles, shaftConnections } from './test-connections';
import { realBoxTable } from './test-models';

/** The collar's place along a pin, LDU from its −X end (both pins: a stud). */
const COLLAR = 20;
/** Round the pin's axis that must be clear as it comes in: a pin's radius is 6 LDU. */
const CLEAR_LDU = 5;
/** Half a beam's cell across its hole: a stud is 20 LDU. */
const CELL_HALF = 10;

const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const scale = (a: Vec3, k: number): Vec3 => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const length = (a: Vec3) => Math.hypot(a[0], a[1], a[2]);
const unit = (a: Vec3) => scale(a, 1 / length(a));

/** A box turned as its part is: its centre, its axes (unit vectors) and half its size on each. */
interface Box {
  readonly centre: Vec3;
  readonly axes: readonly [Vec3, Vec3, Vec3];
  readonly half: Vec3;
}

const table = realBoxTable();

/** A library part's title, e.g. "Technic Beam  3". */
function title(name: string): string {
  const file = libraryFiles(`${name}.dat`);
  return file?.[0]?.replace(/^0\s+/, '').replace(/^~/, '') ?? '';
}

/** The boxes a part fills, in the model's frame. */
function partBoxes(model: LdrawModel, index: number): Box[] {
  const part = model.parts[index]!;
  const { m, t } = part;
  const toWorld = (v: Vec3): Vec3 => [
    m[0] * v[0] + m[1] * v[1] + m[2] * v[2] + t[0],
    m[3] * v[0] + m[4] * v[1] + m[5] * v[2] + t[1],
    m[6] * v[0] + m[7] * v[1] + m[8] * v[2] + t[2],
  ];
  const turn = (v: Vec3): Vec3 =>
    unit([
      m[0] * v[0] + m[1] * v[1] + m[2] * v[2],
      m[3] * v[0] + m[4] * v[1] + m[5] * v[2],
      m[6] * v[0] + m[7] * v[1] + m[8] * v[2],
    ]);
  const E: [Vec3, Vec3, Vec3] = [
    [1, 0, 0],
    [0, 1, 0],
    [0, 0, 1],
  ];
  const holes = partHoles(part.name);
  if (/^Technic Beam\b/.test(title(part.name)) && holes.length > 0) {
    return holes.map((hole) => {
      const along = sub(hole.b, hole.a);
      const k = [0, 1, 2].reduce(
        (best, i) => (Math.abs(along[i]!) > Math.abs(along[best]!) ? i : best),
        0,
      );
      const depth = Math.abs(along[k]!) / 2;
      const half: Vec3 = [0, 1, 2].map((i) => (i === k ? depth : CELL_HALF)) as unknown as Vec3;
      return {
        centre: toWorld(scale(add(hole.a, hole.b), 0.5)),
        axes: [turn(E[0]), turn(E[1]), turn(E[2])],
        half,
      };
    });
  }
  const box = partBox(part.name, table);
  if (!box) return [];
  return [
    {
      centre: toWorld(scale(add(box.min as Vec3, box.max as Vec3), 0.5)),
      axes: [turn(E[0]), turn(E[1]), turn(E[2])],
      half: scale(sub(box.max as Vec3, box.min as Vec3), 0.5),
    },
  ];
}

const inside = (box: Box, p: Vec3, grow: number) => {
  const d = sub(p, box.centre);
  return box.axes.every((axis, i) => Math.abs(dot(d, axis)) < box.half[i]! + grow - 0.01);
};

export interface PinCheck {
  /** The pin's index in the model's parts, and its number. */
  readonly pin: number;
  readonly name: string;
  readonly ok: boolean;
  /** How it goes in, or what stops it. */
  readonly how: string;
}

/** Each pin of the model, whether it can go in when its line comes, and how. */
export function pinOrder(model: LdrawModel): PinCheck[] {
  const shafts = shaftConnections(model).filter((s) => s.kind === 'pin');
  const boxes = new Map<number, Box[]>();
  const boxesOf = (index: number) => {
    if (!boxes.has(index)) boxes.set(index, partBoxes(model, index));
    return boxes.get(index)!;
  };
  const label = (index: number) => `${model.parts[index]!.name}#${index}`;
  return shafts.map((shaft) => {
    const pin = shaft.part;
    const long = length(sub(shaft.b, shaft.a));
    const axis = unit(sub(shaft.b, shaft.a));
    const at = (s: number) => add(shaft.a, scale(axis, s));
    const placed = shaft.through.filter((t) => t.part < pin);
    const later = shaft.through.filter((t) => t.part > pin);
    const reasons: string[] = [];
    // The end that goes in first: +1 its +X end, −1 its −X end.
    for (const lead of [1, -1] as const) {
      const leading = (from: number, to: number) =>
        lead === 1 ? from >= COLLAR - 1 : to <= COLLAR + 1;
      const fromCollar = (t: { from: number; to: number }) =>
        lead === 1 ? t.from - COLLAR : COLLAR - t.to;
      const wrong = placed.filter((t) => !leading(t.from, t.to));
      if (wrong.length > 0) {
        reasons.push(
          `${lead === 1 ? '+X' : '−X'} end first: ${wrong.map((t) => label(t.part)).join(', ')} on the other side`,
        );
        continue;
      }
      // Parts put on later: on the trailing side, or beyond the parts in place on the leading
      // side; nearer the collar first.
      const furthest = Math.max(0, ...placed.map((t) => fromCollar(t)));
      const stuck = later.filter((t) => leading(t.from, t.to) && fromCollar(t) < furthest);
      const sides = [
        later.filter((t) => leading(t.from, t.to)),
        later.filter((t) => !leading(t.from, t.to)),
      ];
      const outOfOrder = sides.flatMap((side) => {
        const byDistance = [...side].sort(
          (x, y) => Math.abs(fromCollar(x)) - Math.abs(fromCollar(y)),
        );
        return byDistance.filter((t, i) => i > 0 && t.part < byDistance[i - 1]!.part);
      });
      if (stuck.length > 0 || outOfOrder.length > 0) {
        reasons.push(
          `${lead === 1 ? '+X' : '−X'} end first: ${[...stuck, ...outOfOrder].map((t) => label(t.part)).join(', ')} cannot go on after it`,
        );
        continue;
      }
      if (placed.length === 0) {
        return {
          pin,
          name: shaft.name,
          ok: true,
          how: `into ${later.length > 0 ? label(later[0]!.part) : 'nothing'} in the hand first`,
        };
      }
      // The way in: from the collar back along the trailing side, as far as the pin travels.
      const travel = lead === 1 ? long - COLLAR : COLLAR;
      const [s0, s1] = lead === 1 ? [-travel, COLLAR] : [COLLAR, long + travel];
      const ignore = new Set([pin, ...placed.map((t) => t.part)]);
      const blocked = new Set<number>();
      for (let s = s0; s <= s1; s += 2) {
        const p = at(s);
        for (let i = 0; i < pin; i += 1) {
          if (ignore.has(i) || blocked.has(i)) continue;
          if (boxesOf(i).some((box) => inside(box, p, CLEAR_LDU))) blocked.add(i);
        }
      }
      if (blocked.size > 0) {
        reasons.push(
          `${lead === 1 ? '+X' : '−X'} end first: ${[...blocked].map(label).join(', ')} in the way`,
        );
        continue;
      }
      return {
        pin,
        name: shaft.name,
        ok: true,
        how: `${lead === 1 ? '+X' : '−X'} end first into ${placed.map((t) => label(t.part)).join(', ')}`,
      };
    }
    return { pin, name: shaft.name, ok: false, how: reasons.join('; ') };
  });
}
