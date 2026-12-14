/**
 * The help pictures of the motor blocks, simple and Advanced (../draw.ts; the maintainer's ask of
 * 2026-12-14). Each shows the motor's face, as round 1's "motor run for" does: its axle, and a
 * dot that turns with it, clockwise for a positive amount. The block's own values change what
 * happens: its port (a small tag on a cable, bottom left), the angle, the speed, the time, the
 * power, and how it stops (hold shows a padlock: the motor keeps its place).
 *
 * A turn's direction and length follow MatPilot's simulation (src/lib/sim/engine.ts): a negative
 * speed or angle turns the other way, and "to angle" turns whichever way reaches the angle, its
 * speed's sign ignored. Durations are the real ones where the block gives a speed, kept between
 * half a second and three, so a picture is neither a blur nor a wait.
 *
 * Browser-only when drawing: it makes DOM nodes.
 */
import { STALL_STRENGTH_DEFAULT } from '../../pybricks';
import { HEIGHT, clamp, el, label, play, round, tick } from '../kit';
import { numberOr, type SceneGroup, type SceneSource } from '../types';

/** How a motor ends a move or a stop: keeps its place, stops, or spins freely to rest. */
type Ending = 'hold' | 'brake' | 'coast';

type MotorsScene = { readonly group: 'motors' } & (
  | {
      /** Spinning, then stopped: quickly (brake), at once and held, or slowly (coast). */
      readonly kind: 'stop';
      readonly ports: readonly string[];
      readonly ending: Ending;
    }
  /** Spinning at `percent` of its top speed, a gauge showing it. */
  | { readonly kind: 'setSpeed'; readonly port: string; readonly percent: number }
  /** Turning while its position counts up in degrees, from the 0 mark. */
  | { readonly kind: 'position'; readonly port: string | null }
  /** Spinning, its speed in degrees per second shown. */
  | { readonly kind: 'speed' }
  /** Still, while its position becomes `angle`: the 0 mark moves, the axle does not. */
  | { readonly kind: 'reset'; readonly port: string | null; readonly angle: number }
  /**
   * Turns to the mark at `target` degrees, from somewhere else, at `speed` °/s (the motor's own
   * speed when null).
   */
  | {
      readonly kind: 'goTo';
      readonly port: string | null;
      readonly target: number;
      readonly speed: number | null;
      readonly hold: boolean;
    }
  /** An arm on the axle turns until a block stops it, then stays pressed against it. */
  | {
      readonly kind: 'untilStalled';
      readonly port: string;
      readonly clockwise: boolean;
      readonly strength: number;
    }
  /** The arm pressed against a block, trying to turn and not moving: yes. */
  | { readonly kind: 'stalled'; readonly port: string }
  /** Turns by `degrees` (clockwise positive) at `speed` °/s. */
  | {
      readonly kind: 'turnBy';
      readonly degrees: number;
      readonly speed: number;
      readonly hold: boolean;
    }
  /** Turns at `speed` °/s for `ms`, a clock ring filling meanwhile. */
  | {
      readonly kind: 'turnFor';
      readonly ms: number;
      readonly speed: number;
      readonly hold: boolean;
    }
  /** Keeps turning at `speed` °/s. */
  | { readonly kind: 'run'; readonly speed: number }
  /** Keeps turning with `percent` of the battery's power, a battery showing it. */
  | { readonly kind: 'power'; readonly percent: number }
);

// ---------------------------------------------------------------------------------------------
// Reading a block
// ---------------------------------------------------------------------------------------------

const portOf = (source: SceneSource) => source.field('PORT') ?? 'A';

/** A "motor … stop" block's ports: its own, then each one ⊕ added (PORT1, PORT2, …). */
function portsOf(source: SceneSource): string[] {
  const ports = [portOf(source)];
  for (let index = 1; index < 6; index += 1) {
    const port = source.field(`PORT${index}`);
    if (port === null) break;
    ports.push(port);
  }
  return ports;
}

/** An Advanced block's "then": hold unless it says brake or coast. */
const holds = (source: SceneSource) => (source.field('THEN') ?? 'HOLD') === 'HOLD';

const SPEED = 500;

