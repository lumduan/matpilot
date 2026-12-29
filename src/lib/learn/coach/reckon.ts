/**
 * Where a program would take the robot, worked out on paper (ADR 0039, "a number worked out"): a
 * robot that drives and turns exactly as far as its blocks say, with no motors, no walls and no
 * sensors. It takes a thousandth of the time of a run, so the search can look through every number a
 * block could have, and leave a change aside that would end far from every place to reach.
 *
 * It never decides: a place is pointed at only when a change passes in the simulation
 * (./search.ts). And it is only asked while it foretells the child's own run (`foretells`): a
 * program that looks at a sensor, or whose robot bumps into something, is not for it.
 *
 * It reads the child's blocks, where the robot starts, and the level's goals and mat, which the
 * child sees too. Pybricks turns clockwise positive, the mat's angles go the other way.
 */
import { contains, overlaps, rectCorners, type Polygon } from '../../geometry/rect';
import type { Pose } from '../../sim/engine';
import type { Outline } from '../check';
import type { Trial } from '../level';
import { DEFINE_BLOCK, PROGRAM_BLOCK, type BlockState } from '../program';
import type { Zone } from '../scene';
import type { Node, Tree } from './blocks';
import { distanceTo } from './look';

/** A block it cannot work out, such as one that reads a sensor. */
class Unknown extends Error {}

/** So many blocks run and the program is taken for one that never ends. */
const MOST_BLOCKS = 3000;
/** Functions in functions; more of them is one that calls itself. */
const MOST_CALLS = 20;
/** The robot is looked at this often on its way, mm, and in a turn, degrees. */
const STEP_MM = 10;
const STEP_DEG = 15;

const COMPARE: Readonly<Record<string, (a: number, b: number) => boolean>> = {
  EQ: (a, b) => a === b,
  NEQ: (a, b) => a !== b,
  LT: (a, b) => a < b,
  LTE: (a, b) => a <= b,
  GT: (a, b) => a > b,
  GTE: (a, b) => a >= b,
};
const SUMS: Readonly<Record<string, (a: number, b: number) => number>> = {
  ADD: (a, b) => a + b,
  MINUS: (a, b) => a - b,
  MULTIPLY: (a, b) => a * b,
  DIVIDE: (a, b) => a / b,
};

/** Blocks that do not move the robot and give nothing to the blocks after them. */
const STILL: ReadonlySet<string> = new Set([
  'mp_wait_seconds',
  'mp_move_speed',
  'mp_light_button',
  'mp_light_button_off',
  'mp_sound_note',
]);

const normal = (degrees: number) => (((degrees % 360) + 540) % 360) - 180;

