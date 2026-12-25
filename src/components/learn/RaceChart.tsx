'use client';

import type { CSSProperties, KeyboardEvent, PointerEvent, RefObject } from 'react';
import { useWords } from '@/hooks/useLocale';
import type { Words } from '@/lib/i18n/words';
import { inUnit, resultOf } from '@/lib/learn/race/flow';
import { BELL, jobOf, type Job, type JobId } from '@/lib/learn/race/jobs';
import { TOP, type Box, type ChartLayout, type Scale } from '@/lib/learn/race/layout';
import type { Place, Plan } from '@/lib/learn/race/plan';
import { RACES } from '@/lib/learn/race/races';
import { chartTime, isBell, isMoment, shown, type Outcome, type Step } from '@/lib/learn/race/run';
import { sceneOf } from '@/lib/learn/race/scenes';
import { RacePicture, RaceScene, RaceSign } from './RacePicture';

/** What the child may do with the boxes now: nothing on the AI's chart. */
export interface ChartHands {
  /** Boxes can be moved, or one chosen to be quicker. */
  readonly edits: boolean;
  /** A box is asked for: which one can't be late? */
  readonly asks: boolean;
  readonly picked: JobId | null;
  /** The number of the place under the box in the air. */
  readonly near: number | null;
  /** The box that shows how, before anything was moved. */
  readonly demo: { readonly job: JobId; readonly how: 'beside' | 'lift' } | null;
  readonly press: (job: JobId) => void;
  readonly down: (event: PointerEvent<HTMLElement>, job: JobId) => void;
  readonly put: (place: number) => void;
  readonly keys: (event: KeyboardEvent<HTMLElement>) => void;
  readonly helpId: string;
}

/** A job of a plan as its box shows it: the look beside other jobs is a bell. */
export const shownJob = (plan: Plan, job: JobId): Job => (isBell(plan, job) ? BELL : jobOf(job));

/** Below this width, px, a box's picture and word are smaller. */
const NARROW = 54;

const px = (n: number) => `${Math.round(n * 10) / 10}px`;

/** What a box says to a screen reader: the job, and how long it takes. */
export function boxLabel(plan: Plan, outcome: Outcome, step: Step, words: Words): string {
  const job = shownJob(plan, step.job);
  const name = words(job.name, job.values);
  if (isMoment(step)) return name;
  const takes = inUnit(outcome.race, step.to - step.from);
  return words(outcome.race === 'lift' ? 'race.boxTo' : 'race.box', {
    name,
    takes: words(takes.key, takes.values),
  });
}

/** What is in a box: its picture, its time, and one word. */
export function BoxFace({
  job,
  time,
  slim,
  narrow = false,
}: {
  readonly job: Job;
  /** The time as a number, or `null` when the box says none. */
  readonly time: string | null;
  readonly slim: boolean;
  readonly narrow?: boolean;
}) {
  const words = useWords();
  return (
    <>
      <span className="race-box-top">
        <RacePicture name={job.picture} height={narrow ? 21 : slim ? 26 : 34} />
        {time !== null && <b>{time}</b>}
      </span>
      <span className="race-box-word">{words(job.word, job.values)}</span>
    </>
  );
}

