/**
 * "AI wrote this. Is it right?" (a trial, ADR 0033): a judge level gives the child a request, an
 * AI's answer to it, and the answer's program in the blocks. The child reads the blocks and says
 * whether it is right, and only then can Run be pressed: the robot shows who was right.
 *
 * MatPilot wrote the answers beforehand (`Level.aiAnswer`), and the page says so: no AI is asked,
 * nothing is sent anywhere. The AI is a helper whose work a person checks, so the level counts
 * the child's judgement, not only the program:
 * - the AI was wrong: either answer settles it, and the child mends the program to pass;
 * - the AI was right: Yes passes the level; after No the child looks again and answers again.
 *
 * Pure: the page asks and shows (src/hooks/useJudgement.ts, src/components/learn/JudgeAnswer.tsx).
 */
import type { AiAnswer } from './level';

/** The child's answer to "Is it right?". */
export type Judgement = 'yes' | 'no';

/**
 * How a judgement turned out, once the robot has run the AI's program:
 * - caught: the AI was wrong, and the child said so. A success, though the robot missed;
 * - fooled: the AI was wrong, and the child believed it;
 * - trusted: the AI was right, and the child said so;
 * - doubted: the AI was right, and the child did not believe it.
 */
export type JudgeOutcome = 'caught' | 'fooled' | 'trusted' | 'doubted';

export function outcomeOf({ right }: Pick<AiAnswer, 'right'>, said: Judgement): JudgeOutcome {
  if (right) return said === 'yes' ? 'trusted' : 'doubted';
  return said === 'no' ? 'caught' : 'fooled';
}

/** Whether the child judged right: what the page celebrates. */
export const judgedRight = (outcome: JudgeOutcome): boolean =>
  outcome === 'caught' || outcome === 'trusted';

/**
 * Whether the question is answered for good: the blocks open and are the child's to change. Not
 * after doubting a right answer, which has nothing to mend: the child looks again.
 */
export const settles = (outcome: JudgeOutcome): boolean => outcome !== 'doubted';

/**
 * The answer kept with the learner's progress, when it settled the question. One that could not have
 * (No to a right answer: a level changed since, or a file changed by hand) counts as none, and the
 * page asks again: it once said so in words there are none for, and the level never opened.
 */
export const keptJudgement = (
  answer: Pick<AiAnswer, 'right'> | undefined,
  kept: Judgement | undefined,
): Judgement | undefined => (answer && kept && settles(outcomeOf(answer, kept)) ? kept : undefined);

/**
 * How many of a judge level's hints help to read its program. Only these are offered until the
 * robot has run it: the others, about mending, would tell whether the AI was right.
 */
export const READING_HINTS = 1;

export const hintsNow = (hints: readonly string[], judging: boolean): readonly string[] =>
  judging ? hints.slice(0, READING_HINTS) : hints;
