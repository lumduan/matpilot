import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import * as THREE from 'three';
import { LDrawLoader } from 'three/addons/loaders/LDrawLoader.js';
import { LDrawConditionalLineMaterial } from 'three/addons/materials/LDrawConditionalLineMaterial.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readLdraw, type Vec3 } from './model';
import { packModel, readShapeLibrary } from './pack';
import { robotFromModel, type ModelRobot } from './robot-from-model';
import { isStudioExport } from './studio';
import {
  DRIVE_LINES,
  DRIVING_BASE,
  DRIVING_BASE_MPD,
  HUB_LINE,
  IDENTITY,
  realBoxTable,
  SENSOR_LINES,
  STUDIO_BASE,
} from './test-models';
import { gatherWheels, mergeStill, turnWheels, wheelsIn } from './view3d';

/**
 * The drive wheels of a LEGO model turned in the 3D view, on the models as three.js's LDrawLoader
 * reads them, with the LDraw shapes this site serves. Reading one takes some seconds.
 */
vi.setConfig({ testTimeout: 60_000, hookTimeout: 60_000 });

const LDRAW = join(process.cwd(), 'third_party', 'ldraw');
const table = realBoxTable();
const shapes = readShapeLibrary(JSON.parse(readFileSync(join(LDRAW, 'shapes.json'), 'utf8')))!;
const fromDisk = (path: string) =>
  Promise.resolve(readFileSync(join(LDRAW, 'library', path), 'latin1'));
const fixture = (name: string) =>
  readFileSync(join(process.cwd(), 'src', 'lib', 'ldraw', 'fixtures', name), 'utf8');

beforeEach(() => {
  const colours = readFileSync(join(LDRAW, 'LDConfig.ldr'), 'latin1');
  // three.js's FileLoader reports progress with the browser's ProgressEvent, which Node lacks.
  vi.stubGlobal(
    'ProgressEvent',
    class extends Event {
      constructor(type: string, init: Record<string, unknown> = {}) {
        super(type);
        Object.assign(this, init);
      }
    },
  );
  vi.stubGlobal('fetch', () => Promise.resolve(new Response(colours, { status: 200 })));
});
afterEach(() => vi.unstubAllGlobals());

const CLAW = ['claw-left.ldr', 'claw-right.ldr'];

/** A model as the run's view reads it (readRunModel), and the robot worked out from it. */
async function drawn(text: string, options: { turned?: boolean; merge?: boolean } = {}) {
  const read = readLdraw(text, 'robot.ldr');
  if (!read.ok) throw new Error(read.message);
  const found = robotFromModel(read.model, table, { turned: options.turned ?? false });
  if (!found.ok) throw new Error(found.message);
  const packed = await packModel(text, 'robot.ldr', shapes, table, fromDisk);
  const loader = new LDrawLoader();
  loader.setConditionalLineMaterial(LDrawConditionalLineMaterial);
  loader.smoothNormals = false;
  await loader.preloadMaterials('http://site/vendor/ldraw/LDConfig.ldr');
  const model = await new Promise<THREE.Group>((resolve, reject) =>
    loader.parse(packed.text, resolve, reject),
  );
  const before = points(model);
  gatherWheels(THREE, model, found.robot.turning, {
    fromStudio: isStudioExport(packed.text),
    keep: CLAW,
  });
  if (options.merge !== false) mergeStill(THREE, mergeGeometries, model, CLAW);
  return { model, robot: found.robot, before };
}

/** Every corner of a model's faces, in its own frame (LDU), in one order whatever the grouping. */
function points(root: THREE.Object3D, inside: THREE.Object3D = root): THREE.Vector3[] {
  root.updateMatrixWorld(true);
  const out: THREE.Vector3[] = [];
  inside.traverse((object) => {
    const mesh = object as THREE.Mesh;
    if (!mesh.isMesh) return;
    const position = mesh.geometry.getAttribute('position');
    for (let i = 0; i < position.count; i += 1) {
      out.push(new THREE.Vector3().fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld));
    }
  });
  return out;
}

/**
 * Whether two drawings are the same, whatever order their corners come in: along each of three
 * slanting directions, the corners' places in order agree to 0.02 LDU.
 */
