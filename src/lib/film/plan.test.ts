import { describe, expect, it } from 'vitest';
import { FILM, filmSpeed, perSecondFor, planFilm } from './plan';

const secondsOf = (runMs: number) => {
  const plan = planFilm(runMs);
  return plan.pictures / plan.perSecond;
};

describe('a film’s size', () => {
  it('is in whole blocks of 16 points, as encoders want it', () => {
    expect([FILM.width % 16, FILM.height % 16]).toEqual([0, 0]);
  });
});

describe('planFilm', () => {
  it('plays a short run as it was, and a long one faster, never much longer than 20 seconds', () => {
    expect([8_000, 20_000, 21_000, 62_000, 120_000].map(filmSpeed)).toEqual([1, 1, 2, 4, 6]);
    for (let runMs = 500; runMs <= 120_000; runMs += 500) {
      expect(secondsOf(runMs)).toBeLessThanOrEqual(23.7);
      // Never so fast that there is nothing to see.
      if (filmSpeed(runMs) > 1) expect(runMs / filmSpeed(runMs)).toBeGreaterThan(9_999);
    }
  });

  it('shows the whole run, then what it came to, held for two seconds', () => {
    const plan = planFilm(8_000);
    expect(plan.at(0)).toEqual({ runMs: 0, after: 0 });
    const all = Array.from({ length: plan.pictures }, (_, k) => plan.at(k));
    all.slice(1).forEach((moment, k) => {
      expect(moment.runMs).toBeGreaterThanOrEqual(all[k]!.runMs);
      expect(moment.after).toBeGreaterThanOrEqual(all[k]!.after);
      // Nothing is laid over a robot that still drives.
      if (moment.after > 0) expect(moment.runMs).toBe(8_000);
    });
    expect(all.filter((moment) => moment.after === 1).length).toBeGreaterThanOrEqual(
      2 * plan.perSecond,
    );
  });

  it('shows a run that took no time', () => {
    expect(planFilm(0).pictures).toBeGreaterThan(60);
    expect(planFilm(0).at(10)).toEqual({ runMs: 0, after: 0 });
  });
});

describe('perSecondFor', () => {
  it('makes half the pictures on a device that would take long', () => {
    expect(perSecondFor(20_000, 20)).toBe(30);
    expect(perSecondFor(20_000, 90)).toBe(15);
    expect(perSecondFor(4_000, 90)).toBe(30);
  });
});
