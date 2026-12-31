/**
 * Unit 15, Two robots, one team (ADR 0026, step 16e): two robots on one mat, each with its own
 * program on its own hub, on one clock. They agree only by messages: robot A sends on its channel
 * and hears robot B's, and B the other way round (../team.ts). Each level is one idea of parallel
 * programming with an everyday example: two programs at once, passing a message, a deadlock, taking
 * turns for something shared, timing in parallel, dividing the work, and sending data. In levels 6
 * and 7 the robots carry parcels with their claws, in one physics world (step 16b). The bonus
 * levels 8 and 9 (2026-12-12): a message is sent until the next one, so a second signal needs a
 * word of its own (turns taken twice); and one robot hands a parcel on to the other.
 *
 * The page shows "Robot A | Robot B" above the blocks (D2); robot A has the blue ring on the mat,
 * robot B the orange.
 */
import {
  closeClaw,
  colourIs,
  compare,
  ifElse,
  lastMessage,
  move,
  moveFor,
  offer,
  openClaw,
  sendMessage,
  turn,
  wait,
  waitMessage,
  word,
} from '../blocks';
import type { Goal, Level, Unit } from '../level';
import type { Obstacle, Parcel, Scene } from '../scene';
import { town as scene, zone } from './town';

const NEVER_TOUCH: Goal = { kind: 'never-touch' };

/** A start box under robot A or B: 240 × 160 mm around (x, y). */
const startBox = (who: 'A' | 'B', x: number, y: number) =>
  zone(`start-${who.toLowerCase()}`, `Robot ${who}`, 'start', 'grey', x - 120, y - 80, 240, 160);

const SEND = { kind: 'uses', block: 'mp_message_send', name: 'send message' } as const;
const WAIT = { kind: 'uses', block: 'mp_message_wait', name: 'wait until message' } as const;

const MESSAGES = [offer(sendMessage('go')), offer(waitMessage('go'))];

// --- 15-4 One lane --------------------------------------------------------------------------

/** A wall piece of the lane, 300 mm long, along x, with its middle at (x, y). */
const laneWall = (id: string, y: number): Obstacle => ({
  id,
  label: 'lane wall',
  xMm: 600,
  yMm: y,
  lengthMm: 300,
  widthMm: 40,
  heightMm: 80,
});

// --- 15-5 Where will robot A be? --------------------------------------------------------------

/** Where robot A is when the run stops at 3 s, measured: after 1, 2 and 3 s of driving. */
const AFTER_X = [370, 539, 734] as const;

// --- 15-6 Split the work and 15-7 Tell me the colour ------------------------------------------

/** Unit 7's small parcel for the claw, at (x, y). */
const parcel = (id: string, label: string, colour: Parcel['colour'], x: number, y: number) => ({
  id,
  label,
  colour,
  xMm: x,
  yMm: y,
  sizeMm: 32,
  heightMm: 40,
  massG: 40,
});

/** Carry the parcel 250 mm ahead, turn (-90 left, 90 right), carry it on and let it go. */
const deliver = (way: number, mm = 300) => [
  move(250),
  closeClaw(),
  turn(way),
  move(mm),
  openClaw(),
];

/** 15-7's yard: robot A on the card, robot B with a parcel, the Blue house up, the Green down. */
const colourYard = (card: 'blue' | 'green'): Scene =>
  scene(
    [
      zone('card', `${card === 'blue' ? 'Blue' : 'Green'} card`, 'plain', card, 830, 620, 240, 160),
      startBox('B', 200, 500),
      zone('blue', 'Blue house', 'goal', 'blue', 350, 700, 200, 180),
      zone('green', 'Green house', 'goal', 'green', 350, 80, 200, 180),
    ],
    { parcels: [parcel('parcel', 'parcel', 'yellow', 530, 500)] },
  );

const colourGoals = (house: 'blue' | 'green'): Goal[] => [
  { kind: 'parcel-in', parcel: 'parcel', zone: house, robot: 'B' },
  { kind: 'carried', parcel: 'parcel', robot: 'B' },
  { kind: 'uses', block: 'mp_message_last', name: 'last message', robot: 'B' },
  { ...SEND },
];

