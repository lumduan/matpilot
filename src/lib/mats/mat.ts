/**
 * A mat (ADR 0016, step 7b): a picture at real size, in millimetres, with the areas a user marks
 * on it and where the robot stands. Drawn from a PDF (its real size comes from the file) or from
 * a picture (its size typed in). The picture itself is kept in this browser (./store.ts); this is
 * the part that describes it.
 *
 * MAT frame (ADR 0016, section 2, from lumduan/wro-2026): the origin at the mat's bottom-left
 * corner, +x right, +y up, headings in degrees from +x, counter-clockwise positive.
 */
import type { WordKey } from '../i18n/words';
import { say, type Said } from '../learn/said';
import type { Solid, SolidShape } from '../physics/world';
import { paletteHex, readPaletteColour, type PaletteColour } from '../palette';
import { MAX_MAT_LINES, readLine, type MatLine } from './lines';

/**
 * Something that went wrong with a mat, said in any language (ADR 0029): `message` is the
 * English, `said` the sentence a page says in the language it shows.
 */
export class MatError extends Error {
  readonly said: Said;
  constructor(said: Said) {
    super(say(said));
    this.said = said;
  }
}

export const MAT_FILE_FORMAT = 'matpilot-mat';
/**
 * 2 (2026-11-30, ADR 0020 step 13a): a solid object has a shape, a height and a weight. An area's
 * colour (2026-12-30) needed no new number: a reader that does not know it leaves it out and opens
 * the mat, where a greater number would make it refuse the file.
 */
export const MAT_FILE_VERSION = 2;
export const MAT_FILE_EXTENSION = '.matpilot-mat.json';
export const MAT_NAME_MAX_LENGTH = 60;
export const DEFAULT_MAT_NAME = 'My mat';

/** A mat this size or smaller in either direction is refused as a typo. */
export const MAT_MIN_MM = 50;
export const MAT_MAX_MM = 10_000;

/**
 * `object`: something solid standing on the mat (a box, a wall): the distance sensor sees it and
 * a touch sensor presses against it (../sim/sensors.ts). With physics (ADR 0020, step 13a) it is
 * solid for the robot too: a fixed one, or one with no weight, stops it; a weighed one it pushes.
 * Without physics, the robot drives through it.
 */
export type AreaKind = 'start' | 'target' | 'avoid' | 'object' | 'other';

export const AREA_KINDS: readonly { readonly value: AreaKind; readonly label: string }[] = [
  { value: 'start', label: 'Start area' },
  { value: 'target', label: 'Target' },
  { value: 'avoid', label: 'Keep out' },
  { value: 'object', label: 'Solid object' },
  { value: 'other', label: 'Other' },
];

/** A rectangle on the mat, square to its edges: (x, y) is its bottom-left corner. */
export interface MatArea {
  readonly id: string;
  readonly name: string;
  readonly kind: AreaKind;
  readonly xMm: number;
  readonly yMm: number;
  readonly widthMm: number;
  readonly heightMm: number;
  /** A solid object's shape, height and weight (ADR 0020, step 13a); absent: `DEFAULT_SOLID`. */
  readonly solid?: AreaSolid;
  /**
   * The colour chosen for it, by name (../palette.ts); absent: the colour the mat has there
   * (./area-colour.ts). Keep out is the red and white sign whatever is kept here.
   */
  readonly colour?: PaletteColour;
}

/** What a solid object is: the rectangle is what it covers on the mat. */
export interface AreaSolid {
  /** A cylinder or a ball fills the rectangle's shorter side. */
  readonly shape: SolidShape;
  readonly heightMm: number;
  /** From a kitchen scale (D6); `null`: not weighed, and the robot cannot move it. */
  readonly massG: number | null;
  /** The robot cannot move it, whatever it weighs (a wall piece, a model screwed down). */
  readonly fixed: boolean;
}

