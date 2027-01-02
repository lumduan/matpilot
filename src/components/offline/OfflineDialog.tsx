'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Dialog } from '@/components/Dialog';
import { Say } from '@/components/Say';
import { useSavedLessons } from '@/hooks/useLessonSource';
import { useLocale } from '@/hooks/useLocale';
import { DATE_LOCALES, LOCALE_NAMES, type Locale } from '@/lib/i18n/locales';
import type { WordKey, Words } from '@/lib/i18n/words';
import type { CheckResult, OfflineClient, OfflineView } from '@/lib/offline/client';
import { sizeText } from '@/lib/offline/files';
import type { WorkerStatus } from '@/lib/offline/protocol';
import { percentSaved } from '@/lib/offline/words';
import { clipLocaleFor, LESSONS } from '@/lib/learn/lessons/lessons';
import { savedLessons } from '@/lib/learn/lessons/saved';
import { SITE_URL } from '@/lib/project';

/**
 * MatPilot on this device (ADR 0024): installing it as an app, keeping a copy for use without
 * the internet, and a new version when there is one.
 */
export function OfflineDialog({
  view,
  client,
  onClose,
}: {
  readonly view: OfflineView;
  readonly client: OfflineClient;
  readonly onClose: () => void;
}) {
  const { words } = useLocale();
  return (
    <Dialog title={words('offline.title')} onClose={onClose} testId="offline-dialog">
      <div className="offline-dialog">
        <UpdateSection view={view} client={client} />
        <InstallSection view={view} client={client} />
        <CopySection view={view} client={client} />
        <ClipsSection />
        <VersionsSection view={view} client={client} />
        <p className="offline-note">
          <Say
            k="offline.note"
            slots={{
              link: (
                <Link href="/docs/grown-ups#offline-title" onClick={onClose}>
                  {words('offline.noteLink')}
                </Link>
              ),
            }}
          />
        </p>
      </div>
    </Dialog>
  );
}

function UpdateSection({ view, client }: { view: OfflineView; client: OfflineClient }) {
  const { words } = useLocale();
  if (view.updateReady) {
    return (
      <section className="offline-section offline-update" data-testid="offline-update">
        <h3>{words('offline.newReady')}</h3>
        <p>{words('offline.reloadText')}</p>
        <button
          type="button"
          className="button button-primary"
          data-testid="offline-reload"
          onClick={() => client.applyUpdate()}
        >
          {words('offline.reloadNow')}
        </button>
      </section>
    );
  }
  if (view.updatedElsewhere) {
    return (
      <section className="offline-section offline-update" data-testid="offline-update">
        <h3>{words('offline.updated')}</h3>
        <p>{words('offline.otherTab')}</p>
        <button
          type="button"
          className="button button-primary"
          onClick={() => window.location.reload()}
        >
          {words('offline.reloadPage')}
        </button>
      </section>
    );
  }
  if (view.next?.state === 'saving') {
    return (
      <section className="offline-section">
        <h3>{words('offline.nextSaving')}</h3>
        <Progress status={view.next} />
        <p>{words('offline.meanwhile')}</p>
      </section>
    );
  }
  return null;
}

