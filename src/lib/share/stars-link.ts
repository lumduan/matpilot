/**
 * A learner's stars as a link (ADR 0031, amendment of 2026-12-31): the drawn face and the stars of
 * every level passed stand in the address, after the `#`, which a browser never sends to the site's
 * host.
 *
 *     https://matpilot.org/learn#stars=1.<the stars>.z
 *
 * What stands there is not packed as a program is (./pack.ts): stars are so few that they are
 * written straight into the address's 64 letters. A beginner's link is half as long that way, and
 * it needs no `CompressionStream`, which the browser of an old tablet has not.
 *
 *     face    5 letters: hair, extra, skin, hair colour, ground
 *     last    the level last played: a group and its number, or `-` for none
 *     groups  a group, how many of its levels are written, then their stars, three in a letter
 *     check   4 letters worked out from all before them: a changed link is refused
 *
 * **A level is written by its own name, never by its place in the course**, so a link goes on
 * meaning the same when levels are added, taken away or put in another order. A level's id is a
 * group and a number (`moves-7`). A group is one letter from GROUPS_1, the groups there were when
 * the link was made up; a later one is written out, `_`, its length and its name, and an older page
 * that has never heard of it keeps its stars under that name.
 *
 * No words: a name is left out, so a link says nothing about a child but a drawing and some stars,
 * and one made by hand can put no word on the page. What a link holds comes from anybody:
 * `unpackStars` gives back a face there is and numbers from 1 to 3, or refuses.
 */
import { refuse, type Refusal } from '../blocks/program-file';
import { FACE_EXTRAS, HAIR_STYLES, readFace, type Face } from '../learn/faces';
import { COURSE_LEVEL, type LevelProgress, type Progress } from '../learn/progress';
import { partInside, wholePart } from './part';

/** Before the stars, in the address. */
const KEY = '#stars=';

/** base64url's letters: no app changes them on the way. */
const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

/**
 * The level groups of 2026-12-31, each one letter in a link. **Never change this list**, not even
 * at its end: links already sent out are read with it, and an older page could not name a letter
 * added later. A new group needs nothing here: it is written out.
 */
const GROUPS_1: readonly string[] =
  `build moves loops sensors lines functions variables claw controller sure mission inputs parking
  tables together team events where lane cruise tunnel shelf crossing vacuum minutes ai-answer race
  shower`.split(/\s+/);

/**
 * The hair and the extras of 2026-12-31, by their letter. A new one goes at the end, whatever its
 * place in the picker (../learn/faces.ts); an older page shows a ready face in its stead. Skins and
 * colours are kept as places in their lists already.
 */
const HAIR_1: readonly (typeof HAIR_STYLES)[number][] = [
  'short',
  'spiky',
  'side',
  'bob',
  'long',
  'tails',
  'bun',
  'curly',
  'scarf',
  'bald',
];
const EXTRAS_1: readonly (typeof FACE_EXTRAS)[number][] = [
  'none',
  'glasses',
  'moustache',
  'beard',
  'cap',
];

/** In a group's place: no level was played last, or nothing more that this page can read. */
const NONE = '-';
/** In a group's place: the group's name follows, its length first. */
const WRITTEN = '_';
/** The highest number a level can have in a link: one letter. Today's highest is 13. */
const MOST_IN_GROUP = 63;
/** More than there will be; a link made by hand could otherwise fill the browser's storage. */
const MOST_LEVELS = 1000;
/**
 * The most letters a link is written in, its check left out: with an address in front it is still a
 * code (./part.ts SHARE_QR_MAX_VERSION). All of GROUPS_1 takes fewer than 700. Only a link made by
 * hand, full of levels nobody has, comes near it: those it brought stay behind then, so that nobody
 * can make a learner's own link too long to open.
 */
const MOST_LETTERS = 1150;
const CHECK = 4;

const GROUP = /^[a-z]+(?:-[a-z]+)*$/;

/** What a link holds: a face, and the stars of the levels passed. */
export interface TakenStars {
  /** `null`: a face this page cannot draw. */
  readonly face: Face | null;
  /** The level last played, where Carry on starts from. */
  readonly last: string | null;
  /** The levels passed, by id, each with its 1 to 3 stars. */
  readonly levels: ReadonlyMap<string, number>;
}

/** A level's group and number, when a link can hold it. */
function placeOf(id: string): { readonly group: string; readonly number: number } | null {
  const [, group, digits] = COURSE_LEVEL.exec(id) ?? [];
  if (group === undefined || group.length > MOST_IN_GROUP) return null;
  const number = Number(digits);
  return number <= MOST_IN_GROUP ? { group, number } : null;
}

/** The stars a learner can take along: every level passed that is not one they made themselves. */
export function starsToTake(progress: Progress): Map<string, number> {
  const levels = new Map<string, number>();
  for (const [id, level] of Object.entries(progress.levels)) {
    // A pass has a star at least.
    if (level.passed && placeOf(id)) levels.set(id, Math.min(3, Math.max(1, level.stars)));
  }
  return levels;
}

const letter = (place: number): string => LETTERS.charAt(place);

