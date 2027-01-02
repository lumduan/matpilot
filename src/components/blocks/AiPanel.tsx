'use client';

import { useMemo, useState, type ReactNode } from 'react';
import { useAiHelper } from '@/hooks/useAiHelper';
import { useLocale, useWords } from '@/hooks/useLocale';
import { useStoredState } from '@/hooks/useStoredState';
import { answerLines, inlinePieces, type AnswerLine } from '@/lib/ai/answer';
import { promptChecklist } from '@/lib/ai/checklist';
import { buildRequest, requestText } from '@/lib/ai/prompt';
import { providerById } from '@/lib/ai/providers';
import type { AiMode } from '@/lib/ai/usage';
import type { PythonFile } from '@/lib/blocks/generator';
import type { ProgramNamesShown } from '@/lib/blocks/names-shown';
import { DEFAULT_LOCALE, isLocale } from '@/lib/i18n/locales';
import type { WordKey } from '@/lib/i18n/words';
import { AiSettingsDialog } from './AiSettingsDialog';
import { sayIn } from './describe';

const MODES = ['explain', 'review'] as const;

const MODE_LABEL: Record<AiMode, WordKey> = {
  explain: 'ai.mode.explain',
  review: 'ai.mode.review',
};

const MODE_HELP: Record<AiMode, WordKey> = {
  explain: 'ai.modeHelp.explain',
  review: 'ai.modeHelp.review',
};

const PLACEHOLDER: Record<AiMode, WordKey> = {
  explain: 'ai.placeholder.explain',
  review: 'ai.placeholder.review',
};

/** How many characters a prompt may have. */
const PROMPT_MAX = 1000;

const number = (value: number) => value.toLocaleString('en');

/**
 * The AI helper (ADR 0015) beside the blocks: explain or review the open tab, with a prompt the
 * child writes, a checklist that teaches what makes a good prompt, the exact text the AI sees, the
 * answer (always marked as coming from an AI), and a journal of earlier prompts.
 */
