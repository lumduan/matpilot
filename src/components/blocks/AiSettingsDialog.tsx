'use client';

import { useState, type FormEvent } from 'react';
import { Dialog } from '@/components/Dialog';
import { KeyNotHere } from '@/components/KeyNotHere';
import { Say } from '@/components/Say';
import type { AiHelper } from '@/hooks/useAiHelper';
import { useLocale } from '@/hooks/useLocale';
import { AiError, type ModelChoice } from '@/lib/ai/client';
import { PROVIDERS, providerById, type ProviderId } from '@/lib/ai/providers';
import {
  ANSWER_LANGUAGES,
  DAILY_LIMIT_MAX,
  DAILY_LIMIT_MIN,
  clampDailyLimit,
  type AnswerLanguage,
} from '@/lib/ai/settings';
import type { WordKey } from '@/lib/i18n/words';
import type { Said } from '@/lib/learn/said';
import { sayIn } from './describe';

/** A message, kept as words so it is said in the language shown. */
type Message = Said | { readonly text: string };

type Status =
  | { readonly kind: 'idle' }
  | { readonly kind: 'checking' }
  | { readonly kind: 'ok'; readonly message: Message }
  | { readonly kind: 'error'; readonly message: Message };

/** The answers' languages' names (src/lib/ai/settings.ts), in the language shown. */
const LANGUAGE_NAMES: Readonly<Record<AnswerLanguage, WordKey>> = {
  auto: 'ai.lang.auto',
  th: 'ai.lang.th',
  es: 'ai.lang.es',
  en: 'ai.lang.en',
};

/**
 * The AI helper's settings, for an adult (ADR 0015): on or off, the provider and its key, the
 * model from the provider's own list, the language of the answers, the questions a day, and
 * whether the keys are remembered on this computer.
 */
