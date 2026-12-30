import { describe, expect, it } from 'vitest';
import { progressOfStars, packStars, unpackStars } from '../share/stars-link';
import { READY_FACES, type Face } from './faces';
import {
  FIRST_LEARNER,
  MAX_LEARNERS,
  faceOf,
  onlyLearner,
  switched,
  withFace,
  withLearner,
  type Learners,
} from './learners';
import {
  NO_PROGRESS,
  levelProgress,
  withJudged,
  withPass,
  withPlayed,
  withProgram,
  withReason,
  withWatch,
  type Progress,
} from './progress';
import { starsGained, takeStars, whoseStars, type CameStars, type StarsTo } from './stars-here';

const PLOY = READY_FACES[4]!;
const TON = READY_FACES[8]!;

/** What the other device gets, through a real link. */
function came(face: Face, progress: Progress): CameStars {
  const read = unpackStars(packStars(face, progress));
  if (!read.ok) throw new Error(read.said.key);
  return { face: read.face, progress: progressOfStars(read) };
}

const pass = (...levels: readonly (readonly [string, number])[]): Progress =>
  levels.reduce((so, [id, stars]) => withPass(so, id, stars, 9), NO_PROGRESS);

/** A device: its learners, and their progress. */
class Device {
  learners: Learners;
  readonly kept = new Map<string, Progress>();
  made = 0;
  constructor(learners: Learners = onlyLearner('')) {
    this.learners = learners;
  }
  readonly read = (id: string): Progress => this.kept.get(id) ?? NO_PROGRESS;
  whose = (stars: CameStars) => whoseStars(this.learners, this.read, stars);
  take(stars: CameStars, to: StarsTo) {
    const taken = takeStars(this.learners, this.read, stars, to);
    if (!taken) return null;
    this.learners = taken.learners;
    this.kept.set(taken.learner.id, taken.progress);
    return taken;
  }
  snapshot = () => JSON.stringify([this.learners, [...this.kept]]);
}

