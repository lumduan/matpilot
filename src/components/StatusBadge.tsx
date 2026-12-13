import { useWords } from '@/hooks/useLocale';
import type { CheckStatus } from '@/lib/compat';
import type { WordKey } from '@/lib/i18n/words';

const LABELS: Record<CheckStatus, { text: WordKey; symbol: string }> = {
  pass: { text: 'status.pass', symbol: '✓' },
  fail: { text: 'status.fail', symbol: '✗' },
  skipped: { text: 'status.skipped', symbol: '–' },
  info: { text: 'status.info', symbol: 'i' },
};

/** Pass/fail badge. The text label carries the meaning; colour is only a secondary cue. */
export function StatusBadge({ status }: { status: CheckStatus }) {
  const words = useWords();
  const { text, symbol } = LABELS[status];
  return (
    <span className={`badge badge-${status}`}>
      <span aria-hidden="true">{symbol}</span> {words(text)}
    </span>
  );
}
