/**
 * What a run on the mat shows (ADR 0016, step 7c): when the robot first left the mat or touched a
 * keep-out area, which targets it ended inside, and where the program and the robot disagree (the
 * program's wheel sizes or drive ports are not the robot's), which explains a run that goes too
 * far, not far enough, or nowhere.
 */
import { overlaps } from '../geometry/rect';
import type { Mat, MatPlacement } from '../mats/mat';
import { areaPolygon, matPolygon, normalHeading, robotInside, robotOnMat } from '../mats/pose';
import type { RobotProfile } from '../robots/profile';
import { insideFootprint } from '../physics/footprint';
import { solidFootprint } from '../physics/world';
import type { Pose, SimContact } from './engine';
import type { SimResult } from './runner';

export interface RunReview {
  /** When the robot first went (partly) off the mat, ms; `null` if it never did. */
  readonly leftMatAt: number | null;
  /** When it first pushed against each of the mat's walls (ADR 0021), ms. */
  readonly walls: readonly { readonly wall: string; readonly at: number }[];
  /** Keep-out areas touched and solid objects run into, with when it first happened. */
  readonly touched: readonly {
    readonly name: string;
    readonly at: number;
    readonly kind: 'avoid' | 'object';
  }[];
  /** Targets the robot ended wholly inside. */
  readonly endedIn: readonly string[];
  readonly targets: number;
  readonly final: Pose;
  /** Differences between the program's drive base and the robot. */
  readonly differences: readonly string[];
  /** With physics (ADR 0020, step 13a): what happened to the robot and the objects, in order. */
  readonly happened: readonly {
    readonly at: number;
    readonly kind: SimContact['kind'];
    readonly text: string;
  }[];
  /** Objects the robot pushed that ended wholly inside a target. */
  readonly objectsIn: readonly { readonly object: string; readonly target: string }[];
  /** The time ran out while the robot was held: its move was still waiting (as on the hub). */
  readonly heldAtEnd: boolean;
}

/** At most this many lines of what happened: a robot that rubs along an object touches it often. */
const HAPPENED_MAX = 20;
/** The same thing again this soon is not news, ms. */
const AGAIN_MS = 1000;

const contactText = (contact: SimContact): string => {
  switch (contact.kind) {
    case 'touch':
      return `Touched “${contact.what}”`;
    case 'push':
      return `Pushed “${contact.what}”`;
    case 'stuck':
      return `“${contact.what}” would not move further: something holds it`;
    case 'grip':
      return `Gripped “${contact.what}”`;
    case 'release':
      return `Let go of “${contact.what}”`;
    case 'stall':
      return contact.what === 'drive base'
        ? 'The drive base stalled: something stopped the robot'
        : `Motor ${contact.what} stalled`;
  }
};

const asPlacement = (pose: Pose): MatPlacement => ({ robotId: null, ...pose });
const round = (value: number) => Math.round(value * 10) / 10;

