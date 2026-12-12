'use client';

/**
 * The run's timeline (ADR 0025, the lessons of unit 14): under the mat, a bar for each part of
 * "at the same time" and for the program and its "when" blocks, from when it began to when it
 * ended, with a line where the replay is now. A child sees that the whole takes as long as its
 * longest part, and what "until the first one finishes" stops.
 *
 * Step by step (ADR 0028, step 18e), each block that started in a part is a mark on that part's
 * bar: which part was busy when. The line of the replay's time is at the step being looked at.
 */
import type { SimResult } from '@/lib/sim/runner';
import type { Step } from '@/lib/sim/stepping';
import { rowSteps, seconds, timelineGroups } from '@/lib/sim/timeline';

/** The most groups shown: a block in a loop starts a group each time round. */
const SHOWN_GROUPS = 3;

export function RunTimeline({
  result,
  time,
  steps,
}: {
  result: SimResult;
  time: number;
  /** While going through the run step by step: its steps. */
  steps?: readonly Step[] | null;
}) {
  const groups = timelineGroups(result.tasks ?? [], result.timeMs);
  if (groups.length === 0) return null;
  const total = Math.max(1, result.timeMs);
  const at = (ms: number) => `${Math.min(100, Math.max(0, (ms / total) * 100))}%`;
  const more = groups.length - SHOWN_GROUPS;
  return (
    <figure
      className="run-timeline"
      data-testid="run-timeline"
      data-steps={steps ? 'true' : undefined}
    >
      <figcaption className="run-timeline-caption">
        When each part ran, in a run of {seconds(total)}
        {steps ? '. Each mark is a block starting.' : ''}
      </figcaption>
      {groups.slice(0, SHOWN_GROUPS).map((group, g) => (
        <div key={g} className="run-timeline-group">
          <p className="run-timeline-title">{group.title}</p>
          <ul className="run-timeline-rows">
            {group.rows.map((row, r) => (
              <li key={r} className="run-timeline-row" data-ending={row.ending}>
                <span className="run-timeline-label">{row.label}</span>
                <span className="run-timeline-track" aria-hidden="true">
                  <span
                    className="run-timeline-bar"
                    style={{ left: at(row.from), width: at(row.to - row.from) }}
                  />
                  {steps &&
                    rowSteps(row, steps).map((step) => (
                      <span
                        key={step.index}
                        className="run-timeline-tick"
                        style={{ left: at(step.timeMs) }}
                      />
                    ))}
                  <span className="run-timeline-now" style={{ left: at(time) }} />
                </span>
                <span className="run-timeline-time">
                  {row.ending === 'stopped'
                    ? `stopped at ${seconds(row.to)}`
                    : row.ending === 'running'
                      ? `${seconds(row.to - row.from)}, still going`
                      : seconds(row.to - row.from)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ))}
      {more > 0 && (
        <p className="run-timeline-more">
          and {more} more {more === 1 ? 'time' : 'times'} later in the run
        </p>
      )}
    </figure>
  );
}
