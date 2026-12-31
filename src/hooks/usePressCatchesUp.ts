'use client';

import { useEffect, type RefObject } from 'react';
import { flushSync } from 'react-dom';
import type { EditorHandle } from '@/lib/blocks/editor';
import type { GeneratedProgram } from '@/lib/blocks/generator';

/**
 * A press outside the blocks (Run, Save, Share, Python) finds the program as the blocks show it,
 * however slowly the device draws (`EditorHandle.catchUp`).
 */
export function usePressCatchesUp(
  host: RefObject<HTMLElement | null>,
  editor: RefObject<EditorHandle | null>,
  setProgram: (program: GeneratedProgram | null) => void,
): void {
  useEffect(() => {
    // Before the button's own handler, which must already have the new program: hence flushSync, and
    // the program set again, or one that React was told of and has not drawn yet would still wait.
    // A press with Enter or the space bar is a click too.
    const press = ({ target }: MouseEvent) => {
      if (target instanceof Node && host.current?.contains(target)) return;
      // The browser has set a checkbox by now, and React, drawing in between, would put it back.
      if (target instanceof HTMLInputElement && /^(checkbox|radio)$/.test(target.type)) return;
      const handle = editor.current;
      if (handle) flushSync(() => setProgram(handle.catchUp()));
    };
    window.addEventListener('click', press, true);
    return () => window.removeEventListener('click', press, true);
  }, [host, editor, setProgram]);
}