export function AiPanel({
  files,
  names,
  openFile,
  tab,
  onShowLine,
  onClose,
}: {
  files: readonly PythonFile[];
  /** The child's own names for the Python's. */
  names: ProgramNamesShown | undefined;
  /** The open tab's file, whose lines "Line N" in an answer means. */
  openFile: string;
  tab: string;
  onShowLine: (line: number) => void;
  onClose: () => void;
}) {
  const ai = useAiHelper();
  const { locale, words } = useLocale();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [mode, setMode] = useStoredState<AiMode>('matpilot.ai.mode.v1', 'explain', MODES);
  const [question, setQuestion] = useState('');
  const provider = providerById(ai.settings.provider);
  const code = files.find((file) => file.name === openFile)?.code ?? '';
  const lineCount = code.replace(/\n$/, '').split('\n').length;
  const browserLanguage = navigator.language.toLowerCase().split('-')[0];
  const fallbackLanguage = isLocale(browserLanguage) ? browserLanguage : DEFAULT_LOCALE;

  const request = useMemo(
    () =>
      buildRequest({
        mode,
        files: files.map((file) => ({ name: file.name, code: file.code })),
        ...(names ? { names } : {}),
        openFile,
        tab,
        question,
        language: ai.settings.language,
        fallbackLanguage,
      }),
    [mode, files, names, openFile, tab, question, ai.settings.language, fallbackLanguage],
  );
  const checklist = useMemo(() => promptChecklist(question, mode, code), [question, mode, code]);
  const asking = ai.state.kind === 'asking';

  return (
    <aside className="studio-side ai-side" aria-labelledby="ai-side-heading" data-testid="ai-panel">
      <div className="studio-panel-header">
        <h2 id="ai-side-heading">{words('ai.helper')}</h2>
        <button
          type="button"
          className="icon-button"
          onClick={() => setSettingsOpen(true)}
          title={words('ai.settingsTitle')}
          data-testid="ai-open-settings"
        >
          <GearIcon />
          <span className="visually-hidden">{words('ai.settingsTitle')}</span>
        </button>
        <button type="button" className="icon-button" onClick={onClose} title={words('ai.close')}>
          <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" focusable="false">
            <path
              d="M4 4l8 8M12 4l-8 8"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
          </svg>
          <span className="visually-hidden">{words('ai.close')}</span>
        </button>
      </div>

      <div className="ai-body">
        {!ai.ready ? (
          <div className="ai-setup" data-testid="ai-setup">
            <p>{words('ai.intro')}</p>
            <p className="muted">
              {ai.settings.enabled && !ai.keyFor[ai.settings.provider]
                ? words('ai.keyForgotten')
                : ai.settings.enabled
                  ? words('ai.needsModel')
                  : words('ai.adultFirst')}
            </p>
            <button
              type="button"
              className="button button-primary"
              onClick={() => setSettingsOpen(true)}
              data-testid="ai-set-up"
            >
              {words('ai.setUp')}
            </button>
          </div>
        ) : (
          <>
            <div className="segmented" role="group" aria-label={words('ai.modes')}>
              {MODES.map((each) => (
                <button
                  key={each}
                  type="button"
                  className="segmented-option"
                  aria-pressed={mode === each}
                  onClick={() => setMode(each)}
                  data-testid={`ai-mode-${each}`}
                >
                  {words(MODE_LABEL[each])}
                </button>
              ))}
            </div>
            <p className="ai-help">{words(MODE_HELP[mode])}</p>

            <label className="field">
              <span className="field-label">{words('ai.prompt', { tab })}</span>
              <textarea
                className="field-input ai-prompt"
                value={question}
                maxLength={PROMPT_MAX}
                rows={3}
                onChange={(event) => setQuestion(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' && (event.ctrlKey || event.metaKey) && !asking) {
                    event.preventDefault();
                    void ai.ask(request, { tab, prompt: question });
                  }
                }}
                placeholder={words(PLACEHOLDER[mode])}
                data-testid="ai-prompt"
              />
              <span className="field-hint" data-testid="ai-prompt-note">
                {words('ai.promptNote', { provider: provider.name })}
              </span>
            </label>

            <div className="ai-checklist" data-testid="ai-checklist">
              <p className="ai-checklist-title">{words('ai.goodPrompt')}</p>
              <ul>
                {checklist.map((item) => (
                  <li key={item.id} data-ok={item.ok}>
                    <span className="ai-check" aria-hidden="true">
                      {item.ok ? '✓' : '○'}
                    </span>
                    <span>
                      {words(item.labelKey)}
                      <span className="visually-hidden">
                        {` ${words(item.ok ? 'ai.checkDone' : 'ai.checkNotYet')}`}
                      </span>
                      <span className="ai-example"> “{words(item.exampleKey)}”</span>
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="button-row ai-ask-row">
              {asking ? (
                <button
                  type="button"
                  className="button button-stop"
                  onClick={ai.stop}
                  data-testid="ai-stop"
                >
                  {words('blocks.stop')}
                </button>
              ) : (
                <button
                  type="button"
                  className="button button-primary"
                  onClick={() => void ai.ask(request, { tab, prompt: question })}
                  disabled={ai.left === 0 || files.length === 0}
                  data-testid="ai-ask"
                >
                  {words('ai.ask')}
                </button>
              )}
              <span className="muted" data-testid="ai-left">
                {words('ai.left', { left: ai.left, limit: ai.settings.dailyLimit })}
              </span>
            </div>

            <details className="ai-sees">
              <summary>{words('ai.sees')}</summary>
              <p className="muted">{words('ai.seesText', { provider: provider.name })}</p>
              <pre data-testid="ai-sees">{requestText(request)}</pre>
            </details>

            {asking && (
              <p className="muted ai-thinking" role="status" data-testid="ai-thinking">
                {words('ai.thinking')}
              </p>
            )}
            {ai.state.kind === 'error' && (
              <p className="notice notice-error" role="alert" data-testid="ai-error">
                {ai.state.said ? sayIn(locale, ai.state.said) : ai.state.message}
              </p>
            )}
            {ai.state.kind === 'answered' && (
              <section
                className="ai-answer"
                aria-label={words('ai.answer')}
                data-testid="ai-answer"
              >
                <p className="ai-label">
                  <span className="ai-badge" aria-hidden="true">
                    AI
                  </span>
                  {words('ai.answerFrom', {
                    provider: provider.name,
                    model: ai.state.answer.model,
                  })}
                </p>
                {ai.state.answer.stop === 'refused' && (
                  <p className="notice notice-warn" data-testid="ai-refused">
                    {words('ai.refused')}
                  </p>
                )}
                {ai.state.answer.stop === 'cut' && (
                  <p className="notice notice-warn">{words('ai.cut')}</p>
                )}
                <AnswerText
                  text={ai.state.answer.text}
                  lineCount={lineCount}
                  onShowLine={onShowLine}
                />
                <p className="ai-meta" data-testid="ai-tokens">
                  {ai.state.answer.cachedTokens > 0
                    ? words('ai.tokensCached', {
                        in: number(ai.state.answer.inputTokens),
                        cached: number(ai.state.answer.cachedTokens),
                        out: number(ai.state.answer.outputTokens),
                      })
                    : words('ai.tokens', {
                        in: number(ai.state.answer.inputTokens),
                        out: number(ai.state.answer.outputTokens),
                      })}
                </p>
                {ai.state.answer.text !== '' && (
                  <div className="ai-helped" role="group" aria-label={words('ai.didItHelp')}>
                    <span>{words('ai.didItHelp')}</span>
                    {([true, false] as const).map((value) => {
                      const entry = ai.state.kind === 'answered' ? ai.state.entry : null;
                      return (
                        <button
                          key={String(value)}
                          type="button"
                          className="button button-small"
                          aria-pressed={entry?.helped === value}
                          onClick={() =>
                            entry && ai.markHelped(entry.id, entry.helped === value ? null : value)
                          }
                          data-testid={value ? 'ai-helped-yes' : 'ai-helped-no'}
                        >
                          {value ? words('ai.yes') : words('ai.notYet')}
                        </button>
                      );
                    })}
                  </div>
                )}
              </section>
            )}

            {ai.journal.length > 0 && (
              <details className="ai-journal" data-testid="ai-journal">
                <summary>{words('ai.journal', { n: ai.journal.length })}</summary>
                <p className="muted">{words('ai.journalHint')}</p>
                <ol>
                  {ai.journal.map((entry) => (
                    <li key={entry.id}>
                      <details>
                        <summary>
                          <span className="ai-journal-mode">{words(MODE_LABEL[entry.mode])}</span>{' '}
                          {entry.prompt || words('ai.noPrompt')}
                          {entry.helped !== null && (
                            <span className="muted">
                              {` · ${words(entry.helped ? 'ai.helped' : 'ai.notHelped')}`}
                            </span>
                          )}
                        </summary>
                        <p className="ai-journal-answer">{entry.answer}</p>
                        <p className="muted">
                          {new Date(entry.time).toLocaleString()} · {entry.tab} · {entry.model} ·{' '}
                          {words('ai.tokenCount', {
                            n: number(entry.inputTokens + entry.outputTokens),
                          })}
                        </p>
                        <button
                          type="button"
                          className="button button-small"
                          onClick={() => {
                            setMode(entry.mode);
                            setQuestion(entry.prompt);
                          }}
                        >
                          {words('ai.useAgain')}
                        </button>
                      </details>
                    </li>
                  ))}
                </ol>
                <button type="button" className="button button-small" onClick={ai.clearJournal}>
                  {words('ai.clear')}
                </button>
              </details>
            )}

            <p className="ai-footnote">
              {words('ai.footnote', {
                provider: provider.name,
                n: number(ai.usage.inputTokens + ai.usage.outputTokens),
              })}
            </p>
          </>
        )}
      </div>
      {settingsOpen && <AiSettingsDialog ai={ai} onClose={() => setSettingsOpen(false)} />}
    </aside>
  );
}

/** The answer's text: paragraphs and bullets, with "Line N" as a link to that line. */
function AnswerText({
  text,
  lineCount,
  onShowLine,
}: {
  text: string;
  lineCount: number;
  onShowLine: (line: number) => void;
}) {
  const words = useWords();
  const blocks: ReactNode[] = [];
  let bullets: { line: AnswerLine; key: number }[] = [];
  const content = (line: AnswerLine) => (
    <>
      {line.line !== null && (
        <>
          <button
            type="button"
            className="ai-line-link"
            onClick={() => onShowLine(line.line!)}
            title={words('ai.showLine')}
            data-testid="ai-line-link"
          >
            {words('ai.line', { n: line.line })}
          </button>{' '}
        </>
      )}
      {inlinePieces(line.text).map((piece, i) =>
        piece.kind === 'strong' ? (
          <strong key={i}>{piece.text}</strong>
        ) : piece.kind === 'code' ? (
          <code key={i}>{piece.text}</code>
        ) : (
          piece.text
        ),
      )}
    </>
  );
  const flush = () => {
    if (bullets.length === 0) return;
    blocks.push(
      <ul key={`list-${bullets[0]!.key}`}>
        {bullets.map(({ line, key }) => (
          <li key={key}>{content(line)}</li>
        ))}
      </ul>,
    );
    bullets = [];
  };
  answerLines(text, lineCount).forEach((line, key) => {
    if (line.bullet) {
      bullets.push({ line, key });
      return;
    }
    flush();
    if (line.text !== '' || line.line !== null) blocks.push(<p key={key}>{content(line)}</p>);
  });
  flush();
  return (
    <div className="ai-text" data-testid="ai-text">
      {blocks}
    </div>
  );
}

function GearIcon() {
  return (
    <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" focusable="false">
      <circle cx="8" cy="8" r="2.2" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <path
        d="M8 1.5v2M8 12.5v2M1.5 8h2M12.5 8h2M3.4 3.4l1.4 1.4M11.2 11.2l1.4 1.4M3.4 12.6l1.4-1.4M11.2 4.8l1.4-1.4"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}
