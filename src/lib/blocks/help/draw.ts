/**
 * Draws a block's scene (./scene.ts) as a small moving picture, 160 × 96, for its help card
 * (./card.ts). SVG in the page's own colours (the theme's CSS variables, through classes in
 * src/app/globals.css: `.bh-*`), moved with the Web Animations API, so nothing is fetched and
 * nothing runs once the card is gone. On a device that asks for less motion, each scene is drawn
 * still at its end, with where it started shown faintly.
 *
 * Browser-only: it makes DOM nodes.
 */
import type { Scene, SceneColour } from './scene';

const NS = 'http://www.w3.org/2000/svg';
const WIDTH = 160;
const HEIGHT = 96;

/** The colours of the mat and the lights, by their Pybricks names. */
const COLOURS: Readonly<Record<string, string>> = {
  RED: '#e53935',
  ORANGE: '#fb8c00',
  YELLOW: '#fdd835',
  GREEN: '#43a047',
  CYAN: '#00acc1',
  BLUE: '#1e88e5',
  VIOLET: '#8e24aa',
  MAGENTA: '#d81b60',
  WHITE: '#f5f5f5',
  BLACK: '#222222',
  LINE: '#222222',
};

const colourOf = (name: SceneColour) => COLOURS[name] ?? COLOURS.LINE!;

type Attributes = Readonly<Record<string, string | number>>;

function el<K extends keyof SVGElementTagNameMap>(
  tag: K,
  attributes: Attributes = {},
  ...children: (SVGElement | string)[]
): SVGElementTagNameMap[K] {
  const node = document.createElementNS(NS, tag);
  for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, String(value));
  for (const child of children) {
    node.append(typeof child === 'string' ? document.createTextNode(child) : child);
  }
  return node;
}

/** True when the device asks for less motion: scenes are drawn still. */
const still = () =>
  typeof window !== 'undefined' &&
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Moves a node through `frames` (CSS properties at offsets) for ever, or, with less motion, puts
 * it where the last frame says.
 */
function play(node: SVGElement, frames: Keyframe[], duration: number): void {
  if (still() || typeof node.animate !== 'function') {
    const last = frames[frames.length - 1] ?? {};
    for (const [name, value] of Object.entries(last)) {
      if (name !== 'offset' && name !== 'easing' && value !== undefined && value !== null) {
        node.style.setProperty(name, String(value));
      }
    }
    return;
  }
  node.animate(frames, { duration, iterations: Infinity, easing: 'linear' });
}

/** A tick (yes), drawn, never a character: a system without the glyph would show a box. */
const tick = (x: number, y: number, className = 'bh-yes-mark') =>
  el('path', { d: `M${x - 5} ${y} l3.5 4 l7 -8.5`, class: className });

/** A cross (no), drawn. */
const cross = (x: number, y: number) =>
  el('path', { d: `M${x - 4} ${y - 4} l8 8 M${x + 4} ${y - 4} l-8 8`, class: 'bh-no-mark' });

/** A text label at the bottom right: numbers and arrows, the same in every language. */
const label = (text: string, x = WIDTH - 8, y = HEIGHT - 8) =>
  el('text', { x, y, class: 'bh-label', 'text-anchor': 'end' }, text);

/** The course robot seen from above, its middle at (0, 0), facing up. */
function robot(withSensor: 'front' | 'back' | null = null): SVGGElement {
  const parts: SVGElement[] = [
    el('rect', { x: -14, y: -9, width: 4, height: 18, rx: 1.5, class: 'bh-wheel' }),
    el('rect', { x: 10, y: -9, width: 4, height: 18, rx: 1.5, class: 'bh-wheel' }),
    el('rect', { x: -10.5, y: -13, width: 21, height: 26, rx: 4, class: 'bh-body' }),
    el('path', { d: 'M0 -10 L-4.5 -3.5 L4.5 -3.5 Z', class: 'bh-nose' }),
  ];
  if (withSensor) {
    parts.push(
      el('circle', { cx: 0, cy: withSensor === 'front' ? -15 : 15, r: 2.6, class: 'bh-sensor' }),
    );
  }
  // A little bigger than the drawing above, so it reads at the card's size.
  return el('g', {}, el('g', { transform: 'scale(1.3)' }, ...parts));
}