function pick(source: SceneSource): MotorsScene | null {
  const group = 'motors' as const;
  switch (source.type) {
    case 'mp_motor_stop_simple':
      // "motor A stop" brakes (its Python is `brake()`, ../../reference.ts).
      return { group, kind: 'stop', ports: portsOf(source), ending: 'brake' };
    case 'mp_motor_stop': {
      const mode = source.field('MODE');
      const ending: Ending = mode === 'hold' ? 'hold' : mode === 'brake' ? 'brake' : 'coast';
      return { group, kind: 'stop', ports: [], ending };
    }
    case 'mp_motor_set_speed':
      return {
        group,
        kind: 'setSpeed',
        port: portOf(source),
        percent: clamp(numberOr(source.number('SPEED'), 50), 0, 100),
      };
    case 'mp_motor_position':
      return { group, kind: 'position', port: portOf(source) };
    case 'mp_motor_angle':
      return { group, kind: 'position', port: null };
    case 'mp_motor_speed':
      return { group, kind: 'speed' };
    case 'mp_motor_reset_position':
      return { group, kind: 'reset', port: portOf(source), angle: 0 };
    case 'mp_motor_reset_angle':
      return { group, kind: 'reset', port: null, angle: numberOr(source.number('ANGLE'), 0) };
    case 'mp_motor_run_to':
      return {
        group,
        kind: 'goTo',
        port: portOf(source),
        target: numberOr(source.number('ANGLE'), 0),
        speed: null,
        hold: false,
      };
    case 'mp_motor_run_target':
      return {
        group,
        kind: 'goTo',
        port: null,
        target: numberOr(source.number('TARGET'), 0),
        speed: numberOr(source.number('SPEED'), SPEED),
        hold: holds(source),
      };
    case 'mp_motor_run_until_stalled':
      return {
        group,
        kind: 'untilStalled',
        port: portOf(source),
        clockwise: source.field('DIRECTION') !== 'COUNTERCLOCKWISE',
        strength: clamp(
          Math.round(numberOr(Number(source.field('STRENGTH') ?? NaN), STALL_STRENGTH_DEFAULT)),
          1,
          100,
        ),
      };
    case 'mp_motor_stalled':
      return { group, kind: 'stalled', port: portOf(source) };
    case 'mp_motor_run_angle':
      return {
        group,
        kind: 'turnBy',
        degrees: numberOr(source.number('ANGLE'), 360),
        speed: numberOr(source.number('SPEED'), SPEED),
        hold: holds(source),
      };
    case 'mp_motor_run_time':
      return {
        group,
        kind: 'turnFor',
        ms: Math.max(0, numberOr(source.number('TIME'), 1000)),
        speed: numberOr(source.number('SPEED'), SPEED),
        hold: holds(source),
      };
    case 'mp_motor_run':
      return { group, kind: 'run', speed: numberOr(source.number('SPEED'), SPEED) };
    case 'mp_motor_dc':
      return {
        group,
        kind: 'power',
        percent: clamp(numberOr(source.number('DUTY'), 50), -100, 100),
      };
    default:
      return null;
  }
}

// ---------------------------------------------------------------------------------------------
// The parts
// ---------------------------------------------------------------------------------------------

/** Where the motor's middle is, unless a scene needs room beside it. */
const CX = 62;
const CY = 48;
/** The labels' line, as kit's `label` puts it. */
const LABEL_Y = HEIGHT - 8;
/** Round 1's axle: a cross. */
const AXLE = 'M-3 -11 H3 V-3 H11 V3 H3 V11 H-3 V3 H-11 V-3 H-3 Z';

/** A point `radius` from (cx, cy), `degrees` clockwise from straight up. */
function at(cx: number, cy: number, radius: number, degrees: number): [number, number] {
  const angle = (degrees * Math.PI) / 180;
  return [cx + radius * Math.sin(angle), cy - radius * Math.cos(angle)];
}

const rotate = (degrees: number) => `rotate(${degrees.toFixed(1)}deg)`;

/**
 * The motor's face (round 1's: its case, face, axle and dot), with `parts` turning with the axle
 * under it. Returns what turns.
 */