/** Robot A's scouting: the card's colour as a word, sent for long enough to be heard. */
const SCOUT = [ifElse(colourIs('BLUE'), [sendMessage('blue')], [sendMessage('green')]), wait(3)];

// --- 15-8 Bonus: There and back -------------------------------------------------------------

/**
 * 15-4's lane and its Green house. The Blue house is a little nearer the lane than 15-4's: robot B
 * turns at x 380 on its way home, clear of robot A, which is home by then (robots that face each
 * other need 225 mm between their middles).
 */
const lane = (): Scene =>
  scene(
    [
      zone('start-a', 'left start box', 'start', 'grey', 30, 370, 240, 160),
      zone('start-b', 'right start box', 'start', 'grey', 955, 370, 240, 160),
      zone('green', 'Green house', 'goal', 'green', 770, 570, 160, 160),
      zone('blue', 'Blue house', 'goal', 'blue', 300, 170, 160, 160),
    ],
    { obstacles: [laneWall('wall-top', 600), laneWall('wall-bottom', 300)] },
  );

/**
 * Robot A: through the lane up into the Green house, "clear"; when robot B has crossed, back the
 * way it came (backward), and then its second message, `last`.
 */
const thereAndBackA = (last: string) => [
  move(700),
  turn(-90),
  move(200),
  sendMessage('clear'),
  waitMessage('clear'),
  move(200, 'BACKWARD'),
  turn(90),
  move(730, 'BACKWARD'),
  sendMessage(last),
];

/** Robot B: across when robot A is clear, down into the Blue house, "clear"; home after `last`. */
const thereAndBackB = (last: string) => [
  waitMessage('clear'),
  move(695),
  turn(-90),
  move(200),
  sendMessage('clear'),
  waitMessage(last),
  move(200, 'BACKWARD'),
  turn(90),
  move(695, 'BACKWARD'),
];

// --- 15-9 Bonus: Hand it on -----------------------------------------------------------------

/** The street: robot A with the parcel ahead, the hand-over spot, robot B, the Green house below. */
const handOver = (): Scene =>
  scene(
    [
      startBox('A', 200, 450),
      startBox('B', 1000, 450),
      zone('spot', 'hand-over spot', 'plain', 'yellow', 650, 400, 100, 100),
      zone('green', 'Green house', 'goal', 'green', 680, 20, 200, 200),
    ],
    { parcels: [parcel('parcel', 'green parcel', 'green', 530, 450)] },
  );

/** Robot A: the parcel to the spot, let go, back away, and say so. */
const HAND_OVER_A = [
  move(250),
  closeClaw(),
  move(170),
  openClaw(),
  move(150, 'BACKWARD'),
  sendMessage('yours'),
];

/** Robot B, once the parcel is its: to the spot, grip, down into the Green house, let go. */
const HAND_OVER_B = [move(220), closeClaw(), turn(-90), move(250), openClaw()];

