/**
 * The 3D view of a LEGO model (ADR 0017, step 10a-2): three.js (MIT) and its LDraw loader draw the
 * packed model (./pack.ts), stood on the floor in the ROBOT frame the robot was worked out in,
 * with the motors and sensors outlined and tagged as in the dialog's list. Loaded only when the
 * dialog shows a model: three.js is imported here and nowhere else.
 *
 * Frames: the model is drawn in millimetres with three.js's +Y up; the ROBOT frame (x forward, y
 * left, z up) goes to three.js as (x, z, −y), a rotation, so nothing is mirrored.
 */
import { buttonColour } from '../hub/button';
import { lightShare, LIT_COLOUR, type Lights } from '../hub/lights';
import type { ObjectPose, Solid } from '../physics/world';
import type { HubMoment } from '../sim/hub-lights';
import type { WheelAngles } from '../sim/wheels';
import { LIGHT_EVERY, beltTravel, cleatCount, placeOnBelt, beltLength, type Belt } from './belts';
import { bodyBoxes } from './box-robot';
import { buttonRing, HUB_BUTTON, isPrimeHub, lightsShape, type FaceShape } from './hub-face';
import { keepInBox, modelDistances, modelStart, type ModelBox } from './model-camera';
import { partKey, type Vec3 } from './model';
import { TURNING_HUB } from './parts';
import type { ModelRobot, TurningWheel } from './robot-from-model';
import { rulerMarks } from './ruler-marks';
import {
  CLOSEST_MM,
  MAX_POLAR,
  cameraPlace,
  farthest,
  keepOnMat,
  matBounds,
  type CameraView,
} from './run-camera';
import type { ViewBox } from './sign-side';
import { isStudioExport, libraryName } from './studio';
import { NoWebGlError } from './view-error';

export type { CameraView } from './run-camera';

export interface Outline {
  readonly tag: string;
  readonly kind: 'motor' | 'sensor';
  /** The part's box corners in the ROBOT frame, mm, in ./parts.ts `boxCorners` order. */
  readonly corners: readonly Vec3[];
}

export interface ModelView {
  /** Stands the model in another ROBOT frame (the front turned round) with its outlines. */
  readonly place: (frame: ModelRobot['frame'], outlines: readonly Outline[]) => void;
  /** Turns moving parts (submodels) about their own axes, degrees (ADR 0020, 13c). */
  readonly turn: (parts: readonly TurnedPart[]) => void;
  /** Puts the camera back where the view starts (./model-camera.ts). */
  readonly reset: () => void;
  readonly dispose: () => void;
}

/** A submodel turned about one of its own axes by an angle, degrees, right-handed. */
export interface TurnedPart {
  readonly name: string;
  readonly axis: 'x' | 'y' | 'z';
  readonly angle: number;
}

/**
 * Turns each named submodel's group about its own axis, from where the model placed it. The
 * loader names a submodel's group by its file name.
 */
function turnSubmodels(
  THREE: typeof import('three'),
  root: InstanceType<typeof THREE.Object3D>,
  parts: readonly TurnedPart[],
) {
  const named = parts.map((part) => ({ ...part, key: part.name.trim().toLowerCase() }));
  root.traverse((object) => {
    const name = object.name.trim().toLowerCase();
    if (!name) return;
    const part = named.find((each) => name === each.key || name.endsWith(`/${each.key}`));
    if (!part) return;
    const base =
      (object.userData.baseQuaternion as InstanceType<typeof THREE.Quaternion> | undefined) ??
      object.quaternion.clone();
    object.userData.baseQuaternion = base;
    const axis = new THREE.Vector3(
      part.axis === 'x' ? 1 : 0,
      part.axis === 'y' ? 1 : 0,
      part.axis === 'z' ? 1 : 0,
    );
    object.quaternion
      .copy(base)
      .multiply(new THREE.Quaternion().setFromAxisAngle(axis, (part.angle * Math.PI) / 180));
  });
}

type Three = typeof import('three');
type Object3D = InstanceType<Three['Object3D']>;

/**
 * Which groups of a model stay groups of their own when its parts are merged (`mergeStill`): the
 * model, its submodels, the groups named in `keep`, and the drive wheels (`gatherWheels`).
 */
function scopeTest(root: Object3D, keep: readonly string[]): (object: Object3D) => boolean {
  const keys = keep.map((name) => name.trim().toLowerCase());
  return (object) => {
    if (object === root || object.userData.wheel) return true;
    const name = object.name.trim().toLowerCase();
    if (name && keys.some((key) => name === key || name.endsWith(`/${key}`))) return true;
    return /model/i.test(String(object.userData.type ?? ''));
  };
}

/** What a drive wheel's group says of itself (its `userData.wheel`): plain data, so a copy keeps it. */
interface WheelMark {
  readonly side: 0 | 1;
  /** Its axle in the frame of the group it is in: a right-handed turn about it rolls forward. */
  readonly axis: Vec3;
}

/** The first group inside a part, from the top, whose LDraw name is one of these. */
function firstNamed(part: Object3D, names: RegExp): Object3D | null {
  for (let level = part.children; level.length > 0; level = level.flatMap((o) => o.children)) {
    const found = level.find((object) => names.test(partKey(object.name)));
    if (found) return found;
  }
  return null;
}

/** A placed part is where the model says when its turn and its place agree this well (LDU). */
const SAME_TURN = 0.01;
const SAME_PLACE = 0.5;

/**
 * Gives each drive wheel of a model, as LDrawLoader read it, a group of its own with its origin on
 * its axle (ADR 0020, amendment of 2026-12-24), so that it can turn (`turnWheels`). `turning` is
 * what the robot was worked out with (./robot-from-model.ts): the parts are found by their name and
 * the place the model gives them, not by what their names mean; and the hub of the wheel's motor,
 * which turns with it. A wheel whose parts are not found stays part of the model, still. Before `mergeStill`, which then merges each wheel on its own.
 *
 * The group goes where the wheel was: in the model, or in the submodel that holds it.
 */
export function gatherWheels(
  THREE: Three,
  root: Object3D,
  turning: ModelRobot['turning'],
  options: {
    /** The model came from BrickLink Studio, whose names for parts may be others (./studio.ts). */
    readonly fromStudio?: boolean;
    /** The groups that stay groups of their own, as `mergeStill` takes them. */
    readonly keep?: readonly string[];
  } = {},
): void {
  const isScope = scopeTest(root, options.keep ?? []);
  root.updateMatrixWorld(true);
  const isPart = (object: Object3D, part: TurningWheel['parts'][number]) => {
    const key = partKey(object.name);
    if (key !== part.name && libraryName(key, options.fromStudio === true) !== part.name) {
      return false;
    }
    // three.js keeps a matrix column by column; ./model.ts row by row.
    const e = object.matrixWorld.elements;
    return (
      part.m.every(
        (value, i) => Math.abs(value - e[(i % 3) * 4 + Math.floor(i / 3)]!) < SAME_TURN,
      ) && part.t.every((value, i) => Math.abs(value - e[12 + i]!) < SAME_PLACE)
    );
  };
  (['left', 'right'] as const).forEach((side, index) => {
    const wheel = turning[side];
    const found: Object3D[] = [];
    const motors: Object3D[] = [];
    const look = (object: Object3D) => {
      if (object !== root && wheel.parts.some((part) => isPart(object, part))) found.push(object);
      else {
        if (object !== root && wheel.motor && isPart(object, wheel.motor)) motors.push(object);
        object.children.forEach(look);
      }
    };
    look(root);
    if (found.length === 0) return;
    // The motor's own hub, which the wheel is pinned to and which is seen through its spokes.
    for (const motor of motors) {
      const hub = firstNamed(motor, TURNING_HUB);
      if (hub) found.push(hub);
    }
    let home = found[0]!.parent!;
    while (!isScope(home)) home = home.parent!;
    const group = new THREE.Group();
    group.position.copy(home.worldToLocal(new THREE.Vector3(...wheel.centre)));
    const axis = new THREE.Vector3(...wheel.axis).transformDirection(
      home.matrixWorld.clone().invert(),
    );
    // In a mirrored submodel, a right-handed turn is a left-handed one of the model.
    if (home.matrixWorld.determinant() < 0) axis.negate();
    group.userData.wheel = {
      side: index as 0 | 1,
      axis: [axis.x, axis.y, axis.z],
    } satisfies WheelMark;
    home.add(group);
    for (const object of found) group.attach(object);
  });
}

/** A drive wheel ready to turn: its group, whose side it is, and its axle in the group around it. */
interface WheelGroup {
  readonly object: Object3D;
  readonly side: 0 | 1;
  readonly axis: InstanceType<Three['Vector3']>;
}

/** The drive wheels `gatherWheels` made in a model, or in a copy of it. */
export function wheelsIn(THREE: Three, model: Object3D): WheelGroup[] {
  const wheels: WheelGroup[] = [];
  model.traverse((object) => {
    const mark = object.userData.wheel as WheelMark | undefined;
    if (mark) wheels.push({ object, side: mark.side, axis: new THREE.Vector3(...mark.axis) });
  });
  return wheels;
}

/** Turns the drive wheels to `angles` from where the model has them (`null`: exactly there). */
export function turnWheels(wheels: readonly WheelGroup[], angles: WheelAngles | null): void {
  for (const { object, side, axis } of wheels) {
    object.quaternion.setFromAxisAngle(axis, ((angles?.[side] ?? 0) * Math.PI) / 180);
  }
}

