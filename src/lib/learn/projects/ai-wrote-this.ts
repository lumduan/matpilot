/**
 * "AI wrote this. Is it right?": a trial of a new kind of level (docs/adr/0033-projects-in-learn.md,
 * "A trial without a video"). Somebody asked an AI for a program; its answer is in the blocks. The
 * child reads it and says whether it is right before pressing Run (../ai-answer.ts), and mends it
 * if it is wrong. MatPilot wrote the answers: no AI is asked, and the page says so.
 *
 * It is no part of the video series: it has no video and no level with the real robot, which every
 * other project has (`Project.trial`).
 *
 * Every answer sounds equally sure, and three of the eight are right (2, 3 and 6), in no pattern:
 * - 1, wrong: it takes a place on the mat for a distance to drive, forgetting where the robot starts;
 * - 2, right, though it first drives away from the house: the robot can only push, so it must get
 *   behind the parcel.
 *
 * Levels 3 to 8 (2026-12-24) each have the idea of one episode of the videos' season 3, "Code you can
 * touch", in a small problem of their own:
 * - 3, right (steps played in order, as a music box's drum plays its pins again each time round):
 *   the pond has four sides and the program only two drives, "repeat 2 times" where unit 2's
 *   rounds repeat 4 times;
 * - 4, wrong (look again until it is true): it waits a fixed time for the red line, which is right on
 *   the first version of the mat only. It never looks;
 * - 5, wrong (first come, first served): it serves the three houses the other way round. Nothing
 *   breaks: the request did not say the rule;
 * - 6, right (one at a time, and give it back), though it does more than it was asked: robot A
 *   backs out of the crossing and says "free", as robot B waits for it;
 * - 7, wrong (states that are never both true, and the empty moment between them): it keeps the rule
 *   it was given, and the rule is not enough: the parcel still stands between the open fingers;
 * - 8, wrong (the part that gives way): it pushes harder, and the flower pot gives way. The better
 *   question is why the robot stops there.
 *
 * **Each `best` is the true fewest.** Drives (moves and turns) were searched with the robot's outline,
 * 184 x 126 mm, kept off what the level keeps it off (2026-12-24, steps of 20 mm and 3°); programs
 * with the claw, messages or the sensor were run in the simulation. None passes with fewer:
 * - 1 and 2, five: no drive of four blocks or fewer: the pond, and in 1 the flower bed above it, stop
 *   the straight ways;
 * - 3, five: no drive of four blocks or fewer, nor any with a repeat (2 to 12 times round one to
 *   three of them, with one before or after): the flags are too far apart for a round of equal sides;
 * - 4, five: the two versions' houses are 300 mm apart, so a program must look: "start moving",
 *   "wait until" and its question are three blocks, and the house is off the street, so a turn and a
 *   drive must follow. With one block before the three instead, a slant to the green itself, the pond
 *   is in the way;
 * - 5, six: no drive of four blocks or fewer, nor of five (in steps of 25 mm and 5°). Between the pond
 *   and each house there is no room for the robot, and the walls stop long slants off the mat;
 * - 6, five with robot B's two: robot B does not move without the message; sent before the push or
 *   from where the push ends, the robots touch;
 * - 7, six: the claw must close and open (two), and the garage is off the street (a drive, a turn, a
 *   drive), and with no drive back before the turn the parcel comes along;
 * - 8, four: no drive of three blocks or fewer, not even one that nudges the pot by the 15 mm a
 *   thing may move and still count as where it was. The walls stop a long run-up from off the mat.
 */
import {
  closeClaw,
  colourIs,
  move,
  offer,
  openClaw,
  repeat,
  sendMessage,
  setSpeed,
  startMoving,
  turn,
  wait,
  waitMessage,
  waitUntil,
} from '../blocks';
import type { Goal, Level } from '../level';
import type { Project } from '../projects';
import { depot, flag, town, zone } from '../units/town';

const PROJECT = 'ai-wrote-this';

const MOVE_TURN = [offer(move(100)), offer(turn(90))];
/** A little smaller than other levels' blocks: the whole program is in view when it is judged. */
const BLOCK_SCALE = 0.72;

/** The same on every judge level: which way it goes must come from reading the blocks. */
export const GOAL =
  'Say whether the AI’s program is right, then run it and see. If it is wrong, mend it.';
export const READING_HINT =
  'Be the robot: put a finger on the robot in the picture and move it block by block. The faint lines on the mat are 100 mm apart, and Measure tells any distance.';

/** The Red house's middle, from the mat's left edge: what the first answer takes for a distance. */
const HOUSE_X = 800;
const START_X = 300;

// --- 4 At the red line ------------------------------------------------------------------------

