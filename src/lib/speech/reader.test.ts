import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  AFTER_CANCEL_MS,
  LOOK_AGAIN_MS,
  RATE,
  SILENT_AFTER_MS,
  createReader,
  type Heard,
} from './reader';
import type { Voice } from './voices';

interface Said {
  readonly text: string;
  readonly voice: Voice;
  readonly rate: number;
  readonly heard: Heard;
}

const voice = (name: string, lang: string, localService = true): Voice => ({
  name,
  lang,
  voiceURI: name,
  localService,
  default: false,
});
const THAI = voice('Kanya', 'th-TH');
const ENGLISH = voice('Samantha', 'en-US');
const REMOTE = voice('Google US English', 'en-US', false);

/** A browser's speech: what it was told, and `now`, the utterance it speaks. */
function browser(voices: readonly Voice[]) {
  const queue: Said[] = [];
  const said: Said[] = [];
  const log: string[] = [];
  const speech = {
    voices,
    paused: false,
    get speaking() {
      return queue.length > 0;
    },
    get pending() {
      return queue.length > 1;
    },
    getVoices: () => speech.voices,
    speak: (utterance: Said) => {
      log.push(`speak ${utterance.text}`);
      said.push(utterance);
      queue.push(utterance);
      if (queue.length === 1) utterance.heard.started();
    },
    cancel: () => {
      log.push('cancel');
      const gone = queue.splice(0);
      gone.forEach((each, i) => each.heard.failed(i === 0 ? 'interrupted' : 'canceled'));
    },
    resume: () => {
      log.push('resume');
      speech.paused = false;
    },
  };
  /** The voice comes to the end of what it is saying. */
  const finish = () => {
    const done = queue.shift();
    queue[0]?.heard.started();
    done?.heard.ended();
  };
  const reader = createReader<Voice, Said>({
    speech,
    userAgent: 'a computer',
    utterance: (text, its, rate, heard) => ({ text, voice: its, rate, heard }),
    after: (ms, then) => {
      const timer = setTimeout(then, ms);
      return () => clearTimeout(timer);
    },
  });
  return { speech, reader, said, log, queue, finish };
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('Read to me (ADR 0043)', () => {
  it('reads at the press itself, sentence by sentence, with the device’s voice', () => {
    const { reader, said, finish } = browser([REMOTE, ENGLISH]);
    expect(said).toEqual([]);
    reader.press('goal', ['Goal: Go in. Then stop.'], 'en');
    // No timer has run: an iPhone wants the first words inside the press.
    expect(said.map((each) => each.text)).toEqual(['Goal: Go in.', 'Then stop.']);
    expect(said.every((each) => each.voice === ENGLISH && each.rate === RATE)).toBe(true);
    expect(reader.state().reading).toBe('goal');
    finish();
    expect(reader.state().reading).toBe('goal');
    finish();
    expect(reader.state()).toMatchObject({ reading: null, failed: null });
  });

  it('never speaks with a remote voice, nor with another language’s', () => {
    const { reader, said } = browser([REMOTE, THAI]);
    expect(reader.why(['Go in.'], 'en')).toBe('onlyRemote');
    reader.press('goal', ['Go in.'], 'en');
    expect(said).toEqual([]);
    expect(reader.state().reading).toBeNull();
    expect(reader.why(['เข้าไป'], 'th')).toBeNull();
    // English words quoted in a Thai text: the Thai voice, not the remote English one.
    reader.press('goal', ['ลอง “move forward”'], 'th');
    expect(said.map((each) => each.voice)).toEqual([THAI]);
  });

  it('stops at a second press, and what the voice still tells of it is not heard', () => {
    const { reader, said, log } = browser([ENGLISH]);
    reader.press('goal', ['One. Two.'], 'en');
    reader.press('goal', ['One. Two.'], 'en');
    expect(log.at(-1)).toBe('cancel');
    expect(reader.state()).toMatchObject({ reading: null, failed: null });
    said[0]!.heard.failed('synthesis-failed');
    expect(reader.state().failed).toBeNull();
    vi.runAllTimers();
    expect(said).toHaveLength(2);
  });

  it('reads another text in its place, a moment after the first is silent', () => {
    const { reader, said, queue } = browser([ENGLISH]);
    reader.press('goal', ['One.'], 'en');
    reader.press('hint-1', ['Two.'], 'en');
    expect(reader.state().reading).toBe('hint-1');
    expect(queue).toEqual([]);
    vi.advanceTimersByTime(AFTER_CANCEL_MS);
    expect(said.map((each) => each.text)).toEqual(['One.', 'Two.']);
    expect(reader.state().reading).toBe('hint-1');
  });

  it('is silent when stopped in that moment', () => {
    const { reader, said } = browser([ENGLISH]);
    reader.press('goal', ['One.'], 'en');
    reader.press('hint-1', ['Two.'], 'en');
    reader.stop();
    vi.runAllTimers();
    expect(said).toHaveLength(1);
    expect(reader.state().reading).toBeNull();
  });

  it('stops only the text it is told to, or whatever is read', () => {
    const { reader, log } = browser([ENGLISH]);
    reader.press('goal', ['One.'], 'en');
    reader.stop('hint-1');
    expect(reader.state().reading).toBe('goal');
    reader.stop('goal');
    expect(reader.state().reading).toBeNull();
    const cancels = log.filter((each) => each === 'cancel').length;
    reader.stop();
    expect(log.filter((each) => each === 'cancel')).toHaveLength(cancels);
  });

  it('is off until the voices are in, and says when they change', () => {
    const { reader, speech } = browser([]);
    const heard = vi.fn();
    reader.subscribe(heard);
    expect(reader.why(['Go.'], 'en')).toBe('noVoice');
    speech.voices = [ENGLISH];
    reader.voicesChanged();
    expect(heard).toHaveBeenCalledOnce();
    expect(reader.why(['Go.'], 'en')).toBeNull();
    reader.voicesChanged();
    expect(heard).toHaveBeenCalledOnce();
  });

  it('looks again for voices a browser does not announce, and at a press', () => {
    const late = browser([]);
    late.speech.voices = [ENGLISH];
    vi.advanceTimersByTime(LOOK_AGAIN_MS[0]);
    expect(late.reader.why(['Go.'], 'en')).toBeNull();
    const later = browser([]);
    vi.runAllTimers();
    later.speech.voices = [ENGLISH];
    later.reader.press('goal', ['Go.'], 'en');
    expect(later.said).toHaveLength(1);
  });

  it('says it failed when the engine does, or when nothing is heard; not when cancelled', () => {
    const { reader, said, queue } = browser([ENGLISH]);
    reader.press('goal', ['One. Two.'], 'en');
    said[0]!.heard.failed('synthesis-failed');
    expect(reader.state()).toMatchObject({ reading: null, failed: 'goal' });
    expect(queue).toEqual([]);
    reader.stop('goal');
    expect(reader.state().failed).toBeNull();

    const silent = browser([ENGLISH]);
    silent.speech.speak = () => undefined;
    silent.reader.press('goal', ['One.'], 'en');
    vi.advanceTimersByTime(SILENT_AFTER_MS);
    expect(silent.reader.state()).toMatchObject({ reading: null, failed: 'goal' });
    silent.reader.press('hint-1', ['Two.'], 'en');
    expect(silent.reader.state()).toMatchObject({ reading: 'hint-1', failed: null });

    const cut = browser([ENGLISH]);
    cut.reader.press('goal', ['One.'], 'en');
    cut.speech.cancel();
    expect(cut.reader.state()).toMatchObject({ reading: null, failed: null });
  });

  it('wakes a paused browser, and says nothing for a text with no words', () => {
    const { reader, speech, log, said } = browser([ENGLISH]);
    reader.press('goal', [' … '], 'en');
    expect(said).toEqual([]);
    expect(reader.state().reading).toBeNull();
    speech.paused = true;
    reader.press('goal', ['One.'], 'en');
    expect(log).toEqual(['resume', 'speak One.']);
  });
});
