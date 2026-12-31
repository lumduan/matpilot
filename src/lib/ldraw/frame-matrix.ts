import type { Vec3 } from './model';
import type { ModelRobot } from './robot-from-model';

/**
 * The 16 numbers of the matrix that stands a model in its ROBOT frame, in three.js's axes, mm:
 * LDraw (LDU) → ROBOT frame → three.js, rows forward, up, −left, scaled. The 3D views and the pictures of the course's robots (scripts/part-pictures/) use it.
 */
export function robotFrameMatrix(frame: ModelRobot['frame']): number[] {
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
