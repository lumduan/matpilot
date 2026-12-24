'use client';

import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import { copyBox } from '@/lib/learn/ask-ai/copy';
import type { AskProgram } from '@/lib/learn/ask-ai/prompt';
import type { WorkspaceState } from '@/lib/learn/program';

/** A robot's program as the editor saves it; `who` in a level with two robots. */
export interface SavedProgram {
  readonly who: 'A' | 'B' | null;
  readonly state: WorkspaceState;
}

/**
 * Programs in the words on their blocks (src/lib/learn/ask-ai/outline.ts, with Blockly, loaded
 * here): `null` while it loads. A program that cannot be read is left out.
 */
export function useProgramWords(programs: readonly SavedProgram[]): readonly AskProgram[] | null {
  const [made, setMade] = useState<{
    readonly of: readonly SavedProgram[];
    readonly programs: readonly AskProgram[];
  } | null>(null);
  const none = programs.length === 0;
  useEffect(() => {
    if (none) return;
    let live = true;
    import('@/lib/learn/ask-ai/outline')
      .then(({ programOutline }) =>
        programs.map(({ who, state }) => ({ who, parts: programOutline(state) })),
      )
      .catch((error: unknown) => {
        console.warn('The program could not be written in words.', error);
        return [];
      })
      .then((words) => {
        if (live) setMade({ of: programs, programs: words });
      });
    return () => {
      live = false;
    };
  }, [programs, none]);
  if (none) return NO_PROGRAMS;
  return made?.of === programs ? made.programs : null;
}

const NO_PROGRAMS: readonly AskProgram[] = [];

/** Copying a text box (src/lib/learn/ask-ai/copy.ts), and what became of the last copy. */
export function useCopyBox(box: RefObject<HTMLTextAreaElement | null>): {
  readonly result: 'copied' | 'refused' | null;
  readonly copy: () => void;
  /** The text changed: what was said of the last copy no longer holds. */
  readonly forget: () => void;
} {
  const [result, setResult] = useState<'copied' | 'refused' | null>(null);
  const live = useRef(true);
  useEffect(() => {
    live.current = true;
    return () => {
      live.current = false;
    };
  }, []);
  const copy = useCallback(() => {
    const element = box.current;
    if (!element) return;
    void copyBox(element, {
      clipboard: navigator.clipboard,
      copySelection: () => document.execCommand('copy'),
    }).then((ok) => {
      if (live.current) setResult(ok ? 'copied' : 'refused');
    });
  }, [box]);
  const forget = useCallback(() => setResult(null), []);
  return { result, copy, forget };
}
