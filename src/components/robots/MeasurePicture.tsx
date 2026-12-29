'use client';

import { useWords } from '@/hooks/useLocale';
import {
  VIEW,
  measureViews,
  type Dimension,
  type Measure,
  type MeasureSection,
} from '@/lib/robots/measures';
import type { RobotProfile } from '@/lib/robots/profile';

/** The number that ties an arrow in the picture to its box. */
export function MeasureMark({ mark }: { mark: number }) {
  return (
    <span className="measure-mark" aria-hidden="true">
      {mark}
    </span>
  );
}

/** An arrow with a short line across each end, and its number. */
function Arrow({ each, active }: { each: Dimension; active: boolean }) {
  const { from, to, badge } = each;
  const length = Math.hypot(to.x - from.x, to.y - from.y) || 1;
  // Across the arrow, 4 units each way.
  const across = { x: (-(to.y - from.y) / length) * 4, y: ((to.x - from.x) / length) * 4 };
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
      <circle cx={badge.x} cy={badge.y} r={8.5} />
      <text x={badge.x} y={badge.y + 4.2}>
        {each.mark}
      </text>
    </g>
  );
}

/**
 * The robot itself, small, beside the boxes that ask for its lengths: an arrow for each box, with
 * the box's number, and the arrow of the box being typed in lit up (src/lib/robots/measures.ts).
 * A screen reader skips it: every box says in words what it asks for.
 */
export function MeasurePicture({
  robot,
  section,
  active,
  sensorIndex = 0,
}: {
  robot: RobotProfile;
  section: MeasureSection;
  active: Measure | null;
  sensorIndex?: number;
}) {
  const words = useWords();
  const views = measureViews(robot, section, sensorIndex);
  return (
    <div
      className={`measure-pictures${views.length === 1 ? ' measure-one' : ''}`}
      aria-hidden="true"
      data-testid={`measure-${section}`}
    >
      {views.map((view) => (
        <figure key={view.view} className="measure-picture">
          <svg viewBox={`0 0 ${VIEW.width} ${VIEW.height}`} focusable="false">
            {view.ground !== null && (
              <line
                className="measure-arrow-ground"
                x1={12}
                y1={view.ground}
                x2={VIEW.width - 12}
                y2={view.ground}
              />
            )}
            <rect className="robot-body" {...view.body} rx={3} />
            {view.wheels.map((wheel, index) => (
              <rect key={index} className="robot-wheel" {...wheel} rx={2} />
            ))}
            {view.treads.map(([a, b], index) => (
              <line key={index} className="robot-tread" x1={a.x} y1={a.y} x2={b.x} y2={b.y} />
            ))}
            {view.belt && <rect className="robot-belt" {...view.belt} rx={view.belt.height / 2} />}
            {view.wheel.map((wheel, index) => (
              <circle
                key={index}
                className="robot-wheel"
                cx={wheel.x}
                cy={wheel.y}
                r={view.belt ? Math.max(1, wheel.r - 3) : wheel.r}
              />
            ))}
            {view.front && section !== 'sensors' && (
              <path
                className="robot-front"
                d={`M ${view.front.x} ${view.front.y + 4} l -6 9 h 12 z`}
              />
            )}
            {view.pivot && section !== 'wheels' && (
              <circle className="robot-pivot" cx={view.pivot.x} cy={view.pivot.y} r={3} />
            )}
            {view.dimensions.map((each) => (
              <Arrow key={each.id} each={each} active={each.id === active} />
            ))}
            {view.sensors.map((sensor, index) => (
              <g
                key={index}
                className="robot-sensor"
                transform={`translate(${sensor.x} ${sensor.y})`}
                {...(index === sensorIndex ? {} : { opacity: 0.45 })}
              >
                <circle r={6.5} />
                <text y={3.2} fontSize={9}>
                  {sensor.letter}
                </text>
              </g>
            ))}
          </svg>
          <figcaption>
            {words(view.view === 'above' ? 'robots.help.above' : 'robots.help.side')}
          </figcaption>
        </figure>
      ))}
    </div>
  );
}
