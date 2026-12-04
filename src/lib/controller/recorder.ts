/**
 * Recording a drive of your own (ADR 0022, unit 8): an Xbox controller plugged into the computer,
 * read through the browser's Gamepad API, made into a recording (./tape.ts) that the simulation
 * plays back to the program, as it plays a driver's recording.
 *
 * The Gamepad API's "standard" layout (W3C Gamepad, "Remapping",
 * https://www.w3.org/TR/gamepad/#remapping): axes 0 and 1 are the left stick's x and y, 2 and 3
 * the right stick's, each -1 to 1 with y counted DOWN; buttons 0 to 16 are A, B, X, Y, LB, RB, LT,
 * RT, View (back), Menu (start), the left and right stick presses, the D-pad up, down, left and
 * right, and the Xbox button; LT and RT have a value from 0 to 1. Pybricks counts the sticks'
 * y UP and gives -100 to 100, and the triggers 0 to 100 (cited in ../blocks/pybricks.ts), so the
 * values are turned over and scaled here.
 *
 * Small values are taken as 0, as the hub's XboxController does with its default dead zone of 10
 * (../blocks/pybricks.ts), and values are rounded to steps of 5, so a recording holds only the
 * moments where the driver's hands changed.
 */
import type { ControllerMoment, ControllerTape } from './tape';
import type { XboxButtonName } from './xbox';

/** One reading of the gamepad: what `navigator.getGamepads()` gives, reduced to numbers. */
export interface GamepadSample {
  /** ms from the start of the recording. */
  readonly t: number;
  readonly axes: readonly number[];
  /** Each button's value, 0 to 1 (pressed is 1 for most). */
  readonly buttons: readonly number[];
}

/** The standard layout's buttons, by index, as Pybricks names them. */
export const STANDARD_BUTTONS: readonly (XboxButtonName | null)[] = [
  'A',
  'B',
  'X',
  'Y',
  'LB',
  'RB',
  null, // LT: a trigger, read as a value
  null, // RT
  'VIEW',
  'MENU',
  'LJ',
  'RJ',
  'UP',
  'DOWN',
  'LEFT',
  'RIGHT',
  'GUIDE',
];

/** The hub's default dead zone, in percent. */
export const DEAD_ZONE = 10;
/** Values are kept in steps of this, in percent. */
const STEP = 5;
/** How long a recording may be, ms: a WRO run's two minutes. */
export const MAX_RECORDING_MS = 120_000;
/** Before the first move: the program's two beeps (./tape.ts's recordings wait the same). */
export const LEAD_IN_MS = 500;
/**
 * The most moments a recording keeps, and the most letters in a moment's words: a made level's
 * file keeps no more (ADR 0023 D14), so a recording always fits in one.
 */
export const MAX_TAPE_MOMENTS = 2000;
export const MAX_MOMENT_WORDS = 80;
/**
 * Changes closer than this to the moment before join it: a moment holds at least this long, so
 * two minutes of steering keep at most about 1200 moments, however fast the screen draws.
 */
export const MIN_MOMENT_MS = 100;

/** Words cut to fit a moment. */
const fit = (words: string) =>
  words.length <= MAX_MOMENT_WORDS ? words : `${words.slice(0, MAX_MOMENT_WORDS - 1)}…`;

const percent = (value: number | undefined, flip = false) => {
  const raw = Math.max(-1, Math.min(1, value ?? 0)) * (flip ? -100 : 100);
  if (Math.abs(raw) < DEAD_ZONE) return 0;
  return Math.round(raw / STEP) * STEP + 0; // + 0 turns -0 into 0
};

const trigger = (value: number | undefined) => {
  const raw = Math.max(0, Math.min(1, value ?? 0)) * 100;
  return raw < DEAD_ZONE ? 0 : Math.round(raw / STEP) * STEP;
};