/** The robot's places on its way through a program, or `null` for a program it cannot work out. */
export function reckon(tree: Tree, start: Pose): readonly Pose[] | null {
  const way: Pose[] = [start];
  let at: Pose = start;
  /** Where the robot thinks it is (ADR 0027), once it keeps track. */
  let thinks: { x: number; y: number; facing: number } | null = null;
  const variables = new Map<string, number>();
  const defines = new Map(
    tree.flatMap((node) =>
      node.block.type === DEFINE_BLOCK && node.block.id ? [[node.block.id, node] as const] : [],
    ),
  );
  let count = 0;
  let calls = 0;

  const drive = (mm: number) => {
    if (!Number.isFinite(mm) || Math.abs(mm) > 10_000) throw new Unknown();
    const facing = (at.headingDeg * Math.PI) / 180;
    const from = at;
    const steps = Math.max(1, Math.ceil(Math.abs(mm) / STEP_MM));
    for (let step = 1; step <= steps; step += 1) {
      const far = (mm * step) / steps;
      at = {
        ...from,
        xMm: from.xMm + far * Math.cos(facing),
        yMm: from.yMm + far * Math.sin(facing),
      };
      way.push(at);
    }
    if (thinks) {
      const to = (thinks.facing * Math.PI) / 180;
      thinks = {
        ...thinks,
        x: thinks.x + mm * Math.cos(to),
        y: thinks.y + mm * Math.sin(to),
      };
    }
  };
  const turn = (clockwise: number) => {
    if (!Number.isFinite(clockwise) || Math.abs(clockwise) > 3600) throw new Unknown();
    const from = at;
    const steps = Math.max(1, Math.ceil(Math.abs(clockwise) / STEP_DEG));
    for (let step = 1; step <= steps; step += 1) {
      at = { ...from, headingDeg: from.headingDeg - (clockwise * step) / steps };
      way.push(at);
    }
    if (thinks) thinks = { ...thinks, facing: thinks.facing - clockwise };
  };
  const faceTo = (facing: number) => {
    if (!thinks) throw new Unknown();
    turn(normal(thinks.facing - facing));
  };

  type Inputs = ReadonlyMap<string, number>;
  const held = (block: BlockState, name: string): BlockState => {
    const input = block.inputs?.[name];
    const inner = input?.block ?? input?.shadow;
    if (!inner) throw new Unknown();
    return inner;
  };
  const idOf = (block: BlockState): string => {
    const id = (block.fields?.VAR as { id?: unknown } | undefined)?.id;
    if (typeof id !== 'string') throw new Unknown();
    return id;
  };
  const value = (block: BlockState, inputs: Inputs): number => {
    switch (block.type) {
      case 'variables_get': {
        const kept = variables.get(idOf(block));
        if (kept === undefined) throw new Unknown();
        return kept;
      }
      case 'mp_func_input': {
        const name = (block.extraState as { input?: string } | undefined)?.input;
        const given = name === undefined ? undefined : inputs.get(name);
        if (given === undefined) throw new Unknown();
        return given;
      }
      case 'math_arithmetic': {
        const sum = SUMS[String(block.fields?.OP)];
        if (!sum) throw new Unknown();
        return sum(value(held(block, 'A'), inputs), value(held(block, 'B'), inputs));
      }
      case 'mp_nav_where': {
        if (!thinks) throw new Unknown();
        const what = block.fields?.WHAT;
        return what === 'X' ? thinks.x : what === 'Y' ? thinks.y : normal(thinks.facing);
      }
    }
    // A number typed in, whatever holds it (a dial, a lever).
    const typed = Object.values(block.fields ?? {});
    if (block.inputs || typed.length !== 1 || typeof typed[0] !== 'number') throw new Unknown();
    return typed[0];
  };
  const truth = (block: BlockState, inputs: Inputs): boolean => {
    const test = block.type === 'logic_compare' ? COMPARE[String(block.fields?.OP)] : undefined;
    if (!test) throw new Unknown();
    return test(value(held(block, 'A'), inputs), value(held(block, 'B'), inputs));
  };

  const inside = (node: Node, name: string): readonly Node[] =>
    node.mouths.find((mouth) => mouth.name === name)?.nodes ?? [];
  const all = (nodes: readonly Node[], inputs: Inputs) => {
    for (const node of nodes) one(node, inputs);
  };
  const one = (node: Node, inputs: Inputs): void => {
    const { block } = node;
    count += 1;
    if (count > MOST_BLOCKS) throw new Unknown();
    if (block.enabled === false || STILL.has(block.type)) return;
    switch (block.type) {
      case 'mp_move': {
        if (block.fields?.UNIT !== 'MM') throw new Unknown();
        const mm = value(held(block, 'AMOUNT'), inputs);
        drive(block.fields.DIRECTION === 'BACKWARD' ? -mm : mm);
        return;
      }
      case 'mp_move_turn':
        turn(value(held(block, 'ANGLE'), inputs));
        return;
      case 'controls_repeat_ext': {
        const times = Math.trunc(value(held(block, 'TIMES'), inputs));
        for (let round = 0; round < times; round += 1) {
          count += 1;
          if (count > MOST_BLOCKS) throw new Unknown();
          all(inside(node, 'DO'), inputs);
        }
        return;
      }
      case 'controls_whileUntil': {
        const until = block.fields?.MODE === 'UNTIL';
        while (truth(held(block, 'BOOL'), inputs) !== until) {
          count += 1;
          if (count > MOST_BLOCKS) throw new Unknown();
          all(inside(node, 'DO'), inputs);
        }
        return;
      }
      case 'controls_if': {
        for (const { name, nodes } of node.mouths) {
          if (name === 'ELSE' || truth(held(block, name.replace('DO', 'IF')), inputs)) {
            all(nodes, inputs);
            return;
          }
        }
        return;
      }
      case 'variables_set':
        variables.set(idOf(block), value(held(block, 'VALUE'), inputs));
        return;
      case 'math_change': {
        const id = idOf(block);
        const was = variables.get(id);
        if (was === undefined) throw new Unknown();
        variables.set(id, was + value(held(block, 'DELTA'), inputs));
        return;
      }
      case 'mp_func_call': {
        const define = defines.get(String(block.fields?.FUNC));
        if (!define) throw new Unknown();
        // A function that calls itself never ends.
        if (calls >= MOST_CALLS) throw new Unknown();
        const names = (define.block.extraState as { inputs?: { id: string }[] } | undefined)
          ?.inputs;
        calls += 1;
        all(
          inside(define, 'DO'),
          new Map((names ?? []).map(({ id }) => [id, value(held(block, `ARG_${id}`), inputs)])),
        );
        calls -= 1;
        return;
      }
      case 'mp_nav_start':
        thinks = {
          x: value(held(block, 'X'), inputs),
          y: value(held(block, 'Y'), inputs),
          facing: value(held(block, 'FACING'), inputs),
        };
        return;
      case 'mp_nav_face':
        faceTo(value(held(block, 'FACING'), inputs));
        return;
      case 'mp_nav_drive_to': {
        const x = value(held(block, 'X'), inputs);
        const y = value(held(block, 'Y'), inputs);
        if (!thinks) throw new Unknown();
        const [dx, dy] = [x - (thinks as { x: number }).x, y - (thinks as { y: number }).y];
        const far = Math.hypot(dx, dy);
        if (far < 1) return;
        faceTo((Math.atan2(dy, dx) * 180) / Math.PI);
        drive(far);
        return;
      }
      default:
        throw new Unknown();
    }
  };
  try {
    for (const node of tree) {
      if (node.block.type === PROGRAM_BLOCK) all(node.mouths[0]?.nodes ?? [], new Map());
      // A "when" block runs beside the program.
      else if (node.block.type !== DEFINE_BLOCK) return null;
    }
  } catch (error) {
    if (error instanceof Unknown) return null;
    throw error;
  }
  return way;
}

