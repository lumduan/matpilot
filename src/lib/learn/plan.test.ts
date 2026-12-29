import { describe, expect, it } from 'vitest';
import cards from './cards.json';
import { PLAN } from './plan';

describe('the course as a plan (/docs/teaching)', () => {
  it('has every unit of the course once, with its number, but building the robot', () => {
    const planned = PLAN.flat().map(({ id, number }) => ({ id: id as string, number }));
    const course = cards.units
      .filter((unit) => unit.id !== 'build')
      .map(({ id, number }) => ({ id, number }));
    expect([...planned].sort((a, b) => a.number - b.number)).toEqual(course);
  });
});
