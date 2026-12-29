/**
 * MatPilot's sounds, made as they play with the Web Audio API from oscillators and noise: no
 * sound files, so nothing to fetch and nobody else's recording. Each is short and quiet, and none
 * copies another product's sound (the start sound is our own two notes, not a hub's).
 *
 * Every recipe takes the context, where its sound goes, and when it starts, so the tests can play
 * them into a pretend context (`synth.test.ts`).
 */

/**
 * The effects: putting blocks together, a dial's click, a choice, the mouse coming onto a picture
 * card, Run, a flag reached as a run plays, a pass, a try again.
 */
export type Effect =
  'snap' | 'place' | 'remove' | 'tick' | 'select' | 'hover' | 'start' | 'flag' | 'success' | 'fail';

export const EFFECTS: readonly Effect[] = [
  'snap',
  'place',
  'remove',
  'tick',
  'select',
  'hover',
  'start',
  'flag',
  'success',
  'fail',
];

/** The smallest gain an exponential ramp can reach: silence, to the ear. */
const SILENT = 0.0001;

interface Shape {
  /** Seconds after `at` that it starts. */
  readonly start?: number;
  readonly attack: number;
  readonly decay: number;
  readonly peak: number;
}

function envelope(gain: GainNode, at: number, shape: Shape): number {
  const begin = at + (shape.start ?? 0);
  const top = begin + shape.attack;
  const end = top + shape.decay;
  gain.gain.setValueAtTime(SILENT, begin);
  gain.gain.linearRampToValueAtTime(shape.peak, top);
  gain.gain.exponentialRampToValueAtTime(SILENT, end);
  return end;
}

/** One note: an oscillator whose pitch may slide from `frequency` to `to`. */
function tone(
  context: BaseAudioContext,
  out: AudioNode,
  at: number,
  note: Shape & {
    readonly type: OscillatorType;
    readonly frequency: number;
    readonly to?: number;
    /** A low-pass filter's cut-off, Hz, to soften a square or saw. */
    readonly soften?: number;
  },
): void {
  const oscillator = context.createOscillator();
  oscillator.type = note.type;
  const begin = at + (note.start ?? 0);
  oscillator.frequency.setValueAtTime(note.frequency, begin);
  const gain = context.createGain();
  const end = envelope(gain, at, note);
  if (note.to !== undefined) oscillator.frequency.exponentialRampToValueAtTime(note.to, end);
  if (note.soften !== undefined) {
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = note.soften;
    oscillator.connect(filter).connect(gain);
  } else {
    oscillator.connect(gain);
  }
  gain.connect(out);
  oscillator.start(begin);
  oscillator.stop(end + 0.02);
}

/** A burst of noise through a filter whose centre may slide from `frequency` to `to`. */
function hiss(
  context: BaseAudioContext,
  out: AudioNode,
  at: number,
  noise: AudioBuffer,
  burst: Shape & {
    readonly filter: BiquadFilterType;
    readonly frequency: number;
    readonly to?: number;
    readonly q?: number;
  },
): void {
  const source = context.createBufferSource();
  source.buffer = noise;
  const filter = context.createBiquadFilter();
  filter.type = burst.filter;
  const begin = at + (burst.start ?? 0);
  filter.frequency.setValueAtTime(burst.frequency, begin);
  if (burst.q !== undefined) filter.Q.value = burst.q;
  const gain = context.createGain();
  const end = envelope(gain, at, burst);
  if (burst.to !== undefined) filter.frequency.exponentialRampToValueAtTime(burst.to, end);
  source.connect(filter).connect(gain).connect(out);
  // A different stretch of the noise each time, so no two clicks sound quite alike.
  source.start(begin, Math.random() * Math.max(0, noise.duration - 0.5));
  source.stop(end + 0.02);
}

/** A second of white noise, made once per context. */
export function makeNoise(context: BaseAudioContext): AudioBuffer {
  const length = Math.round(context.sampleRate);
  const buffer = context.createBuffer(1, length, context.sampleRate);
  const samples = buffer.getChannelData(0);
  for (let i = 0; i < length; i += 1) samples[i] = Math.random() * 2 - 1;
  return buffer;
}

/** A little wobble in pitch, ±`share`, so repeated clicks are not machine-identical. */
const wobble = (share: number) => 1 + (Math.random() * 2 - 1) * share;