export interface Hands {
  readonly left: readonly [number, number];
  readonly right: readonly [number, number];
  readonly triggers: readonly [number, number];
  readonly buttons: readonly XboxButtonName[];
}

/** A sample as the program would read it. */
export function handsOf(sample: GamepadSample): Hands {
  return {
    left: [percent(sample.axes[0]), percent(sample.axes[1], true)],
    right: [percent(sample.axes[2]), percent(sample.axes[3], true)],
    triggers: [trigger(sample.buttons[6]), trigger(sample.buttons[7])],
    buttons: STANDARD_BUTTONS.flatMap((name, index) =>
      name && (sample.buttons[index] ?? 0) > 0.5 ? [name] : [],
    ),
  };
}

const same = (a: Hands, b: Hands) =>
  a.left[0] === b.left[0] &&
  a.left[1] === b.left[1] &&
  a.right[0] === b.right[0] &&
  a.right[1] === b.right[1] &&
  a.triggers[0] === b.triggers[0] &&
  a.triggers[1] === b.triggers[1] &&
  a.buttons.join() === b.buttons.join();

/** What the hands do, in short words: "left stick 0 across, 100 up · A". */
export function handsWords(hands: Hands): string {
  const parts: string[] = [];
  const stick = (name: string, [x, y]: readonly [number, number]) => {
    if (x !== 0 || y !== 0) parts.push(`${name} stick ${x} across, ${y} up`);
  };
  stick('left', hands.left);
  stick('right', hands.right);
  if (hands.triggers[0]) parts.push(`LT ${hands.triggers[0]}`);
  if (hands.triggers[1]) parts.push(`RT ${hands.triggers[1]}`);
  parts.push(...hands.buttons);
  return parts.length ? parts.join(' · ') : 'nothing pressed';
}

/**
 * The recording made from the samples: the controller connecting at 0, the driver's hands from
 * LEAD_IN_MS on, a moment each time they change, and Menu at the end, which ends the program.
 * Samples after MAX_RECORDING_MS are left out.
 */
export function tapeFromSamples(samples: readonly GamepadSample[]): ControllerTape {
  const moments: ControllerMoment[] = [{ atMs: 0, words: 'The controller connects: two beeps' }];
  let last: Hands | null = null;
  let end = 0;
  for (const sample of samples) {
    if (sample.t < 0 || sample.t > MAX_RECORDING_MS) continue;
    const hands = handsOf(sample);
    end = Math.max(end, sample.t);
    // MENU would end the program at once: it is the recording's own end.
    const kept = { ...hands, buttons: hands.buttons.filter((name) => name !== 'MENU') };
    if (last && same(kept, last)) continue;
    let atMs = Math.round(LEAD_IN_MS + sample.t);
    if (atMs <= moments.at(-1)!.atMs) moments.pop();
    if (!last && handsWords(kept) === 'nothing pressed') {
      last = kept;
      continue;
    }
    last = kept;
    // A change soon after the one before takes its place, at its time.
    if (moments.length > 1 && atMs - moments.at(-1)!.atMs < MIN_MOMENT_MS) {
      atMs = moments.pop()!.atMs;
    }
    // Room is kept for Menu at the end.
    if (moments.length >= MAX_TAPE_MOMENTS - 1) break;
    moments.push({
      atMs,
      ...(kept.left[0] || kept.left[1] ? { left: kept.left } : {}),
      ...(kept.right[0] || kept.right[1] ? { right: kept.right } : {}),
      ...(kept.triggers[0] || kept.triggers[1] ? { triggers: kept.triggers } : {}),
      ...(kept.buttons.length ? { buttons: kept.buttons } : {}),
      words: fit(handsWords(kept)),
    });
  }
  const stopAt = Math.max(moments.at(-1)!.atMs + 100, Math.round(LEAD_IN_MS + end + 100));
  moments.push({ atMs: stopAt, buttons: ['MENU'], words: 'Menu: the program ends' });
  return moments;
}
