'use client';

import { useCallback } from 'react';
import { DOC_PAGES } from '@/components/docs/pages';
import type { WordKey } from '@/lib/i18n/words';
import { findCard, projectById } from '@/lib/learn/cards';
import { shownTitle, shownProject } from '@/lib/learn/texts';
import { videoAt } from '@/lib/videos';
import { useLevelTexts, useProjectTexts } from './useLevelTexts';
import { useWords } from './useLocale';

const PAGE_WORDS: Readonly<Record<string, WordKey>> = {
  '/blocks': 'nav.blocks',
  '/robot': 'nav.robots',
  '/mats': 'nav.mats',
  '/learn': 'nav.learn',
  '/learn/projects': 'learn.projects.all',
};

/**
 * What a guide's link to one of MatPilot's own pages is called, in the language shown (its English
 * name is `GUIDE_PAGES`', src/lib/learn/own-guide.ts): the pages, the Docs, the projects, the levels
 * and the videos. Any other link, as a building guide's file or a course level's number, keeps its label.
 */
export function useGuidePageWords(): (link: {
  readonly href: string;
  readonly label: string;
}) => string {
  const words = useWords();
  const levelTexts = useLevelTexts();
  const projectTexts = useProjectTexts();
  return useCallback(
    ({ href, label }) => {
      const level = href.startsWith('/learn/') ? findCard(href.slice('/learn/'.length)) : null;
      const number = /^Level (\S+) /.exec(label)?.[1];
      if (level && number) {
        return words('make.pageLevel', { n: number, title: shownTitle(level, levelTexts) });
      }
      const project = href.startsWith('/learn/projects/')
        ? projectById(href.slice('/learn/projects/'.length))
        : null;
      if (project) {
        const title = shownProject(project, projectTexts).title;
        return `${words('level.project', { n: project.number })} ${title}`;
      }
      // One of MatPilot's own videos (ADR 0034 D5).
      const video = videoAt(href);
      if (video) return words('video.guidePage', { title: words(video.title) });
      // A Docs page: "Docs: Blocks" in a made guide's list, its own name alone in a course level.
      const docs = DOC_PAGES.find((page) => page.href === href);
      if (docs) {
        const title = words(`docs.page.${docs.key}.title`);
        return label.startsWith('Docs: ') ? `${words('nav.docs')}: ${title}` : title;
      }
      return PAGE_WORDS[href] ? words(PAGE_WORDS[href]) : label;
    },
    [words, levelTexts, projectTexts],
  );
}
