'use client';

import { usePathname } from 'next/navigation';
import { Dialog } from '@/components/Dialog';
import { useRefusedFile, useWayOut } from '@/hooks/useInApp';
import { useWords } from '@/hooks/useLocale';
import type { InApp } from '@/lib/compat/in-app';
import { CopyAddress } from './InAppNotice';
import { AppMenuPicture } from './InAppPictures';

/**
 * Says that a file was not saved, because the page is open inside another app, whose own browser
 * saves none (ADR 0049 D4), and what can be done: the phone's share sheet where the app has one,
 * a program's own link on the Blocks page, and the way to the browser. Over whatever window the
 * button was in.
 */
export function RefusedFile() {
  const refused = useRefusedFile();
  const words = useWords();
  const path = usePathname();
  if (!refused) return null;
  const { file, inApp, share, shareFailed, close } = refused;
  return (
    <Dialog title={words('inApp.refused.title')} onClose={close} testId="refused-file">
      <div className="refused-file">
        <p>{words('inApp.refused.text', { file: file.fileName })}</p>
        {share && (
          <div className="refused-file-share">
            <button
              type="button"
              className="button button-primary"
              onClick={share}
              data-testid="refused-file-share"
            >
              {words('inApp.refused.share')}
            </button>
            <p className={shareFailed ? 'notice notice-error' : 'field-hint'} role="status">
              {words(shareFailed ? 'inApp.refused.shareFailed' : 'inApp.refused.shareHint')}
            </p>
          </div>
        )}
        <p>{words(path === '/blocks' ? 'inApp.refused.blocks' : 'inApp.refused.browser')}</p>
        <ToTheBrowser inApp={inApp} />
      </div>
    </Dialog>
  );
}

function ToTheBrowser({ inApp }: { readonly inApp: InApp }) {
  const words = useWords();
  const way = useWayOut(inApp);
  if (way.kind === 'link') {
    return (
      <a className="button" href={way.href} onClick={way.press} data-testid="refused-file-open">
        {words('inApp.open')}
      </a>
    );
  }
  return (
    <div className="refused-file-menu">
      <AppMenuPicture />
      <span>{words('inApp.menu')}</span>
      <CopyAddress address={way.address} />
    </div>
  );
}