/** A belt of a robot on tracks (ADR 0047): its cleats, and what moves them. */
interface BeltGroup {
  readonly cleats: InstanceType<Three['InstancedMesh']>;
  readonly side: 0 | 1;
  readonly belt: Belt;
  readonly driveDiameterMm: number;
}

/** How thick a belt is drawn, mm. */
const BELT_THICK_MM = 4;

/** The band of a belt: a ring round its two wheels, `inside` the radius within it, from z 0 on. */
function beltBand(THREE: Three, { heightMm, onFloorMm }: Belt, inside: number, widthMm: number) {
  const half = onFloorMm / 2;
  const middle = heightMm / 2;
  const loop = (path: InstanceType<Three['Path']>, r: number) => {
    path.moveTo(-half, middle - r);
    path.lineTo(half, middle - r);
    path.absarc(half, middle, r, -Math.PI / 2, Math.PI / 2, false);
    path.lineTo(-half, middle + r);
    path.absarc(-half, middle, r, Math.PI / 2, (3 * Math.PI) / 2, false);
    return path;
  };
  const shape = new THREE.Shape();
  loop(shape, middle);
  shape.holes.push(loop(new THREE.Path(), inside));
  return new THREE.ExtrudeGeometry(shape, {
    depth: widthMm,
    bevelEnabled: false,
    curveSegments: 16,
  });
}

/** Moves the cleats along their belts, for how far each side's wheel has turned. */
function turnBelts(THREE: Three, belts: readonly BeltGroup[], angles: WheelAngles | null): void {
  if (belts.length === 0) return;
  const matrix = new THREE.Matrix4();
  for (const { cleats, side, belt, driveDiameterMm } of belts) {
    const moved = beltTravel(angles?.[side] ?? 0, driveDiameterMm);
    const apart = beltLength(belt) / cleats.count;
    for (let i = 0; i < cleats.count; i += 1) {
      const at = placeOnBelt(belt, moved + i * apart);
      cleats.setMatrixAt(i, matrix.makeRotationZ(-at.turn).setPosition(at.x, at.z, 0));
    }
    cleats.instanceMatrix.needsUpdate = true;
  }
}

/**
 * Marks the model's SPIKE Prime hub (its `userData.hub`, so a copy keeps it), for its lights: the
 * first one, when a model has more. The part's group stays where it is when `mergeStill` takes its
 * shapes out of it, so `hubFace` finds the hub's place by it.
 */
export function markHub(root: Object3D, fromStudio: boolean): void {
  const look = (object: Object3D): boolean => {
    if (object !== root && isPrimeHub(object.name, fromStudio)) {
      object.userData.hub = true;
      return true;
    }
    return object.children.some(look);
  };
  look(root);
}

/** The lights of a robot's hub in the 3D view. */
interface HubFace {
  readonly show: (at: HubMoment) => void;
}

/** A light that is off: a little darker than the white of the hub, as seen through its plastic. */
const OFF_LIGHT = { colour: 0x1c2733, opacity: 0.1 } as const;

/**
 * The 25 lights and the button's ring on a model's hub (`markHub`), laid just over the hub's own
 * plastic; `null` when the model has no hub, or stands it on its head, where nobody sees them.
 * They are a part of the hub's group, so they go where the hub goes, and what covers the hub covers
 * them. A lit light keeps its colour in the shade, as a lamp does.
 */
