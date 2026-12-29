'use client';

import { useState } from 'react';
import { Dialog } from '@/components/Dialog';
import { Say } from '@/components/Say';
import type { BlocksEditor } from '@/hooks/useBlocksEditor';
import type { GitHubStore } from '@/hooks/useGitHub';
import { useLocale } from '@/hooks/useLocale';
import {
  DEFAULT_PROGRAM_NAME,
  PROGRAM_NAME_MAX_LENGTH,
  cleanProgramName,
  programFileName,
} from '@/lib/blocks/program-file';
import { commitMessage, nextFreeName } from '@/lib/github/programs';
import {
  folderUrl,
  historyUrl,
  joinPath,
  repositoryLabel,
  type RepositoryName,
} from '@/lib/github/repository';
import { describeGitHubError } from './describe';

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

/** Save: download a file, or save to the team's GitHub folder (ADR 0011). */
export function SaveDialog({
  editor,
  github,
  onClose,
  onSetUpGitHub,
}: {
  readonly editor: BlocksEditor;
  readonly github: GitHubStore;
  readonly onClose: () => void;
  readonly onSetUpGitHub: () => void;
}) {
  const { locale, words } = useLocale();
  const [name, setName] = useState(editor.meta.name);
  const [note, setNote] = useState('');
  const [state, setState] = useState<SaveState>({ kind: 'idle' });
  const programName = cleanProgramName(name) || DEFAULT_PROGRAM_NAME;
  const author = github.settings.author.trim();
  const repository = github.configured ? github.repository : null;
  const folder = github.folder ?? '';
  const busy = state.kind === 'busy';

  const saveToComputer = () => {
    const fileName = editor.saveToComputer(programName, author);
    editor.setMeta({ ...editor.meta, name: programName });
    // Null: the page is inside another app, and the window over this one says so.
    setState(fileName === null ? { kind: 'idle' } : { kind: 'downloaded', fileName });
  };

  const saveToGitHub = async (
    target: RepositoryName,
    saveName: string,
    replace: boolean,
  ): Promise<void> => {
    const label = repositoryLabel(target);
    const path = joinPath(folder, programFileName(saveName));
    const link = editor.meta.github;
    const expectedSha =
      link && link.repository.toLowerCase() === label.toLowerCase() && link.path === path
        ? link.sha
        : null;
    setState({ kind: 'busy' });
    try {
      const outcome = await github.write({
        path,
        text: editor.fileText(saveName, author),
        message: (created) => commitMessage({ name: saveName, created, note, author }),
        expectedSha,
        replace,
      });
      if (outcome.kind === 'conflict') {
        setState({ kind: 'conflict', reason: outcome.reason, name: saveName, path });
        return;
      }
      editor.setMeta({
        ...editor.meta,
        name: saveName,
        github: { repository: label, path, sha: outcome.sha },
      });
      setName(saveName);
      setNote('');
      setState({ kind: 'saved', name: saveName, url: outcome.commitUrl });
    } catch (failure) {
      setState({ kind: 'error', failure });
    }
  };

  const saveCopy = async (target: RepositoryName, saveName: string) => {
    setState({ kind: 'busy' });
    try {
      const taken = (await github.list()).entries.map((program) => program.name);
      await saveToGitHub(target, nextFreeName(saveName, taken), false);
    } catch (failure) {
      setState({ kind: 'error', failure });
    }
  };

  const where = repository && (
    <a href={folderUrl(repository, folder)} target="_blank" rel="noreferrer">
      {repositoryLabel(repository)}
      {folder ? ` › ${folder}` : ''}
    </a>
  );

  return (
    <Dialog title={words('files.saveProgram')} onClose={onClose} testId="save-dialog">
      <label className="field">
        <span className="field-label">{words('files.name')}</span>
        <input
          className="field-input"
          value={name}
          maxLength={PROGRAM_NAME_MAX_LENGTH}
          onChange={(event) => {
            setName(event.target.value);
            if (state.kind !== 'busy') setState({ kind: 'idle' });
          }}
          spellCheck={false}
          data-testid="program-name"
        />
      </label>

      <section className="dialog-section" aria-labelledby="save-computer-heading">
        <h3 id="save-computer-heading">{words('files.onComputer')}</h3>
        <p className="muted">
          <Say
            k="files.downloadsProgram"
            slots={{
              file: <strong>{programFileName(programName)}</strong>,
              load: <strong>{words('files.load')}</strong>,
            }}
          />
        </p>
        <button
          type="button"
          className="button"
          onClick={saveToComputer}
          disabled={busy}
          data-testid="save-computer"
        >
          {words('files.saveComputer')}
        </button>
        {state.kind === 'downloaded' && (
          <p className="notice notice-ok" role="status">
            <Say k="files.downloaded" slots={{ file: <strong>{state.fileName}</strong> }} />
          </p>
        )}
      </section>

      <section className="dialog-section" aria-labelledby="save-github-heading">
        <h3 id="save-github-heading">{words('files.onGitHub')}</h3>
        {repository ? (
          <>
            <p className="muted">
              <Say k="files.savesInto" slots={{ where }} />{' '}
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
                    placeholder={words('files.changeExample')}
                    data-testid="save-note"
                  />
                </label>
                {author && (
                  <p className="field-hint" data-testid="save-author-note">
                    {words('files.authorProgram', { author })}
                  </p>
                )}
                <button
                  type="button"
                  className="button button-primary"
                  onClick={() => void saveToGitHub(repository, programName, false)}
                  disabled={busy}
                  data-testid="save-github"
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
            <p className="muted">{words('files.keepPrograms')}</p>
            <button type="button" className="button" onClick={onSetUpGitHub}>
              {words('github.setUp')}
            </button>
          </>
        )}

        {state.kind === 'saved' && repository && (
          <p className="notice notice-ok" role="status" data-testid="save-result">
            <Say k="files.saved" slots={{ name: <strong>{state.name}</strong> }} />{' '}
            {state.url && (
              <a href={state.url} target="_blank" rel="noreferrer">
                {words('files.seeIt')}
              </a>
            )}
          </p>
        )}
        {state.kind === 'error' && (
          <p className="notice notice-error" role="alert" data-testid="save-result">
            {describeGitHubError(state.failure, locale)}
          </p>
        )}
        {state.kind === 'conflict' && repository && (
          <div className="notice notice-warn" role="alert" data-testid="save-conflict">
            <p>
              {state.reason === 'exists' ? (
                <Say k="files.existsProgram" slots={{ name: <strong>{state.name}</strong> }} />
              ) : (
                <>
                  <Say k="files.changedProgram" slots={{ name: <strong>{state.name}</strong> }} />{' '}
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
                data-testid="save-copy"
              >
                {words('files.saveCopyProgram')}
              </button>
              <button
                type="button"
                className="button button-small"
                onClick={() => void saveToGitHub(repository, state.name, true)}
                data-testid="save-replace"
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
