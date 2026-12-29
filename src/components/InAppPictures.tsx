/**
 * The two drawings of ADR 0049, our own and no app's: no logo, no app's colours, no words in them.
 * Decoration: the words beside each say the same.
 */

/** A five-pointed star of radius 6 about (0, 0). */
const STAR = 'M0-6 1.6-2.2 5.7-1.9 2.6.8 3.5 4.9 0 2.7-3.5 4.9-2.6.8-5.7-1.9-1.6-2.2z';

/** An app's speech bubble with a star in it, and the star on its way to a browser's window. */
export function LeaveAppPicture() {
  return (
    <svg className="in-app-picture" viewBox="0 0 96 56" aria-hidden="true" focusable="false">
      <path
        className="in-app-line"
        d="M9 8h22a5 5 0 0 1 5 5v18a5 5 0 0 1-5 5H19l-7 8v-8H9a5 5 0 0 1-5-5V13a5 5 0 0 1 5-5z"
      />
      <path className="in-app-star" d={STAR} transform="translate(20 22.5)" />
      <path className="in-app-arrow" d="M42 24h10M48.5 19.5 53 24l-4.5 4.5" />
      <rect className="in-app-line" x="59" y="8" width="33" height="36" rx="4" />
      <path className="in-app-line" d="M59 17h33" />
      <path className="in-app-dots" d="M64 12.5h.01M68 12.5h.01M72 12.5h.01" />
      <path className="in-app-star" d={STAR} transform="translate(75.5 30.5)" />
    </svg>
  );
}

/**
 * Where to press: a phone with the three dots an app's own browser has at its right edge, at the
 * top in some and at the bottom in others, and the menu they open, with its line for the browser.
 */
export function AppMenuPicture() {
  return (
    <svg className="in-app-picture" viewBox="0 0 96 56" aria-hidden="true" focusable="false">
      <rect className="in-app-line" x="4" y="2" width="32" height="52" rx="5" />
      <path className="in-app-faint" d="M9 9h12M9 47h12M9 20h22M9 27h22M9 34h14" />
      <circle className="in-app-ring" cx="29.5" cy="9" r="5.5" />
      <circle className="in-app-ring" cx="29.5" cy="47" r="5.5" />
      <path
        className="in-app-dots"
        d="M27 9h.01M29.5 9h.01M32 9h.01M27 47h.01M29.5 47h.01M32 47h.01"
      />
      <path className="in-app-arrow" d="M42 28h9M47.5 23.5 52 28l-4.5 4.5" />
      <rect className="in-app-line" x="57" y="7" width="36" height="42" rx="4" />
      <path className="in-app-faint" d="M63 14.5h24M63 41.5h24" />
      <rect className="in-app-chosen" x="59.5" y="20" width="31" height="16" rx="3" />
      <g className="in-app-globe">
        <circle cx="68" cy="28" r="5" />
        <path d="M63 28h10M68 23c-1.6 1.5-2.2 3.2-2.2 5s.6 3.5 2.2 5M68 23c1.6 1.5 2.2 3.2 2.2 5s-.6 3.5-2.2 5" />
      </g>
      <path className="in-app-globe" d="M77 28h9" />
    </svg>
  );
}