/** Plays one effect at `at` (the context's time). */
export function playRecipe(
  context: BaseAudioContext,
  out: AudioNode,
  noise: AudioBuffer,
  effect: Effect,
  at: number,
): void {
  switch (effect) {
    case 'snap':
      // A block clicking into place: a sharp click, a knock, and a short low thump under it.
      hiss(context, out, at, noise, {
        filter: 'bandpass',
        frequency: 2600 * wobble(0.06),
        q: 1.4,
        attack: 0.001,
        decay: 0.03,
        peak: 0.55,
      });
      tone(context, out, at, {
        type: 'triangle',
        frequency: 640 * wobble(0.04),
        to: 560,
        start: 0.004,
        attack: 0.002,
        decay: 0.05,
        peak: 0.2,
      });
      tone(context, out, at, {
        type: 'sine',
        frequency: 210,
        to: 95,
        attack: 0.002,
        decay: 0.09,
        peak: 0.55,
      });
      return;
    case 'place':
      // Put down on its own: a softer, duller knock.
      hiss(context, out, at, noise, {
        filter: 'lowpass',
        frequency: 900,
        attack: 0.002,
        decay: 0.06,
        peak: 0.35,
      });
      tone(context, out, at, {
        type: 'sine',
        frequency: 150 * wobble(0.04),
        to: 80,
        attack: 0.002,
        decay: 0.09,
        peak: 0.35,
      });
      return;
    case 'remove':
      // Into the bin: a short crumple, falling.
      hiss(context, out, at, noise, {
        filter: 'bandpass',
        frequency: 1600,
        to: 350,
        q: 2,
        attack: 0.01,
        decay: 0.2,
        peak: 0.4,
      });
      tone(context, out, at, {
        type: 'triangle',
        frequency: 300,
        to: 150,
        attack: 0.005,
        decay: 0.15,
        peak: 0.12,
      });
      return;
    case 'tick':
      // One click of a knob: a tiny, bright tick.
      hiss(context, out, at, noise, {
        filter: 'highpass',
        frequency: 3500,
        attack: 0.0005,
        decay: 0.012,
        peak: 0.45,
      });
      tone(context, out, at, {
        type: 'sine',
        frequency: 2300 * wobble(0.04),
        attack: 0.0005,
        decay: 0.025,
        peak: 0.12,
      });
      return;
    case 'select':
      // A choice made: a round tap.
      tone(context, out, at, {
        type: 'sine',
        frequency: 1050,
        to: 780,
        attack: 0.002,
        decay: 0.07,
        peak: 0.32,
      });
      hiss(context, out, at, noise, {
        filter: 'highpass',
        frequency: 4000,
        attack: 0.0005,
        decay: 0.008,
        peak: 0.15,
      });
      return;
    case 'hover':
      // The mouse coming onto a picture card: rounder than a dial's tick and about as loud to the
      // ear, though its highest point is lower. The first one, 10 dB below every other sound here,
      // was not heard at all on a laptop (the maintainer, 2026-12-29).
      hiss(context, out, at, noise, {
        filter: 'bandpass',
        frequency: 2600,
        q: 0.8,
        attack: 0.001,
        decay: 0.016,
        peak: 0.4,
      });
      tone(context, out, at, {
        type: 'sine',
        frequency: 1500 * wobble(0.03),
        to: 1200,
        attack: 0.001,
        decay: 0.06,
        peak: 0.27,
      });
      return;
    case 'start':
      // Run: two quick rising notes, like a robot waking.
      for (const [start, frequency, decay] of [
        [0, 587.33, 0.07],
        [0.1, 880, 0.16],
      ] as const) {
        tone(context, out, at, {
          type: 'square',
          frequency,
          soften: 2800,
          start,
          attack: 0.005,
          decay,
          peak: 0.14,
        });
        tone(context, out, at, {
          type: 'sine',
          frequency: frequency / 2,
          start,
          attack: 0.005,
          decay,
          peak: 0.12,
        });
      }
      return;
    case 'flag':
      // A flag reached as the run plays: a small chime, two quick notes up a fourth, the second
      // ringing a little. Lighter and shorter than a pass, so a pass still sounds like the end.
      for (const [start, frequency, decay, peak] of [
        [0, 1174.66, 0.08, 0.13],
        [0.07, 1567.98, 0.32, 0.16],
      ] as const) {
        tone(context, out, at, { type: 'triangle', frequency, start, attack: 0.004, decay, peak });
      }
      // A soft shine over the second note.
      tone(context, out, at, {
        type: 'sine',
        frequency: 3135.96,
        start: 0.07,
        attack: 0.006,
        decay: 0.2,
        peak: 0.035,
      });
      return;
    case 'success':
      // Passed: four bright notes going up, the last one ringing.
      [523.25, 659.25, 783.99, 1046.5].forEach((frequency, i) => {
        const last = i === 3;
        tone(context, out, at, {
          type: 'triangle',
          frequency,
          start: i * 0.075,
          attack: 0.006,
          decay: last ? 0.5 : 0.16,
          peak: 0.22,
        });
        if (last) {
          tone(context, out, at, {
            type: 'sine',
            frequency: frequency * 2,
            start: i * 0.075,
            attack: 0.01,
            decay: 0.4,
            peak: 0.06,
          });
        }
      });
      return;
    case 'fail':
      // Try again: two soft notes going down, the second bending lower. Not a buzzer.
      tone(context, out, at, {
        type: 'triangle',
        frequency: 392,
        soften: 1800,
        attack: 0.01,
        decay: 0.16,
        peak: 0.22,
      });
      tone(context, out, at, {
        type: 'triangle',
        frequency: 311.13,
        to: 277,
        soften: 1800,
        start: 0.19,
        attack: 0.01,
        decay: 0.34,
        peak: 0.22,
      });
      return;
  }
}

