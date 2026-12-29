'use client';

import { useEffect, useState } from 'react';
import { Dialog } from '@/components/Dialog';
import { Say } from '@/components/Say';
import { describeGitHubError, kindNoun } from '@/components/blocks/describe';
import type { GitHubStore } from '@/hooks/useGitHub';
import { useLocale } from '@/hooks/useLocale';
import type { FileKind } from '@/lib/github/files';
import { commitMessage, nextFreeName } from '@/lib/github/programs';
import {
  folderUrl,
  historyUrl,
  joinPath,
  repositoryLabel,
  type RepositoryName,
} from '@/lib/github/repository';

type SaveState =
  | { readonly kind: 'idle' }
  | { readonly kind: 'busy' }
  | { readonly kind: 'downloaded'; readonly fileName: string }
  | { readonly kind: 'saved'; readonly name: string; readonly url: string | null }
  | {
      readonly kind: 'conflict';
      readonly reason: 'exists' | 'changed';
      readonly name: string;
      readonly path: string;
    }
  | { readonly kind: 'error'; readonly failure: unknown };

/**
 * Save a robot or a mat (ADR 0016): download its file, or save it in the team's GitHub folder,
 * with the GitHub set up for programs (ADR 0011). As with programs, a teammate's newer version is
 * never replaced without asking.
 */
