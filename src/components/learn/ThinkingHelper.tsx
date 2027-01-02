'use client';

import { useEffect, useId, useRef, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { Icon, type IconName } from '@/components/Icon';
import { useCoach } from '@/hooks/useCoach';
import { useWords } from '@/hooks/useLocale';
import type { WordKey } from '@/lib/i18n/words';
import type { LookAnswer } from '@/lib/learn/coach/look';
import { fill, type AnswerKey, type Line } from '@/lib/learn/coach/talk';
import { canTell, toldOf } from '@/lib/learn/coach/tell';
import { ONE_COLUMN } from '@/lib/learn/in-view';
import { MAX_REASON_LENGTH } from '@/lib/learn/progress';
import { HelpTile } from './HelpTile';

/** Under this width the robot is above what the helper says, not beside it (globals.css). */
const LESS_MOTION = '(prefers-reduced-motion: reduce)';

/**
 * Each thing to press has a colour and a picture of its own (the maintainer's ask of 2026-12-28).
 * No answer about the mat is green or red: that would say which one is right.
 */
type Tint = 'blue' | 'purple' | 'orange' | 'teal' | 'grey' | 'pink' | 'green';
interface Look {
  readonly tint: Tint;
  readonly icon: IconName;
}
const SEEN: Readonly<Record<LookAnswer, Look>> = {
  ahead: { tint: 'blue', icon: 'placeAhead' },
  left: { tint: 'purple', icon: 'placeLeft' },
  right: { tint: 'orange', icon: 'placeRight' },
  behind: { tint: 'teal', icon: 'placeBehind' },
  here: { tint: 'grey', icon: 'placeHere' },
  short: { tint: 'blue', icon: 'reachShort' },
  level: { tint: 'purple', icon: 'reachLevel' },
  past: { tint: 'orange', icon: 'reachPast' },
};
const WAYS: Readonly<Record<'more' | 'got' | 'differ', Look>> = {
  more: { tint: 'blue', icon: 'think' },
  got: { tint: 'green', icon: 'pencil' },
  differ: { tint: 'orange', icon: 'person' },
};

/**
 * The thinking helper (ADR 0039, step 26a), under a level's hints: a button that is always there,
 * what the helper is, and its conversation, one question at a time. What it can say is a fixed
 * list (src/lib/learn/coach/talk.ts); it points at a block and at a moment of the child's own run,
 * and never says what to change.
 *
 * What the child expects of the next run is asked beside Run, in `beside`: on a phone Run is far
 * from the hints. src/components/learn/LevelPlayer.tsx loads this file only on the levels that
 * have the helper.
 */
export default function ThinkingHelper({
  level,
  course,
  run,
  editor,
  passed,
  stepping,
  onMoment,
  folded,
  tile = false,
  beside,
  reason,
  onReason,
  onTold,
  onAskAi,
}: Parameters<typeof useCoach>[0] & {
  /** Step by step is open: its own block glows. */
  readonly stepping: boolean;
  /** A phone's page: only the newest answer and what follows it, so the robot stays in view above. */
  readonly folded: boolean;
  /** One of the level's help tiles (./HelpTile.tsx), the conversation under them. */
  readonly tile?: boolean;
  /** The place beside Run. */
  readonly beside: HTMLElement | null;
  /** Why the program works, in the child's own words, as it is kept. */
  readonly reason: string;
  readonly onReason: (reason: string) => void;
  /** What the child found so far, in their own voice (src/lib/learn/coach/tell.ts). */
  readonly onTold: (told: string) => void;
  /** Opens Ask your own AI, with that in it. */
  readonly onAskAi: () => void;
}) {
  const words = useWords();
  const coach = useCoach({ level, course, run, editor, passed, onMoment });
  const { off, talk, choices, blocks, marked, tell } = coach;
  const id = useId();
  /** The greyed button was pressed: why it waits is said, for a finger that has no tooltip. */
  const [why, setWhy] = useState(false);
  const [what, setWhat] = useState(false);
  /** Everything that was said, on a phone: the child asked to see it. */
  const [whole, setWhole] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const controls = useRef<HTMLDivElement>(null);

  // The block being talked about glows, as Step by step's does; its number and words are said too.
  const { showSteps } = editor;
  useEffect(() => {
    if (!marked || stepping) return;
    showSteps([{ blockId: marked, current: true }]);
    return () => showSteps(null);
  }, [marked, stepping, showSteps]);

  // After each step the focus goes to the first thing to press, unless the child is elsewhere,
  // and what is new comes into view: with as much of the robot over it as the window holds.
  const said = talk?.lines.length ?? 0;
  // That the program was changed is news to nobody: on a phone the child is at the blocks, far below.
  const byChange = talk?.lines.at(-1)?.key === 'changed';
  useEffect(() => {
    if (said === 0) return;
    const under = window.matchMedia?.(ONE_COLUMN).matches;
    if (under && byChange) return;
    const at = document.activeElement;
    if (at === null || at === document.body || panel.current?.contains(at)) {
      const first = controls.current?.querySelector<HTMLElement>('button') ?? panel.current;
      first?.focus({ preventScroll: true });
    }
    const behavior = window.matchMedia?.(LESS_MOTION).matches ? 'auto' : 'smooth';
    // A conversation longer than there is room for shows its end: what is new, and the answers.
    const box = panel.current;
    const room = Math.min(window.innerHeight, box?.closest('.learn-brief')?.clientHeight ?? 0);
    const block = under || (box && box.offsetHeight > room) ? 'end' : 'nearest';
    // On a phone the way to their own AI, the same in every step, waits just below: more robot.
    (under ? controls.current : box)?.scrollIntoView({ block, behavior });
  }, [said, byChange]);

  // Kept for this run by the page, so that Ask your own AI has it after the helper is closed too.
  const told = talk ? toldOf(talk, words, blocks) : '';
  useEffect(() => {
    if (told !== '') onTold(told);
  }, [told, onTold]);
  const [tooSoon, setTooSoon] = useState(false);

  const close = () => {
    setWhole(false);
    setTooSoon(false);
    coach.close();
    if (!stepping) run.seek(run.end);
    button.current?.focus();
  };
  const ask = () => {
    setWhy(off !== null);
    if (off !== null) return;
    if (talk) panel.current?.focus();
    else {
      // So that the focus follows the conversation, wherever the browser left it (Safari does
      // not focus a pressed button).
      button.current?.blur();
      coach.ask();
    }
  };
  const lineOf = (line: Line) => fill(line, words, blocks);
  const answer = (key: AnswerKey, block?: string) =>
    lineOf({ by: 'child', key, ...(block === undefined ? {} : { block }) });
  const before =
    folded && !whole
      ? Math.max(0, talk?.lines.map((line) => line.by).lastIndexOf('child') ?? 0)
      : 0;
  const over = talk?.stage === 'end' || talk?.stage === 'over';

  return (
    <div className="coach" data-testid="coach" data-time={Math.round(run.time)}>
      <div className="coach-row">
        {tile ? (
          <HelpTile
            ref={button}
            icon="think"
            word={words('help.think')}
            name={off ? `${words('coach.ask')}: ${words(off)}` : words('coach.ask')}
            tone="think"
            off={off !== null}
            onPress={ask}
            testId="coach-ask"
          />
        ) : (
          <button
            ref={button}
            type="button"
            className="button button-small coach-ask"
            aria-disabled={off !== null}
            aria-describedby={off ? `${id}-off` : undefined}
            title={off ? words(off) : undefined}
            onClick={ask}
            data-testid="coach-ask"
          >
            <Icon name="think" /> {words('coach.ask')}
          </button>
        )}
        <button
          type="button"
          className="link-button coach-what-button"
          aria-expanded={what}
          aria-controls={`${id}-what`}
          onClick={() => setWhat((was) => !was)}
          data-testid="coach-what"
        >
          {words('coach.what')}
        </button>
      </div>
      <span id={`${id}-off`} hidden>
        {off && words(off)}
      </span>
      <p className="coach-off" role="status" data-testid="coach-off">
        {why && off && words(off)}
      </p>
      <div id={`${id}-what`} className="coach-what" hidden={!what} data-testid="coach-what-text">
        <p>{words('coach.what.1')}</p>
        <p>{words('coach.what.2')}</p>
        <p>{words('coach.what.3')}</p>
      </div>

      <div
        ref={panel}
        className={talk ? 'coach-talk' : undefined}
        role={talk ? 'group' : undefined}
        aria-label={talk ? words('coach.name') : undefined}
        tabIndex={-1}
        data-testid="coach-talk"
        data-stage={talk?.stage ?? 'closed'}
      >
        {talk && (
          <div className="coach-head">
            <h2>{words('coach.name')}</h2>
            {before > 0 && (
              <button
                type="button"
                className="link-button coach-before"
                onClick={() => {
                  setWhole(true);
                  panel.current?.focus({ preventScroll: true });
                }}
                data-testid="coach-before"
              >
                {words('coach.before')}
              </button>
            )}
            <button
              type="button"
              className="button button-small coach-close"
              onClick={close}
              aria-label={words('coach.close')}
              title={words('coach.close')}
              data-testid="coach-close"
            >
              ✕
            </button>
          </div>
        )}
        {/* Always in the page, so that a screen reader reads each new line as it comes. */}
        <div role="log" aria-live="polite" className="coach-lines" data-testid="coach-lines">
          {talk?.lines.map((line, index) => (
            <p
              key={index}
              className={`coach-line coach-line-${line.by}`}
              data-line={line.key}
              data-by={line.by}
              hidden={index < before}
            >
              {line.by === 'child' && <span className="coach-you">{words('coach.you')} </span>}
              {lineOf(line)}
            </p>
          ))}
        </div>
        {talk && choices && (
          <div ref={controls} key={said} className="coach-choices">
            {choices.blocks && (
              <div className="coach-blocks">
                {talk.order.map((block) => (
                  <button
                    key={block}
                    type="button"
                    className="button coach-choice coach-block"
                    // As the block itself: its own colour, which white reads on (blocks/colours.ts).
                    style={{ '--block': editor.blockColour(block) ?? undefined } as CSSProperties}
                    onClick={() => tell({ do: 'answer', block })}
                    data-testid="coach-block"
                  >
                    {answer('block', block)}
                  </button>
                ))}
                <button
                  type="button"
                  className="button coach-choice tinted"
                  data-tint="grey"
                  onClick={() => tell({ do: 'answer', block: null })}
                  data-testid="coach-unsure"
                >
                  {answer('unsure')}
                </button>
              </div>
            )}
            {choices.look.length > 0 && (
              <div className="coach-sides">
                {choices.look.map((side) => (
                  <button
                    key={side}
                    type="button"
                    className="button coach-choice tinted"
                    data-tint={SEEN[side].tint}
                    onClick={() => coach.look(side)}
                    data-testid={`coach-look-${side}`}
                  >
                    <Icon name={SEEN[side].icon} /> {answer(side)}
                  </button>
                ))}
              </div>
            )}
            {(choices.on.length > 0 || over) && (
              <div className="coach-on">
                {choices.on.map((way) => (
                  <button
                    key={way}
                    type="button"
                    className="button button-small coach-choice tinted"
                    data-tint={WAYS[way].tint}
                    onClick={() => tell({ do: way })}
                    data-testid={`coach-${way}`}
                  >
                    <Icon name={WAYS[way].icon} /> {answer(way)}
                  </button>
                ))}
                {talk.place && !over && (
                  <button
                    type="button"
                    className="button button-small coach-choice tinted"
                    data-tint="teal"
                    onClick={() => {
                      coach.showAgain();
                      beside?.closest('.learn-stage')?.scrollIntoView({ block: 'nearest' });
                    }}
                    data-testid="coach-show"
                  >
                    <Icon name="eye" /> {words('coach.show')}
                  </button>
                )}
                {over && (
                  <button
                    type="button"
                    className="button button-small coach-choice"
                    onClick={close}
                    data-testid="coach-done"
                  >
                    {words('coach.close')}
                  </button>
                )}
              </div>
            )}
          </div>
        )}
        {/* A child who sees what is wrong and cannot say it takes what they found to an AI of
            their own, in words they can change (the maintainer's ask of 2026-12-28). */}
        {talk && (
          <div className="coach-to-ai">
            <button
              type="button"
              className="button button-small coach-choice tinted"
              data-tint="pink"
              aria-disabled={!canTell(talk)}
              aria-describedby={canTell(talk) ? undefined : `${id}-soon`}
              title={canTell(talk) ? undefined : words('coach.toAi.off')}
              onClick={() => {
                setTooSoon(!canTell(talk));
                if (canTell(talk)) onAskAi();
              }}
              data-testid="coach-to-ai"
            >
              <Icon name="ask" /> {words('coach.toAi')}
            </button>
            <span id={`${id}-soon`} hidden>
              {words('coach.toAi.off')}
            </span>
            <p className="coach-off" role="status" data-testid="coach-to-ai-off">
              {tooSoon && !canTell(talk) && words('coach.toAi.off')}
            </p>
          </div>
        )}
      </div>

      <Reason ask={coach.askWhy} text={reason} onText={onReason} />

      {beside &&
        createPortal(
          <>
            {coach.expects && (
              <div className="coach-expects" role="group" aria-labelledby={`${id}-expects`}>
                <p id={`${id}-expects`}>{words('coach.expect.ask')}</p>
                <div className="coach-on">
                  {([true, false] as const).map((passes) => (
                    <button
                      key={String(passes)}
                      type="button"
                      className="button button-small learn-choice coach-choice"
                      aria-pressed={coach.expects!.passes === passes}
                      onClick={() => coach.expects!.say(passes)}
                      data-testid={passes ? 'coach-expects-yes' : 'coach-expects-no'}
                    >
                      {words(passes ? 'coach.expect.yes' : 'coach.expect.no')}
                    </button>
                  ))}
                </div>
              </div>
            )}
            <p className="coach-expected" role="status" data-testid="coach-expected">
              {coach.asExpected !== null &&
                words(coach.asExpected ? 'coach.expect.right' : 'coach.expect.wrong')}
            </p>
          </>,
          beside,
        )}
    </div>
  );
}

/**
 * Why it works, in the child's own words: asked after a pass that came after help, and there to
 * read again on another day. Kept with the learner's progress as it is typed.
 */
function Reason({
  ask,
  text,
  onText,
}: {
  readonly ask: boolean;
  readonly text: string;
  readonly onText: (text: string) => void;
}) {
  const words = useWords();
  if (!ask && text === '') return null;
  const label: WordKey = ask ? 'coach.why.ask' : 'coach.why.kept';
  const box = (
    <>
      <textarea
        className="field-input coach-why-text"
        rows={3}
        value={text}
        maxLength={MAX_REASON_LENGTH}
        aria-label={words(label)}
        onChange={(event) => onText(event.target.value)}
        data-testid="coach-why"
      />
      <p className="field-hint">{words('coach.why.hint')}</p>
    </>
  );
  return ask ? (
    <div className="coach-why">
      <p>{words(label)}</p>
      {box}
    </div>
  ) : (
    <details className="coach-why" data-testid="coach-why-kept">
      <summary>{words(label)}</summary>
      {box}
    </details>
  );
}
