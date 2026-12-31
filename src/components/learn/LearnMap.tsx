'use client';

import { Fragment, lazy, Suspense, useRef, useState } from 'react';
import { Icon } from '@/components/Icon';
import { PageGuide } from '@/components/PageGuide';
import { StudioBrand } from '@/components/StudioNav';
import { useLearnProgress } from '@/hooks/useLearn';
import { useWords } from '@/hooks/useLocale';
import { useSaid } from '@/hooks/useSaid';
import type { WordKey } from '@/lib/i18n/words';
import { lessonFor } from '@/lib/learn/lessons/lessons';
import { LEVELS, OPTIONAL_LEVELS, PROJECTS, UNITS, findCard, inAProject } from '@/lib/learn/cards';
import {
  MAX_PROGRESS_FILE_BYTES,
  levelProgress,
  nextToDo,
  passedCount,
  unitResult,
} from '@/lib/learn/progress';
import { AskAboutPlace } from './AskYourOwnAi';
import { BackupPanel } from './BackupPanel';
import { BuildingGuide } from './BuildingGuide';
import { ColourSensorsChoice } from './ColourSensorsChoice';
import { Certificate, type CertificateOf } from './Certificate';
import { DrawCard } from './DrawCard';
import { LearnGo } from './LearnGo';
import { LearnersPicker } from './LearnersPicker';
import { LessonClip, LessonTile } from './LessonClip';
import { LevelBubble, UnitProgress } from './MapParts';
import { OwnLevels } from './OwnLevels';
import { StarsOffer } from './StarsOffer';
import { UnitFinder } from './UnitFinder';
import { UnitPicture } from './UnitPicture';
import { ProjectRow, projectCertificate } from './ProjectRow';
import { LanguageMenu } from '@/components/LanguageMenu';
import { useLevelTexts, useProjectTexts } from '@/hooks/useLevelTexts';
import { useSavedLessons } from '@/hooks/useLessonSource';

/**
 * Today's level (ADR 0055) is made in the browser: the code for it comes after the map is there. On
 * a line that drops it there is no card, and the map stays.
 */
const TodayCard = lazy(() => import('./TodayCard').catch(() => ({ default: () => <></> })));

/**
 * The Learn course's map (ADR 0022): its units in order, each level a bubble with its stars, and
 * the next level to do marked. Every level can be opened; nothing is locked. At its top, pictures and
 * hardly a word (the maintainer's ask of 2026-12-29): the next level and Make a level as two cards
 * (LearnGo), who is learning, each with their own progress, and the backup of everything (ADR
 * 0031); the words for grown-ups are at its end. Each unit's row starts with its lesson clip, to watch first (ADR 0030), which is not a level and is counted
 * nowhere. After the units, the projects (ADR 0033 D1), counted apart from the course, then Your
 * levels (ADR 0023).
 */
