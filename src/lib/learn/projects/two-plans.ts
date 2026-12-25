/**
 * "Race two plans" (docs/adr/0040-race-levels.md): a plan as a picture flow chart, against a plan
 * written by AI. One race for each video of the series' fourth season, "While the eggs boil" to
 * "Dinner at six", in the videos' order; on trial, without a video, until the season is out.
 *
 * MatPilot wrote the AI's plans beforehand: no AI is asked, and the page says so. A level here has
 * only its words and the name of its race. The jobs, the plans and the best plan are in ../race/,
 * where races.test.ts tries every plan there is.
 *
 * The words here are the page's "In words", for a reader, a teacher or a screen reader; the race
 * itself says a few words at most. The hints go from a question to the idea, and the last one nearly
 * gives the plan, as every level's does.
 */
import type { Level } from '../level';
import type { RaceId } from '../race/races';
import type { Project } from '../projects';
import { depot, town } from '../units/town';

/** A race has no robot and no mat: what a level must have is filled with an empty one. */
const NO_MAT = town([depot(300, 200)], { widthMm: 600, heightMm: 400, grid: false });

const raceLevel = (
  race: RaceId,
  words: Pick<Level, 'id' | 'title' | 'story' | 'goal' | 'hints'>,
): Level => ({
  ...words,
  unit: 'two-plans',
  kind: 'race',
  race,
  scene: NO_MAT,
  start: { xMm: 300, yMm: 200, headingDeg: 90 },
  blocks: [],
  program: [],
  goals: [],
  best: 0,
  solution: [],
});

const levels: Level[] = [
  raceLevel('eggs', {
    id: 'race-1',
    title: 'While the eggs boil',
    story:
      'One cook makes boiled eggs, vegetables and toast. A box with a hand on it needs the cook’s hands, and there is only one pair.',
    goal: 'Have it all ready as soon as you can, and sooner than the AI.',
    hints: [
      'What does the cook do while the eggs boil?',
      'The eggs boil by themselves. Which jobs could be done at the same time as that?',
      'Start with the job that takes longest and doesn’t need you. Put the short jobs beside it, one below the other.',
    ],
  }),
  raceLevel('bell', {
    id: 'race-2',
    title: 'It will call you',
    story:
      'The soup must be stirred for 15 seconds. Meanwhile three guests come and press the button on the counter. Nobody knows when, and some press very quickly.',
    goal: 'Stir the soup and notice every guest, whenever they press.',
    hints: [
      'What happens when somebody presses while you are stirring?',
      'One look is over in a moment. What if the look were beside the stirring, at the same time?',
      'Beside the stirring, the eye becomes a bell: it calls whenever somebody presses. Put all the stirring beside it.',
    ],
  }),
  raceLevel('tray', {
    id: 'race-3',
    title: 'The slowest one decides',
    story:
      'A small factory does three jobs at the same time. The tray turns only when all three are done, six times in all. You may speed up one machine by one second.',
    goal: 'Choose the machine that gets the whole factory done sooner.',
    hints: [
      'Watch the three machines work. Which of them have to wait?',
      'They all wait for the same one. What changes if another one gets quicker?',
      'Speed up the machine that everybody is waiting for.',
    ],
  }),
  raceLevel('bridge', {
    id: 'race-4',
    title: 'After you. No, after you.',
    story:
      'Red and Blue want to cross the same narrow bridge from both ends. It has two halves, and each of them needs both. Their boxes say which half each takes first.',
    goal: 'Get both of them across, and sooner than the AI does.',
    hints: [
      'Red has one half and Blue has the other. What is each of them waiting for?',
      'Whoever has the first half can have the second one too. What if both wanted the same half first?',
      'Agree on the order: both take the same half first. Then one of them waits before the bridge, not on it.',
    ],
  }),
  raceLevel('lift', {
    id: 'race-5',
    title: 'Who does the lift fetch first?',
    story:
      'A lift stands on floor 1. People have pressed on floors 5, 2, 4 and 3. A box is a stop, as tall as the way to it.',
    goal: 'Keep the waits short, and forget nobody, on a busy day too.',
    hints: [
      'How many times does the lift pass a floor where somebody is waiting?',
      'Stop at the floors that are on the way.',
      'Go up and stop at every floor on the way. On the busy day, ask who has waited longest: they need a box in the plan too.',
    ],
  }),
  raceLevel('dinner', {
    id: 'race-6',
    title: 'Dinner at six',
    story:
      'Two arms make toast with a fried egg on top. A box with a plate on it needs the plate, and there is only one. The toast goes on first, then the egg.',
    goal: 'Have it ready as soon as you can, with the egg still hot.',
    hints: [
      'Both arms can cook at the same time. What can only one of them use at a time?',
      'Take the good part of each plan: cook together, as the AI does, and use the plate one after the other, as you do.',
      'Now plan backwards. When is the plate free for the egg? Let the egg’s arm wait first, so that the egg is done just then.',
    ],
  }),
];

export const TWO_PLANS: Project = {
  id: 'two-plans',
  number: 9,
  title: 'Race two plans',
  about:
    'Draw a plan with boxes, race it against a plan written by AI, and make one better than both.',
  trial: true,
  realThing:
    'People who build a bridge or a hospital draw their plan like this: a box for every job, jobs that can be done at the same time side by side. The boxes that must not be late are called the critical path. A dinner is planned in the same way. It only has fewer boxes.',
  program:
    'Every level is a race. You draw your plan, the AI’s plan is shown, you guess who wins, and both run. Then you take the good part of each and make a better one.',
  need: 'No robot, and no AI either: MatPilot wrote the AI’s plans beforehand, and nothing is sent anywhere.',
  grownUps:
    'Six short races about planning: jobs side by side, a call instead of looking again and again, the slowest one, one order for everybody, nobody forgotten, and all of it together. The child plans first and only then sees the AI’s plan. Sometimes the AI is right, and seeing why counts as much as winning. About 30 minutes; no unit is needed first. A question to ask afterwards: what did you take from the other plan?',
  levels,
};
