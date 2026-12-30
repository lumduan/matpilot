import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createElement, type ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { MEASURES } from '@/lib/robots/measures';
import {
  DriftScene,
  MeasureScene,
  TurnScene,
  WeighScene,
  WheelPortScene,
} from './measure-pictures';

/** The moving pictures of the Robots page (ADR 0016, "the Robots page as pictures"). */
const all = Object.values(MEASURES).flat();
const drawn = new Map<string, ReactElement>([
  ...all.map((measure) => [measure, createElement(MeasureScene, { measure })] as const),
  ['weigh', createElement(WeighScene)] as const,
  ['drift', createElement(DriftScene)] as const,
  ['turn', createElement(TurnScene)] as const,
  ['port', createElement(WheelPortScene, { side: 'left', port: 'B' })] as const,
]);
const markup = new Map([...drawn].map(([name, scene]) => [name, renderToStaticMarkup(scene)]));
const css = readFileSync(join(process.cwd(), 'src/app/globals.css'), 'utf8');
const moving = [
  ...new Set([...markup.values()].flatMap((svg) => svg.match(/(?<=class=")m-[a-z]+/g) ?? [])),
];

describe('the pictures of how to measure', () => {
  it('has one of its own for every length, and each has something that moves', () => {
    expect(new Set(markup.values()).size).toBe(markup.size);
    for (const [name, svg] of markup) expect(svg, name).toMatch(/class="m-/);
  });

  it('has no words in a picture but the port’s letter, and nothing a screen reader stops at', () => {
    for (const [name, svg] of markup) {
      expect(svg.replace(/<[^>]*>/g, ''), name).toBe(name === 'port' ? 'B' : '');
      expect(svg, name).toMatch(/^<svg[^>]*aria-hidden="true"/);
    }
  });

  it('shows a sensor’s other side for a number below 0', () => {
    for (const measure of MEASURES.sensors) {
      expect(
        renderToStaticMarkup(createElement(MeasureScene, { measure, other: true })),
        measure,
      ).not.toBe(markup.get(measure));
    }
  });

  it('moves every part by a rule of its own, only where less motion is not asked for', () => {
    // The rules stand in one block of the style sheet, after the comment that says how they move.
    const start = css.indexOf('/* How to measure: the tools');
    const rules = css.slice(start, css.indexOf('@keyframes measure-round', start));
    expect(rules).toContain('@media (prefers-reduced-motion: no-preference)');
    for (const part of moving) {
      const name = new RegExp(`\\.${part} \\{[^}]*?(measure-[a-z]+)`).exec(rules)?.[1];
      expect(name, part).toBeDefined();
      expect(css, part).toContain(`@keyframes ${name} {`);
      // Nowhere else, so nothing moves for a device that asks for none.
      expect(css.replace(rules, ''), part).not.toMatch(new RegExp(`\\.${part}\\b`));
    }
  });

  it('names the keyframes in every `animation:`, or the build makes `animation: none` of it', () => {
    // Found 2026-12-30: the pictures moved in `next dev` and stood still on the built site.
    const plain = css.replace(/\/\*[\s\S]*?\*\//g, '');
    const names = new Set([...plain.matchAll(/@keyframes ([\w-]+)/g)].map((found) => found[1]!));
    const nameless = [...plain.matchAll(/(?<![\w-])animation:([^;}]+)/g)].filter(
      ([, value]) => !value!.split(/[\s,]+/).some((word) => word === 'none' || names.has(word)),
    );
    expect(nameless.map(([rule]) => rule)).toEqual([]);
    expect(names.size).toBeGreaterThan(20);
  });

  it('begins and ends every part where it is still', () => {
    for (const part of moving.filter((each) => each !== 'm-cable')) {
      const name = part.replace('m-', 'measure-');
      const frames = css.slice(css.indexOf(`@keyframes ${name} {`)).split('\n}\n')[0]!;
      // No first or last frame of its own: it starts from the drawing and comes back to it.
      expect(frames, part).not.toMatch(/(^|[\s,])(from|0%|to|100%)\s*[,{]/);
    }
  });
});
