/**
 * "Too hot! Too cold!" (project 10, on trial and without a video until the film it goes with is out:
 * `Project.trial`): feedback when the answer comes LATE. A shower is hard to set because the water
 * you feel left the tap a moment ago: whoever turns again before it has come turns too far.
 *
 * **What the robot does.** It is the needle of a long thermometer on the floor: blue is cold, one
 * green square is just right, red is too hot. The child's program is the hand on the tap: it looks
 * with colour sensor D and puts a turn into the pipe ("change pipe by 100"). A stack beside it,
 * given and locked (../program.ts, `locked`), is the pipe: it takes all there is in the pipe and
 * drives it.
 *
 * **The delay is real, and nothing about it is hidden.** The pipe has no "wait" in it. The robot
 * needs time to drive a turn (100 mm: about 0.8 s at its own speed, 3.5 s at 6 %), and while it
 * drives, the program goes on looking at a colour the last turn has not changed yet, so more turns
 * pile up in the pipe. That is what overshoots. (Not tried on a real robot.)
 *
 * **Measured in the simulation (2026-12-26; where sensor D ended, mm; the green is 100 wide):**
 * - level 1, turns of 100: no wait and 0.5 s run past both greens; 1 and 2 s stop in both;
 * - level 2, the starts 150, 1050 and 350 and the green from 600: steps of 50 (1 s) and 100 settle
 *   from all three; 150 to 400 swing or jump over it from at least one. 300 lands in it from 350
 *   only: a rule that works on one shower must work on the others;
 * - level 3, the pipe at 6 %, turns of 100: 1 to 2.5 s swing over it or settle too late, 3 to 5 s
 *   settle;
 * - level 4, 10 s in all: 200 (1 s), 300 (1.2 and 1.5 s) and 400 (1.5 s) on blue with 100 on white
 *   settle in all three greens; one step for both colours does not (13 sizes from 100 to 300 tried,
 *   0.7 to 1.5 s; see 285 below).
 *
 * **The robot must stand still in the green for the last 3 s** (the `stays` goal), so a robot that
 * crosses it, or creeps through it as the time runs out, has not settled.
 *
 * **Each `best` counts the pipe's own blocks** (10; 11 where it sets the speed). The child's part is
 * a loop, a "wait" (the goal asks for one) and three blocks for each colour it answers: 5 in level 1
 * and 8 in the others. Shorter programs were searched for levels 2 to 4 (2026-12-26, about 6 million
 * a level, in a model of the pipe that drives and piles up as the simulation does, not in the
 * simulation; turns in steps of 10, waits in steps of 0.25 s): a loop with one colour's rule, a turn
 * it always makes and one or two waits; one look at two colours without a loop; and a turn, a wait
 * and one colour's rule.
 * - Levels 2 and 3: none passes the three starts. Level 3's last start is 370, not 350: in the
 *   model, one turn of 250 reaches the green's two edges from 250 and 350.
 * - Level 4: none in steps of 10, with its three mats and starts 5 mm apart. But one step for every
 *   colour, too big for the green, can land in all three greens by luck: 285 does, in the
 *   simulation, and "always 285, but not on green" is two blocks shorter. So its `best` is a par
 *   (`Level.par`), and the page does not call it the fewest.
 * - Level 5 is level 2 with a counted repeat, which opens other ways: 4 times "blue: 225, always
 *   -100" passes with one block fewer, in the simulation. It is a par too.
 */
import {
  changeVariable,
  colourIs,
  compare,
  forever,
  ifDo,
  moveBy,
  number,
  offer,
  repeat,
  setNumber,
  setSpeed,
  setVariable,
  variable,
  wait,
  when,
} from '../blocks';
import type { Goal, Level } from '../level';
import { locked, type BlockState } from '../program';
import type { Project } from '../projects';
import type { Scene } from '../scene';
import { zone } from '../units/town';
import { GOAL as JUDGE_GOAL, READING_HINT as JUDGE_READING_HINT } from './ai-wrote-this';

const PROJECT = 'too-hot-too-cold';

// --- The thermometer on the floor ---------------------------------------------------------------

