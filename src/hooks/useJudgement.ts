'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  keptJudgement,
  outcomeOf,
  settles,
  type JudgeOutcome,
  type Judgement,
} from '@/lib/learn/ai-answer';
import type { Level } from '@/lib/learn/level';
import { withJudged, type Progress } from '@/lib/learn/progress';
import type { LevelRunState } from './useLearn';

/** A judge level's question, as its page asks it (src/lib/learn/ai-answer.ts). */
export interface Judging {
  /**
   * The question is open: the blocks are the AI's and locked, and Run waits for an answer.
   * Always false on every other kind of level.
   */
  readonly asking: boolean;
  /** What the child says, or said when it was settled; `null` before an answer. */
  readonly said: Judgement | null;
  /** How the run being looked at turned out: the AI's own program, judged. `null` for another. */
  readonly outcome: JudgeOutcome | null;
  readonly say: (said: Judgement) => void;
  /** Before another run, or the robot put back: the run just judged is done with. */
  readonly goOn: () => void;
  /** Start over: the AI's program is back, and so is the question. */
  readonly askAgain: () => void;
  /** Start over's Undo: the child's own program is back, and nothing is asked. */
  readonly stopAsking: () => void;
}

/**
 * Asks a judge level's question. An answer is about the next run to end after it; when that run
 * settles the question (`settles`), the answer is kept with the learner's progress, so the level
 * opens with the child's own blocks the next time.
 */
export function useJudgement(
  level: Level,
  run: { readonly state: LevelRunState; readonly finished: boolean },
  inProgress: Judgement | undefined,
  update: (change: (progress: Progress) => Progress) => void,
): Judging {
  const answer = level.aiAnswer ?? null;
  const kept = keptJudgement(level.aiAnswer, inProgress);
  /** What the child said, and the run there was then: an older run is not what it is about. */
  const [given, setGiven] = useState<{ said: Judgement; before: LevelRunState } | null>(null);
  const [again, setAgain] = useState(false);
  const judged = run.finished && run.state.kind === 'done' && given?.before !== run.state;
  const outcome = answer && given && judged ? outcomeOf(answer, given.said) : null;
  const settled = outcome !== null && settles(outcome);
  // Asked again and settled: watching the run once more must not open the question.
  if (settled && again) setAgain(false);
  const asking = answer !== null && !settled && (again || kept === undefined);
  const said = given?.said ?? (asking ? null : (kept ?? null));

  useEffect(() => {
    if (settled && given) update((was) => withJudged(was, level.id, given.said));
  }, [settled, given, update, level.id]);

  const { state } = run;
  const say = useCallback((next: Judgement) => setGiven({ said: next, before: state }), [state]);
  const goOn = useCallback(() => {
    if (settled) setGiven(null);
  }, [settled]);
  const askAgain = useCallback(() => {
    setGiven(null);
    setAgain(true);
  }, []);
  const stopAsking = useCallback(() => {
    setGiven(null);
    setAgain(false);
  }, []);
  return { asking, said, outcome, say, goOn, askAgain, stopAsking };
}
