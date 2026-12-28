'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { CourseRobotState, useLevelRun } from '@/hooks/useLearn';
import type { useLevelEditor } from '@/hooks/useLevelEditor';
import { programBlocks, programKey } from '@/lib/learn/coach/blocks';
import { lookAt, type LookAnswer } from '@/lib/learn/coach/look';
import { findPlaces, readOwnRun, type OwnRun } from '@/lib/learn/coach/search';
import {
  choicesOf,
  openTalk,
  talk,
  type NamedBlock,
  type Talk,
  type TalkEvent,
} from '@/lib/learn/coach/talk';
import type { WordKey } from '@/lib/i18n/words';
import type { Level } from '@/lib/learn/level';
import type { WorkspaceState } from '@/lib/learn/program';
import { runOnMat } from '@/lib/sim/run';

/** A conversation about one run, and what is known of that run. */
interface Held {
  /** The run it is about (`useLevelRun`'s state): another run ends it. */
  readonly forRun: object;
  readonly talk: Talk;
  readonly own: OwnRun | null;
  /** The blocks' words as the child asked: what was said stays, whatever is changed after. */
  readonly words: readonly NamedBlock[];
}

/** What the child expects of the run after the help. */
interface Guess {
  /** The run the help was about. */
  readonly after: object;
  readonly passes: boolean | null;
  /** The next run, once it is worked out: the one to compare with. */
  readonly run: object | null;
}

/**
 * The thinking helper on a level's page (ADR 0039): when it can be asked, its conversation
 * (src/lib/learn/coach/talk.ts), the search that runs in the simulation's worker while the child
 * answers (src/lib/learn/coach/search.ts), and what the child expects of the next run. It never
 * opens by itself, and Run or a changed block ends its search at once.
 */
