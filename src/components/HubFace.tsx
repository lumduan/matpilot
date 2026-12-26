'use client';

/**
 * The robot's hub drawn small: its 5 × 5 lights and its round button as the program shows them at a
 * moment of a run (src/lib/sim/hub-lights.ts). It has the shape of the hub in the blocks' help
 * pictures (src/lib/blocks/help/kit.ts, `hub`), so a child who has seen one knows the other.
 *
 * `HubFaces` lays one in a corner of a run's view, over it, when the program used its hub's lights;
 * in a team, one a robot. It only shows: a tap goes to the view under it.
 */
import { useWords } from '@/hooks/useLocale';
import { buttonColour } from '@/lib/hub/button';
import { LIGHTS_SIDE, lightShare, LIT_COLOUR } from '@/lib/hub/lights';
import { hubAt, type HubMoment } from '@/lib/sim/hub-lights';
import type { SimResult } from '@/lib/sim/runner';
import { momentAt } from '@/lib/sim/stepping';

/** One robot's hub, as a picture: the words beside it say the same to a screen reader. */
export function HubFace({
  at,
  className,
  lightsOnly = false,
}: {
  at: HubMoment;
  className?: string;
  /** Only the 5 × 5 lights, larger: for a line of text. */
  lightsOnly?: boolean;
}) {
  const colour = buttonColour(at.button);
  return (
    <svg
      className={className ? `hub-face ${className}` : 'hub-face'}
      viewBox={lightsOnly ? '3 3 50 50' : '0 0 56 84'}
      aria-hidden="true"
      data-testid="hub-face"
      data-lights={at.lights.join(' ')}
      data-button={at.button ?? ''}
    >
      <rect x="1" y="1" width="54" height="82" rx="9" className="hub-face-body" />
      {at.lights.map((percent, index) => (
        <rect
          key={index}
          x={8 + (index % LIGHTS_SIDE) * 8.4}
          y={8 + Math.floor(index / LIGHTS_SIDE) * 8.4}
          width="6"
          height="6"
          rx="1.2"
          className="hub-face-light"
          style={percent > 0 ? { fill: LIT_COLOUR, opacity: lightShare(percent) } : undefined}
        />
      ))}
      {colour && <circle cx="28" cy="66" r="10.5" fill={colour} opacity="0.35" />}
      <circle
        cx="28"
        cy="66"
        r="7"
        className="hub-face-button"
        style={colour ? { fill: colour } : undefined}
      />
    </svg>
  );
}

/**
 * Whether the run's words for the lights (`SimEvent.text`, src/lib/sim/pybricks.ts) only say that
 * there is a picture, or name one: the picture itself then says more to the eye. A text's or a
 * number's words stay: the lights show a text one letter at a time.
 */
export const isPictureWords = (words: string) => /^(?:a picture|Icon\.[A-Z_]+)$/.test(words);

/** The robots of a team by their letters, in the order of their runs. */
const TEAM = ['A', 'B', 'C', 'D'] as const;

/**
 * Each robot's hub at `time` in the corner of a run's view; nothing when no program of the run used
 * its hub's lights. `running`: as with the programs still at work (step by step).
 */
export function HubFaces({
  runs,
  time,
  running = false,
  quiet = false,
}: {
  runs: readonly SimResult[];
  time: number;
  running?: boolean;
  /** The hubs only, no words: for a view that says all it has to itself (Watch how to pass). */
  quiet?: boolean;
}) {
  const words = useWords();
  if (!runs.some((run) => run.hub)) return null;
  const endedBy = (run: SimResult) =>
    !running && run.hub != null && run.hub.endedAt !== null && time >= run.hub.endedAt;
  const team = runs.length > 1;
  return (
    <div className="hub-faces" data-testid="hub-faces" aria-hidden={quiet || undefined}>
      {/* One line above them all, so that no hub moves when it comes. */}
      {!quiet && runs.every((run) => !run.hub || endedBy(run)) && (
        <span className="hub-faces-ended" aria-hidden="true">
          {words('steps.ended')}
        </span>
      )}
      <div className="hub-faces-row">
        {runs.map((run, i) => {
          if (!run.hub) return null;
          const name = TEAM[i] ?? String(i + 1);
          const { display, light } = momentAt([], run.events, time);
          const shown = endedBy(run)
            ? words('steps.ended')
            : [display, light].filter(Boolean).join(', ');
          const label = team ? words('hubface.labelOf', { name }) : words('hubface.label');
          return (
            <div
              key={name}
              className="hub-faces-one"
              {...(quiet
                ? {}
                : { role: 'img', 'aria-label': shown ? `${label}: ${shown}` : label })}
              data-robot={team ? name : undefined}
            >
              {team && <span className="hub-faces-name">{name}</span>}
              <HubFace at={hubAt(run.hub, time, running)} />
            </div>
          );
        })}
      </div>
    </div>
  );
}
