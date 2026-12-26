/**
 * The help pictures of the controller, messages between robots, numbers and words, variables and
 * blocks of your own (../draw.ts; the maintainer's ask of 2026-12-14: moving pictures explain
 * better than words). Each block is read into a scene with its own values (the button, the stick,
 * the message, the numbers, the operator, the variable's and the function's names), and drawn in
 * the theme's colours with ../kit.ts.
 *
 * Words are never drawn: only numbers, arrows, the controller's own button letters, and what the
 * child typed (a message, a text, a name). A variable's field gives its name (../card.ts). A
 * function call's field holds the define block's id, not its name: its name comes through
 * `shown` when the card gives one, and the picture leaves it out until then.
 *
 * Blocks this group pictures: mp_ctrl_use, mp_ctrl_drive, mp_ctrl_motor, mp_ctrl_rumble,
 * mp_ctrl_pressed, mp_ctrl_clicked, mp_ctrl_value, mp_message_send, mp_message_wait,
 * mp_message_last, math_number, math_arithmetic, math_random_int, math_round, math_modulo, text,
 * text_join, variables_set, math_change, variables_get, mp_shared_set, mp_shared_change,
 * mp_shared_get, mp_func_define, mp_func_call, mp_func_input.
 */
import { XBOX_PROFILE, inputOption, type InputOption } from '../../../controller/layout';
import { COLOURS, colourOf, cross, el, ghost, label, play, pose, robot, tick } from '../kit';
import { numberOr, type SceneGroup, type SceneSource } from '../types';

// ---------------------------------------------------------------------------------------------
// The scenes
// ---------------------------------------------------------------------------------------------

/** A motor a controller block runs: its port, and whether it turns the other way (↺). */
export interface MotorChoice {
  readonly port: string;
  readonly reverse: boolean;
}

export type DataScene = { readonly group: 'data' } & (
  | { readonly kind: 'ctrlUse' }
  /** Drives the robot from the sticks: one stick, two sticks (tank) or racing. */
  | { readonly kind: 'ctrlDrive'; readonly style: 'ONE_STICK' | 'TANK' | 'RACING' }
  /** A control (an INPUT_OPTIONS value) runs motors. */
  | {
      readonly kind: 'ctrlMotor';
      readonly input: string;
      readonly motors: readonly MotorChoice[];
    }
  | { readonly kind: 'ctrlRumble'; readonly rumble: 'SHORT' | 'LONG' | 'TWICE' }
  /** A button's question: while it is held, or once as it goes down (`once`). */
  | { readonly kind: 'ctrlButton'; readonly button: string; readonly once: boolean }
  /** A stick or a trigger as a number (an INPUT_OPTIONS value). */
  | { readonly kind: 'ctrlValue'; readonly input: string }
  /**
   * The message as the block has it ('' when it is not a word or a number typed in), `quoted`
   * when it is a word.
   */
  | {
      readonly kind: 'messageSend' | 'messageWait';
      readonly message: string;
      readonly quoted: boolean;
    }
  | { readonly kind: 'messageLast' }
  | { readonly kind: 'number'; readonly value: string }
  | {
      readonly kind: 'arithmetic';
      readonly op: string;
      readonly a: number;
      readonly b: number;
    }
  | { readonly kind: 'random'; readonly from: number; readonly to: number }
  | {
      readonly kind: 'round';
      readonly value: number;
      readonly op: 'ROUND' | 'ROUNDUP' | 'ROUNDDOWN';
    }
  | { readonly kind: 'modulo'; readonly dividend: number; readonly divisor: number }
  | { readonly kind: 'text'; readonly text: string }
  /** The pieces typed into "create text with"; none typed shows pieces without words. */
  | { readonly kind: 'join'; readonly parts: readonly string[] }
  /**
   * A variable (`shared`: a 🌐 one every tab sees), by its name: set to `value` (null: a value
   * not typed in), changed by `step`, or read.
   */
  | {
      readonly kind: 'variable';
      readonly action: 'set' | 'change' | 'get';
      readonly name: string | null;
      readonly shared: boolean;
      readonly value?: string | null;
      readonly step?: number;
    }
  | { readonly kind: 'define'; readonly name: string }
  | { readonly kind: 'call'; readonly name: string | null }
  | { readonly kind: 'input'; readonly name: string }
);

const TYPES = [
  'mp_ctrl_use',
  'mp_ctrl_drive',
  'mp_ctrl_motor',
  'mp_ctrl_rumble',
  'mp_ctrl_pressed',
  'mp_ctrl_clicked',
  'mp_ctrl_value',
  'mp_message_send',
  'mp_message_wait',
  'mp_message_last',
  'math_number',
  'math_arithmetic',
  'math_random_int',
  'math_round',
  'math_modulo',
  'text',
  'text_join',
  'variables_set',
  'math_change',
  'variables_get',
  'mp_shared_set',
  'mp_shared_change',
  'mp_shared_get',
  'mp_func_define',
  'mp_func_call',
  'mp_func_input',
] as const;

/** A number as a picture shows it: whole, or with at most two decimals. */
export function shownNumber(value: number): string {
  if (!Number.isFinite(value)) return '?';
  if (Number.isInteger(value)) return String(value);
  return String(Number(value.toFixed(2)));
}

/** `"C+D-"`: motor C ↻ and motor D ↺ (../../fields/port.ts writes them so). */
export function motorsOf(value: string | null): MotorChoice[] {
  const motors: MotorChoice[] = [];
  for (const match of (value ?? '').matchAll(/([A-F])([+-])/g)) {
    motors.push({ port: match[1]!, reverse: match[2] === '-' });
  }
  return motors.length > 0 ? motors : [{ port: 'C', reverse: false }];
}

/**
 * A function call's name: its field's value is the define block's id, so the name is the
 * field's shown words, which the card gives through `shown` when it has it. Null otherwise: the
 * picture leaves the name out rather than show an id.
 */
function shownName(source: SceneSource, field: string): string | null {
  const named = source as SceneSource & { readonly shown?: (name: string) => string | null };
  // A call to a function in another tab says so after its name: "square (tab moves)".
  const words = named
    .shown?.(field)
    ?.replace(/\s*\(.*\)\s*$/, '')
    .trim();
  return words ? words : null;
}

/** A variable's name (its field gives the name, ../card.ts), or null when there is none. */
export const nameOf = (name: string | null) => (name && name.trim() !== '' ? name : null);

/** An input's word or number, as typed into it; null when it holds something else. */
export function typed(source: SceneSource, input: string): string | null {
  const text = source.text?.(input) ?? null;
  if (text !== null) return text;
  const number = source.number(input);
  return number === null ? null : shownNumber(number);
}

const oneOf = <T extends string>(value: string | null, options: readonly T[], fallback: T): T =>
  options.find((option) => option === value) ?? fallback;

function pick(source: SceneSource): DataScene | null {
  const group = 'data' as const;
  switch (source.type) {
    case 'mp_ctrl_use':
      return { group, kind: 'ctrlUse' };
    case 'mp_ctrl_drive':
      return {
        group,
        kind: 'ctrlDrive',
        style: oneOf(source.field('STYLE'), ['ONE_STICK', 'TANK', 'RACING'], 'ONE_STICK'),
      };
    case 'mp_ctrl_motor':
      return {
        group,
        kind: 'ctrlMotor',
        input: source.field('SOURCE') ?? 'A_B',
        motors: motorsOf(source.field('MOTORS')),
      };
    case 'mp_ctrl_rumble':
      return {
        group,
        kind: 'ctrlRumble',
        rumble: oneOf(source.field('KIND'), ['SHORT', 'LONG', 'TWICE'], 'SHORT'),
      };
    case 'mp_ctrl_pressed':
    case 'mp_ctrl_clicked':
      return {
        group,
        kind: 'ctrlButton',
        button: source.field('BUTTON') ?? 'A',
        once: source.type === 'mp_ctrl_clicked',
      };
    case 'mp_ctrl_value':
      return { group, kind: 'ctrlValue', input: source.field('VALUE') ?? 'LEFT_Y' };
    case 'mp_message_send':
    case 'mp_message_wait': {
      const word = source.text?.('MESSAGE') ?? null;
      return {
        group,
        kind: source.type === 'mp_message_send' ? 'messageSend' : 'messageWait',
        message: word ?? typed(source, 'MESSAGE') ?? '',
        quoted: word !== null,
      };
    }
    case 'mp_message_last':
      return { group, kind: 'messageLast' };
    case 'math_number': {
      // A number block always has its number: without one, this is not a number block.
      const value = source.field('NUM');
      return value === null ? null : { group, kind: 'number', value };
    }
    case 'math_arithmetic':
      return {
        group,
        kind: 'arithmetic',
        op: source.field('OP') ?? 'ADD',
        a: numberOr(source.number('A'), 1),
        b: numberOr(source.number('B'), 1),
      };
    case 'math_random_int':
      return {
        group,
        kind: 'random',
        from: numberOr(source.number('FROM'), 1),
        to: numberOr(source.number('TO'), 10),
      };
    case 'math_round':
      return {
        group,
        kind: 'round',
        value: numberOr(source.number('NUM'), 3.6),
        op: oneOf(source.field('OP'), ['ROUND', 'ROUNDUP', 'ROUNDDOWN'], 'ROUND'),
      };
    case 'math_modulo':
      return {
        group,
        kind: 'modulo',
        dividend: numberOr(source.number('DIVIDEND'), 7),
        divisor: numberOr(source.number('DIVISOR'), 3),
      };
    case 'text':
      return { group, kind: 'text', text: source.field('TEXT') ?? '' };
    case 'text_join': {
      const parts: string[] = [];
      for (let index = 0; index < 8; index += 1) {
        const part = typed(source, `ADD${index}`);
        if (part !== null && part !== '') parts.push(part);
      }
      return { group, kind: 'join', parts };
    }
    case 'variables_set':
    case 'mp_shared_set':
      return {
        group,
        kind: 'variable',
        action: 'set',
        name: nameOf(source.field('VAR')),
        shared: source.type === 'mp_shared_set',
        value: typed(source, 'VALUE'),
      };
    case 'math_change':
    case 'mp_shared_change':
      return {
        group,
        kind: 'variable',
        action: 'change',
        name: nameOf(source.field('VAR')),
        shared: source.type === 'mp_shared_change',
        step: numberOr(source.number('DELTA'), 1),
      };
    case 'variables_get':
    case 'mp_shared_get':
      return {
        group,
        kind: 'variable',
        action: 'get',
        name: nameOf(source.field('VAR')),
        shared: source.type === 'mp_shared_get',
      };
    case 'mp_func_define':
      return { group, kind: 'define', name: source.field('NAME') ?? 'my_function' };
    case 'mp_func_call':
      return { group, kind: 'call', name: shownName(source, 'FUNC') };
    case 'mp_func_input':
      return { group, kind: 'input', name: source.field('NAME') ?? 'x' };
    default:
      return null;
  }
}

// ---------------------------------------------------------------------------------------------
// What the pictures are drawn with
// ---------------------------------------------------------------------------------------------