/** How long the AI waits, s: the robot is then on the near line, 365 mm along the street. */
const LINE_SECONDS = 2;

/** The street along the bottom, the red line across it at `x`, and the Green house up from there. */
const lineAt = (x: number) =>
  town([
    depot(200, 200),
    zone('line', 'red line', 'plain', 'red', x, 100, 40, 200),
    zone('pond', 'pond', 'keep-out', 'blue', 320, 330, 130, 400),
    zone('green', 'Green house', 'goal', 'green', x - 80, 500, 160, 200),
  ]);

const LINE_GOALS: readonly Goal[] = [
  { kind: 'robot-in', zone: 'green' },
  { kind: 'avoid', zone: 'pond' },
];

// --- 7 Then into the garage ---------------------------------------------------------------------

/** The parcel starts between the open fingers, clear of them: 86 mm ahead of the wheels. */
const PARCEL_AHEAD_MM = 86;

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
  {
    id: 'ai-answer-3',
    unit: PROJECT,
    title: 'Once round the pond',
    kind: 'judge',
    story:
      'The robot stands at the depot and looks towards flag 1. Three flags stand round a long pond.',
    goal: GOAL,
    scene: town([
      depot(200, 200),
      flag('flag-1', 'flag 1', 600, 200),
      flag('flag-2', 'flag 2', 1000, 450),
      flag('flag-3', 'flag 3', 600, 700),
      zone('pond', 'pond', 'keep-out', 'blue', 330, 330, 540, 240),
    ]),
    start: { xMm: 200, yMm: 200, headingDeg: 0 },
    aiAnswer: {
      request:
        'Drive the robot once round the pond, past all three flags, and back to the depot. Keep out of the pond.',
      answer: 'Two drives and two turns, done twice: that takes the robot round the pond and home.',
      right: true,
      why: 'The pond has four sides, but only two kinds of them: long and short. A long side, a corner, a short side and a corner are half the way round, and “repeat 2 times” plays the same steps, in the same order, once more. A short program can go a long way.',
    },
    blocks: [offer(repeat(2)), ...MOVE_TURN],
    // The loop's own bottom edge too.
    blockScale: 0.66,
    program: [repeat(2, [move(800), turn(-90), move(500), turn(-90)])],
    goals: [
      { kind: 'visit', zone: 'flag-1' },
      { kind: 'visit', zone: 'flag-2' },
      { kind: 'visit', zone: 'flag-3' },
      { kind: 'robot-in', zone: 'depot' },
      { kind: 'avoid', zone: 'pond' },
    ],
    best: 5,
    hints: [
      READING_HINT,
      'Do the four blocks inside “repeat 2 times” with your finger, one after another. Where is the robot then, and which way does it look?',
      'Now do the same four blocks once more, starting from there.',
    ],
    solution: [repeat(2, [move(800), turn(-90), move(500), turn(-90)])],
  },
  {
    id: 'ai-answer-4',
    unit: PROJECT,
    title: 'At the red line',
    kind: 'judge',
    story:
      'The robot stands at the depot and looks along the street. The Green house is up from the red line. The line and the house are not always in the same place: this mat has two versions.',
    goal: GOAL,
    label: 'Line near',
    scene: lineAt(580),
    trials: [{ label: 'Line further away', scene: lineAt(880), goals: LINE_GOALS }],
    start: { xMm: 200, yMm: 200, headingDeg: 0 },
    aiAnswer: {
      request:
        'Drive to the red line, turn left there and drive up into the Green house. Keep out of the pond.',
      answer:
        'After 2 seconds the robot is at the red line. Then it turns left and drives up into the house.',
      right: false,
      why: 'Two seconds is just right when the line is near. When the line is further away, the robot turns too early: the program waits, but it never looks. “wait until D sees red” looks again and again until it is true, wherever the line is. The request did not say that the line can move, so tell an AI that too.',
    },
    blocks: [
      offer(startMoving()),
      offer(wait(1)),
      offer(waitUntil()),
      offer(colourIs('RED')),
      ...MOVE_TURN,
    ],
    blockScale: BLOCK_SCALE,
    program: [startMoving(), wait(LINE_SECONDS), turn(-90), move(400)],
    goals: LINE_GOALS,
    best: 5,
    hints: [
      READING_HINT,
      'Look at both versions of the mat. Where is the robot after 2 seconds on each of them?',
      'Let the robot look for the line. Take “wait 2 seconds” out, and put “wait until” there with “D sees red” in it.',
    ],
    solution: [startMoving(), waitUntil(colourIs('RED')), turn(-90), move(400)],
    // The AI's own program: right on the first version only.
    blind: [startMoving(), wait(LINE_SECONDS), turn(-90), move(400)],
  },
  {
    id: 'ai-answer-5',
    unit: PROJECT,
    title: 'Soup for three houses',
    kind: 'judge',
    story:
      'The robot brings soup to three houses round a pond, and stays at the last one. The cook has one rule: whoever calls first gets soup first.',
    goal: GOAL,
    scene: town(
      [
        depot(200, 190),
        zone('pond', 'pond', 'keep-out', 'blue', 330, 320, 440, 240),
        zone('red', 'Red house', 'goal', 'red', 110, 600, 180, 200),
        zone('green', 'Green house', 'goal', 'green', 800, 610, 210, 160),
        zone('blue', 'Blue house', 'goal', 'blue', 800, 110, 210, 160),
      ],
      { walls: true },
    ),
    start: { xMm: 200, yMm: 190, headingDeg: 0 },
    aiAnswer: {
      request:
        'Red called first, then Green, then Blue. Bring soup to all three houses. Keep out of the pond.',
      answer:
        'One drive round the pond is enough for all three: first the house straight ahead, then the next two.',
      right: false,
      why: 'All three houses got their soup, and nothing went wrong on the way. But Red called first and got soup last. The cook’s rule was not in the request, and the AI did not ask about it. When you ask an AI, tell it the rule too, not only the job.',
    },
    blocks: MOVE_TURN,
    blockScale: BLOCK_SCALE,
    program: [move(700), turn(-90), move(500), turn(-90), move(700)],
    goals: [
      { kind: 'visit', zone: 'red' },
      { kind: 'visit', zone: 'green' },
      { kind: 'robot-in', zone: 'blue' },
      { kind: 'avoid', zone: 'pond' },
    ],
    best: 6,
    hints: [
      READING_HINT,
      'Go along with your finger and say each house as you pass it. Is that the order they called in?',
      'The robot has to go round the other way: turn left first and drive 500 mm up to the Red house. Then right, 700 mm along to Green, and right again, 500 mm down to Blue.',
    ],
    solution: [turn(-90), move(500), turn(90), move(700), turn(90), move(500)],
  },
  {
    id: 'ai-answer-6',
    unit: PROJECT,
    title: 'One crossing, two robots',
    kind: 'judge',
    story:
      'Two robots share a crossing, and only one of them fits in it. Robot A has the green parcel in front of it. Robot B’s program is done: press Robot B above the blocks and read that one too.',
    goal: GOAL,
    scene: town(
      [
        zone('start-a', 'Robot A', 'start', 'grey', 80, 370, 240, 160),
        zone('start-b', 'Robot B', 'start', 'grey', 520, 40, 160, 240),
        zone('crossing', 'crossing', 'plain', 'grey', 500, 350, 200, 200),
        zone('green', 'Green house', 'goal', 'green', 720, 370, 130, 160),
        zone('blue', 'Blue house', 'goal', 'blue', 520, 680, 160, 160),
      ],
      {
        parcels: [
          {
            id: 'parcel-green',
            label: 'green parcel',
            colour: 'green',
            xMm: 400,
            yMm: 450,
            sizeMm: 60,
            heightMm: 60,
            massG: 50,
          },
        ],
      },
    ),
    start: { xMm: 200, yMm: 450, headingDeg: 0 },
    aiAnswer: {
      request:
        'Robot A: push the green parcel into the Green house. The two robots must never touch.',
      answer:
        'Robot A pushes the parcel into the house. Then it drives 300 mm back and sends the message “free”.',
      right: true,
      why: 'After the first block the parcel is in the house, but robot A stands in the middle of the crossing. Robot B needs the crossing too, and it waits for the word “free”. So robot A drives out again and says so. When something is for everybody, one uses it at a time, and then gives it back.',
    },
    blocks: [offer(move(100)), offer(sendMessage('free')), offer(waitMessage('free'))],
    blockScale: BLOCK_SCALE,
    program: [move(480), move(300, 'BACKWARD'), sendMessage('free')],
    goals: [
      { kind: 'parcel-in', parcel: 'parcel-green', zone: 'green' },
      { kind: 'robot-in', zone: 'blue', robot: 'B' },
      { kind: 'never-touch' },
    ],
    best: 5,
    hints: [
      READING_HINT,
      'Where does robot A stand after its first block? And what is robot B waiting for?',
      'Robot B drives only when it hears “free”. Could it get through if robot A stayed where it was?',
    ],
    solution: [move(480), move(300, 'BACKWARD'), sendMessage('free')],
    partner: {
      start: { xMm: 600, yMm: 160, headingDeg: 90 },
      program: [waitMessage('free'), move(600)],
      solution: [waitMessage('free'), move(600)],
    },
  },
  {
    id: 'ai-answer-7',
    unit: PROJECT,
    title: 'Then into the garage',
    kind: 'judge',
    story:
      'The blue parcel stands between the robot’s open fingers. The Blue house is at the end of the street, and the garage is down from there. Motor E moves the claw: ↺ closes it, ↻ opens it.',
    goal: GOAL,
    scene: town(
      [
        zone('blue', 'Blue house', 'goal', 'blue', 732, 400, 110, 100),
        zone('garage', 'garage', 'goal', 'grey', 500, 40, 260, 160),
      ],
      {
        parcels: [
          {
            id: 'parcel-blue',
            label: 'blue parcel',
            colour: 'blue',
            xMm: 200 + PARCEL_AHEAD_MM,
            yMm: 450,
            sizeMm: 32,
            heightMm: 40,
            massG: 40,
          },
        ],
      },
    ),
    start: { xMm: 200, yMm: 450, headingDeg: 0 },
    aiAnswer: {
      request:
        'Carry the blue parcel into the Blue house, then drive into the garage. One rule: the robot never leaves the house with its claw closed.',
      answer:
        'First the claw opens, and only then the robot turns. So the parcel stays in the house, and the robot drives into the garage.',
      right: false,
      why: 'The AI kept the rule: the claw was open. But the parcel still stood between the open fingers, and they took it along. Between letting go and turning there has to be a moment when the robot only drives back, until nothing is between its fingers. A rule can be kept and still not be enough: then people think again, and make a better one.',
    },
    blocks: [offer(closeClaw()), offer(openClaw()), ...MOVE_TURN],
    blockScale: BLOCK_SCALE,
    program: [closeClaw(), move(500), openClaw(), turn(90), move(320)],
    goals: [
      { kind: 'parcel-in', parcel: 'parcel-blue', zone: 'blue' },
      { kind: 'carried', parcel: 'parcel-blue' },
      { kind: 'robot-in', zone: 'garage' },
    ],
    best: 6,
    hints: [
      READING_HINT,
      'Stop your finger just after the claw opens. Where is the parcel? What is on its left and on its right?',
      'Under the block that opens the claw, put “move backward 100 mm”. Then nothing is between its fingers when it turns.',
    ],
    solution: [closeClaw(), move(500), openClaw(), move(100, 'BACKWARD'), turn(90), move(320)],
  },
  {
    id: 'ai-answer-8',
    unit: PROJECT,
    title: 'The flower pot',
    kind: 'judge',
    story:
      'The robot stands at the depot and looks towards the garage. A big flower pot stands on the way, and that is its place: it stays there.',
    goal: GOAL,
    scene: town([depot(200, 400), zone('garage', 'garage', 'goal', 'grey', 850, 350, 200, 270)], {
      walls: true,
      parcels: [
        {
          id: 'pot',
          label: 'flower pot',
          colour: 'orange',
          xMm: 480,
          yMm: 410,
          sizeMm: 100,
          heightMm: 90,
          massG: 300,
        },
      ],
    }),
    start: { xMm: 200, yMm: 400, headingDeg: 0 },
    aiAnswer: {
      request: 'The robot always stops at the flower pot. Make it get to the garage.',
      answer: 'It needs more power. Now it drives at full speed, all the way into the garage.',
      right: false,
      why: 'The robot got to the garage, just as the request said. But the flower pot had to give way. “How does the robot get through?” was the question. A better one is “Why does it stop there?”: something stands in its way. Then it is the robot that gives way, and drives round.',
    },
    blocks: [offer(setSpeed(50)), ...MOVE_TURN],
    blockScale: BLOCK_SCALE,
    program: [setSpeed(100), move(750)],
    goals: [
      { kind: 'robot-in', zone: 'garage' },
      { kind: 'parcel-still', parcel: 'pot' },
    ],
    best: 4,
    hints: [
      READING_HINT,
      'Go along the long drive with your finger. What does the robot meet on the way?',
      'Let the robot drive round the pot. It does not need full speed for that: turn left 90°, move 200 mm, turn right 90°, move 750 mm.',
    ],
    solution: [turn(-90), move(200), turn(90), move(750)],
  },
];

export const AI_WROTE_THIS: Project = {
  id: PROJECT,
  number: 8,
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
    'The project practises one habit: to check what an AI gives you before you use it. The child judges first, and finding out that the AI was wrong counts as a success. The eight levels take about 40 minutes. Unit 1 (First moves) is enough for the first two. The others also use loops, the colour sensor, the claw and messages between two robots, so units 2, 3, 7, 12 and 15 help. A question to ask afterwards: how did you find out?',
  levels,
};
