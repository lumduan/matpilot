/**
 * The lengths the Robots page asks for, as arrows on small pictures of the robot itself: from above
 * and from the side. Each arrow has the number its box has, so a child sees what to measure without
 * knowing the word for it (found while writing the how-to clip for the page, 2026-12-28: "wheel
 * axle from the back" and "axle track" were nowhere to be seen).
 *
 * Pure geometry, in the picture's own units with y down; the component only draws it
 * (src/components/robots/MeasurePicture.tsx). A number that is out of range while it is typed is
 * drawn at its limit, so the picture never breaks.
 */
import type { Point } from '../geometry/rect';
import { LIMITS, type RobotProfile } from './profile';
import {
  bodyBox,
  footprint,
  overallHeight,
  runningGear,
  treadsOf,
  wheelBoxes,
  type Box,
} from './shape';

/** What the picture is for: the page's section with the boxes; `tracks` for a robot on belts. */
export type MeasureSection = 'body' | 'wheels' | 'tracks' | 'sensors';

/** The lengths, by the number on their arrow and beside their box. */
export const MEASURES = {
  body: { width: 1, length: 2, height: 3, axle: 4 },
  wheels: { diameter: 1, wheelWidth: 2, track: 3 },
  tracks: { diameter: 1, wheelWidth: 2, track: 3, onFloor: 4, middle: 5 },
  sensors: { ahead: 1, left: 2 },
} as const;

export type Measure = {
  [Section in MeasureSection]: keyof (typeof MEASURES)[Section];
}[MeasureSection];

export interface Rectangle {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export interface Dimension {
  readonly id: Measure;
  readonly mark: number;
  readonly from: Point;
  readonly to: Point;
  /** Where its number sits. */
  readonly badge: Point;
  /** Thin lines from the robot's edges to the ends of the arrow. */
  readonly guides: readonly (readonly [Point, Point])[];
}

export interface MeasureView {
  readonly view: 'above' | 'side';
  readonly body: Rectangle;
  /** From above two rectangles; from the side none (`wheel`). */
  readonly wheels: readonly Rectangle[];
  /** From the side: the wheel, standing on the ground; the two a belt goes round. */
  readonly wheel: readonly (Point & { readonly r: number })[];
  /** Belts instead of wheels (ADR 0047): from the side, the belt round its two wheels. */
  readonly belt: Rectangle | null;
  /** From above: the lines across the belts. */
  readonly treads: readonly (readonly [Point, Point])[];
  /** The ground's y, from the side. */
  readonly ground: number | null;
  /** The point the robot turns around, from above. */
  readonly pivot: Point | null;
  /** The front's tip, from above: a small triangle points there. */
  readonly front: Point | null;
  readonly sensors: readonly (Point & { readonly letter: string })[];
  readonly dimensions: readonly Dimension[];
}

/** The picture's size, and the room the robot has in it: the rest is for the arrows. */
export const VIEW = { width: 150, height: 144, robot: 90 } as const;
const GAP = 14;
/** How far under the ground's line the length of a belt on the floor is drawn. */
const UNDER = 12;
/** An arrow shorter than this has its number beside it, not on it. */
const SHORT = 22;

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
    ...(robot.tracks
      ? {
          tracks: {
            ...robot.tracks,
            heightMm: within(robot.tracks.heightMm, LIMITS.wheelDiameterMm),
            apartMm: within(robot.tracks.apartMm, LIMITS.trackMm),
            onFloorMm: within(robot.tracks.onFloorMm, LIMITS.beltOnFloorMm),
          },
        }
      : {}),
  };
}

/** One arrow; its number on it, or beside it (towards `aside`) when it is short. */
function dimension(
  id: Measure,
  mark: number,
  from: Point,
  to: Point,
  guides: Dimension['guides'],
  aside: Point,
): Dimension {
  const short = Math.hypot(to.x - from.x, to.y - from.y) < SHORT;
  const away = short ? 13 : 0;
  return {
    id,
    mark,
    from,
    to,
    guides,
    badge: {
      x: (from.x + to.x) / 2 + aside.x * away,
      y: (from.y + to.y) / 2 + aside.y * away,
    },
  };
}

