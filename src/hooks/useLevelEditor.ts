'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import type { BlockLink } from '@/lib/blocks/block-link';
import type { EditorHandle, EditorHistory } from '@/lib/blocks/editor';
import type { PythonProblem } from '@/lib/blocks/from-python/tab';
import type { GenerateOptions, GeneratedProgram } from '@/lib/blocks/generator';
import { MAIN_TAB_NAME } from '@/lib/blocks/program-file';
import { MAIN_TAB_ID } from '@/lib/blocks/names';
import { startWorkspace, type Level } from '@/lib/learn/level';
import { levelOffered } from '@/lib/learn/offered';
import { programWorkspace, type WorkspaceState } from '@/lib/learn/program';
import type { RobotProfile } from '@/lib/robots/profile';
import { playCue, primeSound } from '@/lib/sound/player';
import { currentTheme, subscribeTheme } from '@/lib/theme/store';
import { useBlockHelp } from './useBlockHelp';
import { useBlockLanguage } from './useBlockLanguage';
import { usePageTexts } from './usePageTexts';
import { usePressCatchesUp } from './usePressCatchesUp';

const STILL_LOADING: readonly PythonProblem[] = [
  { from: 0, to: 0, message: 'The blocks are still loading.' },
];

/**
 * A change to the program as a whole, which the notice under the buttons offers to undo: blocks
 * made from the Python (ADR 0014), or Start over (review item U1, 2026-12-14).
 */
export type LevelChange =
  { readonly kind: 'python'; readonly message: string } | { readonly kind: 'startOver' };

/**
 * Start over is kept from the saved copy while its notice offers Undo: the saved program stays the
 * child's own until they press OK, change the new blocks, or do something else to the program as a
 * whole. Leaving the page before that keeps their own program.
 */
interface HeldSave {
  /** The program Start over put in the editor, as the editor first reported it. */
  first: string | null;
}

/**
 * A Learn level's block editor (ADR 0022): the Blocks page's editor with only the level's blocks,
 * always open beside the program, and the course robot's drive base. It starts from the program
 * the child left in the level, or the level's own. Its Python can be edited (ADR 0014), into the
 * level's blocks only (`levelOffered`).
 */