/** Colour sensor D is this far ahead of the robot's middle, mm (the course robot). */
const SENSOR_AHEAD_MM = 24;
/** A square of the mat's faint grid, mm: one turn of the tap of 100 is one square. */
const SQUARE_MM = 100;
/** How long the robot must stay in the green, s. */
const STAY_S = 3;

/** Where the robot starts, so that its sensor D is at `sensorX`. */
const at = (sensorX: number) => ({ xMm: sensorX - SENSOR_AHEAD_MM, yMm: 200, headingDeg: 0 });

/**
 * The long floor thermometer: blue from the left to `blueTo`, one green square from `greenX`, and
 * red after it. Between blue and green the mat is bare: white (level 4's "a little cold").
 */
function thermometer(greenX: number, redTo: number, blueTo = greenX, cold = 'cold'): Scene {
  const strip = (
    id: string,
    label: string,
    colour: 'blue' | 'green' | 'red',
    from: number,
    to: number,
  ) => zone(id, label, colour === 'green' ? 'goal' : 'plain', colour, from, 100, to - from, 200);
  return {
    widthMm: redTo + 50,
    heightMm: 400,
    walls: false,
    grid: true,
    roads: [],
    parcels: [],
    obstacles: [],
    zones: [
      // Its name beside the green: at the other end the robot stands on it.
      { ...strip('cold', cold, 'blue', 50, blueTo), labelRight: true },
      strip('right', 'just right', 'green', greenX, greenX + SQUARE_MM),
      strip('hot', 'too hot', 'red', greenX + SQUARE_MM, redTo),
      // Where the robot's middle is while its sensor D is over the green: what the goal checks.
      {
        ...zone(
          'green',
          'green area',
          'goal',
          'green',
          greenX - SENSOR_AHEAD_MM,
          100,
          SQUARE_MM,
          200,
        ),
        hidden: true,
      },
    ],
  };
}

// --- The program --------------------------------------------------------------------------------

/**
 * The pipe in the wall, beside the child's program: it takes all the water there is in the pipe,
 * and drives it. While the robot drives, what the child's program turns the tap by stays in the
 * pipe, for the next time round. `y`: where it stands, under the whole solution, so that the child's
 * program has room to grow. `speed`: how fast the water comes (`null`: the robot's own speed).
 */
const pipe = (y: number, speed: number | null = null): BlockState => ({
  ...locked(
    when(compare(variable('pipe'), number(0), 'NEQ'), [
      ...(speed === null ? [] : [setSpeed(speed)]),
      forever([
        setVariable('water', variable('pipe')),
        setNumber('pipe', 0),
        moveBy(variable('water')),
      ]),
    ]),
  ),
  x: 40,
  y,
});

/** Under a program with one "if" and a "wait" in its loop, and under one with two. */
const UNDER_ONE = 370;
const UNDER_TWO = 490;

/** "if sensor D sees …: turn the tap by …". */
const tap = (colour: 'BLUE' | 'WHITE' | 'RED', by: number) =>
  ifDo(colourIs(colour), [changeVariable('pipe', by)]);

const VARIABLES = ['pipe', 'water'];

const GOALS: readonly Goal[] = [
  { kind: 'stays', zone: 'green', seconds: STAY_S },
  { kind: 'uses', block: 'mp_wait_seconds', name: 'wait' },
];

const TOOLS = [
  offer(forever()),
  offer(ifDo()),
  offer(colourIs('BLUE')),
  offer(changeVariable('pipe', 100)),
  offer(wait(1)),
];

/** Levels 2 and 5's three showers: the same thermometer, and where the robot starts on it. */
const SHOWER_2 = {
  label: 'Very cold',
  scene: thermometer(600, 1150),
  start: at(150),
  trials: [
    { label: 'Too hot', scene: thermometer(600, 1150), start: at(1050), goals: GOALS },
    { label: 'A little cold', scene: thermometer(600, 1150), start: at(350), goals: GOALS },
  ],
} as const;

