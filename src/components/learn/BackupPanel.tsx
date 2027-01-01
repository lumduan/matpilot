'use client';

import { useRouter } from 'next/navigation';
import { useRef, useState, type ReactNode } from 'react';
import { Icon } from '@/components/Icon';
import { useBackup, type RestoreReport } from '@/hooks/useBackup';
import { useLearners } from '@/hooks/useLearners';
import { useLocale, useWords } from '@/hooks/useLocale';
import type { Backup } from '@/lib/backup/backup';
import { DATE_LOCALES } from '@/lib/i18n/locales';
import type { Said } from '@/lib/learn/said';
import { useLearnerLabel } from './LearnersPicker';

type State =
  | { readonly kind: 'idle' }
  /** Back up: whose progress goes in it, when there is more than one learner. */
  | { readonly kind: 'whose' }
  | { readonly kind: 'busy'; readonly text: string }
  | { readonly kind: 'saved'; readonly file: string }
  /** A backup read, waiting for Restore or Cancel. */
  | { readonly kind: 'read'; readonly file: string; readonly backup: Backup }
  | { readonly kind: 'restored'; readonly file: string; readonly report: RestoreReport }
  | { readonly kind: 'refused'; readonly said: Said }
  | { readonly kind: 'failed'; readonly why: string };

/**
 * Back up and Restore (ADR 0031, D5), two small buttons at the Learn map's top, after `children`,
 * and under them what they say: one file with
 * the learners' progress (one learner's, or everyone's), the levels made here, the robots, the
 * mats and their paths, and the programs of the Blocks page and the Program & Monitor page. A file
 * opened is read part by part and summed up before anything is restored; restoring adds what is
 * missing and deletes nothing.
 */
