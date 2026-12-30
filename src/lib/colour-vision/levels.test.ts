/**
 * Which of MatPilot's colours look alike to somebody colour-blind, and what that means in the Learn
 * levels (ADR 0052). `COLOURS_TABLE=1` prints the numbers the ADR gives:
 *
 *     docker compose run --rm -e COLOURS_TABLE=1 dev pnpm vitest run src/lib/colour-vision/levels.test.ts
 */
import { describe, expect, it } from 'vitest';
import { SWATCH_COLOURS } from '../blocks/fields/images';
import { colourTags, saysColour } from '../learn/colour-tags';
import { hasProgram, levelTrials, type Level } from '../learn/level';
import { ALL_LEVELS } from '../learn/projects';
import type { Scene, SceneColour } from '../learn/scene';
import { PALETTE, PALETTE_RGB } from '../palette';
import { ALIKE, DEFICIENCIES, apart, type Deficiency, type Rgb } from './vision';

const TABLE = Boolean(process.env.COLOURS_TABLE);

const pairs = <T>(list: readonly T[]): [T, T][] =>
  list.flatMap((a, k) => list.slice(k + 1).map((b): [T, T] => [a, b]));

/** "green red deutan", for each two colours of a list that look alike to somebody. */
const alikeIn = (colours: Readonly<Record<string, Rgb>>, method?: 'machado') =>
  pairs(Object.keys(colours)).flatMap(([a, b]) =>
    DEFICIENCIES.filter((kind) => apart(colours[a]!, colours[b]!, kind, method) < ALIKE).map(
      (kind) => `${a} ${b} ${kind}`,
    ),
  );

const SWATCHES = Object.fromEntries(
  Object.entries(SWATCH_COLOURS).map(([name, hex]) => [
    name.toLowerCase(),
    [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16)) as unknown as Rgb,
  ]),
);

/** The colours a level's words, or its solution's blocks, name: what a child has to find. */
function asked(level: Level): Set<SceneColour> {
  const words = [level.goal, level.story, ...level.hints].join(' ').toLowerCase();
  const blocks = JSON.stringify([
    level.solution,
    level.solutionDefines ?? level.defines,
    level.partner?.solution,
  ]);
  const inBlocks = [...blocks.matchAll(/"(?:COLOR|TARGET)":"([A-Z]+)"/g)].map((found) =>
    found[1]!.toLowerCase(),
  );
  return new Set(
    PALETTE.filter(
      (colour) => new RegExp(`\\b${colour}\\b`).test(words) || inBlocks.includes(colour),
    ),
  );
}

interface Thing {
  readonly id: string;
  readonly label: string;
  readonly colour: SceneColour;
  readonly parcel: boolean;
}
const things = (scene: Scene): Thing[] => [
  ...scene.zones
    .filter((zone) => !zone.hidden)
    .map(({ id, label, colour }) => ({ id, label, colour, parcel: false })),
  ...scene.parcels.map(({ id, label, colour }) => ({ id, label, colour, parcel: true })),
];

/** Each thing a level asks for by its colour that looks like another colour on the same mat. */
function mixedUp(level: Level, limit = ALIKE) {
  const wanted = asked(level);
  return levelTrials(level).flatMap(({ scene }) =>
    things(scene).flatMap((thing) =>
      wanted.has(thing.colour)
        ? things(scene).flatMap((other) =>
            DEFICIENCIES.filter(
              (kind) =>
                other.colour !== thing.colour &&
                apart(PALETTE_RGB[thing.colour], PALETTE_RGB[other.colour], kind) < limit,
            ).map((kind) => ({ scene, thing, other, kind })),
          )
        : [],
    ),
  );
}

const WITH_MATS = ALL_LEVELS.filter(hasProgram);

