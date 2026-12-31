/**
 * Unit 4, Lines (ADR 0022): Parcel Town's black roads, 20 mm wide, and the course robot's two
 * colour sensors, 32 mm apart: one on each side of a road (ADR 0021's spacing for a 20 mm line).
 * Follow a road to a crossing line wherever it bends, follow one edge for a distance, line up on a
 * line to drive straight into a narrow garage, fix a follower with its sensors swapped, and take
 * a road through a junction. The two bonus levels are harder: count crossings on two roads, and
 * go round two blocks on the roads with a loop in a loop.
 */
import {
  colourIs,
  followBetweenUntil,
  followLine,
  ifElse,
  lineUp,
  move,
  offer,
  repeat,
  turn,
} from '../blocks';
import type { Level, Unit } from '../level';
import type { Road } from '../scene';
import { depot, flag, town as scene, zone } from './town';

/** A quarter circle of road from `from`, turning left (counter-clockwise) about `centre`. */
function arc(centre: readonly [number, number], radius: number, fromDeg: number, toDeg: number) {
  const points: [number, number][] = [];
  const step = fromDeg < toDeg ? 5 : -5;
  for (let deg = fromDeg; step > 0 ? deg <= toDeg : deg >= toDeg; deg += step) {
    const a = (deg * Math.PI) / 180;
    points.push([
      Math.round((centre[0] + radius * Math.cos(a)) * 10) / 10,
      Math.round((centre[1] + radius * Math.sin(a)) * 10) / 10,
    ]);
  }
  return points;
}

const ROAD = 20;
const road = (points: (readonly [number, number])[]): Road => ({ points, widthMm: ROAD });
/** A line across a road going up the mat at `x`, at height `y`. */
const stopLine = (x: number, y: number): Road =>
  road([
    [x - 60, y],
    [x + 60, y],
  ]);

/** The road east from the depot, bending north at `bendX`, to a stop line at `stopY`. */
function bendRoad(bendX: number, stopY: number) {
  const radius = 150;
  return [
    road([
      [80, 300],
      [bendX - radius, 300],
      ...arc([bendX - radius, 300 + radius], radius, -90, 0),
      [bendX, stopY + 40],
    ]),
    stopLine(bendX, stopY),
  ];
}

/**
 * Where a road ends at a house: the house beside the road, beyond its stop line, and the place
 * before the line to stop in. A colour under the road would look like a line to the sensors.
 */
const houseAt = (x: number, y: number, label: string, colour: 'green' | 'blue' | 'yellow') => [
  zone('house-picture', label, 'plain', colour, x + 25, y + 15, 170, 150),
  { ...zone('house', label, 'goal', 'grey', x - 60, y - 90, 120, 110), hidden: true },
];

const bendScene = (bendX: number, stopY: number) =>
  scene([depot(200, 300), ...houseAt(bendX, stopY, 'Green house', 'green')], {
    grid: false,
    roads: bendRoad(bendX, stopY),
  });

/** A road east through a crossing at `crossX`, and a road across it north to a stop line at `stopY`. */
const junctionScene = (crossX: number, stopY: number) =>
  scene([depot(200, 300), ...houseAt(crossX, stopY, 'Yellow house', 'yellow')], {
    grid: false,
    roads: [
      road([
        [80, 300],
        [1120, 300],
      ]),
      // Across the road too, so both sensors find it: a crossing, not a T.
      road([
        [crossX, 200],
        [crossX, stopY + 40],
      ]),
      stopLine(crossX, stopY),
    ],
  });

/**
 * A road east with two side roads crossing it, at `firstX` and `secondX`; the Blue house is up
 * the second, at a line across it at `stopY`, and the Green house up the first.
 */
const twoCrossings = (firstX: number, secondX: number, stopY: number) =>
  scene(
    [
      depot(200, 300),
      zone('decoy', 'Green house', 'plain', 'green', firstX + 25, 520, 150, 130),
      ...houseAt(secondX, stopY, 'Blue house', 'blue'),
    ],
    {
      grid: false,
      roads: [
        road([
          [80, 300],
          [1120, 300],
        ]),
        road([
          [firstX, 200],
          [firstX, 600],
        ]),
        road([
          [secondX, 200],
          [secondX, stopY + 40],
        ]),
        stopLine(secondX, stopY),
      ],
    },
  );

