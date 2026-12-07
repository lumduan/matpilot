/**
 * The README tells how big the Learn course is, in its words and in its infographic
 * (docs/images/readme/infographic.webp, from scripts/docs-pictures/readme-infographic/). The
 * infographic's numbers are filled in from the built site when its picture is taken, and kept
 * beside it in infographic.json; these tests fail when a level or a unit has been added or
 * removed since, and say which number moved and how to put it right.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { UNITS } from './course';

const LEVELS = UNITS.reduce((sum, unit) => sum + unit.levels.length, 0);
// As the Learn map and the picture count them: a unit with no levels yet is only "coming".
const UNITS_WITH_LEVELS = UNITS.filter((unit) => unit.levels.length > 0).length;

const RETAKE =
  'Take the infographic again: build the site, serve out/, and run ' +
  '`python3 scripts/docs-pictures/readme_pictures.py <where out/ is served> --only infographic` ' +
  '(its docstring has the steps).';

const README = readFileSync('README.md', 'utf8');
const INFOGRAPHIC = JSON.parse(readFileSync('docs/images/readme/infographic.json', 'utf8')) as {
  levels: number;
  units: number;
};

/** Every "<number> <word>" in the README, e.g. "139 levels", with its line. */
function mentions(word: 'level' | 'unit'): { line: number; count: number; text: string }[] {
  return README.split('\n').flatMap((text, index) =>
    [...text.matchAll(new RegExp(`\\b(\\d+) ${word}s?\\b`, 'g'))].map((match) => ({
      line: index + 1,
      count: Number(match[1]),
      text: match[0],
    })),
  );
}

describe("the README's numbers of levels and units", () => {
  it('shows the infographic', () => {
    expect(README).toContain('docs/images/readme/infographic.webp');
  });

  it("are the course's number of levels in the infographic", () => {
    expect(
      INFOGRAPHIC.levels,
      `The infographic says ${INFOGRAPHIC.levels} levels; the course has ${LEVELS}. ${RETAKE}`,
    ).toBe(LEVELS);
  });

  it("are the course's number of units in the infographic", () => {
    expect(
      INFOGRAPHIC.units,
      `The infographic says ${INFOGRAPHIC.units} units; the course has ${UNITS_WITH_LEVELS}. ${RETAKE}`,
    ).toBe(UNITS_WITH_LEVELS);
  });

  it("are the course's number of levels in the README's words", () => {
    const found = mentions('level');
    expect(
      found.length,
      'The README no longer says how many levels the course has.',
    ).toBeGreaterThan(0);
    for (const { line, count, text } of found) {
      expect(
        count,
        `README.md line ${line} says "${text}"; the course has ${LEVELS} levels. Change it there.`,
      ).toBe(LEVELS);
    }
  });

  it("are the course's number of units in the README's words", () => {
    const found = mentions('unit');
    expect(
      found.length,
      'The README no longer says how many units the course has.',
    ).toBeGreaterThan(0);
    for (const { line, count, text } of found) {
      expect(
        count,
        `README.md line ${line} says "${text}"; the course has ${UNITS_WITH_LEVELS} units. Change it there.`,
      ).toBe(UNITS_WITH_LEVELS);
    }
  });
});