describe('stars from another device', () => {
  const link = came(
    PLOY,
    withPlayed(pass(['moves-1', 3], ['moves-2', 1], ['loops-1', 2]), 'loops-2'),
  );

  it('on a device where nobody has learned: no question, and their face with them', () => {
    const phone = new Device();
    expect(phone.whose(link)).toMatchObject({ kind: 'fresh' });
    const taken = phone.take(link, { learner: FIRST_LEARNER })!;
    expect(taken.gained).toBe(6);
    expect(phone.learners).toEqual({
      list: [{ id: FIRST_LEARNER, name: '', face: PLOY }],
      current: FIRST_LEARNER,
    });
    expect(phone.read(FIRST_LEARNER).last).toBe('loops-2');
  });

  it('opened again changes nothing, however often', () => {
    const phone = new Device();
    phone.take(link, { learner: FIRST_LEARNER });
    const before = phone.snapshot();
    for (let k = 0; k < 3; k += 1) {
      const whose = phone.whose(link);
      expect(whose).toMatchObject({ kind: 'here', learner: { id: FIRST_LEARNER } });
      expect(phone.take(link, { learner: FIRST_LEARNER })!.gained).toBe(0);
      expect(phone.snapshot()).toBe(before);
    }
  });

  it('opened on the device it was made on is known as well', () => {
    const tablet = new Device(withLearner(onlyLearner('Ton'), 'Ploy', 'ploy1', PLOY));
    tablet.kept.set('ploy1', pass(['moves-1', 3]));
    expect(tablet.whose(came(PLOY, tablet.read('ploy1')))).toMatchObject({
      kind: 'here',
      learner: { name: 'Ploy' },
    });
  });

  it('there and back, day after day, gives both devices the better of each level', () => {
    const tablet = new Device();
    const phone = new Device();
    tablet.learners = withFace(tablet.learners, FIRST_LEARNER, PLOY);
    const play = (device: Device, id: string, stars: number) =>
      device.kept.set(FIRST_LEARNER, withPass(device.read(FIRST_LEARNER), id, stars, 5));
    const carry = (from: Device, to: Device) => {
      const stars = came(PLOY, from.read(FIRST_LEARNER));
      const whose = to.whose(stars);
      if (whose.kind === 'ask') expect(whose.choices[0]).toMatchObject({ likely: true });
      to.take(stars, { learner: FIRST_LEARNER });
    };
    play(tablet, 'moves-1', 1);
    play(tablet, 'moves-2', 3);
    carry(tablet, phone);
    play(phone, 'moves-1', 3);
    play(phone, 'moves-3', 2);
    carry(phone, tablet);
    play(tablet, 'moves-3', 1);
    carry(tablet, phone);
    for (const device of [tablet, phone]) {
      const stars = Object.entries(device.read(FIRST_LEARNER).levels).map(([id, l]) => [
        id,
        l.stars,
      ]);
      expect(Object.fromEntries(stars)).toEqual({ 'moves-1': 3, 'moves-2': 3, 'moves-3': 2 });
      expect(device.learners.list).toHaveLength(1);
    }
  });

  it('asks where others learn: the same face first, then the one learning now', () => {
    let learners = withLearner(onlyLearner('Ton'), 'Mint', 'mint1', READY_FACES[1]!);
    learners = withLearner(learners, 'Ploy', 'ploy1', PLOY);
    const tablet = new Device(switched(learners, 'mint1'));
    tablet.kept.set('ploy1', pass(['moves-1', 3]));
    const whose = tablet.whose(link);
    expect(whose.kind).toBe('ask');
    if (whose.kind === 'fresh') throw new Error('nobody is new here');
    expect(whose.choices.map((each) => [each.learner.name, each.gains, each.likely])).toEqual([
      ['Ploy', 3, true],
      ['Mint', 6, false],
      ['Ton', 6, false],
    ]);
  });

  it('a face the page gave somebody is no sign that the stars are theirs', () => {
    // Bo plays on a school tablet as its first learner, who never chose a face. At home Ann is the
    // first learner, with the same given face, and Bo has a face chosen there.
    const given = faceOf({ id: FIRST_LEARNER, name: '' });
    const home = new Device(withLearner(onlyLearner('Ann'), 'Bo', 'bo1', PLOY));
    home.kept.set(FIRST_LEARNER, pass(['moves-1', 3]));
    const whose = home.whose(came(given, pass(['moves-1', 3], ['moves-2', 3])));
    if (whose.kind !== 'ask') throw new Error(whose.kind);
    expect(whose.choices.map((each) => each.likely)).toEqual([false, false]);
  });

  it('for somebody new leaves the others as they are', () => {
    const tablet = new Device(withFace(onlyLearner('Ton'), FIRST_LEARNER, TON));
    tablet.kept.set(FIRST_LEARNER, pass(['claw-1', 2]));
    const ton = JSON.stringify([tablet.learners.list[0], tablet.read(FIRST_LEARNER)]);
    const taken = tablet.take(link, { newLearner: 'new1' })!;
    expect(taken.gained).toBe(6);
    expect(JSON.stringify([tablet.learners.list[0], tablet.read(FIRST_LEARNER)])).toBe(ton);
    expect(tablet.learners.list[1]).toEqual({ id: 'new1', name: '', face: PLOY });
    expect(tablet.learners.current).toBe('new1');
    // And the same link again is known: no second new learner is offered first.
    expect(tablet.whose(link)).toMatchObject({ kind: 'here', learner: { id: 'new1' } });
  });

  it('takes nothing away: fewer stars, a program, a reason, a name and a face stay', () => {
    let mine = pass(['moves-1', 2], ['moves-2', 3], ['claw-1', 1]);
    mine = withProgram(mine, 'moves-1', { blocks: { blocks: [] } });
    mine = withReason(
      withJudged(withWatch(mine, 'moves-1', 'open'), 'moves-1', 'yes'),
      'moves-1',
      'It fits',
    );
    const tablet = new Device({
      list: [{ id: FIRST_LEARNER, name: 'Ton', face: TON }],
      current: FIRST_LEARNER,
    });
    tablet.kept.set(FIRST_LEARNER, mine);
    tablet.take(link, { learner: FIRST_LEARNER });
    const now = tablet.read(FIRST_LEARNER);
    expect(tablet.learners.list[0]).toEqual({ id: FIRST_LEARNER, name: 'Ton', face: TON });
    expect(now.levels['moves-1']).toEqual({ ...mine.levels['moves-1'], stars: 3 });
    expect(now.levels['moves-2']).toEqual(mine.levels['moves-2']);
    expect(now.levels['claw-1']).toEqual(mine.levels['claw-1']);
    expect(levelProgress(now, 'loops-1')).toMatchObject({ passed: true, stars: 2, program: null });
    expect(now.last).toBe('claw-1');
  });

  it('gives their face to a learner who chose neither a name nor a face, and to nobody else', () => {
    const one = (learner: { name: string; face?: Face }) => {
      const phone = new Device({
        list: [{ id: FIRST_LEARNER, ...learner }],
        current: FIRST_LEARNER,
      });
      phone.kept.set(FIRST_LEARNER, pass(['moves-1', 1]));
      expect(phone.whose(link).kind).toBe('ask');
      phone.take(link, { learner: FIRST_LEARNER });
      // On the way back the other device knows the face, and here the link is known again.
      return { phone, face: phone.learners.list[0]!.face };
    };
    const unnamed = one({ name: '' });
    expect(unnamed.face).toEqual(PLOY);
    expect(unnamed.phone.whose(link).kind).toBe('here');
    expect(one({ name: 'Ton' }).face).toBeUndefined();
    expect(one({ name: '', face: TON }).face).toEqual(TON);
  });

  it('counts what is new only, and a pass without a star as one', () => {
    const mine = pass(['moves-1', 2]);
    expect(starsGained(mine, pass(['moves-1', 1]))).toBe(0);
    expect(starsGained(mine, pass(['moves-1', 3], ['moves-2', 2]))).toBe(3);
    const bare: Progress = {
      levels: { 'moves-9': { passed: true, stars: 0, blocks: 0, program: null } },
    };
    expect(starsGained(mine, bare)).toBe(1);
    expect(starsGained(bare, bare)).toBe(0);
  });

  it('has no room for a learner more than there may be, and gives nothing to one who is gone', () => {
    let learners = onlyLearner('Ton');
    for (let k = 1; k < MAX_LEARNERS; k += 1) learners = withLearner(learners, `N${k}`, `n${k}`);
    const tablet = new Device(learners);
    expect(tablet.take(link, { newLearner: 'new1' })).toBeNull();
    expect(tablet.take(link, { learner: 'gone' })).toBeNull();
    expect(tablet.kept.size).toBe(0);
    expect(tablet.take(link, { learner: 'n3' })!.learners.current).toBe('n3');
  });

  it('with a face this page cannot draw still comes in, with a face nobody here has', () => {
    const tablet = new Device(withFace(onlyLearner('Ton'), FIRST_LEARNER, READY_FACES[0]!));
    tablet.kept.set(FIRST_LEARNER, pass(['claw-1', 2]));
    const taken = tablet.take({ ...link, face: null }, { newLearner: 'new1' })!;
    expect(taken.learner.face).toEqual(READY_FACES[1]);
  });
});
