'use client';

import { useRef } from 'react';
import { Icon } from '@/components/Icon';
import { useCopyBox } from '@/hooks/useAskAi';
import { useInAppNotice, useWayOut } from '@/hooks/useInApp';
import { useWords } from '@/hooks/useLocale';
import type { InApp } from '@/lib/compat/in-app';
import { AppMenuPicture, LeaveAppPicture } from './InAppPictures';

/**
 * At the top of Learn, a level and the Blocks page, for a visitor whose page is open inside
 * another app such as LINE or Facebook (ADR 0049): what they make here stays in that app, and how
 * to open the page in their browser. It is in the page's flow, so it covers nothing; it is put
 * away with ×, told once on a device, and sends nobody anywhere by itself.
 */
export function InAppNotice() {
  const notice = useInAppNotice();
  return notice ? <Notice {...notice} /> : null;
}

function Notice({
  inApp,
  kept,
  putAway,
}: {
  readonly inApp: InApp;
  readonly kept: 'stars' | 'work';
  readonly putAway: () => void;
}) {
  const words = useWords();
  const way = useWayOut(inApp);
  const link = way.kind === 'link';
  return (
    <aside
      className="in-app-notice"
      aria-label={words('inApp.label')}
      data-testid="in-app-notice"
      data-app={inApp.app}
      data-way={way.kind}
    >
      {link ? <LeaveAppPicture /> : <AppMenuPicture />}
      <p className="in-app-says">
        <span>{words(`inApp.${kept}`)}</span>{' '}
        <span>{words(link ? `inApp.${kept}.link` : `inApp.${kept}.menu`)}</span>
      </p>
      <div className="in-app-way">
        {link ? (
          <a
            className="button button-small button-primary"
            href={way.href}
            onClick={way.press}
            data-testid="in-app-open"
          >
            {words('inApp.open')}
          </a>
        ) : (
          <CopyAddress address={way.address} />
        )}
      </div>
      <button
        type="button"
        className="icon-button in-app-close"
        onClick={putAway}
        title={words('cert.close')}
        data-testid="in-app-close"
      >
        <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" focusable="false">
          <path
            d="M4 4l8 8M12 4l-8 8"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </svg>
        <span className="visually-hidden">{words('cert.close')}</span>
      </button>
    </aside>
  );
}

/** Copy link, to paste in the browser; the address is shown, selected, where copying is refused. */
export function CopyAddress({ address }: { readonly address: string }) {
  const words = useWords();
  const box = useRef<HTMLTextAreaElement>(null);
  const { result, copy } = useCopyBox(box);
  return (
    <span className="in-app-copy">
      <button
        type="button"
        className="button button-small"
        onClick={copy}
        data-testid="in-app-copy"
      >
        <Icon name="copy" /> {words('share.copy')}
      </button>
      <span role="status" data-testid="in-app-copied">
        {result && words(result === 'copied' ? 'inApp.copied' : 'share.copyFailed')}
      </span>
      <textarea
        ref={box}
        className={result === 'refused' ? 'field-input in-app-address' : 'visually-hidden'}
        rows={1}
        readOnly
        tabIndex={result === 'refused' ? 0 : -1}
        aria-hidden={result === 'refused' ? undefined : true}
        aria-label={words('share.theLink')}
        value={address}
      />
    </span>
  );
}
