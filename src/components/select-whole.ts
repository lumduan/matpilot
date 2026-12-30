/**
 * What a box holds is selected as the box is gone into, so typing puts the new in its place. Safari
 * puts the caret back where the press ends (seen in WebKit, 2026-12-30: 81 typed over 70 gave 7081),
 * so the end of that press selects once more. A later press, or one after a key, places the caret.
 */
export function selectWhole(box: HTMLInputElement) {
  const over = new AbortController();
  const { signal } = over;
  box.select();
  box.addEventListener(
    'mouseup',
    (event) => {
      event.preventDefault();
      box.select();
      over.abort();
    },
    { signal },
  );
  box.addEventListener('keydown', () => over.abort(), { signal });
  box.addEventListener('blur', () => over.abort(), { signal });
}