/** One plan: its place at work, and its flow chart. */
export function RaceChart({
  who,
  plan,
  outcome,
  layout,
  scale,
  height,
  time,
  playing,
  ran,
  deciding,
  hands,
  chart,
}: {
  readonly who: 'me' | 'ai';
  readonly plan: Plan;
  readonly outcome: Outcome;
  readonly layout: ChartLayout;
  readonly scale: Scale;
  readonly height: number;
  readonly time: number;
  readonly playing: boolean;
  /** The plan's last run is over: its result is shown. */
  readonly ran: boolean;
  /** The boxes shown thick at the end. */
  readonly deciding: readonly JobId[];
  readonly hands: ChartHands | null;
  readonly chart?: RefObject<HTMLDivElement | null>;
}) {
  const words = useWords();
  const { race } = outcome;
  const { unit } = RACES[race];
  const live = playing || ran;
  const at = Math.min(time, outcome.end);
  const over = live && time >= outcome.end;
  const now = chartTime(outcome, at);
  const bad = over && (!outcome.ok || (outcome.never && race !== 'lift'));
  // Somebody was missed, or waits for ever: done, and nothing to be green about.
  const good = over && !bad && !outcome.never && outcome.guests.every((each) => each.seen !== null);
  const result = resultOf(outcome);
  const ends = words(result.key, result.values);
  // The lift's result is its two waits, above the chart.
  const says = race === 'lift' ? '' : ends;
  const { middle, endY } = layout;

  const filled = (step: Step) => {
    if (!live || step.never) return 0;
    if (over && !outcome.fault) return 100;
    return Math.max(0, Math.min(1, (now - step.from) / (step.to - step.from || 1))) * 100;
  };

  return (
    <div className="race-flow" ref={chart} style={{ height: px(height) }} onKeyDown={hands?.keys}>
      <svg className="race-wires" aria-hidden="true">
        {layout.wires.map((wire, i) => (
          <g key={i} className={wire.thick ? 'race-wire race-wire-thick' : 'race-wire'}>
            <path d={wire.path} strokeDasharray={wire.dashed ? '1 7' : undefined} />
            {wire.head && (
              <path
                className="race-wire-head"
                d={`M${wire.head.x - 6} ${wire.head.y - 9}h12l-6 9z`}
              />
            )}
          </g>
        ))}
        {layout.loop && (
          <g className="race-wire">
            <path d={layout.loop.path} />
            <path className="race-wire-head" d={`M${layout.loop.x} ${layout.loop.y}l10 -6v12z`} />
          </g>
        )}
      </svg>
      <span
        className="race-pill"
        style={{ left: px(middle), top: px(TOP - 42) }}
        role="img"
        aria-label={words('race.start')}
      >
        <RacePicture name="play" height={18} />
      </span>
      {layout.boxes.map((box) => (
        <ChartBox
          key={box.step.job}
          box={box}
          plan={plan}
          outcome={outcome}
          filled={filled(box.step)}
          decides={deciding.includes(box.step.job)}
          wrong={over && !playing && isWrong(outcome, box.step)}
          stuck={over && box.step.never}
          hands={hands}
          label={boxLabel(plan, outcome, box.step, words)}
        />
      ))}
      <span
        className={`race-pill race-pill-end${bad ? ' race-pill-bad' : good ? ' race-pill-good' : ''}`}
        style={{ left: px(middle), top: px(endY + 16) }}
        role="img"
        aria-label={over ? ends : words('race.finish')}
        data-testid={`race-end-${who}`}
      >
        <RacePicture name={bad ? 'leave' : 'flag'} height={18} />
        {over && !bad && says}
      </span>
      {layout.ticks.map((tick) => (
        <span key={tick.text} className="race-tick" style={{ top: px(tick.y) }} aria-hidden="true">
          {tick.text}
        </span>
      ))}
      {layout.free.map((free) => (
        <span
          key={`${free.x} ${free.y}`}
          className="race-free"
          style={{ left: px(free.x), top: px(free.y) }}
          role="img"
          aria-label={words('race.freeTime', { n: words(`race.unit.${unit}`, { n: free.text }) })}
        >
          <RacePicture name="free" height={20} />
          {free.text}
        </span>
      ))}
      {live &&
        outcome.guests.map((guest) => {
          if (time < guest.from) return null;
          const seen = guest.seen !== null && time >= guest.seen;
          const missed = guest.seen === null && time >= guest.to;
          return (
            <span
              key={guest.from}
              className={`race-guest${seen ? ' race-guest-seen' : missed ? ' race-guest-missed' : ''}`}
              style={{
                top: px(scale(guest.from) - 13),
                height: px(Math.max(26, scale(guest.to) - scale(guest.from) + 26)),
              }}
              aria-hidden="true"
              data-seen={guest.seen !== null}
            >
              <RacePicture name={seen ? 'yes' : missed ? 'no' : 'guest'} height={18} />
            </span>
          );
        })}
      {playing && !over && <span className="race-now" style={{ top: px(scale(now)) }} />}
      {hands?.picked &&
        layout.slots.map((slot, i) => (
          <button
            key={i}
            type="button"
            className={`race-slot${slot.area ? ' race-slot-area' : slot.place.kind === 'in' ? ' race-slot-in' : ''}${hands.near === i ? ' race-slot-near' : ''}`}
            style={{
              left: px(slot.x),
              top: px(slot.y),
              width: px(slot.width),
              height: px(slot.height),
            }}
            data-place={i}
            data-to={placeName(slot.place)}
            aria-label={slotLabel(layout, i, plan, words)}
            onClick={() => hands.put(i)}
          >
            {slot.area ? (
              <RacePicture name={slot.place.kind === 'beside' ? 'side' : 'below'} height={30} />
            ) : (
              <i style={{ top: px(slot.bar) }} />
            )}
          </button>
        ))}
      {hands?.demo && <Demo layout={layout} {...hands.demo} />}
    </div>
  );
}

/** A place in one word, for the browser checks: `level:2`, `beside:1`, `in:0,1,0`. */
const placeName = (place: Place): string =>
  [place.kind, Object.values(place).slice(1).join(',')].filter(Boolean).join(':');

function slotLabel(layout: ChartLayout, i: number, plan: Plan, words: Words): string {
  const { place } = layout.slots[i]!;
  if (place.kind === 'beside') {
    const job = shownJob(plan, plan.levels[place.level]![0]![0]!);
    return words('race.slot.beside', { name: words(job.name, job.values) });
  }
  return words(place.kind === 'in' ? 'race.slot.in' : 'race.slot.level');
}

/** The boxes a run's trouble is about: the fault's, or those that never got their turn. */
const isWrong = (outcome: Outcome, step: Step) =>
  outcome.fault ? outcome.fault.jobs.includes(step.job) : step.never;

