'use client';

import Link from 'next/link';
import { Dialog } from '@/components/Dialog';
import type { OfflineClient, OfflineView } from '@/lib/offline/client';
import { sizeText } from '@/lib/offline/files';
import type { WorkerStatus } from '@/lib/offline/protocol';
import { percentSaved } from '@/lib/offline/words';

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
  return (
    <Dialog title="MatPilot on this device" onClose={onClose} testId="offline-dialog">
      <div className="offline-dialog">
        <UpdateSection view={view} client={client} />
        <InstallSection view={view} client={client} />
        <CopySection view={view} client={client} />
        <p className="offline-note">
          Going to a competition? Read{' '}
          <Link href="/docs/grown-ups#offline-title" onClick={onClose}>
            Without the internet
          </Link>{' '}
          in the Docs first.
        </p>
      </div>
    </Dialog>
  );
}

function UpdateSection({ view, client }: { view: OfflineView; client: OfflineClient }) {
  if (view.updateReady) {
    return (
      <section className="offline-section offline-update" data-testid="offline-update">
        <h3>A new version is ready</h3>
        <p>
          Reloading starts this page again with the new version. Stop a program that is running on
          the hub first.
        </p>
        <button
          type="button"
          className="button button-primary"
          data-testid="offline-reload"
          onClick={() => client.applyUpdate()}
        >
          Reload now
        </button>
      </section>
    );
  }
  if (view.updatedElsewhere) {
    return (
      <section className="offline-section offline-update" data-testid="offline-update">
        <h3>MatPilot was updated</h3>
        <p>Another tab switched to the new version. This page is still the older one.</p>
        <button
          type="button"
          className="button button-primary"
          onClick={() => window.location.reload()}
        >
          Reload this page
        </button>
      </section>
    );
  }
  if (view.next?.state === 'saving') {
    return (
      <section className="offline-section">
        <h3>A new version is being saved</h3>
        <Progress status={view.next} />
        <p>The version you are using keeps working meanwhile.</p>
      </section>
    );
  }
  return null;
}

function InstallSection({ view, client }: { view: OfflineView; client: OfflineClient }) {
  let body;
  if (view.support === 'insecure') {
    const secure =
      typeof window === 'undefined'
        ? null
        : `https://${window.location.host}${window.location.pathname}`;
    body = (
      <p>
        This address starts with <code>http://</code>, where browsers do not install apps.{' '}
        {secure && <a href={secure}>Open the secure address</a>} to install MatPilot or keep it for
        use without the internet.
      </p>
    );
  } else if (view.installed) {
    body = <p>MatPilot is installed on this device, and opens in its own window.</p>;
  } else if (view.canInstall) {
    body = (
      <>
        <p>
          MatPilot opens in its own window, like an app, and keeps a copy on this device for use
          without the internet.
        </p>
        <button
          type="button"
          className="button button-primary"
          data-testid="offline-install"
          onClick={() => void client.install()}
        >
          Install MatPilot
        </button>
      </>
    );
  } else {
    body = (
      <ul className="offline-how">
        <li>
          <strong>Chrome or Edge</strong> (a computer, a Chromebook, Android): the install icon at
          the right of the address bar, or Install in the browser&apos;s menu. If MatPilot is
          already installed, open it from your apps.
        </li>
        <li>
          <strong>Safari on an iPhone or iPad:</strong> Share, then Add to Home Screen. The Learn
          course and the simulation work there; a hub needs Chrome or Edge.
        </li>
        <li>
          <strong>Safari on a Mac:</strong> File, then Add to Dock.
        </li>
      </ul>
    );
  }
  return (
    <section className="offline-section">
      <h3>Install as an app</h3>
      {body}
    </section>
  );
}

const STOPPED: Record<NonNullable<WorkerStatus['error']>, string> = {
  network: 'the internet was lost.',
  changed: 'a new version of MatPilot came out meanwhile. Reload the page, then try again.',
  space: 'this device has no space left for it.',
  other: 'something went wrong.',
};

function CopySection({ view, client }: { view: OfflineView; client: OfflineClient }) {
  if (view.support !== 'yes') return null;
  const copy = view.copy;
  let body;
  if (copy === null) {
    body = <p>Checking…</p>;
  } else if (copy.state === 'off') {
    body = (
      <>
        <p>
          Keep a copy of MatPilot on this device: every page, the compiler, the simulation, the
          Learn course and the LEGO® parts, about {sizeText(copy.bytesTotal)}.
        </p>
        <button
          type="button"
          className="button button-primary"
          data-testid="offline-keep"
          onClick={() => void client.keep()}
        >
          Keep on this device
        </button>
      </>
    );
  } else if (copy.state === 'saving' || copy.state === 'paused') {
    body = (
      <>
        <Progress status={copy} />
        <p>
          {copy.state === 'paused'
            ? 'Paused. It goes on by itself when the internet is back.'
            : 'You can go on using MatPilot meanwhile.'}
        </p>
      </>
    );
  } else if (copy.state === 'stopped') {
    body = (
      <>
        <Progress status={copy} />
        <p role="alert">Saving stopped: {STOPPED[copy.error ?? 'other']}</p>
        <button type="button" className="button" onClick={() => void client.keep()}>
          Try again
        </button>
      </>
    );
  } else {
    body = (
      <>
        <p className="offline-ready" data-testid="offline-ready">
          ✓ Ready: MatPilot works on this device without the internet
          {copy.built && <> (the version of {builtText(copy.built)})</>}.
        </p>
        <p>
          Everything works without the internet except saving or loading on GitHub and the AI
          helper. Connecting to the hub, with Bluetooth or the USB cable, needs no internet.
        </p>
        {view.persisted === false && (
          <p className="offline-warn">
            The browser may remove the copy when the device runs short of space. Installing MatPilot
            as an app helps it keep the copy.
          </p>
        )}
        <button
          type="button"
          className="button"
          data-testid="offline-remove"
          onClick={() => void client.remove()}
        >
          Remove the copy
        </button>
      </>
    );
  }
  return (
    <section className="offline-section">
      <h3>Use without the internet</h3>
      {body}
    </section>
  );
}

function Progress({ status }: { status: WorkerStatus }) {
  return (
    <div className="offline-progress">
      <progress max={100} value={percentSaved(status)} aria-label="Saved" />
      <span>
        {status.filesDone.toLocaleString('en')} of {status.filesTotal.toLocaleString('en')} files ·{' '}
        {sizeText(status.bytesDone)} of {sizeText(status.bytesTotal)}
      </span>
    </div>
  );
}

function builtText(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}