export function useCoach({
  level,
  course,
  run,
  editor,
  passed,
  onMoment,
}: {
  readonly level: Level;
  readonly course: CourseRobotState;
  readonly run: ReturnType<typeof useLevelRun>;
  readonly editor: ReturnType<typeof useLevelEditor>;
  /** The last run passed. */
  readonly passed: boolean;
  /** Shows the robot at a moment of the last run. */
  readonly onMoment: (timeMs: number) => void;
}) {
  const running = run.state.kind === 'running';
  const done = run.state.kind === 'done' ? run.state : null;
  const program = editor.state;
  /** The program the last run ran, kept as the run starts: the blocks may change after it. */
  const [ran, setRan] = useState<WorkspaceState | null>(running || done ? program : null);
  const [guess, setGuess] = useState<Guess | null>(null);
  const [seen, setSeen] = useState<object>(run.state);
  if (seen !== run.state) {
    setSeen(run.state);
    if (running) setRan(program);
    // The run after the help is the one to compare with what the child expected.
    if (done && guess && !guess.run && guess.after !== done) setGuess({ ...guess, run: done });
  }
  const ranKey = useMemo(() => programKey(ran), [ran]);
  const changed = useMemo(() => programKey(program) !== ranKey, [program, ranKey]);

  const [held, setHeld] = useState<Held | null>(null);
  const heldRef = useRef<Held | null>(null);
  const keep = useCallback((next: Held | null) => {
    heldRef.current = next;
    setHeld(next);
  }, []);
  /** The search going on, to stop. */
  const searching = useRef<AbortController | null>(null);
  const stopSearch = useCallback(() => {
    searching.current?.abort();
    searching.current = null;
  }, []);
  useEffect(() => stopSearch, [stopSearch]);
  /** The helper was asked on this visit to the level: after a pass it asks for the reason. */
  const [asked, setAsked] = useState(false);
  useEffect(() => {
    if (running) stopSearch();
  }, [running, stopSearch]);

  const showMoment = useRef(onMoment);
  useEffect(() => {
    showMoment.current = onMoment;
  });
  /** Something happened in the conversation: what is said next, and what is shown with it. */
  const tell = useCallback(
    (event: TalkEvent) => {
      const was = heldRef.current;
      if (!was) return;
      const next = talk(was.talk, event);
      if (next === was.talk) return;
      keep({ ...was, talk: next });
      if (next.stage !== 'ask' && next.stage !== 'wait') stopSearch();
      const { place, piece } = next;
      if (place && !was.talk.place) showMoment.current(place.moment.timeMs);
      else if (piece && !was.talk.piece) {
        const spell = was.own?.spells.find((each) => each.blockId === piece);
        if (spell) showMoment.current(spell.endMs);
      }
    },
    [keep, stopSearch],
  );
  const open = held !== null && held.forRun === run.state;
  useEffect(() => {
    if (open && changed) tell({ do: 'changed' });
  }, [open, changed, tell]);

  const named = (ids: readonly string[]): readonly NamedBlock[] =>
    ids.map((id) => ({ id, words: editor.blockWords(id) ?? '' }));
  const ask = () => {
    const first = done?.runs[0];
    if (!done || !first || !ran || course.status !== 'ready') return;
    const { robot, parts } = course;
    stopSearch();
    const search = new AbortController();
    searching.current = search;
    const order = programBlocks(ran).map((block) => block.id ?? '');
    keep({ forRun: done, talk: openTalk(order), own: null, words: named(order) });
    setAsked(true);
    setGuess({ after: done, passes: null, run: null });
    const still = () => searching.current === search && !search.signal.aborted;
    void (async () => {
      try {
        const { programRunner } = await import('@/lib/learn/coach/try');
        const tools = {
          run: programRunner({
            level,
            robot,
            parts,
            run: (input, limitMs) => runOnMat(input, limitMs, search.signal),
          }),
          now: () => performance.now(),
          signal: search.signal,
          onPlace: (place: Talk['found'][number]) => {
            if (still()) tell({ do: 'found', place });
          },
        };
        const own = await readOwnRun(ran, first, tools);
        if (own && still()) {
          if (heldRef.current) keep({ ...heldRef.current, own });
          await findPlaces(level, ran, own, tools);
        }
      } catch (error) {
        console.warn('The thinking helper could not try anything.', error);
      }
      if (still()) tell({ do: 'searched' });
    })();
  };

  const now = open ? held : null;
  const place = now?.talk.place ?? null;
  /** Named as the editor shows them, in the language it shows them in. */
  const blocks = !now ? [] : changed ? now.words : named(now.talk.order);
  /** The block being talked about, to mark; none once the program is another one. */
  const marked = changed ? null : (place?.blockId ?? now?.talk.piece ?? null);

  /** Why it cannot be asked now, or `null`. */
  const off: WordKey | null =
    running || (done && !run.finished)
      ? 'coach.off.playing'
      : !done
        ? 'coach.off.noRun'
        : passed
          ? 'coach.off.passed'
          : changed
            ? 'coach.off.changed'
            : programBlocks(ran).length === 0
              ? 'coach.off.empty'
              : null;
  const over = now === null || now.talk.stage === 'over' || now.talk.stage === 'end';
  return {
    off,
    ask,
    talk: now?.talk ?? null,
    choices: now ? choicesOf(now.talk) : null,
    blocks,
    marked,
    tell,
    /** The child says what is there: right or not is read from the run. */
    look: (answer: LookAnswer) => {
      const spell = now?.own?.spells.find((each) => each.blockId === place?.blockId);
      if (!place || !spell || !now?.own) return;
      const { trial, result } = now.own.run;
      const seen = lookAt(place, trial, result, spell.startMs);
      tell({ do: 'look', answer, fair: seen?.fair ?? [] });
    },
    /** Goes to the moment being talked about again. */
    showAgain: () => {
      if (place) onMoment(place.moment.timeMs);
    },
    close: () => {
      stopSearch();
      keep(null);
    },
    /** Before the run after the help: what the child expects of it, once the help is over. */
    expects:
      guess && !guess.run && !running && over
        ? {
            passes: guess.passes,
            say: (passes: boolean) => setGuess({ ...guess, passes }),
          }
        : null,
    /** After that run: whether it did what the child expected. */
    asExpected:
      guess && guess.passes !== null && done && guess.run === done && run.finished
        ? guess.passes === passed
        : null,
    /** The run passed after the child had help: the time to ask why it works. */
    askWhy: asked && passed && run.finished,
  };
}
