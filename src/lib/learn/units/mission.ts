/**
 * Unit 10, The mission (ADR 0022): a WRO RoboMission Elementary style job that uses everything:
 * moves, the claw, the colour sensor, "if … else …" and a block of your own. Two parcels stand on
 * cards along the street; each card's colour, which changes from run to run as a WRO mat's random
 * pieces do, says which house the parcel goes to. Deliver both and drive home to the start area,
 * within WRO's two minutes. Two bonus levels end the unit: three parcels on cards of three colours
 * against the clock, and a card that decides the whole way round road works.
 */
import {
  call,
  clawTo,
  clawZero,
  closeClaw,
  colourIs,
  define,
  followBetweenUntil,
  ifElse,
  lineUp,
  move,
  offer,
  openClaw,
  repeat,
  setSpeed,
  turn,
} from '../blocks';
import type { Goal, Level, Unit } from '../level';
import type { Parcel, Road, Scene } from '../scene';
import { depot, town, zone } from './town';

type Card = 'blue' | 'green';

/** A parcel for the claw (32 mm), 80 mm ahead of the wheels where the robot stops for it. */
const parcel = (id: string, label: string, xMm: number): Parcel => ({
  id,
  label,
  colour: 'yellow',
  xMm,
  yMm: 450,
  sizeMm: 32,
  heightMm: 40,
  massG: 40,
});

const cardName = (card: Card) => (card === 'blue' ? 'Blue' : 'Green');

/** The street: the start area, two parcels on cards, and a Blue and a Green house for each. */
function street(first: Card, second: Card): Scene {
  return town(
    [
      zone('home', 'start area', 'goal', 'grey', 80, 330, 240, 240),
      zone('card-1', `${cardName(first)} card`, 'plain', first, 440, 410, 120, 80),
      zone('card-2', `${cardName(second)} card`, 'plain', second, 840, 410, 120, 80),
      zone('blue-1', 'Blue house 1', 'goal', 'blue', 350, 650, 200, 200),
      zone('green-1', 'Green house 1', 'goal', 'green', 350, 40, 200, 200),
      zone('blue-2', 'Blue house 2', 'goal', 'blue', 750, 650, 200, 200),
      zone('green-2', 'Green house 2', 'goal', 'green', 750, 40, 200, 200),
    ],
    {
      grid: false,
      parcels: [parcel('parcel-1', 'first parcel', 530), parcel('parcel-2', 'second parcel', 930)],
    },
  );
}

const goals = (first: Card, second: Card): Goal[] => [
  { kind: 'parcel-in', parcel: 'parcel-1', zone: `${first}-1` },
  { kind: 'carried', parcel: 'parcel-1' },
  { kind: 'parcel-in', parcel: 'parcel-2', zone: `${second}-2` },
  { kind: 'carried', parcel: 'parcel-2' },
  { kind: 'robot-in', zone: 'home' },
];

/** Grab the parcel ahead, take it to the house its card says, let it go, and come back. */
const DELIVER = [
  closeClaw(),
  ifElse(
    colourIs('BLUE'),
    [turn(-90), move(300), openClaw(), move(300, 'BACKWARD'), turn(90)],
    [turn(90), move(300), openClaw(), move(300, 'BACKWARD'), turn(-90)],
  ),
];

type Sort = 'red' | 'blue' | 'green';
const SORT_NAME: Record<Sort, string> = { red: 'Red', blue: 'Blue', green: 'Green' };

/**
 * One parcel on a card of three colours, and a house for each: the Blue house above the street,
 * the Green house below it, and the Red house straight on.
 */
function threeWays(card: Sort): Scene {
  return town(
    [
      zone('home', 'start area', 'start', 'grey', 80, 330, 240, 240),
      zone('card', `${SORT_NAME[card]} card`, 'plain', card, 440, 410, 120, 80),
      zone('blue', 'Blue house', 'goal', 'blue', 350, 650, 200, 200),
      zone('green', 'Green house', 'goal', 'green', 350, 40, 200, 200),
      zone('red', 'Red house', 'goal', 'red', 730, 350, 200, 200),
    ],
    { grid: false, parcels: [parcel('parcel', 'parcel', 530)] },
  );
}

const sorted = (card: Sort): Goal[] => [
  { kind: 'parcel-in', parcel: 'parcel', zone: card },
  { kind: 'carried', parcel: 'parcel' },
];

const road = (points: (readonly [number, number])[]): Road => ({ points, widthMm: 20 });

/** A quarter circle of road turning left about `centre`, from `fromDeg` to `toDeg`. */
function arc(centre: readonly [number, number], radius: number, fromDeg: number, toDeg: number) {
  const points: [number, number][] = [];
  for (let deg = fromDeg; deg <= toDeg; deg += 5) {
    const a = (deg * Math.PI) / 180;
    points.push([
      Math.round((centre[0] + radius * Math.cos(a)) * 10) / 10,
      Math.round((centre[1] + radius * Math.sin(a)) * 10) / 10,
    ]);
  }
  return points;
}

/**
 * The road out to the farm: east from the start area, bending north at `bendX` to a line across
 * it at `stopY`, where a parcel waits just past the line. A second line across the road at
 * x = 260, behind the robot at the start, marks home.
 */