/** Parts of the loop, as [from, to] fractions of it. */
export type Span = readonly [number, number];

const EDGE = 0.006;

/**
 * A property that is `on` during the spans and `off` otherwise, switching quickly. A span that
 * reaches 1 leaves it `on` in the last frame, which is what a device that asks for less motion
 * shows.
 */
export function toggle(
  spans: readonly Span[],
  property: string,
  on: string | number,
  off: string | number,
): Keyframe[] {
  const frames: Keyframe[] = [{ offset: 0, [property]: spans.some(([a]) => a <= 0) ? on : off }];
  for (const [a, b] of spans) {
    if (a > 0) {
      frames.push(
        { offset: a, [property]: off },
        { offset: Math.min(1, a + EDGE), [property]: on },
      );
    }
    if (b < 1) {
      frames.push(
        { offset: b, [property]: on },
        { offset: Math.min(1, b + EDGE), [property]: off },
      );
    }
  }
  frames.push({ offset: 1, [property]: spans.some(([, b]) => b >= 1) ? on : off });
  return frames;
}

/** Shown during the spans only. */
export const onOff = (spans: readonly Span[]) => toggle(spans, 'opacity', 1, 0);

/** A CSS position in the picture's units. */
export const at = (x: number, y: number, scale = 1) =>
  `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)` + (scale === 1 ? '' : ` scale(${scale})`);

/** Sets CSS properties through the CSSOM (the page's CSP allows no style attributes). */
export function paint<T extends SVGElement>(node: T, style: Readonly<Record<string, string>>): T {
  for (const [name, value] of Object.entries(style)) node.style.setProperty(name, value);
  return node;
}

export const outline = (colour = 'var(--text)', width = 1.4) => ({
  stroke: colour,
  'stroke-width': String(width),
  'stroke-linejoin': 'round',
  'stroke-linecap': 'round',
});

/** A bold character's width, in font sizes, roughly: enough to keep words inside their shapes. */
const CHAR = 0.6;
const widthOf = (text: string, size: number) => [...text].length * size * CHAR;

/** Words fitted into `width`: smaller, then cut short with "…", never below `smallest`. */
export function fitted(text: string, width: number, size: number, smallest = 8) {
  let fit = size;
  while (fit > smallest && widthOf(text, fit) > width) fit -= 1;
  if (widthOf(text, fit) <= width) return { text, size: fit };
  const keep = Math.max(1, Math.floor(width / (fit * CHAR)) - 1);
  return { text: `${[...text].slice(0, keep).join('')}…`, size: fit };
}

/** Words or a number, their middle at (x, y). */
export function write(
  text: string,
  x: number,
  y: number,
  size: number,
  colour = 'var(--text)',
  anchor: 'start' | 'middle' | 'end' = 'middle',
): SVGTextElement {
  const node = el('text', { x, y: (y + size * 0.36).toFixed(1), 'text-anchor': anchor }, text);
  return paint(node, { fill: colour, 'font-size': `${size}px`, 'font-weight': '700' });
}

type TileLook = 'value' | 'accent' | 'word';

/**
 * A value, as a block's round value shape with it inside, its middle at (0, 0): `value` a plain
 * number, `accent` a result, `word` a text (square-ish, in “ ”). Null: a value with no words.
 */
function tile(
  text: string | null,
  look: TileLook,
  size = 13,
  room = 120,
): { node: SVGGElement; width: number; height: number } {
  const said = text === null ? null : look === 'word' ? `“${text}”` : text;
  const fit = said === null ? null : fitted(said, room - 10, size);
  const textSize = fit?.size ?? size;
  const height = textSize + 10;
  const width = Math.max(height * 1.25, fit ? widthOf(fit.text, fit.size) + 12 : height * 1.6);
  const shape = el('rect', {
    x: (-width / 2).toFixed(1),
    y: (-height / 2).toFixed(1),
    width: width.toFixed(1),
    height,
    rx: look === 'word' ? 5 : height / 2,
  });
  paint(
    shape,
    look === 'accent'
      ? { fill: 'var(--accent)', stroke: 'none' }
      : { fill: 'var(--surface)', ...outline('var(--text)', 1.4) },
  );
  const node = el('g', {}, shape);
  if (fit) {
    node.append(
      write(fit.text, 0, 0, fit.size, look === 'accent' ? 'var(--accent-text)' : 'var(--text)'),
    );
  }
  return { node, width, height };
}

/** A node placed with its middle at (x, y), to stay still. */
const placed = (node: SVGElement, x: number, y: number, scale = 1) =>
  el('g', { transform: `translate(${x} ${y})${scale === 1 ? '' : ` scale(${scale})`}` }, node);

/** A node that moves: put at its first place now, moved by `play`. */
export function mover(node: SVGElement, x: number, y: number): SVGGElement {
  const holder = el('g', {}, node);
  holder.style.transform = at(x, y);
  return holder;
}

/** A tick or a cross, bigger than kit's, its middle at (x, y). */
const bigTick = (x: number, y: number, scale = 1.6) => placed(tick(0, 0), x, y, scale);
const bigCross = (x: number, y: number, scale = 1.4) => placed(cross(0, 0), x, y, scale);

/** An envelope, its middle at (0, 0). */
function envelope(width = 22, height = 15): SVGGElement {
  const back = el('rect', {
    x: -width / 2,
    y: -height / 2,
    width,
    height,
    rx: 2,
  });
  paint(back, { fill: 'var(--surface)', ...outline('var(--text)', 1.3) });
  const flap = el('path', {
    d: `M${-width / 2} ${-height / 2} L0 ${(height * 0.12).toFixed(1)} L${width / 2} ${-height / 2}`,
  });
  paint(flap, { fill: 'none', ...outline('var(--text)', 1.3) });
  return el('g', {}, back, flap);
}

/** An envelope with the message on a tag above it, at most `room` wide. */
function letter(message: string, quoted: boolean, room = 52): SVGGElement {
  const parts = el('g', {}, envelope());
  if (message !== '') {
    const tag = tile(message, quoted ? 'word' : 'value', 10, room);
    parts.append(placed(tag.node, 0, -16));
  }
  return parts;
}

/** A robot, still, its middle at (x, y), turned `degrees` clockwise. */
function robotAt(x: number, y: number, degrees: number): SVGGElement {
  const shape = robot();
  shape.style.transform = pose(x, y, degrees);
  return shape;
}

/** Three dots that light in turn: waiting. */
function waitingDots(
  svg: SVGSVGElement,
  x: number,
  y: number,
  spans: readonly Span[],
  total: number,
) {
  const dots = el('g', {});
  [0, 1, 2].forEach((index) => {
    const dot = el('circle', { cx: x + index * 6, cy: y, r: 2, class: 'bh-mark' });
    dots.append(dot);
    const at = index * 0.08;
    play(
      dot,
      [
        { opacity: 0.25, offset: 0 },
        { opacity: 0.25, offset: at },
        { opacity: 1, offset: at + 0.04 },
        { opacity: 0.25, offset: at + 0.12 },
        { opacity: 0.25, offset: 1 },
      ],
      900,
    );
  });
  svg.append(dots);
  play(dots, onOff(spans), total);
}

// --- The controller ---------------------------------------------------------------------------

const FACE_COLOURS: Readonly<Record<string, string>> = {
  A: 'GREEN',
  B: 'RED',
  X: 'BLUE',
  Y: 'YELLOW',
};

/** Its strokes keep their width however small the controller is drawn. */
const THIN = { 'vector-effect': 'non-scaling-stroke' } as const;

interface Pad {
  readonly node: SVGGElement;
  /** A stick's knob, moved in the layout's units (320 × 186). */
  readonly knob: Readonly<Record<'left' | 'right', SVGGElement>>;
  readonly trigger: Readonly<Record<'left' | 'right', SVGRectElement>>;
  /** Where a button (or a stick's press, LJ or RJ) is, in the picture's units. */
  where(button: string): { readonly x: number; readonly y: number };
}

/**
 * The controller, drawn plainly from its layout (src/lib/controller/layout.ts, as the blocks'
 * pickers draw it), its top left at (x, y), `scale` times the layout's size.
 */
function pad(x: number, y: number, scale: number): Pad {
  const root = el('g', { transform: `translate(${x} ${y}) scale(${scale})` });
  const trigger = {} as Record<'left' | 'right', SVGRectElement>;
  for (const one of XBOX_PROFILE.triggers) {
    const shape = el('rect', { x: one.x, y: one.y + 2, width: 48, height: 16, rx: 6, ...THIN });
    trigger[one.side] = paint(shape, { fill: 'var(--border)', ...outline('var(--muted)', 1) });
    root.append(shape);
  }
  for (const key of XBOX_PROFILE.keys.filter((one) => one.shape === 'bumper')) {
    const shape = el('rect', {
      x: key.x - 26,
      y: key.y - 7,
      width: 52,
      height: 14,
      rx: 7,
      ...THIN,
    });
    root.append(paint(shape, { fill: 'var(--border)', ...outline('var(--muted)', 1) }));
  }
  const body = el('path', { d: XBOX_PROFILE.body, ...THIN });
  root.append(paint(body, { fill: 'var(--surface)', ...outline('var(--text)', 1.4) }));
  const knob = {} as Record<'left' | 'right', SVGGElement>;
  for (const stick of XBOX_PROFILE.sticks) {
    const well = el('circle', { cx: stick.cx, cy: stick.cy, r: 25, ...THIN });
    root.append(paint(well, { fill: 'var(--bg)', ...outline('var(--muted)', 1) }));
    const top = el('circle', { cx: 0, cy: 0, r: 13 });
    paint(top, { fill: 'var(--text)' });
    const moving = el('g', {}, top);
    knob[stick.side] = moving;
    root.append(el('g', { transform: `translate(${stick.cx} ${stick.cy})` }, moving));
  }
  for (const key of XBOX_PROFILE.keys) {
    if (key.shape === 'bumper') continue;
    const colour = FACE_COLOURS[key.button];
    if (key.shape === 'dpad') {
      const shape = el('rect', { x: key.x - 8, y: key.y - 8, width: 16, height: 16, rx: 3 });
      root.append(paint(shape, { fill: 'var(--muted)' }));
    } else {
      const r = colour ? 10.5 : key.button === 'GUIDE' ? 9 : 6.5;
      const shape = el('circle', { cx: key.x, cy: key.y, r });
      root.append(colour ? shape : paint(shape, { fill: 'var(--muted)' }));
      if (colour) shape.setAttribute('fill', colourOf(colour));
    }
  }
  const middle = el('rect', { x: 120, y: 104, width: 16, height: 16, rx: 2 });
  root.append(paint(middle, { fill: 'var(--muted)' }));
  return {
    node: root,
    knob,
    trigger,
    where(button) {
      const key = XBOX_PROFILE.keys.find((one) => one.button === button);
      const stick = XBOX_PROFILE.sticks.find((one) => one.click === button);
      const lx = key?.x ?? stick?.cx ?? 160;
      const ly = key?.y ?? stick?.cy ?? 100;
      return { x: x + lx * scale, y: y + ly * scale };
    },
  };
}