function motor(
  svg: SVGSVGElement,
  cx = CX,
  cy = CY,
  { dot = true, parts = [] as SVGElement[] } = {},
): SVGGElement {
  svg.append(
    el('circle', { cx, cy, r: 30, class: 'bh-motor' }),
    el('circle', { cx, cy, r: 22, class: 'bh-motor-face' }),
  );
  const centre = el('g', { transform: `translate(${cx} ${cy})` });
  const axle = el('g', {}, ...parts, el('path', { d: AXLE, class: 'bh-axle' }));
  if (dot) axle.append(el('circle', { cx: 0, cy: -17, r: 3, class: 'bh-mark' }));
  centre.append(axle);
  svg.append(centre);
  return axle;
}

/** The ports a motor is plugged into: small tags at the bottom left, each on a cable. */
function ports(svg: SVGSVGElement, letters: readonly string[], cx = CX, cy = CY): void {
  const [toX, toY] = at(cx, cy, 31, 225);
  letters.slice(0, 3).forEach((letter, index) => {
    const y = 80 - index * 20;
    svg.append(
      el('path', {
        d: `M20 ${y} C${(20 + toX) / 2} ${y} ${toX - 6} ${toY + 6} ${toX.toFixed(1)} ${toY.toFixed(1)}`,
        class: 'bh-arrow',
      }),
      el('rect', { x: 6, y: y - 7, width: 14, height: 14, rx: 3, class: 'bh-motor-face' }),
      el('text', { x: 13, y: y + 4.2, class: 'bh-question-mark', 'text-anchor': 'middle' }, letter),
    );
  });
}

/** A mark just outside the motor's case at `degrees`, pointing in: its 0, or where it goes. */
function mark(cx: number, cy: number, degrees: number, className: string): SVGGElement {
  const outer = el('g', { transform: `translate(${cx} ${cy})` });
  const pointer = el('path', { d: 'M0 -32.5 l-4.5 -7 h9 Z', class: className });
  pointer.style.transform = rotate(degrees);
  outer.append(pointer);
  return outer;
}

/**
 * A curved arrow round the motor, `radius` out, from `from` to `to` degrees (clockwise from
 * straight up): the way it turns.
 */
function curvedArrow(cx: number, cy: number, from: number, to: number, radius = 37) {
  const clockwise = to > from;
  const [x1, y1] = at(cx, cy, radius, from);
  const [x2, y2] = at(cx, cy, radius, to);
  // The arrow's head, along the way it turns at its end.
  const angle = (to * Math.PI) / 180;
  const way = clockwise ? 1 : -1;
  const [tx, ty] = [way * Math.cos(angle), way * Math.sin(angle)];
  const [nx, ny] = [Math.sin(angle), -Math.cos(angle)];
  const back = (side: number) =>
    `${(x2 - tx * 6 + nx * side * 4).toFixed(1)} ${(y2 - ty * 6 + ny * side * 4).toFixed(1)}`;
  const large = Math.abs(to - from) > 180 ? 1 : 0;
  return el('path', {
    d: `M${x1.toFixed(1)} ${y1.toFixed(1)} A${radius} ${radius} 0 ${large} ${clockwise ? 1 : 0} ${x2.toFixed(1)} ${y2.toFixed(1)} M${back(1)} L${x2.toFixed(1)} ${y2.toFixed(1)} L${back(-1)}`,
    class: 'bh-arrow',
  });
}

/** A curved arrow over the top of the motor: the way it keeps turning. */
const spinArrow = (cx: number, cy: number, clockwise: boolean) =>
  clockwise ? curvedArrow(cx, cy, -40, 40) : curvedArrow(cx, cy, 40, -40);

/** A dashed track round the motor from `from` to `to` degrees (a whole circle from 360 on). */
function track(cx: number, cy: number, from: number, to: number, radius = 37): SVGElement {
  const sweep = Math.abs(to - from);
  if (sweep >= 359.9) return el('circle', { cx, cy, r: radius, class: 'bh-track' });
  const [x1, y1] = at(cx, cy, radius, from);
  const [x2, y2] = at(cx, cy, radius, to);
  return el('path', {
    d: `M${x1.toFixed(1)} ${y1.toFixed(1)} A${radius} ${radius} 0 ${sweep > 180 ? 1 : 0} ${to > from ? 1 : 0} ${x2.toFixed(1)} ${y2.toFixed(1)}`,
    class: 'bh-track',
  });
}

