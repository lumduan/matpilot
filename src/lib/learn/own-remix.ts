/**
 * A course level as a made level (ADR 0023 D10): "make your own version" copies a level's mats
 * (every version, D12), its robot's start, the goals and blocks a made level can have, its words,
 * its starting program and a predict level's question (D13), to change into a new challenge. What
 * a made level cannot have yet is left out: blocks of your own and a controller recording. The
 * copy is not proved: its maker passes it with ▶ Try it.
 */
import { DEFAULT_LEVEL_SECONDS, startWorkspace, type Goal, type Level } from './level';
import { OWN_BLOCKS, allowedTypes, notOffered } from './own-blocks';
import {
  OWN_LIMITS,
  VARIABLE_NAME,
  fitScene,
  type OwnKind,
  type OwnLevel,
  type OwnVersion,
} from './own-level';
import { guidePage } from './own-guide';
import { functionNameProblem } from './own-names';
import { inAProject } from './projects';
import { DEFINE_BLOCK, programShape, type BlockState } from './program';
import type { Scene } from './scene';

const KIND: Partial<Record<Level['kind'], OwnKind>> = {
  build: 'build',
  fix: 'fix',
  challenge: 'challenge',
  predict: 'predict',
  guide: 'guide',
};

/** Whether a level's blocks of your own have inputs (unit 11, Blocks with inputs). */
const hasInputs = (level: Level): boolean =>
  [...(level.defines ?? []), ...(level.solutionDefines ?? [])].some((block) => {
    const inputs = (block as BlockState).extraState as { inputs?: unknown } | undefined;
    return Array.isArray(inputs?.inputs) && inputs.inputs.length > 0;
  });

/**
 * Whether a course level can be made your own: every one, since made levels can have recordings,
 * blocks of your own and guides' steps (D14-D16), except those whose blocks of your own have
 * inputs, and those for another robot than the claw robot (unit 12's parking sensor). A made
 * level's blocks of your own have no inputs (D15) and its robot is the claw robot, so such a
 * level would lose its program and its point (2026-12-04). Nor those with two robots (unit 15,
 * ADR 0026): a made level has one. Nor a project's (ADR 0033 D5), until the maker offers its
 * blocks: the copy would lose "reflection" and "start moving, steering".
 */
export const canRemix = (level: Level): boolean =>
  !hasInputs(level) &&
  (level.robot ?? 'claw') === 'claw' &&
  // A made level has one robot; two robots are the course's (ADR 0026).
  !level.partner &&
  !inAProject(level);

/** The block types in a toolbox, and the ids of the made level's blocks that offer them. */
function blocksOf(level: Level): string[] {
  const offered = new Set(level.blocks.map((item) => String(item.type)));
  return OWN_BLOCKS.filter((block) =>
    block.items(['x'], ['x']).some((item) => offered.has(String(item.type))),
  ).map((block) => block.id);
}

/** The names of a course level's blocks of your own that a made level can have (D15). */
function functionsOf(course: Level, variables: readonly string[]): string[] {
  const names: string[] = [];
  for (const block of [...(course.defines ?? []), ...(course.solutionDefines ?? [])]) {
    const name = (block as BlockState).fields?.NAME;
    if (block.type !== DEFINE_BLOCK || typeof name !== 'string' || names.includes(name)) continue;
    if (functionNameProblem(name, [...variables, ...names]) === null) names.push(name);
  }
  return names.slice(0, OWN_LIMITS.functions);
}

/** A course mat as a made level's: its pieces, within a made level's limits. */
function sceneOf(scene: Scene): Scene {
  const zones = scene.zones.map(
    ({ id: zoneId, label, kind, colour, xMm, yMm, widthMm, heightMm, hidden }) => ({
      id: zoneId,
      label: label.slice(0, OWN_LIMITS.label),
      kind,
      colour,
      xMm,
      yMm,
      widthMm,
      heightMm,
      ...(hidden ? { hidden: true } : {}),
    }),
  );
  return {
    widthMm: scene.widthMm,
    heightMm: scene.heightMm,
    walls: scene.walls,
    grid: Boolean(scene.grid),
    zones: zones.slice(0, OWN_LIMITS.zones),
    roads: scene.roads.slice(0, OWN_LIMITS.roads),
    parcels: scene.parcels.slice(0, OWN_LIMITS.parcels),
    obstacles: scene.obstacles.slice(0, OWN_LIMITS.obstacles),
  };
}

