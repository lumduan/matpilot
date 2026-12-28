'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';
import { ReadAloud } from '@/components/ReadAloud';
import { useWords } from '@/hooks/useLocale';
import type { Judging } from '@/hooks/useJudgement';
import type { WordKey } from '@/lib/i18n/words';
import { judgedRight, outcomeOf, type JudgeOutcome, type Judgement } from '@/lib/learn/ai-answer';
import type { AiAnswer } from '@/lib/learn/level';
import type { AiWords } from '@/lib/learn/texts';
import { Stars } from './Stars';

/**
 * A judge level's own parts of the page (src/lib/learn/ai-answer.ts, a trial): the request and the
 * AI's answer beside the mat, the question under the blocks, so that it is met after them, and
 * who was right once the robot has run the program.
 */

/** The question's and Run's places on the page, for each to bring the other into view (a phone). */
const QUESTION_ID = 'learn-judge';
export const RUN_ID = 'learn-run';

const show = (id: string) => document.getElementById(id)?.scrollIntoView({ block: 'center' });

/** What somebody asked an AI, what it answered, and that MatPilot wrote the answer. */
export function AiRequest({ ai }: { ai: AiWords }) {
  const words = useWords();
  return (
    <section className="learn-ai" data-testid="learn-ai">
      <p className="learn-ai-who">{words('judge.asked')}</p>
      <blockquote className="learn-ai-said">{ai.request}</blockquote>
      <p className="learn-ai-who">{words('judge.answered')}</p>
      <blockquote className="learn-ai-said learn-ai-answer">{ai.answer}</blockquote>
      <p>{words('judge.program')}</p>
      <p className="field-hint" data-testid="learn-ai-beforehand">
        {words('judge.beforehand')}
      </p>
    </section>
  );
}

const ANSWERS: readonly (readonly [Judgement, WordKey])[] = [
  ['yes', 'judge.yes'],
  ['no', 'judge.no'],
];

/** The question, under the blocks: Yes or No, then to Run; once settled, how it was. */
export function JudgeQuestion({
  answer,
  judging,
  disabled,
}: {
  answer: AiAnswer;
  judging: Judging;
  /** The blocks are still loading, or the run that judges the answer is going on. */
  disabled: boolean;
}) {
  const words = useWords();
  const { asking, said, outcome, say } = judging;
  if (!asking) {
    return (
      <p className="learn-judge" data-testid="learn-judge" data-asking="false">
        {said && words(`judge.settled.${outcomeOf(answer, said)}` as WordKey)}
      </p>
    );
  }
  // After a right answer was doubted, neither is pressed: the child answers anew.
  const pressed = outcome === null ? said : null;
  return (
    <div
      id={QUESTION_ID}
      className="learn-judge"
      role="group"
      aria-labelledby="learn-judge-question"
      data-testid="learn-judge"
      data-asking="true"
    >
      <p className="learn-judge-words">
        <strong id="learn-judge-question">{words('judge.question')}</strong>{' '}
        <span className="field-hint" role="status">
          {words(
            pressed === null
              ? 'judge.readFirst'
              : pressed === 'yes'
                ? 'judge.saidYes'
                : 'judge.saidNo',
          )}
        </span>
      </p>
      <div className="button-row">
        {ANSWERS.map(([value, label]) => (
          <button
            key={value}
            type="button"
            className="button learn-choice"
            aria-pressed={pressed === value}
            disabled={disabled}
            onClick={() => {
              say(value);
              show(RUN_ID);
            }}
            data-testid={`learn-judge-${value}`}
          >
            {words(label)}
          </button>
        ))}
      </div>
    </div>
  );
}

/** Why Run waits, beside it, and the way to the question. */
export function AnswerFirst() {
  const words = useWords();
  return (
    <p className="notice notice-warn learn-answer-first" data-testid="learn-answer-first">
      <span>{words('judge.answerFirst')}</span>
      <button
        type="button"
        className="button button-small"
        onClick={() => show(QUESTION_ID)}
        data-testid="learn-to-question"
      >
        {words('judge.toQuestion')}
      </button>
    </p>
  );
}

/** What the sign over the robot says of a judged run: its title, and a short hint under it. */
export const JUDGED: Readonly<
  Record<JudgeOutcome, { title: WordKey; text: WordKey; next: WordKey | null; short: WordKey }>
> = {
  caught: {
    title: 'judge.right',
    text: 'judge.caught',
    next: 'judge.mend',
    short: 'judge.mendShort',
  },
  fooled: {
    title: 'judge.aiWrong',
    text: 'judge.fooled',
    next: 'judge.mend',
    short: 'judge.soundedSure',
  },
  trusted: { title: 'judge.right', text: 'judge.trusted', next: null, short: 'judge.aiRight' },
  doubted: {
    title: 'judge.aiRight',
    text: 'judge.doubted',
    next: 'judge.again',
    short: 'judge.againShort',
  },
};

/** Why the AI's program was right or wrong: once the level is passed. */
export function AiWhy({ ai }: { ai: AiWords }) {
  const words = useWords();
  return (
    <p data-testid="learn-ai-why">
      <strong>{words('judge.why')}</strong> {ai.why}
    </p>
  );
}

/**
 * Who judged right, first and biggest, then what the robot did, each goal with ✓ or ✗, then what
 * to do now: mend the program, look again, or go on to the next level.
 */
export function JudgeResult({
  outcome,
  goals,
  stars,
  ai,
  next,
}: {
  outcome: JudgeOutcome;
  /** What the run did, each goal's words in the language shown. */
  goals: readonly { readonly ok: boolean; readonly words: string }[];
  stars: number;
  ai: AiWords;
  next: { readonly href: string; readonly label: ReactNode };
}) {
  const words = useWords();
  const { title, text, next: todo } = JUDGED[outcome];
  const passed = outcome === 'trusted';
  return (
    <div
      className={`learn-result ${judgedRight(outcome) ? 'learn-result-pass' : 'learn-result-fail'}`}
      data-testid="learn-result"
      data-result={passed ? 'pass' : 'fail'}
      data-judged={outcome}
      role="status"
    >
      <div className="learn-result-head read-aloud-beside">
        <p className="learn-result-title">
          {words(title)} {passed && <Stars count={stars} label="run" />}
        </p>
        <ReadAloud
          id="result"
          texts={[
            words(title),
            words(text),
            ...goals.map((goal) => `${goal.ok ? '✓' : '✗'} ${goal.words}`),
            ...(todo ? [words(todo)] : []),
            ...(passed ? [`${words('judge.why')} ${ai.why}`] : []),
          ]}
          label={words('read.result')}
        />
      </div>
      <p>{words(text)}</p>
      <ul className="learn-judge-goals">
        {goals.map((goal) => (
          <li key={goal.words}>
            {goal.ok ? '✓' : '✗'} {goal.words}
          </li>
        ))}
      </ul>
      {todo && <p>{words(todo)}</p>}
      {passed && (
        <>
          <AiWhy ai={ai} />
          <Link href={next.href} className="button button-primary" data-testid="learn-next">
            {next.label}
          </Link>
        </>
      )}
    </div>
  );
}