const levels: readonly Level[] = [
  {
    id: 'shower-1',
    unit: PROJECT,
    title: 'Wait for it',
    kind: 'fix',
    story:
      'The robot shows how warm the shower is: blue is cold, green is just right, red is too hot. While colour sensor D sees blue, the program turns the tap: “change pipe by 100”. The “when” stack is the pipe in the wall, and you cannot change it. The water needs time to come through: the robot has to drive the way.',
    goal: 'Bring the robot to the green, and let it stay there. Use a “wait”.',
    label: 'Green is near',
    scene: thermometer(400, 1150),
    start: at(150),
    seconds: 14,
    blocks: [offer(wait(0.1)), ...TOOLS.slice(0, 4)],
    program: [forever([tap('BLUE', 100)])],
    defines: [pipe(UNDER_ONE)],
    variables: VARIABLES,
    goals: GOALS,
    trials: [{ label: 'Green is far', scene: thermometer(700, 1150), goals: GOALS }],
    best: 15,
    hints: [
      'Press Run and watch the robot on the green. The program sees the green and stops turning. Why does the robot drive on?',
      'It looked and turned many times before the first water came. All those turns are still in the pipe, on their way.',
      'After each turn, let the water come before you look again: a “wait” at the end of the loop. About how long does the robot need for one square?',
    ],
    solution: [forever([tap('BLUE', 100), wait(1)])],
    // One big turn, right for the near green only.
    blind: [changeVariable('pipe', 300), wait(10)],
  },
  {
    id: 'shower-2',
    unit: PROJECT,
    title: 'Too hot! Too cold!',
    kind: 'fix',
    story:
      'Now the program can turn the tap both ways: more when it is cold, less when it is too hot. It waits for the water too. But the robot runs from cold to hot and back, and never stays in the green.',
    goal: 'Let the robot settle in the green, whether it starts cold or hot. Keep the “wait”.',
    ...SHOWER_2,
    seconds: 12,
    blocks: TOOLS,
    program: [forever([tap('BLUE', 300), tap('RED', -300), wait(2)])],
    defines: [pipe(UNDER_TWO)],
    variables: VARIABLES,
    goals: GOALS,
    best: 18,
    hints: [
      'Count the squares of the grid. How many does the robot drive in one go? And how many squares is the green?',
      'A step that is bigger than the green jumps over it, from one side and then from the other.',
      'A turn of 100 is one square. Look at the numbers in both “change” blocks, 300 and −300.',
    ],
    solution: [forever([tap('BLUE', 100), tap('RED', -100), wait(2)])],
    // Only right from the cold side.
    blind: [forever([tap('BLUE', 100), wait(2)])],
  },
  {
    id: 'shower-3',
    unit: PROJECT,
    title: 'The long pipe',
    kind: 'build',
    story:
      'This shower is at the top of a tall house. Its pipe is long, and the water comes slowly: the answer to each turn is much later than before.',
    goal: 'Let the robot settle in the green, whether it starts cold or hot. Use “wait”.',
    label: 'Very cold',
    scene: thermometer(500, 1050),
    start: at(250),
    seconds: 17,
    blocks: TOOLS,
    program: [],
    defines: [pipe(UNDER_TWO, 6)],
    variables: VARIABLES,
    goals: GOALS,
    trials: [
      { label: 'Too hot', scene: thermometer(500, 1050), start: at(850), goals: GOALS },
      { label: 'A little cold', scene: thermometer(500, 1050), start: at(370), goals: GOALS },
    ],
    best: 19,
    hints: [
      'What does the program do when it is cold, and what when it is too hot? Build it as in the level before, and run it. Is the wait still long enough?',
      'Watch the robot drive one square, and count the seconds: that is how late the answer comes here.',
      'The wait must be a little longer than the way of one square: more than 3 seconds.',
    ],
    solution: [forever([tap('BLUE', 100), tap('RED', -100), wait(4)])],
    naive: [forever([tap('BLUE', 100), tap('RED', -100), wait(2)])],
    blind: [forever([tap('BLUE', 100), wait(4)])],
  },
  {
    id: 'shower-4',
    unit: PROJECT,
    title: 'Big mistake, big turn',
    kind: 'fix',
    story:
      'The bus comes soon! This pipe is quick, and the program is right, but it takes small steps all the way. Blue is very cold now. White, just before the green, is only a little cold.',
    goal: 'Be in the green sooner, and stay there: you have 10 seconds in all. Keep the “wait”.',
    label: 'Green is far',
    scene: thermometer(1200, 1500, 900, 'very cold'),
    start: at(145),
    seconds: 10,
    blocks: [...TOOLS.slice(0, 2), offer(colourIs('WHITE')), ...TOOLS.slice(2)],
    program: [forever([tap('BLUE', 100), tap('WHITE', 100), wait(1.5)])],
    defines: [pipe(UNDER_TWO, 100)],
    variables: VARIABLES,
    goals: GOALS,
    trials: [
      {
        label: 'Green is nearer',
        scene: thermometer(1000, 1500, 900, 'very cold'),
        start: at(155),
        goals: GOALS,
      },
      {
        label: 'Green is near',
        scene: thermometer(700, 1500, 500, 'very cold'),
        start: at(150),
        goals: GOALS,
      },
    ],
    best: 19,
    par: true,
    hints: [
      'When you are far away from the green, is a small step enough? And when you are close, is a big step safe?',
      'The program knows whether it is very cold or a little cold. It can turn by a different number each time.',
      'Leave the small step on white. Make the step on blue bigger, but not so big that it jumps over white and green.',
    ],
    solution: [forever([tap('BLUE', 300), tap('WHITE', 100), wait(1.5)])],
    // The same big step everywhere jumps over the green.
    naive: [forever([tap('BLUE', 300), tap('WHITE', 300), wait(1.5)])],
    blind: [changeVariable('pipe', 1100), wait(9)],
  },
  {
    id: 'shower-5',
    unit: PROJECT,
    title: 'Tell the AI about the pipe',
    kind: 'judge',
    story:
      'Somebody asked an AI for a shower program, and told it how late the water comes. The other stack is the pipe again.',
    goal: JUDGE_GOAL,
    ...SHOWER_2,
    aiAnswer: {
      request:
        'Make my shower just right, from cold or from hot. A turn of 100 needs almost one second to come through the pipe.',
      answer:
        'The program looks, turns the tap by one square at most, and waits 1 second before it looks again. It does that 10 times.',
      right: true,
      why: 'Each wait is as long as the way through the pipe, so the program always looks at the answer to its last turn. And one square cannot jump over the green. The AI could only get this right because somebody told it about the pipe. An AI knows only what you tell it.',
    },
    blocks: [offer(repeat(10)), ...TOOLS.slice(1)],
    program: [repeat(10, [tap('BLUE', 100), tap('RED', -100), wait(1)])],
    defines: [pipe(UNDER_TWO)],
    variables: VARIABLES,
    goals: GOALS,
    best: 18,
    par: true,
    hints: [
      JUDGE_READING_HINT,
      'Two questions decide it. Is each wait long enough for the water to come? And can one step jump over the green?',
    ],
    solution: [repeat(10, [tap('BLUE', 100), tap('RED', -100), wait(1)])],
    blind: [repeat(10, [tap('BLUE', 100), wait(1)])],
  },
];

