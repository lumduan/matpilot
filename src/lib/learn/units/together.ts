/**
 * Unit 14, Two things at once (ADR 0025, lessons planned 2026-12-07, step 15d): one robot doing
 * two things at the same time with "at the same time". Each level is one idea of parallel
 * programming with an everyday example: two things at once save time; the whole takes as long as
 * its longest part; "until the first one finishes" ends a part that runs for ever; a time limit;
 * one motor in two places (the later command wins); a shared variable as a signal; and a WRO-style
 * run against the clock. Two more bonus levels (2026-12-12) combine them: three jobs in the two
 * places of a race, one of them a part that runs for ever; and a race with a time limit in a loop.
 *
 * The claw (motor E) is unit 7's: it closes until it holds what is between its fingers, and
 * "motor E go to position 0" opens it again, as far as it was at the start.
 */
import {
  atOnce,
  call,
  clawTo,
  closeClaw,
  colourIs,
  compare,
  define,
  forever,
  ifElse,
  lightOff,
  lightOn,
  motorSpeed,
  move,
  moveFor,
  moveUntil,
  playNote,
  number,
  offer,
  openClaw,
  repeat,
  setNumber,
  setSpeed,
  turn,
  variable,
  wait,
  waitUntil,
} from '../blocks';
import type { Goal, Level, Unit } from '../level';
import type { Parcel } from '../scene';
import { THREE_MAIN, threeGoals, threeStops, upAndBack } from './tables';
import { depot, town as scene, zone } from './town';

const USES: Goal = { kind: 'uses', block: 'mp_at_once', name: 'at the same time' };

/** Unit 7's small parcel, on the street at `x`. */
const parcel = (colour: Parcel['colour'], label: string, x = 530): Parcel => ({
  id: 'parcel',
  label,
  colour,
  xMm: x,
  yMm: 450,
  sizeMm: 32,
  heightMm: 40,
  massG: 40,
});

const delivered = (house: string): Goal[] => [
  { kind: 'parcel-in', parcel: 'parcel', zone: house },
  { kind: 'carried', parcel: 'parcel' },
];

const blueHouse = () => zone('blue', 'Blue house', 'goal', 'blue', 350, 650, 200, 200);

/** The claw opened all the way, as at the start. */
const openAll = () => clawTo(0);

// --- 14-1 Drive and open --------------------------------------------------------------------

/** The claw turns slowly in these levels (10 %), so opening it takes a while (0.75 s). */
const SLOW_CLAW = motorSpeed(10);

/**
 * The claw shut at the start: "go to position -70°". Closing it on nothing ("until it stalls")
 * never ends, since the fingers never press on anything.
 */
const SHUT = clawTo(-70);

/** At once 5.7 s, one after the other 6.4 s, in the simulation. */
const DRIVE_AND_OPEN_SECONDS = 6;

// --- 14-2 Wait for the slower one ----------------------------------------------------------

/**
 * Where 14-2's robot is when the run stops at 3 s, in the simulation: after 1 s of driving (A),
 * the program as it is (B: 1 s, a stop, then 1 s more), and 1 s then 2 s of driving (C).
 */
const STOPS_X = [370, 539, 734] as const;

// --- 14-6 Ready, then go -------------------------------------------------------------------

/** With the signal 6.4 s, one after the other 8.4 s, in the simulation. */
const READY_SECONDS = 7;

// --- 14-4 Red, or two seconds ---------------------------------------------------------------

const redLine = (x: number) => zone('red', 'red line', 'plain', 'red', x, 250, 40, 400);

// --- 14-7 Bonus -----------------------------------------------------------------------------

/** Three stops' deliver, with the claw opened while the robot backs away. */
const quickUpAndBack = (way: 'up' | 'down') =>
  way === 'up'
    ? [turn(-90), move(300), atOnce([[openClaw()], [move(300, 'BACKWARD')]]), turn(90)]
    : [turn(90), move(300), atOnce([[openClaw()], [move(300, 'BACKWARD')]]), turn(-90)];
