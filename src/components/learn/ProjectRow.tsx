'use client';

import { PageLink as Link } from '@/components/PageLink';
import { Icon } from '@/components/Icon';
import { useWords } from '@/hooks/useLocale';
import type { WordKey } from '@/lib/i18n/words';
import { ROBOT_LEVELS, type ProjectCard, projectHref, projectNumber } from '@/lib/learn/cards';
import type { LevelKind } from '@/lib/learn/level';
import {
  certificateResult,
  projectNextToDo,
  unitResult,
  type Progress,
} from '@/lib/learn/progress';
import { shownProject, type LevelTexts, type ProjectTexts } from '@/lib/learn/texts';
import type { CertificateOf } from './Certificate';
import { LevelBubble, UnitProgress } from './MapParts';
import { UnitPicture } from './UnitPicture';

/** A project's certificate (D4), "Project 1: Staying in the lane", in the words shown. */
export function projectCertificate(
  project: ProjectCard,
  projectTexts: ProjectTexts | null,
  words: ReturnType<typeof useWords>,
): CertificateOf {
  const shown = shownProject(project, projectTexts);
  return {
    title: words('cert.project', { n: project.number, title: shown.title }),
    about: shown.about,
    levels: project.levels,
    levelsLabel: words('cert.projectLevels'),
  };
}

/** The kinds of level that only the trials have: a project of these is a trial of a new kind. */
const NEW_KINDS: readonly LevelKind[] = ['judge', 'race'];

/** Where a project comes from: "From the video …", or a trial, which has no video. */
export function ProjectFrom({
  project,
  video,
}: {
  project: ProjectCard;
  video: string | undefined;
}) {
  const words = useWords();
  const newKind = project.levels.every((level) => NEW_KINDS.includes(level.kind));
  return (
    <p className="learn-project-video">
      {video
        ? words('learn.projects.fromVideo', { title: video })
        : words(newKind ? 'judge.trial' : 'learn.projects.trial')}
    </p>
  );
}

/**
 * A project on the Learn map and on /learn/projects (ADR 0033 D1): its number and title, the video
 * it comes from, what it is, its own "2 of 5", its levels as bubbles, its own Start or Carry on, a
 * certificate when every level is passed, and About this project. Its row is not a unit's
 * (`learn-unit-row` with a `unit-` label), which the README's infographic counts.
 */
export function ProjectRow({
  project,
  progress,
  loaded,
  levelTexts,
  projectTexts,
  onCertificate,
  heading: Heading = 'h3',
}: {
  project: ProjectCard;
  progress: Progress;
  /** Progress has been read: Start or Carry on can be shown. */
  loaded: boolean;
  levelTexts: LevelTexts | null;
  projectTexts: ProjectTexts | null;
  onCertificate: () => void;
  /** Its title's level: under "Projects" on the map h3, right under the page's h1 on /learn/projects h2. */
  heading?: 'h2' | 'h3';
}) {
  const words = useWords();
  const shown = shownProject(project, projectTexts);
  const ids = project.levels.map((level) => level.id);
  const result = unitResult(progress, ids);
  const { next, begun } = projectNextToDo(progress, ids, ROBOT_LEVELS);
  return (
    <section
      className="learn-unit-row learn-project-row"
      aria-labelledby={`project-${project.id}`}
      data-testid={`learn-project-${project.id}`}
    >
      <Heading id={`project-${project.id}`}>
        <span className="learn-unit-mark">
          <UnitPicture of={project.id} />
          <span className="learn-unit-number learn-project-number">{projectNumber(project)}</span>
        </span>{' '}
        {shown.title}
        <UnitProgress done={result.passed} of={result.levels} />
        {certificateResult(progress, project.levels).done && (
          <button
            type="button"
            className="button button-small learn-certificate-open"
            onClick={onCertificate}
            data-testid={`learn-certificate-${project.id}`}
          >
            <Icon name="medal" /> {words('learn.certificate')}
          </button>
        )}
      </Heading>
      {/* The map says one short line; the page of all the projects says what each is (2026-12-29). */}
      {(Heading === 'h2' || !shown.video) && <ProjectFrom project={project} video={shown.video} />}
      <p className="learn-unit-about">
        {Heading === 'h2' ? shown.about : words(`project.${project.id}.line` as WordKey)}
      </p>
      <ol className="learn-bubbles">
        {project.levels.map((level) => (
          <LevelBubble
            key={level.id}
            level={level}
            progress={progress}
            current={begun && level.id === next}
            levelTexts={levelTexts}
          />
        ))}
      </ol>
      <div className="learn-project-actions">
        {loaded && next && (
          <Link
            href={`/learn/${next}`}
            className="button"
            data-testid={`learn-project-continue-${project.id}`}
          >
            {begun ? words('learn.carryOn') : words('learn.start')}
          </Link>
        )}
        <Link
          href={projectHref(project)}
          className="button button-small"
          data-testid={`learn-project-about-${project.id}`}
        >
          {words('learn.projects.about')}
        </Link>
      </div>
    </section>
  );
}
