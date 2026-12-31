import { describe, expect, it } from 'vitest';
import { FACE_EXTRAS, HAIR_STYLES, READY_FACES, readFace, type Face } from '../learn/faces';
import { LEVELS } from '../learn/course';
import {
  NO_PROGRESS,
  mergeProgress,
  readProgress,
  withPass,
  withPlayed,
  withProgram,
  type Progress,
} from '../learn/progress';
import { ALL_LEVELS } from '../learn/projects';
import { SHARE_QR_MAX_VERSION } from './part';
import { qrCode } from './qr';
import {
  check,
  packStars,
  progressOfStars,
  sharedStarsPart,
  starsLink,
  starsToTake,
  unpackStars,
  type TakenStars,
} from './stars-link';

const PAGE = 'https://matpilot.org/learn';
const FACE = READY_FACES[4]!;
/** One level of each of the 28 groups, as a link of 2026-12-31 has them. */
const ALL_GROUPS =
  '1.EBCBE-ABwBBwCBwDBwEBwFBwGBwHBwIBwJBwKBwLBwMBwNBwOBwPBwQBwRBwSBwTBwUBwVBwWBwXBwYBwZBwaBwbBwBJaP.z';

/** The same numbers every time. */
function numbers(seed: number) {
  let state = seed;
  return (below: number) => {
    state = (Math.imul(state, 1103515245) + 12345) & 0x7fffffff;
    return Math.floor((state / 0x80000000) * below);
  };
}

/** A learner who passed these levels, with 1 to 3 stars each. */
function passed(ids: readonly string[], seed = 1): Progress {
  const next = numbers(seed);
  return ids.reduce(
    (progress, id) => withPass(progress, id, 1 + next(3), 1 + next(30)),
    NO_PROGRESS,
  );
}

function opened(part: string): TakenStars {
  const read = unpackStars(part);
  if (!read.ok) throw new Error(read.said.key);
  return read;
}

const ids = (levels: readonly { readonly id: string }[]) => levels.map((level) => level.id);

