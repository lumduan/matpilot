/**
 * Unit 10, The mission (ADR 0022): a WRO RoboMission Elementary style job that uses everything:
 * moves, the claw, the colour sensor, "if … else …" and a block of your own. Two parcels stand on
 * cards along the street; each card's colour, which changes from run to run as a WRO mat's random
 * pieces do, says which house the parcel goes to. Deliver both and drive home to the start area,
 * within WRO's two minutes.
 */
import { call, closeClaw, colourIs, define, ifElse, move, offer, openClaw, turn } from '../blocks';
import type { Goal, Level, Unit } from '../level';
import type { Parcel, Scene } from '../scene';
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
];

export const MISSION: Unit = {
  id: 'mission',
  number: 10,
  title: 'The mission',
  about: 'A whole WRO-style mission: read the cards, deliver every parcel, and come home.',
  levels,
};