/** The pose of the robot as a CSS transform: its middle at (x, y), turned `degrees` clockwise. */
const pose = (x: number, y: number, degrees: number) =>
  `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) rotate(${degrees.toFixed(1)}deg)`;

/** A robot left faintly where something started. */
function ghost(x: number, y: number, degrees: number): SVGGElement {
  const shape = robot();
  shape.setAttribute('class', 'bh-ghost');
  shape.style.transform = pose(x, y, degrees);
  return shape;
}

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

const round = (value: number) =>
  Math.abs(value) >= 10 ? Math.round(value) : Math.round(value * 10) / 10;

// ---------------------------------------------------------------------------------------------
// The scenes
// ---------------------------------------------------------------------------------------------

function drive(svg: SVGSVGElement, mm: number, amount: string | undefined, forever: boolean): void {
  const y = 50;
  const backward = mm < 0;
  const length = forever ? 100 : clamp(30 + Math.abs(mm) * 0.12, 36, 100);
  const from = backward ? 132 : 28;
  const to = backward ? from - length : from + length;
  svg.append(
    el('line', { x1: 14, y1: y + 20, x2: WIDTH - 14, y2: y + 20, class: 'bh-floor' }),
    el('line', { x1: from, y1: y, x2: to, y2: y, class: 'bh-track' }),
    ghost(from, y, 90),
  );
  const body = robot();
  svg.append(body);
  const frames: Keyframe[] = forever
    ? [{ transform: pose(from, y, 90) }, { transform: pose(to, y, 90) }]
    : [
        { transform: pose(from, y, 90), offset: 0 },
        { transform: pose(from, y, 90), offset: 0.15, easing: 'ease-in-out' },
        { transform: pose(to, y, 90), offset: 0.7 },
        { transform: pose(to, y, 90), offset: 1 },
      ];
  play(body, frames, forever ? 2200 : 2200 + length * 10);
  const said = forever ? (backward ? '← …' : '… →') : amount;
  if (said) svg.append(label(said));
}

function turn(svg: SVGSVGElement, degrees: number): void {
  const cx = 70;
  const cy = 50;
  const shown = clamp(degrees, -720, 720);
  // The sweep of the turn, on a circle round the robot, from straight up.
  const radius = 34;
  const sweep = clamp(Math.abs(shown), 1, 359.9);
  const end = ((shown >= 0 ? sweep : -sweep) * Math.PI) / 180;
  const ex = cx + radius * Math.sin(end);
  const ey = cy - radius * Math.cos(end);
  const large = sweep > 180 ? 1 : 0;
  const clockwise = shown >= 0 ? 1 : 0;
  svg.append(
    el('path', {
      d: `M${cx} ${cy - radius} A${radius} ${radius} 0 ${large} ${clockwise} ${ex.toFixed(1)} ${ey.toFixed(1)}`,
      class: 'bh-track',
    }),
    el('circle', { cx: ex, cy: ey, r: 2.5, class: 'bh-mark' }),
    ghost(cx, cy, 0),
  );
  const body = robot();
  svg.append(body);
  play(
    body,
    [
      { transform: pose(cx, cy, 0), offset: 0 },
      { transform: pose(cx, cy, 0), offset: 0.15, easing: 'ease-in-out' },
      { transform: pose(cx, cy, shown), offset: 0.7 },
      { transform: pose(cx, cy, shown), offset: 1 },
    ],
    2200 + Math.min(Math.abs(shown), 360) * 4,
  );
  svg.append(label(`${shown >= 0 ? '↻' : '↺'} ${round(Math.abs(degrees))}°`));
}

