'use client';

import { Icon } from '@/components/Icon';
import { useKeepNotice } from '@/hooks/useKeepNotice';
import { useWords } from '@/hooks/useLocale';
import type { WordKey } from '@/lib/i18n/words';
import type { KeptWork } from '@/lib/storage/keep';

/** The work a page can save as a file itself: Save, then Save to this computer. */
const SAVED_AS_FILE: ReadonlySet<KeptWork> = new Set(['blocks', 'robots', 'mats']);

/**
 * The one notice for work this browser would not keep (ADR 0031, D2), on the Blocks, Robots,
 * Mats, Learn and Program & Monitor pages: what was not kept, why it may be, and what to do (save
 * it as a file, or copy it where the page saves none, or leave a private window). It stays until it is put away, and comes back on this page only for
 * another kind of work.
 */
export function KeepNotice() {
  const { shown, dismiss } = useKeepNotice();
  const words = useWords();
  if (shown.length === 0) return null;
  const what = shown.map((work) => words(`keep.what.${work}` as WordKey)).join(words('keep.and'));
  return (
    <div className="keep-notice" role="alert" data-testid="keep-notice" data-work={shown.join(' ')}>
      <p className="keep-notice-text">
        <Icon name="warning" /> <strong>{words('keep.notKept', { what })}</strong>{' '}
        {words('keep.why')}
      </p>
      <ul className="keep-notice-todo">
        {shown.some((work) => SAVED_AS_FILE.has(work)) && <li>{words('keep.doSave')}</li>}
        {shown.includes('python') && <li>{words('keep.doCopy')}</li>}
        <li>{words('keep.doWindow')}</li>
      </ul>
      <button
        type="button"
        className="button button-small"
        onClick={dismiss}
        data-testid="keep-notice-ok"
      >
        {words('keep.ok')}
      </button>
    </div>
  );
}
