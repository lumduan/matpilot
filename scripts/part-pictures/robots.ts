/**
 * Draws the Learn course's robots from straight above, on nothing, for the flat view of a run
 * (src/lib/ldraw/flat-view.ts): the robot without its claw's fingers, and each finger alone, which
 * the flat view turns. And the example robot as the Robots page shows it (`drawOurs`). ./build.mjs
 * bundles it with the packed robots; ./shoot.py keeps the pictures.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { LDrawLoader } from 'three/addons/loaders/LDrawLoader.js';
import { LDrawConditionalLineMaterial } from 'three/addons/materials/LDrawConditionalLineMaterial.js';

interface Robot {
  readonly packed: string;
  /** From the model's LDraw frame to the 3D views': x forward, y up, z to the right, mm. */
  readonly matrix: readonly number[];
  /** Its moving parts' submodels. */
  readonly moving: readonly string[];
}

/** A picture of the example robot (./robot-views.json). */
export interface RobotView {
  /** Where the eye is, seen from the robot: x forward, y up, z to its right. */
  readonly from: readonly [number, number, number];
  /** What is up in the picture. */
  readonly up: readonly [number, number, number];
  readonly pxPerMm: number;
}

declare global {
  interface Window {
    ROBOT_PICTURES: {
      readonly ldconfig: string;
      readonly robots: Readonly<Record<string, Robot>>;
      readonly views: Readonly<Record<string, RobotView>>;
    };
    /** One of the views, and where its edges are from the point between the wheels, on the floor, mm. */
    drawOurs: (
      name: string,
    ) => Promise<{ picture: string; left: number; right: number; bottom: number; top: number }>;
    /** The robot without its moving parts (`null`) or one of them, `pxPerMm` big, and where it is. */
    drawRobot: (
      kind: string,
      part: string | null,
      pxPerMm: number,
    ) => Promise<{ picture: string; minX: number; maxX: number; minY: number; maxY: number }>;
  }
}

const models = new Map<string, THREE.Group>();

async function load(kind: string): Promise<THREE.Group> {
  const known = models.get(kind);
  if (known) return known;
  const { ldconfig, robots } = window.ROBOT_PICTURES;
  const robot = robots[kind];
  if (!robot) throw new Error(`No robot "${kind}".`);
  const loader = new LDrawLoader();
  loader.setConditionalLineMaterial(LDrawConditionalLineMaterial);
  loader.smoothNormals = true;
  await loader.preloadMaterials(`data:text/plain;charset=utf-8,${encodeURIComponent(ldconfig)}`);
  const model = await new Promise<THREE.Group>((resolve, reject) =>
    loader.parse(robot.packed, resolve, reject),
  );
  const root = new THREE.Group();
  root.matrixAutoUpdate = false;
  root.matrix.set(...(robot.matrix as Parameters<THREE.Matrix4['set']>));
  root.add(model);
  models.set(kind, root);
  return root;
}

/** What `camera` sees of `root`, `scale` pixels to a millimetre, with the sun at `sunAt`. */
function takePicture(
  root: THREE.Object3D,
  camera: THREE.OrthographicCamera,
  scale: number,
  sunAt: readonly [number, number, number],
): string {
  const renderer = new THREE.WebGLRenderer({
    alpha: true,
    antialias: true,
    preserveDrawingBuffer: true,
  });
  renderer.setPixelRatio(1);
  renderer.setSize(
    Math.round((camera.right - camera.left) * scale),
    Math.round((camera.top - camera.bottom) * scale),
    false,
  );
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.05;
  const scene = new THREE.Scene();
  const light = new THREE.PMREMGenerator(renderer);
  scene.environment = light.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.55;
  scene.add(new THREE.HemisphereLight(0xffffff, 0xb9c4d2, 1.1));
  // As the 3D view's sun stands: high, a little to one side, so that the parts' tops differ.
  const sun = new THREE.DirectionalLight(0xfff8ee, 1.7);
  sun.position.set(...sunAt);
  scene.add(sun, root);
  renderer.render(scene, camera);
  const picture = renderer.domElement.toDataURL('image/png');
  renderer.dispose();
  renderer.forceContextLoss();
  return picture;
}

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

