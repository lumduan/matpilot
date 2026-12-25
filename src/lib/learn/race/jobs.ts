/**
 * The jobs of the race levels' plans (docs/adr/0040-race-levels.md): each is a box of the flow
 * chart, with a picture, how long it takes, and one word under them.
 */
import type { WordKey } from '../../i18n/en';
import type { PictureName } from './pictures';

/** What a job needs, of which there is only one: the cook's hands, or the plate. */
export type Need = 'hands' | 'plate';

export interface Job {
  /** The box's colour, light enough for dark words in either theme. */
  readonly colour: string;
  readonly picture: PictureName;
  /** How long it takes, in the race's unit; a stop of the lift takes as long as the way to it. */
  readonly takes: number;
  readonly needs?: Need;
  /** The word under the picture. */
  readonly word: WordKey;
  /** The job as a screen reader and the box's tip say it. */
  readonly name: WordKey;
  /** What goes in the slots of `word` and `name`. */
  readonly values?: Readonly<Record<string, string | number>>;
}

/** A look at the counter takes no time, but its box needs a place of its own in the chart. */
export const GLANCE = 0.001;

const stir: Job = {
  colour: '#ffb26b',
  picture: 'stir',
  takes: 5,
  word: 'race.word.stir',
  name: 'race.job.stir',
};
const look: Job = {
  colour: '#a9c8f5',
  picture: 'look',
  takes: GLANCE,
  word: 'race.word.look',
  name: 'race.job.look',
};
const RED = '#f7b0a6';
const BLUE = '#a9c8f5';
const GREY = '#d3d9e1';
const half = (who: 'red' | 'blue', side: 'Left' | 'Right'): Job => ({
  colour: who === 'red' ? RED : BLUE,
  picture: `${who}${side}`,
  takes: 0.9,
  word: side === 'Left' ? 'race.word.left' : 'race.word.right',
  name: side === 'Left' ? `race.job.${who}Left` : `race.job.${who}Right`,
});
const FLOORS = { 1: '#cfd8e6', 2: '#97d6a3', 3: '#f4d583', 4: '#ffb26b', 5: '#c7b8f0' } as const;
const floor = (n: 1 | 2 | 3 | 4 | 5): Job => ({
  colour: FLOORS[n],
  picture: `floor${n}`,
  takes: 1,
  word: 'race.word.floor',
  name: 'race.job.floor',
  values: { n },
});

export const JOBS = {
  // Race 1: boiled eggs, vegetables, toast in a pan; one cook. Minutes.
  pot: {
    colour: '#cfd8e6',
    picture: 'pot',
    takes: 1,
    needs: 'hands',
    word: 'race.word.pot',
    name: 'race.job.pot',
  },
  boil: {
    colour: '#f4d583',
    picture: 'boil',
    takes: 20,
    word: 'race.word.boil',
    name: 'race.job.boil',
  },
  chop: {
    colour: '#97d6a3',
    picture: 'chop',
    takes: 5,
    needs: 'hands',
    word: 'race.word.chop',
    name: 'race.job.chop',
  },
  toast: {
    colour: '#ffb26b',
    picture: 'toast',
    takes: 4,
    needs: 'hands',
    word: 'race.word.toast',
    name: 'race.job.toast',
  },

  // Race 2: the soup, and the counter's bell. Seconds. The AI's plan has three looks.
  stir1: stir,
  stir2: stir,
  stir3: stir,
  look,
  look1: look,
  look2: look,
  look3: look,

  // Race 3: a tray with three machines round it. Seconds.
  press: {
    colour: '#a9c8f5',
    picture: 'press',
    takes: 3,
    word: 'race.word.press',
    name: 'race.job.press',
  },
  stamp: {
    colour: '#f5b3c4',
    picture: 'stamp',
    takes: 4,
    word: 'race.word.stamp',
    name: 'race.job.stamp',
  },
  check: {
    colour: '#c7b8f0',
    picture: 'check',
    takes: 2,
    word: 'race.word.check',
    name: 'race.job.check',
  },
  turn: {
    colour: '#cfd8e6',
    picture: 'turn',
    takes: 1,
    word: 'race.word.turn',
    name: 'race.job.turn',
  },

  // Race 4: a bridge in two halves, red from the left and blue from the right. Seconds.
  redLeft: half('red', 'Left'),
  redRight: half('red', 'Right'),
  blueLeft: half('blue', 'Left'),
  blueRight: half('blue', 'Right'),
  redBack: {
    colour: RED,
    picture: 'redBack',
    takes: 2.1,
    word: 'race.word.back',
    name: 'race.job.redBack',
  },
  blueBack: {
    colour: BLUE,
    picture: 'blueBack',
    takes: 2.1,
    word: 'race.word.back',
    name: 'race.job.blueBack',
  },
  redWait: {
    colour: GREY,
    picture: 'wait',
    takes: 3,
    word: 'race.word.wait',
    name: 'race.job.redWait',
  },
  blueWait: {
    colour: GREY,
    picture: 'wait',
    takes: 3,
    word: 'race.word.wait',
    name: 'race.job.blueWait',
  },
  redOver: {
    colour: RED,
    picture: 'redOver',
    takes: 1.8,
    word: 'race.word.over',
    name: 'race.job.redOver',
  },
  blueOver: {
    colour: BLUE,
    picture: 'blueOver',
    takes: 1.8,
    word: 'race.word.over',
    name: 'race.job.blueOver',
  },

  // Race 5: the lift's stops. Floors travelled.
  floor1: floor(1),
  floor2: floor(2),
  floor3: floor(3),
  floor4: floor(4),
  floor5: floor(5),

  // Race 6: toast with a fried egg on top, two arms, one plate. Seconds.
  bread: {
    colour: '#f4d583',
    picture: 'bread',
    takes: 6,
    word: 'race.word.toast',
    name: 'race.job.toast',
  },
  breadOn: {
    colour: '#f4d583',
    picture: 'breadOn',
    takes: 3,
    needs: 'plate',
    word: 'race.word.serve',
    name: 'race.job.breadOn',
  },
  egg: {
    colour: '#ffb26b',
    picture: 'egg',
    takes: 4,
    word: 'race.word.fry',
    name: 'race.job.egg',
  },
  eggOn: {
    colour: '#ffb26b',
    picture: 'eggOn',
    takes: 3,
    needs: 'plate',
    word: 'race.word.serve',
    name: 'race.job.eggOn',
  },
  wait: {
    colour: GREY,
    picture: 'wait',
    takes: 2,
    word: 'race.word.wait',
    name: 'race.job.wait',
  },
} as const satisfies Readonly<Record<string, Job>>;

export type JobId = keyof typeof JOBS;

/** A job, with every field a job may have. */
export const jobOf = (id: JobId): Job => JOBS[id];

/** The look beside other jobs is no look but a bell: it calls whenever somebody presses. */
export const BELL: Job = {
  ...look,
  picture: 'bell',
  word: 'race.word.bell',
  name: 'race.job.bell',
};

/** The floor a job stops at, or `null` for a job that is no stop of the lift. */
export function floorOf(id: JobId): number | null {
  const match = /^floor(\d)$/.exec(id);
  return match ? Number(match[1]) : null;
}
