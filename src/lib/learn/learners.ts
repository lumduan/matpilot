/**
 * Learners on one computer (ADR 0031, D4): brothers and sisters at home, or a class sharing a
 * computer, each with their own stars and the programs they left in the levels, in this browser.
 * A learner is a name and a drawn face (./faces.ts): no account, no password, nothing sent
 * anywhere.
 *
 * The progress kept before learners becomes the first learner's, where it always was
 * (`PROGRESS_KEY`), with the certificate's name as theirs: nothing is moved, so nothing can be
 * lost, and a copy of MatPilot from before (an offline copy not yet updated) still shows it.
 * Every other learner's progress is kept beside it, under their id.
 */
import { faceForId, readFace, type Face } from './faces';
import { MAX_NAME_LENGTH, PROGRESS_KEY } from './progress';

export const LEARNERS_KEY = 'matpilot.learn.learners.v1';

/** The learner whose progress was kept before learners: theirs stays under `PROGRESS_KEY`. */
export const FIRST_LEARNER = 'first';

/** More than a class's computer needs. */
export const MAX_LEARNERS = 30;

const LEARNER_ID = /^[a-z0-9]{1,24}$/;

export interface Learner {
  readonly id: string;
  /** As typed, at most MAX_NAME_LENGTH characters; may be empty (the first learner's, at first). */
  readonly name: string;
  /** The face they chose; `faceOf` gives one to a learner without. */
  readonly face?: Face;
}

export interface Learners {
  /** In the order they were added; never empty. */
  readonly list: readonly Learner[];
  /** Whose progress the Learn pages show: always one of `list`. */
  readonly current: string;
}

/** Where a learner's progress is kept in this browser. */
export const progressKey = (id: string): string =>
  id === FIRST_LEARNER ? PROGRESS_KEY : `${PROGRESS_KEY}.${id}`;

/** A name as kept: at most MAX_NAME_LENGTH characters, without control characters. */
export const keptName = (name: string): string =>
  Array.from(name.replace(/[\u0000-\u001f\u007f]+/g, ' '))
    .slice(0, MAX_NAME_LENGTH)
    .join('');

/** A learner's face: the one they chose, or one that stays the same for their id. */
export const faceOf = (learner: Learner): Face =>
  learner.face ?? faceForId(learner.id, FIRST_LEARNER);

/** Names compared as a person reads them: the same letters, spaces and case aside. */
export const sameName = (a: string, b: string): boolean => {
  const read = (name: string) => name.replace(/\s+/g, ' ').trim().toLocaleLowerCase();
  return read(a) !== '' && read(a) === read(b);
};

/** The one learner there was before learners, named as the certificate was. */
export const onlyLearner = (name: string): Learners => ({
  list: [{ id: FIRST_LEARNER, name: keptName(name) }],
  current: FIRST_LEARNER,
});

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/**
 * The learners as stored, keeping what makes sense; when nothing (or nothing usable) is stored,
 * the one learner there always was, with `firstName`, the certificate's name.
 */
export function readLearners(raw: string | null, firstName: string): Learners {
  let data: unknown = null;
  try {
    data = raw === null ? null : JSON.parse(raw);
  } catch {
    data = null;
  }
  if (!isObject(data) || !Array.isArray(data.list)) return onlyLearner(firstName);
  const list: Learner[] = [];
  for (const each of data.list as unknown[]) {
    if (!isObject(each) || typeof each.id !== 'string' || !LEARNER_ID.test(each.id)) continue;
    if (list.some((learner) => learner.id === each.id)) continue;
    const face = readFace(each.face);
    list.push({
      id: each.id,
      name: typeof each.name === 'string' ? keptName(each.name) : '',
      ...(face ? { face } : {}),
    });
    if (list.length >= MAX_LEARNERS) break;
  }
  if (list.length === 0) return onlyLearner(firstName);
  const current =
    typeof data.current === 'string' && list.some((learner) => learner.id === data.current)
      ? data.current
      : list[0]!.id;
  return { list, current };
}

export const learnersText = (learners: Learners): string =>
  JSON.stringify({ list: learners.list, current: learners.current });

/** The learner the Learn pages show. */
export const currentLearner = (learners: Learners): Learner =>
  learners.list.find((learner) => learner.id === learners.current) ?? learners.list[0]!;

/** A new learner's id: letters and digits, not one of `taken`. */
export function newLearnerId(taken: readonly string[], random: () => number = Math.random): string {
  for (;;) {
    const id = Array.from({ length: 8 }, () =>
      'abcdefghijklmnopqrstuvwxyz0123456789'.charAt(Math.floor(random() * 36)),
    ).join('');
    if (id !== FIRST_LEARNER && !taken.includes(id)) return id;
  }
}

/** A new learner, who becomes the one shown; unchanged when there are already MAX_LEARNERS. */
export function withLearner(learners: Learners, name: string, id: string, face?: Face): Learners {
  if (learners.list.length >= MAX_LEARNERS || learners.list.some((each) => each.id === id)) {
    return learners;
  }
  return {
    list: [...learners.list, { id, name: keptName(name), ...(face ? { face } : {}) }],
    current: id,
  };
}

export const renamed = (learners: Learners, id: string, name: string): Learners => ({
  ...learners,
  list: learners.list.map((each) => (each.id === id ? { ...each, name: keptName(name) } : each)),
});

/** The learner with another face. */
export const withFace = (learners: Learners, id: string, face: Face): Learners => ({
  ...learners,
  list: learners.list.map((each) => (each.id === id ? { ...each, face } : each)),
});

/** Another learner shown; unchanged for an id that is not a learner here. */
export const switched = (learners: Learners, id: string): Learners =>
  learners.list.some((each) => each.id === id) ? { ...learners, current: id } : learners;

/**
 * Without a learner; the one shown next is the learner before them in the list (or after, for the
 * first). Null for the only learner: there is always one.
 */
export function without(learners: Learners, id: string): Learners | null {
  const index = learners.list.findIndex((each) => each.id === id);
  if (index < 0) return learners;
  if (learners.list.length === 1) return null;
  const list = learners.list.filter((each) => each.id !== id);
  const current = learners.current === id ? list[Math.max(0, index - 1)]!.id : learners.current;
  return { list, current };
}
