/**
 * Which of the device's voices reads a text aloud (ADR 0043), and why none may. Nothing a child
 * reads or writes here may leave the device, and some browsers offer voices made on a server, to
 * which the text would go. So a voice is used only when the browser says that it is on the device:
 *
 * - `SpeechSynthesisVoice.localService` "is true for voices supplied by a local speech synthesizer,
 *   and is false for voices supplied by a remote speech synthesizer service"
 *   (https://webaudio.github.io/web-speech-api/#dom-speechsynthesisvoice-localservice;
 *   https://developer.mozilla.org/en-US/docs/Web/API/SpeechSynthesisVoice/localService).
 * - **Chromium on Android does not say.** Its list is made from the languages Android's own
 *   speech engine knows, and no voice in it is ever marked remote
 *   (https://github.com/chromium/chromium/blob/a446665c4a7cb511d40795d67ce5ef85728bb7cc/content/browser/speech/tts_android.cc#L122-L141,
 *   where `remote` keeps its `false` from
 *   https://github.com/chromium/chromium/blob/a446665c4a7cb511d40795d67ce5ef85728bb7cc/content/browser/speech/tts_controller_impl.cc#L129;
 *   `is_local_service` is `!remote`,
 *   https://github.com/chromium/chromium/blob/a446665c4a7cb511d40795d67ce5ef85728bb7cc/content/browser/speech/speech_synthesis_impl.cc#L114).
 *   Android's engine can have network voices, Thai ones too (Android's
 *   `Voice.isNetworkConnectionRequired()`; `th-th-x-mol-network` in
 *   https://github.com/readium/speech/blob/195b2e2547ac19e0269b0645810006bc30c80ebb/json/th.json),
 *   and it picks the voice itself from the language alone. So there `localService` means nothing,
 *   and no voice of that list is used. Firefox on Android does ask the engine
 *   (https://github.com/mozilla-firefox/firefox/blob/5915073492e4988f04ba48c9ee94d985e729e56a/mobile/android/geckoview/src/main/java/org/mozilla/gecko/SpeechSynthesisService.java#L72-L86).
 *
 * Never a voice of another language, and never none: an utterance with no voice of its own is
 * spoken by "a user agent default voice" (the specification's `voice`), which may be a remote one.
 *
 * Framework-agnostic: the browser's list is handed in, so every rule here is tested without one.
 */
import type { Locale } from '../i18n/locales';

/** What is read of a browser's `SpeechSynthesisVoice`. */
export interface Voice {
  readonly name: string;
  /** A BCP 47 tag, "th-TH"; Chromium on Android writes "th_TH". */
  readonly lang: string;
  readonly localService: boolean;
  /** The device's own choice; Safari marks every voice so. */
  readonly default: boolean;
}

/** Why no voice may read a language here, each with its words (`read.why.*`). */
export type NoVoice =
  /** The browser has no speech at all. */
  | 'noSpeech'
  /** There is no voice for the language. */
  | 'noVoice'
  /** The language's only voices are made on the internet. */
  | 'onlyRemote'
  /** The browser does not say where its voices are made. */
  | 'notSaid';

const languageOfTag = (tag: string): string => tag.split(/[-_]/)[0]!.toLowerCase();

/**
 * Whether this browser's voices say truthfully where they are made: not Chromium on Android. Its
 * list has Java's names of languages, "en_US" with an underscore
 * (https://github.com/chromium/chromium/blob/a446665c4a7cb511d40795d67ce5ef85728bb7cc/content/public/android/java/src/org/chromium/content/browser/TtsPlatformImpl.java#L242),
 * which tells it even where a page is asked for as on a computer and the user agent hides Android.
 */
export function saysWhereVoicesAre(voices: readonly Voice[], userAgent: string): boolean {
  if (/Android/.test(userAgent) && !/Firefox\//.test(userAgent)) return false;
  return !voices.some((voice) => voice.lang.includes('_'));
}

/**
 * Voices that are no use for listening to a sentence, though they are on the device: Apple's
 * novelty voices, which sing, ring or bubble, and its oldest robotic ones. macOS lists them among
 * the English voices by name, "Albert" first. From
 * https://github.com/readium/speech/blob/195b2e2547ac19e0269b0645810006bc30c80ebb/json/filters/novelty.json
 * and `veryLowQuality.json` beside it.
 */
const NOVELTY =
  /^(Albert|Bad News|Bahh|Bells|Boing|Bubbles|Cellos|Good News|Jester|Organ|Superstar|Trinoids|Whisper|Wobble|Zarvox)\b/;
const ROBOTIC =
  /^(Eddy|Flo|Fred|Grandma|Grandpa|Jacques|Junior|Kathy|Ralph|Reed|Rocko|Sandy|Shelley|eSpeak)\b/;

/** Apple's own plain voices, on every Mac, iPhone and iPad: its browsers mark no useful default. */
const PLAIN = /^(Samantha|Kanya|Narisa)\b/;

/** Lower is better. */
function rank(voice: Voice, everyDefault: boolean): number {
  if (ROBOTIC.test(voice.name)) return 3;
  if (PLAIN.test(voice.name)) return 0;
  return voice.default && !everyDefault ? 1 : 2;
}

/** The voice that reads `language` here, or why none may. */
export function chooseVoice<V extends Voice>(
  voices: readonly V[],
  language: Locale,
  userAgent: string,
): { readonly voice: V; readonly why: null } | { readonly voice: null; readonly why: NoVoice } {
  const speaks = voices.filter(
    (voice) => languageOfTag(voice.lang) === language && !NOVELTY.test(voice.name),
  );
  if (speaks.length === 0) return { voice: null, why: 'noVoice' };
  if (!saysWhereVoicesAre(voices, userAgent)) return { voice: null, why: 'notSaid' };
  // Chromium asks its engines for a voice by its name
  // (https://github.com/chromium/chromium/blob/a446665c4a7cb511d40795d67ce5ef85728bb7cc/content/browser/speech/tts_controller_impl.cc#L908-L911),
  // so a voice on the device that shares its name with a remote one is not certain to be the one
  // that speaks.
  const remote = new Set(voices.filter((voice) => !voice.localService).map((voice) => voice.name));
  const here = speaks.filter((voice) => voice.localService === true && !remote.has(voice.name));
  if (here.length === 0) return { voice: null, why: 'onlyRemote' };
  const everyDefault = here.length > 1 && here.every((voice) => voice.default);
  // The first of the best: `sort` keeps the browser's order among equals.
  const [voice] = [...here].sort((a, b) => rank(a, everyDefault) - rank(b, everyDefault));
  return { voice: voice!, why: null };
}