function InstallSection({ view, client }: { view: OfflineView; client: OfflineClient }) {
  const { words } = useLocale();
  let body;
  if (view.support === 'insecure') {
    // The site's own address, never this one with https://: a computer in the room that gives
    // MatPilot away has no https:// address (ADR 0057).
    const secure = `${SITE_URL}${typeof window === 'undefined' ? '/' : window.location.pathname}`;
    body = (
      <>
        <p>
          <Say k="offline.insecure" slots={{ http: <code>http://</code> }} />{' '}
          <Say
            k="offline.insecureOpen"
            slots={{ link: <a href={secure}>{words('offline.secureLink')}</a> }}
          />
        </p>
        <p>{words('offline.insecureRoom')}</p>
      </>
    );
  } else if (view.installed) {
    body = <p>{words('offline.installed')}</p>;
  } else if (view.canInstall) {
    body = (
      <>
        <p>{words('offline.canInstall')}</p>
        <button
          type="button"
          className="button button-primary"
          data-testid="offline-install"
          onClick={() => void client.install()}
        >
          {words('offline.installButton')}
        </button>
      </>
    );
  } else {
    body = (
      <ul className="offline-how">
        <li>
          <strong>{words('offline.how.chrome')}</strong> {words('offline.how.chromeText')}
        </li>
        <li>
          <strong>{words('offline.how.ios')}</strong> {words('offline.how.iosText')}
        </li>
        <li>
          <strong>{words('offline.how.mac')}</strong> {words('offline.how.macText')}
        </li>
      </ul>
    );
  }
  return (
    <section className="offline-section">
      <h3>{words('offline.installTitle')}</h3>
      {body}
    </section>
  );
}

const STOPPED: Record<NonNullable<WorkerStatus['error']>, WordKey> = {
  network: 'offline.stopped.network',
  changed: 'offline.stopped.changed',
  space: 'offline.stopped.space',
  other: 'offline.stopped.other',
};

function CopySection({ view, client }: { view: OfflineView; client: OfflineClient }) {
  const { locale, words } = useLocale();
  if (view.support !== 'yes') return null;
  const copy = view.copy;
  let body;
  if (copy === null) {
    body = <p>{words('offline.checking')}</p>;
  } else if (copy.state === 'off') {
    body = (
      <>
        <p>{words('offline.keepText', { size: sizeText(copy.bytesTotal) })}</p>
        <button
          type="button"
          className="button button-primary"
          data-testid="offline-keep"
          onClick={() => void client.keep()}
        >
          {words('offline.keep')}
        </button>
      </>
    );
  } else if (copy.state === 'saving' || copy.state === 'paused') {
    body = (
      <>
        <Progress status={copy} />
        <p>{copy.state === 'paused' ? words('offline.paused') : words('offline.goOn')}</p>
      </>
    );
  } else if (copy.state === 'stopped') {
    body = (
      <>
        <Progress status={copy} />
        <p role="alert">
          {words('offline.stopped', { reason: words(STOPPED[copy.error ?? 'other']) })}
        </p>
        <button type="button" className="button" onClick={() => void client.keep()}>
          {words('level.tryAgain')}
        </button>
      </>
    );
  } else {
    body = (
      <>
        <p className="offline-ready" data-testid="offline-ready">
          {copy.built
            ? words('offline.readyBuilt', { date: builtText(copy.built, locale) })
            : words('offline.readyText')}
        </p>
        <p>{words('offline.works')}</p>
        {view.persisted === false && <p className="offline-warn">{words('offline.mayRemove')}</p>}
        <button
          type="button"
          className="button"
          data-testid="offline-remove"
          onClick={() => void client.remove()}
        >
          {words('offline.remove')}
        </button>
      </>
    );
  }
  return (
    <section className="offline-section">
      <h3>{words('offline.copyTitle')}</h3>
      {body}
    </section>
  );
}

/**
 * The lesson clips kept on this device (ADR 0030 D8, the maintainer's ask of 2026-12-18 15:38):
 * how many and how much, Save all in the site's language (its size first; a clip is one file per
 * language since 2026-12-18 ~19:00) and Remove all. They are not part of the copy above: each is
 * saved from its player on the Learn page, or all of them here.
 */
function ClipsSection() {
  const { locale, words } = useLocale();
  const view = useSavedLessons();
  if (!view.possible) return null;
  const store = savedLessons();
  const count = view.units.size;
  const saving = view.saving;
  const clipLocale = clipLocaleFor(locale);
  const toSave = LESSONS.filter((lesson) => !store.has(lesson, clipLocale)).length;
  return (
    <section className="offline-section" data-testid="offline-clips" data-count={count}>
      <h3>{words('clips.title')}</h3>
      <p data-testid="offline-clips-summary">
        {count === 0
          ? words('clips.none')
          : words('clips.summary', { n: count, total: LESSONS.length, size: sizeText(view.bytes) })}
      </p>
      {saving ? (
        <div className="offline-progress" role="status" data-testid="offline-clips-saving">
          <progress max={saving.total} value={saving.done} />
          <span>
            {words('clips.savingAll', {
              clip: saving.clip,
              clips: saving.clips,
              percent: Math.floor((saving.done / Math.max(1, saving.total)) * 100),
            })}
          </span>
          <button type="button" className="button button-small" onClick={() => store.stop()}>
            {words('clips.stop')}
          </button>
        </div>
      ) : (
        <div className="offline-clips-buttons">
          {toSave > 0 && (
            <button
              type="button"
              className="button"
              onClick={() => void store.saveAll(clipLocale)}
              data-testid="offline-clips-save-all"
            >
              {words('clips.saveAll', {
                n: toSave,
                language: LOCALE_NAMES[clipLocale],
                size: sizeText(store.bytesToSave(clipLocale)),
              })}
            </button>
          )}
          {count > 0 && (
            <button
              type="button"
              className="button"
              onClick={() => void store.removeAll()}
              data-testid="offline-clips-remove-all"
            >
              {words('clips.removeAll')}
            </button>
          )}
        </div>
      )}
      {view.failed && (
        <p className="offline-warn">{words(`lesson.saveFailed.${view.failed.why}` as WordKey)}</p>
      )}
      <p className="offline-note">{words('clips.note')}</p>
    </section>
  );
}

const CHECKED: Record<CheckResult, WordKey> = {
  newer: 'offline.checked.newer',
  newest: 'offline.checked.newest',
  offline: 'offline.checked.offline',
  failed: 'offline.checked.failed',
};

/** How this device takes new versions (ADR 0024, D10), and a check by hand. */
function VersionsSection({ view, client }: { view: OfflineView; client: OfflineClient }) {
  const { words } = useLocale();
  const [checked, setChecked] = useState<CheckResult | 'checking' | null>(null);
  // Without the copy every new version arrives at once, as on any website.
  if (view.support !== 'yes' || view.copy === null || view.copy.state === 'off') return null;
  return (
    <section className="offline-section">
      <h3>{words('offline.versions')}</h3>
      <p>{words('offline.versionsText')}</p>
      <fieldset className="offline-choice">
        <legend>{words('offline.whenReady')}</legend>
        <label>
          <input
            type="radio"
            name="update-mode"
            value="ask"
            data-testid="update-mode-ask"
            checked={view.updateMode === 'ask'}
            onChange={() => client.setUpdateMode('ask')}
          />{' '}
          {words('offline.ask')}
        </label>
        <label>
          <input
            type="radio"
            name="update-mode"
            value="on-open"
            data-testid="update-mode-on-open"
            checked={view.updateMode === 'on-open'}
            onChange={() => client.setUpdateMode('on-open')}
          />{' '}
          {words('offline.onOpen')}
        </label>
      </fieldset>
      <button
        type="button"
        className="button"
        data-testid="update-check"
        disabled={checked === 'checking'}
        onClick={() => {
          setChecked('checking');
          void client.checkNow().then(setChecked);
        }}
      >
        {words('offline.checkNow')}
      </button>
      {checked !== null && (
        <p role="status" data-testid="update-check-result">
          {checked === 'checking' ? words('offline.checking') : words(CHECKED[checked])}
        </p>
      )}
    </section>
  );
}

function Progress({ status }: { status: WorkerStatus }) {
  const { words } = useLocale();
  return (
    <div className="offline-progress">
      <progress max={100} value={percentSaved(status)} aria-label={words('offline.saved')} />
      <span>{progressText(words, status)}</span>
    </div>
  );
}

/** "12 of 340 files · 1.2 MB of 40 MB". */
function progressText(words: Words, status: WorkerStatus): string {
  return words('offline.progress', {
    files: status.filesDone.toLocaleString('en'),
    total: status.filesTotal.toLocaleString('en'),
    size: sizeText(status.bytesDone),
    totalSize: sizeText(status.bytesTotal),
  });
}

/** When the copy's version was built, in the language shown (Thai dates by Thailand's calendar). */
function builtText(iso: string, locale: Locale): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString(DATE_LOCALES[locale], {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}
