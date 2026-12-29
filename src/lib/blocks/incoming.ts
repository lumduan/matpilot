/**
 * Blocks handed to the Blocks page from another page (ADR 0016): a path made on the Mats page,
 * as the simple blocks "move forward/backward … mm", "turn", "wait … seconds" and "set movement
 * speed" (more moves added 2026-11-10), and "set the line" and "move … until … sees …" (ADR 0021).
 * Kept in this browser until the Blocks page adds them to the open tab (./add-to-tab.ts) or they
 * are dismissed: nothing changes in a program unless the child presses Add there.
 *
 * No Blockly here: the Mats page writes the steps, and the Blocks page makes them into blocks
 * with `stepsToBlocks`. The block types and their inputs are the simple blocks' own
 * (./simple-definitions.ts, ./simple-toolbox.ts); a test loads them into Blockly and checks the
 * Python they make.
 */
import type { WordKey, Words } from '../i18n/words';
import type { PathStep } from '../mats/path';
import { LINE_EDGES, LINE_TARGETS, type LineEdge, type LineTarget } from '../robots/line-program';
import { PORTS, type PortName } from './pybricks';

export const INCOMING_KEY = 'matpilot.blocks.incoming.v1';
/** At most this many steps are accepted. */
export const MAX_INCOMING_STEPS = 200;

export interface IncomingBlocks {
  readonly from: 'mats';
  readonly name: string;
  readonly steps: readonly PathStep[];
}

export function incomingData(name: string, steps: readonly PathStep[]): string {
  return JSON.stringify({ from: 'mats', name, steps } satisfies IncomingBlocks);
}

const whole = (value: unknown, limit: number): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value !== 0 && Math.abs(value) <= limit;
const within = (value: unknown, min: number, max: number): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max;

/** One step read back strictly: anything else refuses the whole hand-over. */
function readStep(step: unknown): PathStep | null {
  if (typeof step !== 'object' || step === null) return null;
  const each = step as Record<string, unknown>;
  if (each.kind === 'turn' && whole(each.degrees, 360)) {
    return { kind: 'turn', degrees: each.degrees };
  }
  if (each.kind === 'straight' && whole(each.mm, 100_000)) {
    return { kind: 'straight', mm: each.mm };
  }
  if (each.kind === 'wait' && within(each.seconds, 0, 600)) {
    return { kind: 'wait', seconds: each.seconds };
  }
  if (each.kind === 'speed' && Number.isInteger(each.percent) && within(each.percent, 0, 100)) {
    return { kind: 'speed', percent: each.percent };
  }
  if (each.kind === 'line' && within(each.onLine, 0, 100) && within(each.onMat, 0, 100)) {
    return { kind: 'line', onLine: each.onLine, onMat: each.onMat };
  }
  if (
    each.kind === 'untilLine' &&
    typeof each.backward === 'boolean' &&
    PORTS.includes(each.port as PortName) &&
    LINE_TARGETS.includes(each.target as LineTarget)
  ) {
    return {
      kind: 'untilLine',
      backward: each.backward,
      port: each.port as PortName,
      target: each.target as LineTarget,
    };
  }
  const port = PORTS.includes(each.port as PortName) ? (each.port as PortName) : null;
  const edge = LINE_EDGES.includes(each.edge as LineEdge) ? (each.edge as LineEdge) : null;
  if (each.kind === 'follow' && port && edge && whole(each.mm, 10_000) && (each.mm as number) > 0) {
    return { kind: 'follow', port, edge, mm: each.mm as number };
  }
  if (
    each.kind === 'lineUp' &&
    typeof each.backward === 'boolean' &&
    PORTS.includes(each.leftPort as PortName) &&
    PORTS.includes(each.rightPort as PortName)
  ) {
    return {
      kind: 'lineUp',
      backward: each.backward,
      leftPort: each.leftPort as PortName,
      rightPort: each.rightPort as PortName,
    };
  }
  if (
    (each.kind === 'followBetween' || each.kind === 'followBetweenUntil') &&
    PORTS.includes(each.leftPort as PortName) &&
    PORTS.includes(each.rightPort as PortName)
  ) {
    const ports = { leftPort: each.leftPort as PortName, rightPort: each.rightPort as PortName };
    if (each.kind === 'followBetweenUntil') return { kind: 'followBetweenUntil', ...ports };
    if (whole(each.mm, 10_000) && (each.mm as number) > 0) {
      return { kind: 'followBetween', ...ports, mm: each.mm as number };
    }
    return null;
  }
  if (each.kind === 'wall' && typeof each.forward === 'boolean' && within(each.seconds, 0.1, 10)) {
    return { kind: 'wall', forward: each.forward, seconds: each.seconds };
  }
  if (each.kind === 'followUntil' && port && edge && PORTS.includes(each.stopPort as PortName)) {
    return { kind: 'followUntil', port, edge, stopPort: each.stopPort as PortName };
  }
  return null;
}