export function LearnMap() {
  const { progress, loaded, saveFile, loadFile, learner } = useLearnProgress();
  const words = useWords();
  const sayIt = useSaid();
  const levelTexts = useLevelTexts();
  const projectTexts = useProjectTexts();
  const [fileNote, setFileNote] = useState<{ ok: boolean; text: string } | null>(null);
  // The unit's or project's id whose certificate is open.
  const [certificate, setCertificate] = useState<string | null>(null);
  const shownUnit = UNITS.find((unit) => unit.id === certificate) ?? null;
  const shownProject = PROJECTS.find((project) => project.id === certificate) ?? null;
  // The unit whose lesson clip is playing (ADR 0030).
  const [lessonOf, setLessonOf] = useState<string | null>(null);
  const lessonUnit = UNITS.find((unit) => unit.id === lessonOf) ?? null;
  const lesson = lessonUnit && lessonFor(lessonUnit.id);
  // The clips kept on this device, marked on their tiles (ADR 0030 D8).
  const savedClips = useSavedLessons();
  const certificateOf: CertificateOf | null = shownUnit
    ? {
        title: words('cert.unit', {
          n: shownUnit.number,
          title: words(`unit.${shownUnit.id}.title` as WordKey),
        }),
        about: words(`unit.${shownUnit.id}.about` as WordKey),
        levels: shownUnit.levels,
        levelsLabel: words('cert.levels'),
      }
    : shownProject && projectCertificate(shownProject, projectTexts, words);
  const certificateLevels = (shownUnit ?? shownProject)?.levels ?? [];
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
        : { ok: false, text: sayIt(result.said) },
    );
  };
  // Start begins at level 1-1; Carry on goes on from the level last played (ADR 0031, D1). Only
  // the course's levels: a project has its own Start (ADR 0033 D4).
  const current = loaded
    ? nextToDo(
        progress,
        LEVELS.map((level) => level.id),
        OPTIONAL_LEVELS,
      )
    : null;
  const passed = LEVELS.filter((level) => levelProgress(progress, level.id).passed).length;
  // A project's level played last says Carry on in its project, not here (D4).
  const last = progress.last === undefined ? null : findCard(progress.last);
  const begun = passed > 0 || (progress.last !== undefined && !(last && inAProject(last)));
  return (
    <main className="learn-map" data-testid="learn-map">
      <header className="studio-bar">
        <StudioBrand current="learn" />
        <div className="studio-actions">
          <PageGuide id="learn" as="bar" />
        </div>
        <LanguageMenu />
      </header>
      <UnitFinder progress={progress} projectTexts={projectTexts} />
      <div className="learn-map-body">
        <section className="learn-intro">
          <h2 className="visually-hidden">{words('learn.title')}</h2>
          <LearnGo
            next={current === null ? null : findCard(current)}
            begun={begun}
            passed={passed}
            loaded={loaded}
            levelTexts={levelTexts}
          />
          <Suspense fallback={<div className="today-row" aria-hidden="true" />}>
            <TodayCard progress={progress} />
          </Suspense>
          <div className="learn-strip">
            <LearnersPicker
              progress={progress}
              onSave={saveFile}
              onLoad={() => picker.current?.click()}
            />
            <BackupPanel>
              <a href="#your-levels" className="learn-tool" data-testid="learn-go-own">
                <Icon name="flag" /> {words('own.title')}
              </a>
            </BackupPanel>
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
            {fileNote && (
              <p
                className={`notice ${fileNote.ok ? 'notice-ok' : 'notice-error'}`}
                role="status"
                data-testid="learn-progress-note"
              >
                {fileNote.text}
              </p>
            )}
          </div>
        </section>
        {UNITS.map((unit) => (
          <Fragment key={unit.id}>
            <section
              className={`learn-unit-row${unit.optional ? ' learn-unit-optional' : ''}`}
              aria-labelledby={`unit-${unit.id}`}
            >
              <div className="learn-unit-head">
                <h3 id={`unit-${unit.id}`}>
                  <span className="learn-unit-mark">
                    <UnitPicture of={unit.id} />
                    <span className="learn-unit-number">{unit.number}</span>
                  </span>{' '}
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
                <AskAboutPlace place={{ kind: 'unit', unit }} short />
              </div>
              <p className="learn-unit-about">{words(`unit.${unit.id}.line` as WordKey)}</p>
              {unit.optional && (
                <div className="learn-optional-start">
                  <BuildingGuide short />
                  <ColourSensorsChoice short />
                </div>
              )}
              {unit.levels.length === 0 && !lessonFor(unit.id) ? (
                <p className="learn-coming">{words('learn.coming')}</p>
              ) : (
                <ol className="learn-bubbles">
                  {lessonFor(unit.id) && (
                    <LessonTile
                      lesson={lessonFor(unit.id)!}
                      unit={unit}
                      saved={savedClips.units.has(unit.id)}
                      onOpen={() => setLessonOf(unit.id)}
                    />
                  )}
                  {unit.levels.map((level) => (
                    <LevelBubble
                      key={level.id}
                      level={level}
                      progress={progress}
                      current={level.id === current}
                      levelTexts={levelTexts}
                    />
                  ))}
                </ol>
              )}
            </section>
            {/* A place to play with what unit 2 teaches, beside the course (ADR 0059). */}
            {unit.id === 'loops' && <DrawCard />}
          </Fragment>
        ))}
        <section
          className="learn-projects"
          aria-labelledby="learn-projects-title"
          data-testid="learn-projects"
        >
          <h2 id="learn-projects-title">{words('learn.projects.title')}</h2>
          <p className="learn-projects-intro">{words('learn.projects.line')}</p>
          {PROJECTS.map((project) => (
            <ProjectRow
              key={project.id}
              project={project}
              progress={progress}
              loaded={loaded}
              levelTexts={levelTexts}
              projectTexts={projectTexts}
              onCertificate={() => setCertificate(project.id)}
            />
          ))}
        </section>
        <OwnLevels progress={progress} />
        <section
          className="learn-grown-ups"
          aria-labelledby="learn-grown-ups-title"
          data-testid="learn-grown-ups"
        >
          <h2 id="learn-grown-ups-title">{words('learn.grownUps')}</h2>
          <p>{words('learn.intro')}</p>
          <p>{words('learn.projects.intro')}</p>
          <p>
            {words('learn.kept')} {words('backup.about')}
          </p>
        </section>
        {/* The map shows LEGO® robots, WRO-style tables and the Xbox controller: whose marks. */}
        <p className="muted">{words('footer.trademarks')}</p>
      </div>
      {certificateOf && (
        <Certificate
          of={certificateOf}
          result={unitResult(
            progress,
            certificateLevels.map((level) => level.id),
          )}
          onClose={() => setCertificate(null)}
        />
      )}
      {lessonUnit && lesson && (
        <LessonClip lesson={lesson} unit={lessonUnit} onClose={() => setLessonOf(null)} />
      )}
      <StarsOffer />
    </main>
  );
}