const DPAD_TURNS: Readonly<Record<string, number>> = { UP: 0, RIGHT: 90, DOWN: 180, LEFT: 270 };

/** One button of the controller, big, its middle at (0, 0): its letter, or its own mark. */
function bigButton(button: string): SVGGElement {
  const parts = el('g', {});
  const face = FACE_COLOURS[button];
  const filled = (shape: SVGElement) =>
    paint(shape, { fill: 'var(--muted)', ...outline('var(--text)', 1.2) });
  const ink = (shape: SVGElement) =>
    paint(shape, { fill: 'none', ...outline('var(--surface)', 1.8) });
  if (face) {
    const disc = el('circle', { cx: 0, cy: 0, r: 14, fill: colourOf(face) });
    paint(disc, outline('var(--text)', 1.2));
    // The controller's own colours: a dark letter on yellow, a light one on the others.
    parts.append(
      disc,
      write(button, 0, 0, 15, face === 'YELLOW' ? COLOURS.BLACK! : COLOURS.WHITE!),
    );
  } else if (button === 'LB' || button === 'RB') {
    parts.append(
      filled(el('rect', { x: -19, y: -10, width: 38, height: 20, rx: 10 })),
      write(button, 0, 0, 12, 'var(--surface)'),
    );
  } else if (button in DPAD_TURNS) {
    parts.append(
      filled(el('rect', { x: -13, y: -13, width: 26, height: 26, rx: 4 })),
      paint(
        el('path', {
          d: 'M0 -7 L6.5 4 L-6.5 4 Z',
          transform: `rotate(${DPAD_TURNS[button] ?? 0})`,
        }),
        { fill: 'var(--surface)' },
      ),
    );
  } else if (button === 'LJ' || button === 'RJ') {
    const top = el('circle', { cx: 0, cy: 0, r: 14 });
    paint(top, { fill: 'var(--text)' });
    parts.append(
      top,
      paint(el('circle', { cx: 0, cy: 0, r: 9.5 }), { fill: 'none', ...outline('var(--bg)', 1.2) }),
      write(button === 'LJ' ? 'L' : 'R', 0, 0, 10, 'var(--bg)'),
    );
  } else if (button === 'MENU') {
    parts.append(
      filled(el('circle', { cx: 0, cy: 0, r: 13 })),
      ink(el('path', { d: 'M-6 -4.5 H6 M-6 0 H6 M-6 4.5 H6' })),
    );
  } else if (button === 'VIEW') {
    parts.append(
      filled(el('circle', { cx: 0, cy: 0, r: 13 })),
      ink(el('rect', { x: -6, y: -5, width: 8, height: 7, rx: 1 })),
      ink(el('path', { d: 'M-2 5 H6 V-1' })),
    );
  } else {
    // The Xbox button, drawn plain.
    parts.append(
      filled(el('circle', { cx: 0, cy: 0, r: 14 })),
      ink(el('circle', { cx: 0, cy: 0, r: 7.5 })),
    );
  }
  return parts;
}

/** A trigger, big: LT or RT, its middle at (0, 0). */
function bigTrigger(side: 'left' | 'right'): SVGGElement {
  const shape = el('rect', { x: -16, y: -10, width: 32, height: 20, rx: 7 });
  paint(shape, { fill: 'var(--muted)', ...outline('var(--text)', 1.2) });
  return el('g', {}, shape, write(side === 'left' ? 'LT' : 'RT', 0, 0, 11, 'var(--surface)'));
}

/** A stick, big: its well and its knob (to move), its middle at (x, y). */
function bigStick(svg: SVGSVGElement, x: number, y: number, radius = 22): SVGGElement {
  const well = el('circle', { cx: x, cy: y, r: radius });
  svg.append(paint(well, { fill: 'var(--surface)', ...outline('var(--muted)', 1.5) }));
  const top = el('circle', { cx: 0, cy: 0, r: radius * 0.52 });
  paint(top, { fill: 'var(--text)' });
  const ring = el('circle', { cx: 0, cy: 0, r: radius * 0.33 });
  paint(ring, { fill: 'none', ...outline('var(--bg)', 1.2) });
  const knob = el('g', {}, top, ring);
  knob.style.transform = at(x, y);
  svg.append(knob);
  return knob;
}

/** The hub, small: its 5 × 5 lights and its button (which lights), top left at (x, y). */
function smallHub(svg: SVGSVGElement, x: number, y: number): SVGCircleElement {
  svg.append(el('rect', { x, y, width: 34, height: 46, rx: 6, class: 'bh-hub' }));
  for (let row = 0; row < 5; row += 1) {
    for (let column = 0; column < 5; column += 1) {
      svg.append(
        el('rect', {
          x: x + 6.1 + column * 4.6,
          y: y + 6 + row * 4.6,
          width: 3.4,
          height: 3.4,
          rx: 0.8,
          class: 'bh-pixel',
        }),
      );
    }
  }
  const light = el('circle', { cx: x + 17, cy: y + 37, r: 4.5, class: 'bh-button' });
  svg.append(light);
  return light;
}

/** A motor seen from its face, as ../draw.ts draws one, whose axle turns. */
function motorFace(svg: SVGSVGElement, cx: number, cy: number, radius: number): SVGGElement {
  svg.append(
    el('circle', { cx, cy, r: radius, class: 'bh-motor' }),
    el('circle', { cx, cy, r: radius * 0.73, class: 'bh-motor-face' }),
  );
  const size = radius / 30;
  const axle = el(
    'g',
    {},
    el('path', {
      d: 'M-3 -11 H3 V-3 H11 V3 H3 V11 H-3 V3 H-11 V-3 H-3 Z',
      class: 'bh-axle',
      transform: `scale(${size.toFixed(2)})`,
    }),
    el('circle', { cx: 0, cy: -17 * size, r: 3 * size, class: 'bh-mark' }),
  );
  svg.append(el('g', { transform: `translate(${cx} ${cy})` }, axle));
  return axle;
}

// --- Variables and blocks ------------------------------------------------------------------------

/** A variable's box: open at the top, its name under it, a globe on it when it is shared. */
function variableBox(svg: SVGSVGElement, cx: number, name: string | null, shared: boolean): void {
  const box = el('path', {
    d: `M${cx - 24} 40 V72 Q${cx - 24} 77 ${cx - 19} 77 H${cx + 19} Q${cx + 24} 77 ${cx + 24} 72 V40`,
  });
  svg.append(paint(box, { fill: 'var(--surface)', ...outline('var(--text)', 2) }));
  if (shared) {
    const globe = el(
      'g',
      { transform: `translate(${cx + 16} 70)` },
      el('circle', { cx: 0, cy: 0, r: 4.5 }),
      el('ellipse', { cx: 0, cy: 0, rx: 2, ry: 4.5 }),
      el('path', { d: 'M-4.5 0 H4.5' }),
    );
    svg.append(paint(globe, { fill: 'none', ...outline('var(--muted)', 1) }));
  }
  if (name) {
    const fit = fitted(name, 64, 11);
    svg.append(write(fit.text, cx, 88, fit.size));
  }
}

/** A tab of the program: a sheet with blocks on it and an empty place for a value. */
function programSheet(svg: SVGSVGElement, x: number): { readonly x: number; readonly y: number } {
  const y = 22;
  svg.append(
    paint(el('rect', { x: x + 2, y, width: 15, height: 8, rx: 2 }), { fill: 'var(--muted)' }),
    paint(el('rect', { x, y: y + 5, width: 36, height: 44, rx: 4 }), {
      fill: 'var(--surface)',
      ...outline('var(--muted)', 1.2),
    }),
  );
  ['BLUE', 'GREEN'].forEach((colour, index) => {
    svg.append(
      el('rect', {
        x: x + 5,
        y: y + 11 + index * 8,
        width: 22 - index * 6,
        height: 5,
        rx: 1.5,
        fill: colourOf(colour),
      }),
    );
  });
  const slot = el('rect', { x: x + 4, y: y + 29, width: 28, height: 15, rx: 7.5 });
  svg.append(
    paint(slot, { fill: 'none', ...outline('var(--muted)', 1), 'stroke-dasharray': '2 2' }),
  );
  return { x: x + 18, y: y + 36.5 };
}

/** A block of the program, its colour one of the mat's, its middle at (0, 0). */
function blockBar(colour: string, width = 48, height = 11): SVGRectElement {
  return el('rect', {
    x: -width / 2,
    y: -height / 2,
    width,
    height,
    rx: 2.5,
    fill: colourOf(colour),
  });
}

const BAR_COLOURS = ['BLUE', 'GREEN', 'ORANGE'] as const;

/** A block of your own, with its name, its middle at (0, 0). */
function ownBlock(name: string | null, width: number, height = 20): SVGGElement {
  const shape = el('rect', { x: -width / 2, y: -height / 2, width, height, rx: 5 });
  const parts = el('g', {}, paint(shape, { fill: 'var(--accent)' }));
  if (name) {
    const fit = fitted(name, width - 10, 11);
    parts.append(write(fit.text, 0, 0, fit.size, 'var(--accent-text)'));
  }
  return parts;
}

// ---------------------------------------------------------------------------------------------
// The controller's pictures
// ---------------------------------------------------------------------------------------------

function controllerUse(svg: SVGSVGElement): void {
  const total = 3600;
  svg.append(pad(4, 20, 0.26).node);
  const light = smallHub(svg, 118, 24);
  const y = 47;
  svg.append(el('line', { x1: 88, y1: y, x2: 113, y2: y, class: 'bh-track' }));
  const link = el('line', { x1: 88, y1: y, x2: 113, y2: y });
  svg.append(paint(link, outline('var(--accent)', 3)));
  play(link, onOff([[0.55, 1]]), total);
  // The hub looks for the controller, its light blinking blue, then it is found: green.
  const blue = colourOf('BLUE');
  const off = 'var(--muted)';
  play(
    light,
    [
      { fill: off, offset: 0 },
      ...[0.06, 0.21, 0.36].flatMap((start) => [
        { fill: off, offset: start },
        { fill: blue, offset: start + EDGE },
        { fill: blue, offset: start + 0.08 },
        { fill: off, offset: start + 0.08 + EDGE },
      ]),
      { fill: off, offset: 0.55 },
      { fill: colourOf('GREEN'), offset: 0.55 + EDGE },
      { fill: colourOf('GREEN'), offset: 1 },
    ],
    total,
  );
  const looking = el('g', {});
  for (const radius of [5, 9]) {
    looking.append(
      el('path', {
        d: `M${113 - radius * 0.4} ${y - radius} A${radius} ${radius} 0 0 0 ${113 - radius * 0.4} ${y + radius}`,
        class: 'bh-wave',
      }),
    );
  }
  svg.append(looking);
  play(
    looking,
    onOff([
      [0.06, 0.14],
      [0.21, 0.29],
      [0.36, 0.44],
    ]),
    total,
  );
  const found = bigTick(100, 32, 1.4);
  svg.append(found);
  play(found, onOff([[0.6, 1]]), total);
}

