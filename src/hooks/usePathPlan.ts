'use client';

import { useDeferredValue, useMemo } from 'react';
import { chosenLine, type Mat, type MatPlacement } from '@/lib/mats/mat';
import { colorNameOf, lineSetting, reflectionOfColor } from '@/lib/mats/lines';
import {
  downSensors,
  planPath,
  type PathPlan,
  type PathRoom,
  type PathSensing,
} from '@/lib/mats/path';
import type { ListedItem } from '@/lib/mats/path-edit';
import { pathSpread, type PathSpread } from '@/lib/mats/path-spread';
import { MOTOR_TOP_SPEED_DEG_S } from '@/lib/robots/motion';
import type { RobotProfile } from '@/lib/robots/profile';
import { footprint } from '@/lib/robots/shape';
import { WALL_PUSH_DEFAULT } from '@/lib/robots/wall-program';
import { spotColor, type MatPixels } from '@/lib/sim/sensors';

/**
 * The Path tab's plan (ADR 0021): what the colour sensor would see on the mat's picture and the
 * walls round it, the moves planned from where the robot stands, and how sure each move is
 * (pretend runs, worked out after the plan is drawn, so dragging a handle stays smooth).
 */
export function usePathPlan({
  robot,
  mat,
  placement,
  items,
  pixels,
  showSpread,
}: {
  robot: RobotProfile | null;
  mat: Mat | null;
  placement: MatPlacement | null;
  items: readonly ListedItem[];
  pixels: MatPixels | null;
  showSpread: boolean;
}): { plan: PathPlan | null; spread: PathSpread | null; spreadFresh: boolean } {
  const sensing = useMemo<PathSensing | null>(() => {
    if (!pixels || !robot || !mat) return null;
    const line = chosenLine(mat);
    return {
      widthMm: mat.widthMm,
      heightMm: mat.heightMm,
      reflectionAt: (x, y) => reflectionOfColor(spotColor(pixels, { x, y })),
      colorAt: (x, y) => colorNameOf(spotColor(pixels, { x, y })),
      line: {
        ...lineSetting(line, robot.id),
        color: line
          ? colorNameOf({ r: line.lineRgb[0], g: line.lineRgb[1], b: line.lineRgb[2] })
          : null,
        widthMm: line?.widthMm ?? null,
      },
      sensors: downSensors(robot),
      wheels: { diameterMm: robot.wheels.diameterMm, trackMm: robot.wheels.trackMm },
    };
  }, [pixels, robot, mat]);
  // The walls (ADR 0021, 14a): the push goes at WALL_PUSH % of the drive motors' top speed.
  const room = useMemo<PathRoom | null>(
    () =>
      robot && mat
        ? {
            widthMm: mat.widthMm,
            heightMm: mat.heightMm,
            walls: mat.walls,
            outline: footprint(robot),
            pushMmS:
              ((WALL_PUSH_DEFAULT / 100) *
                MOTOR_TOP_SPEED_DEG_S[robot.drive.motor] *
                Math.PI *
                robot.wheels.diameterMm) /
              360,
          }
        : null,
    [robot, mat],
  );
  const plan = useMemo(
    () =>
      robot && placement
        ? planPath(
            placement,
            items.map((each) => each.item),
            sensing,
            room,
          )
        : null,
    [robot, placement, items, sensing, room],
  );
  const settledPlan = useDeferredValue(plan);
  const settledStart = useDeferredValue(placement);
  const spread = useMemo(
    () =>
      showSpread && settledPlan && settledStart && robot
        ? pathSpread(settledStart, settledPlan, robot, sensing, room)
        : null,
    [showSpread, settledPlan, settledStart, robot, sensing, room],
  );
  return { plan, spread, spreadFresh: spread !== null && settledPlan === plan };
}
