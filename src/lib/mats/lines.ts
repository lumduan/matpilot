/**
 * Lines on a mat (ADR 0021, section 2): the lines a robot's colour sensor looks for, each with the
 * two readings the program uses (on the line, and on the mat beside it, in %).
 *
 * - A line is picked on the mat's picture. Its readings are then an ESTIMATE, worked out from the
 *   picture by the simulated sensor's rules (../sim/sensors.ts, where the estimate is described):
 *   what a real sensor reads depends on the print, the room's light and the sensor's height.
 * - Readings measured on the real mat with the hub's live values replace the estimate, one set
 *   per robot (ADR 0021, D4), because the sensor's height is the robot's.
 *
 * With no line picked, the program's default is a black line on a white mat
 * (../robots/line-program.ts, DEFAULT_LINE).
 */
import type { PortName } from '../blocks/pybricks';
import type { Point } from '../geometry/rect';
import type { WordKey } from '../i18n/words';
import { say, type Said } from '../learn/said';
import { DEFAULT_LINE } from '../robots/line-program';
import {
  hsvReflected,
  matchColor,
  rawFromColor,
  reflection,
  spotColor,
  type MatPixels,
} from '../sim/sensors';

export type Rgb = readonly [number, number, number];

/** Readings on the real mat, by one robot's sensor. */
export interface LineReading {
  readonly robotId: string;
  readonly robotName: string;
  readonly port: PortName;
  readonly onLine: number;
  readonly onMat: number;
  /** YYYY-MM-DD. */
  readonly date: string;
}

export interface MatLine {
  readonly id: string;
  readonly name: string;
  /** The picture's colour on the line, and on the mat beside it. */
  readonly lineRgb: Rgb;
  readonly matRgb: Rgb;
  /** What the sensor would read, worked out from the picture. */
  readonly estimate: { readonly onLine: number; readonly onMat: number };
  readonly readings: readonly LineReading[];
  /** How wide the line is where it was picked, mm, measured on the picture; `null` if unknown. */
  readonly widthMm: number | null;
}

/** At most this many lines on a mat. */
export const MAX_MAT_LINES = 8;
/** Readings closer than this (points of %) may not tell the line from the mat. */
export const CLOSE_READINGS = 20;
/** How far from the tap the mat beside the line is looked for, mm. */
export const BESIDE_MM = 30;

export interface LineSetting {
  readonly onLine: number;
  readonly onMat: number;
  /** `guess`: no line picked; `estimate`: from the picture; `measured`: on the real mat. */
  readonly source: 'guess' | 'estimate' | 'measured';
  readonly reading: LineReading | null;
}

/** The readings a program uses for this line and robot: measured if they were, else estimated. */
export function lineSetting(line: MatLine | null, robotId: string | null): LineSetting {
  if (!line) return { ...DEFAULT_LINE, source: 'guess', reading: null };
  const reading = line.readings.find((each) => each.robotId === robotId) ?? null;
  return reading
    ? { onLine: reading.onLine, onMat: reading.onMat, source: 'measured', reading }
    : { ...line.estimate, source: 'estimate', reading: null };
}

/** The readings are too close for the sensor to be sure which is the line. */
export const tooClose = (setting: { onLine: number; onMat: number }) =>
  Math.abs(setting.onMat - setting.onLine) < CLOSE_READINGS;

/** What the simulated sensor would read from a picture colour (the estimate). */
export function reflectionOfColor(rgb: { r: number; g: number; b: number }): number {
  return reflection(rawFromColor(rgb));
}

/** The firmware colour a picture colour would be seen as (RED, BLUE, NONE, ...). */
export function colorNameOf(rgb: { r: number; g: number; b: number }): string {
  return matchColor(hsvReflected(rawFromColor(rgb)));
}

const distance = (a: { r: number; g: number; b: number }, b: { r: number; g: number; b: number }) =>
  Math.hypot(a.r - b.r, a.g - b.g, a.b - b.b);

const toRgb = (c: { r: number; g: number; b: number }): Rgb => [
  Math.round(c.r),
  Math.round(c.g),
  Math.round(c.b),
];

const NAMES: Readonly<Record<string, string>> = {
  RED: 'Red line',
  YELLOW: 'Yellow line',
  GREEN: 'Green line',
  BLUE: 'Blue line',
  WHITE: 'White line',
  NONE: 'Black line',
};

/** The names a picked line is given, as keys of the words' tables (ADR 0029). */
export const LINE_NAME_KEYS: Readonly<Record<string, WordKey>> = {
  'Red line': 'lines.name.red',
  'Yellow line': 'lines.name.yellow',
  'Green line': 'lines.name.green',
  'Blue line': 'lines.name.blue',
  'White line': 'lines.name.white',
  'Black line': 'lines.name.black',
  Line: 'lines.name.line',
};

export type PickedLine =
  | { readonly ok: true; readonly line: Omit<MatLine, 'id'> }
  /** `message` in English, `said` in any language (ADR 0029). */
  | { readonly ok: false; readonly message: string; readonly said: Said };

