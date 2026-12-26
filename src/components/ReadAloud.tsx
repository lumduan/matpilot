'use client';

import { useEffect, useRef, useState } from 'react';
import { useReadAloud } from '@/hooks/useReadAloud';
import { useWords } from '@/hooks/useLocale';
import type { WordKey } from '@/lib/i18n/words';
import type { NoVoice } from '@/lib/speech/voices';
import { Icon } from './Icon';

const WHY: Readonly<Record<NoVoice, WordKey>> = {
  noSpeech: 'read.why.noSpeech',
  noVoice: 'read.why.noVoice',
  onlyRemote: 'read.why.onlyRemote',
  notSaid: 'read.why.notSaid',
};

/**
 * "Read to me" (ADR 0043): a loudspeaker beside a text, for a child who cannot read it yet. A press
 * reads it with one of the device's own voices, another press stops it. Always there and always the
 * same size: greyed where no voice on the device speaks the language, when a press (a finger sees
 * no tooltip) or the mouse over it says why.
 */
export function ReadAloud({
  id,
  texts,
  label,
}: {
  /** Names the text among the page's: only one is read at a time. */
  id: string;
  /** What is read, as it is shown. */
  texts: readonly string[];
  /** The button's name: "Read the goal to me". */
  label: string;
}) {
  const words = useWords();
  const { reading, ready, why, failed, press, stop } = useReadAloud(id, texts);
  const [asked, setAsked] = useState(false);
  const box = useRef<HTMLSpanElement>(null);
  const note = why ? (asked ? words(WHY[why]) : null) : failed ? words('read.failed') : null;
  const noted = note !== null;
  // The note goes with a press anywhere else, or Escape.
  useEffect(() => {
    if (!noted) return;
    const close = () => {
      setAsked(false);
      stop();
    };
    const away = (event: PointerEvent) => {
      if (!box.current?.contains(event.target as Node)) close();
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close();
    };
    document.addEventListener('pointerdown', away);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', away);
      document.removeEventListener('keydown', escape);
    };
  }, [noted, stop]);
  return (
    <span className="read-aloud" ref={box}>
      <button
        type="button"
        className="button read-aloud-button"
        aria-label={label}
        aria-pressed={reading}
        // Not `disabled`: it can still be reached and pressed, to hear why.
        aria-disabled={ready ? undefined : true}
        title={why ? words(WHY[why]) : label}
        onClick={() => {
          press();
          setAsked((was) => (why ? !was : false));
        }}
        data-testid={`read-${id}`}
        data-why={why ?? undefined}
      >
        <Icon name={reading ? 'stop' : 'sound'} />
      </button>
      {/* Always there, so that a screen reader says what comes into it. */}
      <span role="status" className="read-aloud-status">
        {note && (
          <span className="read-aloud-note" data-testid={`read-${id}-note`}>
            {note}
          </span>
        )}
      </span>
    </span>
  );
}
