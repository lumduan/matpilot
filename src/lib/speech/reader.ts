/**
 * Reads a text of the page aloud with the browser's own speech (ADR 0043,
 * https://webaudio.github.io/web-speech-api/#tts-section): one text at a time, only when asked, and
 * silent at once when stopped. The browser's `speechSynthesis` is handed in, so this is tested with
 * a made one (./reader.test.ts), and framework-agnostic: the page uses it through
 * src/hooks/useReadAloud.ts.
 *
 * What browsers do that this has to know:
 * - **Voices come late.** `getVoices()` may be empty at first; `voiceschanged` is "fired when the
 *   contents of the SpeechSynthesisVoiceList [...] have changed"
 *   (https://developer.mozilla.org/en-US/docs/Web/API/SpeechSynthesis/voiceschanged_event). Safari
 *   has had that event since version 16 only
 *   (https://github.com/mdn/browser-compat-data/blob/main/api/SpeechSynthesis.json), so an empty
 *   list is looked at again a few times, and once more at a press.
 * - **iPhones and iPads want the first `speak()` inside the press**, and are silent otherwise, with
 *   no error
 *   (https://github.com/WebKit/WebKit/blob/0ce4a04e4a141630bc7672ad9541af7f31eeeb41/Source/WebCore/Modules/speech/SpeechSynthesis.cpp#L204-L210).
 *   So nothing here waits before the first one.
 * - **`speak()` right after `cancel()` can be lost**: the engine reports the cancelled text's end
 *   later, and older WebKit took it for the new one's (the same file, L232-L236 and L272-L277, the
 *   mending). So the text that takes another's place waits `AFTER_CANCEL_MS`; the press that began
 *   the first one has then already opened the way on an iPhone.
 * - **An utterance no longer referred to may be collected with its events**: all are kept until the
 *   reading is over.
 * - **`canceled` and `interrupted` are how stopping looks**, not faults
 *   (https://webaudio.github.io/web-speech-api/#dom-speechsynthesiserrorcode-canceled).
 */
import type { Locale } from '../i18n/locales';
import { languagesNeeded, toSay } from './spoken';
import { chooseVoice, type NoVoice, type Voice } from './voices';

/** What is used of `window.speechSynthesis`. */
export interface Speech<V extends Voice, U> {
  readonly speaking: boolean;
  readonly pending: boolean;
  readonly paused: boolean;
  getVoices(): readonly V[];
  speak(utterance: U): void;
  cancel(): void;
  resume(): void;
}

/** What an utterance tells. */
export interface Heard {
  /** Its first sound, or a sign of one. */
  readonly started: () => void;
  readonly ended: () => void;
  /** The specification's error code. */
  readonly failed: (code: string) => void;
}

export interface Browser<V extends Voice, U> {
  readonly speech: Speech<V, U>;
  readonly userAgent: string;
  /** A `SpeechSynthesisUtterance` with its voice, and that voice's language, always set. */
  readonly utterance: (text: string, voice: V, rate: number, heard: Heard) => U;
  /** Calls `then` after a time; the function returned calls it off. */
  readonly after: (ms: number, then: () => void) => () => void;
}

/** A little slower than the voice's own pace: the listener is a child, and the words are new. */
export const RATE = 0.9;
/** How long a text waits that takes another's place. */
export const AFTER_CANCEL_MS = 120;
/** With no sound by then, the voice is not going to speak. */
export const SILENT_AFTER_MS = 8000;
/** When an empty list of voices is looked at again. */
export const LOOK_AGAIN_MS = [250, 1000, 3000] as const;

export interface ReaderState {
  /** The text being read, by its id; `null` when silent. */
  readonly reading: string | null;
  /** The text the voice would not read, until something is read again. */
  readonly failed: string | null;
  /** Counts the changes of the browser's voices: what `why` says may have changed. */
  readonly voices: number;
}

export const SILENT: ReaderState = { reading: null, failed: null, voices: 0 };