/** A padlock: the motor holds its place. */
const padlock = (x: number, y: number) =>
  el(
    'g',
    {},
    el('path', { d: `M${x - 4} ${y} v-3.5 a4 4 0 0 1 8 0 v3.5`, class: 'bh-note-stem' }),
    el('rect', { x: x - 6.5, y, width: 13, height: 10, rx: 2, class: 'bh-note' }),
  );

/** A stop sign: a square, as on a player's stop button. */
function stopSign(x: number, y: number): SVGRectElement {
  const sign = el('rect', { x: x - 7, y: y - 7, width: 14, height: 14, rx: 2.5 });
  sign.style.setProperty('fill', 'var(--error-text)');
  return sign;
}

/** Shows `node` from `offset` of the loop on (with less motion: shown). */
function appear(node: SVGElement, offset: number, duration: number): void {
  play(
    node,
    [
      { opacity: 0, offset: 0 },
      { opacity: 0, offset: Math.max(0, offset - 0.02) },
      { opacity: 1, offset },
      { opacity: 1, offset: 1 },
    ],
    duration,
  );
}

/** A value block's answer: a rounded box with a number in it. */
function answerBox(svg: SVGSVGElement, x: number, y: number, width = 48): void {
  svg.append(el('rect', { x, y, width, height: 22, rx: 11, class: 'bh-motor-face' }));
}

/**
 * Numbers that take turns in one place: `texts[i + 1]` replaces `texts[i]` at `switches[i]` of
 * the loop. With less motion the last one shows.
 */
function counter(
  svg: SVGSVGElement,
  x: number,
  y: number,
  texts: readonly string[],
  switches: readonly number[],
  duration: number,
): void {
  texts.forEach((text, index) => {
    const node = el('text', { x, y, class: 'bh-question-mark', 'text-anchor': 'middle' }, text);
    svg.append(node);
    if (texts.length === 1) return;
    const start = index === 0 ? 0 : switches[index - 1]!;
    const end = index === texts.length - 1 ? 1 : switches[index]!;
    const frames: Keyframe[] = [];
    if (start > 0) frames.push({ opacity: 0, offset: 0 }, { opacity: 0, offset: start });
    frames.push({ opacity: 1, offset: start });
    if (end < 1) {
      frames.push(
        { opacity: 1, offset: end },
        { opacity: 0, offset: end },
        { opacity: 0, offset: 1 },
      );
    } else {
      frames.push({ opacity: 1, offset: 1 });
    }
    play(node, frames, duration);
  });
}

/** Turns for ever, a turn each `period` ms (none at 0), the way of `clockwise`. */
function spin(axle: SVGElement, period: number, clockwise: boolean): void {
  if (!Number.isFinite(period) || period <= 0) return;
  play(axle, [{ transform: rotate(0) }, { transform: rotate(clockwise ? 360 : -360) }], period);
}

/** A turn each this many ms at full speed or power, for the pictures that show a share of it. */
const FULL_TURN_MS = 900;

/** A label's amount with the way it turns: ↻ for a positive `value`, ↺ for a negative one. */
const turning = (value: number, amount: string) =>
  `${value > 0 ? '↻ ' : value < 0 ? '↺ ' : ''}${amount}`;

/** How long a move of `degrees` at `speed` °/s takes, kept between half a second and three. */
const moveMs = (degrees: number, speed: number | null) =>
  speed === null || speed === 0
    ? clamp(700 + Math.abs(degrees) * 3, 900, 2400)
    : clamp((Math.abs(degrees) / Math.abs(speed)) * 1000, 500, 3000);

/** Still for `before` ms, a move of `move` ms, then still for `after` ms: the offsets. */
function timing(move: number, before = 500, after = 1500) {
  const total = before + move + after;
  return { total, start: before / total, end: (before + move) / total };
}

// ---------------------------------------------------------------------------------------------
// The scenes
// ---------------------------------------------------------------------------------------------

