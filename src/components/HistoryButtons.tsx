'use client';

import { useWords } from '@/hooks/useLocale';
import { useMounted } from '@/hooks/useMounted';

const isMac = () => /Mac|iPhone|iPad/.test(navigator.platform);

/**
 * Undo and Redo beside the blocks: the Blocks page's and a Learn level's. Round, in the
 * workspace's corner; CSS (`.history-buttons`) places them clear of Blockly's own buttons.
 */
export function HistoryButtons({
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  disabled = false,
  className = '',
}: {
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  /** Both off for now (a run being stepped through), but still in sight. */
  disabled?: boolean;
  className?: string;
}) {
  const words = useWords();
  const mac = useMounted() && isMac();
  const mod = mac ? '⌘' : 'Ctrl+';
  return (
    <div
      className={`history-buttons${className ? ` ${className}` : ''}`}
      role="group"
      aria-label={words('history.label')}
    >
      <button
        type="button"
        className="history-button"
        onClick={onUndo}
        disabled={disabled || !canUndo}
        title={words('history.undoTitle', { key: `${mod}Z` })}
        data-testid="undo"
      >
        <UndoIcon />
        <span className="visually-hidden">{words('blocks.undo')}</span>
      </button>
      <button
        type="button"
        className="history-button"
        onClick={onRedo}
        disabled={disabled || !canRedo}
        title={words('history.redoTitle', { key: `${mod}${mac ? '⇧Z' : 'Y'}` })}
        data-testid="redo"
      >
        <UndoIcon redo />
        <span className="visually-hidden">{words('history.redo')}</span>
      </button>
    </div>
  );
}

function UndoIcon({ redo = false }: { redo?: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="22"
      height="22"
      aria-hidden="true"
      focusable="false"
      style={redo ? { transform: 'scaleX(-1)' } : undefined}
    >
      <path
        d="M9 14 4 9l5-5M4 9h10.5a5.5 5.5 0 0 1 0 11H11"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
