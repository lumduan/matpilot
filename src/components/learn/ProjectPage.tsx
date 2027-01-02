'use client';

import { PageLink as Link } from '@/components/PageLink';
import { useState } from 'react';
import { Icon } from '@/components/Icon';
import { LanguageMenu } from '@/components/LanguageMenu';
import { StudioBrand } from '@/components/StudioNav';
import { useLearnProgress } from '@/hooks/useLearn';
import { useLevelTexts, useProjectTexts } from '@/hooks/useLevelTexts';
import { useWords } from '@/hooks/useLocale';
import { hasProgram } from '@/lib/learn/level';
import {
  PROJECTS,
  ROBOT_LEVELS,
  projectById,
  projectNumber,
  type ProjectCard,
} from '@/lib/learn/cards';
import { certificateResult, projectNextToDo, unitResult } from '@/lib/learn/progress';
import { shownProject } from '@/lib/learn/texts';
import { AskAboutPlace } from './AskYourOwnAi';
import { Certificate } from './Certificate';
import { LevelBubble, UnitProgress } from './MapParts';
import { ProjectFrom, ProjectRow, projectCertificate } from './ProjectRow';
import { ProjectVideoLink } from './VideoLink';

/** The first level of unit 0, Build your robot: how to build the course's robot (D8). */
const BUILD_STEPS = '/learn/build-1';

/**
 * A project's page, /learn/projects/<id> (ADR 0033 D2, D8): what a video's description links to.
 * Four short parts, The real thing, What you will program, What you need and For parents and
 * teachers, then the levels with the project's own Start or Carry on and its certificate.
 */
export function ProjectPage({ id }: { id: string }) {
  const project = projectById(id)!;
  const { progress, loaded } = useLearnProgress();
  const words = useWords();
  const levelTexts = useLevelTexts();
  const projectTexts = useProjectTexts();
  const [certificate, setCertificate] = useState(false);
  const shown = shownProject(project, projectTexts);
  const ids = project.levels.map((level) => level.id);
  const result = unitResult(progress, ids);
  const { next, begun } = projectNextToDo(progress, ids, ROBOT_LEVELS);
  // Races have neither a robot nor blocks (ADR 0040).
  const robot = project.levels.some(hasProgram);
  return (
    <main className="learn-map learn-project-page" data-testid="learn-project-page">
      <header className="studio-bar">
        <StudioBrand current="learn" heading={false} />
        <div className="studio-actions">
          <Link href="/learn" className="button button-small" data-testid="learn-map-link">
            {words('level.allLevels')}
          </Link>
        </div>
        <LanguageMenu />
      </header>
      <div className="learn-map-body">
        <section className="learn-intro" aria-labelledby="project-title">
          <p className="learn-unit">
            <Link href="/learn/projects">{words('learn.projects.title')}</Link> ·{' '}
            {words('level.project', { n: project.number })}
          </p>
          <h1 id="project-title">
            <span className="learn-unit-number learn-project-number">{projectNumber(project)}</span>{' '}
            {shown.title}
          </h1>
          <ProjectFrom project={project} video={shown.video} />
          <p>{shown.about}</p>
          <p className="learn-project-progress">
            <UnitProgress done={result.passed} of={result.levels} />
            {certificateResult(progress, project.levels).done && (
              <button
                type="button"
                className="button button-small learn-certificate-open"
                onClick={() => setCertificate(true)}
                data-testid={`learn-certificate-${project.id}`}
              >
                <Icon name="medal" /> {words('learn.certificate')}
              </button>
            )}
          </p>
          {loaded && next && (
            <Link
              href={`/learn/${next}`}
              className="button button-primary"
              data-testid="learn-project-continue"
            >
              {begun ? words('learn.carryOn') : words('learn.start')}
            </Link>
          )}
        </section>
        <section className="learn-project-part" aria-labelledby="project-real-thing">
          <h2 id="project-real-thing">{words('project.realThing')}</h2>
          <p>{shown.realThing}</p>
          <AskAboutPlace place={{ kind: 'project', project }} />
        </section>
        <section className="learn-project-part" aria-labelledby="project-program">
          <h2 id="project-program">{words(robot ? 'project.program' : 'project.do')}</h2>
          <p>{shown.program}</p>
        </section>
        <section className="learn-project-part" aria-labelledby="project-need">
          <h2 id="project-need">{words('project.need')}</h2>
          <p>{shown.need}</p>
          {robot && (
            <p>
              <Link href={BUILD_STEPS} data-testid="learn-project-build">
                <Icon name="robot" /> {words('project.buildSteps')}
              </Link>
            </p>
          )}
        </section>
        <section
          className="learn-project-part learn-project-grown-ups"
          aria-labelledby="project-grown-ups"
          data-testid="learn-project-grown-ups"
        >
          <h2 id="project-grown-ups">{words('project.grownUps')}</h2>
          <p>{shown.grownUps}</p>
          {project.video && <ProjectVideoLink project={project} />}
        </section>
        <section className="learn-project-part" aria-labelledby="project-levels">
          <h2 id="project-levels">{words('project.levels')}</h2>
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
        </section>
        <p className="muted">{words('footer.trademarks')}</p>
      </div>
      {certificate && (
        <Certificate
          of={projectCertificate(project, projectTexts, words)}
          progress={progress}
          onClose={() => setCertificate(false)}
        />
      )}
    </main>
  );
}

/** /learn/projects: every project, as the map shows them, for the channel's own links (D2). */
export function ProjectsPage() {
  const { progress, loaded } = useLearnProgress();
  const words = useWords();
  const levelTexts = useLevelTexts();
  const projectTexts = useProjectTexts();
  const [certificate, setCertificate] = useState<ProjectCard | null>(null);
  return (
    <main className="learn-map" data-testid="learn-projects-page">
      <header className="studio-bar">
        <StudioBrand current="learn" heading={false} />
        <div className="studio-actions">
          <Link href="/learn" className="button button-small" data-testid="learn-map-link">
            {words('level.allLevels')}
          </Link>
        </div>
        <LanguageMenu />
      </header>
      <div className="learn-map-body">
        <section className="learn-intro" aria-labelledby="projects-title">
          <h1 id="projects-title">{words('learn.projects.title')}</h1>
          <p>{words('learn.projects.intro')}</p>
        </section>
        {PROJECTS.map((project) => (
          <ProjectRow
            key={project.id}
            project={project}
            progress={progress}
            loaded={loaded}
            levelTexts={levelTexts}
            projectTexts={projectTexts}
            onCertificate={() => setCertificate(project)}
            heading="h2"
          />
        ))}
        <p className="muted">{words('footer.trademarks')}</p>
      </div>
      {certificate && (
        <Certificate
          of={projectCertificate(certificate, projectTexts, words)}
          progress={progress}
          onClose={() => setCertificate(null)}
        />
      )}
    </main>
  );
}
