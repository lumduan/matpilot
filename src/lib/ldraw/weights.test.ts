import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { readLdraw } from './model';
import { partBox } from './parts';
import { robotFromModel } from './robot-from-model';
import { realBoxTable } from './test-models';
import { PART_WEIGHTS, PLASTIC_G_PER_MM3, centreOfMass, modelWeight, partWeight } from './weights';

const table = realBoxTable();
const volumeMm3 = (name: string) => {
  const box = partBox(name, table)!;
  return [0, 1, 2].reduce((v, i) => v * (box.max[i]! - box.min[i]!) * 0.4, 1);
};

describe('the parts’ published weights (ADR 0020, D6 as amended on 2026-12-01)', () => {
  it('give each figure with its page', () => {
    for (const [name, figure] of PART_WEIGHTS) {
      // The battery on its own counts nothing: the hub counts it.
      if (name !== '45610') expect(figure.grams, name).toBeGreaterThan(0);
      expect(figure.sources.length, name).toBeGreaterThan(0);
      for (const url of figure.sources) expect(url, name).toMatch(/^https:\/\//);
    }
    // The hub counts its battery: 63 g (LEGO Education) and 86.7 g (BrickLink).
    expect(PART_WEIGHTS.get('45601')!.grams).toBeCloseTo(149.7, 6);
    expect(PART_WEIGHTS.get('45610')!.grams).toBe(0);
    // The ball caster's two parts, as BrickLink Studio places them, weigh about the pair's 9.04 g.
    const caster = PART_WEIGHTS.get('39370')!.grams + PART_WEIGHTS.get('52629')!.grams;
    expect(caster).toBeCloseTo(9.1, 6);
    expect(PART_WEIGHTS.get('39370c01')!.grams).toBe(9.04);
  });

  it('find a part by its plain number, as the size table does', () => {
    expect(partWeight('54696p01')).toBe(PART_WEIGHTS.get('54696'));
    expect(partWeight('37308c01')).toBe(PART_WEIGHTS.get('37308'));
    expect(partWeight('39367p01')).toBe(PART_WEIGHTS.get('39367'));
    expect(partWeight('3001')).toBeNull();
  });

  it('count a part with no figure by its size, near the plastic parts’ middle', () => {
    // The plastic parts' grams per mm³ of their box: the constant is their median, rounded.
    const ratios = ['32523', '32316', '32524', '40490', '32525', '41239', '32278', '18654']
      .concat(['32449', '39790', '64179', '6558', '3673', '43093', '3706', '3705', '32073'])
      .concat(['3648', '60483', '39369'])
      .map((name) => PART_WEIGHTS.get(name)!.grams / volumeMm3(name))
      .sort((a, b) => a - b);
    const median = ratios[Math.floor(ratios.length / 2)]!;
    expect(Math.abs(median - PLASTIC_G_PER_MM3)).toBeLessThan(0.00002);
  });

  it('add up the example claw robot', () => {
    const text = readFileSync(join(process.cwd(), 'src/lib/ldraw/fixtures/claw-bot.ldr'), 'utf8');
    const read = readLdraw(text, 'claw-bot.ldr');
    if (!read.ok) throw new Error(read.message);
    const weight = modelWeight(read.model, table);
    // Hub and battery 149.7, two large motors 141.96, a medium one 49.53, two colour sensors
    // 25.7, two wheels 28.6, the frame 12.96, the ball caster's beam 4.11 and ball 4.99, and
    // beams, axles, pins, bushes and gears 54.02 g (49.54 g before the claw was rebuilt from the
    // SPIKE Prime set's parts on 2026-12-17).
    expect(weight).toEqual({
      grams: weight.listedGrams,
      listed: 89,
      listedGrams: expect.closeTo(471.57, 2) as number,
      bySize: 0,
      bySizeGrams: 0,
      unknown: 0,
    });
    // Its box would have said about twice the caster's weight: an H-shaped beam is mostly air.
    expect(volumeMm3('39370c01') * PLASTIC_G_PER_MM3).toBeGreaterThan(18);
    const found = robotFromModel(read.model, table);
    expect(found.ok && found.robot.weight).toEqual(weight);
  });

  it('place each part’s weight at the middle of its box, for where the weight sits', () => {
    // A hub (149.7 g) at the origin and a large motor (70.98 g) placed 300 LDU behind it, whose
    // box's middle is 60 LDU behind its origin (z −30 to 150); an unknown part counts nothing.
    const read = readLdraw(
      [
        '1 16 0 0 0 1 0 0 0 1 0 0 0 1 45601.dat',
        '1 16 0 0 300 1 0 0 0 1 0 0 0 1 54675.dat',
        '1 16 0 0 -900 1 0 0 0 1 0 0 0 1 no-such-part.dat',
      ].join('\n'),
      'two.ldr',
    );
    if (!read.ok) throw new Error(read.message);
    const centre = centreOfMass(read.model, table)!;
    expect(centre.grams).toBeCloseTo(149.7 + 70.98, 6);
    const hub = partBox('45601', table)!;
    const motor = partBox('54675', table)!;
    const middle = (box: typeof hub, axis: number) => (box.min[axis]! + box.max[axis]!) / 2;
    const z = (149.7 * middle(hub, 2) + 70.98 * (300 + middle(motor, 2))) / (149.7 + 70.98);
    expect(centre.point[2]).toBeCloseTo(z, 6);
    expect(centreOfMass({ ...read.model, parts: [] }, table)).toBeNull();
  });
});
