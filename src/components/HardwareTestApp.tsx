'use client';

import { useState } from 'react';
import { useHardwareTest } from '@/hooks/useHardwareTest';
import { useWords } from '@/hooks/useLocale';
import {
  compatibilityCell,
  currentStepId,
  deriveSteps,
  describeBrowser,
  describeOs,
  liveHintWords,
  summarize,
  type StepResult,
  type StepStatus,
} from '@/lib/hwtest';
import { plainAddress } from '@/lib/compat';
import { sayPhrase, type Phrase } from '@/lib/i18n/phrase';
import type { WordKey } from '@/lib/i18n/words';
import { CannotConnect } from './CompatibilityPanel';
import { ProbeStatus } from './HubPanel';
import { Say } from './Say';

const STEP_BADGES: Record<StepStatus, { text: WordKey; symbol: string; className: string }> = {
  pass: { text: 'status.pass', symbol: '✓', className: 'badge-pass' },
  fail: { text: 'status.fail', symbol: '✗', className: 'badge-fail' },
  waiting: { text: 'status.todo', symbol: '…', className: 'badge-skipped' },
  'answer-needed': { text: 'status.answer', symbol: '?', className: 'badge-warn' },
};

function StepBadge({ status }: { status: StepStatus }) {
  const words = useWords();
  const { text, symbol, className } = STEP_BADGES[status];
  return (
    <span className={`badge ${className}`}>
      <span aria-hidden="true">{symbol}</span> {words(text)}
    </span>
  );
}

/** "3 of 5 steps passed so far." */
function passedKey(complete: boolean, total: number): WordKey {
  if (complete) return total === 1 ? 'hwtest.passed.one' : 'hwtest.passed.many';
  return total === 1 ? 'hwtest.passedSoFar.one' : 'hwtest.passedSoFar.many';
}

type CopyState = 'idle' | 'copied' | 'failed';

/** Client-side root of /hardware-test. */
export function HardwareTestApp() {
  const test = useHardwareTest();
  const words = useWords();
  const { session, probeState } = test;
  const summary = summarize(session);
  const steps = deriveSteps(session);
  const cell = compatibilityCell(session);
  const env = session.environment;
  const [copyState, setCopyState] = useState<CopyState>('idle');

  const ready = session.compat?.ready === true;
  const busy = probeState.status === 'requesting';
  const linked = probeState.status === 'connecting' || probeState.status === 'connected';
  const currentStep = currentStepId(steps, probeState.status);

  const onCopy = () => {
    void test.copyReport().then((copied) => setCopyState(copied ? 'copied' : 'failed'));
  };
  const onRestart = () => {
    setCopyState('idle');
    test.restart();
  };

  return (
    <>
      <section className="card" aria-labelledby="steps-heading" aria-busy={test.checking}>
        <div className="card-header">
          <h2 id="steps-heading">{words('hwtest.steps')}</h2>
          <div className="button-row">
            <button
              type="button"
              className="button"
              onClick={test.recheck}
              disabled={test.checking}
            >
              {words('compat.recheck')}
            </button>
            {linked ? (
              <button type="button" className="button" onClick={test.disconnect}>
                {words('hub.disconnect')}
              </button>
            ) : (
              <button
                type="button"
                className="button button-primary"
                onClick={test.connect}
                disabled={!ready || busy}
              >
                {words('hub.connectTo')}
              </button>
            )}
          </div>
        </div>

        <p className="muted" data-testid="hwtest-environment">
          {env
            ? words('hwtest.env', {
                browser: describeBrowser(env, true),
                os: describeOs(env),
                support: words(`hwtest.support.${env.support}`),
              })
            : words('hwtest.detecting')}
        </p>

        {summary.mode === 'unsupported' && (
          <div className="notice notice-error" role="alert">
            <CannotConnect />
            {!plainAddress() && <p>{words('hwtest.expected')}</p>}
          </div>
        )}

        <ol className="steps" data-testid="hwtest-steps" data-mode={summary.mode}>
          {steps.map((step) => (
            <StepItem
              key={step.id}
              step={step}
              current={step.id === currentStep}
              hint={step.id === currentStep ? liveHintWords(step.id, probeState.status) : null}
              onAnswer={test.answerPicker}
            />
          ))}
        </ol>

        {summary.mode !== 'unsupported' && (
          <div aria-live="polite" data-testid="hub-status" data-status={probeState.status}>
            <h3 className="subheading">{words('hwtest.hubStatus')}</h3>
            <ProbeStatus state={probeState} />
          </div>
        )}
      </section>

      <section className="card" aria-labelledby="report-heading">
        <div className="card-header">
          <h2 id="report-heading">{words('hwtest.report')}</h2>
          <div className="button-row">
            <button type="button" className="button button-primary" onClick={onCopy}>
              {words('hwtest.copy')}
            </button>
            <button type="button" className="button" onClick={test.downloadReport}>
              {words('hwtest.download')}
            </button>
            <button type="button" className="button" onClick={onRestart}>
              {words('level.startOver')}
            </button>
          </div>
        </div>

        <p
          data-testid="hwtest-summary"
          data-complete={summary.complete}
          data-passed={summary.passed}
        >
          {summary.mode === 'pending'
            ? words('hwtest.waiting')
            : words(passedKey(summary.complete, summary.total), {
                passed: summary.passed,
                total: summary.total,
              })}
        </p>
        {cell && (
          <p className="notice notice-ok" data-testid="hwtest-cell">
            <Say k="hwtest.cell" slots={{ cell: <code>{cell}</code> }} />
          </p>
        )}
        {copyState === 'copied' && (
          <p className="notice notice-ok" role="status">
            {words('hwtest.copied')}
          </p>
        )}
        {copyState === 'failed' && (
          <p className="notice notice-warn" role="status">
            {words('hwtest.copyFailed')}
          </p>
        )}
        <p className="field-hint" data-testid="hwtest-name-note">
          {words('hwtest.nameNote')}
        </p>
        <textarea
          className="report-text"
          readOnly
          value={test.report}
          rows={14}
          aria-label={words('hwtest.reportLabel')}
          data-testid="hwtest-report"
        />
        <p className="muted">{words('hwtest.keep')}</p>
      </section>
    </>
  );
}

function StepItem({
  step,
  current,
  hint,
  onAnswer,
}: {
  step: StepResult;
  current: boolean;
  hint: Phrase | null;
  onAnswer: (answer: 'yes' | 'no') => void;
}) {
  const words = useWords();
  return (
    <li
      className={`step${current ? ' step-current' : ''}`}
      data-step={step.id}
      data-status={step.status}
      aria-current={current ? 'step' : undefined}
    >
      <StepBadge status={step.status} />
      <div>
        <h3>
          {step.number}. {sayPhrase(words, step.words.title)}
        </h3>
        <p>{sayPhrase(words, step.words.detail)}</p>
        {hint && (
          <p className="step-hint" data-testid="step-hint">
            {sayPhrase(words, hint)}
          </p>
        )}
        {step.id === 'picker' && step.status !== 'waiting' && (
          <div className="button-row">
            <button type="button" className="button" onClick={() => onAnswer('yes')}>
              {words('hwtest.yes')}
            </button>
            <button type="button" className="button" onClick={() => onAnswer('no')}>
              {words('hwtest.no')}
            </button>
          </div>
        )}
      </div>
    </li>
  );
}
