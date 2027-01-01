/**
 * Plays MatPilot's sounds in this browser (./synth.ts makes them), when their switch is on
 * (./settings.ts). One AudioContext for the page, made at the first press or key, since browsers
 * let a page make sound only after the person has done something on it. Where there is no Web
 * Audio (a test, an old browser), every call does nothing.
 */
import type { BlockCue } from './block-cues';
import { motorTone, type MotorSpeeds } from './motor';
import { soundSettings } from './settings';
import { sleeper, type Sleeper } from './sleep';
import { MotorVoice, Rev, makeNoise, playRecipe, type Effect } from './synth';

interface Output {
  readonly context: AudioContext;
  /** Lets the context sleep while nothing sounds (./sleep.ts). */
  readonly sleep: Sleeper;
  readonly effects: GainNode;
  readonly motors: GainNode;
  readonly noise: AudioBuffer;
  readonly rev: Rev;
}

let output: Output | null = null;
let unlocking = false;

function audioContextClass(): typeof AudioContext | null {
  if (typeof window === 'undefined') return null;
  const own = window as unknown as {
    AudioContext?: typeof AudioContext;
    webkitAudioContext?: typeof AudioContext;
  };
  return own.AudioContext ?? own.webkitAudioContext ?? null;
}

function makeOutput(): Output | null {
  if (output) return output;
  const Context = audioContextClass();
  if (!Context) return null;
  try {
    const context = new Context();
    // A gentle limiter keeps several sounds at once from clipping.
    const limiter = context.createDynamicsCompressor();
    limiter.threshold.value = -12;
    limiter.ratio.value = 6;
    limiter.connect(context.destination);
    const effects = context.createGain();
    effects.gain.value = 0.7;
    effects.connect(limiter);
    const motors = context.createGain();
    motors.gain.value = 1;
    motors.connect(limiter);
    const sleep = sleeper(context);
    // Out of sight a run's playback stands still, and its motors would whine on at one pitch.
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) sleep.away();
      else sleep.back();
    });
    output = {
      context,
      sleep,
      effects,
      motors,
      noise: makeNoise(context),
      rev: new Rev(context, effects),
    };
    return output;
  } catch {
    return null;
  }
}

/** The output, woken if it sleeps; null where it cannot play now. */
function ready(): Output | null {
  const out = output;
  if (!out) return null;
  out.sleep.wake();
  return out.context.state === 'closed' ? null : out;
}

/**
 * Makes the page's sound ready at the first press, tap or key anywhere on it (the browsers' rule
 * above). Called by every page with sounds; it does its work once.
 */
export function primeSound(): void {
  if (unlocking || typeof document === 'undefined' || !audioContextClass()) return;
  unlocking = true;
  const unlock = () => {
    const out = makeOutput();
    // Awake before the sound the press may make; with every sound switched off it can sleep on.
    const { effects, motors } = soundSettings();
    if (effects || motors) out?.sleep.wake();
  };
  // `click` too: the press that surely counts as one in every browser.
  for (const kind of ['pointerdown', 'keydown', 'touchend', 'click'] as const) {
    document.addEventListener(kind, unlock, { capture: true, passive: true });
  }
}

/** The least time between two of the same click, s: a fast dial still clicks, not buzzes. */
const REPEAT_GAP: Partial<Record<Effect, number>> = {
  tick: 0.03,
  select: 0.05,
  hover: 0.06,
  snap: 0.05,
  place: 0.05,
  // Several blocks taken away at once (a shared variable's) crumple once.
  remove: 0.08,
  // Flags reached together, or one after another in a moment, chime once.
  flag: 0.15,
};
const lastPlayed = new Map<Effect, number>();

/** Plays an effect now, if effects are on. */
export function playEffect(effect: Effect): void {
  if (!soundSettings().effects) return;
  // Pressing Run is itself a press: the context may be made here.
  const out = ready() ?? (effect === 'start' ? makeOutput() : null);
  if (!out) return;
  const now = out.context.currentTime;
  const gap = REPEAT_GAP[effect];
  const last = lastPlayed.get(effect);
  if (gap !== undefined && last !== undefined && now - last < gap) return;
  lastPlayed.set(effect, now);
  try {
    playRecipe(out.context, out.effects, out.noise, effect, now + 0.005);
  } catch {
    // A sound is never worth an error on the page.
  }
}

/**
 * Plays the tick of the mouse coming onto a picture card. Pointing is no press, so a browser may
 * still keep the page silent (above): then nothing is played, nor kept to be heard all at once at
 * the first press. The output is tried all the same, for some browsers let a site someone has
 * already used make sound at once.
 */
export function playHover(): void {
  if (!soundSettings().effects) return;
  const out = makeOutput();
  if (out?.context.state === 'running' || out?.sleep.asleep) playEffect('hover');
}

/** Plays the sound of a change to the blocks. */
export function playCue(cue: BlockCue): void {
  if (cue.kind !== 'rev') {
    playEffect(cue.kind);
    return;
  }
  if (!soundSettings().effects) return;
  const out = ready();
  if (!out) return;
  try {
    out.rev.play(cue.share, out.context.currentTime + 0.005);
  } catch {
    // As above.
  }
}

/** The motors' sound while a run plays: one robot's wheels and moving parts per `set`. */
export interface MotorSound {
  /** Moves robot `robot`'s motors to these speeds. */
  set(robot: number, speeds: MotorSpeeds): void;
  stop(): void;
}

/**
 * Starts the motors' sound for `robots` robots (a team has two, ADR 0026), or gives null if the
 * motors' sound is off or cannot play.
 */
export function startMotorSound(robots: number): MotorSound | null {
  if (!soundSettings().motors) return null;
  const out = ready();
  if (!out) return null;
  type Robot = { left: MotorVoice; right: MotorVoice; parts: MotorVoice[] };
  const team: Robot[] = [];
  try {
    for (let i = 0; i < robots; i += 1) {
      // Each robot a little apart in pitch, and its two wheels a little apart too.
      const cents = i * 40;
      team.push({
        left: new MotorVoice(out.context, out.motors, out.noise, cents - 6),
        right: new MotorVoice(out.context, out.motors, out.noise, cents + 6),
        parts: [],
      });
    }
  } catch {
    for (const robot of team) for (const voice of [robot.left, robot.right]) voice.stop();
    return null;
  }
  const release = out.sleep.hold();
  let stopped = false;
  return {
    set(index, speeds) {
      const robot = team[index];
      if (!robot || stopped) return;
      try {
        for (const [voice, speed] of [
          [robot.left, speeds.left],
          [robot.right, speeds.right],
        ] as const) {
          const tone = motorTone(speed);
          voice.set(tone.frequency, tone.level);
        }
        speeds.parts.forEach((speed, i) => {
          // A moving part's motor, a little higher: a smaller motor, geared down.
          robot.parts[i] ??= new MotorVoice(out.context, out.motors, out.noise, 300 + i * 50);
          const tone = motorTone(speed);
          robot.parts[i].set(tone.frequency, tone.level * 0.8);
        });
      } catch {
        // As above.
      }
    },
    stop() {
      if (stopped) return;
      stopped = true;
      release();
      for (const robot of team) {
        for (const voice of [robot.left, robot.right, ...robot.parts]) {
          try {
            voice.stop();
          } catch {
            // Already stopped.
          }
        }
      }
    },
  };
}