function controllerDrive(svg: SVGSVGElement, style: 'ONE_STICK' | 'TANK' | 'RACING'): void {
  const total = 4200;
  const controls = pad(1, 24, 0.3);
  svg.append(controls.node);
  const push = 14;
  const still = at(0, 0);
  // The left stick: forward, then to the side (one stick and racing steer with it).
  const knob = (spans: readonly (readonly [number, number, string])[]): Keyframe[] => {
    const frames: Keyframe[] = [{ transform: still, offset: 0 }];
    for (const [a, b, where] of spans) {
      frames.push(
        { transform: still, offset: a },
        { transform: where, offset: a + 0.04 },
        { transform: where, offset: b },
        { transform: still, offset: b + 0.04 },
      );
    }
    frames.push({ transform: still, offset: 1 });
    return frames;
  };
  const up = at(0, -push);
  const down = at(0, push);
  const right = at(push, 0);
  const sx = style === 'RACING' ? 116 : 124;
  const sy = style === 'RACING' ? 74 : 72;
  const ey = style === 'RACING' ? 54 : 34;
  let path = `M${sx} ${sy} V${ey}`;
  let frames: Keyframe[];
  if (style === 'RACING') {
    // RT goes; the left stick steers while it does, so the robot drives round a curve.
    play(controls.knob.left, knob([[0.47, 0.72, right]]), total);
    play(
      controls.trigger.right,
      toggle([[0.12, 0.76]], 'fill', 'var(--accent)', 'var(--border)'),
      total,
    );
    const radius = 20;
    const arc = (degrees: number) => {
      const turn = (degrees * Math.PI) / 180;
      return pose(sx + radius - radius * Math.cos(turn), ey - radius * Math.sin(turn), degrees);
    };
    path += ` A${radius} ${radius} 0 0 1 ${(sx + radius - radius * Math.cos(Math.PI / 3)).toFixed(1)} ${(ey - radius * Math.sin(Math.PI / 3)).toFixed(1)}`;
    frames = [
      { transform: pose(sx, sy, 0), offset: 0 },
      { transform: pose(sx, sy, 0), offset: 0.15 },
      { transform: arc(0), offset: 0.47 },
      { transform: arc(30), offset: 0.6 },
      { transform: arc(60), offset: 0.74 },
      { transform: arc(60), offset: 1 },
    ];
  } else {
    if (style === 'TANK') {
      // Both sticks forward, then one forward and one back: it spins.
      play(controls.knob.left, knob([[0.11, 0.72, up]]), total);
      play(
        controls.knob.right,
        knob([
          [0.11, 0.42, up],
          [0.47, 0.72, down],
        ]),
        total,
      );
    } else {
      play(
        controls.knob.left,
        knob([
          [0.11, 0.42, up],
          [0.47, 0.72, right],
        ]),
        total,
      );
    }
    frames = [
      { transform: pose(sx, sy, 0), offset: 0 },
      { transform: pose(sx, sy, 0), offset: 0.15 },
      { transform: pose(sx, ey, 0), offset: 0.45 },
      { transform: pose(sx, ey, 0), offset: 0.5 },
      { transform: pose(sx, ey, 90), offset: 0.74 },
      { transform: pose(sx, ey, 90), offset: 1 },
    ];
  }
  svg.append(el('path', { d: path, class: 'bh-track' }), ghost(sx, sy, 0));
  const body = robot();
  svg.append(body);
  play(body, frames, total);
}

/**
 * The forward and backward parts of a loop where a control runs motors one way, then back; the
 * forward control is pressed again as the loop ends, so a still picture shows it pressed.
 */
const FORWARD: Span = [0.1, 0.42];
const BACKWARD: Span = [0.55, 0.87];
const AGAIN: Span = [0.97, 1];

/** An arc with an arrowhead round (cx, cy): the way a motor turns, ↻ or (`back`) ↺. */
function turnArrow(cx: number, cy: number, radius: number, back: boolean): SVGPathElement {
  const spot = (angle: number, r = radius) =>
    `${(cx + r * Math.sin(angle)).toFixed(1)} ${(cy - r * Math.cos(angle)).toFixed(1)}`;
  const wide = (50 * Math.PI) / 180;
  const [start, end] = back ? [wide, -wide] : [-wide, wide];
  // The arrowhead: two short strokes back from the tip, one inside the arc and one outside.
  const behind = end + (back ? 0.32 : -0.32);
  const path = el('path', {
    d:
      `M${spot(start)} A${radius} ${radius} 0 0 ${back ? 0 : 1} ${spot(end)} ` +
      `M${spot(behind, radius - 5)} L${spot(end)} L${spot(behind, radius + 5)}`,
  });
  return paint(path, { fill: 'none', ...outline('var(--accent)', 2.2) });
}

function controllerMotor(svg: SVGSVGElement, input: string, motors: readonly MotorChoice[]): void {
  const total = 3800;
  const option: InputOption = inputOption(input) ?? inputOption('A_B')!;
  const control = option.input;
  const spansOf = (span: Span): Span[] => (span === FORWARD ? [FORWARD, AGAIN] : [span]);
  const pressed = (node: SVGElement, span: Span) =>
    play(node, toggle(spansOf(span), 'transform', 'scale(0.84)', 'scale(1)'), total);
  const lit = (x: number, y: number, r: number, span: Span) => {
    const ring = el('circle', { cx: x, cy: y, r });
    svg.append(paint(ring, { fill: 'none', ...outline('var(--accent)', 2.5) }));
    play(ring, onOff(spansOf(span)), total);
  };
  if (control.kind === 'axis') {
    const knob = bigStick(svg, 40, 46, 23);
    const push = 13;
    const [fx, fy] = control.axis === 'y' ? [0, -push] : [push, 0];
    play(
      knob,
      [
        { transform: at(40, 46), offset: 0 },
        { transform: at(40, 46), offset: FORWARD[0] },
        { transform: at(40 + fx, 46 + fy), offset: FORWARD[0] + 0.05 },
        { transform: at(40 + fx, 46 + fy), offset: FORWARD[1] },
        { transform: at(40, 46), offset: FORWARD[1] + 0.05 },
        { transform: at(40, 46), offset: BACKWARD[0] },
        { transform: at(40 - fx, 46 - fy), offset: BACKWARD[0] + 0.05 },
        { transform: at(40 - fx, 46 - fy), offset: BACKWARD[1] },
        { transform: at(40, 46), offset: BACKWARD[1] + 0.05 },
        { transform: at(40, 46), offset: AGAIN[0] - 0.02 },
        { transform: at(40 + fx, 46 + fy), offset: 1 },
      ],
      total,
    );
    if (control.axis === 'y') {
      svg.append(label('↻', 74, 24), label('↺', 74, 76));
    } else {
      svg.append(label('↻', 78, 50), label('↺', 12, 50));
    }
  } else {
    // A pair of buttons, or the triggers: the first runs the motors ↻, the second ↺.
    const [first, second] =
      control.kind === 'pair'
        ? [bigButton(control.forward), bigButton(control.backward)]
        : [bigTrigger('right'), bigTrigger('left')];
    // The triggers keep their places: LT on the left, RT on the right.
    const [firstX, secondX] = control.kind === 'pair' ? [24, 60] : [62, 20];
    const y = 40;
    svg.append(placed(first, firstX, y), placed(second, secondX, y));
    lit(firstX, y, control.kind === 'pair' ? 19 : 20, FORWARD);
    lit(secondX, y, control.kind === 'pair' ? 19 : 20, BACKWARD);
    pressed(first, FORWARD);
    pressed(second, BACKWARD);
    svg.append(label('↻', firstX + 4, 74), label('↺', secondX + 4, 74));
  }
  // The picture's motor turns as the first one does.
  const reverse = motors[0]?.reverse === true;
  const turn = reverse ? -360 : 360;
  const axle = motorFace(svg, 122, 42, 26);
  const forward = turnArrow(122, 42, 32, reverse);
  const backward = turnArrow(122, 42, 32, !reverse);
  svg.append(forward, backward);
  play(forward, onOff([FORWARD, AGAIN]), total);
  play(backward, onOff([BACKWARD]), total);
  play(
    axle,
    [
      { transform: 'rotate(0deg)', offset: 0 },
      { transform: 'rotate(0deg)', offset: FORWARD[0] + 0.04, easing: 'ease-in-out' },
      { transform: `rotate(${turn}deg)`, offset: FORWARD[1] },
      { transform: `rotate(${turn}deg)`, offset: BACKWARD[0] + 0.04, easing: 'ease-in-out' },
      { transform: 'rotate(0deg)', offset: BACKWARD[1] },
      { transform: 'rotate(0deg)', offset: 1 },
    ],
    total,
  );
  svg.append(label(motors.map((motor) => `${motor.port} ${motor.reverse ? '↺' : '↻'}`).join('  ')));
}

function controllerRumble(svg: SVGSVGElement, rumble: 'SHORT' | 'LONG' | 'TWICE'): void {
  const total = 2400;
  // Shaking at the loop's start, and again just before its end, so a still picture shakes too.
  const spans: Span[] =
    rumble === 'LONG'
      ? [
          [0, 0.36],
          [0.985, 1],
        ]
      : rumble === 'TWICE'
        ? [
            [0, 0.1],
            [0.2, 0.3],
            [0.985, 1],
          ]
        : [
            [0, 0.12],
            [0.985, 1],
          ];
  const shaking = el('g', {}, pad(16, 12, 0.4).node);
  svg.append(shaking);
  const frames: Keyframe[] = [];
  for (const [a, b] of spans) {
    frames.push({ transform: at(0, 0), offset: a });
    for (let time = a + 0.0125, side = 1; time < b; time += 0.025, side = -side) {
      frames.push({ transform: at(2.2 * side, 0), offset: time });
    }
    frames.push({ transform: at(0, 0), offset: b });
  }
  if (frames[frames.length - 1]?.offset !== 1) frames.push({ transform: at(0, 0), offset: 1 });
  play(shaking, frames, total);
  const lines = el('g', {});
  for (const [x, flip] of [
    [17, -1],
    [143, 1],
  ] as const) {
    lines.append(
      el('path', { d: `M${x} 34 Q${x + 6 * flip} 46 ${x} 58`, class: 'bh-wave' }),
      el('path', {
        d: `M${x + 6 * flip} 38 Q${x + 10 * flip} 46 ${x + 6 * flip} 54`,
        class: 'bh-wave',
      }),
    );
  }
  svg.append(lines);
  play(lines, onOff(spans), total);
  if (rumble === 'TWICE') svg.append(label('×2'));
}

