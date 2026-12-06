/** The Docs pages, in reading order: the side menu and the "Next" links follow this list. */
export const DOC_PAGES = [
  { href: '/docs', title: 'Start here', about: 'What MatPilot is, and where to go next.' },
  {
    href: '/docs/get-started',
    title: 'Get started',
    about: 'What you need, Pybricks on the hub, your first program, and an EV3.',
  },
  {
    href: '/docs/learn',
    title: 'Learn',
    about: 'A course of short levels for a robot, from first moves to a WRO-style mission.',
  },
  {
    href: '/docs/blocks',
    title: 'Blocks',
    about: 'The Blocks page: blocks, pictures, if and switch, Python, tabs.',
  },
  {
    href: '/docs/every-block',
    title: 'Every block',
    about: 'What each block does, when to use it, the Python it makes, and which ones look alike.',
  },
  {
    href: '/docs/robots',
    title: 'Robots',
    about: 'Your robot’s size, wheels, motors and sensors, from a ruler or a LEGO® model.',
  },
  {
    href: '/docs/mats',
    title: 'Mats',
    about: 'A competition mat on the screen, and a try-out run.',
  },
  {
    href: '/docs/lines-and-walls',
    title: 'Lines and walls',
    about: 'Find the robot’s place again on the mat: a line, two sensors, the wall, how sure.',
  },
  {
    href: '/docs/grown-ups',
    title: 'For grown-ups',
    about:
      'Saving on GitHub, the AI helper, using it without the internet, and checking a computer.',
  },
  {
    href: '/docs/credits',
    title: 'Credits',
    about: 'Pybricks, LDraw, BrickLink Studio and the other work MatPilot is built on.',
  },
] as const;

export type DocHref = (typeof DOC_PAGES)[number]['href'];
