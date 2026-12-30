/**
 * The lengths the Robots page asks for, as arrows on a drawing of the robot itself: from above and
 * from the side, on one scale. The arrow of the box that is open is lit up beside it, so a child
 * sees what to measure without knowing the word for it (found while writing the how-to clip for
 * the page, 2026-12-28: "wheel axle from the back" and "axle track" were nowhere to be seen).
 *
 * Pure geometry, in the drawing's own units with y down; the component only draws it
 * (src/components/robots/RobotDrawing.tsx). A number that is out of range while it is typed is
 * drawn at its limit, so the drawing never breaks.
 */
import type { Point } from '../geometry/rect';
import { LIMITS, type RobotProfile } from './profile';
import { bodyBox, footprint, turningRadius, wheelBoxes, type Box } from './shape';

/** The lengths, by the page's tab that asks for them, in the order it asks. */
export const MEASURES = {
  body: ['width', 'length', 'height', 'axle'],
  wheels: ['diameter', 'wheelWidth', 'track'],
  sensors: ['ahead', 'left'],
} as const;

export type MeasureSection = keyof typeof MEASURES;
export type Measure = (typeof MEASURES)[MeasureSection][number];

/** The lengths of the robot itself: every robot has them (a sensor's place is asked with it). */
export const ROBOT_MEASURES = [...MEASURES.body, ...MEASURES.wheels] as const;
export type RobotMeasure = (typeof ROBOT_MEASURES)[number];