export function reviewRun(result: SimResult, robot: RobotProfile, mat: Mat): RunReview {
  const matShape = matPolygon(mat);
  // With physics the robot does not drive through objects: what it did to them is in `happened`.
  const avoid = mat.areas.filter(
    (area) => area.kind === 'avoid' || (area.kind === 'object' && !result.physics),
  );
  const targets = mat.areas.filter((area) => area.kind === 'target');
  let leftMatAt: number | null = null;
  const touched = new Map<string, { at: number; kind: 'avoid' | 'object' }>();
  for (const frame of result.frames) {
    const placement = asPlacement(frame.pose);
    if (leftMatAt === null && !robotInside(robot, placement, matShape)) leftMatAt = frame.t;
    const outline = robotOnMat(robot, placement).outline;
    for (const area of avoid) {
      const name = area.name || (area.kind === 'object' ? 'Object' : 'Keep out');
      if (!touched.has(name) && overlaps(areaPolygon(area), outline)) {
        touched.set(name, { at: frame.t, kind: area.kind === 'object' ? 'object' : 'avoid' });
      }
    }
  }
  const last = result.frames.at(-1)?.pose ?? { xMm: 0, yMm: 0, headingDeg: 0 };
  // The heading as a person reads it: a full turn round is facing the same way again.
  const final = { ...last, headingDeg: normalHeading(last.headingDeg) };
  const endedIn = targets
    .filter((area) => robotInside(robot, asPlacement(final), areaPolygon(area)))
    .map((area) => area.name || 'Target');

  const differences: string[] = [];
  const drive = result.programDrive;
  if (drive) {
    if (drive.left !== robot.drive.left || drive.right !== robot.drive.right) {
      differences.push(
        `The program drives ports ${drive.left} and ${drive.right}, but the robot’s wheels are on ${robot.drive.left} and ${robot.drive.right}.`,
      );
    }
    if (Math.abs(drive.wheelDiameterMm - robot.wheels.diameterMm) > 0.05) {
      differences.push(
        `The program counts ${round(drive.wheelDiameterMm)} mm wheels; the robot’s are ${round(robot.wheels.diameterMm)} mm, so it goes ${drive.wheelDiameterMm < robot.wheels.diameterMm ? 'further' : 'less far'} than the program asks.`,
      );
    }
    if (Math.abs(drive.trackMm - robot.wheels.trackMm) > 0.05) {
      differences.push(
        `The program counts ${round(drive.trackMm)} mm between the wheels; the robot has ${round(robot.wheels.trackMm)} mm, so it turns ${drive.trackMm > robot.wheels.trackMm ? 'more' : 'less'} than the program asks.`,
      );
    }
  }
  const happened: RunReview['happened'][number][] = [];
  const lastSaid = new Map<string, number>();
  for (const contact of result.physics?.contacts ?? []) {
    const key = `${contact.kind} ${contact.what}`;
    const before = lastSaid.get(key);
    lastSaid.set(key, contact.t);
    if (before !== undefined && contact.t - before < AGAIN_MS) continue;
    if (happened.length < HAPPENED_MAX) {
      happened.push({ at: contact.t, kind: contact.kind, text: contactText(contact) });
    }
  }
  const endObjects = result.frames.at(-1)?.objects ?? [];
  const objectsIn = (result.physics?.pushable ?? []).flatMap((solid, i) => {
    const pose = endObjects[i];
    if (!pose) return [];
    const footprint = solidFootprint({
      ...solid,
      xMm: pose.xMm,
      yMm: pose.yMm,
      turnDeg: pose.turnDeg,
    });
    const corners = footprint.round
      ? [0, 90, 180, 270].map((a) => ({
          x: footprint.cx + footprint.halfL * Math.cos((a * Math.PI) / 180),
          y: footprint.cy + footprint.halfL * Math.sin((a * Math.PI) / 180),
        }))
      : [-1, 1].flatMap((sx) =>
          [-1, 1].map((sy) => {
            const a = (footprint.turnDeg * Math.PI) / 180;
            const x = sx * footprint.halfL;
            const y = sy * footprint.halfW;
            return {
              x: footprint.cx + x * Math.cos(a) - y * Math.sin(a),
              y: footprint.cy + x * Math.sin(a) + y * Math.cos(a),
            };
          }),
        );
    return targets
      .filter((area) =>
        corners.every((p) =>
          insideFootprint(
            {
              cx: area.xMm + area.widthMm / 2,
              cy: area.yMm + area.heightMm / 2,
              halfL: area.widthMm / 2,
              halfW: area.heightMm / 2,
              turnDeg: 0,
              round: false,
            },
            p,
          ),
        ),
      )
      .map((area) => ({ object: solid.name, target: area.name || 'Target' }));
  });
  // Held at the end: the time ran out, a motor had stalled, and the robot had not moved since.
  const frames = result.frames;
  const end = frames.at(-1);
  const earlier = end ? [...frames].reverse().find((frame) => frame.t <= end.t - 300) : undefined;
  const heldAtEnd =
    result.end.reason === 'time' &&
    (result.physics?.contacts.some((contact) => contact.kind === 'stall') ?? false) &&
    end !== undefined &&
    earlier !== undefined &&
    Math.hypot(end.pose.xMm - earlier.pose.xMm, end.pose.yMm - earlier.pose.yMm) < 0.5;
  return {
    leftMatAt,
    walls: result.wallContacts.map(({ wall, at }) => ({ wall, at })),
    happened,
    objectsIn,
    heldAtEnd,
    touched: [...touched].map(([name, { at, kind }]) => ({ name, at, kind })),
    endedIn,
    targets: targets.length,
    final,
    differences,
  };
}
