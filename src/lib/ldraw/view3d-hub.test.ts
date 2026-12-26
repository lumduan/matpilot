import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import * as THREE from 'three';
import { LDrawLoader } from 'three/addons/loaders/LDrawLoader.js';
import { LDrawConditionalLineMaterial } from 'three/addons/materials/LDrawConditionalLineMaterial.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DARK_LIGHTS, iconLights } from '../hub/lights';
import { HUB_BUTTON, lightCentre } from './hub-face';
import { packModel, readShapeLibrary } from './pack';
import { isStudioExport } from './studio';
import { DRIVING_BASE, HUB_LINE, IDENTITY, realBoxTable, STUDIO_BASE } from './test-models';
import { hubFace, markHub, mergeStill } from './view3d';

/**
 * The hub's lights in the 3D view, on models as three.js's LDrawLoader reads them, with the LDraw
 * shapes this site serves. Reading one takes some seconds.
 */
vi.setConfig({ testTimeout: 60_000, hookTimeout: 60_000 });

const LDRAW = join(process.cwd(), 'third_party', 'ldraw');
const table = realBoxTable();
const shapes = readShapeLibrary(JSON.parse(readFileSync(join(LDRAW, 'shapes.json'), 'utf8')))!;
const fromDisk = (path: string) =>
  Promise.resolve(readFileSync(join(LDRAW, 'library', path), 'latin1'));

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

/** A model as the run's view keeps it (readRunModel), then a copy standing the way LDraw's up is up. */
async function stood(text: string) {
  const packed = await packModel(text, 'robot.ldr', shapes, table, fromDisk);
  const loader = new LDrawLoader();
  loader.setConditionalLineMaterial(LDrawConditionalLineMaterial);
  loader.smoothNormals = false;
  await loader.preloadMaterials('http://site/vendor/ldraw/LDConfig.ldr');
  const model = await new Promise<THREE.Group>((resolve, reject) =>
    loader.parse(packed.text, resolve, reject),
  );
  markHub(model, isStudioExport(packed.text));
  mergeStill(THREE, mergeGeometries, model, []);
  const copy = model.clone(true);
  const holder = new THREE.Group();
  // LDraw's −Y up to three.js's +Y up.
  holder.rotation.x = Math.PI;
  holder.add(copy);
  holder.updateMatrixWorld(true);
  return { model: copy, holder };
}

const meshes = (root: THREE.Object3D) => {
  const found: THREE.Mesh[] = [];
  root.traverse((object) => {
    if ((object as THREE.Mesh).isMesh) found.push(object as THREE.Mesh);
  });
  return found;
};
/** The mesh of the 25 lights: the only one coloured corner by corner, with an opacity. */
const lightsMesh = (root: THREE.Object3D) =>
  meshes(root).find((mesh) => mesh.geometry.getAttribute('color')?.itemSize === 4);
const visibleRings = (root: THREE.Object3D) =>
  meshes(root).filter((mesh) => mesh.visible && mesh.geometry.index?.count === 48 * 6);

describe('the hub’s lights in the 3D view', () => {
  it.each([
    ['a model of LDraw’s', DRIVING_BASE],
    ['a Studio export', STUDIO_BASE],
  ])('are on the hub of %s, each as bright as it is', async (_, text) => {
    const { model } = await stood(text);
    const before = meshes(model).length;
    const face = hubFace(THREE, model)!;
    expect(face).not.toBeNull();
    const lights = [...iconLights('HEART')!];
    lights[24] = 20;
    face.show({ lights, button: null });
    const mesh = lightsMesh(model)!;
    // One mesh for the lights, two for the button, which is dark.
    expect(meshes(model)).toHaveLength(before + 3);
    expect(visibleRings(model)).toHaveLength(0);

    // HUB_LINE puts the hub 40 LDU up: each light lies on it, a hair over its plastic.
    model.updateMatrixWorld(true);
    const position = mesh.geometry.getAttribute('position');
    const colour = mesh.geometry.getAttribute('color');
    lights.forEach((percent, index) => {
      const middle = new THREE.Vector3();
      for (let corner = 0; corner < 4; corner += 1) {
        middle.add(new THREE.Vector3().fromBufferAttribute(position, index * 4 + corner));
      }
      middle.divideScalar(4).applyMatrix4(mesh.matrixWorld);
      const [x, y, z] = lightCentre(index);
      expect(middle.x).toBeCloseTo(x, 3);
      expect(middle.y).toBeCloseTo(40 - y + 0.3, 3);
      expect(middle.z).toBeCloseTo(-z, 3);
      const opacity = colour.getW(index * 4);
      if (percent === 100) expect(opacity).toBeCloseTo(1);
      else if (percent > 0) expect(opacity).toBeCloseTo(0.48);
      else expect(opacity).toBeLessThan(0.2);
      // A lit light is warm: more red than blue.
      expect(colour.getX(index * 4) > colour.getZ(index * 4) + 0.3).toBe(percent > 0);
    });
  });

  it('lights the ring round the button in its colour, and puts it out', async () => {
    const { model } = await stood(DRIVING_BASE);
    const face = hubFace(THREE, model)!;
    face.show({ lights: DARK_LIGHTS, button: 'RED' });
    const rings = visibleRings(model);
    expect(rings).toHaveLength(2);
    for (const ring of rings) {
      const { color } = ring.material as THREE.MeshBasicMaterial;
      expect(color.r).toBeGreaterThan(3 * Math.max(color.g, color.b));
      ring.geometry.computeBoundingSphere();
      const [x, , z] = HUB_BUTTON.centre;
      expect(ring.geometry.boundingSphere!.center.x).toBeCloseTo(x);
      expect(ring.geometry.boundingSphere!.center.z).toBeCloseTo(z);
    }
    face.show({ lights: DARK_LIGHTS, button: null });
    expect(visibleRings(model)).toHaveLength(0);
  });

  it('are not drawn on a hub that stands on its head, nor where there is none', async () => {
    const onItsHead = DRIVING_BASE.replace(
      HUB_LINE,
      HUB_LINE.replace(IDENTITY, '-1 0 0 0 -1 0 0 0 1'),
    );
    expect(onItsHead).not.toBe(DRIVING_BASE);
    const turned = await stood(onItsHead);
    const before = meshes(turned.model).length;
    expect(hubFace(THREE, turned.model)).toBeNull();
    expect(meshes(turned.model)).toHaveLength(before);
    const none = await stood(DRIVING_BASE.replace(`${HUB_LINE}\n`, ''));
    expect(hubFace(THREE, none.model)).toBeNull();
  });

  it('are drawn only for a copy: the kept model stays as it was read', async () => {
    const { model } = await stood(DRIVING_BASE);
    const other = model.clone(true);
    hubFace(THREE, model)!.show({ lights: iconLights('FULL')!, button: 'BLUE' });
    expect(lightsMesh(model)).toBeDefined();
    expect(lightsMesh(other)).toBeUndefined();
  });
});
