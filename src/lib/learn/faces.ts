/**
 * The drawn faces learners choose from (ADR 0031, D4 as amended on 2026-12-29; the maintainer's ask
 * of that day: faces a child and a grown-up both like). MatPilot's own drawings, made of a few
 * parts: skin, hair and its colour, one extra and the ground behind. A face is these five choices
 * and nothing else: never a photo, and nothing sent anywhere. src/components/learn/LearnerFace.tsx
 * draws them.
 */

/** The hair, in the order the picker shows it. */
export const HAIR_STYLES = [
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
] as const;
export type HairStyle = (typeof HAIR_STYLES)[number];

export const FACE_EXTRAS = ['none', 'glasses', 'moustache', 'beard', 'cap'] as const;
export type FaceExtra = (typeof FACE_EXTRAS)[number];

/** Skin: its colour, and the shade of the ears, the neck and the face's edge. */
export const SKINS = [
  ['#ffe0c7', '#f7bf9b'],
  ['#f6cda6', '#e3a473'],
  ['#dda877', '#c08350'],
  ['#a96f45', '#875230'],
  ['#71462c', '#53301c'],
] as const;

export const HAIR_COLOURS = [
  '#2b2320',
  '#6b4028',
  '#b5722c',
  '#eebf52',
  '#c3c7ce',
  '#d8553a',
] as const;

/** The ground behind the face, and the clothes worn on it. */
export const GROUNDS = [
  ['#ffd66b', '#3b7dd8'],
  ['#9adcf7', '#e2574c'],
  ['#ffb3c7', '#2f9e6b'],
  ['#b9e6a8', '#8b5bd6'],
  ['#cdbcff', '#f08a24'],
  ['#ffc09a', '#1f9bb5'],
] as const;

export interface Face {
  readonly hair: HairStyle;
  readonly extra: FaceExtra;
  /** Places in SKINS, HAIR_COLOURS and GROUNDS. */
  readonly skin: number;
  readonly hairColour: number;
  readonly ground: number;
}

const face = (
  skin: number,
  hair: HairStyle,
  hairColour: number,
  extra: FaceExtra,
  ground: number,
): Face => ({ hair, extra, skin, hairColour, ground });

/** The ready faces, one press each: children first, then grown-ups. */
export const READY_FACES: readonly Face[] = [
  face(1, 'short', 0, 'none', 1),
  face(1, 'tails', 0, 'none', 2),
  face(0, 'spiky', 2, 'none', 3),
  face(3, 'curly', 0, 'none', 0),
  face(2, 'bob', 1, 'glasses', 4),
  face(2, 'scarf', 0, 'none', 3),
  face(4, 'short', 0, 'glasses', 5),
  face(0, 'long', 3, 'none', 1),
  face(1, 'side', 1, 'cap', 0),
  face(2, 'side', 0, 'beard', 4),
  face(1, 'bun', 4, 'glasses', 2),
  face(0, 'bald', 4, 'moustache', 5),
];

export const sameFace = (a: Face, b: Face): boolean =>
  a.hair === b.hair &&
  a.extra === b.extra &&
  a.skin === b.skin &&
  a.hairColour === b.hairColour &&
  a.ground === b.ground;

const isPlace = (value: unknown, of: readonly unknown[]): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= 0 && value < of.length;

/** A face as kept in this browser or in a backup, or null when it is not one. */
export function readFace(value: unknown): Face | null {
  if (typeof value !== 'object' || value === null) return null;
  const { hair, extra, skin, hairColour, ground } = value as Record<string, unknown>;
  const style = HAIR_STYLES.find((each) => each === hair);
  const more = FACE_EXTRAS.find((each) => each === extra);
  if (!style || !more) return null;
  if (!isPlace(skin, SKINS) || !isPlace(hairColour, HAIR_COLOURS) || !isPlace(ground, GROUNDS)) {
    return null;
  }
  return { hair: style, extra: more, skin, hairColour, ground };
}

/** The face shown for a learner who has not chosen one: always the same one for the same id. */
export function faceForId(id: string, first: string): Face {
  if (id === first) return READY_FACES[0]!;
  const sum = Array.from(id).reduce((so, letter) => (so * 31 + letter.charCodeAt(0)) % 9973, 7);
  return READY_FACES[1 + (sum % (READY_FACES.length - 1))]!;
}

/** The face offered first to a new learner: the first ready one nobody here has. */
export const freeFace = (taken: readonly Face[]): Face =>
  READY_FACES.find((each) => !taken.some((other) => sameFace(each, other))) ??
  READY_FACES[taken.length % READY_FACES.length]!;