export function BackupPanel({ children }: { readonly children?: ReactNode }) {
  const backup = useBackup();
  const learners = useLearners();
  const words = useWords();
  const { locale } = useLocale();
  const label = useLearnerLabel();
  const [state, setState] = useState<State>({ kind: 'idle' });
  const picker = useRef<HTMLInputElement>(null);
  const busy = state.kind === 'busy';
  const index = Math.max(
    0,
    learners.list.findIndex((each) => each.id === learners.current.id),
  );

  const save = async (scope: 'current' | 'all') => {
    setState({ kind: 'busy', text: words('backup.saving') });
    try {
      const file = await backup.save(scope);
      // Null: the page is inside another app, and a window says so.
      setState(file === null ? { kind: 'idle' } : { kind: 'saved', file });
    } catch (error) {
      setState({ kind: 'failed', why: error instanceof Error ? error.message : String(error) });
    }
  };
  const open = async (file: File | undefined) => {
    if (!file) return;
    setState({ kind: 'busy', text: words('backup.reading') });
    const parsed = await backup.inspect(file);
    setState(
      parsed.ok
        ? { kind: 'read', file: file.name, backup: parsed.backup }
        : { kind: 'refused', said: parsed.said },
    );
  };
  const restore = async (file: string, read: Backup) => {
    setState({ kind: 'busy', text: words('backup.restoring', { done: 0, total: 1 }) });
    try {
      const report = await backup.restore(read, (done, total) =>
        setState({ kind: 'busy', text: words('backup.restoring', { done, total }) }),
      );
      setState({ kind: 'restored', file, report });
    } catch (error) {
      setState({ kind: 'failed', why: error instanceof Error ? error.message : String(error) });
    }
  };
  const levels = (n: number) => (n === 1 ? words('learn.oneLevel') : words('learn.levels', { n }));

  return (
    <div className="learn-backup" data-testid="learn-backup">
      <div className="learn-tools">
        {children}
        <button
          type="button"
          className="learn-tool"
          title={words('backup.saveTitle')}
          onClick={() =>
            learners.list.length > 1 ? setState({ kind: 'whose' }) : void save('all')
          }
          disabled={busy || !learners.loaded}
          data-testid="backup-save"
        >
          <Icon name="backup" /> {words('backup.save')}
        </button>
        <button
          type="button"
          className="learn-tool"
          title={words('backup.restoreTitle')}
          onClick={() => picker.current?.click()}
          disabled={busy || !learners.loaded}
          data-testid="backup-restore"
        >
          <Icon name="folder" /> {words('backup.restore')}
        </button>
        <input
          ref={picker}
          type="file"
          accept=".json,application/json"
          hidden
          onChange={(event) => {
            void open(event.target.files?.[0]);
            event.target.value = '';
          }}
          data-testid="backup-input"
        />
      </div>
      {state.kind === 'whose' && (
        <div className="notice learn-backup-choice" data-testid="backup-whose">
          <p>{words('backup.whose')}</p>
          <div className="learn-progress-file">
            <button
              type="button"
              className="button button-small"
              onClick={() => void save('current')}
              data-testid="backup-current"
            >
              {words('backup.justOne', { name: label(learners.current, index) })}
            </button>
            <button
              type="button"
              className="button button-small"
              onClick={() => void save('all')}
              data-testid="backup-all"
            >
              {words('backup.everyone', { n: learners.list.length })}
            </button>
            <button
              type="button"
              className="button button-small"
              onClick={() => setState({ kind: 'idle' })}
            >
              {words('learners.cancel')}
            </button>
          </div>
        </div>
      )}
      {state.kind === 'busy' && (
        <p className="notice" role="status" data-testid="backup-busy">
          {state.text}
        </p>
      )}
      {state.kind === 'saved' && (
        <p className="notice notice-ok" role="status" data-testid="backup-note">
          {words('backup.saved', { file: state.file })}
        </p>
      )}
      {state.kind === 'refused' && (
        <p className="notice notice-error" role="status" data-testid="backup-note">
          {words(state.said.key)}
        </p>
      )}
      {state.kind === 'failed' && (
        <p className="notice notice-error" role="status" data-testid="backup-note">
          {words('backup.failed', { why: state.why })}
        </p>
      )}
      {state.kind === 'read' && (
        <div className="notice learn-backup-choice" data-testid="backup-summary">
          <p>
            {state.backup.savedAt
              ? words('backup.holdsDated', {
                  file: state.file,
                  date: new Date(state.backup.savedAt).toLocaleDateString(DATE_LOCALES[locale], {
                    day: 'numeric',
                    month: 'long',
                    year: 'numeric',
                  }),
                })
              : words('backup.holds', { file: state.file })}
          </p>
          <ul>
            {state.backup.learners.map((learner, k) => (
              <li key={`${learner.id}-${k}`}>
                {words('backup.learner', {
                  name: learner.name.trim() || words('learners.unnamed', { n: k + 1 }),
                  count: levels(
                    Object.values(learner.progress.levels).filter((each) => each.passed).length,
                  ),
                })}
              </li>
            ))}
            <li>{words('backup.ownLevels', { n: state.backup.ownLevels.length })}</li>
            <li>{words('backup.robots', { n: state.backup.robots.length })}</li>
            <li>
              {words('backup.mats', {
                n: state.backup.mats.length,
                paths: state.backup.mats.filter((each) => each.path.length > 0).length,
              })}
            </li>
            {state.backup.program && (
              <li>{words('backup.program', { name: state.backup.program.name })}</li>
            )}
            {state.backup.python !== null && <li>{words('backup.python')}</li>}
            {state.backup.skipped > 0 && (
              <li>{words('backup.skipped', { n: state.backup.skipped })}</li>
            )}
          </ul>
          <p>{words('backup.rule')}</p>
          <div className="learn-progress-file">
            <button
              type="button"
              className="button button-small button-primary"
              onClick={() => void restore(state.file, state.backup)}
              data-testid="backup-restore-now"
            >
              {words('backup.restoreNow')}
            </button>
            <button
              type="button"
              className="button button-small"
              onClick={() => setState({ kind: 'idle' })}
            >
              {words('learners.cancel')}
            </button>
          </div>
        </div>
      )}
      {state.kind === 'restored' && (
        <>
          <p className="notice notice-ok" role="status" data-testid="backup-note">
            {words('backup.restored', {
              file: state.file,
              merged: state.report.merged,
              learners: state.report.learners,
              added: state.report.added,
              same: state.report.same,
            })}
            {state.report.paths > 0 && (
              <> {words('backup.restoredPaths', { n: state.report.paths })}</>
            )}
            {state.report.programPut !== null && (
              <> {words('backup.programPut', { name: state.report.programPut })}</>
            )}
            {state.report.pythonPut && <> {words('backup.pythonPut')}</>}
            {state.report.learnersLeft > 0 && (
              <> {words('backup.learnersLeft', { n: state.report.learnersLeft })}</>
            )}
            {state.report.failed > 0 && (
              <> {words('backup.restoredFailed', { n: state.report.failed })}</>
            )}
          </p>
          {state.report.programWaits && (
            <WaitingProgram
              id="backup-program"
              text={words('backup.programWaits', { name: state.report.programWaits.name })}
              onOpen={() => backup.handToBlocks(state.report.programWaits!)}
              onSave={() => backup.saveProgram(state.report.programWaits!)}
            />
          )}
          {state.report.pythonWaits !== null && (
            <WaitingProgram
              id="backup-python"
              text={words('backup.pythonWaits')}
              onSave={() => backup.savePython(state.report.pythonWaits!)}
            />
          )}
        </>
      )}
    </div>
  );
}

/**
 * A program in the backup that was not put on its page, as that page has another: open it there
 * (the Blocks page asks before it replaces anything, as it does for a Learn level's program), or
 * save it as a file of its own.
 */
function WaitingProgram({
  id,
  text,
  onOpen,
  onSave,
}: {
  id: string;
  text: string;
  onOpen?: () => Promise<boolean>;
  onSave: () => Promise<string | null>;
}) {
  const words = useWords();
  const router = useRouter();
  const [note, setNote] = useState<string | null>(null);
  const open = async () => {
    if (await onOpen?.()) router.push('/blocks');
    else setNote(words('backup.notHanded'));
  };
  const save = async () => {
    const file = await onSave();
    setNote(file === null ? null : words('backup.savedPart', { file }));
  };
  return (
    <div className="notice learn-backup-choice" data-testid={id}>
      <p>{text}</p>
      <div className="learn-progress-file">
        {onOpen && (
          <button
            type="button"
            className="button button-small"
            onClick={() => void open()}
            data-testid={`${id}-open`}
          >
            {words('backup.openOnBlocks')}
          </button>
        )}
        <button
          type="button"
          className="button button-small"
          onClick={() => void save()}
          data-testid={`${id}-save`}
        >
          {words('backup.saveAsFile')}
        </button>
      </div>
      {note && (
        <p role="status" data-testid={`${id}-note`}>
          {note}
        </p>
      )}
    </div>
  );
}