function controllerButton(svg: SVGSVGElement, button: string, once: boolean): void {
  const total = 3000;
  // Held down at the loop's start (and pressed again at its end): "is pressed" is true all the
  // while; "was just pressed" only as it goes down.
  const held: Span[] = [
    [0, 0.5],
    [0.97, 1],
  ];
  const yes: Span[] = once
    ? [
        [0, 0.1],
        [0.97, 1],
      ]
    : held;
  const no: Span[] = [[once ? 0.11 : 0.51, 0.96]];
  const ring = el('circle', { cx: 34, cy: 46, r: 21 });
  svg.append(paint(ring, { fill: 'none', ...outline('var(--accent)', 3) }));
  play(ring, onOff(held), total);
  const face = bigButton(button);
  svg.append(placed(face, 34, 46));
  play(face, toggle(held, 'transform', 'scale(0.84)', 'scale(1)'), total);
  const right = bigTick(74, 47, 1.7);
  const wrong = bigCross(74, 46, 1.5);
  svg.append(right, wrong);
  play(right, onOff(yes), total);
  play(wrong, onOff(no), total);
  // Where the button is on the controller.
  const controls = pad(92, 28, 0.2);
  svg.append(controls.node);
  const where = controls.where(button);
  const spot = el('circle', { cx: where.x.toFixed(1), cy: where.y.toFixed(1), r: 5 });
  svg.append(paint(spot, { fill: 'none', ...outline('var(--accent)', 2) }));
}

function controllerValue(svg: SVGSVGElement, input: string): void {
  const total = 4200;
  const option = inputOption(input);
  const control = option?.input ?? ({ kind: 'axis', side: 'left', axis: 'y' } as const);
  const axis = control.kind === 'axis' ? control : null;
  const values = axis ? [100, 50, 0, -50, -100, -50, 0, 50, 100] : [100, 50, 0, 50, 100];
  const steps = values.length - 1;
  const move = 0.04;
  const x = 36;
  const y = 50;
  let mover: SVGElement;
  let where: (value: number) => string;
  if (axis) {
    const length = 18;
    svg.append(
      el(
        'line',
        axis.axis === 'y'
          ? { x1: x, y1: y - 30, x2: x, y2: y + 30, class: 'bh-track' }
          : { x1: x - 30, y1: y, x2: x + 30, y2: y, class: 'bh-track' },
      ),
    );
    mover = bigStick(svg, x, y, 24);
    // Up and right are positive.
    where = (value) =>
      axis.axis === 'y' ? at(x, y - (value / 100) * length) : at(x + (value / 100) * length, y);
  } else {
    const side = control.kind === 'trigger' ? control.side : 'right';
    const lever = bigTrigger(side);
    mover = el('g', {}, lever);
    svg.append(mover);
    // A gauge beside it fills as far as the trigger is pressed.
    const gauge = el('rect', { x: x + 24, y: 26, width: 8, height: 50, rx: 2 });
    svg.append(paint(gauge, { fill: 'none', ...outline('var(--muted)', 1.2) }));
    const fill = el('rect', { x: 0, y: -48, width: 6, height: 48, rx: 1.5, class: 'bh-mark' });
    const level = el('g', {}, fill);
    svg.append(el('g', { transform: `translate(${x + 25} 75)` }, level));
    const levels: Keyframe[] = [];
    values.forEach((value, index) => {
      const offset = index / steps;
      if (index > 0)
        levels.push({ transform: `scale(1, ${values[index - 1]! / 100})`, offset: offset - move });
      levels.push({ transform: `scale(1, ${Math.max(0.001, value / 100)})`, offset });
    });
    play(level, levels, total);
    where = (value) => at(x, y - 8 + (value / 100) * 10);
  }
  const frames: Keyframe[] = [];
  values.forEach((value, index) => {
    const offset = index / steps;
    if (index > 0) frames.push({ transform: where(values[index - 1]!), offset: offset - move });
    frames.push({ transform: where(value), offset });
  });
  play(mover, frames, total);
  // The number, changing as the stick or trigger gets there.
  const box = tile('-100', 'value', 18);
  svg.append(placed(box.node.firstChild as SVGElement, 116, 66));
  for (const value of new Set(values)) {
    const spans: Span[] = [];
    values.forEach((one, index) => {
      if (one !== value || index === steps) return;
      spans.push([index / steps, (index + 1) / steps - EDGE]);
    });
    if (value === values[steps]) spans.push([1 - EDGE / 2, 1]);
    const number = write(String(value), 116, 66, 18);
    svg.append(number);
    play(number, onOff(spans), total);
  }
  // Which stick or trigger, on the controller.
  const controls = pad(88, 4, 0.2);
  svg.append(controls.node);
  const side = control.kind === 'axis' || control.kind === 'trigger' ? control.side : 'right';
  const part = control.kind === 'axis' ? controls.knob[side].firstChild : controls.trigger[side];
  if (part instanceof SVGElement) paint(part, { fill: 'var(--accent)' });
}

// ---------------------------------------------------------------------------------------------
// Messages
// ---------------------------------------------------------------------------------------------

function messageSend(svg: SVGSVGElement, message: string, quoted: boolean): void {
  const total = 3000;
  const y = 54;
  svg.append(
    el('line', { x1: 50, y1: y, x2: 108, y2: y, class: 'bh-track' }),
    robotAt(28, y, 90),
    robotAt(132, y, -90),
    label('A', 32, 90),
    label('B', 136, 90),
  );
  const waves = el('g', {});
  for (const radius of [5, 9]) {
    waves.append(
      el('path', {
        d: `M${48 + radius * 0.4} ${y - radius} A${radius} ${radius} 0 0 1 ${48 + radius * 0.4} ${y + radius}`,
        class: 'bh-wave',
      }),
    );
  }
  svg.append(waves);
  play(waves, onOff([[0.02, 0.3]]), total);
  const flying = mover(letter(message, quoted), 58, y);
  svg.append(flying);
  play(
    flying,
    [
      { transform: at(58, y), opacity: 0, offset: 0 },
      { transform: at(58, y), opacity: 1, offset: 0.1 },
      { transform: at(58, y), opacity: 1, offset: 0.15, easing: 'ease-in-out' },
      { transform: at(88, y), opacity: 1, offset: 0.55 },
      { transform: at(88, y), opacity: 1, offset: 1 },
    ],
    total,
  );
}

function messageWait(svg: SVGSVGElement, message: string, quoted: boolean): void {
  const total = 3800;
  const ay = 54;
  const bx = 116;
  const by = 62;
  const top = 30;
  const arrive = 0.45;
  svg.append(robotAt(22, ay, 90), label('A', 26, 90), label('B', bx + 4, 90));
  svg.append(el('line', { x1: bx, y1: by, x2: bx, y2: top, class: 'bh-track' }), ghost(bx, by, 0));
  const flying = mover(letter(message, quoted), 46, ay);
  svg.append(flying);
  play(
    flying,
    [
      { transform: at(46, ay), opacity: 0, offset: 0 },
      { transform: at(46, ay), opacity: 1, offset: 0.08 },
      { transform: at(46, ay), opacity: 1, offset: 0.12, easing: 'ease-in-out' },
      { transform: at(66, ay), opacity: 1, offset: arrive },
      { transform: at(66, ay), opacity: 1, offset: 1 },
    ],
    total,
  );
  // B waits (its dots), the message comes (a tick), and B goes on.
  waitingDots(svg, 142, by + 6, [[0, arrive]], total);
  const got = bigTick(148, by + 6, 1.3);
  svg.append(got);
  play(got, onOff([[arrive + 0.02, 1]]), total);
  const body = robot();
  svg.append(body);
  play(
    body,
    [
      { transform: pose(bx, by, 0), offset: 0 },
      { transform: pose(bx, by, 0), offset: 0.55, easing: 'ease-in-out' },
      { transform: pose(bx, top, 0), offset: 0.8 },
      { transform: pose(bx, top, 0), offset: 1 },
    ],
    total,
  );
}

function messageLast(svg: SVGSVGElement): void {
  const total = 3400;
  const ex = 42;
  const ey = 54;
  const width = 36;
  const height = 24;
  // The block's answer: a value's place, filled when the message comes out.
  svg.append(write('→', 80, 54, 14, 'var(--muted)'));
  const slot = el('rect', { x: 98, y: 43, width: 40, height: 22, rx: 11 });
  svg.append(
    paint(slot, { fill: 'none', ...outline('var(--muted)', 1.4), 'stroke-dasharray': '3 3' }),
  );
  const arriving = el('g', {});
  const back = el('rect', {
    x: ex - width / 2,
    y: ey - height / 2,
    width,
    height,
    rx: 3,
  });
  arriving.append(paint(back, { fill: 'var(--surface)', ...outline('var(--text)', 1.4) }));
  const flap = el('path', { d: `M${-width / 2} 0 L0 ${height * 0.55} L${width / 2} 0 Z` });
  paint(flap, { fill: 'var(--surface)', ...outline('var(--text)', 1.4) });
  const hinge = el('g', { transform: `translate(${ex} ${ey - height / 2})` }, el('g', {}, flap));
  arriving.append(hinge);
  svg.append(arriving);
  play(
    arriving,
    [
      { transform: at(-40, 0), opacity: 0, offset: 0 },
      { transform: at(0, 0), opacity: 1, offset: 0.15 },
      { transform: at(0, 0), opacity: 1, offset: 1 },
    ],
    total,
  );
  // The flap opens upward.
  play(
    flap,
    [
      { transform: 'scale(1, 1)', offset: 0 },
      { transform: 'scale(1, 1)', offset: 0.2 },
      { transform: 'scale(1, -1)', offset: 0.32 },
      { transform: 'scale(1, -1)', offset: 1 },
    ],
    total,
  );
  const value = tile('1', 'accent', 13);
  const out = mover(value.node, ex, ey);
  svg.append(out);
  play(
    out,
    [
      { transform: at(ex, ey), opacity: 0, offset: 0 },
      { transform: at(ex, ey), opacity: 0, offset: 0.32 },
      { transform: at(ex, ey - 18), opacity: 1, offset: 0.42, easing: 'ease-in-out' },
      { transform: at(118, 54), opacity: 1, offset: 0.66 },
      { transform: at(118, 54), opacity: 1, offset: 1 },
    ],
    total,
  );
}

// ---------------------------------------------------------------------------------------------
// Numbers and words
// ---------------------------------------------------------------------------------------------

function numberPicture(svg: SVGSVGElement, value: string): void {
  const shown = tile(value === '' ? '0' : value, 'value', 26, 140);
  const popping = mover(shown.node, 80, 48);
  svg.append(popping);
  play(
    popping,
    [
      { transform: at(80, 48, 0.6), opacity: 0, offset: 0 },
      { transform: at(80, 48, 1.08), opacity: 1, offset: 0.18 },
      { transform: at(80, 48), opacity: 1, offset: 0.26 },
      { transform: at(80, 48), opacity: 1, offset: 1 },
    ],
    2600,
  );
}

const OPERATORS: Readonly<Record<string, string>> = {
  ADD: '+',
  MINUS: '-',
  MULTIPLY: '×',
  DIVIDE: '÷',
  POWER: '^',
};

/** The block's sum as Python works it out; null when Python stops (dividing by 0). */
export function arithmetic(op: string, a: number, b: number): number | null {
  switch (op) {
    case 'MINUS':
      return a - b;
    case 'MULTIPLY':
      return a * b;
    case 'DIVIDE':
      return b === 0 ? null : a / b;
    case 'POWER':
      return a === 0 && b < 0 ? null : a ** b;
    default:
      return a + b;
  }
}