function stop(svg: SVGSVGElement, letters: readonly string[], ending: Ending): void {
  if (letters.length > 0) ports(svg, letters);
  const axle = motor(svg);
  const total = 4000;
  const stopAt = 0.4;
  // How long it takes to come to rest: coasting is slow, braking quick, holding at once.
  const slowing = ending === 'coast' ? 0.42 : ending === 'brake' ? 0.1 : 0.02;
  // About a turn a second, and coming to rest at the top, where it starts again.
  const travelled = stopAt + slowing / 2;
  const turns = Math.max(1, Math.round((0.45 * total * travelled) / 360));
  const perOffset = (turns * 360) / travelled;
  play(
    axle,
    [
      { transform: rotate(0), offset: 0 },
      // Slowing evenly: a quadratic ease-out, as fast at its start as the turning before it.
      {
        transform: rotate(perOffset * stopAt),
        offset: stopAt,
        easing: 'cubic-bezier(0.33, 0.67, 0.67, 1)',
      },
      { transform: rotate(turns * 360), offset: stopAt + slowing },
      { transform: rotate(turns * 360), offset: 1 },
    ],
    total,
  );
  const sign = stopSign(122, 48);
  svg.append(sign);
  appear(sign, stopAt, total);
  if (ending === 'hold') {
    const lock = padlock(122, 64);
    svg.append(lock);
    appear(lock, stopAt + slowing, total);
  }
}

function setSpeed(svg: SVGSVGElement, port: string, percent: number): void {
  const cx = 58;
  ports(svg, [port], cx);
  const axle = motor(svg, cx);
  svg.append(spinArrow(cx, CY, true));
  spin(axle, percent > 0 ? clamp(FULL_TURN_MS / (percent / 100), 300, 12000) : 0, true);
  // A gauge: its needle at the block's %, from 0 on the left to 100 on the right.
  const gx = 126;
  const gy = 58;
  const radius = 21;
  const point = (share: number, length = radius): [number, number] => {
    const angle = Math.PI * (1 - share);
    return [gx + length * Math.cos(angle), gy - length * Math.sin(angle)];
  };
  const [ex, ey] = point(percent / 100);
  const back = el('path', {
    d: `M${gx - radius} ${gy} A${radius} ${radius} 0 0 1 ${gx + radius} ${gy}`,
    class: 'bh-progress',
  });
  back.style.setProperty('stroke', 'var(--border)');
  svg.append(back);
  if (percent > 0) {
    svg.append(
      el('path', {
        d: `M${gx - radius} ${gy} A${radius} ${radius} 0 0 1 ${ex.toFixed(1)} ${ey.toFixed(1)}`,
        class: 'bh-progress',
      }),
    );
  }
  const [nx, ny] = point(percent / 100, radius - 6);
  svg.append(
    el('line', { x1: gx, y1: gy, x2: nx.toFixed(1), y2: ny.toFixed(1), class: 'bh-hand' }),
    el('circle', { cx: gx, cy: gy, r: 3, class: 'bh-mark' }),
    label(`${round(percent)} %`, gx + 14, LABEL_Y),
  );
}

function position(svg: SVGSVGElement, port: string | null): void {
  const cx = 58;
  if (port) ports(svg, [port], cx);
  svg.append(mark(cx, CY, 0, 'bh-wall'));
  const axle = motor(svg, cx);
  const { total, start, end } = timing(2400, 400, 1200);
  const turned = 180;
  play(
    axle,
    [
      { transform: rotate(0), offset: 0 },
      { transform: rotate(0), offset: start },
      { transform: rotate(turned), offset: end },
      { transform: rotate(turned), offset: 1 },
    ],
    total,
  );
  // The answer counts up as the dot goes round, by 30°.
  const steps = [0, 30, 60, 90, 120, 150, 180];
  answerBox(svg, 102, 37);
  counter(
    svg,
    126,
    52.5,
    steps.map((value) => `${value}°`),
    steps.slice(1).map((value) => start + ((end - start) * (value - 15)) / turned),
    total,
  );
}

function speed(svg: SVGSVGElement): void {
  const axle = motor(svg);
  svg.append(spinArrow(CX, CY, true));
  // A turn a second: 360 °/s.
  spin(axle, 1000, true);
  answerBox(svg, 104, 33);
  counter(svg, 128, 48.5, ['360'], [], 1000);
  svg.append(label('°/s', 128 + 9, 70));
}