const levels: Level[] = [
  {
    id: 'team-1',
    unit: 'team',
    title: 'Two jobs',
    kind: 'build',
    story:
      'Two cooks in one kitchen: each has a job of their own, and they work at the same time. Robot A drives straight to the Green house; robot B goes round to the Blue house. Press Robot A or Robot B above the blocks to build each robot’s program; Run runs both at once.',
    goal: 'Robot A to the Green house, robot B to the Blue house, without the robots touching.',
    scene: scene([
      startBox('A', 200, 250),
      startBox('B', 200, 650),
      zone('green', 'Green house', 'goal', 'green', 850, 170, 200, 160),
      zone('blue', 'Blue house', 'goal', 'blue', 520, 380, 160, 160),
    ]),
    start: { xMm: 200, yMm: 250, headingDeg: 0 },
    blocks: [offer(move(100)), offer(turn(90))],
    program: [],
    goals: [
      { kind: 'robot-in', zone: 'green' },
      { kind: 'robot-in', zone: 'blue', robot: 'B' },
      NEVER_TOUCH,
    ],
    best: 4,
    hints: [
      'Robot A only drives straight: 750 mm takes it to the Green house.',
      'Press Robot B above the blocks. Robot B drives 400 mm, turns right and drives down.',
      'Robot A: move 750 mm. Robot B: move 400 mm, turn right 90°, move 200 mm.',
    ],
    solution: [move(750)],
    partner: {
      start: { xMm: 200, yMm: 650, headingDeg: 0 },
      program: [],
      solution: [move(400), turn(90), move(200)],
    },
  },
  {
    id: 'team-2',
    unit: 'team',
    title: 'Pass it on',
    kind: 'build',
    story:
      'A relay race: the next runner waits for the baton. Robot A drives to the hand-over line and sends the message “go”. Robot B waits for “go”, then drives to the finish. A message takes a moment to arrive, and robot B starts only when it has it.',
    goal: 'Robot A to the hand-over line, then robot B to the finish, started by robot A’s message.',
    scene: scene([
      startBox('A', 200, 450),
      zone('handover', 'hand-over line', 'goal', 'yellow', 460, 370, 120, 160),
      zone('finish', 'finish', 'goal', 'green', 980, 370, 160, 160),
    ]),
    start: { xMm: 200, yMm: 450, headingDeg: 0 },
    blocks: [offer(move(100)), ...MESSAGES],
    program: [],
    goals: [
      { kind: 'robot-in', zone: 'handover' },
      { kind: 'robot-in', zone: 'finish', robot: 'B' },
      { ...SEND },
      { ...WAIT, robot: 'B' },
      NEVER_TOUCH,
    ],
    best: 4,
    hints: [
      'Robot A: drive to the yellow line, then “send message go”.',
      'Robot B: “wait until message go” first, then drive.',
      'Robot A: move 320 mm, send message go. Robot B: wait until message go, move 300 mm.',
    ],
    solution: [move(320), sendMessage('go')],
    partner: {
      start: { xMm: 760, yMm: 450, headingDeg: 0 },
      program: [],
      solution: [waitMessage('go'), move(300)],
    },
  },
  {
    id: 'team-3',
    unit: 'team',
    title: 'Both waiting',
    kind: 'fix',
    story:
      'Two people at a door, each saying “after you”: nobody goes through. Each robot waits for the other’s “go” before it sends its own, so nothing ever moves. One of them has to speak first.',
    goal: 'Fix the programs so both robots reach their houses.',
    scene: scene([
      startBox('A', 200, 250),
      startBox('B', 200, 650),
      zone('green', 'Green house', 'goal', 'green', 520, 170, 160, 160),
      zone('blue', 'Blue house', 'goal', 'blue', 520, 570, 160, 160),
    ]),
    start: { xMm: 200, yMm: 250, headingDeg: 0 },
    blocks: [offer(move(100)), ...MESSAGES],
    program: [waitMessage('go'), sendMessage('go'), move(400)],
    goals: [
      { kind: 'robot-in', zone: 'green' },
      { kind: 'robot-in', zone: 'blue', robot: 'B' },
    ],
    best: 5,
    hints: [
      'Run it: the page says what each robot was doing the whole run.',
      'Robot A does not have to wait: take its “wait until message” away, so it sends “go” at once.',
      'Robot A: send message go, move 400 mm. Robot B stays as it is.',
    ],
    solution: [sendMessage('go'), move(400)],
    partner: {
      start: { xMm: 200, yMm: 650, headingDeg: 0 },
      program: [waitMessage('go'), sendMessage('go'), move(400)],
      solution: [waitMessage('go'), sendMessage('go'), move(400)],
    },
  },
  {
    id: 'team-4',
    unit: 'team',
    title: 'One lane',
    kind: 'build',
    story:
      'A one-lane bridge: one car crosses while the other waits. The robots come from opposite ends of a lane only one robot wide. Robot A crosses first, drives out of the lane to its house, and sends “clear”; robot B waits for “clear”, then crosses. They must never touch.',
    goal: 'Both robots through the lane to their houses, one after the other, never touching.',
    scene: scene(
      [
        startBox('A', 150, 450),
        startBox('B', 1075, 450),
        // Robot A stops at x 850, its nose 40 mm from robot B's (each robot is 184 mm long).
        zone('green', 'Green house', 'goal', 'green', 770, 570, 160, 160),
        zone('blue', 'Blue house', 'goal', 'blue', 270, 170, 160, 160),
      ],
      { obstacles: [laneWall('wall-top', 600), laneWall('wall-bottom', 300)] },
    ),
    start: { xMm: 150, yMm: 450, headingDeg: 0 },
    blocks: [
      offer(move(100)),
      offer(turn(90)),
      offer(sendMessage('clear')),
      offer(waitMessage('clear')),
    ],
    program: [],
    goals: [
      { kind: 'robot-in', zone: 'green' },
      { kind: 'robot-in', zone: 'blue', robot: 'B' },
      NEVER_TOUCH,
      { ...SEND },
      { ...WAIT, robot: 'B' },
    ],
    best: 8,
    hints: [
      'Robot A: drive through the lane and out of the far end, turn left, drive up to the Green house, then send “clear”.',
      'Robot B: wait until message clear, then drive back through the lane. Robot B faces left, so its left turn takes it down to the Blue house.',
      'Robot A: move 700 mm, turn left 90°, move 200 mm, send message clear. Robot B: wait until message clear, move 725 mm, turn left 90°, move 200 mm.',
    ],
    solution: [move(700), turn(-90), move(200), sendMessage('clear')],
    // Both go at once, and meet in the lane.
    naive: [move(700), turn(-90), move(200)],
    partner: {
      start: { xMm: 1075, yMm: 450, headingDeg: 180 },
      program: [],
      solution: [waitMessage('clear'), move(725), turn(-90), move(200)],
      naive: [move(725), turn(-90), move(200)],
    },
  },
  {
    id: 'team-5',
    unit: 'team',
    title: 'Where will robot A be?',
    kind: 'predict',
    story:
      'Robot B drives for 1 second, then sends “go”. Robot A waits for “go”, then drives for 3 seconds. Both start together, and the run stops after 3 seconds.',
    goal: 'Choose where robot A will be when the run stops, then run the programs to see.',
    scene: scene([
      startBox('A', 200, 250),
      startBox('B', 200, 650),
      zone('a1', 'spot 1', 'plain', 'yellow', AFTER_X[0] - 50, 200, 100, 100),
      zone('a2', 'spot 2', 'plain', 'blue', AFTER_X[1] - 50, 200, 100, 100),
      zone('a3', 'spot 3', 'plain', 'green', AFTER_X[2] - 50, 200, 100, 100),
    ]),
    start: { xMm: 200, yMm: 250, headingDeg: 0 },
    blocks: [offer(moveFor(1)), offer(wait(1)), ...MESSAGES],
    program: [waitMessage('go'), moveFor(3)],
    goals: [{ kind: 'robot-in', zone: 'a2' }],
    best: 5,
    seconds: 3,
    hints: [
      'Robot A does nothing until the message comes. When does robot B send it?',
      'Robot B sends “go” after 1 second of driving. Robot A starts then, and drives until the run stops.',
      'Robot A drives from 1 second to 3 seconds: 2 seconds of driving.',
    ],
    solution: [waitMessage('go'), moveFor(3)],
    prediction: {
      question: 'Where will robot A be when the run stops?',
      choices: ['a1', 'a2', 'a3'],
      answer: 'a2',
    },
    partner: {
      start: { xMm: 200, yMm: 650, headingDeg: 0 },
      // It keeps sending for a moment: a message sent as the program ends can be missed.
      program: [moveFor(1), sendMessage('go'), wait(2)],
      solution: [moveFor(1), sendMessage('go'), wait(2)],
    },
  },
  {
    id: 'team-6',
    unit: 'team',
    title: 'Split the work',
    kind: 'challenge',
    story:
      'Two people clearing a table finish in half the time. Two parcels wait on the street: robot A’s goes up to the Blue house, robot B’s down to the Green house. One robot alone cannot do both in 8 seconds: give each robot its own parcel.',
    goal: 'Each robot carries its own parcel to its house, at the same time, within 8 seconds, never touching the other.',
    scene: scene(
      [
        startBox('A', 200, 450),
        startBox('B', 1000, 450),
        zone('blue', 'Blue house', 'goal', 'blue', 350, 650, 200, 200),
        zone('green', 'Green house', 'goal', 'green', 650, 20, 200, 200),
      ],
      {
        parcels: [
          parcel('parcel-a', 'blue parcel', 'blue', 530, 450),
          parcel('parcel-b', 'green parcel', 'green', 670, 450),
        ],
      },
    ),
    start: { xMm: 200, yMm: 450, headingDeg: 0 },
    blocks: [offer(move(100)), offer(turn(90)), offer(closeClaw()), offer(openClaw())],
    blockScale: 0.7,
    program: [],
    goals: [
      { kind: 'parcel-in', parcel: 'parcel-a', zone: 'blue' },
      { kind: 'carried', parcel: 'parcel-a' },
      { kind: 'parcel-in', parcel: 'parcel-b', zone: 'green', robot: 'B' },
      { kind: 'carried', parcel: 'parcel-b', robot: 'B' },
      NEVER_TOUCH,
    ],
    best: 10,
    seconds: 8,
    hints: [
      'Each robot does the same job, facing the other way: drive to its parcel, close the claw, turn, carry it, let go.',
      'Robot B faces left, so its left turn takes it down to the Green house.',
      'Both robots: move 250 mm, close the claw, turn left 90°, move 300 mm, open the claw.',
    ],
    solution: deliver(-90),
    partner: {
      start: { xMm: 1000, yMm: 450, headingDeg: 180 },
      program: [],
      solution: deliver(-90),
    },
  },
  {
    id: 'team-7',
    unit: 'team',
    title: 'Bonus: Tell me the colour',
    kind: 'challenge',
    story:
      'You phone the shop with your order, so it knows what to bring before you arrive. Robot A stands on a card it cannot carry. Robot B can reach the parcel but cannot see the card. Robot A sends the card’s colour as a word, “blue” or “green”; robot B reads “last message” and takes the parcel to the house of that colour. Robot A keeps sending for a while, or robot B might miss it.',
    goal: 'Robot B carries the parcel to the house of the card’s colour, told by robot A’s message.',
    label: 'Blue card',
    scene: colourYard('blue'),
    trials: [{ label: 'Green card', scene: colourYard('green'), goals: colourGoals('green') }],
    start: { xMm: 950, yMm: 700, headingDeg: 180 },
    variables: [],
    blocks: [
      offer(ifElse()),
      offer(colourIs('BLUE')),
      offer(sendMessage('blue')),
      offer(compare(lastMessage(), word('blue'))),
      offer(lastMessage()),
      offer(word('blue')),
      offer(wait(3)),
      offer(move(100)),
      offer(turn(90)),
      offer(closeClaw()),
      offer(openClaw()),
    ],
    blockScale: 0.6,
    program: [],
    goals: colourGoals('blue'),
    best: 22,
    par: true,
    hints: [
      'Robot A: if colour sensor D sees blue, send message blue, else send message green. Then wait 3 seconds, so the message keeps going.',
      'Robot B: drive to the parcel and close the claw. By then robot A’s message has come: if last message = blue, turn left and carry it up; else turn right and carry it down.',
      'Robot B: move 250 mm, close the claw, if last message = “blue”: turn left 90°, move 250 mm, open the claw; else turn right 90°, move 250 mm, open the claw.',
    ],
    solution: SCOUT,
    // Looks at the card and says so, but robot B goes up whatever it hears.
    blind: SCOUT,
    partner: {
      start: { xMm: 200, yMm: 500, headingDeg: 0 },
      program: [],
      solution: [
        move(250),
        closeClaw(),
        ifElse(
          compare(lastMessage(), word('blue')),
          [turn(-90), move(250), openClaw()],
          [turn(90), move(250), openClaw()],
        ),
      ],
      blind: [
        move(250),
        closeClaw(),
        ifElse(
          compare(lastMessage(), word('blue')),
          [turn(-90), move(250), openClaw()],
          [turn(-90), move(250), openClaw()],
        ),
      ],
    },
  },
  {
    id: 'team-8',
    unit: 'team',
    title: 'Bonus: There and back',
    kind: 'fix',
    story:
      'The one-lane bridge of 15-4, but now both robots come home again: robot A crosses, then robot B, then robot A comes back, and only then robot B. Each robot waits for the other’s message before it crosses. Yet the robots meet in the lane on the way back. A message is sent until the next one, as a sign stays up until someone changes it.',
    goal: 'Fix the programs so each robot visits its house and comes back to where it started, one crossing at a time, never touching.',
    scene: lane(),
    start: { xMm: 150, yMm: 450, headingDeg: 0 },
    blocks: [
      offer(move(100)),
      offer(turn(90)),
      offer(sendMessage('clear')),
      offer(waitMessage('clear')),
    ],
    program: thereAndBackA('clear'),
    goals: [
      { kind: 'visit', zone: 'green' },
      { kind: 'robot-in', zone: 'start-a' },
      { kind: 'visit', zone: 'blue', robot: 'B' },
      { kind: 'robot-in', zone: 'start-b', robot: 'B' },
      NEVER_TOUCH,
    ],
    best: 18,
    hints: [
      'Run it and watch robot B on the way back: it does not wait for robot A at all. Which “wait until message” let it go?',
      'Robot A sends “clear” when it is in its house, and keeps sending it. When robot B comes to its second “wait until message clear”, “clear” is still being sent, so it goes at once.',
      'Give the last message a word of its own: robot A’s last block “send message home”, and robot B’s second wait “wait until message home”.',
    ],
    solution: thereAndBackA('home'),
    partner: {
      start: { xMm: 1075, yMm: 450, headingDeg: 180 },
      program: thereAndBackB('clear'),
      solution: thereAndBackB('home'),
    },
  },
  {
    id: 'team-9',
    unit: 'team',
    title: 'Bonus: Hand it on',
    kind: 'challenge',
    story:
      'A relay with a real baton: robot A carries the parcel to the yellow hand-over spot and lets it go there; robot B picks it up and takes it down to the Green house. Robot B must not come for it until robot A has let go and backed away, so robot A says when.',
    goal: 'Robot A carries the parcel to the hand-over spot and backs away; then robot B carries it into the Green house. The robots never touch.',
    scene: handOver(),
    start: { xMm: 200, yMm: 450, headingDeg: 0 },
    blocks: [
      offer(move(100)),
      offer(turn(90)),
      offer(closeClaw()),
      offer(openClaw()),
      offer(sendMessage('yours')),
      offer(waitMessage('yours')),
    ],
    blockScale: 0.7,
    program: [],
    goals: [
      { kind: 'carried', parcel: 'parcel' },
      { kind: 'carried', parcel: 'parcel', robot: 'B' },
      { kind: 'parcel-in', parcel: 'parcel', zone: 'green', robot: 'B' },
      { ...SEND },
      { ...WAIT, robot: 'B' },
      NEVER_TOUCH,
    ],
    best: 12,
    hints: [
      'Robot A: move 250 mm to the parcel, close the claw, carry it 170 mm on to the yellow spot, open the claw, back away 150 mm, then send “yours”.',
      'Robot B: wait until message yours first. The claw grips a parcel 80 mm ahead of the wheels: the parcel is at x 700 and robot B at x 1000, so move 220 mm. Close the claw, turn left (robot B faces left, so its left is down) and carry the parcel into the house.',
      'Robot A: move 250 mm, close the claw, move 170 mm, open the claw, move backward 150 mm, send message yours. Robot B: wait until message yours, move 220 mm, close the claw, turn left 90°, move 250 mm, open the claw.',
    ],
    solution: HAND_OVER_A,
    // Robot B goes at once: it is in the way when robot A brings the parcel.
    naive: HAND_OVER_A,
    partner: {
      start: { xMm: 1000, yMm: 450, headingDeg: 180 },
      program: [],
      solution: [waitMessage('yours'), ...HAND_OVER_B],
      naive: HAND_OVER_B,
    },
  },
];

export const TEAM: Unit = {
  id: 'team',
  number: 15,
  title: 'Two robots, one team',
  about:
    'Special: two robots on one mat, each with its own program, that work together only by sending messages: two jobs at once, passing a message, both waiting for ever, taking turns in one lane, timing in parallel, splitting the work, and sending what a robot saw.',
  levels,
};
