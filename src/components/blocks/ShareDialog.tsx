'use client';

import { useCallback } from 'react';
import { LinkDialog } from '@/components/LinkDialog';
import type { BlocksEditor } from '@/hooks/useBlocksEditor';
import { useWords } from '@/hooks/useLocale';
import { useShareLink } from '@/hooks/useShare';

/** Share: the program as a link that holds it all, and as a QR code (ADR 0042). */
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
  const words = useWords();
  const { fileText, meta } = editor;
  const { name } = meta;
  const share = useShareLink(useCallback(() => fileText(name, ''), [fileText, name]));
  return (
    <LinkDialog
      title={words('share.title', { name })}
      name={name}
      share={share}
      tooBigQr="share.tooBigQr"
      onClose={onClose}
      onSave={onSave}
    >
      <p>{words('share.holds')}</p>
      <p>{words('share.anybody')}</p>
    </LinkDialog>
  );
}