describe('MatPilot’s colours, to somebody colour-blind (ADR 0052)', () => {
  it('has these that look alike on the mats, the same by both methods', () => {
    const found = ['green red deutan', 'green orange protan', 'blue purple protan'];
    found.push('blue purple deutan');
    expect(alikeIn(PALETTE_RGB).sort()).toEqual(found.sort());
    expect(alikeIn(PALETTE_RGB, 'machado').sort()).toEqual(found.sort());
  });

  it('has these among the circles on the blocks', () => {
    const found = alikeIn(SWATCHES);
    // The five a colour sensor block offers: red and green, and blue and green.
    const sensor = new Set(['red', 'yellow', 'green', 'blue', 'white']);
    const both = (each: string) => {
      const [a, b] = each.split(' ');
      return sensor.has(a!) && sensor.has(b!);
    };
    expect(found.filter(both).sort()).toEqual(['green blue tritan', 'red green deutan']);
    // And the button light's other colours.
    expect(found.filter((each) => !both(each)).sort()).toEqual([
      'green magenta deutan',
      'orange green protan',
      'red magenta tritan',
    ]);
  });

  it('with the names on, everything a level asks for by a mixed-up colour says its colour', () => {
    for (const level of WITH_MATS) {
      for (const { scene, thing } of mixedUp(level, 15)) {
        const tag = colourTags(scene, (colour) => colour).find((each) => each.id === thing.id);
        expect(tag?.text, `${level.id}: ${thing.label}`).toBe(thing.colour);
        if (tag?.printedMm) expect(saysColour(thing.label, thing.colour)).toBe(true);
      }
    }
  });

  it.runIf(TABLE)('the numbers', () => {
    const out: string[] = [];
    const row = (colours: Readonly<Record<string, Rgb>>, a: string, b: string) =>
      [null, ...DEFICIENCIES]
        .map((kind) => apart(colours[a]!, colours[b]!, kind).toFixed(1).padStart(6))
        .join('');
    const lists: readonly (readonly [string, Readonly<Record<string, Rgb>>])[] = [
      ['mats', PALETTE_RGB],
      ['circles', SWATCHES],
    ];
    for (const [title, colours] of lists) {
      out.push(`${title.padEnd(16)}   all protan deutan tritan`);
      for (const [a, b] of pairs(Object.keys(colours))) {
        const nearest = Math.min(...DEFICIENCIES.map((k) => apart(colours[a]!, colours[b]!, k)));
        if (nearest < 15) out.push(`${`${a} ${b}`.padEnd(16)}${row(colours, a, b)}`);
      }
    }
    const levels = (of: readonly Level[]) => `${of.length}: ${of.map((each) => each.id).join(' ')}`;
    const mixed = WITH_MATS.filter((level) => mixedUp(level).length > 0);
    const by = (kind: Deficiency) =>
      mixed.filter((level) => mixedUp(level).some((each) => each.kind === kind)).length;
    out.push(
      `levels with a mat: ${WITH_MATS.length}`,
      `a thing asked for by its colour looks like another: ${levels(mixed)}`,
      `  protan ${by('protan')}, deutan ${by('deutan')}, tritan ${by('tritan')}`,
      `  and its name on the mat does not say its colour: ${levels(
        mixed.filter((level) =>
          mixedUp(level).some(
            ({ thing }) => thing.parcel || !saysColour(thing.label, thing.colour),
          ),
        ),
      )}`,
      `nearer than 15: ${WITH_MATS.filter((level) => mixedUp(level, 15).length > 0).length}`,
      `gives a block with a colour circle: ${levels(
        WITH_MATS.filter((level) =>
          /"mp_(sensor_color_is|color|light_button)"/.test(JSON.stringify(level.blocks)),
        ),
      )}`,
      `its solution uses one: ${
        WITH_MATS.filter((level) =>
          /"mp_(sensor_color_is|color)"/.test(
            JSON.stringify([level.solution, level.solutionDefines ?? [], level.partner?.solution]),
          ),
        ).length
      }`,
      `most names over one mat: ${Math.max(
        ...WITH_MATS.flatMap((level) =>
          levelTrials(level).map(({ scene }) => colourTags(scene, String).length),
        ),
      )}`,
    );
    console.log(out.join('\n'));
  });
});
