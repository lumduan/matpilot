import { shapePoints, type ShapeId } from '@/lib/learn/draw';

/** A picture to try (ADR 0059), small, from the same points as its dots on the mat. */
export function DrawnShape({
  shape,
  colour,
}: {
  readonly shape: ShapeId;
  readonly colour: string;
}) {
  // The mat's y goes up, the drawing's down.
  const points = shapePoints(shape).map(([x, y]) => [Math.round(x), Math.round(-y)] as const);
  const xs = points.map(([x]) => x);
  const ys = points.map(([, y]) => y);
  const [left, top] = [Math.min(...xs), Math.min(...ys)];
  const [width, height] = [Math.max(...xs) - left, Math.max(...ys) - top];
  // As wide a line in each, whatever the picture's size on the mat.
  const line = Math.max(width, height) / 14;
  return (
    <svg
      viewBox={`${left - line} ${top - line} ${width + 2 * line} ${height + 2 * line}`}
      aria-hidden="true"
    >
      <path
        d={`M${points.map((point) => point.join(' ')).join('L')}`}
        fill="none"
        stroke={colour}
        strokeWidth={line}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
