/**
 * Lets a sound engine sleep while nothing sounds. A browser's AudioContext makes sound all the time
 * it runs, silence too: on a page left standing, four of them (ours and Blockly's three) took 6 %
 * of a processor and woke it some 800 times a second (2026-12-31), which a phone pays for from its
 * battery. Asleep they take nothing, and waking one takes less than a child can hear.
 */

/** How long nothing has sounded before the engine sleeps, ms: longer than any sound of ours. */
export const QUIET_MS = 10_000;

export type SoundEngine = Pick<AudioContext, 'state' | 'suspend' | 'resume'>;

export interface Sleeper {
  /** Something sounds now, or may in a moment: the engine wakes, and sleeps once it is quiet. */
  wake(): void;
  /** Something sounds until the answer is called: no sleep before that. */
  hold(): () => void;
  /** Nobody is there to hear it (the page is out of sight): asleep at once, whatever sounds. */
  away(): void;
  /** They are back: what still sounds is heard again. */
  back(): void;
  /** Whether it sleeps because of this, not because the browser has not let it start. */
  readonly asleep: boolean;
}

export function sleeper(engine: SoundEngine, quietMs = QUIET_MS): Sleeper {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let held = 0;
  let asleep = false;

  const sleep = () => {
    clearTimeout(timer);
    if (asleep || engine.state !== 'running') return;
    asleep = true;
    void engine.suspend().catch(() => undefined);
  };
  const rest = () => {
    clearTimeout(timer);
    if (held === 0) timer = setTimeout(sleep, quietMs);
  };
  const wake = () => {
    // After `suspend` the state is 'running' for a moment more: `asleep` knows better.
    if (asleep || engine.state === 'suspended') void engine.resume().catch(() => undefined);
    asleep = false;
    rest();
  };
  rest();

  return {
    wake,
    hold: () => {
      held += 1;
      wake();
      let on = true;
      return () => {
        if (!on) return;
        on = false;
        held -= 1;
        rest();
      };
    },
    away: sleep,
    back: () => {
      if (held > 0) wake();
    },
    get asleep() {
      return asleep;
    },
  };
}

/**
 * The same for an engine somebody else plays on, who wakes it themselves: Blockly makes one for
 * each workspace and flyout, for beeps it hardly ever gives (it resumes a suspended one before it
 * plays). Each time it runs it is put to sleep again after `quietMs`.
 */
export function sleepsUnlessPlayed(
  engine: SoundEngine & Pick<AudioContext, 'addEventListener'>,
  quietMs = QUIET_MS,
): void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const look = () => {
    clearTimeout(timer);
    if (engine.state !== 'running') return;
    timer = setTimeout(() => void engine.suspend().catch(() => undefined), quietMs);
  };
  engine.addEventListener('statechange', look);
  look();
}
