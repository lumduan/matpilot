import { describe, expect, it } from 'vitest';
import { chooseVoice, saysWhereVoicesAre, type Voice } from './voices';

const voice = (name: string, lang: string, localService = true, byDefault = false): Voice => ({
  name,
  lang,
  voiceURI: name,
  localService,
  default: byDefault,
});

const MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Safari/605.1.15';
const ANDROID = 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 Chrome/143.0 Mobile Safari';
const ANDROID_FIREFOX = 'Mozilla/5.0 (Android 15; Mobile; rv:146.0) Gecko/146.0 Firefox/146.0';

const SAMANTHA = voice('Samantha', 'en-US');
const GOOGLE = voice('Google US English', 'en-US', false);
const PREMWADEE = voice(
  'Microsoft Premwadee Online (Natural) - Thai (Thailand)',
  'th-TH',
  false,
  true,
);
const PATTARA = voice('Microsoft Pattara - Thai (Thailand)', 'th-TH');

describe('the voice that reads (ADR 0043)', () => {
  it('is one on the device, never a remote one, whatever its place or default', () => {
    expect(chooseVoice([PREMWADEE, PATTARA], 'th', MAC)).toEqual({ voice: PATTARA, why: null });
    expect(chooseVoice([GOOGLE, SAMANTHA], 'en', MAC).voice).toBe(SAMANTHA);
  });

  it('is none where the language has only remote voices, and says so', () => {
    expect(chooseVoice([PREMWADEE, SAMANTHA], 'th', MAC)).toEqual({
      voice: null,
      why: 'onlyRemote',
    });
  });

  it('is none where the browser is silent on `localService`', () => {
    const odd = { name: 'Odd', lang: 'en-US', voiceURI: 'Odd', default: true } as unknown as Voice;
    expect(chooseVoice([odd], 'en', MAC).voice).toBeNull();
  });

  it('is never a voice of another language', () => {
    expect(chooseVoice([SAMANTHA, GOOGLE], 'th', MAC)).toEqual({ voice: null, why: 'noVoice' });
    expect(chooseVoice([], 'en', MAC)).toEqual({ voice: null, why: 'noVoice' });
    // "eng" and "tha" are not tags browsers give; a longer word that begins alike is not one.
    expect(chooseVoice([voice('X', 'enm')], 'en', MAC).voice).toBeNull();
  });

  it('is not one that shares its name with a remote voice, which a browser may take for it', () => {
    const twin = voice('Google US English', 'en-US', true);
    expect(chooseVoice([GOOGLE, twin], 'en', MAC).why).toBe('onlyRemote');
    expect(chooseVoice([GOOGLE, twin, SAMANTHA], 'en', MAC).voice).toBe(SAMANTHA);
  });

  it('is none on Android, where a browser cannot say which voice the engine takes', () => {
    // Chromium's list says "local" of every voice; its tags have an underscore, which is seen
    // where the user agent hides Android too.
    const chromium = [voice('Thai Thailand', 'th_TH'), voice('English', 'en')];
    const firefox = [
      { ...voice('Thai (Thailand)', 'th-TH'), voiceURI: 'moz-tts:android:th_TH' },
      { ...voice('English', 'en'), voiceURI: 'moz-tts:android:en' },
    ];
    for (const list of [chromium, firefox]) {
      for (const agent of [ANDROID, ANDROID_FIREFOX, MAC]) {
        expect(chooseVoice(list, 'th', agent)).toEqual({ voice: null, why: 'notSaid' });
        expect(chooseVoice(list, 'en', agent)).toEqual({ voice: null, why: 'notSaid' });
      }
    }
    expect(chooseVoice([voice('English', 'en')], 'en', ANDROID).why).toBe('notSaid');
    expect(saysWhereVoicesAre([SAMANTHA], MAC)).toBe(true);
  });

  it('is a plain one, not a novelty or a robot, on a Mac that marks every voice the default', () => {
    const list = ['Albert', 'Bad News', 'Bells', 'Eddy (English (US))', 'Fred', 'Karen'].map(
      (name) => voice(name, name === 'Karen' ? 'en-AU' : 'en-US', true, true),
    );
    expect(chooseVoice(list, 'en', MAC).voice?.name).toBe('Karen');
    expect(chooseVoice([...list, { ...SAMANTHA, default: true }], 'en', MAC).voice?.name).toBe(
      'Samantha',
    );
    // A robotic voice reads if it is all there is; bells never do.
    expect(chooseVoice(list.slice(0, 5), 'en', MAC).voice?.name).toBe('Eddy (English (US))');
    expect(chooseVoice(list.slice(0, 3), 'en', MAC)).toEqual({ voice: null, why: 'noVoice' });
  });

  it('is the device’s own default, else the first', () => {
    const david = voice('Microsoft David - English (United States)', 'en-US');
    const zira = voice('Microsoft Zira - English (United States)', 'en-US', true, true);
    expect(chooseVoice([david, zira], 'en', MAC).voice).toBe(zira);
    expect(chooseVoice([david, { ...zira, default: false }], 'en', MAC).voice).toBe(david);
  });
});
