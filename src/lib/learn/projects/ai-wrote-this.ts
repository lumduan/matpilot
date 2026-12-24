/**
 * "AI wrote this. Is it right?": a trial of a new kind of level (docs/adr/0033-projects-in-learn.md,
 * "A trial without a video"). Somebody asked an AI for a program; its answer is in the blocks. The
 * child reads it and says whether it is right before pressing Run (../ai-answer.ts), and mends it
 * if it is wrong. MatPilot wrote the answers: no AI is asked, and the page says so.
 *
 * It is no part of the video series: it has no video and no level with the real robot, which every
 * other project has (`Project.trial`).
 *
 * The two answers sound equally sure. One is wrong as people and AIs often are: it takes a place
 * on the mat for a distance to drive, forgetting where the robot starts. The other is right though
 * it first drives away from the house: the robot can only push, so it must get behind the parcel.
 *
 * Both take five blocks at the fewest. A search over drives of four blocks or fewer (moves and
 * turns, in steps of 20 mm and 3°, 2026-12-24) found none that passes: the pond, and in the first
 * level the flower bed above it, stop the straight ways.
 */
import { move, offer, turn } from '../blocks';
import type { Level } from '../level';
import type { Project } from '../projects';
import { depot, town, zone } from '../units/town';

const PROJECT = 'ai-wrote-this';

const MOVE_TURN = [offer(move(100)), offer(turn(90))];
/** A little smaller than other levels' blocks: the whole program is in view when it is judged. */
const BLOCK_SCALE = 0.72;

/** The same on every level: which way it goes must come from reading the blocks. */
const GOAL = 'Say whether the AI’s program is right, then run it and see. If it is wrong, mend it.';
const READING_HINT =
  'Be the robot: put a finger on the robot in the picture and move it block by block. The faint lines on the mat are 100 mm apart, and Measure tells any distance.';

/** The Red house's middle, from the mat's left edge: what the first answer takes for a distance. */
const HOUSE_X = 800;
const START_X = 300;

const levels: readonly Level[] = [
  {
    id: 'ai-answer-1',
    unit: PROJECT,
    title: 'To the Red house',
    kind: 'judge',
    story:
      'The robot stands at the depot and looks towards the top edge of the mat. The Red house is on the other side of the pond.',
    goal: GOAL,
    scene: town([
      depot(START_X, 200),
      zone('pond', 'pond', 'keep-out', 'blue', 450, 60, 220, 340),
      zone('flowers', 'flower bed', 'keep-out', 'yellow', 430, 700, 770, 200),
      zone('red', 'Red house', 'goal', 'red', HOUSE_X - 100, 100, 200, 200),
    ]),
    start: { xMm: START_X, yMm: 200, headingDeg: 90 },
    aiAnswer: {
      request: 'Drive the robot into the Red house. Keep out of the pond and off the flower bed.',
      answer:
        'The Red house is at 800 mm, so the robot drives up past the pond, then 800 mm to the right, then down into the house.',
      right: false,
      why: 'The middle of the Red house is 800 mm from the mat’s left edge. But the robot does not start at the edge: it starts 300 mm along, so only 500 mm are left to drive. A distance to drive starts where the robot is.',
    },
    blocks: MOVE_TURN,
    blockScale: BLOCK_SCALE,
    program: [move(350), turn(90), move(HOUSE_X), turn(90), move(350)],
    goals: [
      { kind: 'robot-in', zone: 'red' },
      { kind: 'avoid', zone: 'pond' },
      { kind: 'avoid', zone: 'flowers' },
    ],
    best: 5,
    hints: [
      READING_HINT,
      'The long move is the one to mend. Measure from the robot to the middle of the Red house: how far along is it?',
      'The house is 800 mm from the left edge, and the robot starts 300 mm from it: 800 − 300 = 500.',
    ],
    solution: [move(350), turn(90), move(HOUSE_X - START_X), turn(90), move(350)],
  },
  {
    id: 'ai-answer-2',
    unit: PROJECT,
    title: 'The green parcel',
    kind: 'judge',
    story:
      'The robot stands at the depot and looks towards the right edge of the mat. The green parcel lies on the other side of the pond.',
    goal: GOAL,
    scene: town(
      [
        depot(250, 200),
        zone('pond', 'pond', 'keep-out', 'blue', 400, 290, 450, 170),
        zone('green', 'Green house', 'goal', 'green', 150, 500, 200, 200),
      ],
      {
        parcels: [
          {
            id: 'parcel-green',
            label: 'green parcel',
            colour: 'green',
            xMm: 600,
            yMm: 600,
            sizeMm: 60,
            heightMm: 60,
            massG: 50,
          },
        ],
      },
    ),
    start: { xMm: 250, yMm: 200, headingDeg: 0 },
    aiAnswer: {
      request: 'Push the green parcel into the Green house. Keep out of the pond.',
      answer:
        'The robot drives 700 mm away from the house, then up, then 580 mm back towards the house.',
      right: true,
      why: 'The robot pushes what is in front of it. To push the parcel to the left it must stand on the parcel’s right, and the pond is in between. So the long way round is the right way.',
    },
    blocks: MOVE_TURN,
    blockScale: BLOCK_SCALE,
    program: [move(700), turn(-90), move(400), turn(-90), move(580)],
    goals: [
      { kind: 'parcel-in', parcel: 'parcel-green', zone: 'green' },
      { kind: 'avoid', zone: 'pond' },
    ],
    best: 5,
    hints: [
      READING_HINT,
      'The robot can only push what is in front of it. Where must it stand to push the parcel towards the Green house?',
      'It must stand on the right of the parcel, and the pond is in the way. Which way round can it go?',
    ],
    solution: [move(700), turn(-90), move(400), turn(-90), move(580)],
  },
];

export const AI_WROTE_THIS: Project = {
  id: PROJECT,
  number: 6,
  title: 'AI wrote this. Is it right?',
  about:
    'Somebody asked an AI for a program. Read its answer in the blocks and say whether it is right, before the robot tries it.',
  trial: true,
  realThing:
    'An AI that writes has learned from a huge amount of text, and it puts together an answer that sounds right. Often it is right. Sometimes it is not, and a wrong answer can sound just as sure as a right one. So people who work with an AI read what it wrote and try it out before they use it.',
  program:
    'Each level has a request, an AI’s answer, and the answer’s program in the blocks. You read the blocks and say Yes or No, and then the robot shows who was right. If the program is wrong, you mend it.',
  need: 'No robot: every level runs in 3D on the screen. No AI either: MatPilot wrote the answers beforehand, to practise on, and nothing is sent anywhere.',
  grownUps:
    'The project practises one habit: to check what an AI gives you before you use it. The child judges first, and finding out that the AI was wrong counts as a success. The two levels take about ten minutes. Unit 1 (First moves) is best done first. A question to ask afterwards: how did you find out?',
  levels,
};
