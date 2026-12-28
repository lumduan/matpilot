/**
 * The race levels' small pictures (docs/adr/0040-race-levels.md), 48 by 40, drawn by us as SVG made
 * here from nothing but these lines: no files, no emoji. A box of the flow chart shows one; the
 * page's few messages are made of them too. `currentColor` is the words' colour beside them.
 */

/** A thing's parts that more than one picture has. The scenes (./scenes.ts) draw with some too. */
export const slice = (x: number, y: number, w: number, h: number, done: boolean): string =>
  `<path d="M${x - w / 2} ${y + h / 2}v${-h * 0.55}q${-w * 0.12} ${-h * 0.45} ${w * 0.2} ${-h * 0.45}h${w * 0.6}q${w * 0.32} 0 ${w * 0.2} ${h * 0.45}v${h * 0.55}z" fill="${done ? '#c98a3f' : '#f3d9a4'}" stroke="#8a5a22" stroke-width="2" stroke-linejoin="round"/>`;
export const flatSlice = (x: number, y: number, w: number, done: boolean): string =>
  `<rect x="${x - w / 2}" y="${y - 4}" width="${w}" height="9" rx="3.5" fill="${done ? '#d99a4e' : '#f3d9a4'}" stroke="#8a5a22" stroke-width="2"/>`;

const PAN =
  '<path d="M34 30h13" stroke="#2f3843" stroke-width="4.5" stroke-linecap="round"/><ellipse cx="20" cy="31" rx="17" ry="5.5" fill="#3c4550"/>';
const DISH =
  '<ellipse cx="24" cy="33" rx="20" ry="5.5" fill="#fff" stroke="#7c8894" stroke-width="1.6"/>';
const DOWN =
  '<path d="M24 2v10m-5-5 5 6 5-6" fill="none" stroke="#1f5fbf" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>';
const POT =
  '<path d="M5 20h38" stroke="#7c8894" stroke-width="4.5" stroke-linecap="round"/><path d="M9 16h30v13a4 4 0 0 1-4 4H13a4 4 0 0 1-4-4z" fill="#c9d3de" stroke="#5b6876" stroke-width="1.6"/>';
const friedEgg = (x: number, y: number) =>
  `<ellipse cx="${x}" cy="${y}" rx="12" ry="4" fill="#fff" stroke="#c9ced5"/><circle cx="${x}" cy="${y - 2}" r="4.2" fill="#f5a623"/>`;
const boiledEgg = (x: number, y: number) =>
  `<ellipse cx="${x}" cy="${y}" rx="5.5" ry="6.8" fill="#fff6ea" stroke="#b98f64" stroke-width="1.5"/>`;
const heat = (xs: readonly number[], y: number) =>
  `<path d="${xs.map((x) => `M${x} ${y}q2-2.5 0-5t0-5`).join('')}" fill="none" stroke="#7c8894" stroke-width="2" stroke-linecap="round"/>`;
const block = (x: number, colour: string) =>
  `<rect x="${x}" y="28" width="16" height="8" rx="2" fill="${colour}" stroke="#0004"/>`;
const machineHead = (colour: string) =>
  `<rect x="21" y="2" width="6" height="10" fill="#5a6675"/><rect x="11" y="11" width="26" height="9" rx="2.5" fill="${colour}"/>`;
const HAND =
  'M3 9V4.5a1.2 1.2 0 0 1 2.4 0V2.4a1.2 1.2 0 0 1 2.4 0v-.6a1.2 1.2 0 0 1 2.4 0v1.4a1.2 1.2 0 0 1 2.4 0V11c0 4-2 6-5 6-2.6 0-3.8-1.3-5-3.6L.8 10.6a1.2 1.2 0 0 1 2.2-1z';
const FACE =
  '<circle cx="18.5" cy="24" r="2" fill="#222"/><circle cx="29.5" cy="24" r="2" fill="#222"/>';

const RED = '#d9412f';
const BLUE = '#2f6fd0';
/** A slider of race 4 seen from the side, its front to the right (`way` 1) or the left (-1). */
export const slider = (x: number, y: number, colour: string, way: 1 | -1, size = 1): string =>
  `<g transform="translate(${x} ${y}) scale(${way * size} ${size})"><path d="M-10 5V-3q0-4 4-4h5l6 5q5 0 5 4v3z" fill="${colour}" stroke="#1b1f24" stroke-width="1.3" stroke-linejoin="round"/><path d="M-2-5v4h6z" fill="#dff0ff"/><circle cx="-5" cy="6" r="3" fill="#1b1f24"/><circle cx="5" cy="6" r="3" fill="#1b1f24"/></g>`;
