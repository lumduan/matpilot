/**
 * The video series "How It Works, Then Build It" and the programs its films make, as the Videos
 * page lists them (ADR 0044): seasons, their episodes, and each episode's programs in the order
 * the film makes them.
 *
 * - A program is a file of the Blocks page, `public/video-programs/<episode>-<n>.json`, fetched
 *   only when it is opened (./hand-over.ts). Its name inside the file is its title here.
 * - What an episode's bench needs on which port is read from its programs: `list.test.ts` makes
 *   their Python again and compares.
 * - An episode whose programs are a Learn project's (ADR 0033) says which, and may have none here.
 * - The words are English here; their Thai is ./th.json, by the English.
 *
 * Programs only: never a model file or a building guide of a robot.
 */
import type { PortName } from '../blocks/pybricks';
import type { Locale } from '../i18n/locales';
import { episodeVideo } from '../videos';
import { episodeMoment, shownFrom } from './calendar';
import { videosOut } from './out';
import TH from './th.json';

/** The series' name in both languages, as its films say it. */
export const SERIES: Readonly<Record<Locale, string>> = {
  en: 'How It Works, Then Build It',
  th: 'ดูของจริง เขียนเอง สร้างเอง',
};

/** What an episode's bench has on a port. */
export type BenchPart = 'motor' | 'color' | 'distance' | 'touch' | 'left-wheel' | 'right-wheel';

export interface Episode {
  /** `s<season>-e<number>`: its place on the page (`/videos#s4-e1`), its picture and its files. */
  readonly id: string;
  readonly title: string;
  /** The film's one idea, in a sentence a nine-year-old understands. */
  readonly idea: string;
  /** The Learn project (its id) with the film's levels: the same video as the project's. */
  readonly project?: string;
  /** Its programs' titles, in the film's order. */
  readonly programs: readonly string[];
  /** What its programs use on which port, all of them together. */
  readonly ports?: Readonly<Partial<Record<PortName, BenchPart>>>;
}

export interface Season {
  readonly number: number;
  readonly title: string;
  readonly episodes: readonly Episode[];
}

