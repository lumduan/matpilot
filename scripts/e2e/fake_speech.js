/*
 * A made speech engine in place of the browser's (scripts/e2e/learn_read_aloud.py), put in before
 * a page's own scripts. localStorage says what this "device" is: `e2e.speech` is "mixed" (one Thai
 * and one English voice on the device, and a remote one of each, which come first and are the
 * default), "remote" (only those), "english" (no Thai voice), "android" (Chromium on Android's
 * list: every voice says it is local), or "none" (no speech at all). The voices come late, as in
 * Chrome. A text is spoken until `__speech.finish()`; `__speech.said` has everything ever spoken.
 */
(() => {
  const kind = localStorage.getItem('e2e.speech') ?? 'mixed';
  const gone = (name) =>
    Object.defineProperty(window, name, { configurable: true, value: undefined });
  if (kind === 'none') {
    gone('speechSynthesis');
    gone('SpeechSynthesisUtterance');
    return;
  }
  const voice = (name, lang, localService, byDefault = false) => ({
    name,
    lang,
    localService,
    default: byDefault,
    voiceURI: name,
  });
  const remote = [
    voice('Google US English', 'en-US', false, true),
    voice('Microsoft Premwadee Online (Natural) - Thai (Thailand)', 'th-TH', false, true),
  ];
  const english = voice('Samantha', 'en-US', true);
  const thai = voice('Kanya', 'th-TH', true);
  const LISTS = {
    mixed: [...remote, english, thai],
    remote,
    english: [remote[0], english],
    android: [voice('English United States', 'en_US', true), voice('Thai Thailand', 'th_TH', true)],
  };
  let voices = [];
  const queue = [];
  const said = [];
  const log = [];
  const tell = (utterance, type, more = {}) =>
    utterance.dispatchEvent(Object.assign(new Event(type), more));
  const begin = () => {
    const first = queue[0];
    if (first) setTimeout(() => queue[0] === first && tell(first, 'start'), 10);
  };
  class Utterance extends EventTarget {
    constructor(text) {
      super();
      Object.assign(this, { text, lang: '', voice: null, rate: 1 });
    }
  }
  const speech = Object.assign(new EventTarget(), {
    paused: false,
    getVoices: () => voices,
    speak(utterance) {
      log.push('speak');
      said.push({
        text: utterance.text,
        lang: utterance.lang,
        voice: utterance.voice?.name ?? null,
        local: utterance.voice?.localService ?? null,
        // An iPhone speaks only what is first asked for inside a press.
        inPress: window.event?.type === 'click',
      });
      queue.push(utterance);
      if (queue.length === 1) begin();
    },
    cancel() {
      log.push('cancel');
      queue
        .splice(0)
        .forEach((each, i) =>
          setTimeout(() => tell(each, 'error', { error: i === 0 ? 'interrupted' : 'canceled' }), 5),
        );
    },
    pause() {},
    resume() {},
  });
  Object.defineProperty(speech, 'speaking', { get: () => queue.length > 0 });
  Object.defineProperty(speech, 'pending', { get: () => queue.length > 1 });
  Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: speech });
  Object.defineProperty(window, 'SpeechSynthesisUtterance', {
    configurable: true,
    value: Utterance,
  });
  window.__speech = {
    said,
    log,
    /** What is being spoken. */
    now: () => queue.map((each) => each.text),
    /** The voice comes to the end of its sentence. */
    finish() {
      const done = queue.shift();
      begin();
      if (done) tell(done, 'end');
      return queue.length;
    },
  };
  setTimeout(() => {
    voices = LISTS[kind];
    speech.dispatchEvent(new Event('voiceschanged'));
  }, 300);
})();
