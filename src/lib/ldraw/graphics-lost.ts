/** How long the graphics may be away with the page in front before they count as gone, ms. */
export const AWAY_MS = 2000;

/**
 * A phone or tablet short of memory takes a page's graphics away, often while another app is in
 * front, and mostly gives them back later. three.js then sets itself up again, but nothing draws
 * until something changes, so the view stayed empty: `onBack` is the moment to draw once. three.js
 * listens first (from its constructor), so it is ready by then.
 *
 * Some never come back: that canvas can draw nothing again, but a new one often can. `onGone` is
 * told once, after AWAY_MS with the page in front; behind another app they may still be on their way.
 *
 * Call what this gives when the view goes.
 */
export function watchGraphics(
  canvas: EventTarget,
  told: { readonly onBack: () => void; readonly onGone?: () => void },
  /** They are away already. */
  lost = false,
  page: EventTarget & { readonly hidden: boolean } = document,
): () => void {
  let away: ReturnType<typeof setTimeout> | undefined;
  const wait = () => {
    clearTimeout(away);
    if (!lost || page.hidden) return;
    away = setTimeout(() => {
      lost = false;
      told.onGone?.();
    }, AWAY_MS);
  };
  const onLost = () => {
    lost = true;
    wait();
  };
  const onRestored = () => {
    lost = false;
    clearTimeout(away);
    told.onBack();
  };
  canvas.addEventListener('webglcontextlost', onLost);
  canvas.addEventListener('webglcontextrestored', onRestored);
  page.addEventListener('visibilitychange', wait);
  wait();
  return () => {
    clearTimeout(away);
    canvas.removeEventListener('webglcontextlost', onLost);
    canvas.removeEventListener('webglcontextrestored', onRestored);
    page.removeEventListener('visibilitychange', wait);
  };
}
