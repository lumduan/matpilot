'use client';

import { useCallback, useState } from 'react';
import { DEFAULT_PROGRAM_SOURCE, isOwnSource, type ExampleProgram } from '@/lib/program/examples';
import { forgetText, keepText } from '@/lib/storage/keep';
import { useHubRunner, type HubRunner } from './useHubRunner';

const SOURCE_STORAGE_KEY = 'matpilot.program.source.v1';
/** The id of the example loaded last, so the picker can say "(edited)" after a change. */
const EXAMPLE_STORAGE_KEY = 'matpilot.program.example.v1';

function readSaved(key: string): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

/**
 * Keeps the page's Python. When the browser will not, the page's notice says so and what to do
 * (src/lib/storage/keep.ts, ADR 0031).
 */
export const keepSource = (source: string): boolean =>
  keepText(SOURCE_STORAGE_KEY, source, 'python');

/** Which example was loaded last: a label, nobody's work, so nothing is said when it is not kept. */
function saveExampleId(id: string): void {
  try {
    window.localStorage.setItem(EXAMPLE_STORAGE_KEY, id);
  } catch {
    // The picker then says "Your program".
  }
}

/** The Python kept for the page when it is somebody's own work, for the backup (ADR 0031, D5). */
export function storedOwnSource(): string | null {
  const source = readSaved(SOURCE_STORAGE_KEY);
  return source !== null && isOwnSource(source) ? source : null;
}

/**
 * Replaces the Program and Monitor page's saved program, for example with the Python made from
 * blocks. Returns false when the browser would not store it.
 */
export const saveProgramForEditor = (source: string): boolean =>
  keepSource(source) && forgetText(EXAMPLE_STORAGE_KEY);

export interface ProgramRunner extends HubRunner {
  readonly source: string;
  readonly setSource: (source: string) => void;
  /** The example loaded last (it may have been edited since), or `null`. */
  readonly lastExampleId: string | null;
  readonly loadExample: (example: ExampleProgram) => void;
  /** Compiles and runs the program in the editor. */
  readonly run: () => void;
}

/** React binding for the Program and Monitor page. */
export function useProgramRunner(): ProgramRunner {
  const runner = useHubRunner();
  const [source, setSourceState] = useState(
    () => readSaved(SOURCE_STORAGE_KEY) ?? DEFAULT_PROGRAM_SOURCE,
  );
  const [lastExampleId, setLastExampleId] = useState(() => readSaved(EXAMPLE_STORAGE_KEY));

  const setSource = useCallback((next: string) => {
    setSourceState(next);
    keepSource(next);
  }, []);
  const loadExample = useCallback(
    (example: ExampleProgram) => {
      setSource(example.source);
      setLastExampleId(example.id);
      saveExampleId(example.id);
    },
    [setSource],
  );
  const { runSource } = runner;
  const run = useCallback(() => runSource(source), [runSource, source]);

  return { ...runner, source, setSource, lastExampleId, loadExample, run };
}
