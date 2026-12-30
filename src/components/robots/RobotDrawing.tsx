'use client';

import { useWords } from '@/hooks/useLocale';
import {
  VIEW,
  robotViews,
  type Dimension,
  type Measure,
  type MeasureSection,
} from '@/lib/robots/measures';
import type { RobotProfile } from '@/lib/robots/profile';
import { boxLength, boxWidth, footprint, turningRadius } from '@/lib/robots/shape';

/** A length on the drawing: an arrow with a short line across each end, and its number. */
function Arrow({
  each,
  active,
  unknown,
}: {
  each: Dimension;
  active: boolean;
  /** Still to measure: a question mark for its number. */
  unknown: boolean;
}) {
  const { from, to, label } = each;
  const length = Math.hypot(to.x - from.x, to.y - from.y) || 1;
  // Across the arrow, 5 units each way.
  const across = { x: (-(to.y - from.y) / length) * 5, y: ((to.x - from.x) / length) * 5 };
  const text = unknown ? '?' : String(each.mm);
  const width = Math.max(24, text.length * 8.2 + 12);
  return (
    <g
      className="measure-arrow"
      data-measure={each.id}
      {...(active ? { 'data-active': 'true' } : {})}
    >
      {each.guides.map(([a, b], index) => (
        <line key={index} className="measure-arrow-guide" x1={a.x} y1={a.y} x2={b.x} y2={b.y} />
      ))}
      <line x1={from.x} y1={from.y} x2={to.x} y2={to.y} />
      {[from, to].map((end, index) => (
        <line
          key={`end-${index}`}
          x1={end.x - across.x}
          y1={end.y - across.y}
          x2={end.x + across.x}
          y2={end.y + across.y}
        />
      ))}
      <rect x={label.x - width / 2} y={label.y - 10} width={width} height={20} rx={10} />
      <text x={label.x} y={label.y + 5}>
        {text}
      </text>
    </g>
  );
}

/**
 * The robot as its numbers say, from above and from the side on one scale (ADR 0016): the body, the
 * wheels, the point it turns around, its sensors with their ports' letters, and the circle it
 * sweeps turning on the spot. Front is up. The lengths of the tab that is open are drawn on it, and
 * the one whose box is open is lit up (src/lib/robots/measures.ts).
 */
export function RobotDrawing({
  robot,
  section = null,
  active = null,
  sensorIndex = 0,
  left = [],
  ports = false,
}: {
  robot: RobotProfile;
  section?: MeasureSection | null;
  active?: Measure | null;
  sensorIndex?: number;
  /** The lengths still to measure. */
  left?: readonly Measure[];
  /** The wheels' ports, on the wheels. */
  ports?: boolean;
}) {
  const words = useWords();
  const { above, side } = robotViews(robot, section, sensorIndex);
  const outline = footprint(robot);
  const lit = [...above.dimensions, ...side.dimensions].some((each) => each.id === active);
  const arrows = (dimensions: readonly Dimension[]) =>
    // The one that is lit lies over the others.
    [...dimensions]
      .sort((a, b) => Number(a.id === active) - Number(b.id === active))
      .map((each) => (
        <Arrow
          key={each.id}
          each={each}
          active={each.id === active}
          unknown={left.includes(each.id)}
        />
      ));
  return (
    <div className="robot-drawing" data-lit={lit}>
      <svg
        viewBox={`0 0 ${VIEW} ${VIEW}`}
        role="img"
        aria-label={words('robots.drawing', {
          name: robot.name,
          width: Math.round(boxWidth(outline)),
          length: Math.round(boxLength(outline)),
          r: Math.round(turningRadius(robot)),
        })}
        data-testid="robot-drawing"
      >
        <circle
          className="robot-turn-circle"
          cx={above.pivot.x}
          cy={above.pivot.y}
          r={above.turnRadius}
        />
        <rect className="robot-body" {...above.body} rx={6} />
        <path
          className="robot-front"
          d={`M ${above.front.x} ${above.front.y + 5} l -8 12 h 16 z`}
        />
        {(['left', 'right'] as const).map((which) => {
          const wheel = above.wheels[which];
          return (
            <g key={which}>
              <rect className="robot-wheel" {...wheel} rx={3} />
              {ports && (
                <g
                  className="robot-port-letter"
                  transform={`translate(${wheel.x + wheel.width / 2 + (which === 'left' ? -1 : 1) * (wheel.width / 2 + 17)} ${wheel.y + wheel.height / 2})`}
                >
                  <rect x={-12} y={-12} width={24} height={24} rx={6} />
                  <text y={6}>{robot.drive[which]}</text>
                </g>
              )}
            </g>
          );
        })}
        {/* The axle and the point the robot turns around. */}
        <line
          className="robot-axle"
          x1={above.wheels.left.x + above.wheels.left.width / 2}
          y1={above.pivot.y}
          x2={above.wheels.right.x + above.wheels.right.width / 2}
          y2={above.pivot.y}
        />
        <circle className="robot-pivot" cx={above.pivot.x} cy={above.pivot.y} r={4} />
        {arrows(above.dimensions)}
        {above.sensors.map((sensor, index) => (
          <g
            key={index}
            className="robot-sensor"
            transform={`translate(${sensor.x} ${sensor.y})`}
            {...(section === 'sensors' && index !== sensorIndex ? { opacity: 0.45 } : {})}
          >
            <circle r={9.5} />
            <text y={4.6}>{sensor.letter}</text>
          </g>
        ))}
      </svg>
      {(section === 'body' || section === 'wheels') && (
        <svg
          viewBox={`0 0 ${VIEW} ${side.height}`}
          aria-hidden="true"
          focusable="false"
          data-testid="robot-drawing-side"
        >
          <line className="robot-ground" x1={16} y1={side.ground} x2={VIEW - 16} y2={side.ground} />
          <rect className="robot-body" {...side.body} rx={6} />
          <path
            className="robot-front"
            d={`M ${side.body.x + side.body.width - 5} ${side.body.y + side.body.height / 2} l -12 -8 v 16 z`}
          />
          {/* The wheel is outside the body: nothing of the body shows through it. */}
          <circle
            className="robot-wheel robot-wheel-side"
            cx={side.wheel.x}
            cy={side.wheel.y}
            r={side.wheel.r}
          />
          <circle
            className="robot-wheel-hub"
            cx={side.wheel.x}
            cy={side.wheel.y}
            r={side.wheel.r * 0.2}
          />
          {arrows(side.dimensions)}
        </svg>
      )}
    </div>
  );
}
