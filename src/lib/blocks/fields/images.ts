/**
 * Small pictures for the simple blocks: category icons, direction arrows and colour swatches.
 * MatPilot's own drawings, as SVG `data:` URIs (the Content Security Policy allows `data:`
 * images). White strokes, because they sit on the coloured blocks and the coloured menus.
 *
 * What one can hold in one's hand, a motor, a sensor and the hub, is a picture of the real part
 * instead (the maintainer's ask of 2026-12-30): `PART_PICTURES`, files of this site drawn from the
 * LDraw library by scripts/part-pictures/.
 */

/** What every picture's lines are drawn with. */
const PEN =
  'fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"';

const svg = (body: string, size = 24) =>
  `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24" ${PEN}>${body}</svg>`,
  )}`;

export interface Picture {
  readonly src: string;
  readonly width: number;
  readonly height: number;
  readonly alt: string;
  /** A colour's circle: the colour's value (`namedSwatch` writes its name beside it). */
  readonly swatch?: string;
}

const picture = (src: string, alt: string, size = 24): Picture => ({
  src,
  width: size,
  height: size,
  alt,
});

/** One per category, at the start of each simple block. */
export const ICONS = {
  movement: svg(
    '<rect x="7" y="4" width="10" height="16" rx="2.5"/><path d="M4 8v8M20 8v8"/><path d="M10 9.5 12 7.5l2 2"/>',
  ),
  sound: svg(
    '<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/>',
  ),
  function: svg(
    '<rect x="3.5" y="4" width="8" height="6" rx="1.5"/><rect x="12.5" y="14" width="8" height="6" rx="1.5"/><path d="M7.5 10v4.5a2.5 2.5 0 0 0 2.5 2.5h2.5"/>',
  ),
  /** A globe: a shared variable, which every tab can use. */
  shared: svg(
    '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.4 2.4 3.6 5.2 3.6 8.5s-1.2 6.1-3.6 8.5M12 3.5C9.6 5.9 8.4 8.7 8.4 12s1.2 6.1 3.6 8.5"/>',
  ),
  controller: svg(
    '<path d="M7.5 6.5h9a5 5 0 0 1 4.8 6.4l-1.1 4a2.4 2.4 0 0 1-4.1.9l-1.8-2.3h-4.6l-1.8 2.3a2.4 2.4 0 0 1-4.1-.9l-1.1-4a5 5 0 0 1 4.8-6.4z"/><path d="M7.5 9.5v3.5M5.8 11.2h3.5"/><path d="M15.5 10h.01M17.5 12.3h.01" stroke-width="2.6"/>',
  ),
  /** A compass: where the robot is, the "Where am I" blocks (ADR 0027). */
  compass: svg(
    '<circle cx="12" cy="12" r="9"/><path d="M15.5 8.5 13.4 13.4 8.5 15.5 10.6 10.6z"/>',
  ),
  /** Three things under each other, each with its dot: a list (ADR 0041). */
  list: svg(
    '<path d="M9.5 6h10M9.5 12h10M9.5 18h10"/><path d="M4.8 6h.01M4.8 12h.01M4.8 18h.01" stroke-width="3.4"/>',
  ),
  /** Radio waves from a mast: a message to or from the other robot (ADR 0026). */
  radio: svg(
    '<path d="M12 12.5v8"/><circle cx="12" cy="10.5" r="1.6"/><path d="M8.6 7.1a4.8 4.8 0 0 0 0 6.8M15.4 7.1a4.8 4.8 0 0 1 0 6.8M5.8 4.3a8.8 8.8 0 0 0 0 12.4M18.2 4.3a8.8 8.8 0 0 1 0 12.4"/>',
  ),
} as const;

const part = (name: string, width: number, height: number) => ({
  src: `/parts/${name}.webp`,
  width,
  height,
});

/** The real parts, at the size they have on a block. */
export const PART_PICTURES = {
  motor: part('motor', 34, 34),
  light: part('hub-smile', 31, 34),
  colour: part('colour', 34, 34),
  distance: part('distance', 50, 30),
  touch: part('touch', 42, 32),
} as const;

/** A simple block's first picture: the part it is about, or its category's icon. */
export function icon(name: keyof typeof ICONS | keyof typeof PART_PICTURES) {
  const picture =
    name in PART_PICTURES
      ? PART_PICTURES[name as keyof typeof PART_PICTURES]
      : { src: ICONS[name as keyof typeof ICONS], width: 24, height: 24 };
  return { type: 'field_image', ...picture, alt: '' };
}

/** Forward and backward, for the movement blocks. */
export const FORWARD = picture(svg('<path d="M12 19.5V5M6 10.5 12 4.5l6 6"/>', 20), 'forward', 20);
export const BACKWARD = picture(svg('<path d="M12 4.5V19M6 13.5l6 6 6-6"/>', 20), 'backward', 20);

/** Clockwise and counterclockwise, seen from the motor's face. */
export const CLOCKWISE = picture(
  svg('<path d="M19 12a7 7 0 1 1-2.6-5.5"/><path d="M16.8 2.8l-.4 3.7 3.7.4"/>', 20),
  'clockwise',
  20,
);
export const COUNTERCLOCKWISE = picture(
  svg('<path d="M5 12a7 7 0 1 0 2.6-5.5"/><path d="M7.2 2.8l.4 3.7-3.7.4"/>', 20),
  'counterclockwise',
  20,
);

/** Swatch colours, close to what the hub light and the sensor show. */
export const SWATCH_COLOURS: Readonly<Record<string, string>> = {
  RED: '#e53935',
  ORANGE: '#fb8c00',
  YELLOW: '#fdd835',
  GREEN: '#43a047',
  CYAN: '#26c6da',
  BLUE: '#1e88e5',
  VIOLET: '#8e24aa',
  MAGENTA: '#d81b60',
  WHITE: '#ffffff',
};

const swatchBody = (value: string) => {
  const fill = SWATCH_COLOURS[value];
  return fill
    ? `<circle cx="12" cy="12" r="8" fill="${fill}" stroke="#fff" stroke-width="2"/>`
    : '<circle cx="12" cy="12" r="8" stroke="#fff" stroke-width="2" stroke-dasharray="3 2.4"/><path d="M7 17 17 7"/>';
};

/** A colour swatch for an image dropdown; "no colour" is a crossed-out circle. */
export function swatch(value: string, label: string): Picture {
  return { ...picture(svg(swatchBody(value), 22), label, 22), swatch: value };
}

/** The colours' names on the circles: the blocks' own size of letters, 12 pt. */
const NAME_FONT = '600 16px system-ui, sans-serif';

/** How wide a name is in the browser's own letters; where nothing can measure it, a guess. */
function nameWidth(name: string): number {
  if (typeof document !== 'undefined') {
    const context = document.createElement('canvas').getContext('2d');
    if (context) {
      context.font = NAME_FONT;
      return context.measureText(name).width;
    }
  }
  // Without the marks above and below Thai letters, which take no room of their own.
  return name.replace(/\p{Mn}/gu, '').length * 9.5;
}

/**
 * The circle with its colour's name beside it, in the words the block speaks (ADR 0052): for
 * somebody who cannot tell the circles apart. The name is the picture's own `alt`.
 */
export function namedSwatch(of: Picture): Picture {
  if (of.swatch === undefined) return of;
  const width = Math.ceil(26 + nameWidth(of.alt) + 4);
  const src = `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="22" viewBox="0 0 ${width} 22"><g transform="scale(${22 / 24})" ${PEN}>${swatchBody(of.swatch)}</g><text x="26" y="16.6" font-family="system-ui, sans-serif" font-size="16" font-weight="600" fill="#fff">${escapeXml(of.alt)}</text></svg>`,
  )}`;
  return { ...of, src, width };
}