function reset(svg: SVGSVGElement, port: string | null, angle: number): void {
  const cx = 58;
  if (port) ports(svg, [port], cx);
  // Where it is now: 120° round from its old 0. The axle never moves.
  const now = 120;
  const zero = mark(cx, CY, 0, 'bh-wall');
  zero.setAttribute('class', 'bh-ghost');
  svg.append(zero);
  const moving = mark(cx, CY, 0, 'bh-wall');
  svg.append(moving);
  const axle = motor(svg, cx);
  axle.style.transform = rotate(now);
  const total = 3600;
  const at0 = 0.38;
  // The 0 mark moves so the dot is `angle` past it, the short way round.
  const shift = now - angle;
  const to = ((((shift + 180) % 360) + 360) % 360) - 180;
  const pointer = moving.firstElementChild;
  if (pointer instanceof SVGElement) {
    play(
      pointer,
      [
        { transform: rotate(0), offset: 0 },
        { transform: rotate(0), offset: at0, easing: 'ease-in-out' },
        { transform: rotate(to), offset: at0 + 0.14 },
        { transform: rotate(to), offset: 1 },
      ],
      total,
    );
  }
  answerBox(svg, 102, 37);
  counter(svg, 126, 52.5, [`${now}°`, `${round(angle)}°`], [at0], total);
}

function goTo(
  svg: SVGSVGElement,
  port: string | null,
  target: number,
  speed: number | null,
  hold: boolean,
): void {
  const cx = 58;
  if (port) ports(svg, [port], cx);
  // From a little way off, so it turns towards the mark; back down to it for 0. At a speed of 0
  // it does not move (src/lib/sim/engine.ts).
  const from = target > 0 ? target - 135 : target + 135;
  const shown = speed === 0 ? from : target;
  if (shown !== from) svg.append(track(cx, CY, from, shown));
  if (((target % 360) + 360) % 360 !== 0) svg.append(mark(cx, CY, 0, 'bh-wall'));
  svg.append(mark(cx, CY, target, 'bh-mark'));
  const axle = motor(svg, cx);
  const [gx, gy] = at(cx, CY, 17, from);
  const start = el('circle', { cx: gx.toFixed(1), cy: gy.toFixed(1), r: 3, class: 'bh-mark' });
  start.style.setProperty('opacity', '0.3');
  svg.append(start);
  const { total, start: begin, end } = timing(moveMs(shown - from, speed));
  play(
    axle,
    [
      { transform: rotate(from), offset: 0 },
      { transform: rotate(from), offset: begin, easing: 'ease-in-out' },
      { transform: rotate(shown), offset: end },
      { transform: rotate(shown), offset: 1 },
    ],
    total,
  );
  if (hold) {
    const lock = padlock(cx + 48, 18);
    svg.append(lock);
    appear(lock, end, total);
  }
  svg.append(label(`${round(target)}°`));
}

/** The angle where the arm meets the block, clockwise from straight up. */
const MEETS = 100;

/** An arm on the axle (a beam with holes), and the block that stops it at `MEETS`. */
function arm(svg: SVGSVGElement, cx: number, cy: number, clockwise: boolean): SVGGElement {
  const way = clockwise ? 1 : -1;
  const beam = el('rect', { x: -4.5, y: -42, width: 9, height: 46, rx: 4.5, class: 'bh-body' });
  const holes = [-37, -28].map((y) => {
    const hole = el('circle', { cx: 0, cy: y, r: 1.8 });
    hole.style.setProperty('fill', 'var(--surface)');
    return hole;
  });
  // The block, outside the motor's case, just where the arm's side meets it.
  const block = el('rect', {
    x: way > 0 ? 4.5 : -16.5,
    y: -46,
    width: 12,
    height: 14,
    rx: 2,
    class: 'bh-wall',
    transform: `translate(${cx} ${cy}) rotate(${way * MEETS})`,
  });
  svg.append(block);
  return motor(svg, cx, cy, { dot: false, parts: [beam, ...holes] });
}

/** Short lines where the arm presses on the block, out beyond its end. */
function bump(cx: number, cy: number, clockwise: boolean): SVGGElement {
  const way = clockwise ? 1 : -1;
  const lines = [
    `M${way} -49 l${-way * 2} -5`,
    `M${way * 6} -50 v-6`,
    `M${way * 11} -49 l${way * 2} -5`,
  ];
  return el(
    'g',
    { transform: `translate(${cx} ${cy}) rotate(${way * MEETS})` },
    ...lines.map((d) => el('path', { d, class: 'bh-arrow' })),
  );
}