export function hubFace(THREE: Three, model: Object3D): HubFace | null {
  let hub: Object3D | null = null;
  model.traverse((object) => {
    if (object.userData.hub) hub ??= object;
  });
  const place = hub as Object3D | null;
  if (!place) return null;
  place.updateWorldMatrix(true, false);
  // LDraw's up is −Y; three.js's is +Y.
  const up = new THREE.Vector3(0, -1, 0).transformDirection(place.matrixWorld).y;
  if (up < -0.5) return null;

  const geometryOf = ({ positions, triangles }: FaceShape) => {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute([...positions], 3));
    geometry.setIndex([...triangles]);
    return geometry;
  };
  const material = (options: ConstructorParameters<Three['MeshBasicMaterial']>[0]) =>
    new THREE.MeshBasicMaterial({
      ...options,
      transparent: true,
      depthWrite: false,
      // Always in front of the plastic it lies on, however far away the camera is.
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
  const lights = geometryOf(lightsShape());
  const colours = new THREE.Float32BufferAttribute(25 * 4 * 4, 4);
  lights.setAttribute('color', colours);
  const lit = new THREE.Color(LIT_COLOUR);
  const off = new THREE.Color(OFF_LIGHT.colour);
  place.add(new THREE.Mesh(lights, material({ vertexColors: true })));
  // The ring itself, and its glow on the plastic round it: the ring alone is 0.8 mm wide.
  const ringMaterial = material({});
  const glowMaterial = material({ opacity: 0.45 });
  const ring = new THREE.Mesh(
    geometryOf(buttonRing(HUB_BUTTON.inner, HUB_BUTTON.outer)),
    ringMaterial,
  );
  const glow = new THREE.Mesh(
    geometryOf(buttonRing(HUB_BUTTON.inner - 4, HUB_BUTTON.outer + 6)),
    glowMaterial,
  );
  place.add(glow, ring);

  let shown: Lights | null = null;
  return {
    show: ({ lights: now, button }) => {
      if (now !== shown) {
        shown = now;
        now.forEach((percent, index) => {
          const share = lightShare(percent);
          const colour = percent > 0 ? lit : off;
          const opacity = percent > 0 ? share : OFF_LIGHT.opacity;
          for (let corner = index * 4; corner < index * 4 + 4; corner += 1) {
            colours.setXYZW(corner, colour.r, colour.g, colour.b, opacity);
          }
        });
        colours.needsUpdate = true;
      }
      const colour = buttonColour(button);
      ring.visible = glow.visible = colour !== null;
      if (colour) {
        ringMaterial.color.set(colour);
        glowMaterial.color.set(colour);
      }
    },
  };
}

/**
 * A model's parts merged into one mesh, one line set and one set of conditional lines per
 * material: a few dozen draw calls instead of over a thousand a frame (measured 2026-12-05,
 * level 1-1: 1174 draw calls and 0.95 million triangles a frame, the shadows' pass included).
 *
 * Each submodel, each group named in `keep` and each drive wheel (`gatherWheels`) merges its own
 * parts in its own frame and stays a group of its own, so it can still turn (ADR 0020, D4: a moving
 * part is a submodel); the model's own parts merge into the model. A group that cannot be merged
 * (a colour the loader has not made a material yet, an indexed shape) is left as the loader made it.
 */
export function mergeStill(
  THREE: Three,
  mergeGeometries: typeof import('three/addons/utils/BufferGeometryUtils.js').mergeGeometries,
  root: Object3D,
  keep: readonly string[] = [],
): void {
  type Kind = 'mesh' | 'lines' | 'conditional';
  type Material = InstanceType<typeof THREE.Material>;
  type Geometry = InstanceType<typeof THREE.BufferGeometry>;
  const isScope = scopeTest(root, keep);
  /** The scope a drawn object merges into, or `null` when a hidden group holds it. */
  const scopeOf = (object: Object3D): Object3D | null => {
    for (let at = object.parent; at; at = at.parent) {
      if (!at.visible) return null;
      if (isScope(at)) return at;
    }
    return null;
  };
  root.updateMatrixWorld(true);
  const scopes: Object3D[] = [];
  root.traverse((object) => {
    if (isScope(object)) scopes.push(object);
  });
  for (const scope of scopes) {
    const toScope = scope.matrixWorld.clone().invert();
    const buckets = new Map<string, { kind: Kind; material: Material; parts: Geometry[] }>();
    const merged: Object3D[] = [];
    let mergeable = true;
    scope.traverse((object) => {
      const drawn = object as Partial<InstanceType<typeof THREE.LineSegments>> & {
        isMesh?: boolean;
        isConditionalLine?: boolean;
      };
      const kind: Kind | null = drawn.isMesh
        ? 'mesh'
        : drawn.isLineSegments
          ? drawn.isConditionalLine
            ? 'conditional'
            : 'lines'
          : null;
      if (!kind || !drawn.geometry || !object.visible || scopeOf(object) !== scope) return;
      const materials = Array.isArray(drawn.material) ? drawn.material : [drawn.material];
      const geometry = drawn.geometry;
      if (
        geometry.index ||
        materials.some((material) => typeof material !== 'object' || material === null)
      ) {
        mergeable = false;
        return;
      }
      const matrix = toScope.clone().multiply(object.matrixWorld);
      const turnOnly = new THREE.Matrix3().setFromMatrix4(matrix);
      const normalMatrix = new THREE.Matrix3().getNormalMatrix(matrix);
      const count = geometry.getAttribute('position').count;
      const groups =
        geometry.groups.length > 0 ? geometry.groups : [{ start: 0, count, materialIndex: 0 }];
      for (const group of groups) {
        const material = materials[group.materialIndex ?? 0] as Material | undefined;
        if (!material) continue;
        const part = new THREE.BufferGeometry();
        for (const [name, attribute] of Object.entries(geometry.attributes)) {
          const { array, itemSize, normalized } = attribute as InstanceType<
            typeof THREE.BufferAttribute
          >;
          const end = Math.min(count, group.start + group.count);
          const slice = array.slice(group.start * itemSize, end * itemSize);
          part.setAttribute(name, new THREE.BufferAttribute(slice, itemSize, normalized));
        }
        // Points move with the part; directions turn with it; normals as normals do.
        for (const name of ['position', 'control0', 'control1']) {
          part.getAttribute(name)?.applyMatrix4(matrix);
        }
        part.getAttribute('normal')?.applyNormalMatrix(normalMatrix);
        (
          part.getAttribute('direction') as InstanceType<typeof THREE.BufferAttribute> | undefined
        )?.applyMatrix3(turnOnly);
        const key = `${kind}:${material.uuid}`;
        const bucket = buckets.get(key) ?? { kind, material, parts: [] };
        bucket.parts.push(part);
        buckets.set(key, bucket);
      }
      merged.push(object);
    });
    if (!mergeable || buckets.size === 0) continue;
    const made: Object3D[] = [];
    for (const { kind, material, parts } of buckets.values()) {
      const geometry = mergeGeometries(parts as Parameters<typeof mergeGeometries>[0], false);
      if (!geometry) {
        made.length = 0;
        break;
      }
      made.push(
        kind === 'mesh'
          ? new THREE.Mesh(geometry, material)
          : Object.assign(new THREE.LineSegments(geometry, material), {
              isConditionalLine: kind === 'conditional',
            }),
      );
    }
    if (made.length === 0) continue;
    for (const object of merged) object.parent?.remove(object);
    scope.add(...made);
  }
}

/** ROBOT frame (mm) to three.js. */
const toThree = (p: Vec3): [number, number, number] => [p[0], p[2], -p[1]];

/**
 * Draws `packed` (an LDraw text from ./pack.ts) on `canvas`, with the tags in `labels` (an
 * element over the canvas). Throws `NoWebGlError` (./view-error.ts) when the browser cannot draw
 * 3D.
 */
export async function createModelView(
  canvas: HTMLCanvasElement,
  labels: HTMLElement,
  packed: string,
  ldconfigUrl: string,
): Promise<ModelView> {
  const THREE = await import('three');
  const { LDrawLoader } = await import('three/addons/loaders/LDrawLoader.js');
  const { OrbitControls } = await import('three/addons/controls/OrbitControls.js');
  const { LDrawConditionalLineMaterial } =
    await import('three/addons/materials/LDrawConditionalLineMaterial.js');

  let renderer: InstanceType<typeof THREE.WebGLRenderer>;
  try {
    // A computer with two GPUs draws this with the faster one.
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
  } catch {
    throw new NoWebGlError();
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

  const loader = new LDrawLoader();
  // The loader needs the material for its "conditional" edges (the outlines of curved surfaces).
  loader.setConditionalLineMaterial(LDrawConditionalLineMaterial);
  // Smoothing the normals of curved surfaces took 2.5 s of the 3 s the driving base needs (in Node
  // on the build server), all on the page's main thread; without it curved parts look a little
  // faceted, and their edge lines are still drawn.
  loader.smoothNormals = false;
  await loader.preloadMaterials(ldconfigUrl);
  const model = await new Promise<InstanceType<typeof THREE.Group>>((resolve, reject) =>
    loader.parse(packed, resolve, reject),
  );
  // Fewer draw calls (a robot of its own can have hundreds of parts); each submodel stays a group,
  // so the moving parts' Try it still turns them.
  const { mergeGeometries } = await import('three/addons/utils/BufferGeometryUtils.js');
  mergeStill(THREE, mergeGeometries, model);

  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8a8f99, 2.2));
  const sun = new THREE.DirectionalLight(0xffffff, 1.6);
  sun.position.set(300, 600, 400);
  scene.add(sun);
  const holder = new THREE.Group();
  holder.matrixAutoUpdate = false;
  holder.add(model);
  scene.add(holder);
  const extras = new THREE.Group();
  scene.add(extras);

  const FOV = 35;
  const camera = new THREE.PerspectiveCamera(FOV, 1, 1, 20000);
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = false;
  // The middle of the view stays inside the model's box and the camera neither too near nor too
  // far (./model-camera.ts); `place` sets the box, `resize` the farthest from the view's shape.
  let box: ModelBox | null = null;
  const keepViewOnModel = () => {
    if (!box) return;
    const t = controls.target;
    const [x, y, z] = keepInBox([t.x, t.y, t.z], box);
    if (x === t.x && y === t.y && z === t.z) return;
    // A drag moved the middle of the view off the model: move the camera back with it.
    const shift = new THREE.Vector3(x - t.x, y - t.y, z - t.z);
    t.add(shift);
    camera.position.add(shift);
  };
  const setDistances = () => {
    if (!box) return;
    const { nearest, farthest } = modelDistances(box, camera.aspect, FOV);
    controls.minDistance = nearest;
    controls.maxDistance = farthest;
  };
  /**
   * Whether the person has turned, zoomed or moved the view since `placeCamera` placed it, as on a
   * Learn level's view (`createRunView`): until then a new shape of the view places the camera
   * again (`resize`), so the whole model fits a phone turned upright too; after, it keeps their
   * view, only within the new limits.
   */
  let moved = false;
  let handling = false;
  /** Places the camera where the view starts, fitting the view's shape (./model-camera.ts). */
  const placeCamera = () => {
    if (!box) return;
    const { target, position } = modelStart(box, camera.aspect, FOV);
    controls.target.set(...target);
    camera.position.set(...position);
    controls.update();
    moved = false;
  };

  let tags: { element: HTMLElement; at: InstanceType<typeof THREE.Vector3> }[] = [];
  const render = () => {
    renderer.render(scene, camera);
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    for (const tag of tags) {
      const p = tag.at.clone().project(camera);
      const visible = p.z < 1;
      tag.element.style.display = visible ? '' : 'none';
      tag.element.style.left = `${((p.x + 1) / 2) * width}px`;
      tag.element.style.top = `${((1 - p.y) / 2) * height}px`;
    }
  };
  controls.addEventListener('start', () => {
    handling = true;
  });
  controls.addEventListener('end', () => {
    handling = false;
  });
  controls.addEventListener('change', () => {
    if (handling) moved = true;
    keepViewOnModel();
    render();
  });

  const resize = () => {
    const width = Math.max(1, canvas.clientWidth);
    const height = Math.max(1, canvas.clientHeight);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    if (box) {
      setDistances();
      if (moved) {
        // Clamps the camera to the new farthest.
        controls.update();
      } else {
        // Where the view starts, fitted to the view's new shape: the person has not moved it.
        placeCamera();
      }
    }
    render();
  };
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);

  const disposeGroup = (group: InstanceType<typeof THREE.Object3D>) => {
    group.traverse((object) => {
      const mesh = object as Partial<InstanceType<typeof THREE.Mesh>>;
      mesh.geometry?.dispose();
    });
  };

  const place: ModelView['place'] = (frame, outlines) => {
    // LDraw (LDU) → ROBOT frame (mm) → three.js: rows forward, up, −left; scaled to mm.
    const k = 0.4;
    const o = frame.origin;
    const dotO = (v: Vec3) => v[0] * o[0] + v[1] * o[1] + v[2] * o[2];
    const { forward: f, up: u, left: l } = frame;
    holder.matrix.set(
      k * f[0],
      k * f[1],
      k * f[2],
      -k * dotO(f),
      k * u[0],
      k * u[1],
      k * u[2],
      k * (frame.floor - dotO(u)),
      -k * l[0],
      -k * l[1],
      -k * l[2],
      k * dotO(l),
      0,
      0,
      0,
      1,
    );
    holder.matrixWorldNeedsUpdate = true;

    disposeGroup(extras);
    extras.clear();
    labels.replaceChildren();
    tags = [];
    // Each outline's twelve edges: corners that differ in one of x, y, z (boxCorners order).
    for (const outline of outlines) {
      const points: number[] = [];
      for (let a = 0; a < 8; a += 1) {
        for (const bit of [4, 2, 1]) {
          const b = a | bit;
          if (b === a) continue;
          points.push(...toThree(outline.corners[a]!), ...toThree(outline.corners[b]!));
        }
      }
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
      const colour = outline.kind === 'motor' ? 0x2a78d6 : 0xeb6834;
      extras.add(new THREE.LineSegments(geometry, new THREE.LineBasicMaterial({ color: colour })));
      const middle = outline.corners
        .reduce((sum, c) => [sum[0] + c[0], sum[1] + c[1], sum[2] + c[2]], [0, 0, 0])
        .map((v) => v / outline.corners.length) as unknown as Vec3;
      const element = document.createElement('span');
      element.className = `model-3d-tag model-3d-tag-${outline.kind}`;
      element.textContent = outline.tag;
      labels.append(element);
      tags.push({ element, at: new THREE.Vector3(...toThree(middle)) });
    }

    // The floor, and an arrow to the front.
    holder.updateMatrixWorld(true);
    const bounds = new THREE.Box3().setFromObject(model);
    const size = bounds.getSize(new THREE.Vector3());
    const reach = Math.max(size.x, size.z, 100);
    const grid = new THREE.GridHelper(
      Math.ceil((reach * 1.6) / 40) * 40,
      Math.ceil((reach * 1.6) / 40) * 2,
      0x9aa3ad,
      0xd0d5db,
    );
    extras.add(grid);
    extras.add(
      new THREE.ArrowHelper(
        new THREE.Vector3(1, 0, 0),
        new THREE.Vector3(Math.max(bounds.max.x, 0) + 10, 1, 0),
        40,
        0x1f5fbf,
        14,
        10,
      ),
    );

    // Look from the front, the robot's right and above (./model-camera.ts).
    box = {
      min: [bounds.min.x, bounds.min.y, bounds.min.z],
      max: [bounds.max.x, bounds.max.y, bounds.max.z],
    };
    const radius = Math.max(size.length() / 2, 50);
    const distance = radius / Math.sin(((FOV / 2) * Math.PI) / 180);
    camera.near = Math.max(1, distance / 50);
    camera.far = distance * 20;
    camera.updateProjectionMatrix();
    setDistances();
    placeCamera();
    resize();
  };

  return {
    place,
    turn: (parts) => {
      turnSubmodels(THREE, model, parts);
      render();
    },
    reset: placeCamera,
    dispose: () => {
      observer.disconnect();
      controls.dispose();
      disposeGroup(scene);
      renderer.dispose();
      labels.replaceChildren();
    },
  };
}