function farmRoad(bendX: number, stopY: number): Scene {
  const radius = 150;
  return town(
    [
      zone('home', 'start area', 'start', 'grey', 80, 220, 240, 160),
      zone('farm', 'Farm', 'plain', 'green', bendX + 40, stopY - 40, 170, 150),
    ],
    {
      grid: false,
      roads: [
        road([
          [200, 300],
          [bendX - radius, 300],
          ...arc([bendX - radius, 300 + radius], radius, -90, 0),
          [bendX, stopY + 40],
        ]),
        road([
          [bendX - 60, stopY],
          [bendX + 60, stopY],
        ]),
        road([
          [260, 240],
          [260, 360],
        ]),
      ],
      // The follower stops with its wheels about 30 mm short of the line: the parcel is 80 mm
      // ahead of them, between the open fingers (as in unit 7).
      parcels: [{ ...parcel('parcel', 'parcel', bendX), yMm: stopY + 50 }],
    },
  );
}

const FARM_GOALS: Goal[] = [
  { kind: 'parcel-in', parcel: 'parcel', zone: 'home' },
  { kind: 'carried', parcel: 'parcel' },
];

type Busy = 'blue' | 'yellow' | 'green';
const BUSY_NAME: Record<Busy, string> = { blue: 'Blue', yellow: 'Yellow', green: 'Green' };

/**
 * Busy day: two parcels on cards along the street, each card blue, yellow or green. For each
 * parcel: the Blue house far up, the Yellow house near up, the Green house down.
 */
function busyStreet(first: Busy, second: Busy): Scene {
  const houses = (n: number, x: number) => [
    zone(`blue-${n}`, `Blue house ${n}`, 'goal', 'blue', x, 740, 200, 150),
    zone(`yellow-${n}`, `Yellow house ${n}`, 'goal', 'yellow', x, 560, 200, 160),
    zone(`green-${n}`, `Green house ${n}`, 'goal', 'green', x, 40, 200, 200),
  ];
  return town(
    [
      zone('home', 'start area', 'goal', 'grey', 80, 330, 240, 240),
      zone('card-1', `${BUSY_NAME[first]} card`, 'plain', first, 440, 410, 120, 80),
      zone('card-2', `${BUSY_NAME[second]} card`, 'plain', second, 840, 410, 120, 80),
      ...houses(1, 350),
      ...houses(2, 750),
    ],
    {
      grid: false,
      // 82 mm ahead of the wheels where the robot stops, the middle of what the claw grips.
      parcels: [parcel('parcel-1', 'first parcel', 532), parcel('parcel-2', 'second parcel', 932)],
    },
  );
}

const busyGoals = (first: Busy, second: Busy): Goal[] => [
  { kind: 'parcel-in', parcel: 'parcel-1', zone: `${first}-1` },
  { kind: 'carried', parcel: 'parcel-1' },
  { kind: 'parcel-in', parcel: 'parcel-2', zone: `${second}-2` },
  { kind: 'carried', parcel: 'parcel-2' },
  { kind: 'robot-in', zone: 'home' },
];

/** Up `mm`, let go by opening the claw to 0, and back down to the street facing along it. */
const upAndBack = (mm: number, way: 'up' | 'down') => [
  turn(way === 'up' ? -90 : 90),
  move(mm),
  clawTo(0),
  move(mm, 'BACKWARD'),
  turn(way === 'up' ? 90 : -90),
];

const BUSY_DELIVER = [
  closeClaw(),
  ifElse(colourIs('BLUE'), upAndBack(330, 'up'), [
    ifElse(colourIs('YELLOW'), upAndBack(140, 'up'), upAndBack(300, 'down')),
  ]),
];

/**
 * The long street (1600 mm): the start area, three parcels on cards, and a Blue house above and a
 * Green house below each card.
 */
function longStreet(cards: readonly [Card, Card, Card]): Scene {
  const xs = [440, 840, 1240] as const;
  return town(
    [
      zone('home', 'start area', 'goal', 'grey', 80, 330, 240, 240),
      ...cards.flatMap((card, k) => [
        zone(`card-${k + 1}`, `${cardName(card)} card`, 'plain', card, xs[k]!, 410, 120, 80),
        zone(`blue-${k + 1}`, `Blue house ${k + 1}`, 'goal', 'blue', xs[k]! - 90, 650, 200, 200),
        zone(`green-${k + 1}`, `Green house ${k + 1}`, 'goal', 'green', xs[k]! - 90, 40, 200, 200),
      ]),
    ],
    {
      widthMm: 1600,
      grid: false,
      parcels: [
        parcel('parcel-1', 'first parcel', 532),
        parcel('parcel-2', 'second parcel', 932),
        // 82 mm ahead, as the first two. It stood 90 mm ahead from 2026-12-04 to 2026-12-06:
        // at 82 the claw's back pushed it on before closing then, and the physics' 20 mm
        // contacts pulled it back into reach from 90. With 2 mm contacts (ADR 0020, "Contacts kept
        // in advance") 82 works and 90 does not.
        parcel('parcel-3', 'third parcel', 1332),
      ],
    },
  );
}

const longGoals = (cards: readonly [Card, Card, Card]): Goal[] => [
  ...cards.flatMap((card, k): Goal[] => [
    { kind: 'parcel-in', parcel: `parcel-${k + 1}`, zone: `${card}-${k + 1}` },
    { kind: 'carried', parcel: `parcel-${k + 1}` },
  ]),
  { kind: 'robot-in', zone: 'home' },
];

