'use client';

/**
 * Where the robot thought it was, in a run's review (ADR 0027, D5): how far it was from where it
 * thought, over the run, a dot where a line put it right, and the same in words. The navigator's
 * `@nav` lines are read by src/lib/sim/nav-trace.ts.
 */
import { useMemo, useState, type PointerEvent } from 'react';
import type { Frame } from '@/lib/sim/engine';
import { navErrors, navSummary, type NavTrace } from '@/lib/sim/nav-trace';

const W = 320;
const H = 120;
const PAD = { left: 34, right: 12, top: 14, bottom: 22 };

/** A clean top for the y axis: 10, 20, 50, 100, 200 … mm. */
function niceTop(value: number) {
  for (const step of [10, 20, 50, 100, 200, 500, 1000, 2000, 5000]) if (value <= step) return step;
  return Math.ceil(value / 1000) * 1000;
}

const seconds = (ms: number) => `${(ms / 1000).toFixed(1)} s`;

export function NavReport({
  trace,
  frames,
  testId = 'nav-report',
}: {
  trace: NavTrace;
  frames: readonly Frame[];
  testId?: string;
}) {
  const errors = useMemo(() => navErrors(trace, frames), [trace, frames]);
  const summary = useMemo(() => navSummary(trace, frames), [trace, frames]);
  const [hover, setHover] = useState<number | null>(null);
  if (!summary || errors.length === 0) return null;

  const end = Math.max(errors.at(-1)!.t, 1);
  const top = niceTop(Math.max(summary.worstMm, 1));
  const x = (t: number) => PAD.left + (t / end) * (W - PAD.left - PAD.right);
  const y = (mm: number) => H - PAD.bottom - (mm / top) * (H - PAD.top - PAD.bottom);
  const line = errors.map((each) => `${x(each.t).toFixed(1)},${y(each.mm).toFixed(1)}`).join(' ');
  const area = `${x(errors[0]!.t).toFixed(1)},${y(0)} ${line} ${x(errors.at(-1)!.t).toFixed(1)},${y(0)}`;
  /** The error at a time, from the nearest of the navigator's lines. */
  const nearest = (t: number) =>
    errors.reduce((best, each) => (Math.abs(each.t - t) < Math.abs(best.t - t) ? each : best));
  const fixDots = trace.fixes.map((fix) => ({ t: fix.t, mm: nearest(fix.t).mm }));
  const worst = { t: summary.worstT, mm: summary.worstMm };
  const shown = hover === null ? null : nearest(hover);

  const onMove = (event: PointerEvent<SVGRectElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const px = ((event.clientX - box.left) / box.width) * W;
    const t = ((px - PAD.left) / (W - PAD.left - PAD.right)) * end;
    setHover(Math.min(end, Math.max(0, t)));
  };

  return (
    <section className="nav-report" aria-labelledby={`${testId}-title`} data-testid={testId}>
      <h3 id={`${testId}-title`} className="nav-report-title">
        Where it thought it was
      </h3>
      <ul className="nav-report-words">
        <li>
          Half the time within {Math.round(summary.typicalMm)} mm of where it was; at most{' '}
          {Math.round(summary.worstMm)} mm, at {seconds(summary.worstT)}; at the end{' '}
          {Math.round(summary.endMm)} mm.
        </li>
        <li>
          {summary.fixes === 0
            ? 'No line put it right.'
            : summary.fixes === 1
              ? 'A line put it right once.'
              : `Lines put it right ${summary.fixes} times (each colour sensor that reached one).`}
          {summary.far > 0 &&
            ` ${summary.far === 1 ? 'Once' : `${summary.far} times`} a sensor saw something dark far from every line it knows, so it left ${summary.far === 1 ? 'it' : 'them'} out.`}
        </li>
      </ul>
      <svg
        className="nav-chart"
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={`How far the robot was from where it thought, over the run: at most ${Math.round(summary.worstMm)} mm.`}
      >
        {/* Recessive axes: the baseline and the top, with their numbers. */}
        <line className="nav-chart-grid" x1={PAD.left} x2={W - PAD.right} y1={y(0)} y2={y(0)} />
        <line className="nav-chart-grid" x1={PAD.left} x2={W - PAD.right} y1={y(top)} y2={y(top)} />
        <text className="nav-chart-tick" x={PAD.left - 6} y={y(0) + 4} textAnchor="end">
          0
        </text>
        <text className="nav-chart-tick" x={PAD.left - 6} y={y(top) + 4} textAnchor="end">
          {top}
        </text>
        <text className="nav-chart-tick" x={PAD.left} y={H - 6}>
          0 s
        </text>
        <text className="nav-chart-tick" x={W - PAD.right} y={H - 6} textAnchor="end">
          {seconds(end)}
        </text>
        <polygon className="nav-chart-area" points={area} />
        <polyline className="nav-chart-line" points={line} />
        {fixDots.map((dot, index) => (
          <circle key={index} className="nav-chart-dot" cx={x(dot.t)} cy={y(dot.mm)} r={4} />
        ))}
        {/* The one number on the chart: the most it was off. */}
        <text
          className="nav-chart-label"
          x={Math.min(x(worst.t), W - PAD.right - 2)}
          y={Math.max(y(worst.mm) - 6, PAD.top - 2)}
          textAnchor={x(worst.t) > W - 80 ? 'end' : 'middle'}
        >
          {Math.round(worst.mm)} mm
        </text>
        {shown && (
          <g className="nav-chart-hover">
            <line x1={x(shown.t)} x2={x(shown.t)} y1={PAD.top} y2={y(0)} />
            <circle cx={x(shown.t)} cy={y(shown.mm)} r={4} />
          </g>
        )}
        <rect
          className="nav-chart-hit"
          x={PAD.left}
          y={0}
          width={W - PAD.left - PAD.right}
          height={H}
          onPointerMove={onMove}
          onPointerLeave={() => setHover(null)}
        />
      </svg>
      <p className="nav-chart-key field-hint">
        {shown ? (
          <span data-testid={`${testId}-hover`}>
            At {seconds(shown.t)}: {Math.round(shown.mm)} mm from where it thought.
          </span>
        ) : (
          <>
            <span className="nav-key-line" aria-hidden="true" /> how far it was from where it
            thought, mm · <span className="nav-key-dot" aria-hidden="true" /> a line put it right
          </>
        )}
      </p>
    </section>
  );
}