export function readIncoming(raw: string | null): IncomingBlocks | null {
  if (raw === null) return null;
  try {
    const data = JSON.parse(raw) as Record<string, unknown>;
    if (data.from !== 'mats' || !Array.isArray(data.steps)) return null;
    const steps: PathStep[] = [];
    for (const step of (data.steps as unknown[]).slice(0, MAX_INCOMING_STEPS)) {
      const read = readStep(step);
      if (!read) return null;
      steps.push(read);
    }
    if (steps.length === 0) return null;
    const name = typeof data.name === 'string' ? data.name.slice(0, 60) : 'A path';
    return { from: 'mats', name, steps };
  } catch {
    return null;
  }
}

/** What the steps are, for the Blocks page's offer: "moves and turns", "moves, turns and a wait". */
export function describeSteps(steps: readonly PathStep[], words: Words): string {
  const count = (...kinds: readonly PathStep['kind'][]) =>
    steps.filter((step) => kinds.includes(step.kind)).length;
  const counted = (one: WordKey, many: WordKey, n: number) =>
    n === 0 ? null : words(n === 1 ? one : many);
  const kinds = [
    counted('path.kind.move', 'path.kind.moves', count('straight')),
    counted('path.kind.turn', 'path.kind.turns', count('turn')),
    counted('path.kind.wait', 'path.kind.waits', count('wait')),
    counted('path.kind.speed', 'path.kind.speeds', count('speed')),
    counted('path.kind.toLine', 'path.kind.toLines', count('untilLine')),
    count('follow', 'followUntil', 'followBetween', 'followBetweenUntil') > 0
      ? words('path.kind.follow')
      : null,
    count('lineUp') > 0 ? words('path.kind.lineUp') : null,
    count('wall') > 0 ? words('path.kind.wall') : null,
  ].filter((word): word is string => word !== null);
  return kinds.length <= 1
    ? (kinds[0] ?? '')
    : words('path.kind.and', { most: kinds.slice(0, -1).join(', '), last: kinds.at(-1)! });
}

/** Blockly's JSON for the steps as one stack of simple blocks. */
export interface BlockState {
  readonly type: string;
  readonly fields?: Record<string, string | number>;
  readonly inputs?: Record<string, { readonly shadow: BlockState }>;
  readonly next?: { readonly block: BlockState };
}

/** The turn block's angle picker (SHADOW.turn in ./simple-definitions.ts; a test checks). */
export const TURN_SHADOW = 'mp_turn_angle';
/** The speed block's percentage lever (SHADOW.percent; a test checks). */
export const PERCENT_SHADOW = 'mp_percent';

const numberShadow = (value: number) => ({
  shadow: { type: 'math_number', fields: { NUM: value } },
});

function stepBlock(step: PathStep): BlockState {
  switch (step.kind) {
    case 'straight':
      return {
        type: 'mp_move',
        fields: { DIRECTION: step.mm < 0 ? 'BACKWARD' : 'FORWARD', UNIT: 'MM' },
        inputs: { AMOUNT: numberShadow(Math.abs(step.mm)) },
      };
    case 'turn':
      return {
        type: 'mp_move_turn',
        inputs: { ANGLE: { shadow: { type: TURN_SHADOW, fields: { ANGLE: step.degrees } } } },
      };
    case 'wait':
      return { type: 'mp_wait_seconds', inputs: { SECONDS: numberShadow(step.seconds) } };
    case 'speed':
      return {
        type: 'mp_move_speed',
        inputs: { SPEED: { shadow: { type: PERCENT_SHADOW, fields: { PERCENT: step.percent } } } },
      };
    case 'line':
      return {
        type: 'mp_line_set',
        inputs: { ON_LINE: numberShadow(step.onLine), ON_MAT: numberShadow(step.onMat) },
      };
    case 'untilLine':
      return {
        type: 'mp_move_until',
        fields: {
          DIRECTION: step.backward ? 'BACKWARD' : 'FORWARD',
          PORT: step.port,
          TARGET: step.target,
        },
      };
    case 'follow':
      return {
        type: 'mp_follow_line',
        fields: { PORT: step.port, EDGE: step.edge },
        inputs: { MM: numberShadow(step.mm) },
      };
    case 'followBetween':
      return {
        type: 'mp_follow_between',
        fields: { LEFT_PORT: step.leftPort, RIGHT_PORT: step.rightPort },
        inputs: { MM: numberShadow(step.mm) },
      };
    case 'followBetweenUntil':
      return {
        type: 'mp_follow_between_until',
        fields: { LEFT_PORT: step.leftPort, RIGHT_PORT: step.rightPort },
      };
    case 'lineUp':
      return {
        type: 'mp_line_up',
        fields: {
          DIRECTION: step.backward ? 'BACKWARD' : 'FORWARD',
          LEFT_PORT: step.leftPort,
          RIGHT_PORT: step.rightPort,
        },
      };
    case 'wall':
      return {
        type: 'mp_square_wall',
        fields: { DIRECTION: step.forward ? 'FORWARD' : 'BACKWARD' },
        inputs: { SECONDS: numberShadow(step.seconds) },
      };
    case 'followUntil':
      return {
        type: 'mp_follow_line_until',
        fields: { PORT: step.port, EDGE: step.edge, STOP_PORT: step.stopPort },
      };
  }
}

export function stepsToBlocks(steps: readonly PathStep[]): BlockState | null {
  let next: BlockState | null = null;
  for (const step of [...steps].reverse()) {
    const block = stepBlock(step);
    next = next ? { ...block, next: { block: next } } : block;
  }
  return next;
}
