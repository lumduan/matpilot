import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  buttonRing,
  HUB_BUTTON,
  HUB_LIGHTS,
  isPrimeHub,
  lightCentre,
  lightsShape,
  type FaceShape,
} from './hub-face';
import { readLdraw, type LdrawModel, type Vec3 } from './model';
import { KNOWN_PARTS } from './parts';
import { robotFromModel } from './robot-from-model';
import { realBoxTable } from './test-models';

const PARTS = join(process.cwd(), 'third_party', 'ldraw', 'library', 'parts');
const part = (name: string) => readFileSync(join(PARTS, name), 'latin1');
const inLibrary = new Set(readdirSync(PARTS));

/** A file's lines of one LDraw type, as their fields. */
const lines = (text: string, type: string) =>
  text
    .split(/\r?\n/)
    .map((line) => line.trim().split(/\s+/))
    .filter(([first]) => first === type);

/** Where a file places a part: its translation, and that it is not turned. */
function placed(text: string, name: string): { t: Vec3; straight: boolean } | null {
  const line = lines(text, '1').find((fields) => fields.at(-1)?.toLowerCase() === name);
  if (!line) return null;
  const numbers = line.slice(2, 14).map(Number);
  return {
    t: [numbers[0]!, numbers[1]!, numbers[2]!],
    straight: numbers.slice(3).join(' ') === '1 0 0 0 1 0 0 0 1',
  };
}

/** Which way each triangle faces: −Y is up out of the hub. */
function facing(shape: FaceShape): Vec3[] {
  const at = (corner: number): Vec3 => [
    shape.positions[corner * 3]!,
    shape.positions[corner * 3 + 1]!,
    shape.positions[corner * 3 + 2]!,
  ];
  const out: Vec3[] = [];
  for (let i = 0; i < shape.triangles.length; i += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => at(shape.triangles[i + k]!)) as [Vec3, Vec3, Vec3];
    const [u, v] = [b, c].map((p) => p.map((value, k) => value - a[k]!)) as [number[], number[]];
    out.push([
      u[1]! * v[2]! - u[2]! * v[1]!,
      u[2]! * v[0]! - u[0]! * v[2]!,
      u[0]! * v[1]! - u[1]! * v[0]!,
    ]);
  }
  return out;
}

describe('the hub’s lights on its LDraw part', () => {
  it('are where the library draws the hub’s dot matrix, row by row', () => {
    const top = part('u9393p01.dat');
    const field = top.slice(top.indexOf('// Dot Matrix Display'));
    const quads = lines(field, '4').map((fields) => fields.slice(2).map(Number));
    expect(quads).toHaveLength(25);
    const lift = placed(part('45601p01.dat'), 'u9393p01.dat')!;
    expect(lift.straight).toBe(true);
    // The library's own smiling face says which light is which: its eyes are in the first two rows.
    const lit = lines(field, '4').map((fields) => (fields[1] === '226' ? 1 : 0));
    expect(lit.join('')).toBe(['11011', '11011', '00000', '10001', '01110'].join(''));
    quads.forEach((corners, index) => {
      const along = (axis: number) =>
        [0, 1, 2, 3].map((corner) => corners[corner * 3 + axis]! + lift.t[axis]!);
      const [x, y, z] = [0, 1, 2].map(along) as [number[], number[], number[]];
      const middle = (values: number[]) => (Math.min(...values) + Math.max(...values)) / 2;
      expect([middle(x), middle(y), middle(z)], `light ${index}`).toEqual(lightCentre(index));
      expect(Math.max(...x) - Math.min(...x)).toBe(HUB_LIGHTS.width);
      expect(Math.max(...z) - Math.min(...z)).toBe(HUB_LIGHTS.depth);
      expect(new Set(y)).toEqual(new Set([HUB_LIGHTS.y]));
    });
  });

  it('are the same on every SPIKE Prime hub of the library, with the ring round its button', () => {
    const hubs = [...KNOWN_PARTS.keys()].filter((name) => isPrimeHub(name, false));
    expect(hubs).toContain('45601');
    for (const name of hubs) {
      const file = `${name}.dat`;
      expect(inLibrary.has(file), file).toBe(true);
      // A hub that is only another one's file (an older name, or with its battery) places it as it is.
      let text = part(file);
      for (;;) {
        const whole = lines(text, '1').find((fields) => /^45601/.test(fields.at(-1)!));
        if (!whole) break;
        const other = whole.at(-1)!.toLowerCase();
        expect(placed(text, other), `${name}: ${other}`).toEqual({ t: [0, 0, 0], straight: true });
        text = part(other);
      }
      const top = lines(text, '1').find((fields) => /^u9393(p0\d)?\.dat$/i.test(fields.at(-1)!));
      expect(placed(text, top!.at(-1)!.toLowerCase()), name).toEqual({
        t: [0, -70, 0],
        straight: true,
      });
      expect(placed(text, 'u9395.dat'), name).toEqual({ t: HUB_BUTTON.centre, straight: true });
    }
    // The ring's own two circles.
    const radii = lines(part('u9395.dat'), '1')
      .filter((fields) => /4-4cylo/.test(fields.at(-1)!))
      .map((fields) => Number(fields[5]));
    expect(radii).toEqual([HUB_BUTTON.outer, HUB_BUTTON.inner]);
  });

  it('face up out of the hub', () => {
    for (const shape of [lightsShape(), buttonRing(HUB_BUTTON.inner, HUB_BUTTON.outer)]) {
      const ways = facing(shape);
      expect(ways.length).toBeGreaterThan(0);
      for (const [x, y, z] of ways) {
        expect(y).toBeLessThan(0);
        expect([Math.abs(x), Math.abs(z)]).toEqual([0, 0]);
      }
    }
    expect(lightsShape().positions).toHaveLength(25 * 4 * 3);
  });

  it('knows a SPIKE Prime hub by its name, in a Studio file too, and nothing else', () => {
    expect(isPrimeHub('45601.dat', false)).toBe(true);
    expect(isPrimeHub('45601P01.DAT', false)).toBe(true);
    expect(isPrimeHub('bb1142c01.dat', true)).toBe(true);
    // The Robot Inventor hub is not in the library MatPilot serves: its lights were never read.
    for (const name of ['67718.dat', '54696.dat', 'u9393.dat', '']) {
      expect(isPrimeHub(name, false), name).toBe(false);
    }
  });
});