export const SEASONS: readonly Season[] = [
  {
    number: 1,
    title: 'Cars and robots that find their way',
    episodes: [
      {
        id: 's1-e1',
        title: 'Staying in the lane',
        idea: 'A car stays in its lane by asking one question again and again: how far off am I?',
        project: 'lane-keeping',
        programs: [],
      },
      {
        id: 's1-e2',
        title: 'Don’t hit the car ahead',
        idea: 'The closer the car ahead, the slower you go.',
        project: 'adaptive-cruise',
        programs: [],
      },
      {
        id: 's1-e3',
        title: 'Where am I?',
        idea: 'Count your way through the dark tunnel, and put the count right when you pass something you know.',
        project: 'where-am-i',
        programs: [],
      },
      {
        id: 's1-e4',
        title: 'Warehouse robots',
        idea: 'A code on the floor tells the robot where it is, so it finds the right shelf.',
        project: 'warehouse-robots',
        programs: [],
      },
      {
        id: 's1-e5',
        title: 'Robots that talk',
        idea: 'Two robots tell each other where they are, and one rule says who goes first.',
        project: 'robots-that-talk',
        programs: [],
      },
      {
        id: 's1-e6',
        title: 'The robot vacuum',
        idea: 'Clean a room by luck, then with a plan, and see which one leaves less dust.',
        project: 'robot-vacuum',
        programs: [],
      },
    ],
  },
  {
    number: 2,
    title: 'How machines move things',
    episodes: [
      {
        id: 's2-e1',
        title: 'Why does a small gear make a robot strong?',
        idea: 'A small gear turns a big one slowly, but with much more strength.',
        programs: [
          'A quarter turn, no gears',
          'With gears, three times as far',
          'Three heights',
          'Stop when it is stuck, and beep',
        ],
        ports: { E: 'motor' },
      },
      {
        id: 's2-e2',
        title: 'How does a robot hand know how hard to squeeze?',
        idea: 'Push just hard enough to hold a paper cup without crushing it.',
        programs: [
          'Close by 90 degrees',
          'Close until something stops it',
          'Is something in my hand',
        ],
        ports: { D: 'motor', E: 'motor' },
      },
      {
        id: 's2-e3',
        title: 'Why doesn’t it spill?',
        idea: 'Two bars of the same length keep the tray level all the way up.',
        programs: ['All the way down is zero', 'Up to the top', 'Carry the tray slowly'],
        ports: { A: 'right-wheel', B: 'left-wheel', E: 'motor' },
      },
      {
        id: 's2-e4',
        title: 'Five in, one out',
        idea: 'Holding five boxes is easy, and letting go of only one is the trick.',
        programs: ['Push one out', 'Five boxes, five places', 'Stuck, so go back and try again'],
        ports: { A: 'right-wheel', B: 'left-wheel', E: 'motor' },
      },
      {
        id: 's2-e5',
        title: 'Can one motor grab AND lift?',
        idea: 'One motor that turns one way grabs first and lifts second.',
        programs: ['Grab, then lift', 'Carry it and put it down', 'Did I get it'],
        ports: { A: 'right-wheel', B: 'left-wheel', E: 'motor' },
      },
      {
        id: 's2-e6',
        title: 'Four jobs, two minutes',
        idea: 'Same robot, same jobs: only a better order beats the clock.',
        project: 'two-minutes',
        programs: ['Four jobs, one list', 'Is there time for one more'],
        ports: {
          A: 'right-wheel',
          B: 'left-wheel',
          C: 'color',
          D: 'color',
          E: 'motor',
          F: 'motor',
        },
      },
    ],
  },
  {
    number: 3,
    title: 'Code you can touch',
    episodes: [
      {
        id: 's3-e1',
        title: 'The drum that knows the song',
        idea: 'The pins on a drum are a program you can touch.',
        programs: ['Turn the drum'],
        ports: { A: 'motor' },
      },
      {
        id: 's3-e2',
        title: 'It fills itself',
        idea: 'Don’t count how long to pour: look, and stop when it is full.',
        programs: ['Pour a little, then look again'],
        ports: { A: 'motor', F: 'distance' },
      },
      {
        id: 's3-e3',
        title: 'First come, first served',
        idea: 'To be fair, a robot has to remember who came first.',
        programs: ['Remember three colours'],
        ports: { A: 'right-wheel', B: 'left-wheel', D: 'color' },
      },
      {
        id: 's3-e4',
        title: 'One at a time',
        idea: 'Two jobs want the same claw, so one waits until it is free.',
        programs: ['Two jobs, one lock'],
        ports: { A: 'motor' },
      },
      {
        id: 's3-e5',
        title: 'Never both green',
        idea: 'These lights can only do four things, and green for both is not one of them.',
        programs: ['Four states'],
        ports: { A: 'motor', F: 'touch' },
      },
      {
        id: 's3-e6',
        title: 'The part that gives way',
        idea: 'One small part gives way, so that nothing bigger breaks.',
        programs: ['Give way when something is in the way', 'Pull the sensor’s cable out'],
        ports: { A: 'motor', B: 'motor', F: 'distance' },
      },
    ],
  },
  {
    number: 4,
    title: 'One kitchen, many dishes',
    episodes: [
      {
        id: 's4-e1',
        title: 'While the eggs boil',
        idea: 'Some jobs only need waiting, so do another job in that time.',
        programs: ['One after the other', 'At the same time', 'The AI’s plan for the kitchen'],
        ports: { A: 'motor', B: 'motor' },
      },
      {
        id: 's4-e2',
        title: 'It will call you',
        idea: 'Don’t keep asking if it is ready: let it call you.',
        programs: ['Ask now and then (the AI’s plan)', 'Let the button call'],
        ports: { A: 'motor', B: 'motor', F: 'touch' },
      },
      {
        id: 's4-e3',
        title: 'The slowest one decides',
        idea: 'Make the slowest machine faster, and the whole factory gets faster.',
        programs: ['Three machines, one tray'],
        ports: { A: 'motor', B: 'motor', C: 'motor', D: 'color' },
      },
      {
        id: 's4-e4',
        title: 'After you. No, after you.',
        idea: 'Two polite robots can wait for each other for ever, until there is one small rule.',
        programs: ['No rule, and they get stuck', 'Good manners are not enough', 'One small rule'],
        ports: { A: 'motor', B: 'motor' },
      },
      {
        id: 's4-e5',
        title: 'Who does the lift fetch first?',
        idea: 'A list is a plan for today, and a rule is a plan for every day.',
        programs: ['Go up, and stop at red'],
        ports: { A: 'motor', C: 'color' },
      },
      {
        id: 's4-e6',
        title: 'Dinner at six',
        idea: 'To have everything ready at six, start planning from the end.',
        programs: ['The AI’s plan for dinner', 'Both plans together'],
        ports: { A: 'motor', B: 'motor', F: 'touch' },
      },
    ],
  },
  {
    number: 5,
    title: 'Keep it steady',
    episodes: [
      {
        id: 's5-e1',
        title: 'Why can’t you touch your toes?',
        idea: 'You stay up as long as your balance point is above your feet.',
        programs: ['Only the arm moves', 'Arm and bottom together', 'Feel the lean'],
        ports: { A: 'motor', B: 'motor' },
      },
      {
        id: 's5-e2',
        title: 'The chicken trick',
        idea: 'The body moves one way, the neck moves just as much the other way, and the head stays still.',
        programs: ['The head stays still'],
        ports: { A: 'motor' },
      },
      {
        id: 's5-e3',
        title: 'Too hot! Too cold!',
        idea: 'Turn the tap a little and wait, because the water you feel now is old.',
        programs: ['You turn the tap', 'It never waits', 'It turns a little, then waits'],
        ports: { A: 'motor', B: 'motor' },
      },
      {
        id: 's5-e4',
        title: 'The arm that remembers',
        idea: 'The arm hangs a little low, so it remembers how much it missed and pushes harder.',
        programs: ['A simple rule', 'With a memory', 'A memory with a lid'],
        ports: { A: 'motor' },
      },
      {
        id: 's5-e5',
        title: 'Push at the right moment',
        idea: 'A small push at the right moment beats a big push at the wrong one.',
        programs: [
          'It pushes too early',
          'Always the same wait (the AI’s idea)',
          'It looks, then pushes',
        ],
        ports: { A: 'motor', F: 'distance' },
      },
      {
        id: 's5-e6',
        title: 'The broom on your hand',
        idea: 'To stay up, keep asking which way you are falling, and roll under it.',
        programs: [
          'One question',
          'Two questions',
          'Four questions',
          'Four questions, and it writes down its lean',
        ],
        ports: { A: 'motor', B: 'motor' },
      },
    ],
  },
  {
    number: 6,
    title: 'Arms and legs',
    episodes: [
      {
        id: 's6-e1',
        title: 'Draw me a straight line',
        idea: 'A shoulder and an elbow can only turn, but together they draw a straight line.',
        programs: ['Both turn the same', 'The elbow turns twice as much', 'Six lines like the sun'],
        ports: { A: 'motor', B: 'motor' },
      },
      {
        id: 's6-e2',
        title: 'Touch your nose',
        idea: 'The elbow decides how far, and the shoulder decides which way.',
        programs: ['The wrong length, so it misses', 'The right length'],
        ports: { A: 'motor', B: 'motor', F: 'touch' },
      },
      {
        id: 's6-e3',
        title: 'Show me how',
        idea: 'Lead the arm to a place by hand, press a button, and it remembers.',
        programs: ['Show it four places', 'The short way'],
        ports: { A: 'motor', B: 'motor', F: 'touch' },
      },
      {
        id: 's6-e4',
        title: 'Why do penguins waddle?',
        idea: 'Every step has two beats: lean on one foot, then lift the other.',
        programs: ['Everything at once', 'Lean, then step', 'Half a step early', 'Backwards'],
        ports: { A: 'motor', B: 'motor' },
      },
      {
        id: 's6-e5',
        title: 'One more step?',
        idea: 'Don’t guess where the floor is: go down slowly until you feel it.',
        programs: ['Go to 40', 'Go down until it feels the floor', 'And if there is no floor'],
        ports: { A: 'motor' },
      },
      {
        id: 's6-e6',
        title: 'Why weren’t we born with wheels?',
        idea: 'Wheels are best on a flat floor, and legs are best on a step.',
        programs: ['Round shoes', 'Shoes with legs'],
        ports: { A: 'motor', B: 'motor' },
      },
    ],
  },
];

