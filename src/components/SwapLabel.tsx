import type { ReactNode } from 'react';

/**
 * A button's words that change with what it does (Run, Running…, Stop), each in the same place,
 * the button as wide as the widest: it never changes size, so nothing beside it moves under the
 * pointer (review item U1, 2026-12-14). Only the words shown are read out.
 */
export function SwapLabel({ shown, labels }: { shown: number; labels: readonly ReactNode[] }) {
  return (
    <span className="swap-label">
      {labels.map((label, index) => (
        <span key={index} className={index === shown ? undefined : 'swap-label-off'}>
          {label}
        </span>
      ))}
    </span>
  );
}