/** The pictures of a section: the robot from above, and from the side where a height is asked. */
export function measureViews(
  profile: RobotProfile,
  section: MeasureSection,
  /** Which sensor's place is shown. */
  sensorIndex = 0,
): readonly MeasureView[] {
  const robot = drawable(profile);
  const places = robot.sensors.map((sensor) => ({
    x: within(sensor.xMm, LIMITS.sensorMm),
    y: within(sensor.yMm, LIMITS.sensorMm),
    letter: sensor.port,
  }));
  const seenFrom = footprint(robot);
  // A sensor may stand out in front of the body: the picture takes it in.
  const outline: Box =
    section === 'sensors'
      ? {
          minX: Math.min(seenFrom.minX, ...places.map((place) => place.x)),
          maxX: Math.max(seenFrom.maxX, ...places.map((place) => place.x)),
          minY: Math.min(seenFrom.minY, ...places.map((place) => place.y)),
          maxY: Math.max(seenFrom.maxY, ...places.map((place) => place.y)),
        }
      : seenFrom;
  const { left, right } = wheelBoxes(robot);
  const gear = runningGear(robot);
  const belts = robot.tracks !== undefined;
  const tall = overallHeight(robot);
  const scale =
    VIEW.robot /
    Math.max(
      outline.maxX - outline.minX,
      outline.maxY - outline.minY,
      section === 'sensors' ? 0 : tall,
    );

  // From above: the robot's front up, its left on the left, in the middle of the picture.
  const middle = { x: (outline.minX + outline.maxX) / 2, y: (outline.minY + outline.maxY) / 2 };
  const at = (x: number, y: number): Point => ({
    x: VIEW.width / 2 - (y - middle.y) * scale,
    y: VIEW.height / 2 - (x - middle.x) * scale,
  });
  const seen = (box: Box): Rectangle => {
    const corner = at(box.maxX, box.maxY);
    return {
      ...corner,
      width: (box.maxY - box.minY) * scale,
      height: (box.maxX - box.minX) * scale,
    };
  };
  const body = seen(bodyBox(robot));
  const edge = seen(outline);
  const pivot = at(0, 0);
  const wheels = [seen(left), seen(right)];
  const above: Omit<MeasureView, 'dimensions'> = {
    view: 'above',
    body,
    wheels,
    wheel: [],
    belt: null,
    treads: belts
      ? [left, right].flatMap((belt) =>
          treadsOf(belt).map((x) => [at(x, belt.maxY), at(x, belt.minY)] as const),
        )
      : [],
    ground: null,
    pivot,
    front: { x: body.x + body.width / 2, y: body.y },
    sensors: [],
  };

  // From the side: the front to the right, standing on the ground.
  const ground = (VIEW.height + tall * scale) / 2;
  // On belts the whole robot is in the middle, since a belt may stand out past the body.
  const back = belts
    ? VIEW.width / 2 + (bodyBox(robot).minX - middle.x) * scale
    : (VIEW.width - robot.body.lengthMm * scale) / 2;
  const r = (gear.diameterMm * scale) / 2;
  const bottom = Math.min(gear.diameterMm * 0.4, robot.body.heightMm / 2) * scale;
  const top = ground - robot.body.heightMm * scale;
  const middleX = back + robot.body.axleFromBackMm * scale;
  /** Half of what a belt has on the floor: how far its two wheels are from the middle. */
  const half = (gear.onFloorMm * scale) / 2;
  const wheel = { x: middleX - half, y: ground - r, r };
  const side: Omit<MeasureView, 'dimensions'> = {
    view: 'side',
    body: { x: back, y: top, width: robot.body.lengthMm * scale, height: ground - bottom - top },
    wheels: [],
    wheel: belts ? [wheel, { ...wheel, x: middleX + half }] : [wheel],
    belt: belts
      ? { x: middleX - half - r, y: ground - 2 * r, width: 2 * (half + r), height: 2 * r }
      : null,
    treads: [],
    ground,
    pivot: null,
    front: null,
    sensors: [],
  };

  const end = { x: body.x + body.width, y: body.y + body.height };
  /** From the back of the body to the point the robot turns around, left of the robot. */
  const fromBack = (id: Measure, mark: number) => {
    const before = edge.x - GAP;
    return dimension(
      id,
      mark,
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
    );
  };

  if (section === 'body') {
    const marks = MEASURES.body;
    const below = edge.y + edge.height + GAP;
    const beside = edge.x + edge.width + GAP;
    const front = back + robot.body.lengthMm * scale;
    const ahead = Math.max(front, side.belt ? side.belt.x + side.belt.width : front) + GAP;
    return [
      {
        ...above,
        dimensions: [
          dimension(
            'width',
            marks.width,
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
            marks.length,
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
          // On belts it is with the belts' boxes.
          ...(belts ? [] : [fromBack('axle', marks.axle)]),
        ],
      },
      {
        ...side,
        dimensions: [
          dimension(
            'height',
            marks.height,
            { x: ahead, y: top },
            { x: ahead, y: ground },
            [
              [
                { x: front, y: top },
                { x: ahead, y: top },
              ],
            ],
            { x: 1, y: 0 },
          ),
        ],
      },
    ];
  }

  if (section === 'wheels' || section === 'tracks') {
    const marks = MEASURES[section];
    const tracks = section === 'tracks' ? MEASURES.tracks : null;
    const [leftWheel, rightWheel] = wheels as [Rectangle, Rectangle];
    const below = edge.y + edge.height + GAP;
    const over = rightWheel.y - 8;
    const beside = Math.min(back, (side.belt ?? { x: back }).x) - GAP;
    const under = leftWheel.y + leftWheel.height;
    return [
      {
        ...above,
        dimensions: [
          dimension(
            'wheelWidth',
            marks.wheelWidth,
            { x: rightWheel.x, y: over },
            { x: rightWheel.x + rightWheel.width, y: over },
            [
              [
                { x: rightWheel.x, y: rightWheel.y },
                { x: rightWheel.x, y: over },
              ],
              [
                { x: rightWheel.x + rightWheel.width, y: rightWheel.y },
                { x: rightWheel.x + rightWheel.width, y: over },
              ],
            ],
            { x: 0, y: -1 },
          ),
          // From the left side of one wheel to the left side of the other: the same length as from
          // middle to middle (what DriveBase calls the axle track), and a ruler can measure it.
          dimension(
            'track',
            marks.track,
            { x: leftWheel.x, y: below },
            { x: rightWheel.x, y: below },
            [
              [
                { x: leftWheel.x, y: under },
                { x: leftWheel.x, y: below },
              ],
              [
                { x: rightWheel.x, y: under },
                { x: rightWheel.x, y: below },
              ],
            ],
            { x: 0, y: 1 },
          ),
          ...(tracks ? [fromBack('middle', tracks.middle)] : []),
        ],
      },
      {
        ...side,
        dimensions: [
          dimension(
            'diameter',
            marks.diameter,
            { x: beside, y: ground - 2 * r },
            { x: beside, y: ground },
            [
              [
                { x: wheel.x, y: ground - 2 * r },
                { x: beside, y: ground - 2 * r },
              ],
            ],
            { x: -1, y: 0 },
          ),
          // Between the lowest points of its two wheels, just under the floor.
          ...(tracks
            ? [
                dimension(
                  'onFloor',
                  tracks.onFloor,
                  { x: middleX - half, y: ground + UNDER },
                  { x: middleX + half, y: ground + UNDER },
                  [middleX - half, middleX + half].map((x) => [
                    { x, y: ground },
                    { x, y: ground + UNDER },
                  ]),
                  { x: 1.6, y: 0 },
                ),
              ]
            : []),
        ],
      },
    ];
  }

  // The sensors: how far ahead of the point between the wheels, and how far to its side. The arrows
  // are outside the robot, so they never cover the sensors.
  const spots = places.map((place) => ({ ...at(place.x, place.y), letter: place.letter }));
  const spot = spots[Math.min(sensorIndex, spots.length - 1)];
  if (!spot) return [];
  const marks = MEASURES.sensors;
  const before = edge.x - GAP;
  const over = edge.y - GAP;
  const dimensions = [
    dimension(
      'ahead',
      marks.ahead,
      { x: before, y: pivot.y },
      { x: before, y: spot.y },
      [
        [pivot, { x: before, y: pivot.y }],
        [
          { x: spot.x, y: spot.y },
          { x: before, y: spot.y },
        ],
      ],
      { x: -1, y: 0 },
    ),
    dimension(
      'left',
      marks.left,
      { x: pivot.x, y: over },
      { x: spot.x, y: over },
      [
        [pivot, { x: pivot.x, y: over }],
        [
          { x: spot.x, y: spot.y },
          { x: spot.x, y: over },
        ],
      ],
      { x: spot.x > pivot.x ? 1 : -1, y: 0 },
    ),
  ];
  return [{ ...above, sensors: spots, dimensions }];
}