function until(svg: SVGSVGElement, colour: SceneColour, backward: boolean): void {
  const y = 48;
  const stripe = backward ? 30 : 122;
  svg.append(
    el('rect', {
      x: stripe - 5,
      y: 12,
      width: 10,
      height: 72,
      rx: 2,
      fill: colourOf(colour),
      class: 'bh-patch',
    }),
  );
  // The sensor at the front (or the back, reversing) stops over the stripe.
  const from = backward ? 130 : 30;
  const to = backward ? stripe + 19.5 : stripe - 19.5;
  svg.append(ghost(from, y, 90));
  const body = robot(backward ? 'back' : 'front');
  svg.append(body);
  play(
    body,
    [
      { transform: pose(from, y, 90), offset: 0 },
      { transform: pose(from, y, 90), offset: 0.12 },
      { transform: pose(to, y, 90), offset: 0.68 },
      { transform: pose(to, y, 90), offset: 1 },
    ],
    3000,
  );
  const sensor = body.querySelector('.bh-sensor');
  if (sensor instanceof SVGElement) {
    play(
      sensor,
      [
        { fill: 'var(--muted)', offset: 0 },
        { fill: 'var(--muted)', offset: 0.66 },
        { fill: colourOf(colour === 'LINE' ? 'YELLOW' : colour), offset: 0.7 },
        { fill: colourOf(colour === 'LINE' ? 'YELLOW' : colour), offset: 1 },
      ],
      3000,
    );
  }
}

function motor(
  svg: SVGSVGElement,
  turns: number,
  amount: string | undefined,
  forever: boolean,
): void {
  const cx = 62;
  const cy = 48;
  svg.append(
    el('circle', { cx, cy, r: 30, class: 'bh-motor' }),
    el('circle', { cx, cy, r: 22, class: 'bh-motor-face' }),
  );
  const hub = el('g', { transform: `translate(${cx} ${cy})` });
  const axle = el(
    'g',
    {},
    el('path', { d: 'M-3 -11 H3 V-3 H11 V3 H3 V11 H-3 V3 H-11 V-3 H-3 Z', class: 'bh-axle' }),
    el('circle', { cx: 0, cy: -17, r: 3, class: 'bh-mark' }),
  );
  hub.append(axle);
  svg.append(hub);
  const degrees = forever ? 360 * Math.sign(turns || 1) : clamp(turns, -2, 2) * 360;
  play(
    axle,
    forever
      ? [{ transform: 'rotate(0deg)' }, { transform: `rotate(${degrees}deg)` }]
      : [
          { transform: 'rotate(0deg)', offset: 0 },
          { transform: 'rotate(0deg)', offset: 0.15, easing: 'ease-in-out' },
          { transform: `rotate(${degrees}deg)`, offset: 0.7 },
          { transform: `rotate(${degrees}deg)`, offset: 1 },
        ],
    forever ? 1600 : 2200 + Math.min(Math.abs(degrees), 720) * 2,
  );
  const way = turns < 0 ? '↺' : '↻';
  svg.append(label(forever ? `${way} …` : `${way} ${amount ?? ''}`.trim()));
}

function wait(svg: SVGSVGElement, seconds: number): void {
  const cx = 68;
  const cy = 48;
  const radius = 26;
  const circumference = 2 * Math.PI * radius;
  const ring = el('circle', {
    cx,
    cy,
    r: radius,
    class: 'bh-progress',
    'stroke-dasharray': circumference.toFixed(1),
    transform: `rotate(-90 ${cx} ${cy})`,
  });
  const hand = el('g', { transform: `translate(${cx} ${cy})` });
  const pointer = el('line', { x1: 0, y1: 0, x2: 0, y2: -19, class: 'bh-hand' });
  hand.append(pointer);
  svg.append(
    el('circle', { cx, cy, r: radius, class: 'bh-clock' }),
    ring,
    hand,
    el('circle', { cx, cy, r: 3, class: 'bh-mark' }),
  );
  const shown = clamp(seconds, 0.3, 4) * 1000;
  const total = shown + 900;
  const done = shown / total;
  play(
    ring,
    [
      { strokeDashoffset: circumference, offset: 0 },
      { strokeDashoffset: 0, offset: done },
      { strokeDashoffset: 0, offset: 1 },
    ],
    total,
  );
  play(
    pointer,
    [
      { transform: 'rotate(0deg)', offset: 0 },
      { transform: 'rotate(360deg)', offset: done },
      { transform: 'rotate(360deg)', offset: 1 },
    ],
    total,
  );
  svg.append(label(`${round(seconds)} s`));
}