export const SOLID_SHAPES: readonly { readonly value: SolidShape; readonly label: string }[] = [
  { value: 'box', label: 'Box' },
  { value: 'cylinder', label: 'Cylinder' },
  { value: 'ball', label: 'Ball' },
];
/**
 * A new object, or one marked before step 13a: a box 50 mm high, not weighed, so the robot cannot
 * move it (as solid as it was for the sensors). Typing a weight lets the robot push it.
 */
export const DEFAULT_SOLID: AreaSolid = { shape: 'box', heightMm: 50, massG: null, fixed: false };
export const SOLID_HEIGHT_MM = { min: 1, max: 1000 } as const;
export const SOLID_MASS_G = { min: 1, max: 100_000 } as const;

export const areaSolid = (area: MatArea): AreaSolid => area.solid ?? DEFAULT_SOLID;

/** The mat's solid objects, for a run with physics (../physics/world.ts). */
export function solidsOfMat(mat: Mat): Solid[] {
  return mat.areas
    .filter((area) => area.kind === 'object')
    .map((area) => {
      const solid = areaSolid(area);
      const round = solid.shape !== 'box';
      return {
        id: area.id,
        name: area.name || 'Object',
        shape: solid.shape,
        xMm: area.xMm + area.widthMm / 2,
        yMm: area.yMm + area.heightMm / 2,
        turnDeg: 0,
        lengthMm: round ? Math.min(area.widthMm, area.heightMm) : area.widthMm,
        widthMm: round ? Math.min(area.widthMm, area.heightMm) : area.heightMm,
        heightMm: solid.shape === 'ball' ? Math.min(area.widthMm, area.heightMm) : solid.heightMm,
        massG: solid.massG,
        fixed: solid.fixed,
      };
    });
}

/** The colour an area is drawn in when one was chosen: Keep out has its own red. */
export const shownColour = ({ kind, colour }: MatArea): PaletteColour | undefined =>
  kind === 'avoid' ? undefined : colour;

/** The colours chosen for its solid objects, by the area's id, for the 3D view: `0xrrggbb`. */
export function solidColours(mat: Mat): Readonly<Record<string, number>> {
  const colours: Record<string, number> = {};
  for (const { id, kind, colour } of mat.areas) {
    if (kind === 'object' && colour) colours[id] = parseInt(paletteHex(colour).slice(1), 16);
  }
  return colours;
}

/** Where the robot stands: the point between its drive wheels, and where its front points. */
export interface MatPlacement {
  readonly robotId: string | null;
  readonly xMm: number;
  readonly yMm: number;
  readonly headingDeg: number;
}

export interface MatSource {
  readonly kind: 'pdf' | 'image';
  readonly fileName: string;
  /** The PDF page, from 1. */
  readonly page: number;
  readonly pageCount: number;
  /** Where the size came from: the PDF's trim box, its visible page, or typed in. */
  readonly sizeFrom: 'trim' | 'page' | 'typed';
}

export interface Mat {
  readonly id: string;
  readonly name: string;
  readonly widthMm: number;
  readonly heightMm: number;
  readonly source: MatSource;
  /** A rules profile (../robots/rules.ts), or `null`. */
  readonly rulesId: string | null;
  readonly areas: readonly MatArea[];
  readonly placement: MatPlacement | null;
  /**
   * Lines the robot's colour sensor looks for (ADR 0021, ./lines.ts). Optional in files: older
   * mats have none.
   */
  readonly lines: readonly MatLine[];
  /** The line the Path tab's moves look for; `null`: the first, or a black line if none. */
  readonly lineId: string | null;
  /**
   * The mat lies against walls, as on a competition table (ADR 0021): they stop the robot in a
   * run, the distance and touch sensors find them, and the robot squares up on them. Off for a
   * practice mat on the floor. Optional in files: older mats have walls.
   */
  readonly walls: boolean;
}

export const newMatId = () =>
  `m-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
export const newAreaId = () =>
  `a-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