describe('a link that holds a learner’s stars', () => {
  it('brings the face, every level passed with its stars, and the level last played', () => {
    const progress = withPlayed(passed(ids(ALL_LEVELS), 7), 'loops-4');
    const read = opened(packStars(FACE, progress));
    expect(read.face).toEqual(FACE);
    expect(read.last).toBe('loops-4');
    expect(read.levels.size).toBe(ALL_LEVELS.length);
    for (const { id } of ALL_LEVELS) {
      expect(read.levels.get(id), id).toBe(progress.levels[id]!.stars);
    }
  });

  it('holds every level there is: a new level’s id must be a group and a number up to 63', () => {
    const all = starsToTake(passed(ids(ALL_LEVELS)));
    expect(ids(ALL_LEVELS).filter((id) => !all.has(id))).toEqual([]);
  });

  it('opens links made on 2026-12-31 for good', () => {
    // Never change these two: links that children keep must go on opening. The first is a
    // beginner's; the second has a group written out, as a unit made after that day is.
    expect(opened('1.DBCBECCBD5CBw7MHn.z')).toEqual({
      ok: true,
      face: READY_FACES[4],
      last: 'loops-2',
      levels: new Map([
        ['moves-1', 3],
        ['moves-2', 2],
        ['moves-3', 1],
        ['loops-1', 3],
      ]),
    });
    expect(opened('1.JCAEF_Lsolar-powerDHMAAADZIAAI_Lsolar-powerCEgNrC.z')).toEqual({
      ok: true,
      face: READY_FACES[11],
      last: 'solar-power-3',
      levels: new Map([
        ['claw-12', 3],
        ['ai-answer-8', 2],
        ['solar-power-2', 1],
      ]),
    });
  });

  it('reads every letter as on 2026-12-31', () => {
    // Never change these either: each group, hair and extra by its own letter.
    const read = opened(ALL_GROUPS);
    expect([...read.levels.keys()].map((id) => id.replace(/-\d+$/, ''))).toEqual(
      `build moves loops sensors lines functions variables claw controller sure mission inputs
       parking tables together team events where lane cruise tunnel shelf crossing vacuum minutes
       ai-answer race shower`.split(/\s+/),
    );
    const faces = ['AA', 'BB', 'CC', 'DD', 'EE', 'FA', 'GA', 'HA', 'IA', 'JA'].map((two) => {
      const body = `${two}AAA-BBw`;
      const { face } = opened(`1.${body}${check(body)}.z`);
      return `${face?.hair} ${face?.extra}`;
    });
    expect(faces).toEqual([
      'short none',
      'spiky glasses',
      'side moustache',
      'bob beard',
      'long cap',
      'tails none',
      'bun none',
      'curly none',
      'scarf none',
      'bald none',
    ]);
  });

  it('of somebody’s own opens whatever a made-up link brought before', () => {
    // As many invented levels as a link takes, their names as long as they may be.
    const names = Array.from({ length: 60 }, (_, k) => {
      const two = `${'abcdefghij'[Math.floor(k / 10)]}${'abcdefghij'[k % 10]}`;
      return `${two}${'x'.repeat(58)}`;
    });
    const body = `EBCBE-${names.map((name) => `_8${name}Bw`).join('')}`;
    const poison = opened(`1.${body}${check(body)}.z`);
    expect(poison.levels.size).toBe(60);
    const mine = passed(ids(ALL_LEVELS), 5);
    const link = starsLink(PAGE, packStars(FACE, mergeProgress(mine, progressOfStars(poison))));
    expect(qrCode(link, SHARE_QR_MAX_VERSION)).not.toBeNull();
    const read = opened(sharedStarsPart(new URL(link).hash)!);
    for (const { id } of ALL_LEVELS) expect(read.levels.get(id), id).toBe(mine.levels[id]!.stars);
  });

  it('draws every face there is', () => {
    for (const hair of HAIR_STYLES) {
      for (const extra of FACE_EXTRAS) {
        const face: Face = { hair, extra, skin: 4, hairColour: 5, ground: 5 };
        // One that fails here is new: put it at the end of its list in stars-link.ts.
        expect(opened(packStars(face, passed(['moves-1']))).face).toEqual(face);
      }
    }
  });

  it('leaves out what is not a pass, made levels, robot B’s programs and all programs', () => {
    let progress = passed(['moves-1', 'own-abcd1234', 'own-12345678']);
    progress = withProgram(progress, 'moves-2', { blocks: {} });
    progress = withProgram(progress, 'team-1:b', { blocks: {} });
    progress = withPlayed(progress, 'own-abcd1234');
    const read = opened(packStars(FACE, progress));
    expect([...read.levels.keys()]).toEqual(['moves-1']);
    expect(read.last).toBeNull();
  });

  it('is short: a beginner’s, a child’s and the whole course’s, all of them codes', () => {
    const made = (levels: readonly string[]) => {
      const lengths = [1, 2, 3].map(
        (seed) => starsLink(PAGE, packStars(FACE, passed(levels, seed))).length,
      );
      expect(new Set(lengths).size, 'how many stars there are makes no difference').toBe(1);
      const code = qrCode('x'.repeat(lengths[0]!), SHARE_QR_MAX_VERSION)!;
      return { characters: lengths[0], squares: code.size };
    };
    // ADR 0031, D7. A new unit makes the last two a little longer.
    const course = ids(LEVELS).slice(3);
    expect(made(course.slice(0, 1))).toEqual({ characters: 51, squares: 29 });
    expect(made(course.slice(0, 15))).toEqual({ characters: 58, squares: 33 });
    expect(made(course.slice(0, 60))).toEqual({ characters: 82, squares: 37 });
    expect(made(ids(LEVELS)).characters).toBeLessThan(200);
    expect(made(ids(ALL_LEVELS)).characters).toBeLessThan(250);
    // Twenty units more, none of which the list of groups has: still a code a phone has read.
    const later = Array.from({ length: 200 }, (_, k) => {
      const unit = 'abcdefghijklmnopqrst'[Math.floor(k / 10)]!;
      return `later-unit-${unit}-${(k % 10) + 1}`;
    });
    expect(made([...ids(ALL_LEVELS), ...later]).squares).toBeLessThanOrEqual(85);
  });

  it('means the same after levels are added, taken away or put in another order', () => {
    // A child passed the odd levels of two units; the link knows them by name, so nothing a
    // later MatPilot does to its list of levels can move a star to another level.
    const some = ['loops-9', 'moves-3', 'loops-1', 'claw-12', 'moves-1'];
    const one = opened(packStars(FACE, passed(some, 3)));
    const other = opened(packStars(FACE, passed([...some].reverse(), 3)));
    expect([...one.levels.keys()].sort()).toEqual([...some].sort());
    expect([...other.levels.keys()].sort()).toEqual([...some].sort());
  });

  it('brings levels this page has never heard of, by their names', () => {
    const later = withPlayed(passed(['moves-1', 'solar-power-2', 'solar-power-14']), 'zebra-1');
    const read = opened(packStars(FACE, later));
    expect([...read.levels.keys()].sort()).toEqual(['moves-1', 'solar-power-14', 'solar-power-2']);
    expect(read.last).toBe('zebra-1');
  });

  it('leaves alone what a later MatPilot writes after the groups', () => {
    const now = packStars(FACE, passed(['moves-1', 'moves-2']));
    const body = `${now.slice(2, -6)}-anything_at-all`;
    expect(opened(`1.${body}${check(body)}.z`)).toEqual(opened(now));
  });

  it('is found in the address only under its own key', () => {
    const part = packStars(FACE, passed(['moves-1']));
    expect(sharedStarsPart(new URL(starsLink(PAGE, part)).hash)).toBe(part);
    expect(sharedStarsPart('#your-levels')).toBeNull();
    expect(sharedStarsPart(`#share=${part}`)).toBeNull();
    expect(sharedStarsPart('')).toBeNull();
    // Letters no app changes, and a letter at the end.
    expect(part).toMatch(/^1\.[\w-]+\.z$/);
  });
});

