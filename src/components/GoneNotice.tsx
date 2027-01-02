'use client';

import { useWords } from '@/hooks/useLocale';

/**
 * What was just deleted, with Undo beside it (ADR 0031, "Undo after Delete"): a robot, a mat, a level or a
 * learner is hours of a child's work, and the question before it is soon pressed away.
 */
export function GoneNotice({
  text,
  onUndo,
  testId,
}: {
  text: string;
  onUndo: () => void;
  testId: string;
}) {
  const words = useWords();
  return (
    <p className="notice notice-ok notice-actions gone-notice" role="status" data-testid={testId}>
      <span>{text}</span>
      <button
        type="button"
        className="button button-small"
        onClick={onUndo}
        data-testid={`${testId}-undo`}
      >
        {words('blocks.undo')}
      </button>
    </p>
  );
}
