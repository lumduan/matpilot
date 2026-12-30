'use client';

import { useState } from 'react';
import { Say } from '@/components/Say';
import { useBackup } from '@/hooks/useBackup';

/** Drawn here, not taken from Icon.tsx: this page is in every page's scripts, and that is 4 KB. */
function SleepingRobot() {
  return (
    <svg className="page-stopped-robot" viewBox="0 0 16 16" aria-hidden="true" focusable="false">
      <path d="M8 5.25V3M1 8.25v2.5M15 8.25v2.5" />
      <circle cx="8" cy="2.25" r="1" />
      <rect x="2.75" y="5.25" width="10.5" height="8.25" rx="2" />
      <path d="M5 8.5q1 .9 2 0M9 8.5q1 .9 2 0M7 11.25h2" />
    </svg>
  );
}

/**
 * What a page that broke down shows in its place. Without it Next.js shows its own, in English only
 * and with no way on. It says the work is still there, opens the page again (which is all it takes
 * when the site was renewed while the page stood open), and saves everything as one file for when the
 * page keeps breaking down over something that is kept. The line at the end is for a screenshot.
 *
 * Its links and buttons load the page anew: nothing of what broke down is used again.
 */
export default function PageStopped({ error }: { error: unknown }) {
  const { save } = useBackup();
  const [backup, setBackup] = useState<'idle' | 'busy' | { file: string } | 'failed'>('idle');
  const keep = () => {
    setBackup('busy');
    save('all').then(
      // No name: this browser saves no files, and has said so itself.
      (file) => setBackup(file ? { file } : 'idle'),
      () => setBackup('failed'),
    );
  };
  return (
    <main className="not-found page-stopped" data-testid="page-stopped">
      <SleepingRobot />
      <h1>
        <Say k="stopped.title" />
      </h1>
      <p>
        <Say k="stopped.kept" />
      </p>
      <div className="page-stopped-buttons">
        <button
          type="button"
          className="button button-primary"
          onClick={() => window.location.reload()}
          data-testid="page-stopped-again"
        >
          <Say k="stopped.again" />
        </button>
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- a page loaded anew */}
        <a href="/" className="button" data-testid="page-stopped-home">
          <Say k="stopped.home" />
        </a>
        <button
          type="button"
          className="button"
          onClick={keep}
          disabled={backup === 'busy'}
          data-testid="page-stopped-backup"
        >
          <Say k="stopped.backup" />
        </button>
      </div>
      <p role="status">
        {typeof backup === 'object' && <Say k="stopped.saved" slots={{ file: backup.file }} />}
        {backup === 'failed' && <Say k="stopped.failed" />}
      </p>
      <p className="field-hint">
        <Say k="stopped.line" />
      </p>
      <code className="page-stopped-line" lang="en" data-testid="page-stopped-line">
        {error instanceof Error ? `${error.name}: ${error.message}`.slice(0, 300) : 'Error'}
      </code>
    </main>
  );
}