function repeat(svg: SVGSVGElement, times: number | null): void {
  const cx = 62;
  const cy = 44;
  const radius = 26;
  svg.append(
    el('circle', { cx, cy, r: radius, class: 'bh-track' }),
    el('path', { d: `M${cx + 6} ${cy - radius - 5} l6 5 l-6 5`, class: 'bh-arrow' }),
  );
  const spinner = el('g', { transform: `translate(${cx} ${cy})` });
  const dot = el(
    'g',
    {},
    el('rect', { x: -6, y: -radius - 5, width: 12, height: 10, rx: 2.5, class: 'bh-block' }),
  );
  spinner.append(dot);
  svg.append(spinner);
  const lap = 900;
  if (times === null) {
    play(dot, [{ transform: 'rotate(0deg)' }, { transform: 'rotate(360deg)' }], lap * 1.6);
    svg.append(label('∞'));
    return;
  }
  const count = clamp(times, 0, 6);
  const total = Math.max(1, count) * lap + 1000;
  play(
    dot,
    [
      { transform: 'rotate(0deg)', offset: 0 },
      { transform: `rotate(${count * 360}deg)`, offset: (count * lap) / total },
      { transform: `rotate(${count * 360}deg)`, offset: 1 },
    ],
    total,
  );
  // A tick for each time round, lit as the block comes round.
  const ticksY = HEIGHT - 10;
  const first = cx - ((count - 1) * 10) / 2;
  for (let index = 0; index < count; index += 1) {
    const tick = el('circle', { cx: first + index * 10, cy: ticksY, r: 3.2, class: 'bh-tick' });
    svg.append(tick);
    const at = ((index + 1) * lap) / total;
    play(
      tick,
      [
        { opacity: 0.25, offset: 0 },
        { opacity: 0.25, offset: Math.max(0, at - 0.01) },
        { opacity: 1, offset: at },
        { opacity: 1, offset: 1 },
      ],
      total,
    );
  }
  svg.append(label(`×${round(times)}`));
}

function choose(svg: SVGSVGElement): void {
  const top = { x: 80, y: 30 };
  const yes = { x: 40, y: 78 };
  const no = { x: 120, y: 78 };
  svg.append(
    el('line', { x1: top.x, y1: 6, x2: top.x, y2: top.y, class: 'bh-track' }),
    el('line', { x1: top.x, y1: top.y, x2: yes.x, y2: yes.y, class: 'bh-track bh-yes' }),
    el('line', { x1: top.x, y1: top.y, x2: no.x, y2: no.y, class: 'bh-track bh-no' }),
    el('path', { d: `M${top.x} ${top.y - 11} l11 11 l-11 11 l-11 -11 Z`, class: 'bh-question' }),
    el(
      'text',
      { x: top.x, y: top.y + 4.5, class: 'bh-question-mark', 'text-anchor': 'middle' },
      '?',
    ),
    tick(yes.x - 10, yes.y + 2),
    cross(no.x + 10, no.y),
  );
  // One trip takes the yes way, the next the no way.
  const trip = (to: { x: number; y: number }, start: number, className: string) => {
    const ball = el('circle', { cx: 0, cy: 0, r: 4, class: className });
    svg.append(ball);
    const at = (x: number, y: number) => `translate(${x}px, ${y}px)`;
    play(
      ball,
      [
        { transform: at(top.x, 4), opacity: 0, offset: 0 },
        { transform: at(top.x, 4), opacity: 0, offset: start },
        { transform: at(top.x, 4), opacity: 1, offset: start + 0.01 },
        { transform: at(top.x, top.y), opacity: 1, offset: start + 0.15 },
        { transform: at(to.x, to.y), opacity: 1, offset: start + 0.35 },
        { transform: at(to.x, to.y), opacity: 1, offset: start + 0.45 },
        { transform: at(to.x, to.y), opacity: 0, offset: start + 0.48 },
        { transform: at(to.x, to.y), opacity: 0, offset: 1 },
      ],
      5000,
    );
  };
  trip(yes, 0, 'bh-ball bh-ball-yes');
  trip(no, 0.5, 'bh-ball bh-ball-no');
}

