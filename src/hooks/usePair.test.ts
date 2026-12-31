// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { READY_FACES } from '@/lib/learn/faces';
import { LEARNERS_KEY, progressKey } from '@/lib/learn/learners';
import { PAIR_KEY, PAIR_LASTS_MS } from '@/lib/learn/pair';
import {
  NO_PROGRESS,
  levelProgress,
  withPass,
  withProgram,
  type Progress,
} from '@/lib/learn/progress';
import { programWorkspace, type WorkspaceState } from '@/lib/learn/program';
import { keepWatch } from '@/lib/storage/keep';
import { useLearners, type LearnersStore } from './useLearners';
import { useLearnProgress } from './useLearn';
import { usePair, type PairStore, type StartPrograms } from './usePair';

/** One page of the site, with everything of it a test presses. */
let page: PairStore & {
  learners: LearnersStore;
  pass: (level: string, stars: number, blocks: number, starts?: StartPrograms) => void;
};
function Page() {
  const learners = useLearners();
  const { pass } = useLearnProgress();
  const pair = usePair();
  // eslint-disable-next-line react-hooks/globals
  page = { ...pair, learners, pass };
  return null;
}

const program = (n: number) =>
  ({ blocks: { blocks: [{ type: 'mp_move', x: n }] } }) as WorkspaceState;
/** What a level starts with here: “when the program starts”, and nothing under it. */
const starts = (level: string): StartPrograms => ({ [level]: programWorkspace([]) });
const kept = (id: string) =>
  JSON.parse(localStorage.getItem(progressKey(id)) ?? 'null') as Progress | null;
const put = (id: string, progress: Progress) =>
  localStorage.setItem(progressKey(id), JSON.stringify(progress));