const polygon = (zone: Zone): Polygon =>
  rectCorners({
    minX: zone.xMm,
    maxX: zone.xMm + zone.widthMm,
    minY: zone.yMm,
    maxY: zone.yMm + zone.heightMm,
  });

/** What a way does of a level's goals about places: how far it is from the ones it misses, mm. */
export interface Aim {
  readonly far: number;
  /** It drives over a place to keep out of. */
  readonly over: boolean;
}

/**
 * How a way does against the goals about places, as ./check.ts checks a run. Goals of other kinds
 * are for the simulation.
 */
export function aimOf(way: readonly Pose[], trial: Trial, outline: Outline): Aim {
  const end = way.at(-1)!;
  let far = 0;
  const robotAt = (pose: Pose) =>
    rectCorners(outline, pose.headingDeg, { x: pose.xMm, y: pose.yMm });
  const zoneOf = (id: string) => trial.scene.zones.find((zone) => zone.id === id);
  for (const goal of trial.goals) {
    if (!('zone' in goal)) continue;
    const zone = zoneOf(goal.zone);
    if (!zone) continue;
    if (goal.kind === 'robot-in' || goal.kind === 'stays') {
      far += distanceTo(zone, end.xMm, end.yMm);
    } else if (goal.kind === 'robot-inside') {
      const middle = distanceTo(zone, end.xMm, end.yMm);
      far += middle > 0 ? middle + 10 : contains(polygon(zone), robotAt(end)) ? 0 : 10;
    } else if (goal.kind === 'visit') {
      let near = Infinity;
      for (const { xMm, yMm } of way) near = Math.min(near, distanceTo(zone, xMm, yMm));
      far += near;
    }
  }
  if (far > 0) return { far, over: false };
  const over = trial.goals.some((goal) => {
    if (goal.kind !== 'avoid') return false;
    const zone = zoneOf(goal.zone);
    if (!zone) return false;
    const area = polygon(zone);
    const reach = Math.max(
      Math.hypot(outline.minX, outline.minY),
      Math.hypot(outline.maxX, outline.maxY),
      Math.hypot(outline.minX, outline.maxY),
      Math.hypot(outline.maxX, outline.minY),
    );
    return way.some(
      (pose) => distanceTo(zone, pose.xMm, pose.yMm) < reach && overlaps(area, robotAt(pose)),
    );
  });
  return { far, over };
}

/** How near on paper is near enough to try in the simulation, mm: a real drive is a little off. */
export const NEARLY_MM = 40;

/** Whether the robot on paper ends where a run did, so it can be asked about small changes. */
export function foretells(way: readonly Pose[], end: Pose): boolean {
  const last = way.at(-1)!;
  return (
    Math.hypot(last.xMm - end.xMm, last.yMm - end.yMm) < 30 &&
    Math.abs(normal(last.headingDeg - end.headingDeg)) < 6
  );
}
