/**
 * A quick preview of a drive while it is being recorded (ADR 0022, unit 8): the robot moved
 * straight from the hands, as "drive with the controller" turns them into a speed and a turn
 * (../blocks/controller-generator.ts: one stick, two sticks, or racing), at the course robot's
 * speeds at full stick, measured in the simulation (about 195 mm/s and 167°/s,
 * ../learn/units/controller.ts). It does not speed up or slow down, or meet anything: the run
 * afterwards shows exactly what the robot does.
 */
import type { Hands } from './recorder';

export type DriveStyle = 'ONE_STICK' | 'TANK' | 'RACING';

export const PREVIEW_SPEED_MM_S = 195;
export const PREVIEW_TURN_DEG_S = 167;

export interface PreviewPose {
  readonly xMm: number;
  readonly yMm: number;
  /** Counter-clockwise from facing right, as the mats count. */
  readonly headingDeg: number;
}

/** The speed and turn, each -100 to 100, the drive block takes from the hands. */
export function driveOf(hands: Hands, style: DriveStyle): { speed: number; turn: number } {
  const [lx, ly] = hands.left;
  const [, ry] = hands.right;
  if (style === 'TANK') return { speed: (ly + ry) / 2, turn: (ly - ry) / 2 };
  if (style === 'RACING') return { speed: hands.triggers[1] - hands.triggers[0], turn: lx };
  return { speed: ly, turn: lx };
}

/** The pose `ms` later. A positive turn is clockwise (to the right), as Pybricks turns. */
export function stepPose(
  pose: PreviewPose,
  hands: Hands,
  style: DriveStyle,
  ms: number,
): PreviewPose {
  const { speed, turn } = driveOf(hands, style);
  const seconds = ms / 1000;
  const headingDeg = pose.headingDeg - (turn / 100) * PREVIEW_TURN_DEG_S * seconds;
  const middle = ((pose.headingDeg + headingDeg) / 2) * (Math.PI / 180);
  const distance = (speed / 100) * PREVIEW_SPEED_MM_S * seconds;
  return {
    xMm: pose.xMm + distance * Math.cos(middle),
    yMm: pose.yMm + distance * Math.sin(middle),
    headingDeg,
  };
}

interface AnyBlock {
  readonly type?: string;
  readonly fields?: Readonly<Record<string, unknown>>;
  readonly inputs?: Readonly<Record<string, { readonly block?: AnyBlock }>>;
  readonly next?: { readonly block?: AnyBlock };
}

/** How the program drives: the first "drive with the controller" block's style (one stick if none). */
export function driveStyleOf(program: unknown): DriveStyle {
  const visit = (block: AnyBlock | undefined): DriveStyle | null => {
    for (let at = block; at; at = at.next?.block) {
      if (at.type === 'mp_ctrl_drive') {
        const style = at.fields?.STYLE;
        return style === 'TANK' || style === 'RACING' ? style : 'ONE_STICK';
      }
      for (const input of Object.values(at.inputs ?? {})) {
        const found = visit(input.block);
        if (found) return found;
      }
    }
    return null;
  };
  const top = (program as { blocks?: { blocks?: readonly AnyBlock[] } } | null)?.blocks?.blocks;
  for (const block of top ?? []) {
    const found = visit(block);
    if (found) return found;
  }
  return 'ONE_STICK';
}