export function useLevelEditor(
  host: RefObject<HTMLDivElement | null>,
  level: Level,
  robot: RobotProfile | null,
  saved: WorkspaceState | null,
  onSave: (program: WorkspaceState) => void,
  /**
   * How the Python is made: a robot of a level with two robots runs with run_task on its own
   * radio channels (ADR 0026). Changing it makes the Python again.
   */
  generate?: Omit<GenerateOptions, 'robot'>,
) {
  const editor = useRef<EditorHandle | null>(null);
  /** The selected block and its lines of Python (ADR 0045); null while loading. */
  const [link, setLink] = useState<BlockLink | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>('loading');
  const [program, setProgram] = useState<GeneratedProgram | null>(null);
  const [state, setState] = useState<WorkspaceState | null>(null);
  /** The last change to the program as a whole (blocks made from Python, Start over), to undo. */
  const [change, setChange] = useState<LevelChange | null>(null);
  /** While Start over's notice shows: the saved copy waits (`HeldSave`). */
  const held = useRef<HeldSave | null>(null);
  /** The program in the editor now, to save when a held Start over is kept. */
  const current = useRef<WorkspaceState | null>(null);
  /**
   * The program as last saved from the editor. The editor also tells of a change when only its
   * words did (another language): saving then would write this tab's copy of the learner's whole
   * progress over what another tab has just kept.
   */
  const savedText = useRef<string | null>(null);
  /** Whether Undo and Redo have something to do (the buttons beside the blocks). */
  const [history, setHistory] = useState<EditorHistory>({ canUndo: false, canRedo: false });
  const offered = useMemo(() => levelOffered(level), [level]);
  const latestSave = useRef(onSave);
  // Read once when the editor is made for this level; later changes come from the editor.
  const startFrom = useRef(saved);
  const generateWith = useRef(generate);
  // The blocks speak English, or the language shown once translated (ADR 0029, step 3, as
  // amended on 2026-12-14: src/lib/i18n/block-words.ts).
  // The help card on each block speaks the site's language (src/lib/blocks/help/).
  useBlockHelp();
  const { blockLocale: locale } = useBlockLanguage();
  const latestLocale = useRef(locale);
  useEffect(() => {
    latestLocale.current = locale;
  }, [locale]);
  useEffect(() => {
    latestSave.current = onSave;
    startFrom.current = saved;
  }, [onSave, saved]);
  useEffect(() => {
    generateWith.current = generate;
    editor.current?.setGenerate(generate ?? {});
  }, [generate]);

  // The editor's code on its way as the page opens, not only once the level's robot has come: the
  // two then arrive together. A guide level has no place for blocks, and asks for nothing.
  useEffect(() => {
    if (!host.current) return;
    import('@/lib/blocks/editor').catch(() => {
      // Asked for again below, which says so when it does not come.
    });
  }, [host]);

  useEffect(() => {
    const element = host.current;
    if (!element || !robot) return;
    primeSound();
    let disposed = false;
    // Blockly's theme follows the theme shown: the menu's choice, or the device's (src/lib/theme/).
    let stopTheme: (() => void) | null = null;
    const narrow = window.matchMedia('(max-width: 599px)');
    const onTheme = () => editor.current?.setDark(currentTheme() === 'dark');
    import('@/lib/blocks/editor')
      .then(
        async (module) => [module, await module.loadBlockLanguage(latestLocale.current)] as const,
      )
      .then(
        ([{ createEditor }, language]) => {
          if (disposed) return;
          const workspace = startFrom.current ?? startWorkspace(level);
          const handle = createEditor({
            host: element,
            dark: currentTheme() === 'dark',
            saved: { tabs: [{ name: MAIN_TAB_NAME, workspace: workspace as object }] },
            meta: { name: level.title, github: null, robot },
            toolbox: level.blocks,
            offered,
            ...(generateWith.current ? { generate: generateWith.current } : {}),
            // On a phone, the blocks to choose from go along the top, a little smaller.
            ...(narrow.matches
              ? { toolboxOnTop: true, startScale: 0.75 }
              : { startScale: level.blockScale ?? 0.9 }),
            onChange: (next, saved) => {
              const main = (saved.tabs[0]?.workspace ?? null) as WorkspaceState | null;
              setProgram(next);
              setState(main);
              current.current = main;
              const hold = held.current;
              if (hold) {
                // The start program as Start over put it: not saved yet. A change to it is the
                // child's new work, saved from then on.
                const text = JSON.stringify(main);
                if (hold.first === null || hold.first === text) {
                  hold.first = text;
                  return;
                }
                held.current = null;
              }
              if (!main) return;
              const text = JSON.stringify(main);
              if (text === savedText.current) return;
              savedText.current = text;
              latestSave.current(main);
            },
            onMeta: () => undefined,
            onHistory: setHistory,
            onCue: playCue,
            language,
            onTabs: () => undefined,
            // A level has one tab: its name says nothing here.
            onProgramChange: (message) =>
              setChange({
                kind: 'python',
                message: message.replace(
                  /^Updated the blocks of “[^”]*” from its Python\./,
                  'Your blocks now match the Python.',
                ),
              }),
          });
          editor.current = handle;
          // A saved program Blockly could not load leaves the Blocks page's starter in the editor:
          // put the level's own program there instead (or nothing, if that cannot load either).
          if (handle.restoredStarter) {
            const meta = { name: level.title, github: null, robot };
            try {
              handle.open(
                [{ name: MAIN_TAB_NAME, workspace: startWorkspace(level) as object }],
                meta,
              );
            } catch {
              handle.open(
                [{ name: MAIN_TAB_NAME, workspace: programWorkspace([]) as object }],
                meta,
              );
            }
          }
          setLink(handle.link);
          setStatus('ready');
          stopTheme = subscribeTheme(onTheme);
        },
        (error: unknown) => {
          if (disposed) return;
          console.error('The block editor failed to load.', error);
          setStatus('failed');
        },
      );
    return () => {
      disposed = true;
      stopTheme?.();
      editor.current?.dispose();
      editor.current = null;
      // A Start over not kept yet stays unsaved: the child's own program is the saved one.
      held.current = null;
      current.current = null;
      savedText.current = null;
      setLink(null);
      setStatus('loading');
      setChange(null);
      setHistory({ canUndo: false, canRedo: false });
    };
  }, [host, level, robot, offered]);

  // A change of language makes the blocks again in its words; the program stays the same.
  useEffect(() => {
    if (status !== 'ready') return;
    let current = true;
    void import('@/lib/blocks/editor')
      .then(({ loadBlockLanguage }) => loadBlockLanguage(locale))
      .then(
        (language) => {
          if (current) editor.current?.setLanguage(language);
        },
        (error: unknown) => console.error('The blocks’ words could not be loaded.', error),
      );
    return () => {
      current = false;
    };
  }, [locale, status]);

  usePageTexts(editor, status === 'ready');
  usePressCatchesUp(host, editor, setProgram);

  /** Puts a program in the editor: robot B's (ADR 0026), or the level's own (`startOver`). */
  const show = useCallback(
    (workspace: WorkspaceState) => {
      const handle = editor.current;
      if (!handle || !robot) return;
      // Another program, or robot B's: saved in its place, even if it reads the same.
      savedText.current = null;
      handle.open([{ name: MAIN_TAB_NAME, workspace: workspace as object }], {
        name: level.title,
        github: null,
        robot,
      });
    },
    [level, robot],
  );

  /** Keeps a held Start over: the saved copy becomes the program in the editor. */
  const keepHeld = useCallback(() => {
    if (!held.current) return;
    held.current = null;
    if (!current.current) return;
    savedText.current = JSON.stringify(current.current);
    latestSave.current(current.current);
  }, []);

  /**
   * Puts the level's own program back (or `start`: robot B's, in a level with two robots), with a
   * notice whose Undo brings the child's blocks back (review item U1, 2026-12-14). The saved copy
   * keeps their own program until the notice is answered or the new blocks change.
   */
  const startOver = useCallback(
    (start?: WorkspaceState) => {
      if (!editor.current || !robot) return;
      // Started over already, and nothing changed since: a second press (a double click) must
      // not make the start program the one Undo brings back.
      if (held.current) return;
      held.current = { first: null };
      show(start ?? startWorkspace(level));
      setChange({ kind: 'startOver' });
    },
    [level, robot, show],
  );

  // Editing the Python (../hooks/usePythonEditing.ts): a level has one tab, main.
  const pythonEdit = useCallback(
    async (tabId: string) => (await editor.current?.pythonEdit(tabId)) ?? null,
    [],
  );
  const checkPython = useCallback(
    async (tabId: string, text: string) =>
      (await editor.current?.checkPython(tabId, text)) ?? STILL_LOADING,
    [],
  );
  const applyPython = useCallback(
    async (tabId: string, text: string) =>
      (await editor.current?.applyPython(tabId, text)) ?? STILL_LOADING,
    [],
  );
  const setLocked = useCallback((locked: boolean) => editor.current?.setLocked(locked), []);
  /** Puts back the blocks from before they were made from Python, or from before Start over. */
  const undoChange = useCallback(() => {
    // The program put back is the saved one again.
    held.current = null;
    editor.current?.undoProgramChange();
    setChange(null);
  }, []);
  /** OK on the notice, or something else done to the program: the change is kept. */
  const dismissChange = useCallback(() => {
    keepHeld();
    setChange(null);
  }, [keepHeld]);
  // Undo and Redo of the blocks, as on the Blocks page.
  const undo = useCallback(() => editor.current?.undo(), []);
  const redo = useCallback(() => editor.current?.redo(), []);
  // Step through a run (ADR 0028).
  /** Brings a block of the program into view, and marks it (why it stopped, src/lib/blocks/why-stopped.ts). */
  const showBlock = useCallback(
    (blockId: string) => editor.current?.showBlock(MAIN_TAB_ID, blockId),
    [],
  );
  const showSteps = useCallback<EditorHandle['showSteps']>(
    (running, counts) => editor.current?.showSteps(running, counts),
    [],
  );
  const onBlockTap = useCallback<EditorHandle['onBlockTap']>(
    (onTap) => editor.current?.onBlockTap(onTap) ?? (() => undefined),
    [],
  );
  const blockWords = useCallback(
    (blockId: string) => editor.current?.blockWords(blockId) ?? null,
    [],
  );
  const blockLine = useCallback(
    (blockId: string) => editor.current?.blockLine(blockId) ?? null,
    [],
  );
  const blockColour = useCallback(
    (blockId: string) => editor.current?.blockColour(blockId) ?? null,
    [],
  );
  const blockType = useCallback(
    (blockId: string) => editor.current?.blockType(blockId) ?? null,
    [],
  );

  return {
    status,
    program,
    state,
    startOver,
    show,
    activeTab: MAIN_TAB_ID,
    pythonEdit,
    checkPython,
    applyPython,
    setLocked,
    change,
    undoChange,
    dismissChange,
    history,
    undo,
    redo,
    showBlock,
    showSteps,
    onBlockTap,
    blockWords,
    blockLine,
    blockColour,
    blockType,
    link,
  };
}