/**
 * The line under a tap on the mat's picture: its colour (over the sensor's spot), the mat's colour
 * beside it (of the colours round the tap, the one most unlike the line), and the estimate.
 */
export function pickLine(pixels: MatPixels, at: Point): PickedLine {
  const line = spotColor(pixels, at);
  let beside = line;
  let far = -1;
  for (let i = 0; i < 16; i += 1) {
    const a = (i / 16) * 2 * Math.PI;
    const c = spotColor(pixels, {
      x: at.x + BESIDE_MM * Math.cos(a),
      y: at.y + BESIDE_MM * Math.sin(a),
    });
    const d = distance(c, line);
    if (d > far) {
      far = d;
      beside = c;
    }
  }
  if (far < 30) {
    const said: Said = { key: 'lines.oneColour' };
    return { ok: false, message: say(said), said };
  }
  return {
    ok: true,
    line: {
      name: NAMES[colorNameOf(line)] ?? 'Line',
      lineRgb: toRgb(line),
      matRgb: toRgb(beside),
      estimate: { onLine: reflectionOfColor(line), onMat: reflectionOfColor(beside) },
      readings: [],
      widthMm: lineWidth(pixels, at, line, beside),
    },
  };
}

/**
 * How wide the line is at `at`: across it in 18 directions, how far its colour goes either way
 * (a pixel counts as the line while it is nearer the line's colour than the mat's); the
 * narrowest is across the line. `null` if it runs on past 200 mm every way.
 */
export function lineWidth(
  pixels: MatPixels,
  at: Point,
  line: { r: number; g: number; b: number },
  mat: { r: number; g: number; b: number },
): number | null {
  const isLine = (x: number, y: number) => {
    const c = spotColor(pixels, { x, y }, 0.5);
    return distance(c, line) < distance(c, mat);
  };
  let narrowest = Number.POSITIVE_INFINITY;
  for (let i = 0; i < 18; i += 1) {
    const a = (i / 18) * Math.PI;
    const run = (sign: number) => {
      let mm = 0;
      while (mm < 200 && isLine(at.x + sign * mm * Math.cos(a), at.y + sign * mm * Math.sin(a))) {
        mm += 0.5;
      }
      return mm;
    };
    narrowest = Math.min(narrowest, run(1) + run(-1));
  }
  return Number.isFinite(narrowest) && narrowest < 200 ? Math.round(narrowest) : null;
}

/** A line with this robot's readings replaced (or added). */
export function withReading(line: MatLine, reading: LineReading): MatLine {
  return {
    ...line,
    readings: [...line.readings.filter((each) => each.robotId !== reading.robotId), reading],
  };
}

export const newLineId = () =>
  `l-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const percent = (value: unknown) =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 100
    ? Math.round(value * 10) / 10
    : null;
const rgb = (value: unknown): Rgb | null =>
  Array.isArray(value) &&
  value.length === 3 &&
  value.every((each) => typeof each === 'number' && each >= 0 && each <= 255)
    ? [Math.round(value[0]), Math.round(value[1]), Math.round(value[2])]
    : null;
const PORT_NAMES = ['A', 'B', 'C', 'D', 'E', 'F'];

function readReading(value: unknown): LineReading | null {
  if (!isObject(value)) return null;
  const onLine = percent(value.onLine);
  const onMat = percent(value.onMat);
  if (onLine === null || onMat === null) return null;
  if (typeof value.robotId !== 'string' || !PORT_NAMES.includes(value.port as string)) return null;
  return {
    robotId: value.robotId.slice(0, 64),
    robotName: typeof value.robotName === 'string' ? value.robotName.slice(0, 60) : '',
    port: value.port as PortName,
    onLine,
    onMat,
    date: typeof value.date === 'string' ? value.date.slice(0, 10) : '',
  };
}

/** A mat's line read back strictly; `null` when it is not one. */
export function readLine(value: unknown): MatLine | null {
  if (!isObject(value) || !isObject(value.estimate)) return null;
  const lineRgb = rgb(value.lineRgb);
  const matRgb = rgb(value.matRgb);
  const onLine = percent(value.estimate.onLine);
  const onMat = percent(value.estimate.onMat);
  if (!lineRgb || !matRgb || onLine === null || onMat === null) return null;
  return {
    id: typeof value.id === 'string' && value.id !== '' ? value.id.slice(0, 64) : newLineId(),
    name:
      typeof value.name === 'string' && value.name.trim() !== '' ? value.name.slice(0, 40) : 'Line',
    lineRgb,
    matRgb,
    estimate: { onLine, onMat },
    readings: Array.isArray(value.readings)
      ? (value.readings as unknown[])
          .map(readReading)
          .filter((each): each is LineReading => each !== null)
          .slice(0, 20)
      : [],
    widthMm:
      typeof value.widthMm === 'number' && value.widthMm >= 2 && value.widthMm <= 200
        ? Math.round(value.widthMm)
        : null,
  };
}
