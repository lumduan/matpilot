'use client';

import { useSaid } from '@/hooks/useSaid';
import { useWords } from '@/hooks/useLocale';
import type { WhyKind } from '@/lib/blocks/why-stopped';
import type { Said } from '@/lib/learn/said';
import { WhyPicture } from './WhyPicture';

/** The block a program stopped at, as the page names it. */
export interface StoppedAt {
  /** "It stopped here:", or with the tab or the robot. */
  readonly label: string;
  /** The block in its own words. */
  readonly words: string;
  /** Brings the block into view and marks it; none on a page that has no blocks. */
  readonly onShow?: () => void;
  /** The block has been taken away since: it is named, and cannot be shown. */
  readonly gone?: boolean;
}

/** A block's words, short enough for a line or two: a loop's words hold all the blocks in it. */
const MAX_WORDS = 70;
const short = (words: string) =>
  words.length > MAX_WORDS ? `${words.slice(0, MAX_WORDS - 1).trimEnd()}…` : words;

/**
 * Why a program stopped with an error, for a child who programs with blocks: a picture, the reason,
 * the block it stopped at (a press shows it, as "Good to know" does), one thing to try, and small
 * at the end Python's own words with the file and line, for a grown-up or a screenshot
 * (src/lib/blocks/why-stopped.ts). The same on the Blocks page, the Mats page and a Learn level.
 */
export function WhyStopped({
  kind,
  reason,
  tryThis,
  at,
  hint,
  message,
  file,
  line,
  testId,
}: {
  /** The kind of error, for its picture; `null` for one MatPilot has no words for. */
  kind: WhyKind | null;
  /** The reason in words: the page's own words for an error MatPilot does not know. */
  reason: string;
  tryThis: Said | null;
  at: StoppedAt | null;
  /** Said after the block, where it cannot be shown. */
  hint?: string;
  /** Python's own words. */
  message: string;
  file: string | null;
  line: number | null;
  testId: string;
}) {
  const words = useWords();
  const sayIt = useSaid();
  return (
    <div
      className="notice notice-error why-stopped"
      role="alert"
      data-testid={testId}
      data-kind={kind ?? 'other'}
    >
      <WhyPicture kind={kind} />
      <div className="why-words">
        <p className="why-reason">{reason}</p>
        {at && (
          <p className="why-at">
            {at.label}{' '}
            {at.onShow ? (
              <button
                type="button"
                className="why-block"
                onClick={at.onShow}
                disabled={at.gone}
                title={words(at.gone ? 'why.gone' : 'blocks.showBlock')}
                data-testid={`${testId}-block`}
              >
                {short(at.words)}
              </button>
            ) : (
              <span className="why-block" data-testid={`${testId}-block`}>
                {short(at.words)}
              </span>
            )}
            {hint && <span className="why-hint"> {hint}</span>}
          </p>
        )}
        {tryThis && (
          <p className="why-try" data-testid={`${testId}-try`}>
            {sayIt(tryThis)}
          </p>
        )}
        {/* For an error with no words of ours, the reason is Python's own already; and a list
            block's sentence is the program's own (src/lib/blocks/list-mistakes.ts). */}
        {kind && kind !== 'list' && (
          <p className="why-technical" data-testid={`${testId}-technical`}>
            {file && line !== null ? words('why.technical', { file, line, message }) : message}
          </p>
        )}
      </div>
    </div>
  );
}
