'use client';

import { useCallback, useEffect, useSyncExternalStore } from 'react';
import { useLocale } from './useLocale';
import { useMounted } from './useMounted';
import { pageReader } from '@/lib/speech/page';
import { SILENT } from '@/lib/speech/reader';
import type { NoVoice } from '@/lib/speech/voices';

const subscribe = (listener: () => void): (() => void) =>
  pageReader()?.subscribe(listener) ?? (() => undefined);
const snapshot = () => pageReader()?.state() ?? SILENT;

/**
 * Silence, whatever is being read: Run was pressed, and the robot and its motors are what counts
 * now.
 */
export const stopReading = (): void => pageReader()?.stop();

export interface ReadAloud {
  /** This text is being read. */
  readonly reading: boolean;
  /** It can be read here: not while the page starts, nor where `why` says. */
  readonly ready: boolean;
  /** Why no voice on this device may read it. */
  readonly why: NoVoice | null;
  /** The voice was asked and did not speak. */
  readonly failed: boolean;
  /** Reads it, or stops it. */
  readonly press: () => void;
  /** Silence, and no more said of a failure. */
  readonly stop: () => void;
}

/**
 * A text of the page read aloud on request (ADR 0043, src/lib/speech/): `texts` are its sentences
 * as they are shown, `id` names it among the page's texts. It stops by itself when the words
 * change (another level, the language, the blocks' language) and when they go away.
 */
export function useReadAloud(id: string, texts: readonly string[]): ReadAloud {
  const { locale } = useLocale();
  const state = useSyncExternalStore(subscribe, snapshot, () => SILENT);
  // The built page, and the first drawing in the browser that has to match it, know no voices yet.
  // After that `state.voices` draws this again whenever the browser's voices change.
  const mounted = useMounted();
  const reader = mounted ? pageReader() : null;
  const why = !mounted ? null : reader ? reader.why(texts, locale) : 'noSpeech';
  const words = texts.join('\n');
  const stop = useCallback(() => pageReader()?.stop(id), [id]);
  useEffect(() => stop, [stop, words, locale]);
  const press = useCallback(
    () => pageReader()?.press(id, words.split('\n'), locale),
    [id, words, locale],
  );
  return {
    reading: state.reading === id,
    ready: mounted && why === null,
    why,
    failed: state.failed === id,
    press,
    stop,
  };
}
