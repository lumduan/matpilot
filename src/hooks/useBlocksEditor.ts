'use client';

import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import type {
  AddTabResult,
  EditorHandle,
  EditorHistory,
  EditorTab,
  SavedProgram,
} from '@/lib/blocks/editor';
import type { BlockLink } from '@/lib/blocks/block-link';
import type { PortHints } from '@/lib/blocks/fields/hints';
import type { PythonEdit, PythonProblem } from '@/lib/blocks/from-python/tab';
import type { GeneratedProgram } from '@/lib/blocks/generator';
import {
  MAIN_TAB_NAME,
  parseProgramFile,
  programFileName,
  refuse,
  serializeProgramFile,
  type ProgramFile,
  type ProgramTabState,
  type Refusal,
} from '@/lib/blocks/program-file';
import { programContents, type ProgramContents } from '@/lib/blocks/starter';
import type { Said } from '@/lib/learn/said';
import {
  NEW_PROGRAM_META,
  parseProgramMeta,
  programMetaData,
  type GitHubLink,
  type ProgramMeta,
} from '@/lib/blocks/program-meta';
import { putOnShelf } from '@/lib/blocks/last-programs';
import { newProgramRobot, type PortMove, type PortUse } from '@/lib/blocks/program-robot';
import { HANDOFF_KEY, type ProgramHandoff } from '@/lib/sim/handoff';
import { playCue, primeSound } from '@/lib/sound/player';
import { forgetText, keepText } from '@/lib/storage/keep';
import { KeptText } from '@/lib/storage/kept-text';
import { currentTheme, subscribeTheme } from '@/lib/theme/store';
import { downloadTextFile } from './downloadFile';
import { useBlockHelp } from './useBlockHelp';
import { useBlockLanguage } from './useBlockLanguage';
import { usePageTexts } from './usePageTexts';
import { usePressCatchesUp } from './usePressCatchesUp';
import { storedRobotLibrary } from './useRobots';

/** The program in tabs (ADR 0013): `{ tabs: [{ name, workspace }], active }`. */
const PROGRAM_STORAGE_KEY = 'matpilot.blocks.tabs.v2';
/** Before tabs: one workspace. Read once, when there is no program in tabs yet. */
const WORKSPACE_STORAGE_KEY = 'matpilot.blocks.workspace.v1';
const META_STORAGE_KEY = 'matpilot.blocks.program.v1';

/** The tabs of a kept program, without which of them is open. */
const programsTabs = (text: string): string => {
  try {
    return JSON.stringify((JSON.parse(text) as Partial<SavedProgram>).tabs);
  } catch {
    return text;
  }
};

/**
 * The kept program as this page read or changed it last, so that another window's newer one is
 * neither written over nor missed (ADR 0031, D15).
 */
const newKept = () => ({
  program: new KeptText(PROGRAM_STORAGE_KEY, 'blocks', programsTabs),
  meta: new KeptText(META_STORAGE_KEY, 'blocks'),
});
type Kept = ReturnType<typeof newKept>;

export function readSavedMeta(kept: Kept = newKept()): ProgramMeta {
  try {
    const saved = kept.meta.read();
    return saved === null ? NEW_PROGRAM_META : parseProgramMeta(JSON.parse(saved));
  } catch {
    return NEW_PROGRAM_META;
  }
}

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** The program saved in this browser: in tabs, or from before tabs as the main tab. */
export function readSavedProgram(kept: Kept = newKept()): SavedProgram | null {
  try {
    const saved = kept.program.read();
    if (saved !== null) {
      const data = JSON.parse(saved) as unknown;
      if (isObject(data) && Array.isArray(data.tabs)) {
        const tabs = (data.tabs as unknown[]).filter(
          (tab): tab is ProgramTabState =>
            isObject(tab) && typeof tab.name === 'string' && isObject(tab.workspace),
        );
        if (tabs.length > 0) {
          return { tabs, active: typeof data.active === 'string' ? data.active : undefined };
        }
      }
    }
    const old = window.localStorage.getItem(WORKSPACE_STORAGE_KEY);
    return old === null
      ? null
      : { tabs: [{ name: MAIN_TAB_NAME, workspace: JSON.parse(old) as object }] };
  } catch {
    return null;
  }
}

