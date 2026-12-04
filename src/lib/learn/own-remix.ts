/**
 * A course level as a made level (ADR 0023 D10): "make your own version" copies a level's first
 * mat, its robot's start, the goals and blocks a made level can have, its words and its starting
 * program, to change into a new challenge. What a made level cannot have yet is left out: the
 * other versions of the mat, blocks of your own, and a controller recording. The copy is not
 * proved: its maker passes it with ▶ Try it.
 */
import { DEFAULT_LEVEL_SECONDS, startWorkspace, type Goal, type Level } from './level';
import { OWN_BLOCKS, allowedTypes, notOffered } from './own-blocks';
import { OWN_LIMITS, VARIABLE_NAME, fitScene, type OwnKind, type OwnLevel } from './own-level';
import { programShape } from './program';

const KIND: Partial<Record<Level['kind'], OwnKind>> = {
  build: 'build',
  fix: 'fix',
  challenge: 'challenge',
  predict: 'build',
};

/** Whether a course level can be made your own: every level with blocks. */
export const canRemix = (level: Level): boolean => level.kind !== 'guide' && !level.controller;

/** The block types in a toolbox, and the ids of the made level's blocks that offer them. */
function blocksOf(level: Level): string[] {
  const offered = new Set(level.blocks.map((item) => String(item.type)));
  return OWN_BLOCKS.filter((block) =>
    block.items(['x']).some((item) => offered.has(String(item.type))),
  ).map((block) => block.id);
}

export function remixOf(course: Level, id: string, now: string): OwnLevel {
  const zones = course.scene.zones.map(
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
  const zoneIds = new Set(zones.map((zone) => zone.id));
  const parcelIds = new Set(course.scene.parcels.map((parcel) => parcel.id));
  const variables = (course.variables ?? []).filter((name) => VARIABLE_NAME.test(name));
  const blocks = blocksOf(course).filter((block) => block !== 'variables' || variables.length > 0);
  const allowed = allowedTypes(blocks, variables);
  const goals = course.goals.filter((goal: Goal) => {
    if ('zone' in goal && !zoneIds.has(goal.zone)) return false;
    if ('parcel' in goal && !parcelIds.has(goal.parcel)) return false;
    if (goal.kind === 'uses') return OWN_BLOCKS.some((block) => block.uses?.type === goal.block);
    return true;
  });
  const start = startWorkspace(course);
  const program =
    course.kind === 'fix' &&
    programShape(start).blocks.length > 0 &&
    notOffered(start, allowed).length === 0
      ? start
      : null;
  const level: OwnLevel = {
    id,
    title: `${course.title} (my version)`.slice(0, OWN_LIMITS.title),
    // A Fix the bug level whose program cannot come along is a Build it level.
    kind: program ? 'fix' : course.kind === 'fix' ? 'build' : (KIND[course.kind] ?? 'build'),
    story: course.story.slice(0, OWN_LIMITS.story),
    goal: course.goal.slice(0, OWN_LIMITS.goal),
    hints: course.hints.slice(0, OWN_LIMITS.hints).map((hint) => hint.slice(0, OWN_LIMITS.hint)),
    madeBy: '',
    scene: {
      widthMm: course.scene.widthMm,
      heightMm: course.scene.heightMm,
      walls: course.scene.walls,
      grid: Boolean(course.scene.grid),
      zones: zones.slice(0, OWN_LIMITS.zones),
      roads: course.scene.roads.slice(0, OWN_LIMITS.roads),
      parcels: course.scene.parcels.slice(0, OWN_LIMITS.parcels),
      obstacles: course.scene.obstacles.slice(0, OWN_LIMITS.obstacles),
    },
    start: course.start,
    blocks,
    variables: variables.slice(0, OWN_LIMITS.variables),
    goals: goals.slice(0, OWN_LIMITS.goals),
    seconds: course.seconds ?? DEFAULT_LEVEL_SECONDS,
    program,
    solution: null,
    provedFor: null,
    updatedAt: now,
  };
  return fitScene(level);
}