/** The goals a made level can have on this mat: those whose zone and parcel it has. */
function goalsOn(scene: Scene, goals: readonly Goal[]): Goal[] {
  const zoneIds = new Set(scene.zones.map((zone) => zone.id));
  const parcelIds = new Set(scene.parcels.map((parcel) => parcel.id));
  return goals
    .filter((goal: Goal) => {
      if ('zone' in goal && !zoneIds.has(goal.zone)) return false;
      if ('parcel' in goal && !parcelIds.has(goal.parcel)) return false;
      // A made level's mat has no tiles to clean (project 6's, ADR 0033).
      if (goal.kind === 'clean') return false;
      // Nor a goal to settle in a zone (project 10's).
      if (goal.kind === 'stays') return false;
      if (goal.kind === 'uses') return OWN_BLOCKS.some((block) => block.uses?.type === goal.block);
      return true;
    })
    .slice(0, OWN_LIMITS.goals);
}

export function remixOf(course: Level, id: string, now: string): OwnLevel {
  const scene = sceneOf(course.scene);
  const variables = (course.variables ?? []).filter((name) => VARIABLE_NAME.test(name));
  const functions = functionsOf(course, variables);
  // A level with blocks of your own offers them, though its calls may be in its program only
  // (unit 5's first levels give no call block to add).
  const offered = new Set([...blocksOf(course), ...(functions.length > 0 ? ['functions'] : [])]);
  const blocks = OWN_BLOCKS.map((block) => block.id).filter(
    (block) =>
      offered.has(block) &&
      (block !== 'variables' || variables.length > 0) &&
      (block !== 'functions' || functions.length > 0),
  );
  const allowed = allowedTypes(blocks, variables, functions);
  const start = startWorkspace(course);
  const startsWithProgram = course.kind === 'fix' || course.kind === 'predict';
  // A level's starting program comes along, of any kind (unit 5's Build it levels start with
  // calls of an empty block of your own), when the made level offers all its blocks.
  const program =
    programShape(start).blocks.length > 0 && notOffered(start, allowed).length === 0 ? start : null;
  // A Fix the bug or Predict level whose program cannot come along is a Build it level.
  const kind: OwnKind = startsWithProgram && !program ? 'build' : (KIND[course.kind] ?? 'build');
  const trials = (course.trials ?? [])
    .slice(0, OWN_LIMITS.versions - 1)
    .map((trial): OwnVersion => {
      const trialScene = sceneOf(trial.scene);
      return {
        label: trial.label.slice(0, OWN_LIMITS.label),
        scene: trialScene,
        start: trial.start ?? course.start,
        goals: goalsOn(trialScene, trial.goals),
      };
    });
  const asked = course.prediction;
  const level: OwnLevel = {
    id,
    title: `${course.title} (my version)`.slice(0, OWN_LIMITS.title),
    kind,
    story: course.story.slice(0, OWN_LIMITS.story),
    goal: course.goal.slice(0, OWN_LIMITS.goal),
    hints: course.hints.slice(0, OWN_LIMITS.hints).map((hint) => hint.slice(0, OWN_LIMITS.hint)),
    madeBy: '',
    scene,
    start: course.start,
    blocks,
    variables: variables.slice(0, OWN_LIMITS.variables),
    // A predict level's answer is a goal when it is played (`playedGoals`), so it is not kept
    // among the goals: changed in the maker, the two would disagree.
    goals: goalsOn(scene, course.goals).filter(
      (goal) =>
        !(kind === 'predict' && asked && goal.kind === 'robot-in' && goal.zone === asked.answer),
    ),
    seconds: course.seconds ?? DEFAULT_LEVEL_SECONDS,
    program,
    solution: null,
    provedFor: null,
    updatedAt: now,
    label: trials.length > 0 ? (course.label ?? '').slice(0, OWN_LIMITS.label) : '',
    trials,
    prediction:
      kind === 'predict' && asked
        ? {
            question: asked.question.slice(0, OWN_LIMITS.question),
            choices: asked.choices.slice(0, OWN_LIMITS.choicesMax),
            answer: asked.answer,
          }
        : null,
    functions,
    controller: course.controller ?? null,
    // A link to another site or a file (Studio's download, the robot's model) is left out.
    steps: (course.steps ?? []).slice(0, OWN_LIMITS.steps).map((step) => ({
      text: step.text.slice(0, OWN_LIMITS.step),
      link: guidePage(step.link?.href ?? null)?.href ?? null,
    })),
  };
  return fitScene(level);
}