const QUICK_DELIVER = [
  closeClaw(),
  ifElse(colourIs('BLUE'), quickUpAndBack('up'), quickUpAndBack('down')),
];
const USUAL = [closeClaw(), ifElse(colourIs('BLUE'), upAndBack('up'), upAndBack('down'))];

// --- 14-8 Bonus: Open, blink and go ----------------------------------------------------------

/**
 * 14-1's van: with the claw opened on the way, the run takes 5.7 s; opened before setting off,
 * 6.4 s, in the simulation.
 */
const BLINK_GO_SECONDS = 6;

/** The light on and off for ever, as in 14-3. */
const BLINKING = forever([lightOn('GREEN'), wait(0.2), lightOff(), wait(0.2)]);

/** 14-1's delivery: to the parcel, grip it, up into the Blue house, and let go. */
const TO_BLUE = [move(250), closeClaw(), turn(-90), move(300), openAll()];

// --- 14-9 Bonus: Bus stops ------------------------------------------------------------------

/** A stop line across the street at x, as 14-4's red line. */
const stopLine = (n: number, x: number) =>
  zone(`line-${n}`, `stop line ${n}`, 'plain', 'red', x, 250, 40, 400);

/**
 * Where the robot ends after the third stop at x: its sensor is a little ahead of its wheels, and
 * it rolls 80 mm on. The spot starts after the line, as a zone painted over it would hide it.
 */
const stopAfter = (x: number) =>
  zone('stop', 'spot after the third stop', 'goal', 'grey', x + 40, 370, 120, 160);

/** One stop: to the next line, or 2 seconds of driving if it is gone; then off the line. */
const NEXT_STOP = [atOnce([[moveUntil('RED')], [wait(2)]], 'RACE'), move(80)];