/** Grab, read the card, up or down 300 mm, let go at position 0, and back to the street. */
const LONG_DELIVER = [
  closeClaw(),
  ifElse(colourIs('BLUE'), upAndBack(280, 'up'), upAndBack(300, 'down')),
];

/** The street of Parcel day, with a black line across it before the first card. */
const linedStreet = (first: Card, second: Card): Scene => {
  const base = street(first, second);
  return {
    ...base,
    // A robot put down turned is lined up a little off the street's middle: the Blue houses
    // reach a little higher, to the mat's top.
    zones: base.zones.map((each) =>
      each.id.startsWith('blue-') ? { ...each, heightMm: 230 } : each,
    ),
    roads: [
      road([
        [384, 380],
        [384, 520],
      ]),
    ],
  };
};

/**
 * Bonus: the long street (1600 mm) with three parcels on cards, each blue, yellow or green, and
 * for each card the three houses of Busy day: Blue far up, Yellow near up, Green down.
 */
function busyLongStreet(cards: readonly [Busy, Busy, Busy]): Scene {
  const xs = [440, 840, 1240] as const;
  return town(
    [
      zone('home', 'start area', 'goal', 'grey', 80, 330, 240, 240),
      ...cards.flatMap((card, k) => {
        const n = k + 1;
        const x = xs[k]! - 90;
        return [
          zone(`card-${n}`, `${BUSY_NAME[card]} card`, 'plain', card, xs[k]!, 410, 120, 80),
          zone(`blue-${n}`, `Blue house ${n}`, 'goal', 'blue', x, 740, 200, 150),
          zone(`yellow-${n}`, `Yellow house ${n}`, 'goal', 'yellow', x, 560, 200, 160),
          zone(`green-${n}`, `Green house ${n}`, 'goal', 'green', x, 40, 200, 200),
        ];
      }),
    ],
    {
      widthMm: 1600,
      grid: false,
      parcels: [
        parcel('parcel-1', 'first parcel', 532),
        parcel('parcel-2', 'second parcel', 932),
        parcel('parcel-3', 'third parcel', 1332),
      ],
    },
  );
}

const busyLongGoals = (cards: readonly [Busy, Busy, Busy]): Goal[] => [
  ...cards.flatMap((card, k): Goal[] => [
    { kind: 'parcel-in', parcel: `parcel-${k + 1}`, zone: `${card}-${k + 1}` },
    { kind: 'carried', parcel: `parcel-${k + 1}` },
  ]),
  { kind: 'robot-in', zone: 'home' },
];

type Way = 'blue' | 'green' | 'red';
const WAY_NAME: Record<Way, string> = { blue: 'Blue', green: 'Green', red: 'Red' };

/**
 * Bonus: one parcel on a card, and the Blue house at the end of the street. Road works close the
 * street on the way, all but a gap at the top (a blue card) or at the bottom (a green card); with
 * a red card there are none today.
 */
function roadWorks(card: Way): Scene {
  return town(
    [
      depot(200, 450),
      zone('card', `${WAY_NAME[card]} card`, 'plain', card, 440, 410, 120, 80),
      zone('blue', 'Blue house', 'goal', 'blue', 980, 350, 200, 200),
    ],
    {
      grid: true,
      parcels: [parcel('parcel', 'parcel', 532)],
      obstacles:
        card === 'red'
          ? []
          : [
              {
                id: 'works',
                label: 'road works',
                xMm: 750,
                yMm: card === 'blue' ? 315 : 585,
                lengthMm: 60,
                widthMm: 510,
                heightMm: 80,
              },
            ],
    },
  );
}

const ROAD_WORKS_GOALS: Goal[] = [
  { kind: 'parcel-in', parcel: 'parcel', zone: 'blue' },
  { kind: 'carried', parcel: 'parcel' },
  { kind: 'no-bump' },
];

/** Round the road works, above (`-90` first) or below them. */
const roundWorks = (first: 90 | -90) => [
  turn(first),
  move(250),
  turn(-first),
  move(500),
  turn(-first),
  move(250),
  turn(first),
];

/** Parcel day's deliver, opening the claw by `degrees` to let go. */
const deliverOpening = (degrees: number) => [
  closeClaw(),
  ifElse(
    colourIs('BLUE'),
    [turn(-90), move(300), openClaw(degrees), move(300, 'BACKWARD'), turn(90)],
    [turn(90), move(300), openClaw(degrees), move(300, 'BACKWARD'), turn(-90)],
  ),
];

