/**
 * The help pictures of the list blocks (../../lists.ts, ADR 0041; ../draw.ts): a list is a row of
 * numbered boxes, the first at the left. The things in it are shapes, and what the child typed
 * (the number to add, the place, the list's name) is shown as typed. As in every picture, no
 * other words: they are the same in every language.
 *
 * Blocks this group pictures: mp_list_add, mp_list_each, mp_list_item, mp_list_count,
 * mp_list_take, mp_list_set, mp_list_clear.
 */
import { LIST_BLOCKS } from '../../names';
import { colourOf, el, play } from '../kit';
import type { SceneGroup, SceneSource } from '../types';
import { at, fitted, mover, nameOf, onOff, outline, paint, typed, write, type Span } from './data';

export type ListScene = { readonly group: 'lists'; readonly list: string | null } & (
  | { readonly kind: 'add'; readonly value: string | null }
  | { readonly kind: 'each'; readonly item: string | null }
  | { readonly kind: 'item'; readonly place: number }
  | { readonly kind: 'count' }
  | { readonly kind: 'take'; readonly end: 'FIRST' | 'LAST' }
  | { readonly kind: 'set'; readonly place: number; readonly value: string | null }
  | { readonly kind: 'clear' }
);

/** The place typed in, as the row can show it: a whole number from 1. */
const placeOf = (source: SceneSource) => {
  const place = Math.round(source.number('PLACE') ?? 1);
  return place >= 1 && place <= 999 ? place : 1;
};

function pick(source: SceneSource): ListScene | null {
  const base = { group: 'lists' as const, list: nameOf(source.field('LIST')) };
  switch (source.type) {
    case LIST_BLOCKS.add:
      return { ...base, kind: 'add', value: typed(source, 'VALUE') };
    case LIST_BLOCKS.each:
      return { ...base, kind: 'each', item: nameOf(source.field('ITEM')) };
    case LIST_BLOCKS.item:
      return { ...base, kind: 'item', place: placeOf(source) };
    case LIST_BLOCKS.count:
      return { ...base, kind: 'count' };
    case LIST_BLOCKS.take:
      return { ...base, kind: 'take', end: source.field('END') === 'LAST' ? 'LAST' : 'FIRST' };
    case LIST_BLOCKS.set:
      return { ...base, kind: 'set', place: placeOf(source), value: typed(source, 'VALUE') };
    case LIST_BLOCKS.clear:
      return { ...base, kind: 'clear' };
    default:
      return null;
  }
}

// --- The row of boxes --------------------------------------------------------------------------

const SLOTS = 4;
const SLOT = 26;
/** The middle of a box, by its place in the picture (0 to 3). */
const slotX = (index: number) => 35 + index * 30;
const SLOT_Y = 55;
/** Where a thing waits before it goes in, and where one that was taken out goes. */
const HAND = { x: 125, y: 19 } as const;

/** The list: its name, its boxes and their numbers, the first being `from`. */
function row(svg: SVGSVGElement, name: string | null, from = 1): void {
  if (name !== null) {
    const fit = fitted(name, 68, 12);
    svg.append(write(fit.text, slotX(0) - SLOT / 2, 19, fit.size, 'var(--text)', 'start'));
  }
  for (let index = 0; index < SLOTS; index += 1) {
    const box = el('rect', {
      x: slotX(index) - SLOT / 2,
      y: SLOT_Y - SLOT / 2,
      width: SLOT,
      height: SLOT,
      rx: 5,
    });
    svg.append(paint(box, { fill: 'var(--surface)', ...outline('var(--muted)', 1.2) }));
    svg.append(write(String(from + index), slotX(index), 80, 10, 'var(--muted)'));
  }
}

