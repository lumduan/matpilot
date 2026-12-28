'use client';

/**
 * Step by step (ADR 0028, step 18c): under the 3D view in place of Run and the other buttons
 * while a child goes through a run block by block. Back and Next, Play to the end, Done, a slider
 * over the steps, what the step's block is doing, and the values as it starts (D3 B).
 */
import type { ReactNode } from 'react';
import { Icon } from '@/components/Icon';
import { useWords } from '@/hooks/useLocale';

export interface StepValueRow {
  readonly label: string;
  readonly value: string;
  /** The hub's face at that moment, before the words (src/components/HubFace.tsx). */
  readonly picture?: ReactNode;
  /** The picture says it all: the words are for a screen reader. */
  readonly wordsHidden?: boolean;
  /** It changed since the step before: shown in bold. */
  readonly changed?: boolean;
}

export function StepBar({
  index,
  total,
  timeMs,
  words,
  also,
  ending,
  cut,
  values,
  onGo,
  onEnd,
  onDone,
  extra,
}: {
  index: number;
  total: number;
  timeMs: number;
  /** What the step's block is: "move ↑ for 100 mm". */
  words: string;
  /** The other parts running at that moment, in words ("place 2: open the claw"). */
  also: readonly string[];
  /** How the run ended, at its last step. */
  ending: string | null;
  /** The run had more steps than are kept. */
  cut: boolean;
  values: readonly StepValueRow[];
  /** To step `to`, played from here when it is later. */
  onGo: (to: number) => void;
  onEnd: () => void;
  onDone: () => void;
  /** More buttons, after Done (the Python view's). */
  extra?: ReactNode;
}) {
  const say = useWords();
  const last = total - 1;
  return (
    <section className="learn-stepbar" aria-label={say('level.steps')} data-testid="learn-stepbar">
      <div className="learn-step-now">
        <p className="learn-step-count" data-testid="learn-step-count">
          {say('steps.count', { n: index + 1, of: total, s: (timeMs / 1000).toFixed(2) })}
        </p>
        <p className="learn-step-words" aria-live="polite" data-testid="learn-step-words">
          {words}
          {also.length > 0 && (
            <span className="learn-step-also">
              {' '}
              · {say('steps.also', { list: also.join('; ') })}
            </span>
          )}
        </p>
        {ending && (
          <p className="learn-step-ending" data-testid="learn-step-ending">
            {ending}
          </p>
        )}
      </div>
      <input
        type="range"
        className="learn-step-slider"
        min={0}
        max={last}
        value={index}
        onChange={(event) => onGo(Number(event.target.value))}
        aria-label={say('steps.which')}
        aria-valuetext={say('steps.of', { n: index + 1, of: total })}
        data-testid="learn-step-slider"
      />
      <div className="learn-step-buttons">
        <button
          type="button"
          className="button"
          disabled={index <= 0}
          onClick={() => onGo(index - 1)}
          data-testid="learn-step-back"
        >
          <Icon name="back" /> {say('steps.back')}
        </button>
        <button
          type="button"
          className="button button-primary"
          disabled={index >= last}
          onClick={() => onGo(index + 1)}
          data-testid="learn-step-next"
        >
          {say('steps.next')} <Icon name="play" />
        </button>
        <button
          type="button"
          className="button"
          disabled={index >= last}
          onClick={onEnd}
          data-testid="learn-step-end"
        >
          {say('steps.toEnd')}
        </button>
        <button type="button" className="button" onClick={onDone} data-testid="learn-step-done">
          {say('steps.done')}
        </button>
        {extra}
      </div>
      <p className="field-hint learn-step-hint">
        {say('steps.hint')}
        {cut && ` ${say('steps.cut')}`}
      </p>
      {/* Under the buttons on a phone; on a wide screen the level's column shows them. */}
      <StepValues values={values} className="learn-step-values-bar" />
    </section>
  );
}

/**
 * The values as the step's block starts (D3 B): in the step bar on a phone, and beside the
 * level's story on a wide screen, as the mockup had them, so the 3D view keeps its room.
 */
export function StepValues({
  values,
  className,
  heading = false,
}: {
  values: readonly StepValueRow[];
  className: string;
  heading?: boolean;
}) {
  const say = useWords();
  return (
    <div className={`learn-step-values-box ${className}`}>
      {heading && <h2 className="learn-step-values-title">{say('steps.atThis')}</h2>}
      <dl className="learn-step-values" data-testid={heading ? 'learn-step-values' : undefined}>
        {values.map((row) => (
          <div key={row.label} className={row.changed ? 'learn-step-changed' : undefined}>
            <dt>{row.label}</dt>
            <dd>
              {row.picture}
              {row.wordsHidden ? <span className="visually-hidden">{row.value}</span> : row.value}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
