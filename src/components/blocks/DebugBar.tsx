'use client';

/**
 * Debug on the real hub (ADR 0036): the bar under the device bar while a debug run goes, and after
 * it until Close. It says where the program is ("Paused before: move ↑ 100 mm"), what the motors do
 * while it is paused, and the values the hub reported; Next, Continue or Pause, and Stop. The
 * blocks themselves light up through the editor (BlocksApp, `showSteps`).
 */
import { Icon } from '@/components/Icon';
import { useWords } from '@/hooks/useLocale';
import type { HubDebugCopy } from '@/lib/debug/copy';
import type { DebugValue } from '@/lib/debug/lines';
import type { DebugSnapshot } from '@/lib/debug/session';
import { colourOf, debugRows, type DebugRow } from '@/lib/debug/values';
import type { Words } from '@/lib/i18n/words';

/** A value in words: a colour by its name, true and false, nothing; a number as it is. */
function valueText(value: DebugValue, words: Words): string {
  if (value === null) return words('debug.nothing');
  if (value === true) return words('debug.true');
  if (value === false) return words('debug.false');
  const colour = colourOf(value);
  if (colour) return words(`debug.colour.${colour}`);
  return String(value);
}

function rowLabel(row: DebugRow, words: Words): string {
  if (row.kind === 'variable') {
    return row.tab ? words('debug.nameInTab', { name: row.name, tab: row.tab }) : row.name;
  }
  return words(`debug.sensor.${row.sensor.reading}`, { port: row.sensor.port });
}

function rowValue(row: DebugRow, words: Words): string {
  const text = valueText(row.value, words);
  if (row.kind !== 'sensor' || typeof row.value !== 'number') return text;
  const unit = { reflection: '%', color: '', distance: 'mm', force: 'N' }[row.sensor.reading];
  return unit ? `${text} ${unit}` : text;
}

export function DebugBar({
  debug,
  copy,
  sending,
  error,
  blockText,
  onNext,
  onContinue,
  onStop,
  onClose,
}: {
  debug: DebugSnapshot;
  copy: HubDebugCopy;
  /** The copy is still being compiled or sent. */
  sending: boolean;
  /** The error that ended the program, in words, if one did (src/lib/blocks/why-stopped.ts). */
  error: string | null;
  /** A step's block in words, with its tab when the program has several. */
  blockText: (step: number) => string;
  onNext: () => void;
  onContinue: () => void;
  onStop: () => void;
  onClose: () => void;
}) {
  const words = useWords();
  const { phase, step } = debug;
  const block = step === null ? '' : blockText(step);
  const ended = phase === 'ended';
  let state: string;
  if (phase === 'paused') state = words('debug.pausedAt', { block });
  else if (phase === 'stepping' && step !== null) state = words('debug.stepping', { block });
  else if (phase === 'running') {
    state = step === null ? words('debug.runningStart') : words('debug.running', { block });
  } else if (ended) {
    state =
      debug.end === 'finished' && error ? error : words(`debug.ended.${debug.end ?? 'finished'}`);
  } else state = sending ? words('debug.sending') : words('debug.waiting');
  const rows = debugRows(debug, copy);
  // By the name the child gave it in “set up”; one known by its port alone, by what it is.
  const skipped = copy.skipped.map((sensor) =>
    words('debug.sensorName', {
      port: sensor.port,
      name: sensor.own ?? words(`debug.sensorKind.${sensor.kind}`),
    }),
  );
  const hint = [
    words('debug.slower'),
    words('debug.hubButton'),
    ...(copy.runsTasks ? [words('debug.parts')] : []),
    ...(copy.runsTasks && copy.sensors.length > 0 ? [words('debug.noSensors')] : []),
    ...(skipped.length > 0 ? [words('debug.skipped', { list: skipped.join(', ') })] : []),
  ].join(' ');
  return (
    <section
      className="debug-bar"
      aria-label={words('debug.title')}
      data-testid="debug-bar"
      data-phase={phase}
    >
      <div className="debug-now">
        <p className="debug-state" aria-live="polite" data-testid="debug-state">
          <Icon name="bug" /> {state}
        </p>
        {ended && step !== null && !(debug.end === 'finished' && error) && (
          <p className="debug-last" data-testid="debug-last">
            {words('debug.lastBlock', { block })}
          </p>
        )}
        {phase === 'paused' && (
          <p className="debug-held" data-testid="debug-held">
            {words('debug.held')}
          </p>
        )}
        {phase === 'paused' && debug.moved && (
          <p className="debug-moved" role="status" data-testid="debug-moved">
            {words('debug.moved')}
          </p>
        )}
      </div>
      <div className="debug-buttons">
        {phase === 'running' ? (
          <button
            type="button"
            className="button button-small debug-button"
            onClick={onNext}
            title={words('debug.pauseTitle')}
            data-testid="debug-pause"
          >
            <Icon name="pause" /> {words('debug.pause')}
          </button>
        ) : (
          <button
            type="button"
            className="button button-small button-primary debug-button"
            onClick={onNext}
            disabled={phase !== 'paused'}
            title={words('debug.nextTitle')}
            data-testid="debug-next"
          >
            <Icon name="next" /> {words('debug.next')}
          </button>
        )}
        <button
          type="button"
          className="button button-small debug-button"
          onClick={onContinue}
          disabled={phase !== 'paused' && phase !== 'stepping'}
          title={words('debug.continueTitle')}
          data-testid="debug-continue"
        >
          <Icon name="play" /> {words('debug.continue')}
        </button>
        {ended ? (
          <button
            type="button"
            className="button button-small debug-button"
            onClick={onClose}
            data-testid="debug-close"
          >
            {words('debug.close')}
          </button>
        ) : (
          <button
            type="button"
            className="button button-small button-stop debug-button"
            onClick={onStop}
            data-testid="debug-stop"
          >
            <Icon name="stop" /> {words('blocks.stop')}
          </button>
        )}
      </div>
      <div className="debug-values-box">
        <h2 className="debug-values-title">{words('debug.values')}</h2>
        {rows.length > 0 ? (
          <dl className="debug-values" data-testid="debug-values">
            {rows.map((row) => (
              <div key={row.key} className={row.changed ? 'debug-changed' : undefined}>
                <dt>{rowLabel(row, words)}</dt>
                <dd>
                  {rowValue(row, words)}
                  {row.changed && (
                    <span className="debug-changed-word">{words('debug.changed')}</span>
                  )}
                </dd>
              </div>
            ))}
          </dl>
        ) : (
          <p className="muted debug-novalues">{words('debug.noValues')}</p>
        )}
      </div>
      {/* What to know: in full on a wide screen; folded on a phone, so the blocks keep room. */}
      <p className="field-hint debug-hint debug-hint-wide" data-testid="debug-hint">
        {hint}
      </p>
      <details className="debug-hint debug-hint-narrow">
        <summary>{words('debug.more')}</summary>
        <p className="field-hint">{hint}</p>
      </details>
    </section>
  );
}
