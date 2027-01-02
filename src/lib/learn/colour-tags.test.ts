import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { wordsFor } from '../i18n/words';
import { PALETTE } from '../palette';
import { answerTags, colourTags, saysColour } from './colour-tags';
import { levelTrials } from './level';
import { ALL_LEVELS } from './projects';
import { scenePixels, type Scene } from './scene';
import { nameHeightMm } from './scene-picture';

const name = (colour: string) => colour;

const zone = (id: string, label: string, colour: Scene['zones'][number]['colour']) => ({
  id,
  label,
  colour,
  kind: 'goal' as const,
  xMm: 100,
  yMm: 200,
  widthMm: 300,
  heightMm: 250,
});

const SCENE: Scene = {
  widthMm: 1200,
  heightMm: 900,
  walls: false,
  zones: [
    zone('house', 'Green house', 'green'),
    zone('bed', 'flower bed', 'red'),
    zone('start', 'start area', 'grey'),
    { ...zone('gap', 'gap', 'blue'), hidden: true },
  ],
  roads: [],
  parcels: [
    {
      id: 'box',
      label: 'green parcel',
      colour: 'green',
      xMm: 400,
      yMm: 500,
      sizeMm: 40,
      heightMm: 40,
      massG: 20,
    },
  ],
  obstacles: [],
};

describe('the colours’ names over a mat (ADR 0052)', () => {
  it('names a parcel and each coloured zone, not grey ones or hidden ones', () => {
    expect(colourTags(SCENE, name)).toEqual([
      // Its own name on the mat says "Green": shown only while that cannot be read.
      {
        id: 'house',
        text: 'green',
        xMm: 250,
        yMm: 325,
        widthMm: 300,
        heightMm: 250,
        printedMm: nameHeightMm(SCENE.zones[0]!),
      },
      { id: 'bed', text: 'red', xMm: 250, yMm: 325, widthMm: 300, heightMm: 250 },
      { id: 'box', text: 'green', xMm: 400, yMm: 500, onSolid: true },
    ]);
  });

  it('names a parcel only when its colour says which it is', () => {
    const [box] = SCENE.parcels;
    const named = (...parcels: (typeof SCENE.parcels)[number][]) =>
      colourTags({ ...SCENE, zones: [], parcels }, name).map((tag) => tag.id);
    const one = { ...box!, id: 'one', label: 'parcel 1', colour: 'yellow' as const };
    const two = { ...one, id: 'two', label: 'parcel 2' };
    expect(named(one, two)).toEqual([]);
    expect(named(one, { ...two, colour: 'red' })).toEqual(['one', 'two']);
    expect(named({ ...one, label: 'yellow parcel' })).toEqual(['one']);
  });

  it('knows a colour in a name only as a word of its own', () => {
    expect(saysColour('Red card 2', 'red')).toBe(true);
    expect(saysColour('covered yard', 'red')).toBe(false);
    expect(saysColour('packer’s tray', 'green')).toBe(false);
  });

  it('has a word for every colour of the list, in both languages, no two alike', () => {
    for (const locale of ['en', 'th'] as const) {
      const said = PALETTE.map((colour) => wordsFor(locale)(`make.colour.${colour}`));
      expect(new Set(said).size).toBe(PALETTE.length);
    }
  });

  it('leaves every level’s mat, and what the colour sensor reads on it, as they were', () => {
    // Reading every mat takes seconds: one in ten, and each one's data in full.
    ALL_LEVELS.forEach((level, k) => {
      for (const { scene } of levelTrials(level)) {
        const before = JSON.stringify(scene);
        const read = () => Buffer.from(scenePixels(scene).data.buffer);
        const pixels = k % 10 === 0 ? read() : null;
        colourTags(scene, name);
        expect(JSON.stringify(scene)).toBe(before);
        if (pixels) expect(Buffer.compare(read(), pixels)).toBe(0);
      }
    });
  });
});

describe('the switch is only for the eyes', () => {
  const SRC = join(__dirname, '../..');
  const files = readdirSync(SRC, { recursive: true, encoding: 'utf8' }).filter(
    (file) => /\.tsx?$/.test(file) && !/\.test\.tsx?$/.test(file),
  );
  const importing = (module: RegExp) =>
    files.filter((file) => module.test(readFileSync(join(SRC, file), 'utf8'))).sort();

  it('nothing that runs a program, reads a mat or checks a run knows of it', () => {
    expect(importing(/from '[^']*theme\/colour-names'/)).toEqual([
      'hooks/useColourNames.ts',
      'lib/blocks/colour-names.ts',
      'lib/blocks/editor.ts',
    ]);
    expect(importing(/from '[^']*\/colour-tags'/)).toEqual(['hooks/useLevelTags.ts']);
    expect(importing(/from '[^']*\/useLevelTags'/)).toEqual(['components/learn/LevelPlayer.tsx']);
    expect(importing(/from '[^']*\/useColourNames'/)).toEqual([
      'components/ThemeMenu.tsx',
      'components/learn/make/MakerPanels.tsx',
      'hooks/useLevelTags.ts',
    ]);
  });
});

describe('the letters of a predict level’s answers', () => {
  it('are over every answer that is a letter, and name it as the question does', () => {
    const asked = ALL_LEVELS.filter((level) => level.prediction);
    expect(asked.length).toBeGreaterThan(10);
    const lettered = asked.filter((level) => {
      const { choices } = level.prediction!;
      const tags = answerTags(level.scene, choices);
      for (const tag of tags) {
        const at = level.scene.zones.find((each) => `answer-${each.id}` === tag.id)!;
        expect(choices).toContain(at.id);
        expect(tag.text).toBe(at.label);
        expect(tag.printedMm).toBe(nameHeightMm(at));
      }
      return tags.length === choices.length;
    });
    expect(lettered.length).toBeGreaterThan(10);
  });
});
