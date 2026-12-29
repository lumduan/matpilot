/**
 * Where a sign over a 3D view goes, the top or the bottom, so that it does not cover the robot
 * (a Learn level's Try again came down on the robot just where a child looks how near it came).
 * All in the view's own pixels, from its top-left corner.
 */
export interface ViewBox {
  readonly left: number;
  readonly right: number;
  readonly top: number;
  readonly bottom: number;
}

/** Between the sign and the view's edge, and at least between the sign and what it leaves free. */
const GAP = 12;

const apart = (a: ViewBox, b: ViewBox) =>
  a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top;

/**
 * `sign` is centred at the view's top or bottom edge. The top, its usual place, unless the robot
 * is there and the bottom leaves it free; `keepFree`: what else is at the bottom (the hub's own
 * lights, which a program may have been about).
 */
export function signSide(
  view: { readonly width: number; readonly height: number },
  sign: { readonly width: number; readonly height: number },
  robot: ViewBox | null,
  keepFree: ViewBox | null = null,
): 'top' | 'bottom' {
  if (!robot) return 'top';
  const left = (view.width - sign.width) / 2;
  const at = (top: number): ViewBox => ({
    left,
    right: left + sign.width,
    top,
    bottom: top + sign.height,
  });
  const top = at(GAP);
  const bottom = at(view.height - GAP - sign.height);
  if (apart(top, robot)) return 'top';
  if (keepFree && !apart(bottom, keepFree)) return 'top';
  return apart(bottom, robot) ? 'bottom' : 'top';
}
