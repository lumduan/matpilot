'use client';

import { useCallback, useRef } from 'react';
import { Dialog } from '@/components/Dialog';
import { Icon } from '@/components/Icon';
import { useCopyBox } from '@/hooks/useAskAi';
import type { BlocksEditor } from '@/hooks/useBlocksEditor';
import { useLocale } from '@/hooks/useLocale';
import { useShareLink } from '@/hooks/useShare';
import { QR_QUIET, qrPath, type QrCode } from '@/lib/share/qr';
import { sayRefusal } from './describe';

/**
 * Share: the program as a link that holds it all, and as a QR code big enough for a class to
 * point its tablets at (ADR 0042). One button, Copy link; a program too big for a code or a link
 * says so, and Save is one press away.
 */
export function ShareDialog({
  editor,
  onClose,
  onSave,
}: {
  readonly editor: BlocksEditor;
  readonly onClose: () => void;
  /** To the Save dialog, for a program too big for a link. */
  readonly onSave: () => void;
}) {
  const { locale, words } = useLocale();
  const { fileText, meta } = editor;
  const { name } = meta;
  const share = useShareLink(useCallback(() => fileText(name, ''), [fileText, name]));
  const box = useRef<HTMLTextAreaElement>(null);
  const { result, copy } = useCopyBox(box);
  return (
    <Dialog title={words('share.title', { name })} onClose={onClose} testId="share-dialog">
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
        </div>
      ) : (
        <div className="share">
          {share.kind === 'ready' && !share.code ? (
            <p className="share-no-code" data-testid="share-no-code">
              {words('share.tooBigQr')}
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
            <button
              type="button"
              className="button button-primary share-button"
              onClick={copy}
              disabled={share.kind !== 'ready'}
              data-testid="share-copy"
            >
              <Icon name="copy" /> {words('share.copy')}
            </button>
            <p
              className={`share-said${result === 'refused' ? ' share-said-refused' : ''}`}
              role="status"
              data-testid="share-said"
            >
              {result && words(result === 'copied' ? 'share.copied' : 'share.copyFailed')}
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
            <p>{words('share.holds')}</p>
            <p>{words('share.anybody')}</p>
          </div>
        </div>
      )}
    </Dialog>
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
