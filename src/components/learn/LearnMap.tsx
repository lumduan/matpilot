'use client';

import Link from 'next/link';
import { useRef, useState } from 'react';
import { Icon } from '@/components/Icon';
import { PageGuide } from '@/components/PageGuide';
import { StudioBrand } from '@/components/StudioNav';
import { LanguageNote } from '@/components/LanguageNote';
import { useLearnProgress } from '@/hooks/useLearn';
import { useWords } from '@/hooks/useLocale';
import { useOneColumn } from '@/hooks/useOneColumn';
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
import { LearnersPicker } from './LearnersPicker';
import { LessonClip, LessonTile } from './LessonClip';
import { LevelBubble, UnitProgress } from './MapParts';
import { MakeLevelShortcut } from './MakeLevelShortcut';
import { OwnLevels } from './OwnLevels';
import { ProjectRow, projectCertificate } from './ProjectRow';
import { LanguageMenu } from '@/components/LanguageMenu';
import { useLevelTexts, useProjectTexts } from '@/hooks/useLevelTexts';
import { useSavedLessons } from '@/hooks/useLessonSource';
import { useSeenBefore } from '@/hooks/useSeenBefore';

/** That a phone's map has said which words are in Thai: it says so on a first visit only. */
const LANGUAGE_NOTE_KEY = 'matpilot.learn.languageNote.v1';

/**
 * The Learn course's map (ADR 0022): its units in order, each level a bubble with its stars, and
 * the next level to do marked. Every level can be opened; nothing is locked. Who is learning, each
 * with their own progress, and the backup of everything are at its top (ADR 0031). Each unit's
 * row starts with its lesson clip, to watch first (ADR 0030), which is not a level and is counted
 * nowhere. After the units, the projects (ADR 0033 D1), counted apart from the course, then Your
 * levels (ADR 0023).
 */
export function LearnMap() {
  const { progress, loaded, saveFile, loadFile, learner } = useLearnProgress();
  const words = useWords();
  const oneColumn = useOneColumn();
  const sayIt = useSaid();
  const levelTexts = useLevelTexts();
  const projectTexts = useProjectTexts();
  // On a phone: whether the line for the work's files is open.
  const [filesOpen, setFilesOpen] = useState(false);
  const noteSeen = useSeenBefore(LANGUAGE_NOTE_KEY, oneColumn);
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
  // On a phone right under the title, on the page itself too: it was 300 px down, under the
  // learners and the count, though it is what a child comes for (proposed 2026-12-26).
  const startLink = current && (
    <Link href={`/learn/${current}`} className="button button-primary" data-testid="learn-continue">
      {begun ? words('learn.carryOn') : words('learn.start')}
    </Link>
  );
  return (
    <main className="learn-map" data-testid="learn-map">
      <header className="studio-bar">
        <StudioBrand current="learn" />
        <div className="studio-actions">
          <PageGuide id="learn" as="bar" />
        </div>
        <LanguageMenu />
      </header>
      <div className="learn-map-body">
        <section className="learn-intro" data-columns={oneColumn ? 1 : 2}>
          <h2>{words('learn.title')}</h2>
          {oneColumn && (
            <div className="learn-go">
              {startLink}
              <MakeLevelShortcut />
            </div>
          )}
          <p>{words('learn.intro')}</p>
          {!(oneColumn && noteSeen) && <LanguageNote />}
          <LearnersPicker />
          {/* On a phone the files are under one line, which a press opens: four buttons and their
              words stood between a child and the first level (proposed 2026-12-27). A wide window
              shows them as before; until the page wakes up a phone keeps the line's room. */}
          <button
            type="button"
            className="learn-files-open"
            aria-expanded={filesOpen}
            aria-controls="learn-files"
            onClick={() => setFilesOpen(!filesOpen)}
            data-testid="learn-files-open"
          >
            <span aria-hidden="true" className="learn-files-mark" />
            {words('learn.files')}
          </button>
          <div id="learn-files" className="learn-files" data-open={filesOpen}>
            <p className="field-hint" data-testid="learn-count">
              {words('learn.count', { passed, total: LEVELS.length })}
            </p>
            {!oneColumn && (
              <div className="learn-go">
                {startLink}
                <MakeLevelShortcut />
              </div>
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
          </div>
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
            <AskAboutPlace place={{ kind: 'unit', unit }} />
            {unit.optional && (
              <div className="learn-optional-start">
                <p className="learn-optional-note" data-testid={`learn-optional-note-${unit.id}`}>
                  <Icon name="robot" /> {words('learn.optionalNote')}
                </p>
                <BuildingGuide />
                <ColourSensorsChoice />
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
        ))}
        <section
          className="learn-projects"
          aria-labelledby="learn-projects-title"
          data-testid="learn-projects"
        >
          <h2 id="learn-projects-title">{words('learn.projects.title')}</h2>
          <p className="learn-projects-intro">{words('learn.projects.intro')}</p>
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
    </main>
  );
}