/** The things in a list, by their place: a circle, a triangle, a square and a diamond. */
const SHAPES: readonly { readonly d: string; readonly colour: string }[] = [
  { d: 'M0 -7 a7 7 0 1 0 0.01 0 Z', colour: 'RED' },
  { d: 'M0 -7.5 L7.5 6 H-7.5 Z', colour: 'BLUE' },
  { d: 'M-6.5 -6.5 H6.5 V6.5 H-6.5 Z', colour: 'YELLOW' },
  { d: 'M0 -8.5 L7.5 0 L0 8.5 L-7.5 0 Z', colour: 'GREEN' },
];

/** One of the things, its middle at (0, 0). */
function thing(index: number): SVGGElement {
  const shape = SHAPES[index % SHAPES.length]!;
  const path = el('path', { d: shape.d });
  return el('g', {}, paint(path, { fill: colourOf(shape.colour), ...outline('var(--text)', 1) }));
}

/** A thing typed into the block, as typed; a value that was not typed is a diamond. */
function typedThing(value: string | null): SVGElement {
  if (value === null || value === '') return thing(3);
  const fit = fitted(value, SLOT - 4, 13, 7);
  return write(fit.text, 0, 0, fit.size, 'var(--accent)');
}

/** A thing in its box, which `play` can move. */
function inSlot(svg: SVGSVGElement, node: SVGElement, index: number): SVGGElement {
  const holder = mover(node, slotX(index), SLOT_Y);
  svg.append(holder);
  return holder;
}

/** A frame round a box, shown during the spans. */
function frameRound(svg: SVGSVGElement, index: number, spans: readonly Span[], total: number) {
  const frame = el('rect', {
    x: slotX(index) - SLOT / 2 - 2,
    y: SLOT_Y - SLOT / 2 - 2,
    width: SLOT + 4,
    height: SLOT + 4,
    rx: 7,
  });
  paint(frame, { fill: 'none', ...outline('var(--accent)', 2.4) });
  svg.append(frame);
  play(frame, onOff(spans), total);
}

/** From one place to another between two moments, and there until the loop ends. */
const moveBetween = (
  from: { readonly x: number; readonly y: number },
  to: { readonly x: number; readonly y: number },
  start: number,
  end: number,
): Keyframe[] => [
  { transform: at(from.x, from.y), offset: 0 },
  { transform: at(from.x, from.y), offset: start },
  { transform: at(to.x, to.y), offset: end },
  { transform: at(to.x, to.y), offset: 1 },
];

// --- The pictures ------------------------------------------------------------------------------

const TOTAL = 3000;

/** Two things in the list, and one more goes into the first empty box. */
function addPicture(svg: SVGSVGElement, value: string | null): void {
  inSlot(svg, thing(0), 0);
  inSlot(svg, thing(1), 1);
  const added = inSlot(svg, typedThing(value), 2);
  play(added, moveBetween(HAND, { x: slotX(2), y: SLOT_Y }, 0.25, 0.5), TOTAL);
}

/** The frame goes from box to box, and the variable is the thing in that box. */
function eachPicture(svg: SVGSVGElement, item: string | null): void {
  const spans: readonly Span[] = [
    [0, 0.33],
    [0.33, 0.66],
    [0.66, 1],
  ];
  if (item !== null) {
    const fit = fitted(item, 34, 12);
    svg.append(write(fit.text, HAND.x - 17, HAND.y, fit.size, 'var(--muted)', 'end'));
  }
  const box = el('rect', { x: HAND.x - 13, y: HAND.y - 13, width: 26, height: 26, rx: 13 });
  svg.append(paint(box, { fill: 'var(--surface)', ...outline('var(--text)', 1.4) }));
  spans.forEach((span, index) => {
    inSlot(svg, thing(index), index);
    frameRound(svg, index, [span], TOTAL);
    const now = mover(thing(index), HAND.x, HAND.y);
    svg.append(now);
    play(now, onOff([span]), TOTAL);
  });
}

/** The boxes from this place's neighbours on, so the place is among them. */
const firstShown = (place: number) => (place <= SLOTS ? 1 : place - 2);

