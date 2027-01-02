'use client';

import { useCallback, useEffect, useState } from 'react';
import { clearShelf, lastBeside, storedLast, type LastProgram } from '@/lib/blocks/last-programs';
import { serializeProgramFile, type ProgramTabState } from '@/lib/blocks/program-file';

export interface LastPrograms {
  /** The last programs of this browser but the one on the page, newest first. */
  readonly programs: readonly LastProgram[];
  /** A block type's colour, as its category has it. */
  readonly colourOf: (type: string) => string;
  readonly clear: () => void;
}

const GREY = '#6b7280';

/** The shelf of last programs as the Load window shows it (src/lib/blocks/last-programs.ts). */
export function useLastPrograms(now: () => readonly ProgramTabState[]): LastPrograms {
  const [programs, setPrograms] = useState(() => lastBeside(storedLast(), now()));
  const [colours, setColours] = useState<ReadonlyMap<string, string>>(new Map());
  const any = programs.length > 0;
  useEffect(() => {
    if (!any) return;
    let current = true;
    import('@/lib/blocks/reference').then(
      ({ referenceEntries }) => {
        if (!current) return;
        setColours(
          new Map(
            referenceEntries().map(({ category, block }) => [
              block.type,
              block.colour ?? category.colour,
            ]),
          ),
        );
      },
      // Their file could not be had: the bars stay grey, and the names and times say which is which.
      () => undefined,
    );
    return () => {
      current = false;
    };
  }, [any]);
  const colourOf = useCallback((type: string) => colours.get(type) ?? GREY, [colours]);
  const clear = useCallback(() => {
    if (clearShelf()) setPrograms([]);
  }, []);
  return { programs, colourOf, clear };
}

/** A program of the shelf as the text of a file, for the editor to open as it opens any file. */
export const lastProgramText = ({ at, name, robot, tabs }: LastProgram): string =>
  serializeProgramFile({ name, savedBy: '', savedAt: at, robot, tabs, python: [] });
