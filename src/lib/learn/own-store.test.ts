import { describe, expect, it } from 'vitest';
import { move } from './blocks';
import { fingerprint, isProved, newOwnLevel } from './own-level';
import { programWorkspace } from './program';
import {
  MAX_OWN_LEVELS,
  ownLevelsText,
  placeLoaded,
  readOwnLevels,
  withOwnLevel,
  withoutOwnLevel,
} from './own-store';

const NOW = '2026-12-04T10:00:00.000Z';
const a = newOwnLevel('own-aaaaaaaa', NOW);
/** Another level: by its words, not the same level as `a`. */
const b = { ...newOwnLevel('own-bbbbbbbb', NOW), title: 'Level B' };

describe('the made levels kept in this browser', () => {
  it('reads what was stored, leaving out what fails the check and repeats', () => {
    const raw = JSON.stringify({ levels: [a, { ...b, id: 'nope' }, a, b] });
    expect(readOwnLevels(raw).map((level) => level.id)).toEqual([a.id, b.id]);
    expect(readOwnLevels(null)).toEqual([]);
    expect(readOwnLevels('{')).toEqual([]);
    expect(readOwnLevels(ownLevelsText([b, a]))).toEqual([b, a]);
  });

  it('keeps a level the maker left half-done, and a level whose program cannot be read', () => {
    // A goal added before its zone: the maker shows this, and the level must not vanish.
    const draft = { ...a, goals: [{ kind: 'robot-in', zone: '' }] };
    const unreadable = {
      ...b,
      program: { blocks: { blocks: [{ type: 'mp_program', next: { block: { type: 'nope' } } }] } },
    };
    const raw = JSON.stringify({ levels: [draft, unreadable] });
    const levels = readOwnLevels(raw);
    expect(levels.map((level) => level.id)).toEqual([a.id, b.id]);
    expect(levels[0]!.goals).toEqual([{ kind: 'robot-in', zone: '' }]);
    expect(levels[1]!.program).toBeNull();
    // Something that is not a level at all is left out, without breaking the rest.
    const broken = JSON.stringify({ levels: [{ ...a, scene: { zones: [null] } }, b] });
    expect(readOwnLevels(broken).map((level) => level.id)).toEqual([b.id]);
  });

  it('puts a changed level in its place, and a new one first', () => {
    const renamed = { ...a, title: 'Renamed' };
    expect(withOwnLevel([a, b], renamed)).toEqual([renamed, b]);
    expect(withOwnLevel([a], b)).toEqual([b, a]);
    expect(withoutOwnLevel([a, b], a.id)).toEqual([b]);
  });
});

describe('a loaded level', () => {
  const newId = () => 'own-cccccccc';

  it('opens the one here when it is the same level', () => {
    const placed = placeLoaded([a, b], { ...a, updatedAt: 'later' }, newId);
    expect(placed).toMatchObject({ ok: true, was: 'same', level: a });
  });

  it('is kept beside a different level with its id, with an id of its own', () => {
    const changed = { ...a, title: 'Harder' };
    const placed = placeLoaded([a], changed, newId);
    expect(placed).toMatchObject({ ok: true, was: 'kept-both' });
    if (!placed.ok) return;
    expect(placed.level.id).toBe('own-cccccccc');
    expect(placed.levels.map((level) => level.id)).toEqual(['own-cccccccc', a.id]);
  });

  it('is another level when a version of its mat or its question’s words differ', () => {
    const versioned = {
      ...a,
      trials: [{ label: 'Two', scene: a.scene, start: a.start, goals: [] }],
    };
    expect(placeLoaded([a], versioned, newId)).toMatchObject({ was: 'kept-both' });
    const renamed = { ...versioned, trials: [{ ...versioned.trials[0]!, label: 'Other' }] };
    expect(placeLoaded([versioned], renamed, newId)).toMatchObject({ was: 'kept-both' });
    const asking = {
      ...a,
      kind: 'predict' as const,
      prediction: { question: 'Where?', choices: [], answer: '' },
    };
    const reworded = { ...asking, prediction: { ...asking.prediction, question: 'Which?' } };
    expect(placeLoaded([asking], reworded, newId)).toMatchObject({ was: 'kept-both' });
    expect(placeLoaded([asking], asking, newId)).toMatchObject({ was: 'same' });
  });

  it('opens the same level here under another id, instead of adding it again', () => {
    const copy = { ...a, id: 'own-dddddddd' };
    const placed = placeLoaded([copy, b], a, newId);
    expect(placed).toMatchObject({ ok: true, was: 'same', level: copy });
    if (placed.ok) expect(placed.levels).toEqual([copy, b]);
  });

  it('takes the loaded level’s proof when it is better', () => {
    const level = { ...a, goals: [] };
    const proved = {
      ...level,
      solution: programWorkspace([move(100)]),
      provedFor: fingerprint(level),
    };
    const placed = placeLoaded([level], proved, newId);
    expect(placed).toMatchObject({ ok: true, was: 'same' });
    if (!placed.ok) return;
    expect(isProved(placed.level)).toBe(true);
    expect(placed.levels[0]).toBe(placed.level);
    // A worse proof does not replace a better one.
    const worse = { ...proved, solution: programWorkspace([move(50), move(50)]) };
    expect(placeLoaded([proved], worse, newId)).toMatchObject({ level: proved });
  });

  it('is added when new, and refused when the browser keeps as many as it can', () => {
    expect(placeLoaded([a], b, newId)).toMatchObject({ ok: true, was: 'new' });
    const full = Array.from({ length: MAX_OWN_LEVELS }, (_, k) =>
      newOwnLevel(`own-${String(k).padStart(8, '0')}`, NOW),
    );
    expect(placeLoaded(full, b, newId)).toMatchObject({ ok: false });
  });
});
