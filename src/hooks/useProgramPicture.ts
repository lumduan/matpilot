'use client';

import { useCallback, useState } from 'react';
import { programFileName, PROGRAM_FILE_EXTENSION } from '@/lib/blocks/program-file';
import { addressReach } from '@/lib/compat/address';
import type { WordKey } from '@/lib/i18n/words';
import { useBlockLanguage } from './useBlockLanguage';
import type { BlocksEditor } from './useBlocksEditor';
import { keepPicture } from './keepPicture';
import { useWords } from './useLocale';
import type { ShareState } from './useShare';

export interface ProgramPictureWay {
  /** Makes the picture, and saves it or hands it to the phone's share sheet. */
  readonly save: () => void;
  /** Why there can be none now. */
  readonly off: WordKey | null;
  readonly making: boolean;
  /** The code is left out: the window's link opens in this room, or on this computer, alone. */
  readonly codeStays: boolean;
  /** What the last press came to. */
  readonly said: { readonly key: WordKey; readonly bad: boolean } | null;
}

/**
 * The program as a picture (ADR 0042 D18): the open tab's blocks, the program's name and the code of
 * its link. What draws it (src/lib/share/picture-draw.ts, src/lib/blocks/picture.ts) loads when the
 * button is pressed. `share` is the window's own link and code, so the picture has the same.
 *
 * A picture goes home, onto a wall or into a chat, where the address of a computer in a school's room
 * opens nothing (ADR 0057). So at such an address, which the window warns of beside its link, the
 * picture has no code.
 */
export function useProgramPicture(editor: BlocksEditor, share: ShareState): ProgramPictureWay {
  const words = useWords();
  const { blockLocale } = useBlockLanguage();
  const [making, setMaking] = useState(false);
  const [said, setSaid] = useState<ProgramPictureWay['said']>(null);
  const { drawBlocks, tabIsEmpty, tabs, activeTab } = editor;
  const { name } = editor.meta;
  // The window is over the page while it is open: the blocks stay as they are.
  const [empty] = useState(tabIsEmpty);
  // A browser too old to make a link: the program is not too big, so nothing is said of a code.
  const oldBrowser = share.kind === 'refused' && share.refusal.said.key === 'share.oldBrowserMake';
  const codeStays = share.kind === 'ready' && addressReach(share.link) !== 'everywhere';
  const off = empty ? 'share.picture.empty' : share.kind === 'making' ? 'share.making' : null;
  const save = useCallback(async () => {
    setMaking(true);
    setSaid(null);
    try {
      const [{ makePicture }, stacks] = await Promise.all([
        import('@/lib/share/picture-draw'),
        drawBlocks(),
      ]);
      const made = await makePicture({
        stacks,
        lang: blockLocale,
        words: {
          name,
          tabs: tabs.map((tab) => tab.name),
          shown: tabs.find((tab) => tab.id === activeTab)?.name ?? '',
          noCode: oldBrowser || codeStays ? null : words('share.picture.noCode'),
        },
        code:
          share.kind === 'ready' && share.code && !codeStays
            ? { code: share.code, start: `${new URL(share.link).origin}/` }
            : null,
      });
      if (!made.ok) {
        setSaid({ key: 'share.picture.tooBig', bad: true });
        return;
      }
      const fileName = `${programFileName(name).slice(0, -PROGRAM_FILE_EXTENSION.length)}.png`;
      const kept = await keepPicture(fileName, made.blob);
      if (kept === 'saved') {
        setSaid({ key: made.readable ? 'share.picture.saved' : 'share.picture.small', bad: false });
      }
    } catch (error) {
      console.error('The picture could not be made.', error);
      setSaid({ key: 'share.picture.failed', bad: true });
    } finally {
      setMaking(false);
    }
  }, [drawBlocks, blockLocale, name, tabs, activeTab, words, share, oldBrowser, codeStays]);
  return { save: () => void save(), off, making, codeStays, said };
}