/**
 * A road east to a line across its end at x 700, and a card just past it, blue or green: the Blue
 * house above the road's end, the Green house below.
 */
const readAtTheEnd = (card: 'blue' | 'green') =>
  scene(
    [
      depot(200, 450),
      zone('card', `${card === 'blue' ? 'Blue' : 'Green'} card`, 'plain', card, 715, 410, 90, 80),
      zone('blue', 'Blue house', 'goal', 'blue', 640, 620, 180, 180),
      zone('green', 'Green house', 'goal', 'green', 640, 100, 180, 180),
    ],
    {
      grid: false,
      roads: [
        road([
          [80, 450],
          [690, 450],
        ]),
        road([
          [690, 390],
          [690, 510],
        ]),
      ],
    },
  );

/**
 * A road east with three side roads crossing it, at `xs`; the third goes on north through a
 * crossing at `crossY`, where a road east leads to a line across it at `stopX`, by the Blue house.
 */
const thirdThenRight = (xs: readonly [number, number, number], crossY: number, stopX: number) =>
  scene(
    [
      depot(200, 200),
      zone('house-picture', 'Blue house', 'plain', 'blue', stopX - 160, crossY + 60, 150, 130),
      {
        ...zone('house', 'Blue house', 'goal', 'grey', stopX - 110, crossY - 60, 110, 120),
        hidden: true,
      },
    ],
    {
      grid: false,
      roads: [
        road([
          [80, 200],
          [1120, 200],
        ]),
        ...xs.slice(0, 2).map((x) =>
          road([
            [x, 100],
            [x, 420],
          ]),
        ),
        road([
          [xs[2], 100],
          [xs[2], crossY + 120],
        ]),
        road([
          [xs[2] - 60, crossY],
          [stopX, crossY],
        ]),
        road([
          [stopX, crossY - 60],
          [stopX, crossY + 60],
        ]),
      ],
    },
  );

/**
 * Two city blocks side by side, with roads all round them that cross at every corner: roads
 * across at `bottom` and `top`, and up at each of `xs`. A flag on the top road of each block, and
 * the finish on the second block's far corner. Each block keeps 90 mm from the roads' middles, so
 * the robot turning on a corner does not touch it.
 */
const twoBlocks = (xs: readonly [number, number, number], bottom: number, top: number) => {
  const block = (id: string, label: string, colour: 'red' | 'blue', left: number, right: number) =>
    zone(
      id,
      label,
      'keep-out',
      colour,
      left + 90,
      bottom + 90,
      right - left - 180,
      top - bottom - 180,
    );
  return scene(
    [
      block('red-block', 'Red block', 'red', xs[0], xs[1]),
      block('blue-block', 'Blue block', 'blue', xs[1], xs[2]),
      flag('flag-1', 'flag 1', (xs[0] + xs[1]) / 2, top),
      flag('flag-2', 'flag 2', (xs[1] + xs[2]) / 2, top),
      zone('finish', 'finish', 'goal', 'grey', xs[2] - 70, bottom - 70, 140, 140),
    ],
    {
      grid: false,
      roads: [
        road([
          [60, bottom],
          [1140, bottom],
        ]),
        road([
          [60, top],
          [1140, top],
        ]),
        ...xs.map((x) =>
          road([
            [x, bottom - 100],
            [x, top + 100],
          ]),
        ),
      ],
    },
  );
};

const FOLLOW = [offer(followBetweenUntil())];