/**
 * A short rev for a speed, 0 to 1: a motor's whine sliding to its pitch. Played again before it
 * ends, it slides on from where it is (dragging a speed's lever revs up and down).
 */
export class Rev {
  private oscillator: OscillatorNode | null = null;
  private gain: GainNode | null = null;
  private endsAt = 0;

  constructor(
    private readonly context: BaseAudioContext,
    private readonly out: AudioNode,
  ) {}

  play(share: number, at: number): void {
    const frequency = 90 + 520 * Math.max(0, Math.min(1, share));
    if (!this.oscillator || !this.gain || at >= this.endsAt) {
      const oscillator = this.context.createOscillator();
      oscillator.type = 'sawtooth';
      oscillator.frequency.setValueAtTime(frequency * 0.7, at);
      const filter = this.context.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 1400;
      const gain = this.context.createGain();
      gain.gain.setValueAtTime(SILENT, at);
      oscillator.connect(filter).connect(gain).connect(this.out);
      oscillator.start(at);
      this.oscillator = oscillator;
      this.gain = gain;
    }
    const oscillator = this.oscillator;
    const gain = this.gain;
    oscillator.frequency.cancelScheduledValues(at);
    oscillator.frequency.setTargetAtTime(frequency, at, 0.03);
    gain.gain.cancelScheduledValues(at);
    gain.gain.setTargetAtTime(0.1 + 0.08 * share, at, 0.01);
    gain.gain.setTargetAtTime(SILENT, at + 0.12, 0.04);
    this.endsAt = at + 0.32;
    oscillator.stop(this.endsAt);
  }
}

/** How loud one motor's whine is at its loudest. */
const MOTOR_GAIN = 0.11;

/**
 * One motor's sound while a run plays: a whine (a saw and a square an octave below, softened)
 * and the gears' faint rattle (noise around a few times its pitch). `set` moves it to a speed's
 * tone; if nothing sets it for a moment (the page hidden, the playback stopped), it fades out by
 * itself.
 */
export class MotorVoice {
  private readonly whine: OscillatorNode;
  private readonly hum: OscillatorNode;
  private readonly filter: BiquadFilterNode;
  private readonly amp: GainNode;
  private readonly rattle: AudioBufferSourceNode;
  private readonly rattleFilter: BiquadFilterNode;
  private readonly rattleAmp: GainNode;

  constructor(
    private readonly context: BaseAudioContext,
    out: AudioNode,
    noise: AudioBuffer,
    /** A small detune, so two motors at one speed beat a little, as real ones do. */
    detune: number,
  ) {
    const now = context.currentTime;
    this.whine = context.createOscillator();
    this.whine.type = 'sawtooth';
    this.whine.detune.value = detune;
    this.hum = context.createOscillator();
    this.hum.type = 'square';
    this.hum.detune.value = detune;
    const humLevel = context.createGain();
    humLevel.gain.value = 0.35;
    this.filter = context.createBiquadFilter();
    this.filter.type = 'lowpass';
    this.filter.Q.value = 0.8;
    this.amp = context.createGain();
    this.amp.gain.setValueAtTime(0, now);
    this.whine.connect(this.filter);
    this.hum.connect(humLevel).connect(this.filter);
    this.filter.connect(this.amp).connect(out);

    this.rattle = context.createBufferSource();
    this.rattle.buffer = noise;
    this.rattle.loop = true;
    this.rattleFilter = context.createBiquadFilter();
    this.rattleFilter.type = 'bandpass';
    this.rattleFilter.Q.value = 3;
    this.rattleAmp = context.createGain();
    this.rattleAmp.gain.setValueAtTime(0, now);
    this.rattle.connect(this.rattleFilter).connect(this.rattleAmp).connect(out);

    this.whine.start(now);
    this.hum.start(now);
    this.rattle.start(now);
  }

  /** Moves to a tone: its pitch, Hz, and how loud, 0 to 1. */
  set(frequency: number, level: number): void {
    const now = this.context.currentTime;
    const smooth = 0.03;
    for (const [param, value] of [
      [this.whine.frequency, frequency],
      [this.hum.frequency, frequency / 2],
      [this.filter.frequency, frequency * 3.5],
      [this.rattleFilter.frequency, frequency * 5],
    ] as const) {
      param.cancelScheduledValues(now);
      param.setTargetAtTime(value, now, smooth);
    }
    for (const [param, value] of [
      [this.amp.gain, level * MOTOR_GAIN],
      [this.rattleAmp.gain, level * MOTOR_GAIN * 0.35],
    ] as const) {
      param.cancelScheduledValues(now);
      param.setTargetAtTime(value, now, smooth);
      // Unless set again soon, fade away: a hidden page or a stopped playback goes quiet.
      param.setTargetAtTime(0, now + 0.18, 0.06);
    }
  }

  stop(): void {
    const now = this.context.currentTime;
    for (const param of [this.amp.gain, this.rattleAmp.gain]) {
      param.cancelScheduledValues(now);
      param.setTargetAtTime(0, now, 0.03);
    }
    for (const node of [this.whine, this.hum, this.rattle]) node.stop(now + 0.2);
  }
}