/** The thing at the place: a copy of it comes out, and it stays in the list. */
function itemPicture(svg: SVGSVGElement, place: number): void {
  const index = place - firstShown(place);
  for (let i = 0; i < SLOTS; i += 1) inSlot(svg, thing(i), i);
  frameRound(svg, index, [[0.15, 1]], TOTAL);
  const copy = inSlot(svg, thing(index), index);
  play(copy, moveBetween({ x: slotX(index), y: SLOT_Y }, HAND, 0.3, 0.55), TOTAL);
}

/** The frame goes along the boxes, counting. */
function countPicture(svg: SVGSVGElement): void {
  const starts = [0.1, 0.35, 0.6];
  starts.forEach((start, index) => {
    const end = starts[index + 1] ?? 1;
    inSlot(svg, thing(index), index);
    frameRound(svg, index, [[start, end]], TOTAL);
    const number = write(String(index + 1), HAND.x, HAND.y, 20, 'var(--accent)');
    svg.append(number);
    play(number, onOff([[start, end]]), TOTAL);
  });
}

/** The first thing comes out and the others move up, or the last comes out. */
function takePicture(svg: SVGSVGElement, end: 'FIRST' | 'LAST'): void {
  const taken = end === 'FIRST' ? 0 : 2;
  for (let index = 0; index < 3; index += 1) {
    const here = { x: slotX(index), y: SLOT_Y };
    const node = inSlot(svg, thing(index), index);
    if (index === taken) play(node, moveBetween(here, HAND, 0.2, 0.42), TOTAL);
    else if (end === 'FIRST') {
      play(node, moveBetween(here, { x: slotX(index - 1), y: SLOT_Y }, 0.5, 0.65), TOTAL);
    }
  }
}

/** Another thing goes into the box, in place of the one that was there. */
function setPicture(svg: SVGSVGElement, place: number, value: string | null): void {
  const index = place - firstShown(place);
  for (let i = 0; i < SLOTS; i += 1) {
    const node = inSlot(svg, thing(i), i);
    if (i === index) play(node, onOff([[0, 0.4]]), TOTAL);
  }
  frameRound(svg, index, [[0.15, 1]], TOTAL);
  const added = inSlot(svg, typedThing(value), index);
  play(added, moveBetween(HAND, { x: slotX(index), y: SLOT_Y }, 0.25, 0.5), TOTAL);
}

/** Everything goes, and the boxes stay, empty. */
function clearPicture(svg: SVGSVGElement): void {
  for (let index = 0; index < 3; index += 1) {
    const node = inSlot(svg, thing(index), index);
    play(
      node,
      [
        { transform: at(slotX(index), SLOT_Y), opacity: 1, offset: 0 },
        { transform: at(slotX(index), SLOT_Y), opacity: 1, offset: 0.35 },
        { transform: at(slotX(index), SLOT_Y - 26), opacity: 0, offset: 0.55 },
        { transform: at(slotX(index), SLOT_Y - 26), opacity: 0, offset: 1 },
      ],
      TOTAL,
    );
  }
}

function draw(svg: SVGSVGElement, scene: ListScene): void {
  const place = scene.kind === 'item' || scene.kind === 'set' ? scene.place : 1;
  row(svg, scene.list, firstShown(place));
  switch (scene.kind) {
    case 'add':
      addPicture(svg, scene.value);
      break;
    case 'each':
      eachPicture(svg, scene.item);
      break;
    case 'item':
      itemPicture(svg, scene.place);
      break;
    case 'count':
      countPicture(svg);
      break;
    case 'take':
      takePicture(svg, scene.end);
      break;
    case 'set':
      setPicture(svg, scene.place, scene.value);
      break;
    case 'clear':
      clearPicture(svg);
      break;
  }
}

export const LISTS: SceneGroup<ListScene> = {
  name: 'lists',
  types: Object.values(LIST_BLOCKS),
  pick,
  draw,
};
