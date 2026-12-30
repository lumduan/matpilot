'use client';

/**
 * The robot's hub drawn small: its 5 × 5 lights and its round button as the program shows them at a
 * moment of a run (src/lib/sim/hub-lights.ts). It is the picture of the real hub that the blocks'
 * help pictures and port pickers have too (src/lib/hub/picture.ts), so a child who has seen one
 * knows the other.
 *
 * `HubFaces` lays one in a corner of a run's view, over it, when the program used its hub's lights;
 * in a team, one a robot. It only shows: a tap goes to the view under it.
 */
import { useWords } from '@/hooks/useLocale';
import { buttonColour } from '@/lib/hub/button';
import { LIGHTS_SIDE, lightShare, LIT_COLOUR } from '@/lib/hub/lights';
import { HUB_PICTURE, hubPlaces } from '@/lib/hub/picture';
import { hubAt, type HubMoment } from '@/lib/sim/hub-lights';
import type { SimResult } from '@/lib/sim/runner';
import { momentAt } from '@/lib/sim/stepping';

const HEIGHT = 84;
const HUB = hubPlaces(0, 0, HEIGHT);
/** The 5 × 5 lights alone, with a little of the lid round them. */
const LIGHTS_BOX = [
  HUB.light(0, 0).x - HUB.across * 0.65,
  HUB.light(0, 0).y - HUB.down * 0.65,
  HUB.across * (LIGHTS_SIDE + 0.3),
  HUB.down * (LIGHTS_SIDE + 0.3),
].join(' ');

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
      viewBox={lightsOnly ? LIGHTS_BOX : `0 0 ${HUB.width} ${HEIGHT}`}
      aria-hidden="true"
      data-testid="hub-face"
      data-lights={at.lights.join(' ')}
      data-button={at.button ?? ''}
    >
      <image href={HUB_PICTURE} width={HUB.width} height={HEIGHT} />
      {at.lights.map((percent, index) => {
        const { x, y } = HUB.light(Math.floor(index / LIGHTS_SIDE), index % LIGHTS_SIDE);
        return (
          <rect
            key={index}
            x={x - HUB.lightWidth / 2}
            y={y - HUB.lightHeight / 2}
            width={HUB.lightWidth}
            height={HUB.lightHeight}
            rx="1.2"
            className="hub-face-light"
            style={percent > 0 ? { fill: LIT_COLOUR, opacity: lightShare(percent) } : undefined}
          />
        );
      })}
      {colour && (
        <circle cx={HUB.button.x} cy={HUB.button.y} r="10.5" fill={colour} opacity="0.35" />
      )}
      <circle
        cx={HUB.button.x}
        cy={HUB.button.y}
        r={HUB.button.r}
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
