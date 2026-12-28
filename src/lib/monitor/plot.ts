/**
 * Live plotter data, in the spirit of the Arduino IDE's Serial Plotter: every printed line that
 * contains numbers becomes one sample per series.
 *
 * Accepted line formats:
 * - plain numbers separated by spaces, commas, or tabs: `12 -3.5 7` → series "1", "2", "3"
 * - labelled values: `angle:90 speed:-120.5` (or `angle=90, speed=-120.5`) → series "angle", "speed";
 *   a name may be in any language: `มุม: 90`
 * Lines without a number are ignored by the plotter (they still show in the text monitor).
 */

export interface Sample {
  readonly label: string;
  readonly value: number;
}

const NUMBER = /^[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?$/;
/** Something that makes a word a name: a letter of any language, a sign such as 🚀, or “_”. */
const NAME = /[\p{L}\p{Extended_Pictographic}_]/u;

/**
 * Parses one line. Tokens are separated by spaces, commas, semicolons, or tabs; each token is a
 * number or `label:number` (`=` also works, and spaces around it are allowed). An unlabelled
 * number is named after its position, "1", "2", .... A line with any other token, or without a
 * number, is not plottable.
 *
 * Whatever the plot block prints is read (`cleanPlotLabel` in src/lib/blocks/definitions.ts keeps
 * what a child typed, in any language): it puts a space after the colon, and then any label is
 * one. Without the space a label needs a letter or a sign in it: `12:30` is a time of day.
 */
export function parsePlotLine(line: string): Sample[] {
  const tokens = line
    .trim()
    .replace(/\s*[:=](\s*)/g, (_, gap: string) => (gap === '' ? ':' : '='))
    .split(/[\s,;]+/)
    .filter((token) => token !== '');
  const samples: Sample[] = [];
  for (const [index, token] of tokens.entries()) {
    const end = token.search(/[:=]/);
    if (end === -1) {
      if (!NUMBER.test(token)) return [];
      samples.push({ label: String(index + 1), value: Number(token) });
      continue;
    }
    const label = token.slice(0, end);
    const value = token.slice(end + 1);
    if (label === '' || !NUMBER.test(value)) return [];
    if (token[end] === ':' && !NAME.test(label)) return [];
    samples.push({ label, value: Number(value) });
  }
  return samples;
}

export interface SeriesData {
  readonly label: string;
  /** Sample times, ms since the Unix epoch. */
  readonly times: readonly number[];
  readonly values: readonly number[];
}

export const DEFAULT_MAX_POINTS = 600;
export const MAX_SERIES = 8;

/** Keeps the latest points of each series, up to `maxPoints` and `MAX_SERIES` series. */
export class PlotBuffer {
  readonly #series = new Map<string, { times: number[]; values: number[] }>();
  readonly #maxPoints: number;

  constructor(maxPoints: number = DEFAULT_MAX_POINTS) {
    this.#maxPoints = maxPoints;
  }

  /** Adds the samples of one line. Returns true when anything was added. */
  addLine(line: string, time: number): boolean {
    let added = false;
    for (const sample of parsePlotLine(line)) {
      let series = this.#series.get(sample.label);
      if (!series) {
        if (this.#series.size >= MAX_SERIES) continue;
        series = { times: [], values: [] };
        this.#series.set(sample.label, series);
      }
      series.times.push(time);
      series.values.push(sample.value);
      if (series.times.length > this.#maxPoints) {
        series.times.shift();
        series.values.shift();
      }
      added = true;
    }
    return added;
  }

  clear(): void {
    this.#series.clear();
  }

  snapshot(): readonly SeriesData[] {
    return [...this.#series].map(([label, data]) => ({
      label,
      times: data.times.slice(),
      values: data.values.slice(),
    }));
  }
}
