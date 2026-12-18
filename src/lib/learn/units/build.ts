/**
 * Unit 0, Build your robot (ADR 0022): the course robot is MatPilot's example claw robot
 * (../../ldraw/fixtures/claw-bot.ldr, served at COURSE_ROBOT_URL). These levels are guides: steps
 * to do with the real set, ticked off one by one, beside the robot in 3D. They have no blocks.
 */
import { COURSE_GUIDE_URL, COURSE_PORTS, COURSE_ROBOT_URL } from '../course-robot';
import type { Level, Unit } from '../level';
import { depot, town } from './town';

const shown = town([depot(300, 200)], { widthMm: 600, heightMm: 400, grid: false });

const guide = (
  id: string,
  title: string,
  story: string,
  goal: string,
  steps: Level['steps'],
): Level => ({
  id,
  unit: 'build',
  title,
  kind: 'guide',
  story,
  goal,
  scene: shown,
  start: { xMm: 300, yMm: 200, headingDeg: 90 },
  blocks: [],
  program: [],
  goals: [],
  best: 0,
  hints: [
    'Tick each step when you have done it.',
    'Ask a grown-up for help with the computer steps.',
  ],
  solution: [],
  steps,
});

const levels: Level[] = [
  guide(
    'build-1',
    'Meet the claw robot',
    'This is the robot of every level: drag the picture to turn it round. It drives on two wheels with a ball behind, sees the mat with two colour sensors, and grabs with a claw.',
    'Find its parts: nearly all are in your SPIKE Prime set.',
    [
      { text: 'The hub: the yellow and white brick with the buttons and the light grid.' },
      {
        text: 'Two large motors, one for each wheel, and two 56 mm wheels. The set has one large motor: the second comes from the SPIKE Prime Expansion Set (45681).',
      },
      { text: 'One medium motor, for the claw.' },
      {
        text: 'Two colour sensors, which look down at the mat. The second is in the Expansion Set too.',
      },
      {
        text: 'Two 16-tooth gears, which turn the claw’s fingers together: the one part that is not in the SPIKE Prime set. Any LEGO Technic 16-tooth gear does.',
      },
      { text: 'The ball caster (the white ball in its holder), and the frame.' },
    ],
  ),
  guide(
    'build-2',
    'Build it',
    'The robot has a building guide, like a LEGO book: print it and build it step by step. Its LEGO model opens in BrickLink Studio, LEGO’s free building program, to see it in 3D.',
    'Build the claw robot from its steps.',
    [
      {
        text: 'Download the building guide, and print it or open it on a tablet.',
        link: { href: COURSE_GUIDE_URL, label: 'claw-bot-build-guide.pdf' },
      },
      {
        text: 'Build it step by step. Every part is pinned, so it holds together. The robot’s model shows the same parts in 3D in BrickLink Studio.',
        link: { href: COURSE_ROBOT_URL, label: 'claw-bot.ldr' },
      },
      {
        text: 'Put it on the floor: it stands on its wheels and the ball, and the colour sensors do not touch the floor.',
      },
      { text: 'Turn the claw motor by hand: both fingers close together.' },
    ],
  ),
  guide(
    'build-3',
    'Plug it in',
    'The levels’ blocks name the ports. Plug each cable into its port, so the same program works on the real robot.',
    'Plug every motor and sensor into its port, and get the hub ready.',
    [
      {
        text: `Left wheel’s motor into port ${COURSE_PORTS.left}, right wheel’s motor into port ${COURSE_PORTS.right}.`,
      },
      { text: `The claw’s motor into port ${COURSE_PORTS.claw}.` },
      {
        text: `The left colour sensor into port ${COURSE_PORTS.leftColour}, the right one into port ${COURSE_PORTS.rightColour}.`,
      },
      {
        text: 'Put Pybricks on the hub, with a grown-up.',
        link: { href: '/docs/get-started', label: 'Get started' },
      },
      {
        text: 'On the Blocks page, connect the hub and run a level’s program: the real robot does what the one on the screen did.',
        link: { href: '/blocks', label: 'Blocks' },
      },
    ],
  ),
];

export const BUILD: Unit = {
  id: 'build',
  number: 0,
  title: 'Build your robot',
  about: 'Build the claw robot from its steps, and plug in its motors and sensors.',
  levels,
  // Only for a child with the real robot: Start begins at level 1-1 (ADR 0031, D1).
  optional: true,
};