/** Every episode, in the series' order. */
export const EPISODES: readonly Episode[] = SEASONS.flatMap((season) => season.episodes);

/** Whether an episode is out at a time: its video is on the list and its time has come (./out.ts). */
export const isOut = (episode: Episode, now: number): boolean =>
  episodeVideo(episode, videosOut(now)) !== null;

/** The same as the calendar has it, whether its video is on the list or not (`/videos?day=…`). */
export const isDue = (episode: Episode, now: number): boolean => shownFrom(episode.id) <= now;

/** The seasons the page shows: the episodes that are out, or everything (`/videos?show=all`). */
export const shownSeasons = (all: boolean, out: (episode: Episode) => boolean): Season[] =>
  SEASONS.map((season) => ({
    ...season,
    episodes: season.episodes.filter((episode) => all || out(episode)),
  })).filter((season) => season.episodes.length > 0);

/** The next episode, and when it comes out: `null` when that is not known, or has passed. */
export interface NextEpisode {
  readonly episode: Episode;
  readonly moment: number | null;
}

/** The first episode of the series that is not out, or `null` after the last. */
export function nextEpisode(now: number, out: (episode: Episode) => boolean): NextEpisode | null {
  const episode = EPISODES.find((each) => !out(each));
  if (!episode) return null;
  // Its day passed without it: it is late, and a day gone by is worse than none.
  return { episode, moment: isDue(episode, now) ? null : episodeMoment(episode.id) };
}

/** An episode's season. */
export const seasonNumber = (episode: Episode): number =>
  Number(episode.id.slice(1, episode.id.indexOf('-e')));

/** An episode's number in its season. */
export const episodeNumber = (episode: Episode): number =>
  Number(episode.id.slice(episode.id.indexOf('-e') + 2));

/** The id of an episode's program, by its place in the list: its file's name. */
export const programId = (episode: Episode, index: number): string => `${episode.id}-${index + 1}`;

const THAI: Readonly<Record<string, string>> = TH;

/** One of this list's texts in a language; the English where a word is missing. */
export const listText = (locale: Locale, english: string): string =>
  locale === 'th' ? (THAI[english] ?? english) : english;
