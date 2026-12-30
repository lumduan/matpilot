'use client';

import { useState, type CSSProperties } from 'react';
import { Dialog } from '@/components/Dialog';
import { Icon } from '@/components/Icon';
import { useWords } from '@/hooks/useLocale';
import { useSectionNow } from '@/hooks/useSectionNow';
import type { WordKey } from '@/lib/i18n/words';
import { PROJECTS, UNITS, projectNumber } from '@/lib/learn/cards';
import { unitResult, type Progress } from '@/lib/learn/progress';
import { shownProject, type ProjectTexts } from '@/lib/learn/texts';
import { UnitPicture } from './UnitPicture';

interface Place {
  readonly id: string;
  /** Its heading on the map (LearnMap, ProjectRow), which its link goes to. */
  readonly at: string;
  readonly number: string;
  readonly title: string;
  readonly levels: readonly { readonly id: string }[];
}

const HEADINGS = [
  ...UNITS.map((unit) => `unit-${unit.id}`),
  ...PROJECTS.map((project) => `project-${project.id}`),
];

/**
 * A quick way to any unit of the map (proposed 2026-12-30): the map is some fifteen windows long, and a
 * child sent to "unit 9" by a video had only the wheel. Beside the map where the window has room for
 * it, a column of the units' little pictures; at its end, and on a smaller screen instead of it, a
 * button that shows the same pictures, bigger, with their names, and the projects'. A ring round each says how much of it is passed, and the
 * one in the window is marked. Plain links to the headings: Back comes back, and nothing is locked.
 */
export function UnitFinder({
  progress,
  projectTexts,
}: {
  readonly progress: Progress;
  readonly projectTexts: ProjectTexts | null;
}) {
  const words = useWords();
  const units: readonly Place[] = UNITS.map((unit) => ({
    id: unit.id,
    at: `unit-${unit.id}`,
    number: String(unit.number),
    title: words(`unit.${unit.id}.title` as WordKey),
    levels: unit.levels,
  }));
  const projects: readonly Place[] = PROJECTS.map((project) => ({
    id: project.id,
    at: `project-${project.id}`,
    number: projectNumber(project),
    title: shownProject(project, projectTexts).title,
    levels: project.levels,
  }));
  const now = useSectionNow(HEADINGS);
  const [open, setOpen] = useState(false);
  const passed = (place: Place) =>
    unitResult(
      progress,
      place.levels.map((level) => level.id),
    ).passed;
  const link = (place: Place, big: boolean) => {
    const done = passed(place);
    const count = words('learn.unitProgressLabel', { done, of: place.levels.length });
    return (
      <li key={place.id}>
        <a
          href={`#${place.at}`}
          className="unit-find"
          aria-current={place.at === now ? 'location' : undefined}
          title={big ? undefined : `${place.number} · ${place.title} (${count})`}
          onClick={() => setOpen(false)}
          data-testid={`${big ? 'find' : 'rail'}-${place.id}`}
        >
          <span
            className="unit-find-ring"
            data-passed={done === place.levels.length ? 'all' : done > 0 ? 'some' : 'none'}
            style={{ '--share': `${(100 * done) / place.levels.length}%` } as CSSProperties}
          >
            <UnitPicture of={place.id} />
          </span>
          <span className="unit-find-number">{place.number}</span>
          {big ? (
            <span className="unit-find-title">{place.title}</span>
          ) : (
            <span className="visually-hidden">{place.title}</span>
          )}
          <span className="visually-hidden">{count}</span>
        </a>
      </li>
    );
  };
  const here = [...units, ...projects].find((place) => place.at === now);
  return (
    <>
      <nav className="unit-rail" aria-label={words('learn.find')} data-testid="unit-rail">
        <ol>{units.map((place) => link(place, false))}</ol>
        <button
          type="button"
          className="unit-rail-all"
          onClick={() => setOpen(true)}
          title={words('learn.findAll')}
          aria-label={words('learn.findAll')}
          data-testid="unit-rail-all"
        >
          <Icon name="grid" />
        </button>
      </nav>
      <button
        type="button"
        className="unit-finder"
        onClick={() => setOpen(true)}
        title={words('learn.find')}
        data-testid="unit-finder"
      >
        {here ? <UnitPicture of={here.id} /> : <Icon name="grid" />}
        <span className="visually-hidden">{words('learn.find')}</span>
        {here && (
          <span className="unit-find-number" aria-hidden="true">
            {here.number}
          </span>
        )}
      </button>
      {open && (
        <Dialog title={words('learn.find')} onClose={() => setOpen(false)} testId="unit-finder-all">
          <ol className="unit-finder-grid">{units.map((place) => link(place, true))}</ol>
          <h3 className="unit-finder-projects">{words('learn.projects.title')}</h3>
          <ol className="unit-finder-grid">{projects.map((place) => link(place, true))}</ol>
        </Dialog>
      )}
    </>
  );
}
