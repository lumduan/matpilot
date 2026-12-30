'use client';

import type { ReactNode } from 'react';
import { PageLink as Link } from '@/components/PageLink';
import { useWords } from '@/hooks/useLocale';
import { PLAN } from '@/lib/learn/plan';
import { OnPaperPicture } from '@/components/paper/OnPaperPicture';
import { BlocksIcon, ChatIcon, PlayIcon, RobotIcon } from './icons';

/** One step of a meeting: its word, and what happens in it. */
export interface MeetingStep {
  readonly word: string;
  readonly text: ReactNode;
}

/**
 * A meeting as a flow of four pictures (/docs/teaching): watch, try, drive, tell. It holds no words
 * of its own, so each language's page gives its own (ADR 0029).
 */
export function MeetingPicture({
  watch,
  tryIt,
  drive,
  tell,
}: {
  readonly watch: MeetingStep;
  readonly tryIt: MeetingStep;
  readonly drive: MeetingStep;
  readonly tell: MeetingStep;
}) {
  const steps = [
    [<PlayIcon key="i" />, watch],
    [<BlocksIcon key="i" />, tryIt],
    [<RobotIcon key="i" />, drive],
    [<ChatIcon key="i" />, tell],
  ] as const;
  return (
    <ol className="meeting" data-testid="meeting">
      {steps.map(([icon, step], index) => (
        <li key={step.word}>
          <span className="meeting-picture">{icon}</span>
          <strong>
            {index + 1}. {step.word}
          </strong>
          <span>{step.text}</span>
        </li>
      ))}
    </ol>
  );
}

/** The way to MatPilot on paper (ADR 0053), as a picture card like the home page's. */
export function OnPaperCard({ word, line }: { readonly word: string; readonly line: string }) {
  return (
    <ul className="picture-cards start-cards paper-card">
      <li>
        <Link className="picture-card" href="/docs/on-paper" data-testid="teaching-on-paper">
          <span className="picture-card-picture" aria-hidden="true">
            <OnPaperPicture />
          </span>
          <span className="picture-card-word">{word}</span>{' '}
          <span className="picture-card-line">{line}</span>
        </Link>
      </li>
    </ul>
  );
}

/** What one stretch of the course is, in the page's words. */
export interface Stretch {
  readonly title: string;
  readonly learns: ReactNode;
  /** What the real robot needs for it. */
  readonly robot: ReactNode;
}

/** The course in stretches (src/lib/learn/plan.ts), each unit a link to its row on the Learn map. */
export function CoursePlan({ stretches }: { readonly stretches: readonly Stretch[] }) {
  const words = useWords();
  return (
    <ol className="course-plan" data-testid="course-plan">
      {PLAN.map((units, index) => {
        const stretch = stretches[index];
        return (
          <li key={units[0].id}>
            <h3>{stretch?.title}</h3>
            <p className="course-plan-units">
              {units.map((unit) => (
                <Link key={unit.id} href={`/learn#unit-${unit.id}`}>
                  <span>{unit.number}</span> {words(`unit.${unit.id}.title`)}
                </Link>
              ))}
            </p>
            <p>{stretch?.learns}</p>
            <p className="course-plan-robot">
              <RobotIcon /> <span>{stretch?.robot}</span>
            </p>
          </li>
        );
      })}
    </ol>
  );
}
