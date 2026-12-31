/**
 * The areas drawn on a mat as a picture that lies on it, for the view of a run in 3D: the same
 * outlines, colours and names as the view from above has (../../components/mats/MatView.tsx;
 * globals.css `.mat-area`), with nothing painted between them. Until 2026-12-31 the areas
 * a child had drawn and coloured were not in 3D: only the mat's own picture was.
 *
 * It is for the eye alone: the colour sensor reads the mat's own picture, as before. Objects are
 * not on it: the 3D view builds them (`solidsOfMat`). In the browser only.
 */
import { paletteHex } from '../palette';
import { shownColour, type AreaKind, type Mat, type MatArea } from './mat';

/** The picture's longer side at most, pixels: as the 3D view's floor. */
const MOST_PX = 2048;
/** And its pixels to a millimetre at most: a small mat needs no more to be sharp. */
const MOST_PER_MM = 4;

/** How an area is drawn: its outline, and how much of a colour lies on it. */
export interface AreaLook {
  readonly line: string;
  readonly fill: string;
  readonly fillShare: number;
  /** A chosen colour has a dark edge under its outline: a pale one is seen on a white mat too. */
  readonly edged: boolean;
}

/** An area's outline and tint until a colour is chosen, as globals.css has them (`.mat-area`). */
export const KIND_LOOKS: Readonly<Record<AreaKind, Pick<AreaLook, 'line' | 'fill' | 'fillShare'>>> =
  {
    start: { line: '#1d8c46', fill: '#1d8c46', fillShare: 0.12 },
    target: { line: '#1f5fbf', fill: '#1f5fbf', fillShare: 0.08 },
    avoid: { line: '#c82828', fill: '#c82828', fillShare: 0.12 },
    object: { line: '#6e461e', fill: '#6e461e', fillShare: 0.38 },
    other: { line: '#1f5fbf', fill: '#1f5fbf', fillShare: 0.08 },
  };

export function areaLook(area: MatArea): AreaLook {
  const colour = shownColour(area);
  if (!colour) return { ...KIND_LOOKS[area.kind], edged: false };
  const hex = paletteHex(colour);
  return { line: hex, fill: hex, fillShare: 0.2, edged: true };
}

/** How thick the outlines are and how tall the names, mm, on a mat this long. */
export function areaSizes(mat: Pick<Mat, 'widthMm' | 'heightMm'>) {
  const long = Math.max(mat.widthMm, mat.heightMm);
  const between = (low: number, value: number, high: number) =>
    Math.min(high, Math.max(low, value));
  return { lineMm: between(1.5, long / 250, 8), nameMm: between(8, long / 42, 50) };
}

/** The mat's areas that lie flat on it: all but its objects, which stand on it. */
export const flatAreas = (mat: Pick<Mat, 'areas'>): readonly MatArea[] =>
  mat.areas.filter((area) => area.kind !== 'object');

/** The areas of a mat on a canvas as large as the mat, clear between them; `null` without any. */
export function areasPicture(mat: Mat, kindName: (kind: AreaKind) => string) {
  const areas = flatAreas(mat);
  if (areas.length === 0) return null;
  const perMm = Math.min(MOST_PER_MM, MOST_PX / Math.max(mat.widthMm, mat.heightMm));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(mat.widthMm * perMm));
  canvas.height = Math.max(1, Math.round(mat.heightMm * perMm));
  const context = canvas.getContext('2d');
  if (!context) return null;
  const { lineMm, nameMm } = areaSizes(mat);
  const line = lineMm * perMm;
  for (const area of areas) {
    const look = areaLook(area);
    // The outline inside the area, so that one at the mat's edge is whole.
    const box = [
      area.xMm * perMm + line / 2,
      (mat.heightMm - area.yMm - area.heightMm) * perMm + line / 2,
      Math.max(0, area.widthMm * perMm - line),
      Math.max(0, area.heightMm * perMm - line),
    ] as const;
    context.globalAlpha = look.fillShare;
    context.fillStyle = look.fill;
    context.fillRect(...box);
    context.globalAlpha = 1;
    if (look.edged) {
      context.setLineDash([]);
      context.lineWidth = line * 1.8;
      context.strokeStyle = 'rgba(27, 31, 36, 0.6)';
      context.strokeRect(...box);
    }
    context.setLineDash([line * 4, line * 2.5]);
    context.lineWidth = line;
    context.strokeStyle = look.line;
    context.strokeRect(...box);
  }
  // The names after every outline, dark with a white edge, in each area's top-left corner.
  context.setLineDash([]);
  context.lineJoin = 'round';
  context.textBaseline = 'top';
  for (const area of areas) {
    const name = area.name || kindName(area.kind);
    const room = area.widthMm * perMm - line * 4;
    let size = Math.min(nameMm, area.heightMm * 0.6) * perMm;
    context.font = nameFont(size);
    size *= Math.min(1, Math.max(0.6, room / Math.max(1, context.measureText(name).width)));
    context.font = nameFont(size);
    const x = area.xMm * perMm + line * 2;
    const y = (mat.heightMm - area.yMm - area.heightMm) * perMm + line * 2;
    context.lineWidth = size * 0.22;
    context.strokeStyle = '#ffffff';
    context.strokeText(name, x, y);
    context.fillStyle = '#111111';
    context.fillText(name, x, y);
  }
  return canvas;
}

const nameFont = (size: number) => `700 ${size}px system-ui, sans-serif`;