function ChartBox({
  box,
  plan,
  outcome,
  filled,
  decides,
  wrong,
  stuck,
  hands,
  label,
}: {
  readonly box: Box;
  readonly plan: Plan;
  readonly outcome: Outcome;
  readonly filled: number;
  readonly decides: boolean;
  readonly wrong: boolean;
  /** Its turn never came: known only once the plan has run. */
  readonly stuck: boolean;
  readonly hands: ChartHands | null;
  readonly label: string;
}) {
  const { step, slim } = box;
  const job = shownJob(plan, step.job);
  const { control } = RACES[outcome.race];
  const choose = control === 'choose';
  const fixed = choose && step.job === 'turn';
  const can = hands !== null && ((hands.edits && !fixed) || (hands.asks && step.job !== 'wait'));
  const picked = hands?.picked === step.job;
  const quick = plan.fast === step.job;
  // The lift's box is a stop: its height is the way to it, and its word the floor.
  const time = outcome.race === 'lift' || isMoment(step) ? null : shown(step.to - step.from);
  const bell = job === BELL;
  const classes = [
    'race-box',
    slim && 'race-box-slim',
    box.width < NARROW && 'race-box-narrow',
    hands?.edits && !fixed && !choose && 'race-box-moves',
    picked && 'race-box-up',
    decides && 'race-box-decides',
    wrong && 'race-box-wrong',
    stuck && 'race-box-never',
  ].filter(Boolean);
  return (
    <button
      type="button"
      className={classes.join(' ')}
      style={
        {
          left: px(box.x),
          top: px(box.y),
          width: px(box.width),
          height: px(box.height),
          '--race-colour': job.colour,
          '--race-part': `${filled.toFixed(1)}%`,
        } as CSSProperties
      }
      disabled={!can}
      aria-label={label}
      aria-pressed={hands ? (choose ? quick : picked) : undefined}
      aria-describedby={hands?.edits && !choose ? hands.helpId : undefined}
      title={label}
      onClick={() => hands?.press(step.job)}
      onPointerDown={(event) => hands?.down(event, step.job)}
      onContextMenu={(event) => event.preventDefault()}
      data-job={step.job}
    >
      {job.needs && <RaceSign need={job.needs} />}
      {choose && !fixed && (hands?.edits || quick) && (
        <RacePicture
          name="bolt"
          height={24}
          className={`race-sign race-bolt${quick ? ' race-bolt-on' : plan.fast === null ? ' race-bolt-calls' : ''}`}
        />
      )}
      <BoxFace job={job} time={bell ? null : time} slim={slim} narrow={box.width < NARROW} />
    </button>
  );
}

/** A hand that shows how a box is moved, until the child has moved one. */
function Demo({
  layout,
  job,
  how,
}: {
  readonly layout: ChartLayout;
  readonly job: JobId;
  readonly how: 'beside' | 'lift';
}) {
  const box = layout.boxes.find((each) => each.step.job === job);
  if (!box) return null;
  return (
    <span
      className={`race-demo race-demo-${how}`}
      style={{ left: px(box.middle - 26), top: px(box.y + box.height - 26) }}
      aria-hidden="true"
    >
      <i />
      <RacePicture name="tap" height={38} />
    </span>
  );
}

/** The two waits of race 5: everybody's average, and the last one's. */
export function RaceWaits({
  outcome,
  known,
}: {
  readonly outcome: Outcome;
  readonly known: boolean;
}) {
  const words = useWords();
  const { average, longest } = outcome.waits!;
  return (
    <p className="race-waits" data-testid="race-waits">
      <span
        title={words('race.wait.everybody')}
        role="img"
        aria-label={
          known ? words('race.wait.average', { n: shown(average) }) : words('race.wait.everybody')
        }
      >
        <RacePicture name="everybody" height={30} />
        <span className="race-wait-words">
          <b>{known ? shown(average) : '–'}</b>
          <small>{words('race.wait.everybody')}</small>
        </span>
      </span>
      <span
        title={words('race.wait.last')}
        role="img"
        aria-label={
          !known
            ? words('race.wait.last')
            : longest === null
              ? words('race.wait.never')
              : words('race.wait.longest', { n: shown(longest) })
        }
        className={known && longest === null ? 'race-wait-never' : undefined}
      >
        <RacePicture name="last" height={30} />
        <span className="race-wait-words">
          <b>{!known ? '–' : longest === null ? '∞' : shown(longest)}</b>
          <small>{words('race.wait.last')}</small>
        </span>
      </span>
    </p>
  );
}

/** The place above a plan: at rest before its first run. */
export function RacePlace({
  who,
  outcome,
  time,
  live,
}: {
  readonly who: 'me' | 'ai';
  readonly outcome: Outcome;
  readonly time: number;
  readonly live: boolean;
}) {
  const words = useWords();
  return (
    <div className="race-place">
      <RaceScene
        svg={sceneOf(outcome, live ? time : -1)}
        label={words(who === 'me' ? 'race.scene.me' : 'race.scene.ai')}
      />
    </div>
  );
}