/**
 * Keeps a program as the Blocks page's, which opens with it: a restored backup's, where nobody's
 * work was (ADR 0031, D5). False when the browser would not keep it. The Python the Mats page
 * runs was the old program's: it is made again when the Blocks page opens.
 */
export function keepBlocksProgram(file: Pick<ProgramFile, 'name' | 'tabs' | 'robot'>): boolean {
  const meta: ProgramMeta = { name: file.name, github: null, robot: file.robot };
  const kept =
    keepText(PROGRAM_STORAGE_KEY, JSON.stringify({ tabs: file.tabs }), 'blocks') &&
    keepText(META_STORAGE_KEY, JSON.stringify(programMetaData(meta)), 'blocks');
  if (kept) forgetText(HANDOFF_KEY);
  return kept;
}

/** Puts a program on the shelf of last ones (src/lib/blocks/last-programs.ts). */
function shelve(program: SavedProgram, meta: ProgramMeta, visit = false): void {
  const { name, robot } = meta;
  putOnShelf({ at: new Date().toISOString(), name, tabs: program.tabs, robot, visit });
}

export type BlocksEditorStatus = 'loading' | 'ready' | 'failed';

const STILL_LOADING: readonly PythonProblem[] = [
  { from: 0, to: 0, message: 'The block editor is still loading.' },
];

export type OpenResult =
  | {
      readonly ok: true;
      readonly file: ProgramFile;
      /** What the editor's `meta` is from now on. */
      readonly meta: ProgramMeta;
    }
  | Refusal;

export interface BlocksEditor {
  readonly status: BlocksEditorStatus;
  /** The Python made from the blocks, and anything to fix before it can run. */
  readonly program: GeneratedProgram | null;
  /** Whether the blocks are somebody's work, the starter program untouched, or none (ADR 0042). */
  readonly contents: ProgramContents;
  /** Every port the program's blocks name, in every tab, with the device each wants there. */
  readonly blockPorts: readonly PortUse[];
  /** `true` when the saved blocks could not be loaded and the starter program was used. */
  readonly restoredStarter: boolean;
  /** The program's name, and the GitHub file it came from or was saved to. */
  readonly meta: ProgramMeta;
  /** Undo and Redo of the open tab. */
  readonly history: EditorHistory;
  /** The program's tabs, main first, and the open one. */
  readonly tabs: readonly EditorTab[];
  readonly activeTab: string;
  readonly undo: () => void;
  readonly redo: () => void;
  /** Starts a new program from the starter blocks. */
  readonly reset: () => void;
  /**
   * Shows the program another window of MatPilot has kept since, when there is one (ADR 0031,
   * D15): for when somebody comes back to this window (useFollowOtherWindow).
   */
  readonly followNewest: () => void;
  /** Puts back the program from before the last open, start over, closed tab or moved function. */
  readonly undoProgramChange: () => void;
  /**
   * Moves the blocks on these ports to the new robot's (ADR 0016, amendment of 2026-12-19), as
   * one change (see EditorHandle.moveBlockPorts); returns how many blocks changed.
   */
  readonly moveBlockPorts: (moves: readonly PortMove[], robotName: string) => number;
  readonly selectTab: (id: string) => void;
  readonly addTab: () => AddTabResult;
  readonly renameTab: EditorHandle['renameTab'];
  readonly closeTab: (id: string) => void;
  readonly showBlock: (tabId: string, blockId: string) => void;
  /** Adds blocks to a tab, where they run (see EditorHandle.addToTab). */
  readonly addToTab: (
    tabId: string,
    state: object,
  ) => { readonly blocks: number; readonly attached: boolean } | null;
  /** The program's tabs as they are saved now. */
  readonly savedTabs: () => readonly ProgramTabState[];
  /** The program as the text of a file (ADR 0011). */
  readonly fileText: (name: string, savedBy: string) => string;
  /** Whether the open tab has no block at all. */
  readonly tabIsEmpty: () => boolean;
  /** The open tab's blocks as drawings (ADR 0042 D18); none while loading. */
  readonly drawBlocks: EditorHandle['drawBlocks'];
  /** Downloads the program as `<name>.matpilot.json`; gives the file name, null where none can be saved. */
  readonly saveToComputer: (name: string, savedBy: string) => string | null;
  /** Opens a program file's text (`undoProgramChange` brings the old program back). */
  readonly openFile: (text: string, fileName: string, github: GitHubLink | null) => OpenResult;
  /** Records a new name or GitHub file after saving. */
  readonly setMeta: (meta: ProgramMeta) => void;
  /** The tab's Python to edit, and the parts that can change (ADR 0014); null while loading. */
  readonly pythonEdit: (tabId: string) => Promise<PythonEdit | null>;
  /** What in this Python cannot become the tab's blocks. */
  readonly checkPython: (tabId: string, text: string) => Promise<readonly PythonProblem[]>;
  /** Replaces the tab's blocks with the Python's (undone from the notice), or returns why not. */
  readonly applyPython: (tabId: string, text: string) => Promise<readonly PythonProblem[]>;
  /** Locks the blocks while their Python is edited, or while a debug run goes (ADR 0036). */
  readonly setLocked: (locked: boolean) => void;
  /** The program with its marked copy, for the hub's debug copy (ADR 0036); null while loading. */
  readonly programWithSteps: () => GeneratedProgram | null;
  /** Lights the blocks running and shows how many times each ran (ADR 0028); `null` clears it. */
  readonly showSteps: EditorHandle['showSteps'];
  /** A block's words as it shows them, or null. */
  readonly blockWords: (blockId: string) => string | null;
  /** The selected block and its lines of Python (ADR 0045); null while loading. */
  readonly link: BlockLink | null;
}

