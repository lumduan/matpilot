/**
 * Unit 10, The mission (ADR 0022): a WRO RoboMission Elementary style job that uses everything:
 * moves, the claw, the colour sensor, "if … else …" and a block of your own. Two parcels stand on
 * cards along the street; each card's colour, which changes from run to run as a WRO mat's random
 * pieces do, says which house the parcel goes to. Deliver both and drive home to the start area,
 * within WRO's two minutes.
 */
import {
  call,
  closeClaw,
  colourIs,
  define,
  followBetweenUntil,
  ifElse,
  move,
  offer,
  openClaw,
  turn,
} from '../blocks';
import type { Goal, Level, Unit } from '../level';
import type { Parcel, Road, Scene } from '../scene';
import { town, zone } from './town';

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
      'deliver: close the claw; if C sees blue: turn left 90°, move 300 mm, open the claw, move backward 300 mm, turn right 90°; else the same with the turns the other way. Program: move 250 mm, deliver, move 400 mm, deliver, turn 180°, move 650 mm.',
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
    hints: [
      'Grab the parcel first: 250 mm brings it between the fingers, with the colour sensor over the card.',
      'Put a second “if … else …” inside the first one’s “else”: if it is not blue, ask whether it is green. Tap the colour in “C sees blue?” to change it.',
      'move 250 mm, close the claw, then if C sees blue: turn left 90°, move 300 mm, open the claw; else: if C sees green: turn right 90°, move 300 mm, open the claw; else: move 300 mm, open the claw.',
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
    hints: [
      'The follow block stops at the line across the road: there the parcel is between the fingers. If a finger knocks it away, open the claw wide before you set off.',
      'After grabbing it, turn round on the spot and follow the road again: it stops at the line behind the start.',
      'open the claw, follow between C and D until both see a line, close the claw, turn 180°, follow between C and D until both see a line, open the claw.',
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
];

export const MISSION: Unit = {
  id: 'mission',
  number: 10,
  title: 'The mission',
  about: 'A whole WRO-style mission: read the cards, deliver every parcel, and come home.',
  levels,
};