let root: Root;
const open = () => {
  root = createRoot(document.body.appendChild(document.createElement('div')));
  act(() => root.render(createElement(Page)));
};

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  localStorage.clear();
  sessionStorage.clear();
  localStorage.setItem(
    LEARNERS_KEY,
    JSON.stringify({
      list: [
        { id: 'first', name: 'Ploy' },
        { id: 'ton00001', name: 'Ton' },
        { id: 'mint0001', name: 'Mint' },
      ],
      current: 'first',
    }),
  );
});
afterEach(() => {
  act(() => {
    page.alone();
    root.unmount();
  });
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('two at one computer, on a page', () => {
  it('gives a level’s stars to one learner alone until a friend sits down', () => {
    open();
    expect(page.pair).toBeNull();
    act(() => page.pass('moves-1', 3, 2));
    expect(kept('ton00001')).toBeNull();
    expect(sessionStorage.length).toBe(0);
  });

  it('gives both the stars, each their own best, and nobody else', () => {
    put('first', withProgram(NO_PROGRESS, 'moves-2', program(1)));
    put('ton00001', withPass(NO_PROGRESS, 'moves-1', 3, 2));
    open();
    act(() => page.sitDown('ton00001'));
    act(() => page.pass('moves-1', 1, 5));
    act(() => page.pass('moves-2', 2, 4, starts('moves-2')));
    expect(levelProgress(kept('first')!, 'moves-1').stars).toBe(1);
    expect(levelProgress(kept('ton00001')!, 'moves-1')).toMatchObject({ stars: 3, blocks: 2 });
    expect(levelProgress(kept('ton00001')!, 'moves-2')).toMatchObject({ stars: 2, passed: true });
    expect(levelProgress(kept('ton00001')!, 'moves-2').program).toMatchObject(program(1));
    expect(kept('mint0001')).toBeNull();
  });

  it('gives the program to a friend who only opened the level, and leaves them one of their own', async () => {
    // The editor keeps the start program, with ids and places, as soon as a level is opened.
    const justOpened = {
      blocks: { languageVersion: 0, blocks: [{ type: 'mp_program', id: 'q1', x: 40, y: 41 }] },
    } as WorkspaceState;
    const own = programWorkspace([{ type: 'mp_move' }]);
    put(
      'first',
      withProgram(withProgram(NO_PROGRESS, 'moves-1', program(1)), 'moves-2', program(2)),
    );
    put('ton00001', withProgram(withProgram(NO_PROGRESS, 'moves-1', justOpened), 'moves-2', own));
    open();
    act(() => page.sitDown('ton00001'));
    const theirs = (level: string) => levelProgress(kept('ton00001')!, level);
    act(() => page.pass('moves-1', 3, 2, starts('moves-1')));
    act(() => page.pass('moves-2', 3, 2, starts('moves-2')));
    expect([theirs('moves-1').stars, theirs('moves-2').stars]).toEqual([3, 3]);
    await vi.waitFor(() => expect(theirs('moves-1').program).toMatchObject(program(1)), 20_000);
    expect(theirs('moves-2').program).toMatchObject(own);
    expect(theirs('moves-1').stars).toBe(3);
  });

  it('changes over at the next level opened after a pass, and at a press', () => {
    open();
    act(() => page.sitDown('ton00001'));
    const presses = () => page.pair!.presses.name;
    expect([presses(), page.pair!.tells.name]).toEqual(['Ploy', 'Ton']);
    act(() => void expect(page.openLevel('moves-1')).toBe(false));
    act(() => page.pass('moves-1', 3, 2));
    act(() => void expect(page.openLevel('moves-1')).toBe(false));
    expect(presses()).toBe('Ploy');
    act(() => void expect(page.openLevel('moves-2')).toBe(true));
    expect(presses()).toBe('Ton');
    act(() => page.changeOver());
    expect(presses()).toBe('Ploy');
  });

  it('shows the friend’s new name and face, and lets them go when they are removed', () => {
    open();
    act(() => page.sitDown('ton00001'));
    act(() => page.learners.change('ton00001', 'Tong', READY_FACES[8]!));
    expect(page.pair!.partner).toMatchObject({ name: 'Tong', face: READY_FACES[8]! });
    act(() => page.learners.remove('ton00001'));
    expect(page.pair).toBeNull();
    act(() => page.pass('moves-1', 3, 2));
    expect(kept('ton00001')).toBeNull();
  });

  it('ends when another learner’s page is shown, and does not come back with the first', () => {
    open();
    act(() => page.sitDown('ton00001'));
    act(() => page.learners.switchTo('mint0001'));
    expect(page.pair).toBeNull();
    act(() => page.learners.switchTo('first'));
    expect(page.pair).toBeNull();
  });

  it('a new friend sits down without taking the page', () => {
    open();
    act(() => {
      const id = page.learners.addBeside('Nok', READY_FACES[4]!);
      page.sitDown(id!);
    });
    expect(page.learners.current.name).toBe('Ploy');
    expect(page.pair!.partner.name).toBe('Nok');
  });

  it('stays while the page is used, and ends after an hour of nobody', () => {
    vi.useFakeTimers({ now: Date.UTC(2027, 0, 11, 3) });
    open();
    act(() => page.sitDown('ton00001'));
    act(() => void vi.advanceTimersByTime(PAIR_LASTS_MS - 60_000));
    act(() => void document.body.dispatchEvent(new Event('pointerdown', { bubbles: true })));
    act(() => void vi.advanceTimersByTime(PAIR_LASTS_MS - 60_000));
    expect(page.pair).not.toBeNull();
    act(() => void vi.advanceTimersByTime(120_000));
    expect(page.pair).toBeNull();
    expect(sessionStorage.getItem(PAIR_KEY)).toBeNull();
  });

  it('with no room for the program keeps the friend’s stars; with none at all it says so', () => {
    put('first', withProgram(NO_PROGRESS, 'moves-1', program(1)));
    open();
    act(() => page.sitDown('ton00001'));
    const set = Storage.prototype.setItem;
    let room = 100;
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key, value) {
      if (key === progressKey('ton00001') && value.length > room) {
        throw new DOMException('full', 'QuotaExceededError');
      }
      set.call(this, key, value);
    });
    act(() => page.pass('moves-1', 3, 2, starts('moves-1')));
    expect(levelProgress(kept('ton00001')!, 'moves-1')).toMatchObject({ stars: 3, program: null });
    expect(keepWatch.shown).toEqual([]);

    room = 0;
    act(() => page.pass('moves-2', 2, 2));
    expect(keepWatch.shown).toEqual(['friend']);
    expect(levelProgress(kept('first')!, 'moves-2').stars).toBe(2);
    // Room again at the next pass: the friend gets both.
    room = Infinity;
    act(() => page.pass('moves-3', 1, 2));
    expect(keepWatch.shown).toEqual([]);
    expect(Object.keys(kept('ton00001')!.levels)).toEqual(['moves-1', 'moves-2', 'moves-3']);
  });
});
