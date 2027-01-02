'use client';

import { useCallback } from 'react';
import { ButtonPicture, tonedClass } from '@/components/ButtonPicture';
import { LinkDialog } from '@/components/LinkDialog';
import type { BlocksEditor } from '@/hooks/useBlocksEditor';
import { useWords } from '@/hooks/useLocale';
import { useProgramPicture } from '@/hooks/useProgramPicture';
import { useShareLink, type ShareState } from '@/hooks/useShare';

/**
 * Share: the program as a link that holds it all, as a QR code, and as a picture with that code on
 * it (ADR 0042).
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
      also={<PictureWay editor={editor} share={share} />}
      onClose={onClose}
      onSave={onSave}
    >
      <p>{words('share.holds')}</p>
      <p>{words('share.anybody')}</p>
    </LinkDialog>
  );
}

/** Save as a picture: for a wall, a notebook or the family's chat (ADR 0042 D18). */
function PictureWay({
  editor,
  share,
}: {
  readonly editor: BlocksEditor;
  readonly share: ShareState;
}) {
  const words = useWords();
  const { save, off, making, codeStays, said } = useProgramPicture(editor, share);
  const why = off && words(off);
  return (
    <div className="share-picture">
      <button
        type="button"
        className={`button share-button ${tonedClass('picture')}`}
        onClick={save}
        disabled={off !== null || making}
        title={why ?? undefined}
        data-testid="share-picture"
      >
        <ButtonPicture name="picture" /> {words('share.picture.button')}
      </button>
      <p
        className={said?.bad ? 'share-picture-bad' : undefined}
        role="status"
        data-testid="share-picture-said"
      >
        {why ?? words(said?.key ?? 'share.picture.what')}
        {!why && !said?.bad && codeStays && ` ${words('share.picture.noCodeHere')}`}
      </p>
    </div>
  );
}
