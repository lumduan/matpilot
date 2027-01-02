import { describe, expect, it } from 'vitest';
import { LOCALES } from '../i18n/locales';
import { wordsFor } from '../i18n/words';
import { ROBOT_MIDDLE } from '../ldraw/ruler';
import { ALL_LEVELS } from './projects';
import { measureWords } from './ruler-words';
import ES_LABELS from './texts/es-labels.json';
import TH_LABELS from './texts/th-labels.json';
import { rulerSnaps } from './town-props';

const LABELS: Readonly<Record<string, Readonly<Record<string, string>>>> = {
  en: {},
  th: TH_LABELS,
  es: ES_LABELS,
};
const naming = (locale: string) => (label: string) => LABELS[locale]![label] ?? label;
const at = (label: string | null) => ({ xMm: 0, yMm: 0, label });

describe('what the ruler says', () => {
  it('names a zone, a thing and the robot in the language shown', () => {
    const said = (locale: (typeof LOCALES)[number], to: string) =>
      measureWords(
        { from: at(ROBOT_MIDDLE), to: at(to), mm: 300, angleDeg: 0, turnDeg: 0 },
        wordsFor(locale),
        naming(locale),
      );
    expect(said('en', 'the middle of the Bakery')).toContain(
      'from the robot’s middle to the middle of the Bakery',
    );
    expect(said('th', 'the middle of the Bakery')).toContain('จากกลางหุ่น ถึงกลางร้านขนมปัง');
    expect(said('es', 'the middle of the Bakery')).toContain(
      'desde el centro del robot hasta el centro de “Panadería”',
    );
    expect(said('es', 'the Blue card')).toContain('hasta “Tarjeta azul”');
  });

  it.each(['th', 'es'] as const)('leaves no English of its own in %s, on any level', (locale) => {
    const places = ALL_LEVELS.flatMap((level) =>
      [level, ...(level.trials ?? [])].flatMap(({ scene }) => rulerSnaps(scene)),
    ).map((place) => place.label);
    expect(new Set(places).size).toBeGreaterThan(100);
    for (const label of new Set(places)) {
      const words = measureWords(
        { from: at(label), to: null, mm: null, angleDeg: null, turnDeg: null },
        wordsFor(locale),
        naming(locale),
      );
      expect(words, label).not.toMatch(/\b(?:the|middle|of)\b/);
    }
  });
});