function same(a: readonly THREE.Vector3[], b: readonly THREE.Vector3[]): boolean {
  if (a.length !== b.length) return false;
  return [
    [1, 0.37, 0.71],
    [-0.43, 1, 0.59],
    [0.61, -0.29, 1],
  ].every(([x, y, z]) => {
    const along = (all: readonly THREE.Vector3[]) =>
      Float64Array.from(all, (p) => p.x * x! + p.y * y! + p.z * z!).sort();
    const other = along(b);
    return along(a).every((value, i) => Math.abs(value - other[i]!) < 0.02);
  });
}

/** The largest of many numbers (too many for Math.max's arguments). */
const largest = (values: readonly number[]) => values.reduce((a, b) => Math.max(a, b), -Infinity);

const v = (value: Vec3) => new THREE.Vector3(...value);

/** Turning a wheel by a little moves its lowest point back as fast as the robot goes forward. */
function rollsForward(model: THREE.Object3D, robot: ModelRobot, side: 0 | 1) {
  const wheel = wheelsIn(THREE, model).find((each) => each.side === side)!;
  const at = v(robot.turning[side === 0 ? 'left' : 'right'].centre);
  const lowest = at.clone().addScaledVector(v(robot.frame.up), -robot.frame.floor);
  turnWheels([wheel], [0, 0]);
  model.updateMatrixWorld(true);
  const local = wheel.object.worldToLocal(lowest.clone());
  turnWheels([wheel], side === 0 ? [1, 0] : [0, 1]);
  model.updateMatrixWorld(true);
  const moved = wheel.object.localToWorld(local).sub(lowest);
  turnWheels([wheel], [0, 0]);
  const back = -moved.dot(v(robot.frame.forward));
  return back / ((robot.frame.floor * Math.PI) / 180);
}

