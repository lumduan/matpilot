'use client';

import { useEffect, useId, useState } from 'react';
import { useWords } from '@/hooks/useLocale';
import { MeasureMark } from './MeasurePicture';

/** How long after the last key a number that is not right yet is said to be wrong. */
const SETTLES_MS = 1200;

/**
 * A number with its unit. What is typed stays as typed while it is not a number yet (an empty
 * box, a lone minus); the value changes when it is one. `optional` lets the box be empty (null).
 *
 * A tap selects the number that is there, so typing puts the new one in its place. While a number
 * is typed its first digits are often too small ("1", "12" on the way to 126): what is wrong is
 * said when the typing stops, not after the first key.
 */
export function NumberField({
  label,
  unit,
  value,
  onChange,
  problem,
  hint,
  step = 1,
  optional = false,
  testId,
  mark,
  onActive,
}: {
  label: string;
  unit: string;
  value: number | null;
  onChange: (value: number | null) => void;
  problem?: string | undefined;
  hint?: string;
  step?: number;
  optional?: boolean;
  testId?: string;
  /** Its number in the picture beside the boxes (./MeasurePicture.tsx). */
  mark?: number;
  /** Told when the box is gone into, and left. */
  onActive?: (active: boolean) => void;
}) {
  const words = useWords();
  const id = useId();
  const [text, setText] = useState(value === null ? '' : String(value));
  const [shown, setShown] = useState(value);
  const [settled, setSettled] = useState(true);
  // The value changed from elsewhere (another robot opened, or a picture's height worked out from
  // the width being typed): show it, and give it the same time before it is said to be wrong.
  if (value !== shown) {
    setShown(value);
    setText(value === null ? '' : String(value));
    setSettled(false);
  }
  useEffect(() => {
    if (settled) return;
    const timer = window.setTimeout(() => setSettled(true), SETTLES_MS);
    return () => window.clearTimeout(timer);
  }, [settled, text]);
  const wrong =
    problem ?? (text.trim() === '' && !optional ? words('robots.typeNumber') : undefined);
  const message = settled ? wrong : undefined;
  return (
    <div className="field robot-number">
      <label className="field-label" htmlFor={id}>
        {mark !== undefined && <MeasureMark mark={mark} />}
        {label}
      </label>
      <span className="robot-number-input">
        <input
          id={id}
          className="field-input"
          type="number"
          inputMode="decimal"
          step={step}
          value={text}
          aria-invalid={message ? true : undefined}
          aria-describedby={message ? `${id}-problem` : undefined}
          onFocus={(event) => {
            event.target.select();
            onActive?.(true);
          }}
          onBlur={() => {
            setSettled(true);
            onActive?.(false);
          }}
          onChange={(event) => {
            const next = event.target.value;
            setSettled(false);
            setText(next);
            if (next.trim() === '') {
              if (optional) {
                setShown(null);
                onChange(null);
              }
              return;
            }
            const number = Number(next);
            if (Number.isFinite(number)) {
              setShown(number);
              onChange(number);
            }
          }}
          data-testid={testId}
        />
        <span className="robot-unit">{unit}</span>
      </span>
      {message ? (
        <span className="field-problem" id={`${id}-problem`}>
          {message}
        </span>
      ) : (
        hint && <span className="field-hint">{hint}</span>
      )}
    </div>
  );
}