const levels: Level[] = [
  {
    id: 'mission-1',
    unit: 'mission',
    title: 'Parcel day',
    kind: 'challenge',
    story:
      'Mission day in Parcel Town. Two parcels stand on cards along the street. A blue card sends its parcel to the Blue house above it, a green card to the Green house below it, and the cards change from run to run. Deliver both, then drive back into the start area, all within two minutes, as at WRO.',
    goal: 'Deliver both parcels to the houses their cards say, then end in the start area.',
    label: 'Blue, then green',
    scene: street('blue', 'green'),
    start: { xMm: 200, yMm: 450, headingDeg: 0 },
    blocks: [
      offer(move(100)),
      offer(turn(90)),
      offer(closeClaw()),
      offer(openClaw()),
      offer(ifElse()),
      offer(colourIs('BLUE')),
      offer(call('deliver')),
    ],
    blockScale: 0.7,
    program: [],
    defines: [define('deliver')],
    goals: goals('blue', 'green'),
    trials: [
      { label: 'Green, then blue', scene: street('green', 'blue'), goals: goals('green', 'blue') },
    ],
    best: 20,
    seconds: 120,
    hints: [
      'Each parcel is the same job: grab it, read its card, take it up or down, let it go, come back to the street facing along it. Build that job once, inside “define deliver”.',
      'From the start, 250 mm brings the first parcel between the fingers, and 400 mm more the second. At the end, turn round and drive home.',
      'deliver: close the claw; if D sees blue: turn left 90°, move 300 mm, open the claw, move backward 300 mm, turn right 90°; else the same with the turns the other way. Program: move 250 mm, deliver, move 400 mm, deliver, turn 180°, move 650 mm.',
    ],
    solution: [move(250), call('deliver'), move(400), call('deliver'), turn(180), move(650)],
    solutionDefines: [define('deliver', DELIVER)],
    blind: [
      move(250),
      closeClaw(),
      turn(-90),
      move(300),
      openClaw(),
      move(300, 'BACKWARD'),
      turn(90),
      move(400),
      closeClaw(),
      turn(90),
      move(300),
      openClaw(),
      move(300, 'BACKWARD'),
      turn(-90),
      turn(180),
      move(650),
    ],
  },
  {
    id: 'mission-2',
    unit: 'mission',
    title: 'Three ways',
    kind: 'challenge',
    story:
      'One parcel, and three houses it may go to. Its card says which: blue sends it up to the Blue house, green down to the Green house, and red straight on to the Red house. The card changes from run to run, so the program has to ask twice: is it blue? If not, is it green?',
    goal: 'Take the parcel to the house of its card’s colour, whichever colour the card is.',
    label: 'Blue card',
    scene: threeWays('blue'),
    start: { xMm: 200, yMm: 450, headingDeg: 0 },
    blocks: [
      offer(move(100)),
      offer(turn(90)),
      offer(closeClaw()),
      offer(openClaw()),
      offer(ifElse()),
      offer(colourIs('BLUE')),
    ],
    blockScale: 0.7,
    program: [],
    goals: sorted('blue'),
    trials: [
      { label: 'Green card', scene: threeWays('green'), goals: sorted('green') },
      { label: 'Red card', scene: threeWays('red'), goals: sorted('red') },
    ],
    best: 14,
    par: true,
    hints: [
      'Grab the parcel first: 250 mm brings it between the fingers, with the colour sensor over the card.',
      'Put a second “if … else …” inside the first one’s “else”: if it is not blue, ask whether it is green. Tap the colour in “D sees blue?” to change it.',
      'move 250 mm, close the claw, then if D sees blue: turn left 90°, move 300 mm, open the claw; else: if D sees green: turn right 90°, move 300 mm, open the claw; else: move 300 mm, open the claw.',
    ],
    solution: [
      move(250),
      closeClaw(),
      ifElse(
        colourIs('BLUE'),
        [turn(-90), move(300), openClaw()],
        [ifElse(colourIs('GREEN'), [turn(90), move(300), openClaw()], [move(300), openClaw()])],
      ),
    ],
    blind: [
      move(250),
      closeClaw(),
      ifElse(
        colourIs('BLUE'),
        [turn(-90), move(300), openClaw()],
        [turn(90), move(300), openClaw()],
      ),
    ],
  },
  {
    id: 'mission-3',
    unit: 'mission',
    title: 'Fetch it from the farm',
    kind: 'challenge',
    story:
      'A parcel waits at the farm, at the end of a winding road, just past a line across it. The road bends in a different place from run to run. Follow the road out, grab the parcel, and follow the road back: the line across it behind the start marks home. Careful: a robot that follows a road is never exactly straight, and the parcel only just fits between the claw’s fingers.',
    goal: 'Bring the parcel from the farm into the start area, wherever the road bends.',
    label: 'Near farm',
    scene: farmRoad(700, 700),
    start: { xMm: 300, yMm: 300, headingDeg: 0 },
    blocks: [
      offer(followBetweenUntil()),
      offer(move(100)),
      offer(turn(90)),
      offer(closeClaw()),
      offer(openClaw()),
    ],
    blockScale: 0.7,
    program: [],
    goals: FARM_GOALS,
    trials: [{ label: 'Far farm', scene: farmRoad(900, 700), goals: FARM_GOALS }],
    best: 6,
    par: true,
    hints: [
      'The follow block stops at the line across the road: there the parcel is between the fingers. If a finger knocks it away, open the claw wide before you set off.',
      'After grabbing it, turn round on the spot and follow the road again: it stops at the line behind the start.',
      'open the claw, follow the line between D and C until both see a crossing line, close the claw, turn 180°, follow the line between D and C until both see a crossing line, open the claw.',
    ],
    solution: [
      openClaw(),
      followBetweenUntil(),
      closeClaw(),
      turn(180),
      followBetweenUntil(),
      openClaw(),
    ],
    blind: [
      followBetweenUntil(),
      closeClaw(),
      turn(180),
      move(376),
      turn(90),
      move(416),
      openClaw(),
    ],
  },
  {
    id: 'mission-4',
    unit: 'mission',
    title: 'Busy day',
    kind: 'challenge',
    story:
      'The busiest day in Parcel Town. Two parcels stand on cards along the street, and each card may be blue, yellow or green: blue sends its parcel to the Blue house far up the mat, yellow to the Yellow house just above the street, green to the Green house below. Deliver both, then come home, within two minutes. One block of your own, with the decision inside it, does each delivery.',
    goal: 'Deliver both parcels to the houses their cards say, whatever the cards are, then end in the start area.',
    label: 'Blue, then yellow',
    scene: busyStreet('blue', 'yellow'),
    start: { xMm: 200, yMm: 450, headingDeg: 0 },
    blocks: [
      offer(move(100)),
      offer(turn(90)),
      offer(closeClaw()),
      offer(clawTo(0)),
      offer(clawZero()),
      offer(ifElse()),
      offer(colourIs('BLUE')),
      offer(call('deliver')),
    ],
    blockScale: 0.6,
    program: [],
    defines: [define('deliver')],
    goals: busyGoals('blue', 'yellow'),
    trials: [
      {
        label: 'Yellow, then green',
        scene: busyStreet('yellow', 'green'),
        goals: busyGoals('yellow', 'green'),
      },
      {
        label: 'Green, then blue',
        scene: busyStreet('green', 'blue'),
        goals: busyGoals('green', 'blue'),
      },
    ],
    best: 28,
    par: true,
    seconds: 120,
    hints: [
      'Plan it like Parcel day (10-1), with three answers instead of two: deliver asks “blue?”, and if not, “yellow?”. Open the claw with “motor E go to position 0”, so it is just as open for the second parcel.',
      'The Blue house is 330 mm up, the Yellow house 140 mm up, the Green house 300 mm down. After letting go, drive back the same way and turn to face along the street again.',
      'Program: set motor E position to 0, move 250 mm, deliver, move 400 mm, deliver, turn 180°, move 650 mm. deliver: close the claw; if D sees blue: up 330 mm and back; else if D sees yellow: up 140 mm and back; else: down 300 mm and back. Each “up and back”: turn left 90°, move, motor E go to position 0, move backward, turn right 90° (down: right first, then left).',
    ],
    solution: [
      clawZero(),
      move(250),
      call('deliver'),
      move(400),
      call('deliver'),
      turn(180),
      move(650),
    ],
    solutionDefines: [define('deliver', BUSY_DELIVER)],
    blind: [
      clawZero(),
      move(250),
      closeClaw(),
      ...upAndBack(330, 'up'),
      move(400),
      closeClaw(),
      ...upAndBack(140, 'up'),
      turn(180),
      move(650),
    ],
  },
  {
    id: 'mission-5',
    unit: 'mission',
    title: 'The bug in the mission',
    kind: 'fix',
    story:
      'This is a finished program for Three ways (10-2), and it is nearly right: on two of the three cards it delivers the parcel. On competition day the card is the one you did not try. Press Run: it runs on every version of the mat at once. Find which card goes wrong, and fix that one place.',
    goal: 'Fix the program so the parcel goes to the house of its card’s colour, for every card.',
    label: 'Blue card',
    scene: threeWays('blue'),
    start: { xMm: 200, yMm: 450, headingDeg: 0 },
    blocks: [
      offer(move(100)),
      offer(turn(90)),
      offer(closeClaw()),
      offer(openClaw()),
      offer(ifElse()),
      offer(colourIs('BLUE')),
    ],
    blockScale: 0.6,
    program: [
      move(250),
      closeClaw(),
      ifElse(
        colourIs('BLUE'),
        [turn(-90), move(300), openClaw()],
        [ifElse(colourIs('GREEN'), [turn(-90), move(300), openClaw()], [move(300), openClaw()])],
      ),
    ],
    goals: sorted('blue'),
    trials: [
      { label: 'Green card', scene: threeWays('green'), goals: sorted('green') },
      { label: 'Red card', scene: threeWays('red'), goals: sorted('red') },
    ],
    best: 14,
    par: true,
    hints: [
      'Run it, then look at the buttons above the robot in 3D: Blue card, Green card, Red card. Which one has ✗?',
      'With the green card the parcel goes up, but the Green house is below the street. Find the blocks that run when D sees green.',
      'In “if D sees green”, change “turn left 90°” to “turn right 90°”.',
    ],
    solution: [
      move(250),
      closeClaw(),
      ifElse(
        colourIs('BLUE'),
        [turn(-90), move(300), openClaw()],
        [ifElse(colourIs('GREEN'), [turn(90), move(300), openClaw()], [move(300), openClaw()])],
      ),
    ],
    // The program it starts with passes the blue card and fails the green one.
    blind: [
      move(250),
      closeClaw(),
      ifElse(
        colourIs('BLUE'),
        [turn(-90), move(300), openClaw()],
        [ifElse(colourIs('GREEN'), [turn(-90), move(300), openClaw()], [move(300), openClaw()])],
      ),
    ],
  },
  {
    id: 'mission-6',
    unit: 'mission',
    title: 'Road works',
    kind: 'challenge',
    story:
      'Road works block the street to the Blue house: a solid barrier across it, and the robot must not touch it. Grab the parcel, take it round the road works, and deliver it. Plan the way first, and measure it with Measure.',
    goal: 'Deliver the parcel to the Blue house without bumping into the road works.',
    scene: town([depot(200, 450), zone('blue', 'Blue house', 'goal', 'blue', 980, 350, 200, 200)], {
      grid: true,
      parcels: [parcel('parcel', 'parcel', 532)],
      obstacles: [
        {
          id: 'works',
          label: 'road works',
          xMm: 750,
          yMm: 450,
          lengthMm: 60,
          widthMm: 240,
          heightMm: 80,
        },
      ],
    }),
    start: { xMm: 200, yMm: 450, headingDeg: 0 },
    blocks: [offer(move(100)), offer(turn(90)), offer(closeClaw()), offer(openClaw())],
    blockScale: 0.7,
    program: [],
    goals: [
      { kind: 'parcel-in', parcel: 'parcel', zone: 'blue' },
      { kind: 'carried', parcel: 'parcel' },
      { kind: 'no-bump' },
    ],
    best: 10,
    hints: [
      'Grab the parcel first: 250 mm brings it between the fingers.',
      'Go round the road works: up 250 mm, along 500 mm, down 250 mm. Leave room: the robot is wide, and the parcel is in front of it, so it swings round when the robot turns.',
      'move 250 mm, close the claw, turn left 90°, move 250 mm, turn right 90°, move 500 mm, turn right 90°, move 250 mm, turn left 90°, open the claw.',
    ],
    solution: [
      move(250),
      closeClaw(),
      turn(-90),
      move(250),
      turn(90),
      move(500),
      turn(90),
      move(250),
      turn(-90),
      openClaw(),
    ],
  },
  {
    id: 'mission-8',
    unit: 'mission',
    title: 'Three parcels',
    kind: 'challenge',
    story:
      'This street is longer, with three parcels, each on a card: blue sends it to the Blue house above, green to the Green house below. The cards change from run to run. One block of your own does every delivery. Let go with “motor E go to position 0”: then the claw opens just as wide every time.',
    goal: 'Deliver all three parcels to the houses their cards say, then end in the start area.',
    label: 'Blue, green, blue',
    scene: longStreet(['blue', 'green', 'blue']),
    start: { xMm: 200, yMm: 450, headingDeg: 0 },
    blocks: [
      offer(move(100)),
      offer(turn(90)),
      offer(closeClaw()),
      offer(clawTo(0)),
      offer(clawZero()),
      offer(ifElse()),
      offer(colourIs('BLUE')),
      offer(call('deliver')),
    ],
    blockScale: 0.6,
    program: [],
    defines: [define('deliver')],
    goals: longGoals(['blue', 'green', 'blue']),
    trials: [
      {
        label: 'Green, blue, green',
        scene: longStreet(['green', 'blue', 'green']),
        goals: longGoals(['green', 'blue', 'green']),
      },
      {
        label: 'Green, green, blue',
        scene: longStreet(['green', 'green', 'blue']),
        goals: longGoals(['green', 'green', 'blue']),
      },
    ],
    best: 23,
    par: true,
    seconds: 120,
    hints: [
      'It is Parcel day (10-1) with one more parcel: the parcels are 400 mm apart, and the start area is 1050 mm back from where the robot takes the third.',
      'Set motor E’s position to 0 first. In deliver, let go with “motor E go to position 0” instead of opening by some degrees: then the claw is just as open for every parcel.',
      'Program: set motor E position to 0, move 250 mm, deliver, move 400 mm, deliver, move 400 mm, deliver, turn 180°, move 1050 mm. deliver: close the claw; if D sees blue: turn left 90°, move 280 mm, motor E go to position 0, move backward 280 mm, turn right 90°; else: turn right 90°, move 300 mm, motor E go to position 0, move backward 300 mm, turn left 90°. Up is 280 mm here, not 300: with 300, the second parcel lands just past its house.',
    ],
    solution: [
      clawZero(),
      move(250),
      call('deliver'),
      move(400),
      call('deliver'),
      move(400),
      call('deliver'),
      turn(180),
      move(1050),
    ],
    solutionDefines: [define('deliver', LONG_DELIVER)],
    blind: [
      clawZero(),
      move(250),
      closeClaw(),
      ...upAndBack(280, 'up'),
      move(400),
      closeClaw(),
      ...upAndBack(300, 'down'),
      move(400),
      closeClaw(),
      ...upAndBack(280, 'up'),
      turn(180),
      move(1050),
    ],
  },
  {
    id: 'mission-9',
    unit: 'mission',
    title: 'Put down by hand',
    kind: 'challenge',
    story:
      'At a real competition you put the robot down yourself, and never quite straight. Parcel day again, with a black line across the street before the first card: line up on it first, and the rest of the mission starts from the same place every time.',
    goal: 'Line up, deliver both parcels to the houses their cards say, then end in the start area.',
    label: 'Blue, then green, put down straight',
    scene: linedStreet('blue', 'green'),
    start: { xMm: 200, yMm: 450, headingDeg: 0 },
    blocks: [
      offer(lineUp()),
      offer(move(100)),
      offer(turn(90)),
      offer(closeClaw()),
      offer(openClaw()),
      offer(ifElse()),
      offer(colourIs('BLUE')),
      offer(call('deliver')),
    ],
    blockScale: 0.6,
    program: [],
    defines: [define('deliver')],
    goals: goals('blue', 'green'),
    trials: [
      {
        label: 'Green, then blue, turned left',
        scene: linedStreet('green', 'blue'),
        goals: goals('green', 'blue'),
        start: { xMm: 200, yMm: 450, headingDeg: 4 },
      },
      {
        label: 'Blue, then blue, turned right',
        scene: linedStreet('blue', 'blue'),
        goals: goals('blue', 'blue'),
        start: { xMm: 200, yMm: 450, headingDeg: -4 },
      },
    ],
    best: 21,
    seconds: 120,
    hints: [
      'Parcel day’s program (10-1) is not enough here: put down turned, the robot drives past the parcels at a slant.',
      '“line up on the line” first. It stops square to the line, 100 mm before where it takes the first parcel.',
      'Program: line up on the line going forward, move 100 mm, deliver, move 400 mm, deliver, turn 180°, move 650 mm. deliver, as in Parcel day: close the claw; if D sees blue: turn left 90°, move 300 mm, open the claw, move backward 300 mm, turn right 90°; else the same with the turns the other way.',
    ],
    solution: [
      lineUp(),
      move(100),
      call('deliver'),
      move(400),
      call('deliver'),
      turn(180),
      move(650),
    ],
    solutionDefines: [define('deliver', DELIVER)],
    // Parcel day's program without lining up, for the straight version's cards.
    blind: [move(250), ...DELIVER, move(400), ...DELIVER, turn(180), move(650)],
  },
  {
    id: 'mission-10',
    unit: 'mission',
    title: 'Let it go',
    kind: 'fix',
    story:
      'This program for Parcel day (10-1) takes each parcel to the right house, and brings it all the way back again. The claw does open at the house, just not far enough.',
    goal: 'Fix the program so both parcels stay in their houses.',
    label: 'Blue, then green',
    scene: street('blue', 'green'),
    start: { xMm: 200, yMm: 450, headingDeg: 0 },
    blocks: [
      offer(move(100)),
      offer(turn(90)),
      offer(closeClaw()),
      offer(openClaw()),
      offer(ifElse()),
      offer(colourIs('BLUE')),
      offer(call('deliver')),
    ],
    blockScale: 0.6,
    program: [move(250), call('deliver'), move(400), call('deliver'), turn(180), move(650)],
    defines: [define('deliver', deliverOpening(10))],
    goals: goals('blue', 'green'),
    trials: [
      { label: 'Green, then blue', scene: street('green', 'blue'), goals: goals('green', 'blue') },
    ],
    best: 20,
    seconds: 120,
    hints: [
      'Watch the claw at the first house, slowly (½×). Does the parcel stay when the robot backs away?',
      'The mistake is in “deliver”, for blue and for green: the claw opens by only 10°, and still holds the parcel.',
      'In “define deliver”, change “motor E run … for 10 degrees” to 40 degrees, in both places: for blue and for green.',
    ],
    solution: [move(250), call('deliver'), move(400), call('deliver'), turn(180), move(650)],
    solutionDefines: [define('deliver', deliverOpening(40))],
    // Opens wide enough, but turns the same way for both parcels: fits Blue, then green only.
    blind: [
      move(250),
      closeClaw(),
      turn(-90),
      move(300),
      openClaw(40),
      move(300, 'BACKWARD'),
      turn(90),
      move(400),
      closeClaw(),
      turn(90),
      move(300),
      openClaw(40),
      move(300, 'BACKWARD'),
      turn(-90),
      turn(180),
      move(650),
    ],
  },
  {
    id: 'mission-7',
    unit: 'mission',
    title: 'The mission for real',
    kind: 'guide',
    story:
      'The last step: the whole of Busy day (10-4) on the real robot, on a real mat, with real parcels and cards, within two minutes, as at WRO.',
    goal: 'Run Busy day on the real robot, with each version of the cards.',
    scene: busyStreet('blue', 'yellow'),
    start: { xMm: 200, yMm: 450, headingDeg: 0 },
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
        text: 'Pass level 10-4, Busy day, on the screen.',
        link: { href: '/learn/mission-4', label: '10-4' },
      },
      {
        text: 'On 10-4’s page, open Set it up for real and press Download the mat picture. Have it printed at its real size (1200 × 900 mm), or lay the houses out with paper as the list says. Make three cards from paper, 120 × 80 mm each: one blue, one yellow, one green.',
      },
      {
        text: 'Make two parcels about 32 mm wide and 40 mm tall (two 2 × 4 LEGO bricks side by side, four layers high, each layer turned a quarter turn from the one below), and put them on the cards where the list says.',
      },
      {
        text: 'Open the claw wide by hand: the program counts that as open (it sets the claw’s position to 0 at the start). Then, on 10-4’s page, press On the real robot. On the Blocks page, press Open it, connect the hub, and press Run. Time it: is it done within two minutes?',
      },
      {
        text: 'On 10-4’s page, press the buttons above the robot to see the other two versions, and put the cards down in those colours. Open the claw by hand and run it again: the same program reads the cards. Does it work every time? If not, which step goes wrong, and why?',
      },
    ],
  },
  {
    id: 'mission-11',
    unit: 'mission',
    title: 'Bonus: The busiest street',
    kind: 'challenge',
    story:
      'A harder mission for when the unit felt easy. The long street has three parcels, each on a card that may be blue, yellow or green: blue sends its parcel to the Blue house far up, yellow to the Yellow house just above the street, green to the Green house below. The cards change from run to run. Deliver all three and come home, with one block of your own and a loop. And tonight the judge allows only 25 seconds.',
    goal: 'Deliver all three parcels to the houses their cards say, whatever the cards are, then end in the start area, in 25 seconds or less.',
    label: 'Blue, yellow, green',
    scene: busyLongStreet(['blue', 'yellow', 'green']),
    start: { xMm: 200, yMm: 450, headingDeg: 0 },
    blocks: [
      offer(setSpeed(100)),
      offer(move(100)),
      offer(turn(90)),
      offer(closeClaw()),
      offer(clawTo(0)),
      offer(clawZero()),
      offer(ifElse()),
      offer(colourIs('BLUE')),
      offer(repeat(2)),
      offer(call('deliver')),
    ],
    blockScale: 0.6,
    program: [],
    defines: [define('deliver')],
    goals: busyLongGoals(['blue', 'yellow', 'green']),
    trials: [
      {
        label: 'Green, blue, yellow',
        scene: busyLongStreet(['green', 'blue', 'yellow']),
        goals: busyLongGoals(['green', 'blue', 'yellow']),
      },
      {
        label: 'Yellow, green, blue',
        scene: busyLongStreet(['yellow', 'green', 'blue']),
        goals: busyLongGoals(['yellow', 'green', 'blue']),
      },
    ],
    best: 30,
    par: true,
    seconds: 25,
    hints: [
      'Each parcel is Busy day’s job (10-4): grab it, ask “blue?”, and if not, “yellow?”. Build it once, inside “define deliver”. The parcels are 400 mm apart, as in Three parcels (10-7), so a loop can take the robot to the second and third.',
      'The Blue house is 330 mm up, the Yellow house 140 mm up, the Green house 300 mm down. Let go with “motor E go to position 0”. From the third parcel, the start area is 1050 mm back. At 40 % it all takes about 29 seconds: “set movement speed” makes it quicker, as in Against the clock (9-9).',
      'Program: set movement speed to 100 %, set motor E position to 0, move 250 mm, deliver, repeat 2 times: move 400 mm, deliver; then turn 180°, move 1050 mm. deliver: close the claw; if D sees blue: up 330 mm and back; else if D sees yellow: up 140 mm and back; else: down 300 mm and back. Each “up and back”: turn left 90°, move, motor E go to position 0, move backward, turn right 90° (down: right first, then left).',
    ],
    solution: [
      setSpeed(100),
      clawZero(),
      move(250),
      call('deliver'),
      repeat(2, [move(400), call('deliver')]),
      turn(180),
      move(1050),
    ],
    solutionDefines: [define('deliver', BUSY_DELIVER)],
    // The first version's ups and downs, quick, without looking at the cards.
    blind: [
      setSpeed(100),
      clawZero(),
      move(250),
      closeClaw(),
      ...upAndBack(330, 'up'),
      move(400),
      closeClaw(),
      ...upAndBack(140, 'up'),
      move(400),
      closeClaw(),
      ...upAndBack(300, 'down'),
      turn(180),
      move(1050),
    ],
    // Right, but at 40 %: about 29 seconds.
    naive: [
      clawZero(),
      move(250),
      call('deliver'),
      repeat(2, [move(400), call('deliver')]),
      turn(180),
      move(1050),
    ],
    naiveDefines: [define('deliver', BUSY_DELIVER)],
  },
  {
    id: 'mission-12',
    unit: 'mission',
    title: 'Bonus: The card decides the way',
    kind: 'challenge',
    story:
      'Road works again, and they move from day to day. The card under the parcel says where they are: a blue card means only the way above them is open, a green card only the way below them, and a red card means there are no road works today, so the street is clear. Read the card first: it decides the whole way to the Blue house.',
    goal: 'Deliver the parcel to the Blue house without bumping into the road works, whatever the card is.',
    label: 'Blue card',
    scene: roadWorks('blue'),
    start: { xMm: 200, yMm: 450, headingDeg: 0 },
    blocks: [
      offer(move(100)),
      offer(turn(90)),
      offer(closeClaw()),
      offer(openClaw()),
      offer(ifElse()),
      offer(colourIs('BLUE')),
    ],
    blockScale: 0.6,
    program: [],
    goals: ROAD_WORKS_GOALS,
    trials: [
      { label: 'Green card', scene: roadWorks('green'), goals: ROAD_WORKS_GOALS },
      { label: 'Red card', scene: roadWorks('red'), goals: ROAD_WORKS_GOALS },
    ],
    best: 22,
    par: true,
    hints: [
      'Grab the parcel first: 250 mm brings it between the fingers, with the colour sensor over the card. Then ask “blue?”, and if not, “green?”, as in Three ways (10-2).',
      'Above the road works: up 250 mm, along 500 mm, down 250 mm, then face along the street again. Below them: the same with every turn the other way. With a red card: straight on 500 mm. Open the claw at the end, whichever way the robot came.',
      'move 250 mm, close the claw, then if D sees blue: turn left 90°, move 250 mm, turn right 90°, move 500 mm, turn right 90°, move 250 mm, turn left 90°; else: if D sees green: the same with right and left swapped; else: move 500 mm. Then open the claw.',
    ],
    solution: [
      move(250),
      closeClaw(),
      ifElse(colourIs('BLUE'), roundWorks(-90), [
        ifElse(colourIs('GREEN'), roundWorks(90), [move(500)]),
      ]),
      openClaw(),
    ],
    // Always the way above: right with a blue card, into the road works with a green one.
    blind: [move(250), closeClaw(), ...roundWorks(-90), openClaw()],
  },
];

export const MISSION: Unit = {
  id: 'mission',
  number: 10,
  title: 'The mission',
  about: 'A whole WRO-style mission: read the cards, deliver every parcel, and come home.',
  levels,
};