export function AiSettingsDialog({ ai, onClose }: { ai: AiHelper; onClose: () => void }) {
  const stored = ai.settings;
  const { locale, words } = useLocale();
  const said = (message: Message) => ('key' in message ? sayIn(locale, message) : message.text);
  const [enabled, setEnabled] = useState(stored.enabled);
  const [provider, setProvider] = useState<ProviderId>(stored.provider);
  const [keys, setKeys] = useState<Partial<Record<ProviderId, string>>>({});
  const [models, setModels] = useState<Partial<Record<ProviderId, ModelChoice[]>>>({});
  const [chosen, setChosen] = useState<Partial<Record<ProviderId, string>>>(() =>
    Object.fromEntries(Object.entries(stored.models).map(([id, model]) => [id, model?.id ?? ''])),
  );
  const [language, setLanguage] = useState<AnswerLanguage>(stored.language);
  const [dailyLimit, setDailyLimit] = useState(String(stored.dailyLimit));
  const [remember, setRemember] = useState(stored.rememberKeys);
  const [status, setStatus] = useState<Status>({ kind: 'idle' });
  // Turning the helper off with a key kept: the adult chooses to keep or forget it (ADR 0015).
  const [askKeys, setAskKeys] = useState(false);

  const info = providerById(provider);
  const typedKey = keys[provider] ?? '';
  const hasKey = ai.keyFor[provider] || typedKey.trim() !== '';
  const list = models[provider] ?? [];
  const modelId = chosen[provider] ?? '';

  const loadModels = async () => {
    setStatus({ kind: 'checking' });
    try {
      const found = await ai.listModels(provider, typedKey);
      setModels((current) => ({ ...current, [provider]: found }));
      if (!found.some((model) => model.id === modelId) && found[0]) {
        setChosen((current) => ({ ...current, [provider]: found[0]!.id }));
      }
      setStatus({
        kind: 'ok',
        message:
          found.length > 0
            ? {
                key: found.length === 1 ? 'ai.set.modelsOne' : 'ai.set.modelsMany',
                values: { name: info.name, n: found.length },
              }
            : { key: 'ai.set.noModels', values: { name: info.name } },
      });
    } catch (error) {
      setStatus({
        kind: 'error',
        message:
          error instanceof AiError && error.said
            ? error.said
            : { text: error instanceof Error ? error.message : String(error) },
      });
    }
  };

  const keysStored =
    PROVIDERS.some((each) => ai.keyFor[each.id]) ||
    Object.values(keys).some((key) => (key ?? '').trim() !== '');

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const id = modelId.trim();
    if (enabled && !hasKey) {
      setStatus({ kind: 'error', message: { key: 'ai.set.needKey', values: { name: info.name } } });
      return;
    }
    if (enabled && id === '') {
      setStatus({ kind: 'error', message: { key: 'ai.set.needModel' } });
      return;
    }
    // Being turned off now, with a key in this browser: ask first.
    if (!enabled && stored.enabled && keysStored) {
      setAskKeys(true);
      return;
    }
    saveSettings(false);
  };

  /** Saves what the form says; `forget` also forgets every key in this browser. */
  const saveSettings = (forget: boolean) => {
    setAskKeys(false);
    const id = modelId.trim();
    const nextModels = { ...stored.models };
    for (const each of PROVIDERS) {
      const typed = (chosen[each.id] ?? '').trim();
      if (typed === '') {
        delete nextModels[each.id];
        continue;
      }
      const listed = models[each.id]?.find((model) => model.id === typed);
      const before = stored.models[each.id];
      nextModels[each.id] = {
        id: typed,
        // Known from the provider's list; a model typed by hand keeps what was known before.
        fallbacks: listed ? listed.fallbacks : before?.id === typed ? before.fallbacks : false,
      };
    }
    ai.save(
      {
        enabled,
        provider,
        models: nextModels,
        language,
        dailyLimit: clampDailyLimit(Number(dailyLimit)),
        rememberKeys: remember,
      },
      keys,
    );
    if (forget) ai.forgetKeys();
    setKeys({});
    setStatus({
      kind: 'ok',
      message: enabled
        ? { key: 'ai.set.savedOn', values: { name: info.name, model: id } }
        : forget
          ? { key: 'ai.set.savedForgot' }
          : keysStored
            ? { key: 'ai.set.savedKept' }
            : { key: 'ai.set.savedOff' },
    });
  };

  return (
    <Dialog title={words('ai.settingsTitle')} onClose={onClose} testId="ai-settings">
      <form className="dialog-form" onSubmit={submit}>
        <p className="field-hint ai-privacy" data-testid="ai-privacy">
          <Say
            k="ai.set.privacy"
            slots={{
              ask: <strong>{words('ai.set.ask')}</strong>,
              policy: (
                <a href={info.privacy} target="_blank" rel="noreferrer">
                  {words('ai.set.policy')}
                </a>
              ),
            }}
          />
        </p>
        <label className="field-check">
          <input
            type="checkbox"
            checked={enabled}
            onChange={(event) => setEnabled(event.target.checked)}
            data-testid="ai-enabled"
          />
          <span>{words('ai.set.on')}</span>
        </label>
        <p className="field-hint" data-testid="ai-off-note">
          {words('ai.set.offNote')}
        </p>

        <fieldset className="field ai-providers">
          <legend className="field-label">{words('ai.set.provider')}</legend>
          {PROVIDERS.map((each) => (
            <label key={each.id} className="field-check">
              <input
                type="radio"
                name="ai-provider"
                value={each.id}
                checked={provider === each.id}
                onChange={() => {
                  setProvider(each.id);
                  setStatus({ kind: 'idle' });
                }}
                data-testid={`ai-provider-${each.id}`}
              />
              <span>
                {each.name}
                {ai.keyFor[each.id] && <span className="muted"> · {words('ai.set.keySaved')}</span>}
              </span>
            </label>
          ))}
        </fieldset>

        <KeyNotHere />
        <label className="field">
          <span className="field-label">{words('ai.set.key', { name: info.name })}</span>
          <input
            className="field-input"
            type="password"
            value={typedKey}
            onChange={(event) =>
              setKeys((current) => ({ ...current, [provider]: event.target.value }))
            }
            placeholder={ai.keyFor[provider] ? words('ai.set.keyPlaceholder') : info.keyPlaceholder}
            autoComplete="off"
            spellCheck={false}
            data-testid="ai-key"
          />
        </label>

        <div className="button-row">
          <button
            type="button"
            className="button"
            onClick={() => void loadModels()}
            disabled={!hasKey || status.kind === 'checking'}
            data-testid="ai-load-models"
          >
            {status.kind === 'checking' ? words('blocks.checking') : words('ai.set.check')}
          </button>
        </div>

        <label className="field">
          <span className="field-label">{words('ai.set.model')}</span>
          {list.length > 0 ? (
            <select
              className="field-input"
              value={modelId}
              onChange={(event) =>
                setChosen((current) => ({ ...current, [provider]: event.target.value }))
              }
              data-testid="ai-model"
            >
              {!list.some((model) => model.id === modelId) && modelId !== '' && (
                <option value={modelId}>{modelId}</option>
              )}
              {list.map((model) => (
                <option key={model.id} value={model.id}>
                  {model.label === model.id ? model.id : `${model.label} (${model.id})`}
                  {model.old ? ` · ${words('ai.set.retired')}` : ''}
                </option>
              ))}
            </select>
          ) : (
            <input
              className="field-input"
              value={modelId}
              onChange={(event) =>
                setChosen((current) => ({ ...current, [provider]: event.target.value }))
              }
              placeholder={words('ai.set.modelPlaceholder')}
              autoComplete="off"
              spellCheck={false}
              data-testid="ai-model"
            />
          )}
          <span className="field-hint">{words('ai.set.modelHint')}</span>
        </label>

        <label className="field">
          <span className="field-label">{words('ai.set.language')}</span>
          <select
            className="field-input"
            value={language}
            onChange={(event) => setLanguage(event.target.value as AnswerLanguage)}
            data-testid="ai-language"
          >
            {ANSWER_LANGUAGES.map((each) => (
              <option key={each.value} value={each.value}>
                {words(LANGUAGE_NAMES[each.value])}
              </option>
            ))}
          </select>
        </label>

        <label className="field">
          <span className="field-label">{words('ai.set.limit')}</span>
          <input
            className="field-input ai-limit"
            type="number"
            min={DAILY_LIMIT_MIN}
            max={DAILY_LIMIT_MAX}
            value={dailyLimit}
            onChange={(event) => setDailyLimit(event.target.value)}
            data-testid="ai-limit"
          />
          <span className="field-hint">{words('ai.set.limitHint', { n: ai.usage.questions })}</span>
        </label>

        <label className="field-check">
          <input
            type="checkbox"
            checked={remember}
            onChange={(event) => setRemember(event.target.checked)}
            data-testid="ai-remember"
          />
          <span>{words('ai.set.remember')}</span>
        </label>

        {askKeys && (
          <div
            className="notice notice-warn ai-keep-keys"
            role="alertdialog"
            aria-labelledby="ai-keep-keys-title"
            aria-describedby="ai-keep-keys-words"
            data-testid="ai-keep-keys"
          >
            <p id="ai-keep-keys-title">
              <strong>{words('ai.set.keepQuestion')}</strong>
            </p>
            <p id="ai-keep-keys-words">{words('ai.set.keepWords')}</p>
            <div className="button-row">
              <button
                type="button"
                className="button button-primary"
                onClick={() => saveSettings(true)}
                data-testid="ai-keys-forget"
              >
                {words('ai.set.forgetKey')}
              </button>
              <button
                type="button"
                className="button"
                onClick={() => saveSettings(false)}
                data-testid="ai-keys-keep"
              >
                {words('ai.set.keepKey')}
              </button>
              <button type="button" className="button" onClick={() => setAskKeys(false)}>
                {words('ai.set.back')}
              </button>
            </div>
          </div>
        )}
        {!askKeys && (
          <div className="button-row">
            <button type="submit" className="button button-primary" data-testid="ai-save">
              {words('files.save')}
            </button>
            {(ai.keyFor.anthropic || ai.keyFor.openai || ai.keyFor.deepseek) && (
              <button
                type="button"
                className="button"
                onClick={() => {
                  ai.forgetKeys();
                  setStatus({ kind: 'ok', message: { key: 'ai.set.forgotten' } });
                }}
                data-testid="ai-forget"
              >
                {words('ai.set.forgetKeys')}
              </button>
            )}
          </div>
        )}
        {status.kind === 'ok' && (
          <p className="notice notice-ok" role="status" data-testid="ai-settings-result">
            {said(status.message)}
          </p>
        )}
        {status.kind === 'error' && (
          <p className="notice notice-error" role="alert" data-testid="ai-settings-result">
            {said(status.message)}
          </p>
        )}
      </form>

      <details className="dialog-help">
        <summary>{words('ai.set.howTo')}</summary>
        <ol>
          <li>
            <Say
              k="ai.set.how1"
              slots={{
                console: (
                  <a href={info.console} target="_blank" rel="noreferrer">
                    {words('ai.set.console', { name: info.name })}
                  </a>
                ),
              }}
            />
          </li>
          <li>{words('ai.set.how2')}</li>
          <li>{words('ai.set.how3')}</li>
          <li>
            <Say
              k="ai.set.how4"
              slots={{
                check: <strong>{words('ai.set.check')}</strong>,
                on: <strong>{words('ai.set.on')}</strong>,
              }}
            />
          </li>
        </ol>
        <p>{words('ai.set.straight', { name: info.name })}</p>
      </details>
    </Dialog>
  );
}