const levels: Level[] = [
  {
    id: 'lines-1',
    unit: 'lines',
    title: 'Follow the road',
    kind: 'build',
    story:
      'The road to the Green house bends, and not always in the same place. A black line across the road marks the house. The robot keeps the road between its two colour sensors.',
    goal: 'Follow the road to the line across it at the Green house.',
    label: 'Short road',
    scene: bendScene(700, 700),
    start: { xMm: 200, yMm: 300, headingDeg: 0 },
    blocks: FOLLOW,
    blockScale: 0.7,
    program: [],
    goals: [{ kind: 'robot-in', zone: 'house' }],
    trials: [
      {
        label: 'Long road',
        scene: bendScene(950, 620),
        goals: [{ kind: 'robot-in', zone: 'house' }],
      },
    ],
    best: 1,
    hints: [
      'One block can do it all: it follows the road and stops at the line across it.',
      'Sensor D is on the robot’s left, C on its right: the road goes between them.',
      'Use “follow the line between D and C until both see a crossing line”.',
    ],
    solution: [followBetweenUntil()],
    blind: [move(500), turn(-90), move(380)],
  },
  {
    id: 'lines-2',
    unit: 'lines',
    title: 'One edge of the road',
    kind: 'build',
    story:
      'One sensor can follow a road too: it keeps to one edge of it, black on one side and white on the other. Follow the winding road to the Blue house.',
    goal: 'Follow the road with one sensor and stop in the Blue house.',
    scene: scene(
      [
        depot(200, 300),
        zone('house-picture', 'Blue house', 'plain', 'blue', 800, 680, 200, 170),
        { ...zone('house', 'Blue house', 'goal', 'grey', 800, 570, 200, 160), hidden: true },
      ],
      {
        grid: false,
        roads: [
          road([
            [80, 300],
            [450, 300],
            ...arc([450, 450], 150, -90, 0),
            [600, 500],
            ...arc([750, 500], 150, 180, 90).map(([x, y]) => [x, y] as [number, number]),
            [1100, 650],
          ]),
        ],
      },
    ),
    // Sensor C (16 mm right of the middle) starts on the road's lower edge.
    start: { xMm: 200, yMm: 306, headingDeg: 0 },
    blocks: [offer(followLine(300, 'C', 'RIGHT'))],
    blockScale: 0.7,
    program: [],
    goals: [{ kind: 'robot-in', zone: 'house' }],
    best: 1,
    hints: [
      'Sensor C, on the robot’s right, starts on the road’s right edge: the road is on its left.',
      'The road from the depot to the Blue house is about 900 mm long.',
      'Use “follow the line with C on its right edge for 900 mm”.',
    ],
    solution: [followLine(900, 'C', 'RIGHT')],
  },
  {
    id: 'lines-3',
    unit: 'lines',
    title: 'Straight into the garage',
    kind: 'build',
    story:
      'The robot starts a little crooked, and the garage is narrow. Line up on the black line first: then the robot points straight up the mat.',
    goal: 'Park the whole robot inside the narrow garage.',
    scene: scene([depot(400, 200), zone('garage', 'garage', 'goal', 'grey', 390, 560, 200, 260)], {
      grid: false,
      roads: [
        road([
          [100, 450],
          [900, 450],
        ]),
      ],
    }),
    start: { xMm: 400, yMm: 200, headingDeg: 70 },
    blocks: [offer(lineUp()), offer(move(100))],
    blockScale: 0.7,
    program: [],
    goals: [{ kind: 'robot-inside', zone: 'garage' }],
    best: 2,
    hints: [
      'Drive straight from the start and the robot ends crooked, half out of the garage.',
      '“line up on the line” drives to the line and turns the robot until both sensors are on it.',
      'line up on the line going forward, then move forward 250 mm.',
    ],
    solution: [lineUp(), move(250)],
  },
  {
    id: 'lines-4',
    unit: 'lines',
    title: 'Crossed sensors',
    kind: 'fix',
    story:
      'This follower should take the robot to the Green house, but it drives off the road. Look at which sensor is on which side.',
    goal: 'Fix the follower so the robot reaches the Green house on both roads.',
    label: 'Short road',
    scene: bendScene(700, 700),
    start: { xMm: 200, yMm: 300, headingDeg: 0 },
    blocks: FOLLOW,
    blockScale: 0.7,
    program: [followBetweenUntil('C', 'D')],
    goals: [{ kind: 'robot-in', zone: 'house' }],
    trials: [
      {
        label: 'Long road',
        scene: bendScene(950, 620),
        goals: [{ kind: 'robot-in', zone: 'house' }],
      },
    ],
    best: 1,
    hints: [
      'D is the sensor on the robot’s left, C the one on its right.',
      'The block must name the left sensor first, then the right one.',
      'Make it “follow the line between D and C …”.',
    ],
    solution: [followBetweenUntil()],
    blind: [move(500), turn(-90), move(380)],
  },
  {
    id: 'lines-5',
    unit: 'lines',
    title: 'Left at the crossing',
    kind: 'challenge',
    story:
      'The Yellow house is up the road that turns off at the crossing, and the crossing is not always in the same place. Follow the road to the crossing, turn onto the side road, and follow it to the house.',
    goal: 'Take the side road at the crossing to the Yellow house.',
    label: 'Near crossing',
    scene: junctionScene(700, 700),
    start: { xMm: 200, yMm: 300, headingDeg: 0 },
    blocks: [offer(followBetweenUntil()), offer(move(100)), offer(turn(90))],
    blockScale: 0.7,
    program: [],
    goals: [{ kind: 'robot-in', zone: 'house' }],
    trials: [
      {
        label: 'Far crossing',
        scene: junctionScene(950, 620),
        goals: [{ kind: 'robot-in', zone: 'house' }],
      },
    ],
    best: 4,
    par: true,
    hints: [
      'The follower stops when both sensors see the side road: the crossing.',
      'The sensors are 24 mm ahead of the wheels. Drive a little on, so the robot turns on the crossing, then turn left.',
      'follow the line until both see a crossing line, move forward 30 mm, turn left 90°, follow the line until both see a crossing line.',
    ],
    solution: [followBetweenUntil(), move(30), turn(-90), followBetweenUntil()],
    blind: [move(500), turn(-90), move(370)],
  },
  {
    id: 'lines-6',
    unit: 'lines',
    title: 'The second side road',
    kind: 'build',
    story:
      'The Blue house is up the second side road, not the first, and the side roads are not always in the same places. At each crossing the follower stops; the robot must count crossings, not millimetres. The same few blocks twice: that is a loop.',
    goal: 'Go past the first side road, take the second, and follow it to the Blue house.',
    label: 'Side roads close',
    scene: twoCrossings(500, 800, 650),
    start: { xMm: 200, yMm: 300, headingDeg: 0 },
    blocks: [offer(followBetweenUntil()), offer(move(30)), offer(turn(90)), offer(repeat(2))],
    blockScale: 0.7,
    program: [],
    goals: [{ kind: 'robot-in', zone: 'house' }],
    trials: [
      {
        label: 'Side roads far apart',
        scene: twoCrossings(450, 950, 600),
        goals: [{ kind: 'robot-in', zone: 'house' }],
      },
    ],
    best: 5,
    par: true,
    hints: [
      'Follow to a crossing, then drive 30 mm on, off it, so the next follow does not stop at once.',
      'Do that twice with “repeat 2 times”, then turn left onto the side road and follow it.',
      'repeat 2 times: follow the line until both see a crossing line, move forward 30 mm. Then turn left 90°, follow the line until both see a crossing line.',
    ],
    solution: [repeat(2, [followBetweenUntil(), move(30)]), turn(-90), followBetweenUntil()],
    blind: [move(600), turn(-90), move(320)],
  },
  {
    id: 'lines-7',
    unit: 'lines',
    title: 'Where does the follower stop?',
    kind: 'predict',
    story:
      'The road goes past a side road to a line across it at the end. The program is one block: follow the line until both sensors see a crossing line. Read it carefully: what do the sensors meet first?',
    goal: 'Choose where the robot will stop, then run the program to see.',
    // Grey places on the road: the follower takes a line to be darker than half-way, and grey
    // reflects about two thirds of the light, so the sensors do not take these for lines.
    scene: scene(
      [
        depot(200, 300),
        zone('a', 'A', 'plain', 'grey', 460, 240, 140, 120),
        zone('b', 'B', 'plain', 'grey', 830, 240, 100, 120),
        zone('c', 'C', 'plain', 'grey', 500, 470, 100, 100),
      ],
      {
        grid: false,
        roads: [
          road([
            [80, 300],
            [940, 300],
          ]),
          road([
            [550, 200],
            [550, 600],
          ]),
          road([
            [940, 240],
            [940, 360],
          ]),
        ],
      },
    ),
    start: { xMm: 200, yMm: 300, headingDeg: 0 },
    blocks: [offer(followBetweenUntil())],
    program: [followBetweenUntil()],
    goals: [{ kind: 'robot-in', zone: 'a' }],
    best: 1,
    hints: [
      'The block stops when both sensors see a line across the road: any line.',
      'Which line across the road comes first: the side road, or the line at the end?',
      'The side road crosses the road first: the robot stops there, at A.',
    ],
    solution: [followBetweenUntil()],
    prediction: { question: 'Where will the robot stop?', choices: ['a', 'b', 'c'], answer: 'a' },
  },
  {
    id: 'lines-9',
    unit: 'lines',
    title: 'Follow, then read',
    kind: 'challenge',
    story:
      'At the end of the road, past the line across it, lies a card. Blue sends the robot up to the Blue house, green sends it down to the Green house. The card’s colour changes from run to run. Follow the road, drive on until the sensors are over the card, and let the colour decide.',
    goal: 'Follow the road to its end, read the card, and go to the house of its colour.',
    label: 'Blue card',
    scene: readAtTheEnd('blue'),
    start: { xMm: 200, yMm: 450, headingDeg: 0 },
    blocks: [
      offer(followBetweenUntil()),
      offer(move(60)),
      offer(turn(90)),
      offer(ifElse()),
      offer(colourIs('BLUE')),
    ],
    blockScale: 0.7,
    program: [],
    goals: [{ kind: 'robot-in', zone: 'blue' }],
    trials: [
      {
        label: 'Green card',
        scene: readAtTheEnd('green'),
        goals: [{ kind: 'robot-in', zone: 'green' }],
      },
    ],
    best: 8,
    par: true,
    hints: [
      'The follower stops at the line across the road’s end. The card is just past it: drive 60 mm on.',
      'Then “if D sees blue”: up to the Blue house; else: down to the Green house.',
      'follow the line between D and C until both see a crossing line, move forward 60 mm, then if D sees blue: turn left 90°, move forward 250 mm; else: turn right 90°, move forward 250 mm.',
    ],
    solution: [
      followBetweenUntil(),
      move(60),
      ifElse(colourIs('BLUE'), [turn(-90), move(250)], [turn(90), move(250)]),
    ],
    blind: [followBetweenUntil(), move(60), turn(-90), move(250)],
  },
  {
    id: 'lines-8',
    unit: 'lines',
    title: 'A road for real',
    kind: 'guide',
    story:
      'Following a road on the screen is easy: the road is perfectly black and the floor perfectly white. Make a real road with black tape, and try the follower from level 4-1.',
    goal: 'Run 4-1’s program on the real robot, on a road of black tape.',
    scene: bendScene(700, 700),
    start: { xMm: 200, yMm: 300, headingDeg: 0 },
    blocks: [],
    program: [],
    goals: [],
    best: 0,
    hints: [
      'Tick each step when you have done it.',
      'Ask a grown-up for help with the computer steps.',
    ],
    solution: [],
    steps: [
      {
        text: 'Pass level 4-1, Follow the road, on the screen.',
        link: { href: '/learn/lines-1', label: '4-1' },
      },
      {
        text: 'On 4-1’s page, open Set it up for real. Press Download the mat picture and have it printed at its real size, or make the road on the floor with black tape, 20 mm wide, with the bend and the line across it where the list says.',
      },
      {
        text: 'On 4-1’s page, press On the real robot. On the Blocks page, press Open it, connect the hub, and press Run.',
      },
      {
        text: 'Does the robot follow the bend and stop at the line across the road?',
      },
      {
        text: 'If it loses the road, look at the floor: shiny, dark or patterned floors make it hard. A sheet of white paper or card under the road helps.',
      },
    ],
  },
  {
    id: 'lines-10',
    unit: 'lines',
    title: 'Bonus: Third on the left',
    kind: 'challenge',
    story:
      'A harder one, for when the unit felt easy. The Blue house is up the third side road on the left, then along the first road on the right, to the line across its end. The side roads are somewhere else every day, so count crossings, not millimetres.',
    goal: 'Take the third side road on the left, then the first road on the right, to the Blue house.',
    label: 'Roads close',
    scene: thirdThenRight([400, 600, 800], 550, 1050),
    start: { xMm: 200, yMm: 200, headingDeg: 0 },
    blocks: [offer(followBetweenUntil()), offer(move(30)), offer(turn(90)), offer(repeat(3))],
    blockScale: 0.7,
    program: [],
    goals: [{ kind: 'robot-in', zone: 'house' }],
    trials: [
      {
        label: 'Roads very close',
        scene: thirdThenRight([350, 500, 650], 650, 950),
        goals: [{ kind: 'robot-in', zone: 'house' }],
      },
      {
        label: 'Roads far apart',
        scene: thirdThenRight([380, 640, 900], 450, 1100),
        goals: [{ kind: 'robot-in', zone: 'house' }],
      },
    ],
    best: 8,
    par: true,
    hints: [
      'As in 4-6: follow to a crossing, then drive 30 mm on, off it. Three times, with a repeat block.',
      'Turn left onto the third side road and follow it to the next crossing. Drive 30 mm on, so the robot turns on the crossing, then turn right and follow the road to the line at its end.',
      'repeat 3 times: follow the line until both see a crossing line, move forward 30 mm. Then turn left 90°, follow until a crossing, move forward 30 mm, turn right 90°, follow until a crossing.',
    ],
    solution: [
      repeat(3, [followBetweenUntil(), move(30)]),
      turn(-90),
      followBetweenUntil(),
      move(30),
      turn(90),
      followBetweenUntil(),
    ],
    blind: [move(600), turn(-90), move(350), turn(90), move(216)],
  },
  {
    id: 'lines-11',
    unit: 'lines',
    title: 'Bonus: Round two blocks',
    kind: 'challenge',
    story:
      'A harder one. The night guard of 2-5 now drives on the roads, and the blocks are a different size every night. Go round the Red block, past its flag, then on round the Blue block, past its flag, and stop at the finish. Every corner is a crossing: let the follower find them, and count them.',
    goal: 'Go round both blocks on the roads, past both flags, and stop at the finish.',
    label: 'Small blocks',
    scene: twoBlocks([250, 550, 850], 250, 600),
    start: { xMm: 330, yMm: 250, headingDeg: 0 },
    blocks: [offer(followBetweenUntil()), offer(move(30)), offer(turn(90)), offer(repeat(4))],
    blockScale: 0.7,
    program: [],
    goals: [
      { kind: 'visit', zone: 'flag-1' },
      { kind: 'visit', zone: 'flag-2' },
      { kind: 'avoid', zone: 'red-block' },
      { kind: 'avoid', zone: 'blue-block' },
      { kind: 'robot-in', zone: 'finish' },
    ],
    trials: [
      {
        label: 'Big blocks',
        scene: twoBlocks([200, 500, 900], 200, 650),
        start: { xMm: 280, yMm: 200, headingDeg: 0 },
        goals: [
          { kind: 'visit', zone: 'flag-1' },
          { kind: 'visit', zone: 'flag-2' },
          { kind: 'avoid', zone: 'red-block' },
          { kind: 'avoid', zone: 'blue-block' },
          { kind: 'robot-in', zone: 'finish' },
        ],
      },
    ],
    best: 7,
    par: true,
    seconds: 60,
    hints: [
      'One side of a block: follow the line until both see a crossing line, move forward 30 mm, turn left 90°. Four sides go round the block.',
      'After going round a block, follow to the next crossing and drive 30 mm on: that is the next block’s corner. Round a block and move on, twice: a loop in a loop, as in 2-5.',
      'repeat 2 times: (repeat 4 times: follow the line until both see a crossing line, move forward 30 mm, turn left 90°), then follow the line until both see a crossing line, move forward 30 mm.',
    ],
    solution: [
      repeat(2, [
        repeat(4, [followBetweenUntil(), move(30), turn(-90)]),
        followBetweenUntil(),
        move(30),
      ]),
    ],
    // Small blocks' sides in millimetres, without looking at the roads.
    blind: [
      move(220),
      turn(-90),
      move(350),
      turn(-90),
      move(300),
      turn(-90),
      move(350),
      turn(-90),
      move(600),
      turn(-90),
      move(350),
      turn(-90),
      move(300),
      turn(-90),
      move(350),
      turn(-90),
      move(300),
    ],
  },
];

export const LINES: Unit = {
  id: 'lines',
  number: 4,
  title: 'Lines',
  about: 'Follow a road with the colour sensors, and line up on a line to know where you are.',
  levels,
};