window.drawRobot = async (kind, part, pxPerMm) => {
  const root = await load(kind);
  const { moving } = window.ROBOT_PICTURES.robots[kind]!;
  const isMoving = (node: THREE.Object3D) =>
    moving.some((name) => same(name, String(node.userData.fileName ?? node.name ?? '')));
  const shown: THREE.Object3D[] = [];
  root.traverse((node) => {
    if (!(node instanceof THREE.Mesh || node instanceof THREE.LineSegments)) return;
    let inside: string | null = null;
    for (let up: THREE.Object3D | null = node; up; up = up.parent) {
      if (isMoving(up)) inside = String(up.userData.fileName ?? up.name);
    }
    node.visible = part === null ? inside === null : inside !== null && same(inside, part);
    if (node.visible) shown.push(node);
    if (node instanceof THREE.LineSegments) {
      for (const material of [node.material].flat()) {
        material.transparent = true;
        material.opacity = 0.45;
      }
    }
  });
  if (shown.length === 0) throw new Error(`${kind}: nothing to draw for ${part ?? 'the robot'}.`);
  root.updateMatrixWorld(true);
  const box = new THREE.Box3();
  const point = new THREE.Vector3();
  for (const node of shown) {
    if (!(node instanceof THREE.Mesh)) continue;
    const at = node.geometry.getAttribute('position');
    for (let i = 0; i < at.count; i += 1) {
      box.expandByPoint(point.fromBufferAttribute(at, i).applyMatrix4(node.matrixWorld));
    }
  }
  box.expandByScalar(1);
  // From above: the robot's front to the right, its left side up.
  const camera = new THREE.OrthographicCamera(
    box.min.x,
    box.max.x,
    -box.min.z,
    -box.max.z,
    1,
    4000,
  );
  camera.position.set(0, 2000, 0);
  camera.up.set(0, 0, -1);
  camera.lookAt(0, 0, 0);
  camera.updateProjectionMatrix();
  const picture = takePicture(root, camera, 2 * pxPerMm, [-500, 1200, -600]);
  return { picture, minX: box.min.x, maxX: box.max.x, minY: -box.max.z, maxY: -box.min.z };
};

window.drawOurs = async (name) => {
  const view = window.ROBOT_PICTURES.views[name];
  if (!view) throw new Error(`No picture "${name}".`);
  const root = await load('ours');
  root.traverse((node) => {
    if (!(node instanceof THREE.LineSegments)) return;
    for (const material of [node.material].flat()) {
      material.transparent = true;
      material.opacity = 0.45;
    }
  });
  const camera = new THREE.OrthographicCamera();
  camera.position
    .set(...view.from)
    .normalize()
    .multiplyScalar(2000);
  camera.up.set(...view.up);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld(true);
  root.updateMatrixWorld(true);
  const box = new THREE.Box3();
  const point = new THREE.Vector3();
  root.traverse((node) => {
    if (!(node instanceof THREE.Mesh)) return;
    const at = node.geometry.getAttribute('position');
    for (let i = 0; i < at.count; i += 1) {
      point.fromBufferAttribute(at, i).applyMatrix4(node.matrixWorld);
      box.expandByPoint(point.applyMatrix4(camera.matrixWorldInverse));
    }
  });
  box.expandByScalar(0.5);
  Object.assign(camera, {
    left: box.min.x,
    right: box.max.x,
    top: box.max.y,
    bottom: box.min.y,
    near: 1,
    far: 4000,
  });
  camera.updateProjectionMatrix();
  const sun = new THREE.Vector3(-0.6, 0.9, 1).applyQuaternion(camera.quaternion);
  return {
    picture: takePicture(root, camera, 2 * view.pxPerMm, [
      sun.x * 1000,
      sun.y * 1000,
      sun.z * 1000,
    ]),
    left: box.min.x,
    right: box.max.x,
    bottom: box.min.y,
    top: box.max.y,
  };
};