/** Puts tiles and signs in a row, centred at y, and returns each one's middle. */
function row(widths: readonly number[], gap: number, middle = 80): number[] {
  const total = widths.reduce((sum, width) => sum + width, 0) + gap * (widths.length - 1);
  let x = middle - total / 2;
  return widths.map((width) => {
    const centre = x + width / 2;
    x += width + gap;
    return centre;
  });
}

function arithmeticPicture(svg: SVGSVGElement, op: string, a: number, b: number): void {
  const total = 3600;
  const answer = arithmetic(op, a, b);
  const left = tile(shownNumber(a), 'value', 14, 46);
  const right = tile(shownNumber(b), 'value', 14, 46);
  const result = answer === null ? null : tile(shownNumber(answer), 'accent', 14, 52);
  const sign = OPERATORS[op] ?? '+';
  const signWidth = 12;
  const xs = row([left.width, signWidth, right.width, signWidth, result?.width ?? 16], 4);
  const y = 46;
  svg.append(
    placed(left.node, xs[0]!, y),
    write(sign, xs[1]!, y, 16),
    placed(right.node, xs[2]!, y),
  );
  const equals = write('=', xs[3]!, y, 16);
  svg.append(equals);
  play(equals, onOff([[0.3, 1]]), total);
  const shown = result ? result.node : bigCross(0, 0, 1.6);
  const popping = mover(shown, xs[4]!, y);
  svg.append(popping);
  play(
    popping,
    [
      { transform: at(xs[4]!, y, 0.5), opacity: 0, offset: 0 },
      { transform: at(xs[4]!, y, 0.5), opacity: 0, offset: 0.42 },
      { transform: at(xs[4]!, y, 1.1), opacity: 1, offset: 0.52 },
      { transform: at(xs[4]!, y), opacity: 1, offset: 0.58 },
      { transform: at(xs[4]!, y), opacity: 1, offset: 1 },
    ],
    total,
  );
}

function randomPicture(svg: SVGSVGElement, from: number, to: number): void {
  const total = 3800;
  const low = Math.round(Math.min(from, to));
  const high = Math.round(Math.max(from, to));
  const x1 = 22;
  const x2 = 138;
  const y = 72;
  const xOf = (value: number) =>
    high === low ? (x1 + x2) / 2 : x1 + ((value - low) / (high - low)) * (x2 - x1);
  svg.append(
    paint(el('line', { x1, y1: y, x2, y2: y }), outline('var(--muted)', 1.5)),
    paint(
      el('path', { d: `M${x1} ${y - 4} V${y + 4} M${x2} ${y - 4} V${y + 4}` }),
      outline('var(--muted)', 1.5),
    ),
    write(shownNumber(low), x1, y + 13, 11),
    write(shownNumber(high), x2, y + 13, 11),
  );
  // Numbers flicker, then one is picked: the same ones each time, so the picture stays put.
  const guesses = [0.62, 0.15, 0.88, 0.4, 0.75, 0.25];
  const picked = 0.55;
  const valueOf = (fraction: number) => low + Math.round(fraction * (high - low));
  const step = 0.07;
  const times = guesses.map((_, index) => 0.06 + index * step);
  const settle = 0.06 + guesses.length * step;
  const box = tile(shownNumber(high), 'accent', 18, 80);
  const holder = el('g', {}, box.node.firstChild as SVGElement);
  svg.append(placed(holder, 80, 32));
  const marker = el('circle', { cx: 0, cy: 0, r: 4, class: 'bh-mark' });
  svg.append(marker);
  const spot = (value: number) => at(xOf(value), y);
  let previous = valueOf(picked);
  const markerFrames: Keyframe[] = [{ transform: spot(previous), offset: 0 }];
  [...guesses, picked].forEach((guess, index) => {
    const start = times[index] ?? settle;
    markerFrames.push(
      { transform: spot(previous), offset: start },
      { transform: spot(valueOf(guess)), offset: start + EDGE },
    );
    previous = valueOf(guess);
  });
  markerFrames.push({ transform: spot(previous), offset: 1 });
  play(marker, markerFrames, total);
  const shownSpans = new Map<string, Span[]>();
  const add = (value: number, span: Span) => {
    const key = shownNumber(value);
    shownSpans.set(key, [...(shownSpans.get(key) ?? []), span]);
  };
  // Before the first flicker, last loop's pick is still shown.
  add(valueOf(picked), [0, times[0]! - EDGE]);
  guesses.forEach((guess, index) =>
    add(valueOf(guess), [times[index]! + EDGE, (times[index + 1] ?? settle) - EDGE]),
  );
  add(valueOf(picked), [settle + EDGE, 1]);
  for (const [text, spans] of shownSpans) {
    const fit = fitted(text, 70, 18);
    const number = write(fit.text, 80, 32, fit.size, 'var(--accent-text)');
    svg.append(number);
    // Spans of one number may touch: join them, so it does not blink.
    const joined: Span[] = [];
    for (const span of [...spans].sort((one, two) => one[0] - two[0])) {
      const last = joined[joined.length - 1];
      if (last && span[0] - last[1] < 3 * EDGE) joined[joined.length - 1] = [last[0], span[1]];
      else joined.push(span);
    }
    play(number, onOff(joined), total);
  }
}

/** Python's round: halves go to the even number. */
export function pythonRound(value: number): number {
  const floor = Math.floor(value);
  const part = value - floor;
  if (part > 0.5) return floor + 1;
  if (part < 0.5) return floor;
  return floor % 2 === 0 ? floor : floor + 1;
}

function roundPicture(
  svg: SVGSVGElement,
  value: number,
  op: 'ROUND' | 'ROUNDUP' | 'ROUNDDOWN',
): void {
  const total = 3400;
  const result =
    op === 'ROUNDUP'
      ? Math.ceil(value)
      : op === 'ROUNDDOWN'
        ? Math.floor(value)
        : pythonRound(value);
  const low = Math.floor(value);
  const high = low + 1;
  const x1 = 30;
  const x2 = 130;
  const y = 66;
  const xOf = (number: number) => x1 + (number - low) * (x2 - x1);
  svg.append(
    paint(el('line', { x1, y1: y, x2, y2: y }), outline('var(--muted)', 1.5)),
    paint(
      el('path', { d: `M${x1} ${y - 5} V${y + 5} M${x2} ${y - 5} V${y + 5}` }),
      outline('var(--text)', 1.5),
    ),
  );
  if (op === 'ROUND') {
    svg.append(paint(el('path', { d: `M80 ${y - 3} V${y + 3}` }), outline('var(--muted)', 1)));
  }
  for (const end of [low, high]) {
    const number = write(shownNumber(end), xOf(end), y + 15, 12);
    svg.append(number);
    if (end === result)
      play(number, toggle([[0.6, 1]], 'fill', 'var(--accent)', 'var(--text)'), total);
  }
  const marker = el('circle', { cx: 0, cy: 0, r: 5, class: 'bh-mark' });
  svg.append(marker);
  play(
    marker,
    [
      { transform: at(xOf(value), y), offset: 0 },
      { transform: at(xOf(value), y), offset: 0.2, easing: 'ease-in-out' },
      { transform: at(xOf(result), y), offset: 0.55 },
      { transform: at(xOf(result), y), offset: 1 },
    ],
    total,
  );
  // Above: the number, an arrow, and the whole number it becomes.
  const before = tile(shownNumber(value), 'value', 14, 60);
  const after = tile(shownNumber(result), 'accent', 14, 60);
  const xs = row([before.width, 16, after.width], 6);
  svg.append(placed(before.node, xs[0]!, 26), write('→', xs[1]!, 26, 14, 'var(--muted)'));
  const popping = mover(after.node, xs[2]!, 26);
  svg.append(popping);
  play(
    popping,
    [
      { transform: at(xs[2]!, 26, 0.5), opacity: 0, offset: 0 },
      { transform: at(xs[2]!, 26, 0.5), opacity: 0, offset: 0.55 },
      { transform: at(xs[2]!, 26, 1.1), opacity: 1, offset: 0.63 },
      { transform: at(xs[2]!, 26), opacity: 1, offset: 0.7 },
      { transform: at(xs[2]!, 26), opacity: 1, offset: 1 },
    ],
    total,
  );
}

/** Python's %: the remainder has the divisor's sign. Null when Python stops (dividing by 0). */
export function pythonModulo(dividend: number, divisor: number): number | null {
  if (divisor === 0) return null;
  return dividend - divisor * Math.floor(dividend / divisor);
}

function moduloPicture(svg: SVGSVGElement, dividend: number, divisor: number): void {
  const total = 4200;
  const left = pythonModulo(dividend, divisor);
  const dots =
    left !== null &&
    Number.isInteger(dividend) &&
    Number.isInteger(divisor) &&
    dividend >= 0 &&
    dividend <= 30 &&
    divisor >= 1 &&
    divisor <= 10;
  // The sum, at the bottom: dividend ÷ divisor → remainder.
  const sum = `${shownNumber(dividend)} ÷ ${shownNumber(divisor)}`;
  const answer = left === null ? null : tile(shownNumber(left), 'accent', 14, 50);
  const sumWidth = widthOf(sum, 13);
  const xs = row([sumWidth, 14, answer?.width ?? 16], 6);
  const y = dots ? 76 : 48;
  svg.append(write(sum, xs[0]!, y, 13), write('→', xs[1]!, y, 13, 'var(--muted)'));
  const result = mover(answer ? answer.node : bigCross(0, 0, 1.5), xs[2]!, y);
  svg.append(result);
  const reveal = 0.72;
  play(
    result,
    [
      { transform: at(xs[2]!, y, 0.5), opacity: 0, offset: 0 },
      { transform: at(xs[2]!, y, 0.5), opacity: 0, offset: reveal },
      { transform: at(xs[2]!, y, 1.1), opacity: 1, offset: reveal + 0.07 },
      { transform: at(xs[2]!, y), opacity: 1, offset: reveal + 0.12 },
      { transform: at(xs[2]!, y), opacity: 1, offset: 1 },
    ],
    total,
  );
  if (!dots || left === null) return;
  // The dots, put in groups of the divisor, one group at a time; what is left over lights up.
  const groups = Math.floor(dividend / divisor);
  const gap = 7;
  const groupWidth = divisor * gap + 4;
  const perRow = Math.max(1, Math.floor((150 + 6) / (groupWidth + 6)));
  const rows = Math.ceil((groups + (left > 0 ? 1 : 0)) / perRow);
  const top = rows <= 1 ? 34 : rows === 2 ? 24 : 16;
  const step = Math.min(0.12, 0.55 / Math.max(1, groups));
  for (let index = 0; index <= groups; index += 1) {
    const count = index < groups ? divisor : left;
    if (count === 0) continue;
    const place = index % perRow;
    const line = Math.floor(index / perRow);
    const inRow = Math.min(perRow, groups + (left > 0 ? 1 : 0) - line * perRow);
    const rowWidth = inRow * (groupWidth + 6) - 6;
    const gx = 80 - rowWidth / 2 + place * (groupWidth + 6);
    const gy = top + line * 20;
    const full = index < groups;
    for (let dot = 0; dot < count; dot += 1) {
      const circle = el('circle', { cx: gx + 5.5 + dot * gap, cy: gy, r: 2.8 });
      svg.append(circle);
      if (full) {
        paint(circle, { fill: 'var(--muted)' });
      } else {
        play(circle, toggle([[reveal - 0.06, 1]], 'fill', 'var(--accent)', 'var(--muted)'), total);
      }
    }
    if (full) {
      const fence = el('rect', { x: gx, y: gy - 7, width: groupWidth, height: 14, rx: 7 });
      svg.append(paint(fence, { fill: 'none', ...outline('var(--text)', 1.3) }));
      play(fence, onOff([[0.08 + index * step, 1]]), total);
    }
  }
}

