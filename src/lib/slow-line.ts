/**
 * Whether the page came over a slow line (a phone far from its mast, a data plan at its end), so
 * that what matters most is fetched alone and first (ADR 0056). Read from the page's own files, which
 * every browser times; what the device says about its line, where it says it (Chrome's
 * `navigator.connection`), is believed when it says slow. Nothing is sent or kept.
 */

/** The parts of a `PerformanceResourceTiming` that are read. */
export interface CameFile {
  readonly startTime: number;
  readonly responseEnd: number;
  readonly encodedBodySize: number;
  /** 0 for a file from the browser's own cache: it says nothing about the line. */
  readonly transferSize: number;
}

/** What `navigator.connection` says, where there is one. */
export interface SaidLine {
  readonly effectiveType?: string | undefined;
  readonly saveData?: boolean | undefined;
}

/** Smaller files are mostly waiting: they would make a quick line look slow. */
const COUNTS_FROM = 8 * 1024;
/** Less than this in all, and there is nothing to judge by. */
const ENOUGH = 100 * 1024;
/** Kilobytes a second, about 2 Mbit/s. */
export const SLOW_KB_S = 250;

/** How fast these files came, in KB/s, over the time that any of them was on its way; `null`: too few. */
export function lineSpeed(files: readonly CameFile[]): number | null {
  const came = files
    .filter((each) => each.transferSize > 0 && each.encodedBodySize >= COUNTS_FROM)
    .sort((a, b) => a.startTime - b.startTime);
  let bytes = 0;
  let busy = 0;
  let until = 0;
  for (const { startTime, responseEnd, encodedBodySize } of came) {
    bytes += encodedBodySize;
    busy += Math.max(0, responseEnd - Math.max(startTime, until));
    until = Math.max(until, responseEnd);
  }
  return bytes < ENOUGH || busy <= 0 ? null : bytes / 1024 / (busy / 1000);
}

export function isSlow(files: readonly CameFile[], said?: SaidLine | null): boolean {
  if (said?.saveData || (said?.effectiveType && said.effectiveType !== '4g')) return true;
  const speed = lineSpeed(files);
  return speed !== null && speed < SLOW_KB_S;
}

/** This page's own line. False where the browser cannot say. */
export function slowLine(): boolean {
  try {
    const said = (navigator as Navigator & { readonly connection?: SaidLine }).connection;
    return isSlow(performance.getEntriesByType('resource') as PerformanceResourceTiming[], said);
  } catch {
    return false;
  }
}
