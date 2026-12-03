'use client';

import Link from 'next/link';
import { StudioNav } from '@/components/StudioNav';
import { useLearnProgress } from '@/hooks/useLearn';
import { LEVELS, UNITS, levelNumber } from '@/lib/learn/course';
import { levelProgress, nextToDo } from '@/lib/learn/progress';
import { PROJECT_NAME } from '@/lib/project';
import { LevelThumb } from './LevelThumb';
import { Stars } from './Stars';

/**
 * The Learn course's map (ADR 0022): its units in order, each level a bubble with its stars, and
 * the next level to do marked. Every level can be opened; nothing is locked.
 */
export function LearnMap() {
  const { progress, loaded } = useLearnProgress();
  const current = loaded
    ? nextToDo(
        progress,
        LEVELS.map((level) => level.id),
      )
    : null;
  const passed = LEVELS.filter((level) => levelProgress(progress, level.id).passed).length;
  return (
    <main className="learn-map" data-testid="learn-map">
      <header className="studio-bar">
        <div className="studio-brand">
          <Link href="/" className="studio-home" title={`Back to ${PROJECT_NAME}`}>
            {PROJECT_NAME}
          </Link>
          <StudioNav current="learn" />
        </div>
      </header>
      <div className="learn-map-body">
        <section className="learn-intro">
          <h2>Learn to program a robot, one level at a time</h2>
          <p>
            Each level is a small problem for the claw robot on a mat: a parcel to deliver, a house
            to reach, a bug to fix. Use the blocks, press Run, and watch the robot in 3D. The same
            program runs on the real robot. The course builds up to a WRO RoboMission style mission.
          </p>
          <p className="field-hint" data-testid="learn-count">
            {passed} of {LEVELS.length} levels passed. Your progress stays in this browser.
          </p>
          {current && (
            <Link
              href={`/learn/${current}`}
              className="button button-primary"
              data-testid="learn-continue"
            >
              {passed === 0 ? 'Start' : 'Carry on'}
            </Link>
          )}
        </section>
        {UNITS.map((unit) => (
          <section key={unit.id} className="learn-unit-row" aria-labelledby={`unit-${unit.id}`}>
            <h3 id={`unit-${unit.id}`}>
              <span className="learn-unit-number">{unit.number}</span> {unit.title}
              {unit.levels.length > 0 && (
                <UnitProgress
                  done={
                    unit.levels.filter((level) => levelProgress(progress, level.id).passed).length
                  }
                  of={unit.levels.length}
                />
              )}
            </h3>
            <p className="learn-unit-about">{unit.about}</p>
            {unit.levels.length === 0 ? (
              <p className="learn-coming">Coming soon.</p>
            ) : (
              <ol className="learn-bubbles">
                {unit.levels.map((level) => {
                  const mine = levelProgress(progress, level.id);
                  const state = mine.passed ? 'passed' : level.id === current ? 'current' : 'to-do';
                  return (
                    <li key={level.id}>
                      <Link
                        href={`/learn/${level.id}`}
                        className={`learn-bubble learn-bubble-${state}`}
                        data-testid={`learn-bubble-${level.id}`}
                        data-state={state}
                        aria-current={state === 'current' ? 'step' : undefined}
                      >
                        <span className="learn-thumb">
                          <LevelThumb level={level} />
                        </span>
                        <span className="learn-bubble-title">
                          <span className="learn-bubble-number">{levelNumber(level)}</span>{' '}
                          {level.title}
                        </span>
                        {mine.passed && <Stars count={mine.stars} label="your best" />}
                      </Link>
                    </li>
                  );
                })}
              </ol>
            )}
          </section>
        ))}
      </div>
    </main>
  );
}

/** How many of a unit's levels are passed: "3 of 7", and a tick when all are. */
function UnitProgress({ done, of }: { done: number; of: number }) {
  return (
    <span
      className="learn-unit-progress"
      data-done={done === of}
      aria-label={`${done} of ${of} levels passed`}
    >
      {done === of ? '✓ ' : ''}
      {done} of {of}
    </span>
  );
}