export function FileSaveDialog({
  title,
  kind,
  github,
  id,
  name: startName,
  maxLength,
  clean,
  fallbackName,
  onRename,
  saveToComputer,
  fileText,
  publicWarning,
  onClose,
  onSetUpGitHub,
}: {
  title: string;
  kind: FileKind;
  github: GitHubStore;
  /** The robot's or mat's id, for the GitHub file it is linked to. */
  id: string;
  name: string;
  maxLength: number;
  clean: (name: string) => string;
  fallbackName: string;
  /** The name was changed here: the robot or mat takes it. */
  onRename: (name: string) => void;
  /** Downloads the file; gives its name, or null where no file can be saved (ADR 0049 D4). */
  saveToComputer: (name: string) => Promise<string | null>;
  fileText: (name: string) => Promise<string>;
  /** Asked to agree to before saving into a public repository (mats: the organiser's work). */
  publicWarning?: string;
  onClose: () => void;
  onSetUpGitHub: () => void;
}) {
  const { locale, words } = useLocale();
  const noun = kindNoun(words, kind);
  const [name, setName] = useState(startName);
  const [note, setNote] = useState('');
  const [state, setState] = useState<SaveState>({ kind: 'idle' });
  const [visibility, setVisibility] = useState<'private' | 'public' | 'unknown' | null>(null);
  const [agreed, setAgreed] = useState(false);
  const saveName = clean(name) || fallbackName;
  const author = github.settings.author.trim();
  const repository = github.configured ? github.repository : null;
  const folder = github.folder ?? '';
  const busy = state.kind === 'busy';
  const { check } = github;

  // Whether the repository is public, for the warning.
  useEffect(() => {
    if (!publicWarning || !repository) return;
    let current = true;
    check(repository, null).then(
      (info) => current && setVisibility(info.private ? 'private' : 'public'),
      () => current && setVisibility('unknown'),
    );
    return () => {
      current = false;
    };
  }, [publicWarning, repository, check]);
  const checking = Boolean(publicWarning) && repository !== null && visibility === null;
  const mustAgree = Boolean(publicWarning) && visibility !== null && visibility !== 'private';

  const toComputer = async () => {
    setState({ kind: 'busy' });
    try {
      onRename(saveName);
      const fileName = await saveToComputer(saveName);
      // Null: the page is inside another app, and the window over this one says so.
      setState(fileName === null ? { kind: 'idle' } : { kind: 'downloaded', fileName });
    } catch (error) {
      setState({ kind: 'error', failure: error });
    }
  };

  const toGitHub = async (target: RepositoryName, as: string, replace: boolean) => {
    const label = repositoryLabel(target);
    const path = joinPath(folder, `${as}${kind.extension}`);
    const link = github.links[id];
    const expectedSha =
      link && link.repository.toLowerCase() === label.toLowerCase() && link.path === path
        ? link.sha
        : null;
    setState({ kind: 'busy' });
    try {
      const text = await fileText(as);
      const outcome = await github.write({
        path,
        text,
        message: (created) => commitMessage({ name: as, created, note, author }),
        expectedSha,
        replace,
      });
      if (outcome.kind === 'conflict') {
        setState({ kind: 'conflict', reason: outcome.reason, name: as, path });
        return;
      }
      onRename(as);
      github.setLink(id, { repository: label, path, sha: outcome.sha });
      setName(as);
      setNote('');
      setState({ kind: 'saved', name: as, url: outcome.commitUrl });
    } catch (error) {
      setState({ kind: 'error', failure: error });
    }
  };

  const saveCopy = async (target: RepositoryName, as: string) => {
    setState({ kind: 'busy' });
    try {
      const taken = (await github.listKind(kind)).entries.map((entry) => entry.name);
      await toGitHub(target, nextFreeName(as, taken).slice(0, maxLength), false);
    } catch (error) {
      setState({ kind: 'error', failure: error });
    }
  };

  return (
    <Dialog title={title} onClose={onClose} testId="file-save-dialog">
      <label className="field">
        <span className="field-label">{words('files.name')}</span>
        <input
          className="field-input"
          value={name}
          maxLength={maxLength}
          onChange={(event) => {
            setName(event.target.value);
            if (state.kind !== 'busy') setState({ kind: 'idle' });
          }}
          spellCheck={false}
          data-testid="file-name"
        />
      </label>

      <section className="dialog-section" aria-labelledby="file-save-computer">
        <h3 id="file-save-computer">{words('files.onComputer')}</h3>
        <p className="muted">
          <Say
            k="files.downloadsFile"
            slots={{ file: <strong>{`${saveName}${kind.extension}`}</strong> }}
          />
        </p>
        <button
          type="button"
          className="button"
          onClick={() => void toComputer()}
          disabled={busy}
          data-testid="file-save-computer"
        >
          {words('files.saveComputer')}
        </button>
        {state.kind === 'downloaded' && (
          <p className="notice notice-ok" role="status" data-testid="file-save-result">
            <Say k="files.downloaded" slots={{ file: <strong>{state.fileName}</strong> }} />
          </p>
        )}
      </section>

      <section className="dialog-section" aria-labelledby="file-save-github">
        <h3 id="file-save-github">{words('files.onGitHub')}</h3>
        {repository ? (
          <>
            <p className="muted">
              <Say
                k="files.savesBeside"
                slots={{
                  where: (
                    <a href={folderUrl(repository, folder)} target="_blank" rel="noreferrer">
                      {repositoryLabel(repository)}
                      {folder ? ` › ${folder}` : ''}
                    </a>
                  ),
                }}
              />{' '}
              <button type="button" className="link-button" onClick={onSetUpGitHub}>
                {words('files.change')}
              </button>
            </p>
            {github.hasToken ? (
              <>
                <label className="field">
                  <span className="field-label">{words('files.whatChanged')}</span>
                  <input
                    className="field-input"
                    value={note}
                    maxLength={100}
                    onChange={(event) => setNote(event.target.value)}
                    data-testid="file-note"
                  />
                </label>
                {author && (
                  <p className="field-hint" data-testid="file-author-note">
                    {words('files.authorFile', { author })}
                  </p>
                )}
                {checking && (
                  <p className="muted" data-testid="file-public-checking">
                    {words('files.checkingPrivate')}
                  </p>
                )}
                {mustAgree && publicWarning && (
                  <label
                    className="field-check notice notice-warn"
                    data-testid="file-public-warning"
                  >
                    <input
                      type="checkbox"
                      checked={agreed}
                      onChange={(event) => setAgreed(event.target.checked)}
                      data-testid="file-public-agree"
                    />
                    <span>
                      {visibility === 'public'
                        ? words('files.public')
                        : words('files.publicUnknown')}{' '}
                      {publicWarning}
                    </span>
                  </label>
                )}
                <button
                  type="button"
                  className="button button-primary"
                  onClick={() => void toGitHub(repository, saveName, false)}
                  disabled={busy || checking || (mustAgree && !agreed)}
                  data-testid="file-save-github"
                >
                  {busy ? words('files.saving') : words('files.saveGitHub')}
                </button>
              </>
            ) : (
              <p className="notice notice-warn">
                {words('github.saveNeedsToken')}{' '}
                <button type="button" className="link-button" onClick={onSetUpGitHub}>
                  {words('github.addToken')}
                </button>
              </p>
            )}
          </>
        ) : (
          <>
            <p className="muted">
              {words('files.keepKind', { nouns: kindNoun(words, kind, true) })}
            </p>
            <button
              type="button"
              className="button"
              onClick={onSetUpGitHub}
              data-testid="file-setup-github"
            >
              {words('github.setUp')}
            </button>
          </>
        )}

        {state.kind === 'saved' && (
          <p className="notice notice-ok" role="status" data-testid="file-save-result">
            <Say k="files.saved" slots={{ name: <strong>{state.name}</strong> }} />{' '}
            {state.url && (
              <a href={state.url} target="_blank" rel="noreferrer">
                {words('files.seeIt')}
              </a>
            )}
          </p>
        )}
        {state.kind === 'error' && (
          <p className="notice notice-error" role="alert" data-testid="file-save-result">
            {describeGitHubError(state.failure, locale)}
          </p>
        )}
        {state.kind === 'conflict' && repository && (
          <div className="notice notice-warn" role="alert" data-testid="file-save-conflict">
            <p>
              {state.reason === 'exists' ? (
                <Say k="files.existsKind" slots={{ noun, name: <strong>{state.name}</strong> }} />
              ) : (
                <>
                  <Say k="files.changedFile" slots={{ name: <strong>{state.name}</strong> }} />{' '}
                  <a href={historyUrl(repository, state.path)} target="_blank" rel="noreferrer">
                    {words('files.seeWho')}
                  </a>
                </>
              )}
            </p>
            <div className="button-row">
              <button
                type="button"
                className="button button-small"
                onClick={() => void saveCopy(repository, state.name)}
                data-testid="file-save-copy"
              >
                {words('files.saveCopyKind', { noun })}
              </button>
              <button
                type="button"
                className="button button-small"
                onClick={() => void toGitHub(repository, state.name, true)}
                data-testid="file-save-replace"
              >
                {words('files.replace')}
              </button>
              <button
                type="button"
                className="button button-small"
                onClick={() => setState({ kind: 'idle' })}
              >
                {words('blocks.cancel')}
              </button>
            </div>
          </div>
        )}
      </section>
    </Dialog>
  );
}