/** A mat's name made safe for a file name, like a program's. */
export function cleanMatName(name: string): string {
  return Array.from(
    name
      .replace(/[\u0000-\u001f\u007f/\\:*?"<>|]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .replace(/^\.+/, '')
      .trim(),
  )
    .slice(0, MAT_NAME_MAX_LENGTH)
    .join('')
    .trim();
}

/** `WRO-2026-GameMat.pdf` → `WRO-2026-GameMat`. */
export const matNameFromFileName = (fileName: string) =>
  cleanMatName(
    fileName
      .split(/[/\\]/)
      .pop()!
      .replace(/\.[^.]*$/, ''),
  ) || DEFAULT_MAT_NAME;

export const matFileName = (name: string) =>
  `${cleanMatName(name) || DEFAULT_MAT_NAME}${MAT_FILE_EXTENSION}`;

export const validMatSize = (mm: number) =>
  Number.isFinite(mm) && mm >= MAT_MIN_MM && mm <= MAT_MAX_MM;

// --- Reading and writing --------------------------------------------------------------------

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const num = (value: unknown, fallback: number) =>
  typeof value === 'number' && Number.isFinite(value) ? value : fallback;

function readSolid(value: unknown): AreaSolid | undefined {
  if (!isObject(value)) return undefined;
  const height = num(value.heightMm, DEFAULT_SOLID.heightMm);
  const mass = typeof value.massG === 'number' && Number.isFinite(value.massG) ? value.massG : null;
  return {
    shape: SOLID_SHAPES.some((each) => each.value === value.shape)
      ? (value.shape as SolidShape)
      : 'box',
    heightMm: Math.min(SOLID_HEIGHT_MM.max, Math.max(SOLID_HEIGHT_MM.min, height)),
    massG: mass === null ? null : Math.min(SOLID_MASS_G.max, Math.max(SOLID_MASS_G.min, mass)),
    fixed: value.fixed === true,
  };
}

function readArea(value: unknown): MatArea | null {
  if (!isObject(value)) return null;
  const width = num(value.widthMm, 0);
  const height = num(value.heightMm, 0);
  if (width <= 0 || height <= 0) return null;
  const solid = value.kind === 'object' ? readSolid(value.solid) : undefined;
  // One of the palette's names, or none: a colour's code, or anything else, is dropped.
  const colour = readPaletteColour(value.colour);
  return {
    ...(solid ? { solid } : {}),
    ...(colour ? { colour } : {}),
    id: typeof value.id === 'string' && value.id !== '' ? value.id.slice(0, 64) : newAreaId(),
    name: typeof value.name === 'string' ? value.name.slice(0, 40) : '',
    kind: AREA_KINDS.some((each) => each.value === value.kind) ? (value.kind as AreaKind) : 'other',
    xMm: num(value.xMm, 0),
    yMm: num(value.yMm, 0),
    widthMm: width,
    heightMm: height,
  };
}

/** A mat from stored or loaded data; `null` when it is not one. */
export function readMat(value: unknown): Mat | null {
  if (!isObject(value) || !isObject(value.source)) return null;
  const width = num(value.widthMm, NaN);
  const height = num(value.heightMm, NaN);
  if (!validMatSize(width) || !validMatSize(height)) return null;
  const source = value.source;
  const placement = isObject(value.placement)
    ? {
        robotId: typeof value.placement.robotId === 'string' ? value.placement.robotId : null,
        xMm: num(value.placement.xMm, width / 2),
        yMm: num(value.placement.yMm, height / 2),
        headingDeg: num(value.placement.headingDeg, 0),
      }
    : null;
  return {
    id: typeof value.id === 'string' && value.id !== '' ? value.id.slice(0, 64) : newMatId(),
    name:
      typeof value.name === 'string'
        ? cleanMatName(value.name) || DEFAULT_MAT_NAME
        : DEFAULT_MAT_NAME,
    widthMm: width,
    heightMm: height,
    source: {
      kind: source.kind === 'image' ? 'image' : 'pdf',
      fileName: typeof source.fileName === 'string' ? source.fileName.slice(0, 200) : '',
      page: Math.max(1, Math.round(num(source.page, 1))),
      pageCount: Math.max(1, Math.round(num(source.pageCount, 1))),
      sizeFrom:
        source.sizeFrom === 'trim' || source.sizeFrom === 'typed' ? source.sizeFrom : 'page',
    },
    rulesId: typeof value.rulesId === 'string' ? value.rulesId : null,
    areas: Array.isArray(value.areas)
      ? (value.areas as unknown[])
          .map(readArea)
          .filter((area): area is MatArea => area !== null)
          .slice(0, 50)
      : [],
    placement,
    lines: Array.isArray(value.lines)
      ? (value.lines as unknown[])
          .map(readLine)
          .filter((line): line is MatLine => line !== null)
          .slice(0, MAX_MAT_LINES)
      : [],
    lineId: typeof value.lineId === 'string' ? value.lineId : null,
    walls: value.walls !== false,
  };
}

/** The line the Path tab's moves look for (the chosen one, or the first); `null` if none. */
export function chosenLine(mat: Mat): MatLine | null {
  return mat.lines.find((line) => line.id === mat.lineId) ?? mat.lines[0] ?? null;
}

/** The mat as plain data, for storage and files. */
export function matData(mat: Mat): Record<string, unknown> {
  return {
    id: mat.id,
    name: mat.name,
    widthMm: mat.widthMm,
    heightMm: mat.heightMm,
    source: { ...mat.source },
    rulesId: mat.rulesId,
    areas: mat.areas.map((area) => ({
      ...area,
      ...(area.solid ? { solid: { ...area.solid } } : {}),
    })),
    placement: mat.placement ? { ...mat.placement } : null,
    lines: mat.lines.map((line) => ({
      ...line,
      lineRgb: [...line.lineRgb],
      matRgb: [...line.matRgb],
      estimate: { ...line.estimate },
      readings: line.readings.map((reading) => ({ ...reading })),
    })),
    lineId: mat.lineId,
    walls: mat.walls,
  };
}

/**
 * A mat file: the description and the file it was drawn from (the PDF or the picture), so it can
 * be drawn again on another computer. The file can be large: a WRO mat PDF is about 9 MB.
 */
export function serializeMatFile(mat: Mat, sourceBase64: string, mediaType: string): string {
  return `${JSON.stringify({
    format: MAT_FILE_FORMAT,
    version: MAT_FILE_VERSION,
    mat: matData(mat),
    source: { mediaType, base64: sourceBase64 },
  })}\n`;
}

export type ParsedMatFile =
  | { readonly ok: true; readonly mat: Mat; readonly mediaType: string; readonly base64: string }
  /** `message` in English, `said` in any language (ADR 0029). */
  | { readonly ok: false; readonly message: string; readonly said: Said };

const unread = (key: WordKey): ParsedMatFile => ({
  ok: false,
  message: say({ key }),
  said: { key },
});

export function parseMatFile(text: string): ParsedMatFile {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return unread('mats.file.notJson');
  }
  if (!isObject(data) || data.format !== MAT_FILE_FORMAT) {
    return unread('mats.file.notMat');
  }
  if (typeof data.version !== 'number' || data.version > MAT_FILE_VERSION) {
    return unread('mats.file.newer');
  }
  const mat = readMat(data.mat);
  const source = isObject(data.source) ? data.source : null;
  if (
    !mat ||
    !source ||
    typeof source.base64 !== 'string' ||
    typeof source.mediaType !== 'string'
  ) {
    return unread('mats.file.damaged');
  }
  return { ok: true, mat, mediaType: source.mediaType, base64: source.base64 };
}
