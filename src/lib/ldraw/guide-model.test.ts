import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { readLdraw, type LdrawModel } from './model';
import { pinOrder } from './test-build-order';

/**
 * The claw robot's building-guide model (scripts/build-guides/claw-bot/claw-bot-guide.ldr, made by
 * scripts/build-guides/guide_model.py): the order the maintainer asked for on 2026-12-18, the claw
 * motor first, then each axle and its gear, the 5-hole beams over them, the bushes, and the
 * fingers last. It must be the robot itself, every part at its place, and buildable in that order.
 */
const read = (path: string): LdrawModel => {
  const text = readFileSync(join(process.cwd(), path), 'utf8');
  const result = readLdraw(text, path.split('/').at(-1)!);
  if (!result.ok) throw new Error(result.message);
  return result.model;
};

const robot = read('src/lib/ldraw/fixtures/claw-bot.ldr');
const guide = read('scripts/build-guides/claw-bot/claw-bot-guide.ldr');

/** A part as a word: its name, colour, place and turn, rounded below what LDraw can tell apart. */
const word = (part: LdrawModel['parts'][number]) =>
  [
    part.name,
    part.colour,
    ...part.t.map((v) => v.toFixed(2)),
    ...part.m.map((v) => (Math.abs(v) < 5e-6 ? 0 : v).toFixed(5)),
  ].join(' ');

describe('the building-guide model of the claw robot', () => {
  it('has every part of the robot, in its colour, at its place, and no other', () => {
    expect(guide.parts).toHaveLength(robot.parts.length);
    expect(guide.parts.map(word).sort()).toEqual(robot.parts.map(word).sort());
  });

  it('lets every pin go in when its step comes', () => {
    expect(pinOrder(guide).filter((each) => !each.ok)).toEqual([]);
  });

  it('puts in the axles and gears before the 5-hole beams over them, and the fingers last', () => {
    const at = (name: string) =>
      guide.parts.flatMap((part, index) => (part.name === name ? [index] : []));
    const motor = at('54696')[0]!;
    const axles = [...at('3707'), ...at('44294')];
    const gears = at('94925');
    const holder = at('32316').filter((index) => guide.parts[index]!.t[1] === -110);
    const fingers = [...at('60483'), ...at('32526').slice(-2)];
    expect(axles).toHaveLength(2);
    expect(gears).toHaveLength(2);
    expect(holder).toHaveLength(2);
    expect(Math.min(...axles)).toBeGreaterThan(motor);
    expect(Math.max(...axles, ...gears)).toBeLessThan(Math.min(...holder));
    expect(Math.min(...fingers)).toBeGreaterThan(Math.max(...holder));
    // The fingers are the model's last parts.
    expect(Math.max(...fingers)).toBe(guide.parts.length - 1);
  });
});
