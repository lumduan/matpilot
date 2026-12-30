/**
 * The floor of squares seen from above (ADR 0053), as a game's picture shows it: where to put the
 * house, the flowers, the flags and the robot. A square is 42 wide inside; `size` is its width here.
 */
import {
  FLOOR_COLUMNS,
  FLOOR_ROWS,
  sameSquare,
  type Floor,
  type RobotPlace,
  type Square,
} from '@/lib/paper/floor';
import { Flag, Flowers, House, INK, RobotAbove, Unknown } from './glyphs';

/** The drawings are made for a square of this width. */
const DRAWN = 42;

/** The squares alone, their upper left corner at (0, 0), each `size` wide. */
export function Squares({ size, width = 0.5 }: { readonly size: number; readonly width?: number }) {
  const across = FLOOR_COLUMNS * size;
  const down = FLOOR_ROWS * size;
  const lines = [
    ...Array.from({ length: FLOOR_COLUMNS - 1 }, (_, k) => `M${(k + 1) * size} 0V${down}`),
    ...Array.from({ length: FLOOR_ROWS - 1 }, (_, k) => `M0 ${(k + 1) * size}H${across}`),
  ];
  return (
    <g fill="none" stroke="#8b949e">
      <path d={lines.join('')} strokeWidth={width} />
      <rect width={across} height={down} stroke={INK} strokeWidth={width * 2} fill="none" />
    </g>
  );
}

export function FloorMap({
  floor,
  x,
  y,
  size,
  robot = floor.start,
}: {
  readonly floor: Floor;
  readonly x: number;
  readonly y: number;
  readonly size: number;
  /** Where the robot is; null for none. */
  readonly robot?: RobotPlace | null;
}) {
  const middle = ({ column, row }: Square) =>
    `translate(${(column + 0.5) * size} ${(FLOOR_ROWS - row - 0.5) * size}) scale(${size / DRAWN})`;
  const houses =
    'column' in floor.home
      ? [{ colour: 'green' as const, at: floor.home }]
      : [
          { colour: 'blue' as const, at: floor.home.blue },
          { colour: 'green' as const, at: floor.home.green },
        ];
  // Two beds, one above the other, are one long piece of paper.
  const [first, second] = floor.flowers;
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect width={FLOOR_COLUMNS * size} height={FLOOR_ROWS * size} fill="#fff" />
      <Squares size={size} width={size * 0.035} />
      {houses.map(({ colour, at }) => (
        <g key={colour} transform={middle(at)}>
          {/* A house the robot starts at stands behind it. */}
          {!sameSquare(at, floor.start) && <House colour={colour} />}
        </g>
      ))}
      {first && second && (
        <g transform={middle({ column: first.column, row: (first.row + second.row) / 2 })}>
          <Flowers squares={2} />
        </g>
      )}
      {floor.flags.map((flag) => (
        <g key={`${flag.column} ${flag.row}`} transform={middle(flag)}>
          <Flag />
        </g>
      ))}
      {floor.card && (
        <g transform={middle(floor.card)}>
          <Unknown />
        </g>
      )}
      {robot && (
        <g transform={middle(robot)}>
          <RobotAbove facing={robot.facing} />
        </g>
      )}
    </g>
  );
}