describe('the drive wheels of a LEGO model in the 3D view', () => {
  it('turn on their own axles, the rest of the example robot still', async () => {
    const { model, robot, before } = await drawn(fixture('claw-bot.ldr'));
    const wheels = wheelsIn(THREE, model);
    expect(wheels.map((each) => each.side).sort()).toEqual([0, 1]);
    // At 0 the robot is drawn exactly as before, every corner of it.
    expect(same(points(model), before)).toBe(true);

    // Each wheel is its tyre with the two pins that hold it to its motor.
    for (const side of ['left', 'right'] as const) {
      expect(robot.turning[side].parts.map((part) => part.name).sort()).toEqual([
        '2780',
        '2780',
        '39367p01',
      ]);
    }
    // Turned, everything else stays where it was.
    const wheelParts = new Set(wheels.map(({ object }) => object as THREE.Object3D));
    const others = () =>
      model.children
        .filter((child) => !wheelParts.has(child))
        .flatMap((child) => points(model, child));
    const rest = others();
    expect(rest.length).toBeGreaterThan(10_000);
    turnWheels(wheels, [77, -31]);
    expect(others()).toHaveLength(rest.length);
    expect(largest(others().map((p, i) => p.distanceTo(rest[i]!)))).toBe(0);

    // No wobble: every point keeps its distance from the axle and its place along it.
    for (const { object, side } of wheels) {
      const { centre, axis } = robot.turning[side === 0 ? 'left' : 'right'];
      const measure = () =>
        points(model, object as THREE.Object3D).map((p) => {
          const d = p.sub(v(centre));
          const along = d.dot(v(axis));
          return { along, away: d.addScaledVector(v(axis), -along).length() };
        });
      turnWheels(wheels, [0, 0]);
      const still = measure();
      // With the motor's own hub, behind the wheel: it reaches far into the motor.
      expect(robot.turning[side === 0 ? 'left' : 'right'].motor?.name).toBe('54675');
      expect(largest(still.map((each) => -each.along * (side === 0 ? 1 : -1)))).toBeGreaterThan(85);
      // A 56 mm wheel: 70 LDU from its axle to its tread, all round.
      expect(largest(still.map((each) => each.away))).toBeCloseTo(70, 0);
      for (const angle of [33, -1234.5]) {
        turnWheels(wheels, [angle, angle]);
        const turned = measure();
        const worst = largest(
          turned.map((each, i) =>
            Math.max(Math.abs(each.along - still[i]!.along), Math.abs(each.away - still[i]!.away)),
          ),
        );
        expect(worst).toBeLessThan(0.01);
      }
      // A quarter turn does move its points.
      turnWheels(wheels, [0, 0]);
      const from = points(model, object as THREE.Object3D);
      turnWheels(wheels, [90, 90]);
      const to = points(model, object as THREE.Object3D);
      expect(largest(to.map((p, i) => p.distanceTo(from[i]!)))).toBeGreaterThan(90);
    }

    turnWheels(wheels, null);
    expect(same(points(model), before)).toBe(true);
    expect(rollsForward(model, robot, 0)).toBeCloseTo(1, 3);
    expect(rollsForward(model, robot, 1)).toBeCloseTo(1, 3);

    // A copy (a team's robot B, or the next level's view) turns its own wheels, not the kept ones.
    const copy = model.clone(true);
    turnWheels(wheelsIn(THREE, copy), [90, 90]);
    expect(same(points(model), before)).toBe(true);
    expect(same(points(copy), before)).toBe(false);
    // The claw's fingers are still groups of their own, for `show` to turn.
    const names: string[] = [];
    copy.traverse((object) => names.push(object.name.toLowerCase()));
    for (const name of CLAW) expect(names).toContain(name);
  });

  it('roll forward by the robot’s front, also when the child turned it round', async () => {
    for (const turned of [false, true]) {
      const { model, robot } = await drawn(DRIVING_BASE, { turned });
      expect(robot.turning.left.centre).not.toEqual(robot.turning.right.centre);
      expect(rollsForward(model, robot, 0), `turned ${turned}`).toBeCloseTo(1, 3);
      expect(rollsForward(model, robot, 1), `turned ${turned}`).toBeCloseTo(1, 3);
    }
  });

  it('are found inside a submodel, and by BrickLink Studio’s names', async () => {
    for (const text of [DRIVING_BASE_MPD, STUDIO_BASE]) {
      const { model, robot, before } = await drawn(text);
      expect(wheelsIn(THREE, model)).toHaveLength(2);
      expect(same(points(model), before)).toBe(true);
      expect(rollsForward(model, robot, 0)).toBeCloseTo(1, 3);
      expect(rollsForward(model, robot, 1)).toBeCloseTo(1, 3);
    }
  });

  it('are found when one submodel is placed twice, once mirrored', async () => {
    // The same wheel with its motor on both sides, the right one LDraw's way: x negated.
    const text = [
      '0 FILE base.ldr',
      HUB_LINE,
      `1 16 0 0 0 ${IDENTITY} side.ldr`,
      '1 16 0 0 0 -1 0 0 0 1 0 0 0 1 side.ldr',
      ...SENSOR_LINES,
      '0 NOFILE',
      '0 FILE side.ldr',
      DRIVE_LINES[0]!,
      DRIVE_LINES[2]!,
      '0 NOFILE',
    ].join('\n');
    const { model, robot, before } = await drawn(text);
    expect(wheelsIn(THREE, model)).toHaveLength(2);
    expect(same(points(model), before)).toBe(true);
    expect(rollsForward(model, robot, 0)).toBeCloseTo(1, 3);
    expect(rollsForward(model, robot, 1)).toBeCloseTo(1, 3);
  });

  it('stay still when their parts are not where the robot says, without an error', async () => {
    const { model, robot } = await drawn(DRIVING_BASE, { merge: false });
    const plain = model.clone(true);
    plain.traverse((object) => {
      delete object.userData.wheel;
    });
    const count = points(plain).length;
    const elsewhere = {
      ...robot.turning.left,
      parts: [{ ...robot.turning.left.parts[0]!, t: [0, 0, 999] as Vec3 }],
    };
    gatherWheels(THREE, plain, { left: elsewhere, right: { ...elsewhere, parts: [] } });
    expect(wheelsIn(THREE, plain)).toEqual([]);
    turnWheels(wheelsIn(THREE, plain), [90, 90]);
    expect(points(plain)).toHaveLength(count);
  });
});
