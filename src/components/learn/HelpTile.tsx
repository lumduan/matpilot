import type { Ref } from 'react';
import { Icon, type IconName } from '@/components/Icon';

/**
 * One of the four ways out for a child who is stuck, beside a level (proposed 2026-12-30): a little
 * coloured picture and a short word. Its whole name is the tooltip, and what a screen reader says.
 */
export function HelpTile({
  icon,
  word,
  name,
  tone,
  onPress,
  expanded,
  off = false,
  describedBy,
  testId,
  ref,
}: {
  readonly icon: IconName;
  readonly word: string;
  /** What the button is called in one column, where it has room for it. */
  readonly name: string;
  readonly tone: 'watch' | 'hint' | 'think' | 'ask';
  readonly onPress: () => void;
  /** What it opens under the tiles is shown. */
  readonly expanded?: boolean;
  /** Greyed, but still pressable: then it says why it waits. */
  readonly off?: boolean;
  readonly describedBy?: string | undefined;
  readonly testId: string;
  readonly ref?: Ref<HTMLButtonElement>;
}) {
  return (
    <button
      ref={ref}
      type="button"
      className={`help-tile help-tile-${tone}`}
      aria-label={name}
      title={name}
      aria-expanded={expanded}
      aria-disabled={off || undefined}
      aria-describedby={describedBy}
      onClick={onPress}
      data-testid={testId}
    >
      <span className="help-tile-picture">
        <Icon name={icon} />
      </span>
      <span className="help-tile-word">{word}</span>
    </button>
  );
}