export const TOO_HOT_TOO_COLD: Project = {
  id: PROJECT,
  number: 10,
  title: 'Too hot! Too cold!',
  about: 'The shower answers late. Turn the tap a little, wait, and look again.',
  trial: true,
  realThing:
    'You turn the tap, and the shower is still cold. So you turn it more, and more. Then all the hot water comes at once: too hot! The water you feel left the tap a moment ago, and what you turned since then is still in the pipe. An oven, a heater and a big ship are like that too: they answer late. People who steer them turn a little, wait for the answer, and look again.',
  program:
    'The robot shows how warm the shower is, on a long thermometer on the floor. Your program looks at the colour and turns the tap. But every turn goes through a pipe first: the robot needs time to drive it. You make the shower settle in the green, with a short pipe, a long one, and little time.',
  need: 'No real robot: every level runs in 3D on the screen.',
  grownUps:
    'Five short levels about one idea: when the answer comes late, hurrying makes it worse. A small step, a wait, a look; then how big the step may be, how long the wait must be, and a bigger step for a bigger mistake. Nothing is hidden: the pipe is a stack of blocks the child can read, and the delay is the time the robot needs to drive. About 30 minutes. Units 3 (colour sensors) and 6 (variables) make it easier. A question to ask afterwards: where else does the answer come late?',
  levels,
};
