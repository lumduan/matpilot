/**
 * A Learn level's run, as the simulation takes it (ADR 0022): the course robot at the level's
 * start, on the level's mat, with physics always on (parcels are pushed, blocks stop the robot,
 * the claw grips). The page runs it in the simulation's worker; the tests run the same input with
 * MicroPython in Node.
 */
import type { ControllerTape } from '../controller/tape';
import type { MovingGeometry, RobotBox } from '../ldraw/moving';
import { solidsOfMat, type Mat } from '../mats/mat';
import { MOTOR_TOP_SPEED_DEG_S } from '../robots/motion';
import type { RobotProfile } from '../robots/profile';
import { footprint } from '../robots/shape';
import type { SimFile, SimInput } from '../sim/runner';
import type { MatPixels } from '../sim/sensors';
import type { TeamMember } from '../sim/team';
import { DEFAULT_LEVEL_SECONDS, levelTrials, type Level, type Trial } from './level';
import { sceneMat } from './scene';

/**
 * What `random` starts from in every level's run: the same program does the same each time, so a
 * level is passed by changing the program, not by trying again (ADR 0033, project 6).
 */
export const LEVEL_SEED = 6;

/** The level's mat, with the course robot standing at its start. */
export const levelMat = (
  level: Level,
  robotId: string | null,
  trial: Trial = levelTrials(level)[0]!,
): Mat =>
  sceneMat(`learn-${level.id}`, level.title, trial.scene, {
    robotId,
    ...(trial.start ?? level.start),
  });

export function levelSimInput(
  level: Level,
  robot: RobotProfile,
  files: readonly SimFile[],
  pixels: MatPixels | null,
  parts: { readonly moving: readonly MovingGeometry[]; readonly body: readonly RobotBox[] } | null,
  trial: Trial = levelTrials(level)[0]!,
  /** A recording of the child's own drive, in place of the level's (unit 8). */
  controller: ControllerTape | null = null,
): SimInput {
  const mat = levelMat(level, robot.id, trial);
  return {
    files,
    robot: {
      wheelDiameterMm: robot.wheels.diameterMm,
      trackMm: robot.wheels.trackMm,
      left: robot.drive.left,
      right: robot.drive.right,
      mirrored: robot.drive.mirrored,
      motorTopSpeedDegS: MOTOR_TOP_SPEED_DEG_S[robot.drive.motor],
      outline: footprint(robot),
      heightMm: robot.body.heightMm,
    },
    start: trial.start ?? level.start,
    timeLimitMs: (level.seconds ?? DEFAULT_LEVEL_SECONDS) * 1000,
    driveSpeed: null,
    sensors: robot.sensors.map((sensor) => ({
      type: sensor.type,
      port: sensor.port,
      xMm: sensor.xMm,
      yMm: sensor.yMm,
      facing: sensor.facing,
    })),
    mat: {
      widthMm: mat.widthMm,
      heightMm: mat.heightMm,
      pixels,
      walls: mat.walls,
      objects: mat.areas
        .filter((area) => area.kind === 'object')
        .map(({ xMm, yMm, widthMm, heightMm }) => ({ xMm, yMm, widthMm, heightMm })),
    },
    physics: {
      solids: solidsOfMat(mat),
      ...(parts ? { moving: parts.moving, body: parts.body } : {}),
    },
    controller: controller ?? level.controller ?? null,
    randomSeed: LEVEL_SEED,
    // A slightly different robot, as real robots are (ADR 0027, D6), from the course robot's drift.
    ...(trial.drift !== undefined
      ? {
          drift: {
            seed: trial.drift,
            perMetreMm: robot.drift.perMetreMm,
            per90Deg: robot.drift.per90Deg,
          },
        }
      : {}),
  };
}

/**
 * A level with two robots (ADR 0026): robot A at the level's start with its program, robot B at
 * its own with its own, on the same version of the mat. They run together (../sim/team.ts).
 */
export function teamSimInputs(
  level: Level,
  robot: RobotProfile,
  files: { readonly a: readonly SimFile[]; readonly b: readonly SimFile[] },
  pixels: MatPixels | null,
  parts: { readonly moving: readonly MovingGeometry[]; readonly body: readonly RobotBox[] } | null,
  trial: Trial = levelTrials(level)[0]!,
): TeamMember[] {
  if (!level.partner) throw new Error(`${level.id} has one robot.`);
  return [
    { name: 'A', input: levelSimInput(level, robot, files.a, pixels, parts, trial) },
    {
      name: 'B',
      input: {
        ...levelSimInput(level, robot, files.b, pixels, parts, trial),
        start: level.partner.start,
      },
    },
  ];
}
