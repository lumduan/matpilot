/**
 * The words over a run's 3D view (`RunView.tags`, ./view3d.ts; ADR 0052): each beside its own
 * thing, and none on another word or on another's thing, where it would say something wrong. A line
 * goes from each word to its thing, so one that had to move still says whose it is.
 */
export interface ViewTag {
  readonly id: string;
  readonly text: string;
  /** The middle of its thing, MAT frame, mm. */
  readonly xMm: number;
  readonly yMm: number;
  /** An area's size. */
  readonly widthMm?: number;
  readonly heightMm?: number;
  /** Over the solid of this `id`, wherever the run has pushed or carried it. */
  readonly onSolid?: true;
  /** The mat says the same itself, in letters this tall, mm: the word shows only while they are too
   * small in the view to be read. */
  readonly printedMm?: number;
  /** From how tall the mat's own letters are read, CSS pixels (`READ_PX`). */
  readonly readPx?: number;
}

/** Letters lying on the mat are read from this height in the view, CSS pixels: English from about 7,
 * Thai, with its marks over and under a letter, not yet (looked at on level 10-2, 2026-12-30). */
export const READ_PX = 10;

/** Pixels from the view's top-left corner, and whether it is behind the camera. */
export interface Spot {
  readonly x: number;
  readonly y: number;
  readonly behind: boolean;
}

interface Size {
  readonly width: number;
  readonly height: number;
}

/** Where a word belongs. */
export interface TagWish extends Size {
  /** The spot it is about, on its thing. */
  readonly x: number;
  readonly y: number;
  /** From there down to the word's middle, where it is best. */
  readonly drop: number;
}

export interface TagPlace {
  /** The word's middle. */
  readonly x: number;
  readonly y: number;
  /** From there to its thing: how far, and which way (degrees, clockwise from the right). */
  readonly far: number;
  readonly turn: number;
}

/**
 * Where a word `size` large belongs, or `null` when it is not shown: its thing is out of the view, or
 * the mat's own letters can be read. Over a solid, `top` is the middle of the solid's top. An area has
 * it at whichever of its edges is lowest in the view, over a third of the area at the most, so that a
 * small card is still seen.
 */
export function tagWish(
  tag: ViewTag,
  size: Size,
  top: Spot | null,
  spot: (xMm: number, yMm: number) => Spot,
  view: Size,
): TagWish | null {
  const { xMm, yMm, widthMm = 0, heightMm = 0, printedMm, readPx = READ_PX } = tag;
  const middle = top ?? spot(xMm, yMm);
  let wish = { ...size, x: middle.x, y: middle.y, drop: -size.height / 2 - 3 };
  if (!top) {
    const edge = [
      spot(xMm, yMm - heightMm / 2),
      spot(xMm, yMm + heightMm / 2),
      spot(xMm - widthMm / 2, yMm),
      spot(xMm + widthMm / 2, yMm),
    ].reduce((low, each) => (each.y > low.y ? each : low));
    const deep = 2 * (edge.y - middle.y);
    wish = {
      ...size,
      x: (3 * edge.x + middle.x) / 4,
      y: edge.y - deep / 8,
      drop: deep / 8 + Math.max(0, size.height / 2 - deep / 3),
    };
  }
  if (middle.behind || wish.x < 0 || wish.x > view.width || wish.y < 0 || wish.y > view.height)
    return null;
  if (printedMm !== undefined) {
    // As tall as the letters look, across the view or up it, whichever is less.
    const seen = ({ x, y }: Spot) => Math.hypot(x - middle.x, y - middle.y);
    const letters = Math.min(seen(spot(xMm + printedMm, yMm)), seen(spot(xMm, yMm + printedMm)));
    if (letters >= readPx) return null;
  }
  return wish;
}

/** How far a word may move to be free, in its own widths and heights, the shortest way first. */
const MOVES = [0, 0.5, -0.5, 0.8, -0.8, 1.1, -1.1]
  .flatMap((across) => [0, 0.6, -0.6, 1.1, -1.1, 1.7, -1.7].map((down) => ({ across, down })))
  .map((move) => ({ ...move, far: Math.hypot(2 * move.across, move.down) }))
  .sort((a, b) => a.far - b.far);

/** A free place for each; the first ones keep the best, and one that finds none takes its best one. */
export function tagPlaces(wishes: readonly TagWish[], view: Size): TagPlace[] {
  const taken: { x: number; y: number; width: number; height: number }[] = [];
  return wishes.map((wish, index) => {
    const { x, y, width, height, drop } = wish;
    const best = { x, y: y + drop };
    const free = (at: { x: number; y: number }) =>
      at.x - width / 2 >= 0 &&
      at.x + width / 2 <= view.width &&
      at.y - height / 2 >= 0 &&
      at.y + height / 2 <= view.height &&
      // Over a parcel: never down over the parcel itself.
      (drop > 0 || Math.abs(x - at.x) >= width / 2 || at.y + height / 2 <= y) &&
      wishes.every(
        (other, k) =>
          k === index ||
          Math.abs(other.x - at.x) >= width / 2 ||
          Math.abs(other.y - at.y) >= height / 2,
      ) &&
      taken.every(
        (other) =>
          Math.abs(other.x - at.x) >= (other.width + width) / 2 ||
          Math.abs(other.y - at.y) >= (other.height + height) / 2,
      );
    const at =
      MOVES.map(({ across, down }) => ({
        x: best.x + across * width,
        y: best.y + down * height,
      })).find(free) ?? best;
    taken.push({ ...at, width, height });
    return {
      ...at,
      far: Math.hypot(x - at.x, y - at.y),
      turn: (Math.atan2(y - at.y, x - at.x) * 180) / Math.PI,
    };
  });
}

/** A word's element (`.mat-3d-tag`): the word in a box, over its line. */
export function tagElement(tag: ViewTag): HTMLElement {
  const element = document.createElement('span');
  element.className = 'mat-3d-tag';
  element.dataset.thing = tag.id;
  const word = document.createElement('span');
  word.textContent = tag.text;
  element.append(word);
  return element;
}

/** Puts each word where it goes as the camera now stands, or hides it. */
export function placeTags(
  tags: readonly {
    readonly element: HTMLElement;
    readonly tag: ViewTag;
    readonly top: Spot | null;
  }[],
  spot: (xMm: number, yMm: number) => Spot,
  view: Size,
): void {
  // All are shown, then all are measured, then all are moved: the browser lays them out once.
  for (const { element } of tags) element.hidden = false;
  const shown = tags.map(({ element, tag, top }) => ({
    element,
    wish: tagWish(
      tag,
      { width: element.offsetWidth, height: element.offsetHeight },
      top,
      spot,
      view,
    ),
  }));
  for (const { element, wish } of shown) element.hidden = !wish;
  const placed = shown.flatMap(({ element, wish }) => (wish ? [{ element, wish }] : []));
  tagPlaces(
    placed.map(({ wish }) => wish),
    view,
  ).forEach((place, k) => {
    const { element, wish } = placed[k]!;
    const { style } = element;
    style.left = `${place.x - wish.width / 2}px`;
    style.top = `${place.y - wish.height / 2}px`;
    style.setProperty('--far', `${place.far}px`);
    style.setProperty('--turn', `${place.turn}deg`);
  });
}
