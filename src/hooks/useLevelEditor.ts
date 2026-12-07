'use client';

import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import type { EditorHandle } from '@/lib/blocks/editor';
import type { GenerateOptions, GeneratedProgram } from '@/lib/blocks/generator';
import { MAIN_TAB_NAME } from '@/lib/blocks/program-file';
import { startWorkspace, type Level } from '@/lib/learn/level';
import { programWorkspace, type WorkspaceState } from '@/lib/learn/program';
import type { RobotProfile } from '@/lib/robots/profile';

/**
 * A Learn level's block editor (ADR 0022): the Blocks page's editor with only the level's blocks,
 * always open beside the program, and the course robot's drive base. It starts from the program
 * the child left in the level, or the level's own.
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
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>('loading');
  const [program, setProgram] = useState<GeneratedProgram | null>(null);
  const [state, setState] = useState<WorkspaceState | null>(null);
  const latestSave = useRef(onSave);
  // Read once when the editor is made for this level; later changes come from the editor.
  const startFrom = useRef(saved);
  const generateWith = useRef(generate);
  useEffect(() => {
    latestSave.current = onSave;
    startFrom.current = saved;
  }, [onSave, saved]);
  useEffect(() => {
    generateWith.current = generate;
    editor.current?.setGenerate(generate ?? {});
  }, [generate]);

  useEffect(() => {
    const element = host.current;
    if (!element || !robot) return;
    let disposed = false;
    const scheme = window.matchMedia('(prefers-color-scheme: dark)');
    const narrow = window.matchMedia('(max-width: 599px)');
    const onScheme = () => editor.current?.setDark(scheme.matches);
    import('@/lib/blocks/editor').then(
      ({ createEditor }) => {
        if (disposed) return;
        const workspace = startFrom.current ?? startWorkspace(level);
        const handle = createEditor({
          host: element,
          dark: scheme.matches,
          saved: { tabs: [{ name: MAIN_TAB_NAME, workspace: workspace as object }] },
          meta: { name: level.title, github: null, robot },
          toolbox: level.blocks,
          ...(generateWith.current ? { generate: generateWith.current } : {}),
          // On a phone, the blocks to choose from go along the top, a little smaller.
          ...(narrow.matches
            ? { toolboxOnTop: true, startScale: 0.75 }
            : { startScale: level.blockScale ?? 0.9 }),
          onChange: (next, saved) => {
            const main = (saved.tabs[0]?.workspace ?? null) as WorkspaceState | null;
            setProgram(next);
            setState(main);
            if (main) latestSave.current(main);
          },
          onMeta: () => undefined,
          onHistory: () => undefined,
          onTabs: () => undefined,
          onProgramChange: () => undefined,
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
            handle.open([{ name: MAIN_TAB_NAME, workspace: programWorkspace([]) as object }], meta);
          }
        }
        setStatus('ready');
        scheme.addEventListener('change', onScheme);
      },
      (error: unknown) => {
        if (disposed) return;
        console.error('The block editor failed to load.', error);
        setStatus('failed');
      },
    );
    return () => {
      disposed = true;
      scheme.removeEventListener('change', onScheme);
      editor.current?.dispose();
      editor.current = null;
      setStatus('loading');
    };
  }, [host, level, robot]);

  /** Puts a program in the editor: the level's own (`startOver`), or robot B's (ADR 0026). */
  const show = useCallback(
    (workspace: WorkspaceState) => {
      const handle = editor.current;
      if (!handle || !robot) return;
      handle.open([{ name: MAIN_TAB_NAME, workspace: workspace as object }], {
        name: level.title,
        github: null,
        robot,
      });
    },
    [level, robot],
  );

  /** Puts the level's own program back. */
  const startOver = useCallback(() => show(startWorkspace(level)), [level, show]);

  return { status, program, state, startOver, show };
}