function see(svg: SVGSVGElement, colour: SceneColour): void {
  svg.append(
    el('rect', {
      x: 58,
      y: 10,
      width: 44,
      height: 24,
      rx: 3,
      fill: colourOf(colour),
      class: 'bh-patch',
    }),
  );
  const body = robot('front');
  svg.append(ghost(80, 74, 0), body);
  play(
    body,
    [
      { transform: pose(80, 74, 0), offset: 0 },
      { transform: pose(80, 74, 0), offset: 0.12 },
      { transform: pose(80, 37, 0), offset: 0.6 },
      { transform: pose(80, 37, 0), offset: 1 },
    ],
    3000,
  );
  const sensor = body.querySelector('.bh-sensor');
  if (sensor instanceof SVGElement) {
    play(
      sensor,
      [
        { fill: 'var(--muted)', offset: 0 },
        { fill: 'var(--muted)', offset: 0.56 },
        { fill: colourOf(colour), offset: 0.6 },
        { fill: colourOf(colour), offset: 1 },
      ],
      3000,
    );
  }
  const yes = tick(116, 24);
  svg.append(yes);
  play(
    yes,
    [
      { opacity: 0, offset: 0 },
      { opacity: 0, offset: 0.62 },
      { opacity: 1, offset: 0.66 },
      { opacity: 1, offset: 1 },
    ],
    3000,
  );
}

function closer(svg: SVGSVGElement, mm: number): void {
  const y = 48;
  const wall = 142;
  const gap = clamp(mm * 0.2, 12, 60);
  const to = wall - 18 - gap;
  svg.append(el('rect', { x: wall, y: 10, width: 8, height: 76, rx: 2, class: 'bh-wall' }));
  svg.append(ghost(26, y, 90));
  const body = robot();
  svg.append(body);
  const frames: Keyframe[] = [
    { transform: pose(26, y, 90), offset: 0 },
    { transform: pose(26, y, 90), offset: 0.1 },
    { transform: pose(to, y, 90), offset: 0.6 },
    { transform: pose(to, y, 90), offset: 1 },
  ];
  play(body, frames, 3200);
  // The sensor's sound going out to the wall, from wherever the robot is.
  const waves = el('g', {});
  for (const radius of [6, 11, 16]) {
    waves.append(
      el('path', {
        d: `M${20 + radius * 0.4} ${-radius} A${radius} ${radius} 0 0 1 ${20 + radius * 0.4} ${radius}`,
        class: 'bh-wave',
      }),
    );
  }
  svg.append(waves);
  play(
    waves,
    frames.map((frame) => ({
      ...frame,
      transform: String(frame.transform).replace(/rotate\([^)]*\)/, ''),
    })),
    3200,
  );
  const yes = tick(wall - 16, 20);
  svg.append(yes);
  play(
    yes,
    [
      { opacity: 0, offset: 0 },
      { opacity: 0, offset: 0.62 },
      { opacity: 1, offset: 0.66 },
      { opacity: 1, offset: 1 },
    ],
    3200,
  );
  svg.append(label(`< ${round(mm)} mm`, 120, HEIGHT - 6));
}

/** The hub's face: its 5 × 5 lights, and the button. */
function hub(svg: SVGSVGElement): {
  cell: (row: number, column: number) => SVGRectElement;
  button: SVGCircleElement;
} {
  const x = 52;
  const y = 6;
  svg.append(el('rect', { x, y, width: 56, height: 84, rx: 9, class: 'bh-hub' }));
  const cells: SVGRectElement[] = [];
  for (let row = 0; row < 5; row += 1) {
    for (let column = 0; column < 5; column += 1) {
      const cell = el('rect', {
        x: x + 8 + column * 8.4,
        y: y + 8 + row * 8.4,
        width: 6,
        height: 6,
        rx: 1.2,
        class: 'bh-pixel',
      });
      cells.push(cell);
      svg.append(cell);
    }
  }
  const button = el('circle', { cx: x + 28, cy: y + 66, r: 7, class: 'bh-button' });
  svg.append(button);
  return { cell: (row, column) => cells[row * 5 + column]!, button };
}

