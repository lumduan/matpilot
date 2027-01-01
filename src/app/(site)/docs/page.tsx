import type { Metadata } from 'next';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { languagePair } from '@/app/share';
import { DocsNext } from '@/components/docs/DocsNav';
import { DOC_PAGES, type DocHref } from '@/components/docs/pages';
import { Shot } from '@/components/docs/Shot';
import {
  BlocksIcon,
  BookIcon,
  GrownUpIcon,
  HeartIcon,
  HubIcon,
  LineUpIcon,
  ListIcon,
  LockIcon,
  MatIcon,
  PeopleIcon,
  PlayIcon,
  RobotIcon,
} from '@/components/docs/icons';
import { PROJECT_NAME } from '@/lib/project';

export const metadata: Metadata = {
  ...languagePair('/docs'),
  title: `Docs – ${PROJECT_NAME}`,
  description: 'How to use MatPilot, with pictures: blocks, robots, mats, and setting up a hub.',
};

/** Each page's picture on the cards, by its address. */
const ICONS: Readonly<Record<DocHref, ReactNode>> = {
  '/docs': null, // This page itself: no card.
  '/docs/get-started': <HubIcon />,
  '/docs/learn': <PlayIcon />,
  '/docs/blocks': <BlocksIcon />,
  '/docs/every-block': <ListIcon />,
  '/docs/robots': <RobotIcon />,
  '/docs/mats': <MatIcon />,
  '/docs/lines-and-walls': <LineUpIcon />,
  '/docs/teaching': <BookIcon />,
  '/docs/teaching/units': <PeopleIcon />,
  '/docs/grown-ups': <GrownUpIcon />,
  '/docs/privacy': <LockIcon />,
  '/docs/credits': <HeartIcon />,
};

export default function DocsHome() {
  return (
    <>
      <h1>MatPilot Docs</h1>
      <p className="home-lead">
        How to use every page, with pictures. A hub that is new to MatPilot? Start with{' '}
        <Link href="/docs/get-started">Get started</Link>.
      </p>
      <ul className="home-cards home-cards-links">
        {DOC_PAGES.slice(1).map((page) => (
          <li key={page.href}>
            {ICONS[page.href]}
            <h2>
              <Link href={page.href}>{page.title}</Link>
            </h2>
            <p>{page.about}</p>
          </li>
        ))}
      </ul>
      <Shot
        name="blocks-page"
        alt="The Blocks page: the block categories on the left, the blocks in the middle, the Python on the right."
        caption="The Blocks page, where you build programs."
      />
      <p>
        MatPilot speaks English, Spanish and Thai: the language button at the right end of the top
        bar changes it, and this browser keeps your choice. In a browser set to Spanish it starts in
        Spanish by itself, and on a computer set to Thailand&apos;s time in Thai. The whole site is
        in Thai; in Spanish, only this guide and the videos are in English still. The blocks start
        in English, as they always were: <strong>Translate into Thai</strong>, or{' '}
        <strong lang="es">Traducir al español</strong>, beside the blocks, shows their words in that
        language too. A program is the same program in every language.
      </p>
      <p>
        The round button beside the loudspeaker in the top bar makes MatPilot light or dark. Auto,
        the first choice, follows the light or dark setting of your computer, tablet or phone; this
        browser keeps the choice you make. <strong>Colours’ names</strong>, in the same menu, writes
        the colours’ names on the levels’ mats and on the blocks, for anybody who mixes up some
        colours.
      </p>
      <DocsNext from="/docs" />
    </>
  );
}