/** The face buttons in the colours printed on the controller; the others grey. */
const BUTTON_FILLS: Readonly<Record<string, string>> = {
  A: '#2e9e44',
  B: '#d83b3b',
  X: '#2f6fd6',
  Y: '#e2ad00',
};

const escapeXml = (text: string) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/**
 * A controller button for an image dropdown: A, B, X and Y as coloured circles with their letter;
 * other buttons as a grey key with a short label, or an arrow for the D-pad.
 */
export function controllerButton(python: string, label: string): Picture {
  const fill = BUTTON_FILLS[python];
  if (fill) {
    const body = `<circle cx="12" cy="12" r="9" fill="${fill}" stroke="#fff" stroke-width="1.6"/><text x="12" y="16.4" text-anchor="middle" font-family="system-ui, sans-serif" font-size="12.5" font-weight="700" fill="#fff" stroke="none">${python}</text>`;
    return picture(svg(body, 24), label, 24);
  }
  const arrows: Record<string, string> = {
    UP: 'M12 6.5 7.5 12h9z',
    DOWN: 'M12 17.5 7.5 12h9z',
    LEFT: 'M6.5 12 12 7.5v9z',
    RIGHT: 'M17.5 12 12 7.5v9z',
  };
  const arrow = arrows[python];
  if (arrow) {
    const body = `<rect x="2.5" y="2.5" width="19" height="19" rx="5" fill="#5f6b78" stroke="#fff" stroke-width="1.6"/><path d="${arrow}" fill="#fff" stroke="none"/>`;
    return picture(svg(body, 24), label, 24);
  }
  const short =
    python === 'LJ' ? 'LS' : python === 'RJ' ? 'RS' : python === 'VIEW' ? 'View' : python;
  const width = Math.max(24, 9 + short.length * 7.5);
  const src = `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="24" viewBox="0 0 ${width} 24"><rect x="1" y="2.5" width="${width - 2}" height="19" rx="6" fill="#5f6b78" stroke="#fff" stroke-width="1.6"/><text x="${width / 2}" y="16.2" text-anchor="middle" font-family="system-ui, sans-serif" font-size="11.5" font-weight="700" fill="#fff">${escapeXml(short)}</text></svg>`,
  )}`;
  return { src, width, height: 24, alt: label };
}
