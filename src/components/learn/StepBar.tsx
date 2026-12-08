'use client';

/**
 * Step by step (ADR 0028, step 18c): under the 3D view in place of Run and the other buttons
 * while a child goes through a run block by block. Back and Next, Play to the end, Done, a slider
 * over the steps, what the step's block is doing, and the values as it starts (D3 B).
 */
import type { ReactNode } from 'react';
import { Icon } from '@/components/Icon';

export interface StepValueRow {
  readonly label: string;
  readonly value: string;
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
  const last = total - 1;
  return (
    <section className="learn-stepbar" aria-label="Step by step" data-testid="learn-stepbar">
      <div className="learn-step-now">
        <p className="learn-step-count" data-testid="learn-step-count">
          Step {index + 1} of {total} · {(timeMs / 1000).toFixed(2)} s
        </p>
        <p className="learn-step-words" aria-live="polite" data-testid="learn-step-words">
          {words}
          {also.length > 0 && (
            <span className="learn-step-also"> · also running: {also.join('; ')}</span>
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
        aria-label="Which step"
        aria-valuetext={`Step ${index + 1} of ${total}`}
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
          <Icon name="back" /> Back
        </button>
        <button
          type="button"
          className="button button-primary"
          disabled={index >= last}
          onClick={() => onGo(index + 1)}
          data-testid="learn-step-next"
        >
          Next <Icon name="play" />
        </button>
        <button
          type="button"
          className="button"
          disabled={index >= last}
          onClick={onEnd}
          data-testid="learn-step-end"
        >
          Play to the end
        </button>
        <button type="button" className="button" onClick={onDone} data-testid="learn-step-done">
          Done
        </button>
        {extra}
      </div>
      <p className="field-hint learn-step-hint">
        Tap a block to go to the next time it runs. ← and → step too.
        {cut && ' This run is long: only its first steps are kept.'}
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
  return (
    <div className={`learn-step-values-box ${className}`}>
      {heading && <h2 className="learn-step-values-title">At this step</h2>}
      <dl className="learn-step-values" data-testid={heading ? 'learn-step-values' : undefined}>
        {values.map((row) => (
          <div key={row.label} className={row.changed ? 'learn-step-changed' : undefined}>
            <dt>{row.label}</dt>
            <dd>{row.value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