export interface Reader {
  readonly state: () => ReaderState;
  readonly subscribe: (listener: () => void) => () => void;
  /** Why these texts cannot be read here; `null` when they can. */
  readonly why: (texts: readonly string[], shown: Locale) => NoVoice | null;
  /** Reads the texts, in place of what is being read; the same id again stops it. */
  readonly press: (id: string, texts: readonly string[], shown: Locale) => void;
  /** Silent now, and no more said of a failure: about the text `id`, or about whatever is read. */
  readonly stop: (id?: string) => void;
  /** The browser's voices may have changed. */
  readonly voicesChanged: () => void;
}

export function createReader<V extends Voice, U>(browser: Browser<V, U>): Reader {
  const { speech, userAgent, utterance, after } = browser;
  const listeners = new Set<() => void>();
  let state = SILENT;
  let voices: readonly V[] = [];
  /** The reading going on; anything a former one still tells is not heard. */
  let turn = 0;
  /** Kept until the reading is over, see above. */
  let kept: U[] = [];
  let callOff: () => void = () => undefined;

  const set = (next: Partial<ReaderState>) => {
    state = { ...state, ...next };
    for (const listener of [...listeners]) listener();
  };
  const over = (next: Partial<ReaderState>) => {
    turn += 1;
    callOff();
    callOff = () => undefined;
    kept = [];
    set({ reading: null, ...next });
  };
  const look = () => {
    const now = speech.getVoices();
    const same = now.length === voices.length && now.every((voice, i) => voice === voices[i]);
    voices = now;
    if (!same) set({ voices: state.voices + 1 });
  };
  const voiceOf = (language: Locale) => chooseVoice(voices, language, userAgent);
  const why = (texts: readonly string[], shown: Locale): NoVoice | null => {
    for (const language of languagesNeeded(texts, shown)) {
      const answer = voiceOf(language);
      if (answer.why) return answer.why;
    }
    return null;
  };

  const stop = (id?: string) => {
    const meant = (which: string | null) => which !== null && (id === undefined || which === id);
    if (meant(state.failed)) set({ failed: null });
    if (!meant(state.reading)) return;
    over({});
    speech.cancel();
  };

  const read = (id: string, texts: readonly string[], shown: Locale) => {
    // The voices as they are now: `why` was asked for the texts, and a quote in a language with no
    // voice is read with the text around it, so each part has one.
    const parts = toSay(texts, shown, (language) => voiceOf(language).voice !== null).map(
      ({ language, text }) => ({ text, voice: voiceOf(language).voice! }),
    );
    if (parts.length === 0) return;
    const busy = speech.speaking || speech.pending;
    over({ failed: null });
    if (busy) speech.cancel();
    const mine = turn;
    const speak = () => {
      const fail = () => {
        if (turn !== mine) return;
        over({ failed: id });
        speech.cancel();
      };
      const silent = after(SILENT_AFTER_MS, fail);
      callOff = silent;
      let left = parts.length;
      const done = () => {
        if (turn !== mine) return;
        silent();
        left -= 1;
        if (left === 0) over({});
      };
      kept = parts.map((part) =>
        utterance(part.text, part.voice, RATE, {
          started: silent,
          ended: done,
          // Cancelled by something else on the page's side: over, and no fault.
          failed: (code) => (code === 'canceled' || code === 'interrupted' ? done() : fail()),
        }),
      );
      // Nothing here ever pauses, but a paused browser keeps a new text waiting.
      if (speech.paused) speech.resume();
      for (const each of kept) speech.speak(each);
    };
    set({ reading: id });
    if (busy) callOff = after(AFTER_CANCEL_MS, speak);
    else speak();
  };

  look();
  if (voices.length === 0) for (const ms of LOOK_AGAIN_MS) after(ms, look);

  return {
    state: () => state,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    why,
    press: (id, texts, shown) => {
      if (state.reading === id) {
        stop(id);
        return;
      }
      look();
      if (why(texts, shown) === null) read(id, texts, shown);
    },
    stop,
    voicesChanged: look,
  };
}
