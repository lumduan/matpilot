/**
 * What the blocks' help pictures are drawn with (./draw.ts and ./scenes/): SVG nodes, the theme's
 * colours through the `.bh-*` classes in src/app/globals.css, the Web Animations API (still on a
 * device that asks for less motion), and the parts several pictures share: the course robot seen
 * from above, the hub's face, a tick, a cross and a label.
 *
 * Every picture is 160 x 96 (`WIDTH`, `HEIGHT`) and says nothing in words: numbers, arrows and the
 * block's own values only, so it is the same in every language. A tick, a cross or a note is
 * drawn, never a character: a system without the glyph would show a box.
 *
 * Browser-only when drawing: it makes DOM nodes.
 */
import { LIT_COLOUR } from '../../hub/lights';
import type { SceneColour } from './types';

export const NS = 'http://www.w3.org/2000/svg';
export const WIDTH = 160;
export const HEIGHT = 96;

/** The colours of the mat and the lights, by their Pybricks names. */
export const COLOURS: Readonly<Record<string, string>> = {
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

/** A lit light of the hub's 5 x 5 lights (the pictures' amber). */
export const LIT = LIT_COLOUR;

export const colourOf = (name: SceneColour) => COLOURS[name] ?? COLOURS.LINE!;

export type Attributes = Readonly<Record<string, string | number>>;

export function el<K extends keyof SVGElementTagNameMap>(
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
export const still = () =>
  typeof window !== 'undefined' &&
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Moves a node through `frames` (CSS properties at offsets) for ever, or, with less motion, puts
 * it where the last frame says.
 */
export function play(
  node: SVGElement,
  frames: Keyframe[],
  duration: number,
  stillFrame?: Keyframe,
): void {
  if (still() || typeof node.animate !== 'function') {
    // With less motion, the picture stays at `stillFrame`, or else at the last frame.
    const last = stillFrame ?? frames[frames.length - 1] ?? {};
    for (const [name, value] of Object.entries(last)) {
      if (name !== 'offset' && name !== 'easing' && value !== undefined && value !== null) {
        // Keyframes name properties in camelCase (strokeDashoffset); CSS wants stroke-dashoffset.
        node.style.setProperty(
          name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`),
          String(value),
        );
      }
    }
    return;
  }
  node.animate(frames, { duration, iterations: Infinity, easing: 'linear' });
}

/** A tick (yes), drawn, never a character: a system without the glyph would show a box. */
export const tick = (x: number, y: number, className = 'bh-yes-mark') =>
  el('path', { d: `M${x - 5} ${y} l3.5 4 l7 -8.5`, class: className });

/** A cross (no), drawn. */
export const cross = (x: number, y: number) =>
  el('path', { d: `M${x - 4} ${y - 4} l8 8 M${x + 4} ${y - 4} l-8 8`, class: 'bh-no-mark' });

/** A text label at the bottom right: numbers and arrows, the same in every language. */
export const label = (text: string, x = WIDTH - 8, y = HEIGHT - 8) =>
  el('text', { x, y, class: 'bh-label', 'text-anchor': 'end' }, text);

/** The course robot seen from above, its middle at (0, 0), facing up. */
export function robot(withSensor: 'front' | 'back' | null = null): SVGGElement {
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
export const pose = (x: number, y: number, degrees: number) =>
  `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) rotate(${degrees.toFixed(1)}deg)`;

/** A robot left faintly where something started. */
export function ghost(x: number, y: number, degrees: number): SVGGElement {
  const shape = robot();
  shape.setAttribute('class', 'bh-ghost');
  shape.style.transform = pose(x, y, degrees);
  return shape;
}

export const clamp = (value: number, low: number, high: number) =>
  Math.min(high, Math.max(low, value));

export const round = (value: number) =>
  Math.abs(value) >= 10 ? Math.round(value) : Math.round(value * 10) / 10;

/** The hub's face: its 5 × 5 lights, and the button. */
export function hub(svg: SVGSVGElement): {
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