/**
 * The 16 numbers of the matrix that stands a model in its ROBOT frame, in three.js's axes, mm:
 * LDraw (LDU) → ROBOT frame → three.js, rows forward, up, −left, scaled (as `place` above).
 */
function robotFrameMatrix(frame: ModelRobot['frame']): number[] {
  const k = 0.4;
  const o = frame.origin;
  const dotO = (v: Vec3) => v[0] * o[0] + v[1] * o[1] + v[2] * o[2];
  const { forward: f, up: u, left: l } = frame;
  return [
    k * f[0],
    k * f[1],
    k * f[2],
    -k * dotO(f),
    k * u[0],
    k * u[1],
    k * u[2],
    k * (frame.floor - dotO(u)),
    -k * l[0],
    -k * l[1],
    -k * l[2],
    k * dotO(l),
    0,
    0,
    0,
    1,
  ];
}

/** What a run on a mat is drawn with in 3D (ADR 0020, step 13b). */
export interface RunViewSetup {
  readonly mat: {
    readonly widthMm: number;
    readonly heightMm: number;
    readonly walls: boolean;
    /** The mat's picture, drawn as the floor; `null`: a plain floor. */
    readonly picture: ImageBitmap | null;
  };
  readonly robot: {
    /**
     * Its LEGO model, packed (./pack.ts), the ROBOT frame it was worked out in, its drive wheels,
     * and its moving parts in the order of each frame's `parts` angles; or `null`.
     */
    readonly model: {
      readonly packed: string;
      readonly frame: ModelRobot['frame'];
      readonly turning: ModelRobot['turning'];
      readonly moving?: readonly { readonly name: string; readonly axis: 'x' | 'y' | 'z' }[];
    } | null;
    /** Its outline in the ROBOT frame and its height, mm: drawn as a box when it has no model. */
    readonly outline: {
      readonly minX: number;
      readonly maxX: number;
      readonly minY: number;
      readonly maxY: number;
    };
    readonly heightMm: number;
    readonly wheels: {
      readonly diameterMm: number;
      readonly widthMm: number;
      readonly trackMm: number;
      /** How long a belt lies on the floor (ADR 0047); absent or 0: wheels. */
      readonly onFloorMm?: number;
      /** The diameter the robot really drives by, when it is not how high the wheel is: belts. */
      readonly driveDiameterMm?: number;
    };
  };
  /** The mat's solid objects as they stand at the start (../physics/world.ts). */
  readonly solids: readonly Solid[];
  /** The ones the run moves, in the order of each frame's `objects`. */
  readonly pushable: readonly Solid[];
  readonly ldconfigUrl: string;
  /** Where to look first: the robot's start, MAT frame, mm. */
  readonly focus: { readonly xMm: number; readonly yMm: number };
  /** Colours for some solids, by id (a Learn level's parcels, ADR 0022). */
  readonly colours?: Readonly<Record<string, number>>;
  /** Things drawn for the look only, which nothing meets: a Learn level's town (ADR 0022). */
  readonly props?: readonly Prop[];
  /**
   * Look at the whole mat and stay there, instead of following the robot (a Learn level's small
   * mat, ADR 0022).
   */
  readonly whole?: boolean;
  /**
   * Places a ruler's ends snap to (a Learn level's zones and parcels, MAT frame, mm), each with
   * its name. The robot's middle is always one.
   */
  readonly snaps?: readonly RulerSnap[];
  /**
   * More robots of the same build on the mat (a level with two robots, ADR 0026), drawn as the
   * robot is; `show` places them. A coloured ring under each robot tells them apart: robot A's
   * blue, robot B's orange (TEAM_COLOURS).
   */
  readonly partners?: number;
  /**
   * Where each robot stands at first (MAT frame): the robot, then its partners. The view draws once
   * as it is made, before the first `show`, and a robot placed nowhere is seen at the mat's corner.
   */
  readonly start?: readonly (RobotPose | null)[];
  /**
   * Where the robot thought it was (ADR 0027, D5): a see-through copy of its outline, which
   * `show` places, and a mark at each place where a line put it right, which `show` reveals as
   * the run reaches it.
   */
  readonly ghost?: { readonly marks: readonly { readonly xMm: number; readonly yMm: number }[] };
  /**
   * Pictures laid flat on the mat over these rectangles (MAT frame, mm), each shown as much as
   * `show` says: a Learn level's flags, faded and ticked once the robot has visited them, and the
   * dust on a floor of tiles (project 6, ADR 0033).
   */
  readonly overlays?: readonly MatOverlay[];
  /**
   * The canvas's pixels to a CSS pixel; the device's, at most 2, when not given. A small view
   * (a Learn level's Watch how to pass) asks for fewer on a phone.
   */
  readonly pixelRatio?: number;
  /** The whole-mat view's shadow map, pixels a side: 2048 when not given; fewer for a small view. */
  readonly shadowMapPx?: number;
}

/** A picture laid flat on the mat over a rectangle (MAT frame, mm: its bottom-left corner). */
export interface MatOverlay {
  readonly xMm: number;
  readonly yMm: number;
  readonly widthMm: number;
  readonly heightMm: number;
  readonly picture: HTMLCanvasElement;
  /** Asked as the view draws: paints the picture again when it must change, and says if it did. */
  readonly repaint?: () => boolean;
}

/** Where a robot stands, and the way it faces (MAT frame). */
export interface RobotPose {
  readonly xMm: number;
  readonly yMm: number;
  readonly headingDeg: number;
}

/** The ghost's colour (where the robot thought it was), and its marks' (a line put it right). */
export const GHOST_COLOUR = 0x0284c7;
export const GHOST_MARK_COLOUR = 0xd97706;

/** Where `show` puts the ghost: where the robot thought it was, and how many marks to show. */
export interface GhostPose {
  readonly pose: { readonly xMm: number; readonly yMm: number; readonly headingDeg: number } | null;
  readonly marks: number;
}

/** The rings under the robots of a team, in order: robot A, robot B (ADR 0026). */
export const TEAM_COLOURS: readonly number[] = [0x1f6feb, 0xe8590c, 0x2f9e44, 0x9c36b5];

/** A robot of a team as `show` places it: where it is, its moving parts' angles and its wheels'. */
export interface PartnerPose {
  readonly pose: { readonly xMm: number; readonly yMm: number; readonly headingDeg: number };
  readonly parts?: readonly number[] | null;
  readonly wheels?: WheelAngles | null;
  /** Its hub's lights, when its program used them. */
  readonly hub?: HubMoment | null;
}

/** A place a ruler's end snaps to, with its name ("the Green house"). */
export interface RulerSnap {
  readonly xMm: number;
  readonly yMm: number;
  readonly label: string;
}

/** What the ruler measures: from one place to another, mm, and what each end snapped to. */
export interface Measured {
  readonly from: { readonly xMm: number; readonly yMm: number; readonly label: string | null };
  readonly to: { readonly xMm: number; readonly yMm: number; readonly label: string | null } | null;
  /** The straight distance between them, mm; `null` until the second end is placed. */
  readonly mm: number | null;
  /** The line's direction on the mat, degrees from +x, counter-clockwise (as the Mats ruler). */
  readonly angleDeg: number | null;
  /**
   * From the robot's middle: how far the robot turns to face the second end, degrees,
   * counter-clockwise (left) positive, −180 to 180; `null` otherwise.
   */
  readonly turnDeg: number | null;
}

/** A small model on the mat, MAT frame, mm: a house, a tree, a flower, a building. */
export type Prop =
  | { readonly kind: 'house'; readonly xMm: number; readonly yMm: number; readonly colour: number }
  | { readonly kind: 'tree'; readonly xMm: number; readonly yMm: number }
  | { readonly kind: 'flower'; readonly xMm: number; readonly yMm: number; readonly colour: number }
  | {
      readonly kind: 'building';
      readonly xMm: number;
      readonly yMm: number;
      readonly sizeMm: number;
      readonly colour: number;
    };