function textPicture(svg: SVGSVGElement, text: string): void {
  const total = 3000;
  const word = tile(text, 'word', 16, 144);
  svg.append(placed(word.node, 80, 46));
  // Typed in: a cover over the words shrinks to the right, and the caret follows.
  const inside = Math.max(4, word.width - 14);
  const cover = el('rect', { x: -inside, y: -10, width: inside, height: 20 });
  paint(cover, { fill: 'var(--surface)' });
  const shrinking = el('g', {}, cover);
  const right = 80 + word.width / 2 - 7;
  svg.append(el('g', { transform: `translate(${right} 46)` }, shrinking));
  const typing = text === '' ? 0.01 : 0.55;
  play(
    shrinking,
    [
      { transform: 'scale(1, 1)', offset: 0 },
      { transform: 'scale(1, 1)', offset: 0.08 },
      { transform: 'scale(0, 1)', offset: 0.08 + typing },
      { transform: 'scale(0, 1)', offset: 1 },
    ],
    total,
  );
  const caret = el('line', { x1: 0, y1: -9, x2: 0, y2: 9 });
  paint(caret, outline('var(--accent)', 1.6));
  const moving = mover(caret, right - inside, 46);
  svg.append(moving);
  play(
    moving,
    [
      { transform: at(right - inside, 46), offset: 0 },
      { transform: at(right - inside, 46), offset: 0.08 },
      { transform: at(right, 46), offset: 0.08 + typing },
      { transform: at(right, 46), offset: 1 },
    ],
    total,
  );
  play(
    caret,
    [
      { opacity: 1, offset: 0 },
      { opacity: 1, offset: 0.7 },
      { opacity: 0, offset: 0.72 },
      { opacity: 0, offset: 0.84 },
      { opacity: 1, offset: 0.86 },
      { opacity: 1, offset: 1 },
    ],
    total,
  );
}

/** A piece of "create text with": its words, or a few letters drawn as bars, and its outline. */
function piece(
  text: string | null,
  bars: number,
  room: number,
): { edge: SVGRectElement; inside: SVGGElement; width: number } {
  const fit = text === null ? null : fitted(text, room, 12);
  const width = fit ? widthOf(fit.text, fit.size) : bars * 7;
  const edge = el('rect', { x: -width / 2 - 6, y: -11, width: width + 12, height: 22, rx: 5 });
  paint(edge, { fill: 'var(--surface)', ...outline('var(--text)', 1.4) });
  const inside = el('g', {});
  if (fit) inside.append(write(fit.text, 0, 0, fit.size));
  for (let index = 0; !fit && index < bars; index += 1) {
    const bar = el('rect', { x: -width / 2 + 1 + index * 7, y: -4, width: 5, height: 8, rx: 1.5 });
    inside.append(paint(bar, { fill: 'var(--muted)' }));
  }
  return { edge, inside, width };
}

function joinPicture(svg: SVGSVGElement, parts: readonly string[]): void {
  const total = 3400;
  const join = 0.5;
  const count = Math.max(2, Math.min(4, parts.length));
  const room = Math.min(60, Math.floor((152 - 8 * (count - 1)) / count - 12));
  const pieces = parts.slice(0, 4).map((part) => piece(part, 0, room));
  // No words typed: pieces of a few letters each, drawn as bars.
  if (pieces.length === 0) pieces.push(piece(null, 3, room));
  if (pieces.length === 1) pieces.push(piece(null, 2, room));
  // Each piece starts apart, at the top, and ends beside the others, in one shape below.
  const apart = row(
    pieces.map((one) => one.width + 12),
    8,
  );
  const inner = pieces.reduce((sum, one) => sum + one.width, 0);
  const top = 26;
  const bottom = 66;
  // Joined words are written as one text, so they are spaced as one.
  const joined = parts.length > 0 ? fitted(parts.join(''), 136, 12) : null;
  const wholeWidth = joined ? widthOf(joined.text, joined.size) + 12 : inner + 12;
  const whole = el('rect', {
    x: (80 - wholeWidth / 2).toFixed(1),
    y: bottom - 11,
    width: wholeWidth.toFixed(1),
    height: 22,
    rx: 6,
  });
  svg.append(paint(whole, { fill: 'var(--surface)', ...outline('var(--accent)', 2) }));
  play(whole, onOff([[join, 1]]), total);
  if (joined) {
    const words = write(joined.text, 80, bottom, joined.size);
    svg.append(words);
    play(words, onOff([[join, 1]]), total);
  }
  let x = 80 - inner / 2;
  pieces.forEach((one, index) => {
    const end = x + one.width / 2;
    x += one.width;
    const start = apart[index]!;
    const moving = mover(el('g', {}, one.edge, one.inside), start, top);
    svg.append(moving);
    play(
      moving,
      [
        { transform: at(start, top), offset: 0 },
        { transform: at(start, top), offset: 0.12, easing: 'ease-in-out' },
        { transform: at(end, bottom), offset: join - 0.04 },
        { transform: at(end, bottom), offset: 1 },
      ],
      total,
    );
    // Its outline goes while the pieces are still apart: together, they are one shape.
    play(
      one.edge,
      [
        { opacity: 1, offset: 0 },
        { opacity: 1, offset: 0.18 },
        { opacity: 0, offset: 0.3 },
        { opacity: 0, offset: 1 },
      ],
      total,
    );
    // Written pieces give way to the joined words; letters drawn as bars stay.
    if (joined) play(one.inside, onOff([[0, join - EDGE]]), total);
  });
}

// ---------------------------------------------------------------------------------------------
// Variables
// ---------------------------------------------------------------------------------------------

function variablePicture(
  svg: SVGSVGElement,
  scene: Extract<DataScene, { kind: 'variable' }>,
): void {
  const total = 3400;
  const { action, name, shared } = scene;
  const cx = shared || action !== 'get' ? 80 : 52;
  const inside = { x: cx, y: 57 };
  const sheets = shared ? [programSheet(svg, 6), programSheet(svg, 118)] : [];
  if (shared) {
    svg.append(
      el('line', { x1: 42, y1: 46, x2: 56, y2: 46, class: 'bh-track' }),
      el('line', { x1: 104, y1: 46, x2: 118, y2: 46, class: 'bh-track' }),
    );
  }
  variableBox(svg, cx, name, shared);
  const [from, other] = sheets;
  /** A value's way into the box: from the top, or from the first tab over the box's edge. */
  const into = (node: SVGElement, start: number, end: number) => {
    const begin = from ?? { x: cx, y: 12 };
    const moving = mover(node, begin.x, begin.y);
    svg.append(moving);
    const frames: Keyframe[] = [
      { transform: at(begin.x, begin.y), opacity: 1, offset: 0 },
      { transform: at(begin.x, begin.y), opacity: 1, offset: start, easing: 'ease-in' },
    ];
    if (from)
      frames.push({
        transform: at((begin.x + cx) / 2, 18),
        offset: (start + end) / 2,
        easing: 'ease-in',
      });
    frames.push(
      { transform: at(inside.x, inside.y), opacity: 1, offset: end },
      { transform: at(inside.x, inside.y - 3), opacity: 1, offset: end + 0.04 },
      { transform: at(inside.x, inside.y), opacity: 1, offset: end + 0.08 },
      { transform: at(inside.x, inside.y), opacity: 1, offset: 1 },
    );
    play(moving, frames, total);
    return moving;
  };
  if (action === 'set') {
    into(tile(scene.value ?? null, 'accent', 12, 44).node, 0.15, 0.42);
    if (other) {
      const seen = placed(tile(scene.value ?? null, 'accent', 8, 26).node, other.x, other.y);
      svg.append(seen);
      play(seen, onOff([[0.62, 1]]), total);
    }
    return;
  }
  if (action === 'change') {
    const step = scene.step ?? 1;
    const after = 0 + step;
    const swap = 0.5;
    const old = placed(tile('0', 'accent', 12, 44).node, inside.x, inside.y);
    const now = placed(tile(shownNumber(after), 'accent', 12, 44).node, inside.x, inside.y);
    svg.append(old, now);
    play(old, onOff([[0, swap]]), total);
    play(now, onOff([[swap + EDGE, 1]]), total);
    const begin = from ?? { x: cx, y: 12 };
    const rim = { x: inside.x, y: 30 };
    const adding = mover(
      tile(`${step < 0 ? '' : '+'}${shownNumber(step)}`, 'value', 12, 44).node,
      begin.x,
      begin.y,
    );
    svg.append(adding);
    const path: Keyframe[] = from
      ? [{ transform: at((begin.x + rim.x) / 2, 16), opacity: 1, offset: 0.27, easing: 'ease-in' }]
      : [];
    play(
      adding,
      [
        { transform: at(begin.x, begin.y), opacity: 1, offset: 0 },
        { transform: at(begin.x, begin.y), opacity: 1, offset: 0.12, easing: 'ease-in-out' },
        ...path,
        { transform: at(rim.x, rim.y), opacity: 1, offset: 0.4 },
        { transform: at(rim.x, rim.y), opacity: 1, offset: swap - 0.06, easing: 'ease-in' },
        { transform: at(inside.x, inside.y), opacity: 0, offset: swap },
        { transform: at(inside.x, inside.y), opacity: 0, offset: 1 },
      ],
      total,
    );
    play(
      now.firstChild as SVGElement,
      [
        { transform: 'scale(1)', offset: 0 },
        { transform: 'scale(1)', offset: swap },
        { transform: 'scale(1.25)', offset: swap + 0.05 },
        { transform: 'scale(1)', offset: swap + 0.1 },
        { transform: 'scale(1)', offset: 1 },
      ],
      total,
    );
    if (other) {
      const seenOld = placed(tile('0', 'accent', 8, 26).node, other.x, other.y);
      const seenNow = placed(tile(shownNumber(after), 'accent', 8, 26).node, other.x, other.y);
      svg.append(seenOld, seenNow);
      play(seenOld, onOff([[0, swap + 0.1]]), total);
      play(seenNow, onOff([[swap + 0.1 + EDGE, 1]]), total);
    }
    return;
  }
  // Read: the value stays in the box, and a copy of it goes where it is used.
  const value = '5';
  svg.append(placed(tile(value, 'accent', 12, 44).node, inside.x, inside.y));
  const places = shared
    ? sheets
    : [
        (() => {
          // A block that uses the value, with a place for it.
          const bar = el('rect', {
            x: 92,
            y: 22,
            width: 62,
            height: 24,
            rx: 4,
            fill: colourOf('BLUE'),
          });
          const slot = el('rect', { x: 118, y: 26, width: 32, height: 16, rx: 8 });
          svg.append(
            bar,
            paint(slot, {
              fill: 'var(--surface)',
              ...outline('var(--text)', 1),
              'stroke-dasharray': '2 2',
            }),
          );
          return { x: 134, y: 34 };
        })(),
      ];
  for (const place of places) {
    const copy = mover(tile(value, 'accent', shared ? 8 : 10, 26).node, inside.x, inside.y);
    svg.append(copy);
    play(
      copy,
      [
        { transform: at(inside.x, inside.y), opacity: 0, offset: 0 },
        { transform: at(inside.x, inside.y), opacity: 0, offset: 0.15 },
        { transform: at(inside.x, inside.y - 4), opacity: 1, offset: 0.2 },
        {
          transform: at((inside.x + place.x) / 2, 16),
          opacity: 1,
          offset: 0.38,
          easing: 'ease-in',
        },
        { transform: at(place.x, place.y), opacity: 1, offset: 0.55 },
        { transform: at(place.x, place.y), opacity: 1, offset: 1 },
      ],
      total,
    );
  }
}

