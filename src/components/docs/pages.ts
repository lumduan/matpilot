import { withoutLocale } from '@/lib/i18n/addresses';

/**
 * The Docs pages, in reading order: the side menu and the "Next" links follow this list. `key`
 * names the page's words in the word tables (`docs.page.<key>.title` and `.about`, ADR 0029); the
 * English there is this list's, which ./twins.test.ts checks.
 */
export const DOC_PAGES = [
  {
    href: '/docs',
    key: 'start',
    title: 'Start here',
    about: 'What MatPilot is, and where to go next.',
  },
  {
    href: '/docs/get-started',
    key: 'getStarted',
    title: 'Get started',
    about: 'What you need, Pybricks on the hub, your first program, and an EV3.',
  },
  {
    href: '/docs/learn',
    key: 'learn',
    title: 'Learn',
    about: 'A course of short levels for a robot, from first moves to a WRO-style mission.',
  },
  {
    href: '/docs/blocks',
    key: 'blocks',
    title: 'Blocks',
    about: 'The Blocks page: blocks, pictures, if and switch, Python, tabs.',
  },
  {
    href: '/docs/every-block',
    key: 'everyBlock',
    title: 'Every block',
    about: 'What each block does, when to use it, the Python it makes, and which ones look alike.',
  },
  {
    href: '/docs/robots',
    key: 'robots',
    title: 'Robots',
    about: 'Your robot’s size, wheels, motors and sensors, from a ruler or a LEGO® model.',
  },
  {
    href: '/docs/mats',
    key: 'mats',
    title: 'Mats',
    about: 'A competition mat on the screen, and a try-out run.',
  },
  {
    href: '/docs/lines-and-walls',
    key: 'linesAndWalls',
    title: 'Lines and walls',
    about: 'Find the robot’s place again on the mat: a line, two sensors, the wall, how sure.',
  },
  {
    href: '/docs/teaching',
    key: 'teaching',
    title: 'Teaching',
    about:
      'For a class, a club or a family: a meeting in four steps, the course as a plan, and what to do when somebody is stuck.',
  },
  {
    href: '/docs/teaching/units',
    key: 'units',
    title: 'Unit by unit',
    about:
      'A sheet for each unit, to print: two minutes without a computer, what to ask, and what is easy to get wrong.',
  },
  {
    href: '/docs/grown-ups',
    key: 'grownUps',
    title: 'For grown-ups',
    about:
      'Saving on GitHub, the AI helper, using it without the internet, and checking a computer.',
  },
  {
    href: '/docs/privacy',
    key: 'privacy',
    title: 'Privacy',
    about: 'What stays in this browser, what leaves the device and when, and how to delete it.',
  },
  {
    href: '/docs/credits',
    key: 'credits',
    title: 'Credits',
    about: 'Pybricks, LDraw, BrickLink Studio and the other work MatPilot is built on.',
  },
] as const;

export type DocPage = (typeof DOC_PAGES)[number];
export type DocHref = DocPage['href'];

/** A page's title and what it is about, in the language shown (ADR 0029). */
export const pageTitleKey = (page: DocPage) => `docs.page.${page.key}.title` as const;
export const pageAboutKey = (page: DocPage) => `docs.page.${page.key}.about` as const;

/** This address's page, without a trailing slash or a language (`/th/docs`, ADR 0048). */
export const docsPath = (pathname: string | null) =>
  withoutLocale(pathname ?? '/docs').replace(/\/$/, '') || '/docs';
