/**
 * Where the SPIKE Prime hub's 5 × 5 lights and its round button's light are on its LDraw part, for
 * drawing them lit in the 3D view of a run (./view3d.ts).
 *
 * Read from the library's own drawings (third_party/ldraw/library/parts/), in the frame of the
 * whole hub, 45601.dat (LDU, 0.4 mm; −Y is up, the hub's bottom is at Y 0):
 * - The lights: u9393p01.dat is the hub's top with a smiling face on its lights ("Dot Matrix
 *   Display"), each of the 25 lights a quad of its own, row 1 to row 5. 45601.dat places its top
 *   (u9393.dat, the same shape without the face) 70 up, so a light at Y −9 there is at Y −79 here.
 *   Row 1 is farthest from the round button (Z 40), and the first light of a row is at X −42.
 * - The button's light: u9395.dat ("On Button Lighting Ring"), a ring of radius 17.25 to 19.17 that
 *   45601.dat places round the button, at (0, −78, −80).
 * The printed variants of the hub (45601p01, 45601p02) and its older names place them the same way
 * (./hub-face.test.ts reads them all).
 */
import { LIGHTS_SIDE } from '../hub/lights';
import { partKey, type Vec3 } from './model';
import { KNOWN_PARTS } from './parts';
import { libraryName } from './studio';

/** The hub's lights, in the hub part's frame, LDU. */
export const HUB_LIGHTS = {
  /** The plane they lie in. */
  y: -79,
  /** The middle of the first light of the first row, and the step to the next. */
  firstX: -42,
  stepX: 21,
  firstZ: 40,
  stepZ: -20,
  /** One light's size. */
  width: 16,
  depth: 15,
} as const;

/** The ring of light round the hub's button, in the hub part's frame, LDU. */
export const HUB_BUTTON = { centre: [0, -78, -80], inner: 17.25, outer: 19.16667 } as const;

/** Whether a part of a model is a SPIKE Prime hub, by its name in the model's file. */
export function isPrimeHub(name: string, fromStudio: boolean): boolean {
  const part = KNOWN_PARTS.get(libraryName(partKey(name), fromStudio));
  return part?.kind === 'hub' && part.label === 'SPIKE Prime hub';
}

/** The middle of a light (0 to 24, row by row from the top left), LDU. */
export const lightCentre = (index: number): Vec3 => [
  HUB_LIGHTS.firstX + (index % LIGHTS_SIDE) * HUB_LIGHTS.stepX,
  HUB_LIGHTS.y,
  HUB_LIGHTS.firstZ + Math.floor(index / LIGHTS_SIDE) * HUB_LIGHTS.stepZ,
];

/** Triangles for a mesh: corners (x, y, z in turn), and three corners' numbers for each triangle. */
export interface FaceShape {
  readonly positions: readonly number[];
  readonly triangles: readonly number[];
}

/** How far above the hub's plastic they are drawn, LDU (0.12 mm), so the two never flicker. */
const LIFT = 0.3;

/** The 25 lights, 4 corners each in the lights' order, facing up out of the hub. */
export function lightsShape(): FaceShape {
  const positions: number[] = [];
  const triangles: number[] = [];
  for (let index = 0; index < LIGHTS_SIDE * LIGHTS_SIDE; index += 1) {
    const [x, y, z] = lightCentre(index);
    const [w, d] = [HUB_LIGHTS.width / 2, HUB_LIGHTS.depth / 2];
    const up = y - LIFT;
    positions.push(x - w, up, z - d, x + w, up, z - d, x + w, up, z + d, x - w, up, z + d);
    const at = index * 4;
    triangles.push(at, at + 1, at + 2, at, at + 2, at + 3);
  }
  return { positions, triangles };
}

/** A flat ring round the button, facing up out of the hub. */
export function buttonRing(inner: number, outer: number, sides = 48): FaceShape {
  const [cx, cy, cz] = HUB_BUTTON.centre;
  const positions: number[] = [];
  const triangles: number[] = [];
  for (let side = 0; side < sides; side += 1) {
    const angle = (side / sides) * 2 * Math.PI;
    for (const radius of [inner, outer]) {
      positions.push(cx + radius * Math.cos(angle), cy - LIFT, cz + radius * Math.sin(angle));
    }
    const [a, b] = [side * 2, ((side + 1) % sides) * 2];
    triangles.push(a, a + 1, b + 1, a, b + 1, b);
  }
  return { positions, triangles };
}