export interface Rectangle {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export interface Dimension {
  readonly id: Measure;
  /** The length itself, as it was typed. */
  readonly mm: number;
  readonly from: Point;
  readonly to: Point;
  /** Where its number sits: the middle of it. */
  readonly label: Point;
  /** Thin lines from the robot's edges to the ends of the arrow. */
  readonly guides: readonly (readonly [Point, Point])[];
}

/** From above: the front is up, and the point the robot turns around is in the middle. */
export interface AboveView {
  readonly body: Rectangle;
  readonly wheels: { readonly left: Rectangle; readonly right: Rectangle };
  readonly pivot: Point;
  /** The front's edge, in its middle: a small triangle points there. */
  readonly front: Point;
  /** The circle the robot sweeps turning on the spot. */
  readonly turnRadius: number;
  readonly sensors: readonly (Point & { readonly letter: string })[];
  readonly dimensions: readonly Dimension[];
}

/** From the side: the front is on the right, and the robot stands on the ground. */
export interface SideView {
  readonly height: number;
  readonly body: Rectangle;
  readonly wheel: Point & { readonly r: number };
  readonly ground: number;
  readonly dimensions: readonly Dimension[];
}

/** Each view is as wide as this; from above it is as high too. */
export const VIEW = 300;
/** The room for an arrow and its number, outside the robot. */
const MARGIN = 46;
const GAP = 22;
/** An arrow shorter than this has its number beside it, not on it. */
const SHORT = 38;

const within = (value: number, limits: { readonly min: number; readonly max: number }) =>
  Number.isFinite(value) ? Math.min(limits.max, Math.max(limits.min, value)) : limits.min;

/** The robot with every length inside its limits. */
function drawable(robot: RobotProfile): RobotProfile {
  const lengthMm = within(robot.body.lengthMm, LIMITS.bodyMm);
  return {
    ...robot,
    body: {
      widthMm: within(robot.body.widthMm, LIMITS.bodyMm),
      lengthMm,
      heightMm: within(robot.body.heightMm, LIMITS.bodyMm),
      axleFromBackMm: within(robot.body.axleFromBackMm, { min: 0, max: lengthMm }),
    },
    wheels: {
      diameterMm: within(robot.wheels.diameterMm, LIMITS.wheelDiameterMm),
      widthMm: within(robot.wheels.widthMm, LIMITS.wheelWidthMm),
      trackMm: within(robot.wheels.trackMm, LIMITS.trackMm),
    },
    sensors: robot.sensors.map((sensor) => ({
      ...sensor,
      xMm: within(sensor.xMm, LIMITS.sensorMm),
      yMm: within(sensor.yMm, LIMITS.sensorMm),
    })),
  };
}

/** One arrow; its number on it, or beside it (towards `aside`) when it is short. */
function dimension(
  id: Measure,
  mm: number,
  from: Point,
  to: Point,
  guides: Dimension['guides'],
  aside: Point,
): Dimension {
  const short = Math.hypot(to.x - from.x, to.y - from.y) < SHORT;
  const away = short ? 22 : 0;
  return {
    id,
    mm,
    from,
    to,
    guides,
    label: {
      x: (from.x + to.x) / 2 + aside.x * away,
      y: (from.y + to.y) / 2 + aside.y * away,
    },
  };
}

/** The robot from above and from the side, with the arrows of the tab that is open. */
export function robotViews(
  profile: RobotProfile,
  section: MeasureSection | null = null,
  /** Which sensor's place is shown. */
  sensorIndex = 0,
): { readonly above: AboveView; readonly side: SideView } {
  const robot = drawable(profile);
  const seenFrom = footprint(robot);
  // A sensor may stand out in front of the body: the drawing takes it in.
  const outline: Box = {
    minX: Math.min(seenFrom.minX, ...robot.sensors.map((sensor) => sensor.xMm)),
    maxX: Math.max(seenFrom.maxX, ...robot.sensors.map((sensor) => sensor.xMm)),
    minY: Math.min(seenFrom.minY, ...robot.sensors.map((sensor) => sensor.yMm)),
    maxY: Math.max(seenFrom.maxY, ...robot.sensors.map((sensor) => sensor.yMm)),
  };
  const radius = turningRadius(robot);
  const reach = Math.max(-outline.minX, outline.maxX, -outline.minY, outline.maxY);
  const tall = Math.max(robot.body.heightMm, robot.wheels.diameterMm);
  // The turning circle inside the edge, and round the robot room for the arrows; from the side, a
  // tall robot is no higher than half of the view from above.
  const scale = Math.min(
    (VIEW / 2 - 6) / radius,
    (VIEW / 2 - MARGIN) / reach,
    VIEW / 2 / tall,
    (VIEW - 2 * MARGIN) / robot.body.lengthMm,
  );

  // From above: the robot's front up, its left on the left.
  const at = (x: number, y: number): Point => ({
    x: VIEW / 2 - y * scale,
    y: VIEW / 2 - x * scale,
  });
  const seen = (box: Box): Rectangle => ({
    ...at(box.maxX, box.maxY),
    width: (box.maxY - box.minY) * scale,
    height: (box.maxX - box.minX) * scale,
  });
  const body = seen(bodyBox(robot));
  const edge = seen(outline);
  const pivot = at(0, 0);
  const boxes = wheelBoxes(robot);
  const wheels = { left: seen(boxes.left), right: seen(boxes.right) };
  const spots = robot.sensors.map((sensor) => ({
    ...at(sensor.xMm, sensor.yMm),
    letter: sensor.port,
  }));
  const above: Omit<AboveView, 'dimensions'> = {
    body,
    wheels,
    pivot,
    front: { x: body.x + body.width / 2, y: body.y },
    turnRadius: radius * scale,
    sensors: spots,
  };

  // From the side: the front to the right, standing on the ground.
  const ground = 14 + tall * scale;
  const back = (VIEW - robot.body.lengthMm * scale) / 2;
  const r = (robot.wheels.diameterMm * scale) / 2;
  // How low the body comes is not measured. A LEGO robot's hangs well under its axle: the example
  // robot's motors, claw and sensors are 8 mm over the floor, on wheels of 56 mm.
  const bottom = Math.min(robot.wheels.diameterMm * 0.15, robot.body.heightMm / 2) * scale;
  const top = ground - robot.body.heightMm * scale;
  const wheel = { x: back + robot.body.axleFromBackMm * scale, y: ground - r, r };
  const side: Omit<SideView, 'dimensions'> = {
    height: ground + 12,
    body: { x: back, y: top, width: robot.body.lengthMm * scale, height: ground - bottom - top },
    wheel,
    ground,
  };

  const below = edge.y + edge.height + GAP;
  const beside = edge.x + edge.width + GAP;
  const before = edge.x - GAP;
  const over = edge.y - GAP;

  if (section === 'body') {
    const end = { x: body.x + body.width, y: body.y + body.height };
    const front = back + robot.body.lengthMm * scale;
    return {
      above: {
        ...above,
        dimensions: [
          dimension(
            'width',
            profile.body.widthMm,
            { x: body.x, y: below },
            { x: end.x, y: below },
            [
              [
                { x: body.x, y: end.y },
                { x: body.x, y: below },
              ],
              [end, { x: end.x, y: below }],
            ],
            { x: 0, y: 1 },
          ),
          dimension(
            'length',
            profile.body.lengthMm,
            { x: beside, y: body.y },
            { x: beside, y: end.y },
            [
              [
                { x: end.x, y: body.y },
                { x: beside, y: body.y },
              ],
              [end, { x: beside, y: end.y }],
            ],
            { x: 1, y: 0 },
          ),
          dimension(
            'axle',
            profile.body.axleFromBackMm,
            { x: before, y: pivot.y },
            { x: before, y: end.y },
            [
              [pivot, { x: before, y: pivot.y }],
              [
                { x: body.x, y: end.y },
                { x: before, y: end.y },
              ],
            ],
            { x: -1, y: 0 },
          ),
        ],
      },
      side: {
        ...side,
        dimensions: [
          dimension(
            'height',
            profile.body.heightMm,
            { x: front + GAP, y: top },
            { x: front + GAP, y: ground },
            [
              [
                { x: front, y: top },
                { x: front + GAP, y: top },
              ],
            ],
            { x: 1, y: 0 },
          ),
        ],
      },
    };
  }

  if (section === 'wheels') {
    const above2 = wheels.right.y - 10;
    const ahead = back - GAP;
    const under = wheels.left.y + wheels.left.height;
    return {
      above: {
        ...above,
        dimensions: [
          dimension(
            'wheelWidth',
            profile.wheels.widthMm,
            { x: wheels.right.x, y: above2 },
            { x: wheels.right.x + wheels.right.width, y: above2 },
            [
              [
                { x: wheels.right.x, y: wheels.right.y },
                { x: wheels.right.x, y: above2 },
              ],
              [
                { x: wheels.right.x + wheels.right.width, y: wheels.right.y },
                { x: wheels.right.x + wheels.right.width, y: above2 },
              ],
            ],
            { x: 0.6, y: -0.8 },
          ),
          // From the left side of one wheel to the left side of the other: the same length as from
          // middle to middle (what DriveBase calls the axle track), and a ruler can measure it.
          dimension(
            'track',
            profile.wheels.trackMm,
            { x: wheels.left.x, y: below },
            { x: wheels.right.x, y: below },
            [
              [
                { x: wheels.left.x, y: under },
                { x: wheels.left.x, y: below },
              ],
              [
                { x: wheels.right.x, y: under },
                { x: wheels.right.x, y: below },
              ],
            ],
            { x: 0, y: 1 },
          ),
        ],
      },
      side: {
        ...side,
        dimensions: [
          dimension(
            'diameter',
            profile.wheels.diameterMm,
            { x: ahead, y: ground - 2 * r },
            { x: ahead, y: ground },
            [
              [
                { x: wheel.x, y: ground - 2 * r },
                { x: ahead, y: ground - 2 * r },
              ],
            ],
            { x: -1, y: 0 },
          ),
        ],
      },
    };
  }

  // The sensors: how far ahead of the point between the wheels, and how far to its side. The arrows
  // are outside the robot, so they never cover the sensors.
  const spot = section === 'sensors' ? spots[Math.min(sensorIndex, spots.length - 1)] : undefined;
  const sensor = spot && profile.sensors[Math.min(sensorIndex, spots.length - 1)];
  if (!spot || !sensor) {
    return { above: { ...above, dimensions: [] }, side: { ...side, dimensions: [] } };
  }
  return {
    above: {
      ...above,
      dimensions: [
        dimension(
          'ahead',
          sensor.xMm,
          { x: before, y: pivot.y },
          { x: before, y: spot.y },
          [
            [pivot, { x: before, y: pivot.y }],
            [spot, { x: before, y: spot.y }],
          ],
          { x: -1, y: 0 },
        ),
        dimension(
          'left',
          sensor.yMm,
          { x: pivot.x, y: over },
          { x: spot.x, y: over },
          [
            [pivot, { x: pivot.x, y: over }],
            [spot, { x: spot.x, y: over }],
          ],
          { x: spot.x > pivot.x ? 1 : -1, y: 0 },
        ),
      ],
    },
    side: { ...side, dimensions: [] },
  };
}
