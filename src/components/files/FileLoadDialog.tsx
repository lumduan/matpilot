'use client';

import { useEffect, useRef, useState } from 'react';
import { Dialog } from '@/components/Dialog';
import { PageIcon } from '@/components/PageIcon';
import { describeGitHubError, describeSize, kindNoun } from '@/components/blocks/describe';
import { StartCard } from '@/components/start/StartCards';
import type { GitHubStore } from '@/hooks/useGitHub';
import { useLocale } from '@/hooks/useLocale';
import type { FileKind, RemoteEntry } from '@/lib/github/files';
import { FOLDER_LIST_LIMIT } from '@/lib/github/client';
import { repositoryLabel } from '@/lib/github/repository';
import type { WordKey } from '@/lib/i18n/words';
import { FilePlaces, TeamPlace, pageOfKind } from './FilePlaces';

type RemoteState =
  | { readonly kind: 'loading' }
  | { readonly kind: 'ready'; readonly entries: readonly RemoteEntry[]; readonly cut: boolean }
  | { readonly kind: 'error'; readonly failure: unknown };

export type OpenResult =
  | { readonly ok: true; readonly id: string; readonly name: string }
  | { readonly ok: false; readonly message: string };

/** What went wrong, kept as words where it can be, so it is said in the language shown. */
type LoadError =
  | { readonly key: WordKey; readonly name?: string }
  | { readonly message: string }
  | { readonly failure: unknown };

/**
 * Load a robot or a mat (ADR 0016): a file on this computer, or one in the team's GitHub folder,
 * with the GitHub set up for programs (ADR 0011).
 */
export function FileLoadDialog({
  title,
  kind,
  github,
  maxBytes,
  open,
  openingLabel,
  onOpened,
  onClose,
  onSetUpGitHub,
}: {
  title: string;
  kind: FileKind;
  github: GitHubStore;
  /** Larger files on this computer are refused before they are read. */
  maxBytes: number;
  /** Opens a file's text; the robot or mat it became. */
  open: (text: string) => Promise<OpenResult>;
  /** What a file's button says while it is opened (by default, "Opening…"). */
  openingLabel?: string;
  onOpened: (message: string) => void;
  onClose: () => void;
  onSetUpGitHub: () => void;
}) {
  const { locale, words } = useLocale();
  const fileInput = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<LoadError | null>(null);
  const [opening, setOpening] = useState<string | null>(null);
  const [remote, setRemote] = useState<RemoteState>({ kind: 'loading' });
  const [request, setRequest] = useState(0);
  const repository = github.configured ? github.repository : null;
  const folder = github.folder ?? '';
  const { listKind } = github;
  const page = pageOfKind(kind);
  const noun = kindNoun(words, kind);
  const nouns = kindNoun(words, kind, true);
  const opensLabel = openingLabel ?? words('files.opening');

  useEffect(() => {
    if (!repository) return;
    let current = true;
    listKind(kind).then(
      ({ entries, cut }) => current && setRemote({ kind: 'ready', entries, cut }),
      (failure: unknown) => current && setRemote({ kind: 'error', failure }),
    );
    return () => {
      current = false;
    };
  }, [repository, listKind, kind, request]);

  const errorText =
    error === null
      ? null
      : 'failure' in error
        ? describeGitHubError(error.failure, locale)
        : 'message' in error
          ? error.message
          : words(error.key, { noun, name: error.name ?? '' });

  const fromComputer = async (file: File) => {
    setError(null);
    if (file.size > maxBytes) {
      setError({ key: 'files.tooLarge' });
      return;
    }
    setOpening('computer');
    try {
      const result = await open(await file.text());
      if (result.ok) onOpened(words('files.openedKind', { noun, name: result.name }));
      else setError({ message: result.message });
    } catch (failure) {
      setError({ failure });
    } finally {
      setOpening(null);
    }
  };

  const fromGitHub = async (entry: RemoteEntry) => {
    if (!repository) return;
    setError(null);
    setOpening(entry.path);
    try {
      const file = await github.read(entry.path);
      if (!file) {
        setError({ key: 'files.gone', name: entry.name });
        return;
      }
      const result = await open(file.text);
      if (!result.ok) {
        setError({ message: result.message });
        return;
      }
      github.setLink(result.id, {
        repository: repositoryLabel(repository),
        path: file.path,
        sha: file.sha,
      });
      onOpened(words('files.openedKindGitHub', { noun, name: result.name }));
    } catch (failure) {
      setError({ failure });
    } finally {
      setOpening(null);
    }
  };

  return (
    <Dialog title={title} page={page} onClose={onClose} testId="file-load-dialog">
      {errorText && (
        <p className="notice notice-error" role="alert" data-testid="file-load-error">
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
          if (file) void fromComputer(file);
        }}
        data-testid="file-load-input"
      />
      <FilePlaces>
        <StartCard
          picture="open-file"
          word={words('files.fromComputer')}
          line={opening === 'computer' ? opensLabel : words('files.choose')}
          onPress={() => fileInput.current?.click()}
          disabled={opening !== null}
          testId="file-load-computer"
        />
        {!repository && (
          <StartCard
            picture="team-open"
            word={words('files.fromGitHub')}
            line={words('files.teamShelf')}
            onPress={onSetUpGitHub}
            testId="file-setup-github"
          />
        )}
      </FilePlaces>

      {repository && (
        <TeamPlace
          headingId="file-load-github"
          title={words('files.fromGitHub')}
          repository={repository}
          folder={folder}
          onRefresh={() => {
            setRemote({ kind: 'loading' });
            setRequest((count) => count + 1);
          }}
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
            (remote.entries.length === 0 ? (
              <p className="muted" data-testid="file-github-empty">
                {words('files.noneYet', { nouns })}
              </p>
            ) : (
              <ul className="program-list" data-testid="file-github-list">
                {remote.entries.map((entry) => (
                  <li key={entry.path}>
                    <button
                      type="button"
                      className="program-list-item"
                      onClick={() => void fromGitHub(entry)}
                      disabled={opening !== null}
                    >
                      <PageIcon page={page} />
                      <span className="program-list-name">{entry.name}</span>
                      <span className="program-list-meta">
                        {opening === entry.path ? opensLabel : describeSize(entry.size)}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            ))}
        </TeamPlace>
      )}
    </Dialog>
  );
}
