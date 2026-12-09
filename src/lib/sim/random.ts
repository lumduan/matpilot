/**
 * Seeded random numbers for the simulation's pretend robots: "how sure" (./spread.ts) and driving
 * like a real robot (./drift.ts). The same seed always gives the same numbers, so a run can be
 * shown again exactly.
 */

/** A small seeded random number generator (mulberry32), so the same run shows the same spread. */
export function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A normal distribution's draw (Box–Muller). */
export function normal(next: () => number): number {
  const u = Math.max(next(), 1e-12);
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * next());
}
