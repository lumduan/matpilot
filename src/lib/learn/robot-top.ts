/**
 * The course's robots as they look from straight above (public/parts/robots/, drawn from their
 * LEGO models by scripts/part-pictures/), for a run's flat view (../ldraw/flat-view.ts): the robot
 * without its claw's fingers, and each finger with the axle it turns on.
 */
import { COURSE_ROBOTS, type CourseRobotKind } from './course-robot';
import places from './robot-top.json';

/** A picture and where it lies on the robot: ROBOT frame, mm. */
export interface TopPicture {
  readonly url: string;
  readonly minX: number;
  readonly maxX: number;
  readonly minY: number;
  readonly maxY: number;
}

export interface RobotTop {
  readonly body: TopPicture;
  /** By the moving part's submodel, in small letters. */
  readonly moving: Readonly<
    Record<
      string,
      TopPicture & {
        /** Its axle, and which way a positive angle turns it seen from above: 1 left, −1 right. */
        readonly axle: { readonly xMm: number; readonly yMm: number; readonly turns: number };
      }
    >
  >;
}

const url = (name: string) => `/parts/robots/${name}.webp`;

/** The pictures of the course robot with this id; `null` for any other robot. */
export function robotTop(id: string): RobotTop | null {
  const kind = (Object.keys(COURSE_ROBOTS) as CourseRobotKind[]).find(
    (each) => COURSE_ROBOTS[each].id === id,
  );
  if (!kind) return null;
  return {
    body: { url: url(kind), ...places.robots[kind] },
    moving: Object.fromEntries(
      Object.entries(places.moving).map(([name, { file, ...place }]) => [
        name.toLowerCase(),
        { url: url(file), ...place },
      ]),
    ),
  };
}