// ---------------------------------------------------------------------------------------------
// Blocks of your own
// ---------------------------------------------------------------------------------------------

/**
 * A "define" block, plain: its top, room for `inside` blocks, its foot; top left at (x, y).
 * Returns where the blocks inside go.
 */
function defineBlock(
  svg: SVGSVGElement,
  x: number,
  y: number,
  width: number,
  inside: number,
): { readonly bars: readonly { x: number; y: number }[] } {
  const accent = (node: SVGElement) => paint(node, { fill: 'var(--accent)' });
  const height = inside * 13 + 4;
  svg.append(
    accent(
      el('path', {
        d: `M${x} ${y + 18} V${y + 8} Q${x} ${y} ${x + 10} ${y} H${x + width - 5} Q${x + width} ${y} ${x + width} ${y + 5} V${y + 18} Z`,
      }),
    ),
    accent(el('rect', { x, y: y + 17, width: 8, height: height + 2 })),
    accent(el('rect', { x, y: y + 18 + height, width: Math.min(width, 44), height: 8, rx: 2 })),
  );
  const bars = Array.from({ length: inside }, (_, index) => ({
    x: x + 8 + (width - 14) / 2,
    y: y + 20 + 6.5 + index * 13,
  }));
  return { bars };
}

function definePicture(svg: SVGSVGElement, name: string): void {
  const total = 3600;
  // The blocks inside "define", and the one block they become, with its name.
  const { bars } = defineBlock(svg, 4, 10, 66, 3);
  bars.forEach((bar, index) => {
    svg.append(placed(blockBar(BAR_COLOURS[index]!, 50), bar.x, bar.y));
  });
  svg.append(write('→', 79, 49, 15, 'var(--muted)'));
  const target = { x: 121, y: 49 };
  bars.forEach((bar, index) => {
    const copy = mover(blockBar(BAR_COLOURS[index]!, 50), bar.x, bar.y);
    svg.append(copy);
    const start = 0.15 + index * 0.08;
    play(
      copy,
      [
        { transform: at(bar.x, bar.y), opacity: 0, offset: 0 },
        { transform: at(bar.x, bar.y), opacity: 0, offset: start },
        { transform: at(bar.x, bar.y), opacity: 1, offset: start + 0.02, easing: 'ease-in-out' },
        { transform: at(target.x, target.y, 0.4), opacity: 0.6, offset: start + 0.25 },
        { transform: at(target.x, target.y, 0.4), opacity: 0, offset: start + 0.27 },
        { transform: at(target.x, target.y, 0.4), opacity: 0, offset: 1 },
      ],
      total,
    );
  });
  const made = mover(ownBlock(name, 70, 22), target.x, target.y);
  svg.append(made);
  play(
    made,
    [
      { transform: at(target.x, target.y, 0.5), opacity: 0, offset: 0 },
      { transform: at(target.x, target.y, 0.5), opacity: 0, offset: 0.55 },
      { transform: at(target.x, target.y, 1.1), opacity: 1, offset: 0.63 },
      { transform: at(target.x, target.y), opacity: 1, offset: 0.7 },
      { transform: at(target.x, target.y), opacity: 1, offset: 1 },
    ],
    total,
  );
}

function callPicture(svg: SVGSVGElement, name: string | null): void {
  const total = 4000;
  const block = { x: 80, y: 18 };
  svg.append(placed(ownBlock(name, 76), block.x, block.y));
  // It opens into its blocks: a line down its side, then each block, then each runs in turn.
  const spine = el('rect', { x: 44, y: 27, width: 5, height: 50, rx: 2 });
  svg.append(paint(spine, { fill: 'var(--accent)' }));
  play(
    spine,
    [
      { opacity: 0, offset: 0 },
      { opacity: 0, offset: 0.1 },
      { opacity: 1, offset: 0.15 },
      { opacity: 1, offset: 1 },
    ],
    total,
  );
  const runs: Span[] = [
    [0.46, 0.6],
    [0.6, 0.74],
    [0.74, 1],
  ];
  BAR_COLOURS.forEach((colour, index) => {
    const place = { x: 80, y: 38 + index * 14 };
    const bar = blockBar(colour, 58, 12);
    const opening = mover(bar, block.x, block.y);
    svg.append(opening);
    const start = 0.12 + index * 0.07;
    play(
      opening,
      [
        { transform: at(block.x, block.y, 0.3), opacity: 0, offset: 0 },
        { transform: at(block.x, block.y, 0.3), opacity: 0, offset: start },
        { transform: at(place.x, place.y), opacity: 1, offset: start + 0.12 },
        { transform: at(place.x, place.y), opacity: 1, offset: 1 },
      ],
      total,
    );
    const glow = el('rect', { x: place.x - 31, y: place.y - 8, width: 62, height: 16, rx: 4 });
    svg.append(paint(glow, { fill: 'none', ...outline('var(--text)', 2) }));
    play(glow, onOff([runs[index]!]), total);
  });
  // The one that runs now, pointed at.
  const pointer = el('path', { d: 'M-5 -5 L4 0 L-5 5 Z', class: 'bh-mark' });
  svg.append(pointer);
  const frames: Keyframe[] = [
    { transform: at(38, 38), opacity: 0, offset: 0 },
    { transform: at(38, 38), opacity: 0, offset: runs[0]![0] - EDGE },
  ];
  runs.forEach(([start], index) => {
    frames.push({ transform: at(38, 38 + index * 14), opacity: 1, offset: start });
    const next = runs[index + 1];
    if (next)
      frames.push({ transform: at(38, 38 + index * 14), opacity: 1, offset: next[0] - EDGE });
  });
  frames.push({ transform: at(38, 38 + 2 * 14), opacity: 1, offset: 1 });
  play(pointer, frames, total);
}

function inputPicture(svg: SVGSVGElement, name: string): void {
  const total = 3800;
  defineBlock(svg, 44, 6, 110, 2);
  // The input's name in the define block's top, and the input block inside, where it is used.
  const head = tile(name, 'value', 10, 56);
  const headAt = { x: 154 - 8 - head.width / 2, y: 15 };
  svg.append(placed(head.node, headAt.x, headAt.y));
  svg.append(el('rect', { x: 54, y: 28, width: 94, height: 22, rx: 3, fill: colourOf('BLUE') }));
  const used = tile(name, 'accent', 10, 56);
  const usedAt = { x: 148 - 4 - used.width / 2, y: 39 };
  svg.append(placed(used.node, usedAt.x, usedAt.y));
  play(used.node, onOff([[0, 0.7]]), total);
  // A block of your own, given a value: the value goes into the input, then to where it is used.
  const call = el('rect', { x: 6, y: 70, width: 58, height: 20, rx: 5 });
  svg.append(paint(call, { fill: 'var(--accent)' }));
  const value = '5';
  const given = { x: 44, y: 80 };
  svg.append(placed(tile(value, 'value', 11, 30).node, given.x, given.y));
  const giving = mover(tile(value, 'value', 11, 30).node, given.x, given.y);
  svg.append(giving);
  play(
    giving,
    [
      { transform: at(given.x, given.y), opacity: 0, offset: 0 },
      { transform: at(given.x, given.y), opacity: 1, offset: 0.12, easing: 'ease-in-out' },
      { transform: at(headAt.x, headAt.y), opacity: 1, offset: 0.38 },
      { transform: at(headAt.x, headAt.y), opacity: 1, offset: 0.46, easing: 'ease-in-out' },
      { transform: at(usedAt.x, usedAt.y), opacity: 1, offset: 0.7 },
      { transform: at(usedAt.x, usedAt.y), opacity: 1, offset: 1 },
    ],
    total,
  );
  // There, the input is the value: "side = 5".
  const fit = fitted(`${name} =`, usedAt.x - used.width / 2 - 62, 10);
  const is = write(
    fit.text,
    usedAt.x - used.width / 2 - 4,
    usedAt.y,
    fit.size,
    COLOURS.WHITE!,
    'end',
  );
  svg.append(is);
  play(is, onOff([[0.72, 1]]), total);
}

// ---------------------------------------------------------------------------------------------
// The group
// ---------------------------------------------------------------------------------------------

function draw(svg: SVGSVGElement, scene: DataScene): void {
  switch (scene.kind) {
    case 'ctrlUse':
      controllerUse(svg);
      break;
    case 'ctrlDrive':
      controllerDrive(svg, scene.style);
      break;
    case 'ctrlMotor':
      controllerMotor(svg, scene.input, scene.motors);
      break;
    case 'ctrlRumble':
      controllerRumble(svg, scene.rumble);
      break;
    case 'ctrlButton':
      controllerButton(svg, scene.button, scene.once);
      break;
    case 'ctrlValue':
      controllerValue(svg, scene.input);
      break;
    case 'messageSend':
      messageSend(svg, scene.message, scene.quoted);
      break;
    case 'messageWait':
      messageWait(svg, scene.message, scene.quoted);
      break;
    case 'messageLast':
      messageLast(svg);
      break;
    case 'number':
      numberPicture(svg, scene.value);
      break;
    case 'arithmetic':
      arithmeticPicture(svg, scene.op, scene.a, scene.b);
      break;
    case 'random':
      randomPicture(svg, scene.from, scene.to);
      break;
    case 'round':
      roundPicture(svg, scene.value, scene.op);
      break;
    case 'modulo':
      moduloPicture(svg, scene.dividend, scene.divisor);
      break;
    case 'text':
      textPicture(svg, scene.text);
      break;
    case 'join':
      joinPicture(svg, scene.parts);
      break;
    case 'variable':
      variablePicture(svg, scene);
      break;
    case 'define':
      definePicture(svg, scene.name);
      break;
    case 'call':
      callPicture(svg, scene.name);
      break;
    case 'input':
      inputPicture(svg, scene.name);
      break;
  }
}

export const DATA: SceneGroup<DataScene> = {
  name: 'data',
  types: TYPES,
  pick,
  draw,
};