describe('a link that cannot be read', () => {
  const part = packStars(FACE, passed(ids(LEVELS).slice(0, 40)));
  const refused = (text: string) => {
    const read = unpackStars(text);
    return read.ok ? 'opened' : read.said.key;
  };

  it('is refused when it is cut anywhere, or any of its letters is another', () => {
    for (let length = 0; length < part.length; length += 1) {
      expect(refused(part.slice(0, length)), String(length)).toBe('share.broken');
    }
    for (let at = 2; at < part.length - 2; at += 1) {
      const other = part[at] === 'A' ? 'B' : 'A';
      const changed = part.slice(0, at) + other + part.slice(at + 1);
      expect(refused(changed), String(at)).toBe('share.broken');
    }
  });

  it('says to reload when a newer MatPilot made it', () => {
    expect(refused(part.replace(/^1/, '2'))).toBe('stars.newer');
    expect(refused('99.anything.z')).toBe('stars.newer');
  });

  it('is refused when it holds no star, or more than there can be', () => {
    const made = (body: string) => refused(`1.${body}${check(body)}.z`);
    expect(refused(packStars(FACE, NO_PROGRESS))).toBe('share.broken');
    expect(made('')).toBe('share.broken');
    expect(made('AAAAA-')).toBe('share.broken');
    // 63 levels of three stars in each of many groups with names of their own.
    const many = Array.from({ length: 40 }, (_, k) => {
      const name = `x${'abcdefghijklmnopqrstuvwxyz'[k % 26]}${k < 26 ? 'a' : 'b'}`;
      return `_D${name}_${'_'.repeat(21)}`;
    }).join('');
    expect(made(`AAAAA-${many}`)).toBe('share.broken');
    expect(refused(`1.${'A'.repeat(4000)}.z`)).toBe('share.broken');
  });
});

describe('a link somebody made up', () => {
  const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

  /** Whatever a link says, only this can come out of it. */
  function sound(read: ReturnType<typeof unpackStars>) {
    if (!read.ok) {
      expect(['share.broken', 'stars.newer']).toContain(read.said.key);
      return false;
    }
    expect(read.face === null || readFace(read.face) !== null).toBe(true);
    expect(read.levels.size).toBeGreaterThan(0);
    expect(read.levels.size).toBeLessThanOrEqual(1000);
    for (const [id, stars] of read.levels) {
      expect(id).toMatch(/^[a-z]+(-[a-z]+)*-[1-9]\d?$/);
      expect([1, 2, 3]).toContain(stars);
    }
    const progress = progressOfStars(read);
    // It reads as itself, and changes no object there is.
    expect(readProgress(JSON.parse(JSON.stringify(progress)))).toEqual(progress);
    expect(({} as Record<string, unknown>).passed).toBeUndefined();
    return true;
  }

  it('with the right check letters gives stars or a refusal, never anything else', () => {
    const next = numbers(20261231);
    let through = 0;
    for (let round = 0; round < 10_000; round += 1) {
      // Half of them begin as a real one does, with a face and no level played last.
      let body = next(2) ? 'EBCBE-' : '';
      const length = body.length + next(60);
      while (body.length < length) {
        // Often a mark that means something, so that more of them are read to the end.
        const kind = next(10);
        body +=
          kind === 0
            ? '_'
            : kind === 1
              ? '-'
              : kind < 5
                ? letters[next(28)]!
                : kind === 5
                  ? 'constructor'
                  : letters[next(64)]!;
      }
      if (sound(unpackStars(`1.${body}${check(body)}.z`))) through += 1;
    }
    expect(through).toBeGreaterThan(300);
  });

  it('of any text at all is refused, or read as stars', () => {
    const next = numbers(7);
    const bits = ['1.', '.z', '<b>', '%00', 'ดาว', '__proto__', '"', '\u0000', '…', 'A', '9', '-'];
    for (let round = 0; round < 5_000; round += 1) {
      let text = next(2) ? '1.' : '';
      for (let k = next(12); k > 0; k -= 1) text += bits[next(bits.length)];
      sound(unpackStars(next(2) ? `${text}.z` : text));
    }
  });

  it('with a group named as every object has it is a level’s id like another', () => {
    const body = `AAAAA-_${letters['constructor'.length]}constructorBw`;
    const read = opened(`1.${body}${check(body)}.z`);
    expect([...read.levels]).toEqual([['constructor-1', 3]]);
    const merged = mergeProgress(NO_PROGRESS, progressOfStars(read));
    expect(Object.keys(merged.levels)).toEqual(['constructor-1']);
  });
});