/** Four letters that change when any of the text does (FNV-1a, folded to 24 bits). */
export function check(text: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    hash = Math.imul(hash ^ text.charCodeAt(i), 0x01000193) >>> 0;
  }
  const folded = (hash >>> 24) ^ (hash & 0xffffff);
  return [18, 12, 6, 0].map((shift) => letter((folded >>> shift) & 63)).join('');
}

const groupText = (group: string): string => {
  const known = GROUPS_1.indexOf(group);
  return known >= 0 ? letter(known) : `${WRITTEN}${letter(group.length)}${group}`;
};

/** A learner's stars as the part of a link after `#stars=`. */
export function packStars(face: Face, progress: Progress): string {
  const groups = new Map<string, number[]>();
  for (const [id, stars] of starsToTake(progress)) {
    const { group, number } = placeOf(id)!;
    const row = groups.get(group) ?? [];
    row[number - 1] = stars;
    groups.set(group, row);
  }
  const last = progress.last === undefined ? null : placeOf(progress.last);
  let text = [
    HAIR_1.indexOf(face.hair),
    EXTRAS_1.indexOf(face.extra),
    face.skin,
    face.hairColour,
    face.ground,
  ]
    // One that has no letter yet becomes the last letter, which reads as "cannot be drawn".
    .map((place) => letter(place < 0 ? 63 : place))
    .join('');
  text += last ? `${groupText(last.group)}${letter(last.number)}` : NONE;
  // The groups of the list first: there is always room for those.
  const known = ([group]: readonly [string, unknown]) => (GROUPS_1.includes(group) ? 0 : 1);
  for (const [group, row] of [...groups].sort((a, b) => known(a) - known(b))) {
    let written = `${groupText(group)}${letter(row.length)}`;
    for (let at = 0; at < row.length; at += 3) {
      written += letter((row[at] ?? 0) * 16 + (row[at + 1] ?? 0) * 4 + (row[at + 2] ?? 0));
    }
    if (text.length + written.length <= MOST_LETTERS) text += written;
  }
  return wholePart(text + check(text));
}

/** The link: `page` is the Learn page's address, without a `#`. */
export const starsLink = (page: string, part: string): string => `${page}${KEY}${part}`;

/** What stands in the address's `#…` for a learner's stars, or `null` when it is something else. */
export const sharedStarsPart = (hash: string): string | null =>
  hash.startsWith(KEY) ? hash.slice(KEY.length) : null;

export type SharedStars = ({ readonly ok: true } & TakenStars) | Refusal;

/** The stars in a link, or why it cannot be read. */
export function unpackStars(part: string): SharedStars {
  const inside = partInside(part);
  if (!inside.ok && inside.why === 'newer') return refuse({ key: 'stars.newer' });
  const read = inside.ok ? readStars(inside.packed) : null;
  return read ? { ok: true, ...read } : refuse({ key: 'share.broken' });
}

/** Thrown inside `readStars` only: the text is not one `packStars` makes. */
class NotStars extends Error {}

function readStars(whole: string): TakenStars | null {
  const text = whole.slice(0, -CHECK);
  if (text === '' || check(text) !== whole.slice(-CHECK)) return null;
  let at = 0;
  const place = (): number => {
    const found = at < text.length ? LETTERS.indexOf(text.charAt(at)) : -1;
    if (found < 0) throw new NotStars();
    at += 1;
    return found;
  };
  /** A group's name, or `null` where NONE stands for one. */
  const group = (): string | null => {
    const mark = place();
    if (letter(mark) === NONE) return null;
    let name = GROUPS_1[mark];
    if (letter(mark) === WRITTEN) {
      const length = place();
      name = text.slice(at, at + length);
      at += length;
      if (name.length !== length || !GROUP.test(name)) throw new NotStars();
    }
    if (name === undefined) throw new NotStars();
    return name;
  };
  try {
    const face = readFace({
      hair: HAIR_1[place()],
      extra: EXTRAS_1[place()],
      skin: place(),
      hairColour: place(),
      ground: place(),
    });
    const played = group();
    const last = played === null ? null : `${played}-${place()}`;
    const levels = new Map<string, number>();
    while (at < text.length) {
      const name = group();
      // What a later MatPilot may write after the groups is not for this page.
      if (name === null) break;
      const count = place();
      for (let first = 1; first <= count; first += 3) {
        const three = place();
        [three >> 4, (three >> 2) & 3, three & 3].forEach((stars, k) => {
          const id = `${name}-${first + k}`;
          // The same level twice, in a link made by hand: the better one.
          if (stars > 0 && first + k <= count) {
            levels.set(id, Math.max(stars, levels.get(id) ?? 0));
          }
        });
      }
      if (levels.size > MOST_LEVELS) return null;
    }
    return levels.size === 0
      ? null
      : { face, last: last !== null && placeOf(last) ? last : null, levels };
  } catch (error) {
    if (error instanceof NotStars) return null;
    throw error;
  }
}

/** The stars as progress, to put together with a learner's own (../learn/progress.ts mergeProgress). */
export const progressOfStars = ({ levels, last }: TakenStars): Progress => ({
  levels: Object.fromEntries(
    [...levels].map(([id, stars]): [string, LevelProgress] => [
      id,
      { passed: true, stars, blocks: null, program: null },
    ]),
  ),
  ...(last === null ? {} : { last }),
});
