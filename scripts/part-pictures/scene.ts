/**
 * Draws LEGO parts from the LDraw library as still pictures on nothing (a transparent ground), for
 * the pictures the site shows on its blocks. ./build.mjs bundles it with every part it needs;
 * ./shoot.py opens the page and keeps what `drawPart` answers.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { LDrawLoader } from 'three/addons/loaders/LDrawLoader.js';
import { LDrawConditionalLineMaterial } from 'three/addons/materials/LDrawConditionalLineMaterial.js';

interface Input {
  readonly ldconfig: string;
  /** Each part's own file with all it needs (src/lib/ldraw/pack.ts), by the picture's name. */
  readonly packed: Readonly<Record<string, string>>;
  /** How each picture is taken (./parts.json). */
  readonly views: Readonly<Record<string, View>>;
}

export interface View {
  /** Where the eye is, seen from the middle of the part: x right, y up, z towards us, in LDraw's units. */
  readonly from: readonly [number, number, number];
  /** What is up in the picture. */
  readonly up: readonly [number, number, number];
  /** The picture's height, in pixels; the part fills it. */
  readonly height: number;
  /** How strong the parts' dark edges are, 0 to 1. */
  readonly edges?: number;
  /** Edges twice as thick, for a picture shown much smaller than it is. */
  readonly thick?: boolean;
}

declare global {
  interface Window {
    PART_PICTURES: Input;
    drawPart: (name: string) => Promise<string>;
    /** Points of the part last drawn, in its LDraw file's own frame, as shares of its picture. */
    placesOf: (points: readonly (readonly [number, number, number])[]) => [number, number][];
  }
}

const models = new Map<string, THREE.Group>();

async function load(name: string): Promise<THREE.Group> {
  const known = models.get(name);
  if (known) return known;
  const loader = new LDrawLoader();
  loader.setConditionalLineMaterial(LDrawConditionalLineMaterial);
  loader.smoothNormals = true;
  await loader.preloadMaterials(
    `data:text/plain;charset=utf-8,${encodeURIComponent(window.PART_PICTURES.ldconfig)}`,
  );
  const text = window.PART_PICTURES.packed[name];
  if (!text) throw new Error(`No part "${name}".`);
  const group = await new Promise<THREE.Group>((resolve, reject) =>
    loader.parse(text, resolve, reject),
  );
  group.rotation.x = Math.PI; // LDraw's up is -Y.
  const root = new THREE.Group();
  root.add(group);
  root.updateMatrixWorld(true);
  const middle = new THREE.Box3().setFromObject(root).getCenter(new THREE.Vector3());
  group.position.sub(middle);
  root.updateMatrixWorld(true);
  models.set(name, root);
  return root;
}

window.drawPart = async (name) => {
  const view = window.PART_PICTURES.views[name];
  if (!view) throw new Error(`No picture "${name}".`);
  const root = await load(name);
  root.traverse((node) => {
    if (!(node instanceof THREE.LineSegments)) return;
    for (const material of [node.material].flat()) {
      material.transparent = true;
      material.opacity = view.edges ?? 0.35;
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
  // The part's size as this eye sees it.
  const seen = new THREE.Box3();
  const point = new THREE.Vector3();
  root.traverse((node) => {
    if (!(node instanceof THREE.Mesh)) return;
    const at = node.geometry.getAttribute('position');
    for (let i = 0; i < at.count; i += 1) {
      point.fromBufferAttribute(at, i).applyMatrix4(node.matrixWorld);
      seen.expandByPoint(point.applyMatrix4(camera.matrixWorldInverse));
    }
  });
  const wide = seen.max.x - seen.min.x;
  const high = seen.max.y - seen.min.y;
  const cx = (seen.max.x + seen.min.x) / 2;
  const cy = (seen.max.y + seen.min.y) / 2;
  Object.assign(camera, {
    left: cx - wide / 2,
    right: cx + wide / 2,
    top: cy + high / 2,
    bottom: cy - high / 2,
    near: 1,
    far: 4000,
  });
  camera.updateProjectionMatrix();
  // Drawn at twice its size, which ./shoot.py halves; a line is one pixel thick at either size.
  const scale = ((view.thick ? 1 : 2) * view.height) / high;
  const renderer = new THREE.WebGLRenderer({
    alpha: true,
    antialias: true,
    preserveDrawingBuffer: true,
  });
  renderer.setPixelRatio(1);
  renderer.setSize(Math.round(wide * scale), Math.round(high * scale), false);
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.05;
  const scene = new THREE.Scene();
  const light = new THREE.PMREMGenerator(renderer);
  scene.environment = light.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.55;
  scene.add(new THREE.HemisphereLight(0xffffff, 0xb9c4d2, 1.1));
  // The sun stands over the eye's left shoulder, whatever the view.
  const sun = new THREE.DirectionalLight(0xfff8ee, 1.7);
  sun.position.set(-0.6, 0.9, 1).applyQuaternion(camera.quaternion).multiplyScalar(1000);
  scene.add(sun, root);
  renderer.render(scene, camera);
  const group = root.children[0]!;
  window.placesOf = (points) =>
    points.map((at) => {
      const seenAt = group.localToWorld(new THREE.Vector3(...at)).project(camera);
      return [(seenAt.x + 1) / 2, (1 - seenAt.y) / 2];
    });
  const picture = renderer.domElement.toDataURL('image/png');
  renderer.dispose();
  renderer.forceContextLoss();
  return picture;
};