/**
 * React binding for the block editor (src/lib/blocks/editor.ts). Blockly is loaded only in the
 * browser, after the page has rendered; the program is saved in this browser after every change.
 * `hints` (what the hub says is plugged into each port) go to the port pickers and new blocks.
 * `onProgramChange` hears about changes to the program as a whole that the editor made itself
 * (a function moved to another tab, a tab closed), so the page can offer to undo them.
 */
export function useBlocksEditor(
  host: RefObject<HTMLDivElement | null>,
  hints: PortHints,
  onProgramChange: (message: string, said: Said) => void,
): BlocksEditor {
  const [status, setStatus] = useState<BlocksEditorStatus>('loading');
  const [program, setProgram] = useState<GeneratedProgram | null>(null);
  // Until the editor says, as if they were somebody's work: a shared program then asks first.
  const [contents, setContents] = useState<ProgramContents>('own');
  const [blockPorts, setBlockPorts] = useState<readonly PortUse[]>([]);
  const [restoredStarter, setRestoredStarter] = useState(false);
  const [meta, setMetaState] = useState<ProgramMeta>(NEW_PROGRAM_META);
  const [history, setHistory] = useState<EditorHistory>({ canUndo: false, canRedo: false });
  const [tabs, setTabs] = useState<{ list: readonly EditorTab[]; active: string }>({
    list: [{ id: 'main', name: MAIN_TAB_NAME }],
    active: 'main',
  });
  const editor = useRef<EditorHandle | null>(null);
  const [kept] = useState(newKept);
  const [link, setLink] = useState<BlockLink | null>(null);
  const latestHints = useRef(hints);
  const latestOnProgramChange = useRef(onProgramChange);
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
    latestOnProgramChange.current = onProgramChange;
  }, [onProgramChange]);

  useEffect(() => {
    latestHints.current = hints;
    editor.current?.setPortHints(hints);
  }, [hints]);

  useEffect(() => {
    const element = host.current;
    if (!element) return;
    primeSound();
    let disposed = false;
    // Blockly's theme follows the theme shown: the menu's choice, or the device's (src/lib/theme/).
    let stopTheme: (() => void) | null = null;
    const onTheme = () => editor.current?.setDark(currentTheme() === 'dark');
    import('@/lib/blocks/editor')
      .then(
        async (module) => [module, await module.loadBlockLanguage(latestLocale.current)] as const,
      )
      .then(
        ([{ createEditor }, language]) => {
          if (disposed) return;
          const savedMeta = readSavedMeta(kept);
          const saved = readSavedProgram(kept);
          setMetaState(savedMeta);
          const handle = createEditor({
            host: element,
            dark: currentTheme() === 'dark',
            // On a phone, the categories go along the top, as a Learn level's blocks do: at the
            // side, a category's blocks opened wider than the screen and covered the workspace.
            ...(window.matchMedia('(max-width: 599px)').matches ? { toolboxOnTop: true } : {}),
            saved,
            meta: savedMeta,
            // A new program starts with the robot last opened on the Robots page (ADR 0016,
            // amendment of 2026-12-18, decision 4).
            newRobot: () => {
              const library = storedRobotLibrary();
              return newProgramRobot(library.robots, library.openId);
            },
            onChange: (next, state, ports) => {
              setProgram(next);
              setContents(programContents(state.tabs));
              setBlockPorts((old) => (JSON.stringify(old) === JSON.stringify(ports) ? old : ports));
              // Storage blocked or full: the blocks are not remembered, and the page's notice says so
              // and how to keep them (src/lib/storage/keep.ts, ADR 0031).
              kept.program.keep(JSON.stringify(state));
            },
            onMeta: (next) => {
              setMetaState(next);
              kept.meta.keep(JSON.stringify(programMetaData(next)));
            },
            onHistory: setHistory,
            onTabs: (list, active) => setTabs({ list, active }),
            onProgramChange: (message, said) => latestOnProgramChange.current(message, said),
            onCue: playCue,
            language,
          });
          editor.current = handle;
          handle.setPortHints(latestHints.current);
          setRestoredStarter(handle.restoredStarter);
          // As it was before this visit, whatever becomes of it now; and one this page cannot show,
          // as it was kept.
          if (saved) shelve(handle.restoredStarter ? saved : handle.save(), savedMeta, true);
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
      setLink(null);
    };
  }, [host, kept]);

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

  const undo = useCallback(() => editor.current?.undo(), []);
  const redo = useCallback(() => editor.current?.redo(), []);
  const reset = useCallback(() => {
    const handle = editor.current;
    if (!handle) return;
    shelve(handle.save(), handle.meta());
    handle.reset();
  }, []);
  const followNewest = useCallback(() => {
    const handle = editor.current;
    if (!handle || (kept.program.news() === null && kept.meta.news() === null)) return;
    const newest = readSavedProgram(kept);
    const before = [handle.save(), handle.meta()] as const;
    try {
      handle.follow(newest ?? handle.save(), readSavedMeta(kept));
      if (programsTabs(JSON.stringify(newest)) !== programsTabs(JSON.stringify(before[0])))
        shelve(...before);
    } catch (error) {
      // Blocks this page does not know, from a newer MatPilot in the other window: these stay, and
      // are not kept over the newer ones until something is changed here.
      kept.program.notShown();
      kept.meta.notShown();
      console.warn('The other window’s program could not be shown.', error);
    }
  }, [kept]);
  const undoProgramChange = useCallback(() => editor.current?.undoProgramChange(), []);
  const moveBlockPorts = useCallback(
    (moves: readonly PortMove[], robotName: string) =>
      editor.current?.moveBlockPorts(moves, robotName) ?? 0,
    [],
  );
  const setMeta = useCallback((next: ProgramMeta) => editor.current?.setMeta(next), []);
  const selectTab = useCallback((id: string) => editor.current?.selectTab(id), []);
  const addTab = useCallback(
    (): AddTabResult => editor.current?.addTab() ?? refuse({ key: 'blocks.stillLoading' }),
    [],
  );
  const renameTab = useCallback(
    (id: string, text: string) =>
      editor.current?.renameTab(id, text) ?? refuse({ key: 'blocks.stillLoading' }),
    [],
  );
  const closeTab = useCallback((id: string) => editor.current?.closeTab(id), []);
  const showBlock = useCallback(
    (tabId: string, blockId: string) => editor.current?.showBlock(tabId, blockId),
    [],
  );
  const addToTab = useCallback(
    (tabId: string, state: object) => editor.current?.addToTab(tabId, state as never) ?? null,
    [],
  );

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
  const programWithSteps = useCallback(() => editor.current?.programWithSteps() ?? null, []);
  const showSteps = useCallback<EditorHandle['showSteps']>(
    (running, counts) => editor.current?.showSteps(running, counts),
    [],
  );
  const blockWords = useCallback(
    (blockId: string) => editor.current?.blockWords(blockId) ?? null,
    [],
  );

  // The Mats page runs the program the blocks last made (ADR 0016, step 7c): not this one while
  // another window has kept a newer.
  useEffect(() => {
    if (!program || kept.program.news() !== null) return;
    const handoff: ProgramHandoff = {
      name: meta.name,
      files: program.files.map((file) => ({ name: file.name, code: file.code })),
      problems: program.problems.length,
      robotId: meta.robot?.id ?? null,
    };
    try {
      window.localStorage.setItem(HANDOFF_KEY, JSON.stringify(handoff));
    } catch {
      // The Mats page then says it has no program.
    }
  }, [program, meta.name, meta.robot, kept]);

  const files = program?.files;
  const robot = meta.robot;
  const fileText = useCallback(
    (name: string, savedBy: string) =>
      serializeProgramFile({
        name,
        savedBy,
        savedAt: new Date().toISOString(),
        robot,
        python: files ?? [],
        tabs: editor.current?.save().tabs ?? [],
      }),
    [files, robot],
  );

  const savedTabs = useCallback(() => editor.current?.save().tabs ?? [], []);
  const tabIsEmpty = useCallback(() => editor.current?.tabIsEmpty() ?? true, []);
  const drawBlocks = useCallback(async () => (await editor.current?.drawBlocks()) ?? [], []);

  const saveToComputer = useCallback(
    (name: string, savedBy: string) => {
      const fileName = programFileName(name);
      return downloadTextFile(fileName, fileText(name, savedBy)) ? fileName : null;
    },
    [fileText],
  );

  const openFile = useCallback(
    (text: string, fileName: string, github: GitHubLink | null): OpenResult => {
      const handle = editor.current;
      if (!handle) return refuse({ key: 'blocks.stillLoading' });
      const parsed = parseProgramFile(text, fileName);
      if (!parsed.ok) return parsed;
      // A program opened keeps exactly the robot it was saved with, none included (ADR 0016,
      // amendment of 2026-12-18, decision 4). Until then a file without a robot took the robot
      // chosen here, which hid that it had none: the page now says so, offers the robots, and
      // asks before Run.
      const file: ProgramFile = {
        name: parsed.name,
        tabs: parsed.tabs,
        savedBy: parsed.savedBy,
        savedAt: parsed.savedAt,
        robot: parsed.robot,
      };
      const meta: ProgramMeta = { name: file.name, github, robot: file.robot };
      const before = [handle.save(), handle.meta()] as const;
      try {
        handle.open(file.tabs, meta);
        shelve(...before);
      } catch (error) {
        console.warn('A program file could not be opened.', error);
        return refuse({ key: 'files.damaged' });
      }
      return { ok: true, file, meta };
    },
    [],
  );

  return {
    status,
    program,
    contents,
    blockPorts,
    restoredStarter,
    meta,
    history,
    tabs: tabs.list,
    activeTab: tabs.active,
    undo,
    redo,
    reset,
    followNewest,
    undoProgramChange,
    moveBlockPorts,
    selectTab,
    addTab,
    renameTab,
    closeTab,
    showBlock,
    addToTab,
    savedTabs,
    fileText,
    tabIsEmpty,
    drawBlocks,
    saveToComputer,
    openFile,
    setMeta,
    pythonEdit,
    checkPython,
    applyPython,
    setLocked,
    programWithSteps,
    showSteps,
    blockWords,
    link,
  };
}
