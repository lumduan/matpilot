'use client';

import { useRef, useSyncExternalStore, type ReactNode } from 'react';
import { Dialog } from '@/components/Dialog';
import { Icon } from '@/components/Icon';
import { useCopyBox } from '@/hooks/useAskAi';
import { useLocale } from '@/hooks/useLocale';
import { useSend, type ShareState } from '@/hooks/useShare';
import { addressReach } from '@/lib/compat/address';
import type { WordKey } from '@/lib/i18n/words';
import { QR_QUIET, qrPath, type QrCode } from '@/lib/share/qr';
import { sayRefusal } from './blocks/describe';

const TOUCH = '(pointer: coarse)';

function subscribeTouch(listener: () => void): () => void {
  const query = window.matchMedia(TOUCH);
  query.addEventListener('change', listener);
  return () => query.removeEventListener('change', listener);
}

/**
 * A link that holds something whole, and its QR code big enough for a class to point its tablets at
 * (ADR 0042): a program (./blocks/ShareDialog.tsx), a level someone made
 * (./learn/ShareLevelButton.tsx) or a learner's stars (./learn/TakeStars.tsx). Copy link, and Send where the browser has the device's own share
 * sheet: first on a phone, where a child knows it. Too big for a code or a link, it says so, and
 * Save is one press away.
 */
export function LinkDialog({
  title,
  name,
  share,
  tooBigQr,
  sendWord = 'share.send',
  lead,
  children,
  also,
  onClose,
  onSave,
}: {
  readonly title: string;
  /** What is shared, by its name: for the share sheet and the code's own words. */
  readonly name: string;
  readonly share: ShareState;
  readonly tooBigQr: WordKey;
  /** The share sheet's button, where the link goes to oneself and not to a friend. */
  readonly sendWord?: WordKey;
  /** Before the buttons: what to do with the code. */
  readonly lead?: ReactNode;
  /** What the link holds, and who can see it. */
  readonly children: ReactNode;
  /** One more way, last: also there when there is no link. */
  readonly also?: ReactNode;
  readonly onClose: () => void;
  /** Saves it as a file, where there is no link. */
  readonly onSave: () => void;
}) {
  const { locale, words } = useLocale();
  const box = useRef<HTMLTextAreaElement>(null);
  const { result, copy } = useCopyBox(box);
  const sheet = useSend(name, share.kind === 'ready' ? share.link : null);
  const touch = useSyncExternalStore(
    subscribeTouch,
    () => window.matchMedia(TOUCH).matches,
    () => false,
  );
  const sendFirst = sheet !== null && touch;
  const sendButton = sheet && (
    <button
      type="button"
      className={`button share-button${sendFirst ? ' button-primary' : ''}`}
      onClick={sheet.send}
      data-testid="share-send"
    >
      <Icon name="share" /> {words(sendWord)}
    </button>
  );
  const failed = result ? result === 'refused' : (sheet?.refused ?? false);
  return (
    <Dialog title={title} onClose={onClose} testId="share-dialog">
      {share.kind === 'refused' ? (
        <div className="share-refused" data-testid="share-refused">
          <p className="notice notice-warn" role="alert">
            {sayRefusal(locale, share.refusal)}
          </p>
          <button
            type="button"
            className="button button-primary share-button"
            onClick={onSave}
            data-testid="share-save"
          >
            {words('share.saveFile')}
          </button>
          {also}
        </div>
      ) : (
        <div className="share">
          {share.kind === 'ready' && !share.code ? (
            <p className="share-no-code" data-testid="share-no-code">
              {words(tooBigQr)}
            </p>
          ) : (
            <div className="share-code">
              {share.kind === 'ready' && share.code ? (
                <QrPicture code={share.code} label={words('share.qr', { name })} />
              ) : (
                <p>{words('share.making')}</p>
              )}
            </div>
          )}
          <div className="share-words">
            {lead}
            <div className="share-ways">
              {sendFirst && sendButton}
              <button
                type="button"
                className={`button share-button${sendFirst ? '' : ' button-primary'}`}
                onClick={copy}
                disabled={share.kind !== 'ready'}
                data-testid="share-copy"
              >
                <Icon name="copy" /> {words('share.copy')}
              </button>
              {!sendFirst && sendButton}
            </div>
            <p
              className={`share-said${failed ? ' share-said-refused' : ''}`}
              role="status"
              data-testid="share-said"
            >
              {result
                ? words(result === 'copied' ? 'share.copied' : 'share.copyFailed')
                : sheet?.refused && words('share.sendFailed')}
            </p>
            {share.kind === 'ready' && (
              <textarea
                ref={box}
                className="field-input share-link"
                rows={1}
                readOnly
                value={share.link}
                aria-label={words('share.theLink')}
                data-testid="share-link"
              />
            )}
            {share.kind === 'ready' && <LookFirst link={share.link} />}
            {share.kind === 'ready' && <WhoCanOpen link={share.link} />}
            {children}
            {also}
          </div>
        </div>
      )}
    </Dialog>
  );
}

/**
 * What the friend looks for before they open it, from a camera or a message (ADR 0042 D17): how the
 * address starts, up to the first slash after the site's name, which is the part that says whose
 * page it is. Taken from the link itself, so it is right on every host.
 */
function LookFirst({ link }: { readonly link: string }) {
  const { words } = useLocale();
  return (
    <p className="share-look" data-testid="share-look">
      <Icon name="eye" />
      <span>
        {words('share.look')} <strong>{new URL(link).origin}/</strong>
      </span>
    </p>
  );
}

/**
 * Where MatPilot comes from a computer in the room (ADR 0057), its links lead there: nobody outside
 * can open them, and a link made on that computer itself opens on no other.
 */
function WhoCanOpen({ link }: { readonly link: string }) {
  const { words } = useLocale();
  const reach = addressReach(link);
  if (reach === 'everywhere') return null;
  return (
    <p className="share-look" data-testid="share-reach" data-reach={reach}>
      <Icon name="warning" />
      <span>{words(`share.${reach}`)}</span>
    </p>
  );
}

/** Dark on white in both themes, as readers expect, with the light border they need. */
function QrPicture({ code, label }: { readonly code: QrCode; readonly label: string }) {
  const size = code.size + 2 * QR_QUIET;
  return (
    <svg
      viewBox={`0 0 ${size} ${size}`}
      shapeRendering="crispEdges"
      role="img"
      aria-label={label}
      data-version={code.version}
      data-level={code.level}
      data-testid="share-qr"
    >
      <rect width={size} height={size} fill="#ffffff" />
      <path d={qrPath(code)} fill="#000000" />
    </svg>
  );
}
