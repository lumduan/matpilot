'use client';

import Link from 'next/link';
import { useRef, useState } from 'react';
import { Icon } from '@/components/Icon';
import { StudioBrand } from '@/components/StudioNav';
import { LanguageNote } from '@/components/LanguageNote';
import { useLearnProgress } from '@/hooks/useLearn';
import { useWords } from '@/hooks/useLocale';
import type { WordKey } from '@/lib/i18n/words';
import { LEVELS, OPTIONAL_LEVELS, UNITS, levelNumber } from '@/lib/learn/course';
import {
  MAX_PROGRESS_FILE_BYTES,
  levelProgress,
  nextToDo,
  passedCount,
  unitResult,
} from '@/lib/learn/progress';
import { BackupPanel } from './BackupPanel';
import { Certificate } from './Certificate';
import { LearnersPicker } from './LearnersPicker';
import { LevelThumb } from './LevelThumb';
import { OwnLevels } from './OwnLevels';
import { Stars } from './Stars';
import { LanguageMenu } from '@/components/LanguageMenu';
import { useLevelTexts } from '@/hooks/useLevelTexts';
import { shownLevel } from '@/lib/learn/texts';

/**
 * The Learn course's map (ADR 0022): its units in order, each level a bubble with its stars, and
 * the next level to do marked. Every level can be opened; nothing is locked. Who is learning, each
 * with their own progress, and the backup of everything are at its top (ADR 0031).
 */
export function LearnMap() {
  const { progress, loaded, saveFile, loadFile, learner } = useLearnProgress();
  const words = useWords();
  const levelTexts = useLevelTexts();
  const [fileNote, setFileNote] = useState<{ ok: boolean; text: string } | null>(null);
  const [certificate, setCertificate] = useState<string | null>(null);
  const shownUnit = UNITS.find((unit) => unit.id === certificate) ?? null;
  const picker = useRef<HTMLInputElement>(null);
  const openFile = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > MAX_PROGRESS_FILE_BYTES) {
      setFileNote({ ok: false, text: words('learn.tooLarge') });
      return;
    }
    let text: string;
    try {
      text = await file.text();
    } catch {
      setFileNote({ ok: false, text: words('learn.unreadable') });
      return;
    }
    const result = loadFile(text);
    setFileNote(
      result.ok
        ? {
            ok: true,
            text: words('learn.loadedInto', {
              name: learner.name.trim() || words('learners.this'),
              file: file.name,
              count:
                passedCount(result.progress) === 1
                  ? words('learn.oneLevel')
                  : words('learn.levels', { n: passedCount(result.progress) }),
            }),
          }
        : { ok: false, text: result.message },
    );
  };
  // Start begins at level 1-1; Carry on goes on from the level last played (ADR 0031, D1).
  const current = loaded
    ? nextToDo(
        progress,
        LEVELS.map((level) => level.id),
        OPTIONAL_LEVELS,
      )
    : null;
  const passed = LEVELS.filter((level) => levelProgress(progress, level.id).passed).length;
  return (
    <main className="learn-map" data-testid="learn-map">
      <header className="studio-bar">
        <StudioBrand current="learn" />
        <LanguageMenu />
      </header>
      <div className="learn-map-body">
        <section className="learn-intro">
          <h2>{words('learn.title')}</h2>
          <p>{words('learn.intro')}</p>
          <LanguageNote />
          <LearnersPicker />
          <p className="field-hint" data-testid="learn-count">
            {words('learn.count', { passed, total: LEVELS.length })}
          </p>
          {current && (
            <Link
              href={`/learn/${current}`}
              className="button button-primary"
              data-testid="learn-continue"
            >
              {passed === 0 && progress.last === undefined
                ? words('learn.start')
                : words('learn.carryOn')}
            </Link>
          )}
          <div className="learn-progress-file">
            <button
              type="button"
              className="button button-small"
              onClick={saveFile}
              disabled={!loaded}
              data-testid="learn-save-progress"
            >
              {words('learn.save')}
            </button>
            <button
              type="button"
              className="button button-small"
              onClick={() => picker.current?.click()}
              disabled={!loaded}
              data-testid="learn-load-progress"
            >
              {words('learn.load')}
            </button>
            <input
              ref={picker}
              type="file"
              accept=".json,application/json"
              hidden
              onChange={(event) => {
                void openFile(event.target.files?.[0]);
                event.target.value = '';
              }}
              data-testid="learn-progress-input"
            />
          </div>
          {fileNote && (
            <p
              className={`notice ${fileNote.ok ? 'notice-ok' : 'notice-error'}`}
              role="status"
              data-testid="learn-progress-note"
            >
              {fileNote.text}
            </p>
          )}
          <BackupPanel />
        </section>
        {UNITS.map((unit) => (
          <section
            key={unit.id}
            className={`learn-unit-row${unit.optional ? ' learn-unit-optional' : ''}`}
            aria-labelledby={`unit-${unit.id}`}
          >
            <h3 id={`unit-${unit.id}`}>
              <span className="learn-unit-number">{unit.number}</span>{' '}
              {words(`unit.${unit.id}.title` as WordKey)}
              {unit.optional && (
                <span className="learn-unit-progress" data-testid={`learn-optional-${unit.id}`}>
                  {words('learn.optional')}
                </span>
              )}
              {unit.levels.length > 0 && (
                <UnitProgress
                  done={
                    unitResult(
                      progress,
                      unit.levels.map((level) => level.id),
                    ).passed
                  }
                  of={unit.levels.length}
                />
              )}
              {unitResult(
                progress,
                unit.levels.map((level) => level.id),
              ).done && (
                <button
                  type="button"
                  className="button button-small learn-certificate-open"
                  onClick={() => setCertificate(unit.id)}
                  data-testid={`learn-certificate-${unit.id}`}
                >
                  <Icon name="medal" /> {words('learn.certificate')}
                </button>
              )}
            </h3>
            <p className="learn-unit-about">{words(`unit.${unit.id}.about` as WordKey)}</p>
            {unit.optional && (
              <p className="learn-optional-note" data-testid={`learn-optional-note-${unit.id}`}>
                <Icon name="robot" /> {words('learn.optionalNote')}
              </p>
            )}
            {unit.levels.length === 0 ? (
              <p className="learn-coming">{words('learn.coming')}</p>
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
                          {shownLevel(level, levelTexts).title}
                        </span>
                        {mine.passed && <Stars count={mine.stars} label="best" />}
                      </Link>
                    </li>
                  );
                })}
              </ol>
            )}
          </section>
        ))}
        <OwnLevels progress={progress} />
        {/* The map shows LEGO® robots, WRO-style tables and the Xbox controller: whose marks. */}
        <p className="muted">{words('footer.trademarks')}</p>
      </div>
      {shownUnit && (
        <Certificate
          unit={shownUnit}
          result={unitResult(
            progress,
            shownUnit.levels.map((level) => level.id),
          )}
          onClose={() => setCertificate(null)}
        />
      )}
    </main>
  );
}

/** How many of a unit's levels are passed: "3 of 7", and a tick when all are. */
function UnitProgress({ done, of }: { done: number; of: number }) {
  const words = useWords();
  return (
    <span
      className="learn-unit-progress"
      data-done={done === of}
      role="img"
      aria-label={words('learn.unitProgressLabel', { done, of })}
    >
      {done === of ? '✓ ' : ''}
      {words('learn.unitProgress', { done, of })}
    </span>
  );
}