describe('the hub’s lights on the course’s robots', () => {
  const table = realBoxTable();
  const model = (file: string): LdrawModel => {
    const text = readFileSync(join(process.cwd(), 'src', 'lib', 'ldraw', 'fixtures', file), 'utf8');
    const read = readLdraw(text, file);
    if (!read.ok) throw new Error(read.message);
    return read.model;
  };
  /** LDraw's unit. */
  const MM = 0.4;
  const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

  it.each(['claw-bot.ldr', 'claw-bot-parking.ldr', 'claw-bot-cruise.ldr', 'claw-bot-bumper.ldr'])(
    'lie on top of the hub of %s, inside its outline, and face up',
    (file) => {
      const read = model(file);
      const found = robotFromModel(read, table);
      if (!found.ok) throw new Error(found.message);
      const { frame } = found.robot;
      const hub = found.robot.parts.find((each) => each.kind === 'hub')!;
      // ./model.ts gives a part by the library's name.
      const hubs = read.parts.filter((each) => isPrimeHub(each.name, false));
      expect(hubs).toHaveLength(1);
      const { m, t } = hubs[0]!;
      /** A point of the hub in the ROBOT frame (forward, left, up), mm. */
      const inRobot = ([x, y, z]: Vec3): Vec3 => {
        const p = [0, 1, 2].map(
          (row) => m[row * 3]! * x + m[row * 3 + 1]! * y + m[row * 3 + 2]! * z + t[row]!,
        ) as unknown as Vec3;
        const from = p.map((value, i) => value - frame.origin[i]!) as unknown as Vec3;
        return [
          MM * dot(from, frame.forward),
          MM * dot(from, frame.left),
          MM * (dot(from, frame.up) + frame.floor),
        ];
      };
      // The hub's outline in the same frame, from its box in the size table.
      const box = ([0, 1, 2] as const).map((axis) => {
        const values = hub.corners.map((corner) => corner[axis]);
        return { min: Math.min(...values), max: Math.max(...values) };
      });
      const places = Array.from({ length: 25 }, (_, i) => inRobot(lightCentre(i)));
      places.push(inRobot(HUB_BUTTON.centre));
      for (const place of places) {
        for (const axis of [0, 1] as const) {
          expect(place[axis]).toBeGreaterThan(box[axis]!.min);
          expect(place[axis]).toBeLessThan(box[axis]!.max);
        }
        // On its top face: under the hub's highest point, by 0.8 mm at most.
        expect(place[2]).toBeLessThan(box[2]!.max);
        expect(place[2]).toBeGreaterThan(box[2]!.max - 0.81);
      }
    },
  );
});
