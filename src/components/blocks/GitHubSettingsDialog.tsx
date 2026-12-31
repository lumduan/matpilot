'use client';

import { useState, type FormEvent } from 'react';
import { Dialog } from '@/components/Dialog';
import { Icon } from '@/components/Icon';
import { KeyNotHere } from '@/components/KeyNotHere';
import { Say } from '@/components/Say';
import { TeamStrip } from '@/components/start/pictures';
import type { GitHubStore } from '@/hooks/useGitHub';
import { useLocale } from '@/hooks/useLocale';
import {
  DEFAULT_FOLDER,
  cleanFolder,
  newTokenUrl,
  parseRepository,
  repositoryLabel,
} from '@/lib/github/repository';
import type { WordKey } from '@/lib/i18n/words';
import { describeGitHubError } from './describe';

type CheckState =
  | { readonly kind: 'idle' }
  | { readonly kind: 'checking' }
  | {
      readonly kind: 'ok';
      readonly key: WordKey;
      readonly name: string;
      readonly private: boolean;
      readonly warn: boolean;
    }
  | { readonly kind: 'error'; readonly key: WordKey }
  | { readonly kind: 'failed'; readonly failure: unknown };

/** Where on GitHub programs are kept, and the token to save them (ADR 0011). */
export function GitHubSettingsDialog({
  github,
  onClose,
}: {
  readonly github: GitHubStore;
  readonly onClose: () => void;
}) {
  const [repository, setRepository] = useState(github.settings.repository);
  const [folder, setFolder] = useState(github.settings.folder);
  const [author, setAuthor] = useState(github.settings.author);
  const [token, setToken] = useState('');
  const [remember, setRemember] = useState(github.settings.rememberToken);
  const [state, setState] = useState<CheckState>({ kind: 'idle' });
  const { locale, words } = useLocale();
  const parsed = parseRepository(repository);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!parsed) {
      setState({ kind: 'error', key: 'github.badRepo' });
      return;
    }
    const cleanedFolder = cleanFolder(folder);
    if (cleanedFolder === null) {
      setState({ kind: 'error', key: 'github.badFolder' });
      return;
    }
    const newToken = token.trim() || null;
    setState({ kind: 'checking' });
    try {
      const info = await github.check(parsed, newToken);
      github.save(
        {
          repository: repositoryLabel(parsed),
          folder: cleanedFolder,
          author: author.trim(),
          rememberToken: remember,
        },
        newToken,
      );
      setToken('');
      const hasToken = newToken !== null || github.hasToken;
      const found = { kind: 'ok' as const, name: info.fullName, private: info.private };
      setState(
        !hasToken
          ? { ...found, warn: true, key: 'github.foundNoToken' }
          : info.canPush === false
            ? { ...found, warn: true, key: 'github.foundNoPush' }
            : { ...found, warn: false, key: 'github.connected' },
      );
    } catch (failure) {
      setState({ kind: 'failed', failure });
    }
  };

  const stateText =
    state.kind === 'ok'
      ? words(state.key, {
          where: state.private ? words('github.private', { name: state.name }) : state.name,
        })
      : state.kind === 'error'
        ? words(state.key)
        : state.kind === 'failed'
          ? describeGitHubError(state.failure, locale)
          : null;

  return (
    <Dialog title={words('github.title')} onClose={onClose} testId="github-dialog">
      <div className="team-strip" aria-hidden="true">
        <TeamStrip />
      </div>
      <p className="team-strip-line">{words('files.keepPrograms')}</p>
      <form className="dialog-form" onSubmit={(event) => void submit(event)}>
        <label className="field">
          <span className="field-label field-label-picture">
            <Icon name="box" /> {words('github.repository')}
          </span>
          <input
            className="field-input"
            value={repository}
            onChange={(event) => setRepository(event.target.value)}
            placeholder={words('github.repositoryPlaceholder')}
            autoComplete="off"
            spellCheck={false}
            required
            data-testid="github-repository"
          />
        </label>
        <label className="field">
          <span className="field-label field-label-picture">
            <Icon name="folder" /> {words('github.folder')}
          </span>
          <input
            className="field-input"
            value={folder}
            onChange={(event) => setFolder(event.target.value)}
            placeholder={words('github.folderPlaceholder', { folder: DEFAULT_FOLDER })}
            autoComplete="off"
            spellCheck={false}
            data-testid="github-folder"
          />
          <span className="field-hint">{words('github.folderHint')}</span>
        </label>
        <label className="field">
          <span className="field-label field-label-picture">
            <Icon name="person" /> {words('github.author')}
          </span>
          <input
            className="field-input"
            value={author}
            maxLength={40}
            onChange={(event) => setAuthor(event.target.value)}
            autoComplete="off"
            data-testid="github-author"
          />
          <span className="field-hint">{words('github.authorHint')}</span>
        </label>
        <KeyNotHere />
        <label className="field">
          <span className="field-label field-label-picture">
            <Icon name="key" /> {words('github.token')}
          </span>
          <input
            className="field-input"
            type="password"
            value={token}
            onChange={(event) => setToken(event.target.value)}
            placeholder={github.hasToken ? words('github.tokenSaved') : 'github_pat_…'}
            autoComplete="off"
            spellCheck={false}
            data-testid="github-token"
          />
          <span className="field-hint">{words('github.tokenHint')}</span>
        </label>
        <label className="field-check">
          <input
            type="checkbox"
            checked={remember}
            onChange={(event) => setRemember(event.target.checked)}
          />
          <span>{words('github.remember')}</span>
        </label>

        <div className="button-row">
          <button
            type="submit"
            className="button button-primary"
            disabled={state.kind === 'checking'}
            data-testid="github-save"
          >
            {state.kind === 'checking' ? words('blocks.checking') : words('github.checkAndSave')}
          </button>
          {github.hasToken && (
            <button
              type="button"
              className="button"
              onClick={() => {
                github.forgetToken();
                setState({ kind: 'idle' });
              }}
            >
              {words('github.forget')}
            </button>
          )}
        </div>
        {state.kind === 'ok' && (
          <p
            className={state.warn ? 'notice notice-warn' : 'notice notice-ok'}
            role="status"
            data-testid="github-result"
          >
            {stateText}
          </p>
        )}
        {(state.kind === 'error' || state.kind === 'failed') && (
          <p className="notice notice-error" role="alert" data-testid="github-result">
            {stateText}
          </p>
        )}
      </form>

      <details className="dialog-help">
        <summary>{words('github.howTo')}</summary>
        <ol>
          <li>{words('github.how1')}</li>
          <li>
            <Say
              k="github.how2"
              slots={{
                link: (
                  <a href={newTokenUrl(parsed?.owner ?? null)} target="_blank" rel="noreferrer">
                    {words('github.how2Link')}
                  </a>
                ),
              }}
            />
          </li>
          <li>
            {/* GitHub's own words stay as GitHub shows them. */}
            <Say
              k="github.how3"
              slots={{
                access: <strong>Repository access</strong>,
                only: <strong>Only select repositories</strong>,
              }}
            />
          </li>
          <li>
            <Say k="github.how4" slots={{ generate: <strong>Generate token</strong> }} />
          </li>
        </ol>
        <p>{words('github.password')}</p>
        <p>
          <strong>{words('github.teamLabel')}</strong> {words('github.team')}
        </p>
      </details>
    </Dialog>
  );
}
