'use client';

import type { ReactNode } from 'react';
import { Say } from '@/components/Say';
import { useWords } from '@/hooks/useLocale';
import type { ShownProblem } from '@/hooks/usePythonEditing';

/**
 * The open tab's Python, editable (ADR 0014): the editor, then whether the Python can become
 * blocks or, if not, each problem with its line (pressing one shows it in the editor).
 */
export function PythonEditPane({
  host,
  problems,
  checking,
  lockedHint,
  onReveal,
  help,
}: {
  /** Where the editor goes (a callback ref). */
  host: (element: HTMLDivElement | null) => void;
  problems: readonly ShownProblem[];
  checking: boolean;
  lockedHint: boolean;
  onReveal: (problem: ShownProblem) => void;
  /** The words above the editor, in place of the Blocks page's. */
  help?: ReactNode;
}) {
  const count = problems.length;
  const words = useWords();
  return (
    <div className="python-edit" data-testid="python-edit-pane">
      <p className="python-edit-help">
        {help ?? (
          <Say
            k="code.editHelp"
            slots={{
              hash: <code>#</code>,
              update: <strong>{words('blocks.updateBlocks')}</strong>,
            }}
          />
        )}
      </p>
      <div className="python-editor" ref={host} data-testid="python-editor" />
      <div className="python-edit-status" aria-live="polite" data-testid="python-edit-status">
        {lockedHint && (
          <p className="notice notice-warn" data-testid="python-locked">
            {words('code.locked')}
          </p>
        )}
        {count > 0 ? (
          <div className="notice notice-error" data-testid="python-problems">
            <strong>
              {count === 1 ? words('code.problemsOne') : words('code.problemsMany', { n: count })}
            </strong>
            <ul>
              {problems.map((problem, index) => (
                <li key={`${problem.from}-${index}`}>
                  <button
                    type="button"
                    className="problem-link"
                    onClick={() => onReveal(problem)}
                    title={words('code.showIt')}
                  >
                    {words('code.line', { line: problem.line, message: problem.message })}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ) : checking ? (
          <p className="muted">{words('blocks.checking')}</p>
        ) : (
          <p className="notice notice-ok" data-testid="python-ok">
            {words('code.ok')}
          </p>
        )}
      </div>
    </div>
  );
}