function picture(svg: SVGSVGElement, matrix: string): void {
  const face = hub(svg);
  const total = 3600;
  for (let index = 0; index < 25; index += 1) {
    const level = parseInt(matrix[index] ?? '0', 11);
    if (!Number.isFinite(level) || level <= 0) continue;
    const cell = face.cell(Math.floor(index / 5), index % 5);
    const on = 0.1 + (index / 25) * 0.35;
    const bright = 0.35 + (level / 10) * 0.65;
    play(
      cell,
      [
        { opacity: 0.18, fill: 'var(--muted)', offset: 0 },
        { opacity: 0.18, fill: 'var(--muted)', offset: on },
        { opacity: bright, fill: '#ffb300', offset: on + 0.04 },
        { opacity: bright, fill: '#ffb300', offset: 0.85 },
        { opacity: 0.18, fill: 'var(--muted)', offset: 0.95 },
        { opacity: 0.18, fill: 'var(--muted)', offset: 1 },
      ],
      total,
    );
  }
}

function buttonLight(svg: SVGSVGElement, colour: SceneColour): void {
  const face = hub(svg);
  play(
    face.button,
    [
      { fill: 'var(--muted)', offset: 0 },
      { fill: colourOf(colour), offset: 0.2 },
      { fill: colourOf(colour), offset: 0.9 },
      { fill: 'var(--muted)', offset: 1 },
    ],
    2600,
  );
}

function sound(svg: SVGSVGElement): void {
  const x = 50;
  const y = 48;
  svg.append(
    el('path', { d: `M${x - 18} ${y - 8} h10 l12 -11 v38 l-12 -11 h-10 Z`, class: 'bh-speaker' }),
  );
  [12, 22, 32].forEach((radius, index) => {
    const wave = el('path', {
      d: `M${x + 8 + radius * 0.35} ${y - radius} A${radius} ${radius} 0 0 1 ${x + 8 + radius * 0.35} ${y + radius}`,
      class: 'bh-wave',
    });
    svg.append(wave);
    const at = index * 0.15;
    play(
      wave,
      [
        { opacity: 0, offset: 0 },
        { opacity: 0, offset: at },
        { opacity: 1, offset: at + 0.08 },
        { opacity: 1, offset: 0.7 },
        { opacity: 0, offset: 0.85 },
        { opacity: 0, offset: 1 },
      ],
      1800,
    );
  });
  // A note: its head and stem.
  svg.append(
    el('ellipse', {
      cx: 126,
      cy: 44,
      rx: 5,
      ry: 3.6,
      transform: 'rotate(-20 126 44)',
      class: 'bh-note',
    }),
    el('path', { d: 'M130.5 43 V26 l6 3', class: 'bh-note-stem' }),
  );
}

/** A scene as a moving picture, ready to put in a card. */
export function drawScene(scene: Scene): SVGSVGElement {
  const svg = el('svg', {
    viewBox: `0 0 ${WIDTH} ${HEIGHT}`,
    width: WIDTH,
    height: HEIGHT,
    class: 'block-help-scene',
    'aria-hidden': 'true',
    focusable: 'false',
  });
  svg.append(
    el('rect', { x: 0.5, y: 0.5, width: WIDTH - 1, height: HEIGHT - 1, rx: 8, class: 'bh-stage' }),
  );
  switch (scene.kind) {
    case 'drive':
      drive(svg, scene.mm, scene.amount, scene.forever === true);
      break;
    case 'turn':
      turn(svg, scene.degrees);
      break;
    case 'until':
      until(svg, scene.colour, scene.backward);
      break;
    case 'motor':
      motor(svg, scene.turns, scene.amount, scene.forever === true);
      break;
    case 'wait':
      wait(svg, scene.seconds);
      break;
    case 'repeat':
      repeat(svg, scene.times);
      break;
    case 'choose':
      choose(svg);
      break;
    case 'see':
      see(svg, scene.colour);
      break;
    case 'closer':
      closer(svg, scene.mm);
      break;
    case 'picture':
      picture(svg, scene.matrix);
      break;
    case 'buttonLight':
      buttonLight(svg, scene.colour);
      break;
    case 'sound':
      sound(svg);
      break;
  }
  return svg;
}