const levels: Level[] = [
  {
    id: 'together-1',
    unit: 'together',
    title: 'Drive and open',
    kind: 'build',
    story: `The robot leaves the depot with its claw shut, so nothing catches on it, and today its claw turns slowly: the two blocks already there do that. 250 mm of driving takes the parcel for the Blue house between the claw’s fingers, and the van leaves in ${DRIVE_AND_OPEN_SECONDS} seconds. Opening the claw and then driving is too slow. Do both at once, like cooking the rice while you cut the vegetables.`,
    goal: `Carry the parcel into the Blue house within ${DRIVE_AND_OPEN_SECONDS} seconds: open the claw while the robot drives to it.`,
    scene: scene([depot(200, 450), blueHouse()], { parcels: [parcel('blue', 'blue parcel')] }),
    start: { xMm: 200, yMm: 450, headingDeg: 0 },
    blocks: [
      offer(atOnce()),
      offer(move(100)),
      offer(turn(90)),
      offer(closeClaw()),
      offer(openAll()),
    ],
    blockScale: 0.7,
    program: [SLOW_CLAW, SHUT],
    goals: [...delivered('blue'), USES],
    best: 9,
    par: true,
    seconds: DRIVE_AND_OPEN_SECONDS,
    hints: [
      'Opening the claw takes a while today. What else could the robot do while it opens?',
      'Put “at the same time” after the blocks that are there. Put “motor E go to position 0” in one place and “move 250 mm” in the other.',
      'After it: close the claw, turn left 90°, move 300 mm, and go to position 0 to let go.',
    ],
    solution: [
      SLOW_CLAW,
      SHUT,
      atOnce([[openAll()], [move(250)]]),
      closeClaw(),
      turn(-90),
      move(300),
      openAll(),
    ],
    // Open, then drive: 6.4 s.
    naive: [
      SLOW_CLAW,
      SHUT,
      atOnce([[openAll()], []]),
      move(250),
      closeClaw(),
      turn(-90),
      move(300),
      openAll(),
    ],
  },
  {
    id: 'together-2',
    unit: 'together',
    title: 'Wait for the slower one',
    kind: 'predict',
    story:
      'Two friends set off together, and you wait for both before you go on: you wait for the slower one. In this program the robot drives for 1 second while, at the same time, it waits for 2 seconds. Then it drives on. The run stops after 3 seconds.',
    goal: 'Choose where the robot will be when the run stops, then run the program to see.',
    scene: scene([
      depot(200, 450),
      zone('a', 'A', 'plain', 'yellow', STOPS_X[0] - 50, 400, 100, 100),
      zone('b', 'B', 'plain', 'blue', STOPS_X[1] - 50, 400, 100, 100),
      zone('c', 'C', 'plain', 'green', STOPS_X[2] - 50, 400, 100, 100),
    ]),
    start: { xMm: 200, yMm: 450, headingDeg: 0 },
    blocks: [offer(atOnce()), offer(moveFor(1)), offer(wait(1))],
    program: [atOnce([[moveFor(1)], [wait(2)]]), moveFor(2)],
    goals: [{ kind: 'robot-in', zone: 'b' }],
    best: 5,
    seconds: 3,
    hints: [
      '“wait for all” goes on below only when every place is done. Which place takes longer?',
      'The robot drives for 1 second, then stands still until the 2 seconds of the other place are over. Then it drives on.',
      'It drives 1 second, waits 1 second, and drives 1 more second before the run stops at 3 seconds: 2 seconds of driving in all.',
    ],
    solution: [atOnce([[moveFor(1)], [wait(2)]]), moveFor(2)],
    prediction: {
      question: 'Where will the robot be after 3 seconds?',
      choices: ['a', 'b', 'c'],
      answer: 'b',
    },
  },
  {
    id: 'together-3',
    unit: 'together',
    title: 'Blink while you drive',
    kind: 'build',
    story:
      'The robot goes to the park with its light blinking, like music that plays until you arrive. Blinking in “repeat forever” never ends by itself, so with “wait for all” the program would never end either. “until the first one finishes” ends it: when the drive is done, the blinking stops.',
    goal: 'Drive to the park with the light blinking all the way, and make the program end when the robot arrives.',
    scene: scene([depot(200, 450), zone('park', 'Park', 'goal', 'green', 600, 370, 200, 160)]),
    start: { xMm: 200, yMm: 450, headingDeg: 0 },
    blocks: [
      offer(atOnce()),
      offer(move(100)),
      offer(forever()),
      offer(lightOn('GREEN')),
      offer(lightOff()),
      offer(wait(0.2)),
    ],
    blockScale: 0.8,
    program: [],
    goals: [
      { kind: 'robot-in', zone: 'park' },
      { kind: 'light-blinks', times: 4 },
      { kind: 'ends' },
      USES,
    ],
    best: 7,
    par: true,
    seconds: 15,
    hints: [
      'One place drives to the park. The other repeats forever: light on, wait, light off, wait.',
      'With “wait for all” the program waits for the blinking, which never ends. Choose the other way at the top of the block.',
      'at the same time, until the first one finishes: do move 500 mm, and repeat forever: set button light to green, wait 0.2 seconds, turn off the button light, wait 0.2 seconds.',
    ],
    solution: [
      atOnce(
        [[move(500)], [forever([lightOn('GREEN'), wait(0.2), lightOff(), wait(0.2)])]],
        'RACE',
      ),
    ],
    // "wait for all" waits for the blinking, which never ends.
    naive: [atOnce([[move(500)], [forever([lightOn('GREEN'), wait(0.2), lightOff(), wait(0.2)])]])],
  },
  {
    id: 'together-4',
    unit: 'together',
    title: 'Red, or two seconds',
    kind: 'build',
    story:
      'You wait for the bus, but not for ever: after a while you walk. The robot drives until its colour sensor sees the red line, but gives up after 2 seconds. The line is not always in the same place: on one mat it is near, on the other too far to reach in time.',
    goal: 'Stop at the red line if the robot reaches it within 2 seconds, else stop after 2 seconds of driving.',
    label: 'Near line',
    scene: scene([
      depot(200, 450),
      redLine(500),
      zone('stop', 'spot at the line', 'goal', 'grey', 360, 370, 160, 160),
    ]),
    trials: [
      {
        label: 'Far line',
        scene: scene([
          depot(200, 450),
          redLine(1050),
          // 2 seconds of driving end at x 568, in the simulation.
          zone('stop', 'spot after 2 seconds', 'goal', 'grey', 500, 370, 140, 160),
        ]),
        goals: [{ kind: 'robot-in', zone: 'stop' }, USES],
      },
    ],
    start: { xMm: 200, yMm: 450, headingDeg: 0 },
    blocks: [
      offer(atOnce(undefined, 'RACE')),
      offer(moveUntil('RED')),
      offer(wait(2)),
      offer(move(100)),
    ],
    program: [],
    goals: [{ kind: 'robot-in', zone: 'stop' }, USES],
    best: 3,
    seconds: 10,
    hints: [
      'Two things race: the colour sensor seeing red, and the clock. The first one to finish wins.',
      '“until the first one finishes” is already chosen at the top of “at the same time”: keep it. When one place is done, the other stops.',
      'at the same time, until the first one finishes: do move forward until D sees red, and wait 2 seconds.',
    ],
    solution: [atOnce([[moveUntil('RED')], [wait(2)]], 'RACE')],
    // Drives the near line's distance, whatever the mat says.
    blind: [atOnce([[move(280)], [wait(2)]])],
    // No time limit: "wait for all" waits for the far line.
    naive: [atOnce([[moveUntil('RED')], [wait(2)]])],
  },
  {
    id: 'together-5',
    unit: 'together',
    title: 'Two hands on one motor',
    kind: 'fix',
    story:
      'Two people steering one bike: whoever pushes last wins. This program closes the claw on the parcel in one place, and in the other opens it a moment later. The later command takes over, so the claw opens before it holds anything, and the robot drives off with nothing. The block warns about it too.',
    goal: 'Fix the program so the robot carries the parcel into the Blue house and lets it go there.',
    scene: scene([depot(450, 450), blueHouse()], { parcels: [parcel('blue', 'blue parcel')] }),
    start: { xMm: 450, yMm: 450, headingDeg: 0 },
    blocks: [
      offer(atOnce()),
      offer(move(100)),
      offer(turn(90)),
      offer(closeClaw()),
      offer(openClaw()),
      offer(wait(0.2)),
    ],
    blockScale: 0.7,
    program: [atOnce([[closeClaw()], [wait(0.2), openClaw()]]), turn(-90), move(300), openClaw()],
    goals: delivered('blue'),
    best: 4,
    hints: [
      'Run it and watch the claw: it closes, then opens before the robot turns.',
      'Both places move motor E. The open in the second place comes later, so it wins.',
      'The open belongs at the end only: close the claw, turn left 90°, move 300 mm, open the claw.',
    ],
    solution: [closeClaw(), turn(-90), move(300), openClaw()],
  },
  {
    id: 'together-6',
    unit: 'together',
    title: 'Ready, then go',
    kind: 'build',
    story:
      'A traffic light tells the cars when to go. The rule here: the robot leaves the depot only when its slow claw is open. Then it sings its “ready” song for 2 seconds, but the delivery does not have to wait for the song. One place opens the claw, sets “ready” to 1, and sings; the other waits until “ready” is 1, then delivers. A variable is the signal between them. Both places use motor E, so the block “at the same time” warns about it; that is fine here, because they take turns: one waits for the other’s signal.',
    goal: `Open the claw before the robot leaves, and get the parcel into the Blue house within ${READY_SECONDS} seconds.`,
    scene: scene([depot(200, 450), blueHouse()], { parcels: [parcel('blue', 'blue parcel')] }),
    start: { xMm: 200, yMm: 450, headingDeg: 0 },
    variables: ['ready'],
    blocks: [
      offer(atOnce()),
      offer(setNumber('ready', 1)),
      offer(waitUntil()),
      offer(compare(variable('ready'), number(1))),
      offer(variable('ready')),
      offer(number(1)),
      offer(playNote(2)),
      offer(openAll()),
      offer(closeClaw()),
      offer(move(100)),
      offer(turn(90)),
    ],
    blockScale: 0.6,
    program: [SLOW_CLAW, SHUT],
    goals: [
      ...delivered('blue'),
      { kind: 'uses', block: 'mp_wait_until', name: 'wait until' },
      USES,
    ],
    best: 15,
    par: true,
    seconds: READY_SECONDS,
    hints: [
      'Opening, the song and the delivery one after the other take too long. The song and the delivery can happen at the same time, when the claw is open.',
      'One place: go to position 0, set ready to 1, play the note for 2 seconds. The other: wait until ready = 1, then the delivery.',
      'The delivery: move 250 mm, close the claw, turn left 90°, move 300 mm, go to position 0.',
    ],
    solution: [
      SLOW_CLAW,
      SHUT,
      atOnce([
        [openAll(), setNumber('ready', 1), playNote(2)],
        [
          waitUntil(compare(variable('ready'), number(1))),
          move(250),
          closeClaw(),
          turn(-90),
          move(300),
          openAll(),
        ],
      ]),
    ],
    // Open, sing, then deliver: 8.4 s.
    naive: [
      SLOW_CLAW,
      SHUT,
      atOnce([
        [openAll(), setNumber('ready', 1), playNote(2)],
        [waitUntil(compare(variable('ready'), number(1)))],
      ]),
      move(250),
      closeClaw(),
      turn(-90),
      move(300),
      openAll(),
    ],
  },
  {
    id: 'together-7',
    unit: 'together',
    title: 'Bonus: Against the clock again',
    kind: 'challenge',
    story:
      'Three stops from unit 13, at full speed. The judge now allows less time than before: only a robot that lets go of each parcel while it backs away is fast enough.',
    goal: 'Score 100 on Three stops in 21.4 seconds or less, opening the claw while the robot backs away.',
    label: 'Blue, green, blue',
    scene: threeStops(['blue', 'green', 'blue']),
    start: { xMm: 210, yMm: 570, headingDeg: 0 },
    blocks: [
      offer(atOnce()),
      offer(move(100)),
      offer(turn(90)),
      offer(closeClaw()),
      offer(openClaw()),
      offer(ifElse()),
      offer(colourIs('BLUE')),
      offer(call('deliver')),
    ],
    blockScale: 0.6,
    program: [setSpeed(100), ...THREE_MAIN],
    defines: [define('deliver', USUAL)],
    goals: [...threeGoals(['blue', 'green', 'blue'], false), USES],
    trials: [
      {
        label: 'Green, blue, green',
        scene: threeStops(['green', 'blue', 'green']),
        goals: [...threeGoals(['green', 'blue', 'green'], false), USES],
      },
    ],
    best: 26,
    // The usual deliver takes 21.8 s, the quick one 21.0 s, in the simulation.
    seconds: 21.4,
    hints: [
      'Inside “deliver”, opening the claw and backing away happen one after the other. They can happen at once.',
      'In both parts of the “if” (under “do” and under “else”), put the block that opens the claw and “move backward for 300 mm” in the two places of “at the same time”.',
      'In “deliver”: turn, move 300 mm, at the same time: open the claw, and move backward 300 mm; then turn back.',
    ],
    solution: [setSpeed(100), ...THREE_MAIN],
    solutionDefines: [define('deliver', QUICK_DELIVER)],
    // The first version's ups and downs, quick, without looking at the cards.
    blind: [
      setSpeed(100),
      move(250),
      closeClaw(),
      ...quickUpAndBack('up'),
      move(400),
      closeClaw(),
      ...quickUpAndBack('down'),
      move(400),
      closeClaw(),
      ...quickUpAndBack('up'),
      turn(180),
      move(1050),
    ],
    // The usual deliver: 21.8 s.
    naive: [setSpeed(100), ...THREE_MAIN],
    naiveDefines: [define('deliver', USUAL)],
  },
  {
    id: 'together-8',
    unit: 'together',
    title: 'Bonus: Open, blink and go',
    kind: 'challenge',
    story: `Three things at once. The robot leaves the depot with its slow claw shut, as in 14-1. Its light must blink all the way to the Blue house, like a van’s warning light, and the van leaves in ${BLINK_GO_SECONDS} seconds. The blinking never ends by itself, and the claw is open long before the parcel is home: which of the three jobs should end the run? Opening the claw and the delivery both use motor E, so the block “at the same time” warns about it; that is fine here, because they take turns: the claw is open before the robot closes it on the parcel.`,
    goal: `Open the claw, blink the light and carry the parcel into the Blue house, all at once, and end the program within ${BLINK_GO_SECONDS} seconds.`,
    scene: scene([depot(200, 450), blueHouse()], { parcels: [parcel('blue', 'blue parcel')] }),
    start: { xMm: 200, yMm: 450, headingDeg: 0 },
    blocks: [
      offer(atOnce()),
      offer(move(100)),
      offer(turn(90)),
      offer(closeClaw()),
      offer(openAll()),
      offer(forever()),
      offer(lightOn('GREEN')),
      offer(lightOff()),
      offer(wait(0.2)),
    ],
    blockScale: 0.6,
    program: [SLOW_CLAW, SHUT],
    goals: [...delivered('blue'), { kind: 'light-blinks', times: 8 }, { kind: 'ends' }, USES],
    best: 14,
    par: true,
    seconds: BLINK_GO_SECONDS,
    hints: [
      'The blinking never ends, so “until the first one finishes” has to end it. The job that should finish first is the delivery.',
      'With three places, the claw is open first, and “until the first one finishes” stops everything there. Two places are enough: open the claw at the top of the blinking place, before its “repeat forever”.',
      'at the same time, until the first one finishes. One place: move 250 mm, close the claw, turn left 90°, move 300 mm, motor E go to position 0. The other: motor E go to position 0, then repeat forever: set button light to green, wait 0.2 seconds, turn off the button light, wait 0.2 seconds.',
    ],
    solution: [SLOW_CLAW, SHUT, atOnce([TO_BLUE, [openAll(), BLINKING]], 'RACE')],
    // Three places: the claw is open after 0.75 s, and that ends the run.
    naive: [SLOW_CLAW, SHUT, atOnce([TO_BLUE, [openAll()], [BLINKING]], 'RACE')],
  },
  {
    id: 'together-9',
    unit: 'together',
    title: 'Bonus: Bus stops',
    kind: 'challenge',
    story:
      'The night bus stops at three stop lines down the street, and some lines have worn away. The driver’s rule, as in 14-4: drive to the next red line, but never more than 2 seconds; then roll off the line and go on to the next stop. Write one stop, and let a loop do all three.',
    goal: 'Stop three times, each at a red line or after 2 seconds of driving, and end at the third stop on both mats.',
    label: 'Every line there',
    scene: scene([
      depot(200, 450),
      stopLine(1, 400),
      stopLine(2, 550),
      stopLine(3, 700),
      stopAfter(700),
    ]),
    trials: [
      {
        label: 'Line 2 gone',
        scene: scene([depot(200, 450), stopLine(1, 400), stopLine(3, 1000), stopAfter(1000)]),
        goals: [{ kind: 'robot-in', zone: 'stop' }, USES],
      },
    ],
    start: { xMm: 200, yMm: 450, headingDeg: 0 },
    blocks: [
      offer(atOnce(undefined, 'RACE')),
      offer(moveUntil('RED')),
      offer(wait(2)),
      offer(move(80)),
      offer(repeat(3)),
    ],
    program: [],
    goals: [{ kind: 'robot-in', zone: 'stop' }, USES],
    best: 5,
    hints: [
      'One stop is 14-4’s race: at the same time, until the first one finishes, move until D sees red, and wait 2 seconds. Then move 80 mm, so the sensor is off the line before it looks for the next.',
      'Put the stop inside “repeat 3 times”.',
      'repeat 3 times: at the same time, until the first one finishes: do move forward until D sees red, and wait 2 seconds; then move 80 mm.',
    ],
    solution: [repeat(3, NEXT_STOP)],
    // Drives to the first mat's third line, without looking.
    blind: [atOnce([[move(560)], [wait(0.1)]])],
  },
];

export const TOGETHER: Unit = {
  id: 'together',
  number: 14,
  title: 'Two things at once',
  about:
    'Special: one robot doing two things at the same time, the ideas of parallel programming: save time, wait for the slower part, end a part that runs for ever, give something a time limit, share a motor, and send a signal between the parts.',
  levels,
};
