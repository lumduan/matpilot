/**
 * The page's one reader (./reader.ts), over the browser's own `speechSynthesis` (ADR 0043). Made at
 * the first call, on a page that has something to read aloud; `null` where the browser has no
 * speech. It goes silent when the page is left or hidden: a voice from a tab nobody sees cannot be
 * stopped by looking for its button, and Android stops it there anyway.
 */
import { createReader, type Reader } from './reader';

let reader: Reader | null | undefined;

/** The page's reader, or `null` where there is no speech (and while the page is built). */
export function pageReader(): Reader | null {
  if (typeof window === 'undefined') return null;
  if (reader === undefined) reader = made();
  return reader;
}

function made(): Reader | null {
  const speech = window.speechSynthesis as SpeechSynthesis | undefined;
  const Utterance = window.SpeechSynthesisUtterance as typeof SpeechSynthesisUtterance | undefined;
  if (!speech || !Utterance) return null;
  const it = createReader<SpeechSynthesisVoice, SpeechSynthesisUtterance>({
    speech,
    userAgent: navigator.userAgent,
    utterance: (text, voice, rate, heard) => {
      const utterance = new Utterance(text);
      utterance.voice = voice;
      utterance.lang = voice.lang;
      utterance.rate = rate;
      utterance.addEventListener('start', heard.started);
      utterance.addEventListener('boundary', heard.started);
      utterance.addEventListener('end', heard.ended);
      utterance.addEventListener('error', (event) => heard.failed(event.error));
      return utterance;
    },
    after: (ms, then) => {
      const timer = window.setTimeout(then, ms);
      return () => window.clearTimeout(timer);
    },
  });
  // Before version 16 Safari's `speechSynthesis` was no EventTarget.
  speech.addEventListener?.('voiceschanged', it.voicesChanged);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') it.stop();
  });
  window.addEventListener('pagehide', () => it.stop());
  return it;
}