function untilStalled(
  svg: SVGSVGElement,
  port: string,
  clockwise: boolean,
  strength: number,
): void {
  // The block is on the side it turns to: leave room there.
  const cx = clockwise ? 74 : 86;
  const cy = 50;
  ports(svg, [port], cx, cy);
  const swinging = arm(svg, cx, cy, clockwise);
  const end = (clockwise ? 1 : -1) * MEETS;
  // Where it started, faintly.
  const start = el('rect', { x: -4.5, y: -42, width: 9, height: 46, rx: 4.5, class: 'bh-body' });
  start.setAttribute('transform', `translate(${cx} ${cy})`);
  start.style.setProperty('opacity', '0.22');
  svg.insertBefore(start, svg.querySelector('.bh-motor'));
  const { total, start: begin, end: meets } = timing(1400, 500, 1500);
  play(
    swinging,
    [
      { transform: rotate(0), offset: 0 },
      { transform: rotate(0), offset: begin, easing: 'ease-in' },
      { transform: rotate(end), offset: meets },
      { transform: rotate(end), offset: 1 },
    ],
    total,
  );
  const pressed = bump(cx, cy, clockwise);
  svg.append(pressed);
  appear(pressed, meets, total);
  svg.append(label(`${clockwise ? '↻' : '↺'} ${strength} %`));
}

function stalled(svg: SVGSVGElement, port: string): void {
  const cx = 66;
  const cy = 50;
  ports(svg, [port], cx, cy);
  const pushing = arm(svg, cx, cy, true);
  // Trying to turn on, and not moving: a small push against the block, again and again.
  const frames: Keyframe[] = [];
  for (let index = 0; index <= 8; index += 1) {
    frames.push({ transform: rotate(MEETS - (index % 2 === 1 ? 2.5 : 0)), offset: index / 8 });
  }
  play(pushing, frames, 1600);
  svg.append(curvedArrow(cx, cy, 58, 88, 46), bump(cx, cy, true));
  const yes = tick(136, 22);
  svg.append(yes);
  appear(yes, 0.4, 2600);
}

function turnBy(svg: SVGSVGElement, degrees: number, speed: number, hold: boolean): void {
  // A negative speed turns the other way; a speed of 0 does not move (src/lib/sim/engine.ts).
  const signed = Math.sign(speed) * degrees;
  const shown = clamp(signed, -720, 720);
  if (shown !== 0) {
    const [ex, ey] = at(CX, CY, 37, shown);
    svg.append(
      track(CX, CY, 0, shown),
      el('circle', { cx: ex.toFixed(1), cy: ey.toFixed(1), r: 2.5, class: 'bh-mark' }),
    );
  }
  const axle = motor(svg);
  const { total, start, end } = timing(moveMs(shown, speed));
  play(
    axle,
    [
      { transform: rotate(0), offset: 0 },
      { transform: rotate(0), offset: start, easing: 'ease-in-out' },
      { transform: rotate(shown), offset: end },
      { transform: rotate(shown), offset: 1 },
    ],
    total,
  );
  if (hold) {
    const lock = padlock(CX + 48, 18);
    svg.append(lock);
    appear(lock, end, total);
  }
  svg.append(label(turning(signed, `${round(Math.abs(degrees))}°`)));
}

