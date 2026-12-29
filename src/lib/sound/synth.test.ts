import { describe, expect, it } from 'vitest';
import { EFFECTS, MotorVoice, Rev, makeNoise, playRecipe } from './synth';

/** An AudioParam that remembers what was asked of it. */
class FakeParam {
  value = 0;
  readonly calls: [string, number, number][] = [];
  setValueAtTime(value: number, at: number) {
    this.calls.push(['set', value, at]);
    return this;
  }
  linearRampToValueAtTime(value: number, at: number) {
    this.calls.push(['linear', value, at]);
    return this;
  }
  exponentialRampToValueAtTime(value: number, at: number) {
    // The Web Audio API throws for 0 or less here.
    if (!(value > 0)) throw new RangeError('exponential ramp to ' + value);
    this.calls.push(['exponential', value, at]);
    return this;
  }
  setTargetAtTime(value: number, at: number) {
    this.calls.push(['target', value, at]);
    return this;
  }
  cancelScheduledValues() {
    return this;
  }
}

class FakeNode {
  readonly connected: FakeNode[] = [];
  connect(to: FakeNode) {
    this.connected.push(to);
    return to;
  }
}

class FakeSource extends FakeNode {
  started: number | null = null;
  stopped: number | null = null;
  readonly frequency = new FakeParam();
  readonly detune = new FakeParam();
  type = 'sine';
  buffer: unknown = null;
  loop = false;
  start(at: number) {
    if (this.started !== null) throw new Error('started twice');
    this.started = at;
  }
  stop(at: number) {
    if (this.started === null) throw new Error('stopped before it started');
    this.stopped = at;
  }
}

class FakeContext {
  readonly sampleRate = 8000;
  currentTime = 1;
  readonly sources: FakeSource[] = [];
  readonly gains: { gain: FakeParam }[] = [];
  createOscillator() {
    const source = new FakeSource();
    this.sources.push(source);
    return source;
  }
  createBufferSource() {
    return this.createOscillator();
  }
  createGain() {
    const node = Object.assign(new FakeNode(), { gain: new FakeParam() });
    this.gains.push(node);
    return node;
  }
  createBiquadFilter() {
    return Object.assign(new FakeNode(), {
      type: 'lowpass',
      frequency: new FakeParam(),
      Q: new FakeParam(),
    });
  }
  createBuffer(_channels: number, length: number) {
    const data = new Float32Array(length);
    return { duration: length / this.sampleRate, getChannelData: () => data };
  }
}

const fake = () => {
  const context = new FakeContext();
  const out = new FakeNode();
  const noise = makeNoise(context as unknown as BaseAudioContext);
  return { context, out, noise };
};

describe('the sounds', () => {
  it('make a second of noise between -1 and 1', () => {
    const { noise } = fake();
    const samples = noise.getChannelData(0);
    expect(samples.length).toBe(8000);
    expect(samples.every((sample) => sample >= -1 && sample <= 1)).toBe(true);
  });

  it.each(EFFECTS)('“%s” starts, stops within a second, and stays quiet', (effect) => {
    const { context, out, noise } = fake();
    playRecipe(
      context as unknown as BaseAudioContext,
      out as unknown as AudioNode,
      noise,
      effect,
      2,
    );
    expect(context.sources.length).toBeGreaterThan(0);
    for (const source of context.sources) {
      expect(source.started).toBeGreaterThanOrEqual(2);
      expect(source.stopped).toBeGreaterThan(source.started!);
      expect(source.stopped).toBeLessThan(3);
    }
    // Every part of it is loud at most 0.6, and ends silent.
    for (const { gain } of context.gains) {
      const peaks = gain.calls.map(([, value]) => value);
      expect(Math.max(...peaks)).toBeLessThanOrEqual(0.6);
      expect(gain.calls.at(-1)?.[1]).toBeLessThan(0.001);
    }
  });

  it('tick no harder for the mouse on a card than for a dial, yet loud enough to be heard', () => {
    const loudest = (effect: 'hover' | 'tick') => {
      const { context, out, noise } = fake();
      playRecipe(
        context as unknown as BaseAudioContext,
        out as unknown as AudioNode,
        noise,
        effect,
        2,
      );
      return Math.max(...context.gains.flatMap(({ gain }) => gain.calls.map(([, value]) => value)));
    };
    expect(loudest('hover')).toBeLessThan(loudest('tick'));
    // At a third of that, nobody heard it on a laptop.
    expect(loudest('hover')).toBeGreaterThan(loudest('tick') / 2);
  });

  it('rev on from where they are when a speed changes again soon', () => {
    const { context, out } = fake();
    const rev = new Rev(context as unknown as BaseAudioContext, out as unknown as AudioNode);
    rev.play(0.2, 1);
    rev.play(0.8, 1.1);
    expect(context.sources.length).toBe(1);
    rev.play(0.5, 3);
    expect(context.sources.length).toBe(2);
  });

  it('let a motor follow its speed and fade by itself when nothing sets it', () => {
    const { context, out, noise } = fake();
    const voice = new MotorVoice(
      context as unknown as BaseAudioContext,
      out as unknown as AudioNode,
      noise,
      0,
    );
    voice.set(400, 1);
    const amp = context.gains.find((each) => each.gain.calls.some(([, v]) => v > 0.05))!;
    const targets = amp.gain.calls.filter(([kind]) => kind === 'target');
    // Up to its level now, then back to 0 a moment later unless set again.
    expect(targets.at(-2)?.[1]).toBeGreaterThan(0);
    expect(targets.at(-1)?.[1]).toBe(0);
    voice.stop();
    expect(context.sources.every((source) => source.stopped !== null)).toBe(true);
  });
});