/** The bridge's two halves, the one a slider takes in its colour. */
const halves = (taken: 'left' | 'right' | 'both' | null, colour: string) =>
  `<rect x="2" y="28" width="21" height="7" rx="1.5" fill="${taken === 'left' || taken === 'both' ? colour : '#fff'}" stroke="#4a5562" stroke-width="1.8"/><rect x="25" y="28" width="21" height="7" rx="1.5" fill="${taken === 'right' || taken === 'both' ? colour : '#fff'}" stroke="#4a5562" stroke-width="1.8"/><path d="M5 35v4M43 35v4" stroke="#4a5562" stroke-width="2.6" stroke-linecap="round"/>`;
const arrow = (d: string) =>
  `<path d="${d}" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>`;
const floorSign = (n: number) =>
  `<rect x="8" y="2" width="32" height="36" rx="4" fill="#5b6876"/><path d="M11 6h12v29H11zM25 6h12v29H25z" fill="#eef2f6"/><circle cx="24" cy="20" r="12.5" fill="#1b2736"/><text x="24" y="26.5" text-anchor="middle" font-size="19" font-weight="700" fill="#ffd84d" font-family="inherit">${n}</text>`;
const person = (x: number, colour: string, size = 1) =>
  `<g transform="translate(${x} 0) scale(${size})"><circle cx="0" cy="13" r="6.5" fill="#f0c27b" stroke="#8a5f22" stroke-width="1.2"/><path d="M-9 36v-7q0-7 9-7t9 7v7z" fill="${colour}" stroke="#1b1f24" stroke-width="1.2"/></g>`;