export interface RunView {
  /** Draws the robot at `pose` (MAT frame) and the moved objects where `objects` says. */
  readonly show: (
    pose: { readonly xMm: number; readonly yMm: number; readonly headingDeg: number },
    objects: readonly ObjectPose[] | null,
    /** The moving parts' angles, degrees (13c). */
    parts?: readonly number[] | null,
    /** The other robots of a team (`RunViewSetup.partners`), in order. */
    partners?: readonly PartnerPose[],
    /** Where the robot thought it was (`RunViewSetup.ghost`). */
    ghost?: GhostPose | null,
    /** How much of each overlay (`RunViewSetup.overlays`) shows, 0 (none) to 1; none if absent. */
    overlays?: readonly number[] | null,
    /** How far the drive wheels have turned (../sim/wheels.ts); as the model has them if absent. */
    wheels?: WheelAngles | null,
    /** The hub's lights and button (../sim/hub-lights.ts), when the program used them. */
    hub?: HubMoment | null,
  ) => void;
  /**
   * Turns the ruler on (taps on the mat place its two ends, and `onMeasure` hears what they
   * measure) or off (`null`).
   */
  readonly ruler: (onMeasure: ((measured: Measured | null) => void) | null) => void;
  /** Moves the camera of a whole-mat view; does nothing otherwise. */
  readonly look: (view: CameraView) => void;
  /** The box around the robot standing at `pose`, in the view's pixels from its top-left corner. */
  readonly robotBox: (pose: RobotPose) => ViewBox;
  readonly dispose: () => void;
}

/**
 * A run on the mat in 3D (ADR 0020, step 13b): the mat's picture as the floor, its walls, its
 * solid objects (the pushed ones where the run moved them), and the robot, as its LEGO model or a
 * box. No new physics: it draws the run's frames. MAT frame (x right, y up the mat, z up) goes to
 * three.js as (x, z, −y), a rotation. Throws `NoWebGlError` (./view-error.ts) when the browser
 * cannot draw 3D.
 */
/**
 * The robot models a run view has read in this page, finished (their still parts merged), by
 * their packed file, their moving parts, their drive wheels and the colours' file. Reading one
 * takes about a second on a fast computer and several on a slow one, and every Learn level shows
 * the same robot: each view gets a copy, which shares the parts' geometry and materials but turns
 * its own moving parts and wheels. A view's dispose frees only what the GPU holds; the copy stays
 * usable. A few at most.
 */
const runModels = new Map<string, Promise<InstanceType<typeof import('three').Group>>>();
const RUN_MODELS_KEPT = 4;

function readRunModel(
  THREE: typeof import('three'),
  setup: RunViewSetup,
): Promise<InstanceType<typeof import('three').Group>> {
  const model = setup.robot.model!;
  const moving = (model.moving ?? []).map((part) => part.name);
  const key = JSON.stringify([setup.ldconfigUrl, moving, model.turning, model.packed]);
  const kept = runModels.get(key);
  if (kept) {
    // The most recently used last, so the oldest is the one let go.
    runModels.delete(key);
    runModels.set(key, kept);
    return kept;
  }
  const reading = (async () => {
    const { LDrawLoader } = await import('three/addons/loaders/LDrawLoader.js');
    const { LDrawConditionalLineMaterial } =
      await import('three/addons/materials/LDrawConditionalLineMaterial.js');
    const loader = new LDrawLoader();
    loader.setConditionalLineMaterial(LDrawConditionalLineMaterial);
    loader.smoothNormals = false;
    await loader.preloadMaterials(setup.ldconfigUrl);
    const read = await new Promise<InstanceType<typeof THREE.Group>>((resolve, reject) =>
      loader.parse(model.packed, resolve, reject),
    );
    const { mergeGeometries } = await import('three/addons/utils/BufferGeometryUtils.js');
    const fromStudio = isStudioExport(model.packed);
    gatherWheels(THREE, read, model.turning, { fromStudio, keep: moving });
    markHub(read, fromStudio);
    mergeStill(THREE, mergeGeometries, read, moving);
    return read;
  })();
  runModels.set(key, reading);
  // A model that failed is read again next time.
  reading.catch(() => runModels.delete(key));
  while (runModels.size > RUN_MODELS_KEPT) runModels.delete(runModels.keys().next().value!);
  return reading;
}

/**
 * What a run's view uses of three.js, all asked for at once. `createRunView` imports it piece by
 * piece as it goes, each piece a round trip after the last while the browser has none of them: a
 * Learn level's page calls this as it opens, while its robot is still on the way.
 */
export async function loadRunParts(): Promise<void> {
  await Promise.all([
    import('three'),
    import('three/addons/controls/OrbitControls.js'),
    import('three/addons/loaders/LDrawLoader.js'),
    import('three/addons/materials/LDrawConditionalLineMaterial.js'),
    import('three/addons/utils/BufferGeometryUtils.js'),
  ]);
}

