'use client';

import { useEffect, useRef, useState } from 'react';
import { Dialog } from '@/components/Dialog';
import { PageIcon } from '@/components/PageIcon';
import { Say } from '@/components/Say';
import { FilePlaces, TeamPlace } from '@/components/files/FilePlaces';
import { StartCard } from '@/components/start/StartCards';
import type { BlocksEditor } from '@/hooks/useBlocksEditor';
import type { GitHubStore } from '@/hooks/useGitHub';
import { lastProgramText } from '@/hooks/useLastPrograms';
import { useLocale } from '@/hooks/useLocale';
import { PROGRAM_FILE_EXTENSION, type Refusal } from '@/lib/blocks/program-file';
import type { RemoteProgram } from '@/lib/github/programs';
import { FOLDER_LIST_LIMIT } from '@/lib/github/client';
import { repositoryLabel } from '@/lib/github/repository';
import type { Said } from '@/lib/learn/said';
import { describeGitHubError, describeSize, openedSaid, sayIn, sayRefusal } from './describe';
import { LastPrograms } from './LastPrograms';

/** Program files are a few kilobytes; anything this large is not one. */
const MAX_FILE_BYTES = 2_000_000;

type RemoteState =
  | { readonly kind: 'loading' }
  | { readonly kind: 'ready'; readonly programs: readonly RemoteProgram[]; readonly cut: boolean }
  | { readonly kind: 'error'; readonly failure: unknown };

/** What went wrong, kept as words, so it is said in the language shown. */
type LoadError = Said | Refusal | { readonly failure: unknown };

/** Load: open a program file from this computer or from the team's GitHub folder (ADR 0011). */
export function LoadDialog({
  editor,
  github,
  onClose,
  onOpened,
  onSetUpGitHub,
}: {
  readonly editor: BlocksEditor;
  readonly github: GitHubStore;
  readonly onClose: () => void;
  /** After a program was opened, with a message for the page. */
  readonly onOpened: (message: Said) => void;
  readonly onSetUpGitHub: () => void;
}) {
  const fileInput = useRef<HTMLInputElement>(null);
  const { locale, words } = useLocale();
  const [error, setError] = useState<LoadError | null>(null);
  const [opening, setOpening] = useState<string | null>(null);
  const repository = github.configured ? github.repository : null;
  const folder = github.folder ?? '';
  const [remote, setRemote] = useState<RemoteState>({ kind: 'loading' });
  const [listRequest, setListRequest] = useState(0);
  const { list } = github;

  useEffect(() => {
    if (!repository) return;
    let current = true;
    list().then(
      ({ entries, cut }) => current && setRemote({ kind: 'ready', programs: entries, cut }),
      (failure: unknown) => current && setRemote({ kind: 'error', failure }),
    );
    return () => {
      current = false;
    };
  }, [repository, list, listRequest]);

  const refresh = () => {
    setRemote({ kind: 'loading' });
    setListRequest((count) => count + 1);
  };

  const errorText =
    error === null
      ? null
      : 'failure' in error
        ? describeGitHubError(error.failure, locale)
        : 'message' in error
          ? sayRefusal(locale, error)
          : sayIn(locale, error);

  const opened = (file: { name: string; savedBy: string; savedAt: string }, fromGitHub: boolean) =>
    onOpened(openedSaid(file, fromGitHub, locale));

  const openFromComputer = async (file: File) => {
    setError(null);
    if (file.size > MAX_FILE_BYTES) {
      setError({ key: 'files.tooLargeProgram' });
      return;
    }
    let text: string;
    try {
      text = await file.text();
    } catch {
      setError({ key: 'learn.unreadable' });
      return;
    }
    const result = editor.openFile(text, file.name, null);
    if (!result.ok) setError(result);
    else opened(result.file, false);
  };

  const openFromGitHub = async (program: RemoteProgram) => {
    if (!repository) return;
    setError(null);
    setOpening(program.path);
    try {
      const file = await github.read(program.path);
      if (!file) {
        setError({ key: 'files.gone', values: { name: program.name } });
        return;
      }
      const result = editor.openFile(file.text, `${program.name}${PROGRAM_FILE_EXTENSION}`, {
        repository: repositoryLabel(repository),
        path: file.path,
        sha: file.sha,
      });
      if (!result.ok) setError(result);
      else opened(result.file, true);
    } catch (failure) {
      setError({ failure });
    } finally {
      setOpening(null);
    }
  };

  return (
    <Dialog title={words('files.loadProgram')} page="blocks" onClose={onClose} testId="load-dialog">
      {errorText && (
        <p className="notice notice-error" role="alert" data-testid="load-error">
          {errorText}
        </p>
      )}
      <input
        ref={fileInput}
        type="file"
        accept=".json,application/json"
        hidden
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = '';
          if (file) void openFromComputer(file);
        }}
        data-testid="load-file-input"
      />
      <FilePlaces>
        <StartCard
          picture="open-file"
          word={words('files.fromComputer')}
          line={words('files.choose')}
          onPress={() => fileInput.current?.click()}
          testId="load-computer"
        />
        {!repository && (
          <StartCard
            picture="team-open"
            word={words('files.fromGitHub')}
            line={words('files.teamShelf')}
            onPress={onSetUpGitHub}
            testId="load-setup-github"
          />
        )}
      </FilePlaces>

      <LastPrograms
        now={editor.savedTabs}
        onOpen={(program) => {
          const result = editor.openFile(lastProgramText(program), program.name, null);
          if (!result.ok) setError(result);
          else opened(result.file, false);
        }}
      />

      {repository && (
        <TeamPlace
          headingId="load-github-heading"
          title={words('files.fromGitHub')}
          repository={repository}
          folder={folder}
          onRefresh={refresh}
          onChange={onSetUpGitHub}
        >
          {remote.kind === 'loading' && <p className="muted">{words('files.looking')}</p>}
          {remote.kind === 'error' && (
            <p className="notice notice-error" role="alert">
              {describeGitHubError(remote.failure, locale)}
            </p>
          )}
          {remote.kind === 'ready' && remote.cut && (
            <p className="notice notice-warn" role="status" data-testid="github-folder-cut">
              {words('files.cut', { limit: FOLDER_LIST_LIMIT.toLocaleString('en') })}
            </p>
          )}
          {remote.kind === 'ready' &&
            (remote.programs.length === 0 ? (
              <p className="muted" data-testid="github-empty">
                {words('files.noPrograms')}
              </p>
            ) : (
              <ul className="program-list" data-testid="github-programs">
                {remote.programs.map((program) => (
                  <li key={program.path}>
                    <button
                      type="button"
                      className="program-list-item"
                      onClick={() => void openFromGitHub(program)}
                      disabled={opening !== null}
                    >
                      <PageIcon page="blocks" />
                      <span className="program-list-name">{program.name}</span>
                      <span className="program-list-meta">
                        {opening === program.path
                          ? words('files.opening')
                          : describeSize(program.size)}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            ))}
        </TeamPlace>
      )}

      <p className="muted file-note">
        <Say k="files.loadReplaces" slots={{ undo: <strong>{words('blocks.undo')}</strong> }} />
      </p>
    </Dialog>
  );
}