export const PICTURES = {
  // Race 1.
  pot: `${boiledEgg(24, 8)}<path d="M34 3v8m-3.5-3.5 3.5 4 3.5-4" fill="none" stroke="#1f5fbf" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>${POT}<path d="M12 21q4-2.5 8 0t8 0 8 0" fill="none" stroke="#5fa8e8" stroke-width="2.5"/>`,
  boil: `<path d="M17 5q2-2 0-4M31 5q2-2 0-4" fill="none" stroke="#7c8894" stroke-width="2" stroke-linecap="round"/>${boiledEgg(16, 14)}${boiledEgg(32, 14)}${boiledEgg(24, 12)}${POT}${[15, 24, 33].map((x) => `<path d="M${x} 33.5c3.5 2.5 3 6 0 6s-3.5-3.5 0-6z" fill="#ff6a1f"/>`).join('')}`,
  chop: '<rect x="3" y="31" width="42" height="6" rx="2" fill="#b07c45"/><path d="M5 26 29 18.5a5.3 5.3 0 0 1 0 11z" fill="#ee7f2d" stroke="#b9561a" stroke-width="1.3"/><path d="M34 24q6-6 9-5M34 24q6-1 10 1M34 24q5 3 8 6" stroke="#3f9a4e" stroke-width="2.6" fill="none" stroke-linecap="round"/><path d="M17 12h7v17l-7-4z" fill="#eef2f6" stroke="#5b6876" stroke-width="1.5"/><rect x="17" y="1" width="7" height="12" rx="2.5" fill="#3a3f47"/>',
  toast: `${PAN}${slice(20, 18, 24, 19, true)}<path d="M35 22a10 10 0 0 0-1-15m-1 6 .6-6.5 6 2" fill="none" stroke="#1f5fbf" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>`,
  meal: `${DISH}${boiledEgg(14, 27)}${flatSlice(29, 30, 20, true)}<path d="M21 26l9-6" stroke="#ee7f2d" stroke-width="4" stroke-linecap="round"/>`,

  // Race 2.
  stir: `${POT}<path d="M12 21q4-2.5 8 0t8 0 8 0" fill="none" stroke="#f28a2e" stroke-width="3"/><path d="M20 20 30 2" stroke="#8a5a22" stroke-width="4" stroke-linecap="round"/><path d="M13 11a11 5 0 0 1 9-5m17 5a11 5 0 0 1-13 4m4-3-4 3 4 3" fill="none" stroke="#1f5fbf" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>`,
  look: '<path d="M3 20Q24-2 45 20 24 42 3 20z" fill="#fff" stroke="#1b1f24" stroke-width="2.4" stroke-linejoin="round"/><circle cx="24" cy="20" r="9" fill="#2f6fd0"/><circle cx="24" cy="20" r="4" fill="#10151b"/><circle cx="27" cy="17" r="2" fill="#fff"/>',
  bell: '<path d="M9 31a15 17 0 0 1 30 0z" fill="#f7c531" stroke="#8a6200" stroke-width="2"/><rect x="5" y="31" width="38" height="6" rx="3" fill="#5a6675"/><path d="M24 14V9" stroke="#8a6200" stroke-width="4"/><circle cx="24" cy="8" r="3.5" fill="#d9412f" stroke="#7a1f15" stroke-width="1.4"/><path d="M7 14Q8 7 14 4M41 14Q40 7 34 4" fill="none" stroke="#1f5fbf" stroke-width="2.8" stroke-linecap="round"/>',
  guest: `${person(20, '#8d74dd')}<path d="M27 27h9" stroke="#f0c27b" stroke-width="4.5" stroke-linecap="round"/><path d="M34 38a7 8 0 0 1 14 0z" fill="#f7c531" stroke="#8a6200" stroke-width="1.6"/><circle cx="41" cy="28.5" r="2" fill="#d9412f"/>`,

  // Race 3.
  press: `${machineHead('#4d86d6')}<path d="M8 22v4m32-4v4" stroke="#4d86d6" stroke-width="2.5" stroke-linecap="round"/>${block(16, '#f4d583')}`,
  stamp: `${machineHead('#d85f7f')}<path d="M19 20h10v4H19z" fill="#7a2340"/>${block(16, '#f4d583')}<path d="m24 28.8 1 2.2 2.4.2-1.8 1.6.5 2.4-2.1-1.2-2.1 1.2.5-2.4-1.8-1.6 2.4-.2z" fill="#d85f7f"/>`,
  check: `<rect x="15" y="1" width="18" height="11" rx="3" fill="#7d63d1"/><path d="M19 12 11 28h26L29 12z" fill="#ffd84d" opacity=".75"/>${block(16, '#e0708d')}`,
  turn: '<ellipse cx="24" cy="25" rx="20" ry="9" fill="#a9b4c0" stroke="#5b6876" stroke-width="1.6"/><rect x="9" y="20" width="9" height="7" rx="1.5" fill="#f4d583"/><rect x="30" y="20" width="9" height="7" rx="1.5" fill="#e0708d"/><path d="M12 11c6-6 18-6 24 0m-1-7 1.5 7.5-7.5.5" fill="none" stroke="#1f5fbf" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>',

  // Race 4.
  redLeft: `${halves('left', RED)}${slider(12.5, 18, RED, 1, 1.15)}`,
  redRight: `${halves('right', RED)}${slider(35.5, 18, RED, 1, 1.15)}`,
  blueLeft: `${halves('left', BLUE)}${slider(12.5, 18, BLUE, -1, 1.15)}`,
  blueRight: `${halves('right', BLUE)}${slider(35.5, 18, BLUE, -1, 1.15)}`,
  redBack: `${halves(null, RED)}${slider(14, 18, RED, 1, 1.15)}${arrow('M40 6H28m4.5-4.5L27.5 6l4.5 4.5')}`,
  blueBack: `${halves(null, BLUE)}${slider(34, 18, BLUE, -1, 1.15)}${arrow('M8 6h12m-4.5-4.5L20.5 6 16 10.5')}`,
  redOver: `${halves('both', RED)}${slider(17, 18, RED, 1, 1.15)}${arrow('M33 18h11m-4.5-4.5L44.5 18 40 22.5')}`,
  blueOver: `${halves('both', BLUE)}${slider(31, 18, BLUE, -1, 1.15)}${arrow('M15 18H4m4.5-4.5L3.5 18 8 22.5')}`,
  sliders: `${halves(null, RED)}${slider(12, 18, RED, 1, 1)}${slider(36, 18, BLUE, -1, 1)}`,

  // Race 5.
  floor1: floorSign(1),
  floor2: floorSign(2),
  floor3: floorSign(3),
  floor4: floorSign(4),
  floor5: floorSign(5),
  lift: '<rect x="9" y="2" width="30" height="36" rx="3" fill="#5b6876"/><path d="M12 6h11v29H12zM25 6h11v29H25z" fill="#eef2f6"/><path d="M17.5 17v-6m-3 3 3-3.5 3 3.5M30.5 23v6m-3-3 3 3.5 3-3.5" fill="none" stroke="#1f5fbf" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>',
  // The two numbers of a wait: everybody's, and the last one's (with the beard they grew).
  everybody: `${person(9, '#97d6a3', 0.95)}${person(39, '#a9c8f5', 0.95)}${person(24, '#f4d583')}`,
  last: `${person(18, '#c7b8f0')}<path d="M12.5 14q5.5 3 11 0l-1.5 11-4 4-4-4z" fill="#fff" stroke="#7c8894" stroke-width="1.2" stroke-linejoin="round"/><circle cx="37" cy="13" r="8.5" fill="#fff" stroke="#1b1f24" stroke-width="2.4"/><path d="M37 8v5l3.5 2.5" fill="none" stroke="#1b1f24" stroke-width="2.2" stroke-linecap="round"/>`,

  // Race 6.
  bread: `${slice(24, 11, 24, 19, true)}<rect x="8" y="16" width="32" height="20" rx="6" fill="#d5dde6" stroke="#5b6876" stroke-width="1.6"/><rect x="39" y="22" width="6" height="5" rx="2" fill="#3a3f47"/>`,
  breadOn: `${DISH}${flatSlice(24, 28, 28, true)}${DOWN}`,
  egg: `${PAN}${friedEgg(20, 28)}${heat([13, 26], 18)}`,
  eggOn: `${DISH}${flatSlice(24, 30, 28, true)}${friedEgg(24, 23)}${DOWN}`,
  wait: '<path d="M12 3h24M12 37h24" stroke="#5b4630" stroke-width="4" stroke-linecap="round"/><path d="M15 5h18c0 9-7 11-7 15s7 6 7 15H15c0-9 7-11 7-15s-7-6-7-15z" fill="#fff" stroke="#5b6876" stroke-width="1.6"/><path d="M18.5 10h11c-1.5 4-4.5 5.5-5.5 8-1-2.5-4-4-5.5-8zM17 34c.5-5 5-7 7-9 2 2 6.5 4 7 9z" fill="#e0ac2e"/>',
  dinner: `${DISH}${flatSlice(24, 30, 28, true)}${friedEgg(24, 25)}${heat([18, 30], 15)}`,
  cold: '<g stroke="#2b8fd9" stroke-width="3" stroke-linecap="round"><path d="M24 3v34M9 11.5l30 17M39 11.5l-30 17"/><path d="m19 6 5 5 5-5M19 34l5-5 5 5" fill="none"/></g>',

  // What a plan has only one of, and the things every race has.
  hand: `<g transform="translate(9 1) scale(2)"><path d="${HAND}" fill="#ffe0b3" stroke="#1b1f24" stroke-width="1.1"/></g>`,
  plate:
    '<ellipse cx="24" cy="22" rx="21" ry="12" fill="#fff" stroke="#4a5562" stroke-width="2"/><ellipse cx="24" cy="21" rx="12" ry="6" fill="none" stroke="#a9b4c0" stroke-width="2"/>',
  bolt: '<path d="M28 1 11 23h11l-4 16 19-23H26z" fill="#ff8a1f" stroke="#8a3d00" stroke-width="1.6" stroke-linejoin="round"/>',
  me: `<circle cx="24" cy="22" r="15" fill="#f0c27b" stroke="#8a5f22" stroke-width="1.4"/><path d="M8.5 20C9 8 17 4 24 4s15 4 15.5 16c-6-1-9-4-11-7-4 4-12 7-20 7z" fill="#4a2f1b"/>${FACE}<path d="M19 30q5 4 10 0" fill="none" stroke="#222" stroke-width="2" stroke-linecap="round"/>`,
  ai: '<path d="M24 3v7" stroke="#5a6675" stroke-width="3"/><circle cx="24" cy="4" r="3.5" fill="#ff8a1f"/><rect x="7" y="10" width="34" height="26" rx="7" fill="#b9c7da" stroke="#4a5562" stroke-width="2"/><rect x="12" y="16" width="24" height="10" rx="5" fill="#1b2736"/><circle cx="19" cy="21" r="2.6" fill="#6fe3ff"/><circle cx="29" cy="21" r="2.6" fill="#6fe3ff"/><path d="M18 31h12" stroke="#4a5562" stroke-width="2.5" stroke-linecap="round"/>',
  flag: '<path d="M10 3v35" stroke="currentColor" stroke-width="3.5" stroke-linecap="round"/><path d="M12 5h28v20H12z" fill="#fff" stroke="#1b1f24" stroke-width="1.6"/><path d="M12 5h7v6.7h-7zM26 5h7v6.7h-7zM19 11.7h7v6.6h-7zM33 11.7h7v6.6h-7zM12 18.3h7V25h-7zM26 18.3h7V25h-7z" fill="#1b1f24"/>',
  cup: '<path d="M13 4h22v11c0 7-5 12-11 12S13 22 13 15z" fill="#f7c531" stroke="#8a6200" stroke-width="1.8"/><path d="M13 7H6c0 7 3 10 8 11M35 7h7c0 7-3 10-8 11" fill="none" stroke="#c99200" stroke-width="3"/><path d="M24 27v6m-8 4h16" stroke="#8a6200" stroke-width="4" stroke-linecap="round"/>',
  star: '<path d="m24 2 6 12.5 13.5 1.8-9.9 9.5 2.5 13.5L24 32.7 11.9 39.3l2.5-13.5-9.9-9.5L18 14.5z" fill="#f7c531" stroke="#8a6200" stroke-width="1.8" stroke-linejoin="round"/>',
  free: '<g fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"><path d="M8 20h13L8 35h13M27 6h11L27 18h11"/></g>',
  no: '<path d="M10 6l28 28M38 6 10 34" stroke="#d12c2c" stroke-width="7" stroke-linecap="round"/>',
  leave:
    '<path d="M10 6l28 28M38 6 10 34" stroke="currentColor" stroke-width="6" stroke-linecap="round"/>',
  yes: '<path d="m7 21 11 12L41 7" fill="none" stroke="#1d7a43" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>',
  side: '<g fill="currentColor"><rect x="4" y="6" width="17" height="28" rx="4"/><rect x="27" y="6" width="17" height="28" rx="4"/></g>',
  below:
    '<g fill="none" stroke="currentColor" stroke-width="3.5"><rect x="12" y="2" width="24" height="12" rx="3"/><rect x="12" y="26" width="24" height="12" rx="3"/><path d="M24 14v12"/></g>',
  tap: '<path d="M20 38c-5-5-9-10-9-13 2-2 5 0 7 2V8a3.2 3.2 0 0 1 6.4 0v11l9 2c3 .7 4 3 3.6 6L35 38z" fill="#fff" stroke="#1b1f24" stroke-width="2.2" stroke-linejoin="round"/>',
  lock: '<path d="M15 18v-5a9 9 0 0 1 18 0v5" fill="none" stroke="currentColor" stroke-width="4.5"/><rect x="9" y="17" width="30" height="21" rx="5" fill="currentColor"/>',
  bridge:
    '<path d="M2 30h44" stroke="#5a6675" stroke-width="4"/><path d="M14 6v32M34 6v32" stroke="#c2410c" stroke-width="4"/><path d="M2 24Q10 20 14 8q10 18 20 0 4 12 12 16" fill="none" stroke="#c2410c" stroke-width="2.6"/>',
  rocket:
    '<path d="M24 1c7 6 9 14 8 24H16C15 15 17 7 24 1z" fill="#eef2f6" stroke="#4a5562" stroke-width="2"/><circle cx="24" cy="13" r="4" fill="#4d86d6"/><path d="M16 18 9 28l7-2zM32 18l7 10-7-2z" fill="#d1495b"/><path d="M19 27h10l-5 12z" fill="#ff8a1f"/>',
  clock:
    '<circle cx="24" cy="20" r="16" fill="none" stroke="currentColor" stroke-width="4.5"/><path d="M24 10v11l7 5" fill="none" stroke="currentColor" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>',
  plan: '<g fill="none" stroke="currentColor" stroke-width="3.5"><rect x="16" y="3" width="16" height="10" rx="2.5"/><rect x="4" y="26" width="16" height="11" rx="2.5"/><rect x="28" y="26" width="16" height="11" rx="2.5"/><path d="M24 13v6M12 26v-6h24v6"/></g>',
  play: '<path d="M14 5v30l24-15z" fill="currentColor"/>',
  skip: '<path d="M7 6v28l18-14zM26 6v28l14-14z" fill="currentColor"/><path d="M42 6v28" stroke="currentColor" stroke-width="4"/>',
  next: '<path d="M6 20h32M26 7l13 13-13 13" fill="none" stroke="currentColor" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round"/>',
  undo: '<path d="M15 9 6 18l9 9M7 18h20a10 10 0 0 1 0 20h-6" fill="none" stroke="currentColor" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>',
} as const;

export type PictureName = keyof typeof PICTURES;

/** The small sign at a box's corner: it needs the hands, or the plate. */
export const SIGNS = {
  hands: {
    box: '0 0 16 18',
    width: 16,
    height: 18,
    svg: `<path d="${HAND}" fill="#fff" stroke="#1b1f24" stroke-width="1.3"/>`,
  },
  plate: {
    box: '0 0 20 12',
    width: 20,
    height: 12,
    svg: '<ellipse cx="10" cy="6" rx="9" ry="5" fill="#fff" stroke="#1b1f24" stroke-width="1.3"/><ellipse cx="10" cy="5.6" rx="5" ry="2.4" fill="none" stroke="#1b1f24"/>',
  },
} as const;
