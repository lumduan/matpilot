'use client';

import { Icon } from '@/components/Icon';
import { useWords } from '@/hooks/useLocale';
import { LOAD_LIMITS, readLoad, type BalanceNote as Note, type Load } from '@/lib/ldraw/balance';
import { NumberField } from './NumberField';

/** A load as typed: each box may still be empty. */
export interface LoadDraft {
  readonly grams: number | null;
  readonly aheadMm: number | null;
  readonly upMm: number | null;
  readonly leftMm: number | null;
}

export const NO_LOAD: LoadDraft = { grams: null, aheadMm: null, upMm: null, leftMm: null };

/** The boxes for a load the robot keeps. */
export const draftOf = (load: Load | undefined): LoadDraft => (load ? { ...load } : NO_LOAD);

/** The load the boxes say, or `null` while one is empty (left or right may be) or out of range. */
export const loadOf = (draft: LoadDraft): Load | null =>
  readLoad({ ...draft, leftMm: draft.leftMm ?? 0 });

/**
 * The LEGO model dialog's balance line (ADR 0020, 2026-12-03, and "Tipping with a load",
 * 2026-12-18): where the robot's weight is and what it stands on, what tips it when it stops,
 * starts and turns against its drive base's own rates (src/lib/ldraw/balance.ts), what helps, and
 * the load it carries, typed in here.
 */
export function BalanceNote({
  note,
  draft,
  onDraft,
}: {
  note: Note;
  draft: LoadDraft;
  onDraft: (draft: LoadDraft) => void;
}) {
  const words = useWords();
  const set = (change: Partial<LoadDraft>) => onDraft({ ...draft, ...change });
  const range = (limits: { min: number; max: number }, unit: string, value: number | null) =>
    value !== null && (value < limits.min || value > limits.max)
      ? words('robots.problem.range', { min: limits.min, max: limits.max, unit })
      : undefined;
  const mm = words('robots.unit.mm');
  const typed = Object.values(draft).some((value) => value !== null);
  const missing =
    typed &&
    loadOf(draft) === null &&
    (draft.grams === null || draft.aheadMm === null || draft.upMm === null);
  return (
    <li
      className="model-balance"
      data-testid="model-balance"
      data-result={note.warn ? 'warn' : 'ok'}
      data-load={loadOf(draft) ? 'yes' : 'no'}
    >
      <div className={note.warn ? 'model-balance-warn' : undefined}>
        <p className="model-balance-text">
          <strong>{note.warn ? words('model.balanceWarn') : words('model.balance')}</strong>{' '}
          {note.text}
        </p>
        {note.lines.length > 0 && (
          <ul className="model-balance-lines">
            {note.lines.map((line) => (
              <li
                key={line.kind}
                className={line.warn ? 'model-balance-line-warn' : undefined}
                data-testid={`model-balance-${line.kind}`}
                data-result={line.warn ? 'warn' : 'ok'}
              >
                {line.warn && line.kind !== 'help' && <Icon name="warning" />}
                <span>{line.text}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
      <fieldset className="model-load" data-testid="model-load">
        <legend>{words('model.load')}</legend>
        <p className="field-hint">{words('model.loadHint')}</p>
        <div className="model-load-fields">
          <NumberField
            label={words('model.loadMass')}
            unit={words('robots.unit.g')}
            value={draft.grams}
            optional
            onChange={(grams) => set({ grams })}
            problem={range(LOAD_LIMITS.grams, words('robots.unit.g'), draft.grams)}
            testId="model-load-grams"
          />
          <NumberField
            label={words('model.loadAhead')}
            unit={mm}
            value={draft.aheadMm}
            optional
            onChange={(aheadMm) => set({ aheadMm })}
            problem={range(LOAD_LIMITS.aheadMm, mm, draft.aheadMm)}
            testId="model-load-ahead"
          />
          <NumberField
            label={words('model.loadUp')}
            unit={mm}
            value={draft.upMm}
            optional
            onChange={(upMm) => set({ upMm })}
            problem={range(LOAD_LIMITS.upMm, mm, draft.upMm)}
            testId="model-load-up"
          />
          <NumberField
            label={words('model.loadLeft')}
            unit={mm}
            value={draft.leftMm}
            optional
            onChange={(leftMm) => set({ leftMm })}
            problem={range(LOAD_LIMITS.leftMm, mm, draft.leftMm)}
            testId="model-load-left"
          />
        </div>
        <div className="model-load-foot">
          {missing && (
            <p className="field-hint" data-testid="model-load-missing">
              {words('model.loadMissing')}
            </p>
          )}
          <button
            type="button"
            className="button button-small"
            onClick={() => onDraft(NO_LOAD)}
            disabled={!typed}
            data-testid="model-load-clear"
          >
            {words('model.loadClear')}
          </button>
        </div>
      </fieldset>
    </li>
  );
}