function turnFor(svg: SVGSVGElement, ms: number, speed: number, hold: boolean): void {
  const cx = 56;
  const axle = motor(svg, cx);
  const shownMs = clamp(ms, 300, 4000);
  const turned = clamp((speed * shownMs) / 1000, -1080, 1080);
  const { total, start, end } = timing(shownMs, 500, 1400);
  play(
    axle,
    [
      { transform: rotate(0), offset: 0 },
      { transform: rotate(0), offset: start },
      { transform: rotate(turned), offset: end },
      { transform: rotate(turned), offset: 1 },
    ],
    total,
  );
  // A clock ring, filling while it turns.
  const kx = 126;
  const ky = 40;
  const radius = 15;
  const circumference = 2 * Math.PI * radius;
  const ring = el('circle', {
    cx: kx,
    cy: ky,
    r: radius,
    class: 'bh-progress',
    'stroke-dasharray': circumference.toFixed(1),
    transform: `rotate(-90 ${kx} ${ky})`,
  });
  svg.append(el('circle', { cx: kx, cy: ky, r: radius, class: 'bh-clock' }), ring);
  play(
    ring,
    [
      { strokeDashoffset: circumference, offset: 0 },
      { strokeDashoffset: circumference, offset: start },
      { strokeDashoffset: 0, offset: end },
      { strokeDashoffset: 0, offset: 1 },
    ],
    total,
  );
  svg.append(el('circle', { cx: kx, cy: ky, r: 2.5, class: 'bh-mark' }));
  if (hold) {
    const lock = padlock(cx + 42, 16);
    svg.append(lock);
    appear(lock, end, total);
  }
  svg.append(label(turning(turned, `${round(ms)} ms`)));
}

function run(svg: SVGSVGElement, speed: number): void {
  const axle = motor(svg);
  const clockwise = speed >= 0;
  if (speed !== 0) svg.append(spinArrow(CX, CY, clockwise));
  spin(axle, speed === 0 ? 0 : clamp((360 / Math.abs(speed)) * 1000, 300, 8000), clockwise);
  svg.append(label(turning(speed, `${round(Math.abs(speed))} °/s`)));
}

function power(svg: SVGSVGElement, percent: number): void {
  const cx = 58;
  const axle = motor(svg, cx);
  const clockwise = percent >= 0;
  const share = Math.abs(percent) / 100;
  if (share > 0) svg.append(spinArrow(cx, CY, clockwise));
  spin(axle, share > 0 ? clamp(FULL_TURN_MS / share, 300, 12000) : 0, clockwise);
  // A battery, filled as far as the block's power.
  const bx = 118;
  const top = 18;
  const height = 56;
  const inside = height - 6;
  svg.append(
    el('rect', { x: bx + 6, y: top - 5, width: 10, height: 6, rx: 1.5, class: 'bh-axle' }),
    el('rect', { x: bx, y: top, width: 22, height, rx: 4, class: 'bh-motor' }),
  );
  if (share > 0) {
    svg.append(
      el('rect', {
        x: bx + 3,
        y: (top + 3 + inside * (1 - share)).toFixed(1),
        width: 16,
        height: (inside * share).toFixed(1),
        rx: 2,
        class: 'bh-block',
      }),
    );
  }
  svg.append(label(turning(percent, `${round(Math.abs(percent))} %`)));
}

export const MOTORS: SceneGroup<MotorsScene> = {
  name: 'motors',
  types: [
    'mp_motor_stop_simple',
    'mp_motor_set_speed',
    'mp_motor_position',
    'mp_motor_reset_position',
    'mp_motor_run_to',
    'mp_motor_run_until_stalled',
    'mp_motor_stalled',
    'mp_motor_run_angle',
    'mp_motor_run_target',
    'mp_motor_run_time',
    'mp_motor_run',
    'mp_motor_dc',
    'mp_motor_stop',
    'mp_motor_reset_angle',
    'mp_motor_angle',
    'mp_motor_speed',
  ],
  pick,
  draw(svg, scene) {
    switch (scene.kind) {
      case 'stop':
        stop(svg, scene.ports, scene.ending);
        break;
      case 'setSpeed':
        setSpeed(svg, scene.port, scene.percent);
        break;
      case 'position':
        position(svg, scene.port);
        break;
      case 'speed':
        speed(svg);
        break;
      case 'reset':
        reset(svg, scene.port, scene.angle);
        break;
      case 'goTo':
        goTo(svg, scene.port, scene.target, scene.speed, scene.hold);
        break;
      case 'untilStalled':
        untilStalled(svg, scene.port, scene.clockwise, scene.strength);
        break;
      case 'stalled':
        stalled(svg, scene.port);
        break;
      case 'turnBy':
        turnBy(svg, scene.degrees, scene.speed, scene.hold);
        break;
      case 'turnFor':
        turnFor(svg, scene.ms, scene.speed, scene.hold);
        break;
      case 'run':
        run(svg, scene.speed);
        break;
      case 'power':
        power(svg, scene.percent);
        break;
    }
  },
};