export async function createRunView(
  canvas: HTMLCanvasElement,
  setup: RunViewSetup,
): Promise<RunView> {
  const THREE = await import('three');
  const { OrbitControls } = await import('three/addons/controls/OrbitControls.js');
  let renderer: InstanceType<typeof THREE.WebGLRenderer>;
  try {
    // A computer with two GPUs draws this with the faster one.
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
  } catch {
    throw new NoWebGlError();
  }
  renderer.setPixelRatio(setup.pixelRatio ?? Math.min(window.devicePixelRatio, 2));
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8a8f99, 2.2));
  const sun = new THREE.DirectionalLight(0xffffff, 1.4);
  sun.position.set(setup.mat.widthMm * 0.3, 2500, setup.mat.heightMm * 0.6);
  scene.add(sun);
  const { widthMm: W, heightMm: H } = setup.mat;

  // The floor: the mat's picture, at most 2048 pixels across.
  const floorMaterial = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95 });
  if (setup.mat.picture) {
    const scale = Math.min(1, 2048 / Math.max(setup.mat.picture.width, setup.mat.picture.height));
    const canvas2d = document.createElement('canvas');
    canvas2d.width = Math.max(1, Math.round(setup.mat.picture.width * scale));
    canvas2d.height = Math.max(1, Math.round(setup.mat.picture.height * scale));
    canvas2d.getContext('2d')?.drawImage(setup.mat.picture, 0, 0, canvas2d.width, canvas2d.height);
    const texture = new THREE.CanvasTexture(canvas2d);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    floorMaterial.map = texture;
  } else {
    floorMaterial.color.set(0xf4f5f2);
  }
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(W, H), floorMaterial);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(W / 2, 0, -H / 2);
  scene.add(floor);
  // The overlays: lit as the floor is, a hair above it, hidden until `show` shows them.
  const overlays = (setup.overlays ?? []).map((overlay) => {
    const texture = new THREE.CanvasTexture(overlay.picture);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    const material = new THREE.MeshStandardMaterial({
      map: texture,
      roughness: 0.95,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -4,
    });
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(overlay.widthMm, overlay.heightMm),
      material,
    );
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(
      overlay.xMm + overlay.widthMm / 2,
      0.4,
      -(overlay.yMm + overlay.heightMm / 2),
    );
    mesh.visible = false;
    scene.add(mesh);
    return mesh;
  });
  /** Things lying flat on the mat: they take shadows, as the floor does, but cast none. */
  const flat = new Set<object>([floor, ...overlays]);
  if (setup.whole) {
    // A Learn level's town (ADR 0022): a sky behind it, and the mat on a light wooden table.
    // The sun stays white, so the mat stays the white of paper, as the colour sensor sees it.
    const sky = document.createElement('canvas');
    sky.width = 2;
    sky.height = 256;
    const paint = sky.getContext('2d');
    if (paint) {
      const fade = paint.createLinearGradient(0, 0, 0, 256);
      fade.addColorStop(0, '#9fcbef');
      fade.addColorStop(0.65, '#dcecf8');
      fade.addColorStop(1, '#f5f8fb');
      paint.fillStyle = fade;
      paint.fillRect(0, 0, 2, 256);
      const background = new THREE.CanvasTexture(sky);
      background.colorSpace = THREE.SRGBColorSpace;
      scene.background = background;
    }
    const table = new THREE.Mesh(
      new THREE.BoxGeometry(W + 700, 40, H + 700),
      new THREE.MeshStandardMaterial({ color: 0xe2d2b6, roughness: 0.85 }),
    );
    table.position.set(W / 2, -20.5, -H / 2);
    table.receiveShadow = true;
    scene.add(table);
  }
  if (setup.mat.walls) {
    const wallMaterial = new THREE.MeshStandardMaterial({ color: 0x3d4652, roughness: 0.8 });
    const wall = (x: number, z: number, w: number, d: number) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, 50, d), wallMaterial);
      mesh.position.set(x, 25, z);
      scene.add(mesh);
    };
    wall(W / 2, 10, W + 40, 20);
    wall(W / 2, -H - 10, W + 40, 20);
    wall(-10, -H / 2, 20, H);
    wall(W + 10, -H / 2, 20, H);
  }

  // The solid objects: the fixed ones where they stand, the moved ones placed by `show`.
  const solidMesh = (solid: Solid, colour: number) => {
    const material = new THREE.MeshStandardMaterial({ color: colour, roughness: 0.6 });
    const mesh =
      solid.shape === 'ball'
        ? new THREE.Mesh(new THREE.SphereGeometry(solid.lengthMm / 2, 32, 16), material)
        : solid.shape === 'cylinder'
          ? new THREE.Mesh(
              new THREE.CylinderGeometry(
                solid.lengthMm / 2,
                solid.lengthMm / 2,
                solid.heightMm,
                32,
              ),
              material,
            )
          : new THREE.Mesh(
              new THREE.BoxGeometry(solid.lengthMm, solid.heightMm, solid.widthMm),
              material,
            );
    const group = new THREE.Group();
    group.add(mesh);
    const edges = new THREE.LineSegments(
      new THREE.EdgesGeometry(mesh.geometry, 30),
      new THREE.LineBasicMaterial({ color: 0x1b1f24 }),
    );
    group.add(edges);
    return group;
  };
  const moving = new Set(setup.pushable.map((solid) => solid.id));
  for (const solid of setup.solids.filter((each) => !moving.has(each.id))) {
    const group = solidMesh(solid, setup.colours?.[solid.id] ?? 0x8c6a4f);
    const lift = solid.shape === 'ball' ? solid.lengthMm / 2 : solid.heightMm / 2;
    group.position.set(solid.xMm, lift, -solid.yMm);
    group.rotation.y = (solid.turnDeg * Math.PI) / 180;
    scene.add(group);
  }
  // The props: simple shapes, lit like the rest.
  const standard = (color: number, roughness = 0.7) =>
    new THREE.MeshStandardMaterial({ color, roughness });
  for (const prop of setup.props ?? []) {
    const group = new THREE.Group();
    if (prop.kind === 'house') {
      const walls = new THREE.Mesh(new THREE.BoxGeometry(70, 50, 60), standard(0xf4efe6));
      walls.position.y = 25;
      // A gabled roof, a little wider than the walls, its ridge across the front.
      const gable = new THREE.Shape();
      gable.moveTo(-42, 0);
      gable.lineTo(42, 0);
      gable.lineTo(0, 34);
      gable.closePath();
      const roof = new THREE.Mesh(
        new THREE.ExtrudeGeometry(gable, { depth: 70, bevelEnabled: false }),
        standard(prop.colour, 0.6),
      );
      roof.position.set(0, 50, -35);
      const chimney = new THREE.Mesh(new THREE.BoxGeometry(10, 22, 10), standard(0x9a5b46));
      chimney.position.set(20, 68, -12);
      const door = new THREE.Mesh(new THREE.BoxGeometry(14, 26, 2), standard(0x6b4f3a));
      door.position.set(0, 13, 31);
      group.add(walls, roof, chimney, door);
      for (const x of [-22, 22]) {
        const pane = new THREE.Mesh(new THREE.BoxGeometry(12, 12, 2), standard(0x9cc9e8, 0.3));
        pane.position.set(x, 32, 31);
        group.add(pane);
      }
    } else if (prop.kind === 'tree') {
      // Each tree a little different, the same every time: its size from where it stands.
      const grow = 0.85 + (((prop.xMm * 7 + prop.yMm * 13) % 100) / 100) * 0.35;
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(5, 7, 40, 8), standard(0x7a5534));
      trunk.position.y = 20;
      group.add(trunk);
      const leaves = standard(0x3f9b4a, 0.8);
      const darker = standard(0x2f7d3b, 0.8);
      for (const [x, y, z, r, material] of [
        [0, 62, 0, 28, leaves],
        [-14, 54, 8, 20, darker],
        [13, 56, -6, 21, leaves],
        [2, 78, -2, 18, darker],
      ] as const) {
        const crown = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), material);
        crown.position.set(x, y, z);
        group.add(crown);
      }
      group.scale.setScalar(grow);
    } else if (prop.kind === 'flower') {
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 18, 6), standard(0x3f9b4a));
      stem.position.y = 9;
      const bloom = new THREE.Mesh(new THREE.SphereGeometry(8, 12, 8), standard(prop.colour, 0.5));
      bloom.position.y = 20;
      group.add(stem, bloom);
    } else {
      const height = prop.sizeMm * 0.9;
      const block = new THREE.Mesh(
        new THREE.BoxGeometry(prop.sizeMm, height, prop.sizeMm),
        standard(prop.colour, 0.75),
      );
      block.position.y = height / 2;
      group.add(block);
    }
    group.position.set(prop.xMm, 0, -prop.yMm);
    scene.add(group);
  }

  const pushed = setup.pushable.map((solid) => {
    const group = solidMesh(solid, setup.colours?.[solid.id] ?? 0x2563eb);
    // Where it stands until a frame moves it.
    group.position.set(
      solid.xMm,
      solid.shape === 'ball' ? solid.lengthMm / 2 : solid.heightMm / 2,
      -solid.yMm,
    );
    group.rotation.y = (solid.turnDeg * Math.PI) / 180;
    scene.add(group);
    return group;
  });

  // The robot: its LEGO model in its ROBOT frame, or its outline as a box with two wheels. A team's
  // other robots are made the same way.
  const makeRobot = async () => {
    const group = new THREE.Group();
    scene.add(group);
    let model: InstanceType<typeof THREE.Group> | null = null;
    let wheels: WheelGroup[] = [];
    const belts: BeltGroup[] = [];
    if (setup.robot.model) {
      try {
        const copy = (await readRunModel(THREE, setup)).clone(true);
        const holder = new THREE.Group();
        holder.matrixAutoUpdate = false;
        holder.matrix.set(
          ...(robotFrameMatrix(setup.robot.model.frame) as [
            number,
            number,
            number,
            number,
            number,
            number,
            number,
            number,
            number,
            number,
            number,
            number,
            number,
            number,
            number,
            number,
          ]),
        );
        holder.add(copy);
        group.add(holder);
        model = copy;
        wheels = wheelsIn(THREE, copy);
      } catch {
        // Drawn as a box below.
      }
    }
    if (!model) {
      const { mergeGeometries } = await import('three/addons/utils/BufferGeometryUtils.js');
      const boxes = bodyBoxes(setup.robot).map(({ min, max }) =>
        new THREE.BoxGeometry(max[0] - min[0], max[2] - min[2], max[1] - min[1]).translate(
          (min[0] + max[0]) / 2,
          (min[2] + max[2]) / 2,
          -(min[1] + max[1]) / 2,
        ),
      );
      if (boxes.length > 0) {
        const colour = new THREE.MeshStandardMaterial({ color: 0xb3c7ea, roughness: 0.7 });
        group.add(new THREE.Mesh(mergeGeometries(boxes), colour));
        boxes.forEach((box) => box.dispose());
      }
      const { diameterMm, widthMm, trackMm, onFloorMm = 0 } = setup.robot.wheels;
      // On tracks (ADR 0047): a belt with cleats round two wheels on each side.
      const onBelts = onFloorMm > 0;
      const r = Math.max(2, diameterMm / 2 - (onBelts ? BELT_THICK_MM : 0));
      if (onBelts) {
        const belt: Belt = { heightMm: diameterMm, onFloorMm };
        for (const side of [0, 1] as const) {
          const z = ((side === 0 ? -1 : 1) * trackMm) / 2;
          const band = new THREE.Mesh(
            beltBand(THREE, belt, r, widthMm),
            new THREE.MeshStandardMaterial({ color: 0x2b333b, roughness: 0.9 }),
          );
          band.position.z = z - widthMm / 2;
          group.add(band);
          const cleats = new THREE.InstancedMesh(
            // Its outer face a hair past the band's, so it is seen on the belt and not in the floor.
            new THREE.BoxGeometry(4, 2, widthMm + 1).translate(0, -0.6, 0),
            new THREE.MeshStandardMaterial({ roughness: 0.8 }),
            cleatCount(belt),
          );
          const dark = new THREE.Color(0x5b6773);
          const light = new THREE.Color(0xe8eef4);
          for (let i = 0; i < cleats.count; i += 1) {
            cleats.setColorAt(i, i % LIGHT_EVERY === 0 ? light : dark);
          }
          cleats.position.z = z;
          // Its cleats move and it does not: what is in view is worked out from where they were.
          cleats.frustumCulled = false;
          group.add(cleats);
          belts.push({
            cleats,
            side,
            belt,
            driveDiameterMm: setup.robot.wheels.driveDiameterMm ?? diameterMm,
          });
        }
        turnBelts(THREE, belts, null);
      }
      const wheelsAlong = onBelts ? [-onFloorMm / 2, onFloorMm / 2] : [0];
      for (const [side, x] of ([0, 1] as const).flatMap((each) =>
        wheelsAlong.map((along) => [each, along] as const),
      )) {
        const wheel = new THREE.Group();
        const tyre = new THREE.Mesh(
          new THREE.CylinderGeometry(r, r, widthMm, 32),
          new THREE.MeshStandardMaterial({ color: 0x2a6f97, roughness: 0.8 }),
        );
        tyre.rotation.x = Math.PI / 2;
        wheel.add(tyre);
        // Two light bars across it, a hair wider and longer than the tyre: four spokes on both its
        // faces, and four marks on its tread, so it can be seen turning from the side and above.
        const light = new THREE.MeshStandardMaterial({ color: 0xe8eef4, roughness: 0.7 });
        for (const turn of [0, Math.PI / 2]) {
          const bar = new THREE.Mesh(
            new THREE.BoxGeometry(2 * r + 0.6, r * 0.18, widthMm + 1),
            light,
          );
          bar.rotation.z = turn;
          wheel.add(bar);
        }
        // The robot's left is −z here.
        wheel.position.set(x, diameterMm / 2, ((side === 0 ? -1 : 1) * trackMm) / 2);
        group.add(wheel);
        wheels.push({ object: wheel, side, axis: new THREE.Vector3(0, 0, -1) });
      }
    }
    return { group, model, wheels, belts };
  };
  const main = await makeRobot();
  const robot = main.group;
  const modelGroup = main.model;
  const team = [main];
  for (let i = 0; i < (setup.partners ?? 0); i += 1) team.push(await makeRobot());
  const stand = (group: InstanceType<typeof THREE.Group>, pose: RobotPose) => {
    group.position.set(pose.xMm, 0, -pose.yMm);
    group.rotation.y = (pose.headingDeg * Math.PI) / 180;
  };
  team.forEach(({ group }, i) => {
    const pose = setup.start?.[i];
    if (pose) stand(group, pose);
  });
  if (team.length > 1) {
    // A ring on the floor round each robot's middle, in its team colour.
    const o = setup.robot.outline;
    const radius = Math.max(o.maxX - o.minX, o.maxY - o.minY) / 2 + 12;
    team.forEach(({ group }, i) => {
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(radius - 10, radius, 48),
        new THREE.MeshBasicMaterial({ color: TEAM_COLOURS[i % TEAM_COLOURS.length]! }),
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.set((o.minX + o.maxX) / 2, 1.5, -(o.minY + o.maxY) / 2);
      group.add(ring);
    });
  }

  // Where the robot thought it was (ADR 0027, D5): its outline, see-through, with an arrow on top
  // the way it thought it faced; and the marks where a line put it right.
  const ghost = setup.ghost
    ? (() => {
        const o = setup.robot.outline;
        const height = Math.max(setup.robot.heightMm, 20);
        const group = new THREE.Group();
        const box = new THREE.BoxGeometry(o.maxX - o.minX, height, o.maxY - o.minY);
        const body = new THREE.Mesh(
          box,
          new THREE.MeshBasicMaterial({
            color: GHOST_COLOUR,
            transparent: true,
            opacity: 0.25,
            depthWrite: false,
          }),
        );
        body.position.set((o.minX + o.maxX) / 2, height / 2, -(o.minY + o.maxY) / 2);
        group.add(body);
        const edges = new THREE.LineSegments(
          new THREE.EdgesGeometry(box),
          new THREE.LineBasicMaterial({ color: GHOST_COLOUR }),
        );
        edges.position.copy(body.position);
        group.add(edges);
        const half = Math.min(o.maxY - o.minY, o.maxX - o.minX) / 3;
        const shape = new THREE.Shape();
        shape.moveTo(-half, -half * 0.8);
        shape.lineTo(half, 0);
        shape.lineTo(-half, half * 0.8);
        shape.closePath();
        const arrow = new THREE.Mesh(
          new THREE.ShapeGeometry(shape),
          new THREE.MeshBasicMaterial({ color: GHOST_COLOUR, side: THREE.DoubleSide }),
        );
        arrow.rotation.x = -Math.PI / 2;
        arrow.position.set((o.minX + o.maxX) / 2, height + 1, -(o.minY + o.maxY) / 2);
        group.add(arrow);
        group.visible = false;
        scene.add(group);
        const marks = setup.ghost!.marks.map((mark) => {
          const disc = new THREE.Mesh(
            new THREE.CircleGeometry(14, 24),
            new THREE.MeshBasicMaterial({ color: GHOST_MARK_COLOUR }),
          );
          disc.rotation.x = -Math.PI / 2;
          disc.position.set(mark.xMm, 2, -mark.yMm);
          disc.visible = false;
          scene.add(disc);
          return disc;
        });
        return { group, marks };
      })()
    : null;

  const FOV = 40;
  const camera = new THREE.PerspectiveCamera(FOV, 1, 5, 40000);
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = false;
  // The limits (./run-camera.ts): the middle of the view stays on the mat, the camera above it,
  // neither too near nor too far (`maxDistance`, set by `resize` from the view's shape). A drag
  // with the right button, two fingers or Shift moves the view along the mat, not up into the sky.
  controls.screenSpacePanning = false;
  controls.minDistance = CLOSEST_MM;
  controls.maxPolarAngle = MAX_POLAR;
  const onMat = matBounds(W, H);
  /** Moves the view back over the mat when a drag took its middle off it. */
  const keepViewOnMat = () => {
    const t = controls.target;
    const [x, y, z] = keepOnMat([t.x, t.y, t.z], onMat);
    if (x === t.x && y === t.y && z === t.z) return;
    const shift = new THREE.Vector3(x - t.x, y - t.y, z - t.z);
    t.add(shift);
    camera.position.add(shift);
  };
  let view: CameraView = 'whole';
  let last = { xMm: setup.focus.xMm, yMm: setup.focus.yMm, headingDeg: 0 };
  /**
   * Whether the person has turned, zoomed or moved the view since `placeCamera` placed it: a
   * change the controls make between their `start` and `end`, which a drag, a pinch or the wheel
   * brings. Until then a new shape of the view places the camera again (`resize`); after, it
   * keeps their view, only within the new limits.
   */
  let moved = false;
  let handling = false;
  /** Places the camera of a whole-mat view for `view`, the robot at `last`, fitting the view. */
  const placeCamera = () => {
    const { target, position } = cameraPlace(view, W, H, last, camera.aspect, FOV);
    controls.target.set(...target);
    camera.position.set(...position);
    controls.update();
    moved = false;
  };
  if (setup.whole) {
    placeCamera();
    const size = Math.max(W, H);
    // Soft shadows under the robot and the parcels.
    renderer.shadowMap.enabled = true;
    // PCFSoftShadowMap is gone from three.js (0.187 falls back with a warning): PCF, softened.
    renderer.shadowMap.type = THREE.PCFShadowMap;
    // The shadows are drawn again only when something on the mat moves (`show`), not each time
    // the camera turns: that halves the work of dragging the view round.
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.needsUpdate = true;
    sun.castShadow = true;
    sun.shadow.radius = 3;
    sun.shadow.mapSize.set(setup.shadowMapPx ?? 2048, setup.shadowMapPx ?? 2048);
    sun.shadow.bias = -0.0005;
    sun.position.set(W * 0.25, size * 1.6, -H * 0.1);
    sun.target.position.set(W / 2, 0, -H / 2);
    scene.add(sun.target);
    const reach = size * 0.8;
    Object.assign(sun.shadow.camera, {
      left: -reach,
      right: reach,
      top: reach,
      bottom: -reach,
      near: 10,
      far: size * 4,
    });
    sun.shadow.camera.updateProjectionMatrix();
    for (const mesh of flat) (mesh as InstanceType<typeof THREE.Mesh>).receiveShadow = true;
    scene.traverse((object) => {
      if ((object as Partial<InstanceType<typeof THREE.Mesh>>).isMesh && !flat.has(object)) {
        object.castShadow = true;
      }
    });
  } else {
    // From in front of the robot's start, low over the mat's near edge; zoom out to see it all.
    const [x, , z] = keepOnMat([setup.focus.xMm, 0, -setup.focus.yMm], onMat);
    controls.target.set(x, 0, z);
    camera.position.set(x - 250, 650, z + 900);
  }
  controls.update();
  // The ruler's words, as a map's measuring tool writes them (./ruler-marks.ts): boxes over the
  // 3D view at their places on the mat, the same size however near the camera is. The page says
  // the measure in words too, so they are hidden from screen readers.
  const layer = document.createElement('div');
  layer.className = 'mat-3d-ruler';
  layer.setAttribute('aria-hidden', 'true');
  canvas.parentElement?.append(layer);
  let rulerLabels: {
    readonly element: HTMLElement;
    readonly at: InstanceType<typeof THREE.Vector3>;
  }[] = [];
  const placeLabels = () => {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    for (const { element, at } of rulerLabels) {
      const p = at.clone().project(camera);
      element.hidden = p.z > 1 || Math.abs(p.x) > 1.02 || Math.abs(p.y) > 1.02;
      element.style.left = `${((p.x + 1) / 2) * width}px`;
      element.style.top = `${((1 - p.y) / 2) * height}px`;
    }
  };
  const render = () => {
    renderer.render(scene, camera);
    placeLabels();
  };
  controls.addEventListener('start', () => {
    handling = true;
  });
  controls.addEventListener('end', () => {
    handling = false;
  });
  controls.addEventListener('change', () => {
    if (handling) moved = true;
    keepViewOnMat();
    render();
  });
  const resize = () => {
    const width = Math.max(1, canvas.clientWidth);
    const height = Math.max(1, canvas.clientHeight);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    controls.maxDistance = farthest(W, H, camera.aspect, FOV);
    if (setup.whole && !moved) {
      // The chosen view, fitted to the view's new shape: the person has not moved it.
      placeCamera();
    } else {
      // Brings the camera within the new farthest, if the view grew wider.
      controls.update();
    }
    render();
  };
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();

  // The ruler (a Learn level, ADR 0022): a tap on the mat places an end, a third tap starts again.
  // An end near the robot's middle, a zone's or a parcel's snaps to it; others to 5 mm.
  let measuring: ((measured: Measured | null) => void) | null = null;
  const ends: { xMm: number; yMm: number; label: string | null }[] = [];
  const rulerGroup = new THREE.Group();
  scene.add(rulerGroup);
  const rulerMaterial = new THREE.MeshBasicMaterial({ color: 0xe0245e });
  /** What the ruler measures now: its ends, and the line's way and the robot's turn to it. */
  const measure = (): Measured | null => {
    const [a, b] = ends;
    if (!a) return null;
    const angle = b ? (Math.atan2(b.yMm - a.yMm, b.xMm - a.xMm) * 180) / Math.PI : null;
    const fromRobot = a.xMm === last.xMm && a.yMm === last.yMm;
    return {
      from: a,
      to: b ?? null,
      mm: b ? Math.round(Math.hypot(b.xMm - a.xMm, b.yMm - a.yMm)) : null,
      angleDeg: angle === null ? null : Math.round(angle),
      turnDeg:
        angle === null || !fromRobot
          ? null
          : Math.round(((((angle - last.headingDeg) % 360) + 540) % 360) - 180),
    };
  };
  const drawRuler = () => {
    for (const child of [...rulerGroup.children]) {
      rulerGroup.remove(child);
      (child as Partial<InstanceType<typeof THREE.Mesh>>).geometry?.dispose();
    }
    layer.replaceChildren();
    rulerLabels = [];
    for (const end of ends) {
      const dot = new THREE.Mesh(new THREE.CylinderGeometry(9, 9, 4, 24), rulerMaterial);
      dot.position.set(end.xMm, 3, -end.yMm);
      rulerGroup.add(dot);
    }
    const measured = measure();
    if (ends.length === 2 && measured?.to && measured.angleDeg !== null) {
      const [a, b] = ends as [(typeof ends)[number], (typeof ends)[number]];
      const length = Math.hypot(b.xMm - a.xMm, b.yMm - a.yMm);
      const turn = Math.atan2(b.yMm - a.yMm, b.xMm - a.xMm);
      const bar = new THREE.Mesh(new THREE.BoxGeometry(length, 3, 5), rulerMaterial);
      bar.position.set((a.xMm + b.xMm) / 2, 3, -(a.yMm + b.yMm) / 2);
      bar.rotation.y = turn;
      rulerGroup.add(bar);
      const marks = rulerMarks(a, b, measured.angleDeg, measured.turnDeg);
      for (const tick of marks.ticks) {
        const across = new THREE.Mesh(
          new THREE.BoxGeometry(4, 3, tick.major ? 30 : 16),
          rulerMaterial,
        );
        across.position.set(tick.xMm, 3, -tick.yMm);
        across.rotation.y = turn;
        rulerGroup.add(across);
      }
      for (const label of marks.labels) {
        const element = document.createElement('span');
        element.className = `mat-3d-ruler-label mat-3d-ruler-${label.kind}`;
        element.textContent = label.text;
        layer.append(element);
        rulerLabels.push({ element, at: new THREE.Vector3(label.xMm, 3, -label.yMm) });
      }
    }
  };
  const snapped = (xMm: number, yMm: number) => {
    const places: RulerSnap[] = [
      { xMm: last.xMm, yMm: last.yMm, label: 'the robot’s middle' },
      ...(setup.snaps ?? []),
    ];
    const near = places
      .map((place) => ({ place, far: Math.hypot(place.xMm - xMm, place.yMm - yMm) }))
      .filter((each) => each.far <= 45)
      .sort((p, q) => p.far - q.far)[0];
    if (near) return { xMm: near.place.xMm, yMm: near.place.yMm, label: near.place.label };
    const five = (value: number) => Math.round(value / 5) * 5;
    return { xMm: five(xMm), yMm: five(yMm), label: null };
  };
  let pressed: { x: number; y: number } | null = null;
  /** The view as the first finger came down on it, for a touch the page takes to scroll. */
  let held: { position: Vec3; target: Vec3; moved: boolean } | null = null;
  const onDown = (event: PointerEvent) => {
    pressed = { x: event.clientX, y: event.clientY };
    if (!event.isPrimary) return;
    const { position } = camera;
    const { target } = controls;
    held = {
      position: [position.x, position.y, position.z],
      target: [target.x, target.y, target.z],
      moved,
    };
  };
  // On a phone a swipe up or down on a level's view scrolls the page (`touch-action: pan-y`,
  // globals.css). The browser tells that by a cancel, after the controls had the swipe's first
  // move, which tilted the view by up to 40 degrees: the view goes back to where it was.
  const onCancel = () => {
    pressed = null;
    if (!held) return;
    camera.position.set(...held.position);
    controls.target.set(...held.target);
    controls.update();
    moved = held.moved;
    held = null;
    render();
  };
  const onUp = (event: PointerEvent) => {
    const from = pressed;
    pressed = null;
    // A tap, not a drag that turns the view.
    if (!measuring || !from || Math.hypot(event.clientX - from.x, event.clientY - from.y) > 6) {
      return;
    }
    const box = canvas.getBoundingClientRect();
    const ndc = new THREE.Vector2(
      ((event.clientX - box.left) / box.width) * 2 - 1,
      -((event.clientY - box.top) / box.height) * 2 + 1,
    );
    const ray = new THREE.Raycaster();
    ray.setFromCamera(ndc, camera);
    const hit = new THREE.Vector3();
    if (!ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit)) return;
    const xMm = hit.x;
    const yMm = -hit.z;
    if (xMm < 0 || xMm > W || yMm < 0 || yMm > H) return;
    if (ends.length === 2) ends.length = 0;
    ends.push(snapped(xMm, yMm));
    drawRuler();
    render();
    measuring(measure());
  };
  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointerup', onUp);
  canvas.addEventListener('pointercancel', onCancel);

  /** Each robot's hub, given its lights the first time a program lights them. */
  const faces = new Map<(typeof team)[number], HubFace | null>();
  const lightHub = (member: (typeof team)[number], at: HubMoment | null | undefined) => {
    if (!at || !member.model) return;
    if (!faces.has(member)) faces.set(member, hubFace(THREE, member.model));
    faces.get(member)?.show(at);
  };

  return {
    show: (pose, objects, parts, partners, ghostPose, shown, wheels, hub) => {
      overlays.forEach((mesh, i) => {
        const share = Math.max(0, Math.min(1, shown?.[i] ?? 0));
        mesh.visible = share > 0;
        mesh.material.opacity = share;
        const map = mesh.material.map;
        if (map && share > 0 && setup.overlays?.[i]?.repaint?.()) map.needsUpdate = true;
      });
      if (ghost) {
        const at = ghostPose?.pose ?? null;
        ghost.group.visible = at !== null;
        if (at) {
          ghost.group.position.set(at.xMm, 0, -at.yMm);
          ghost.group.rotation.y = (at.headingDeg * Math.PI) / 180;
        }
        ghost.marks.forEach((mark, i) => {
          mark.visible = i < (ghostPose?.marks ?? 0);
        });
      }
      const moving = setup.robot.model?.moving ?? [];
      if (modelGroup && parts && moving.length > 0) {
        turnSubmodels(
          THREE,
          modelGroup,
          moving.map((part, i) => ({ ...part, angle: parts[i] ?? 0 })),
        );
      }
      turnWheels(main.wheels, wheels ?? null);
      turnBelts(THREE, main.belts, wheels ?? null);
      lightHub(main, hub);
      partners?.forEach((partner, i) => {
        const other = team[i + 1];
        if (!other) return;
        turnWheels(other.wheels, partner.wheels ?? null);
        turnBelts(THREE, other.belts, partner.wheels ?? null);
        lightHub(other, partner.hub);
        if (other.model && partner.parts && moving.length > 0) {
          turnSubmodels(
            THREE,
            other.model,
            moving.map((part, k) => ({ ...part, angle: partner.parts?.[k] ?? 0 })),
          );
        }
        stand(other.group, partner.pose);
      });
      last = pose;
      if (!setup.whole) {
        // The camera follows the robot, keeping the turn and zoom the viewer chose.
        const shift = new THREE.Vector3(pose.xMm, 0, -pose.yMm).sub(controls.target);
        controls.target.add(shift);
        camera.position.add(shift);
        controls.update();
      } else if (view === 'follow') {
        placeCamera();
      }
      stand(robot, pose);
      renderer.shadowMap.needsUpdate = true;
      objects?.forEach((at, i) => {
        const group = pushed[i];
        if (!group) return;
        group.position.set(at.xMm, at.zMm, -at.yMm);
        // MAT (x, y, z) → three.js (x, z, −y): the same turn about the mapped axis.
        group.quaternion.set(at.q[0], at.q[2], -at.q[1], at.q[3]);
      });
      render();
    },
    ruler: (onMeasure) => {
      measuring = onMeasure;
      ends.length = 0;
      drawRuler();
      render();
    },
    look: (next) => {
      if (!setup.whole) return;
      view = next;
      placeCamera();
      render();
    },
    robotBox: (pose) => {
      const o = setup.robot.outline;
      const turn = (pose.headingDeg * Math.PI) / 180;
      const points = [o.minX, o.maxX].flatMap((x) =>
        [o.minY, o.maxY].flatMap((y) =>
          [0, setup.robot.heightMm].map((z) =>
            new THREE.Vector3(
              pose.xMm + x * Math.cos(turn) - y * Math.sin(turn),
              z,
              -(pose.yMm + x * Math.sin(turn) + y * Math.cos(turn)),
            ).project(camera),
          ),
        ),
      );
      const xs = points.map((p) => ((p.x + 1) / 2) * canvas.clientWidth);
      const ys = points.map((p) => ((1 - p.y) / 2) * canvas.clientHeight);
      return {
        left: Math.min(...xs),
        right: Math.max(...xs),
        top: Math.min(...ys),
        bottom: Math.max(...ys),
      };
    },
    dispose: () => {
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointerup', onUp);
      canvas.removeEventListener('pointercancel', onCancel);
      layer.remove();
      observer.disconnect();
      controls.dispose();
      scene.traverse((object) => {
        const mesh = object as Partial<InstanceType<typeof THREE.Mesh>>;
        mesh.geometry?.dispose();
      });
      floorMaterial.map?.dispose();
      for (const mesh of overlays) {
        mesh.material.map?.dispose();
        mesh.material.dispose();
      }
      renderer.dispose();
    },
  };
}
