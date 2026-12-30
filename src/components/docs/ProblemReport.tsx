'use client';

import { useState } from 'react';
import { Icon } from '@/components/Icon';
import { useWords } from '@/hooks/useLocale';
import { useProblemReport } from '@/hooks/useProblemReport';
import { problemAddress, problemText } from '@/lib/problem-report';

/**
 * Something does not work (proposed 2026-12-30): three questions to answer and this browser's
 * details under them, in a box to write in, then GitHub's own page with it, or a copy to send
 * another way.
 */
export function ProblemReport() {
  const words = useWords();
  const { details, copy } = useProblemReport();
  /** What the person has written; until they do, the questions in the site's language. */
  const [written, setWritten] = useState<string | null>(null);
  const [said, setSaid] = useState<'copied' | 'failed' | null>(null);
  const text =
    written ??
    problemText(details ?? '', {
      did: words('problem.did'),
      wanted: words('problem.wanted'),
      happened: words('problem.happened'),
    });
  const copyIt = () => void copy(text).then((done) => setSaid(done ? 'copied' : 'failed'));
  return (
    <div data-testid="problem-report">
      <textarea
        className="report-text"
        rows={15}
        value={text}
        onChange={(event) => {
          setWritten(event.target.value);
          setSaid(null);
        }}
        aria-label={words('problem.label')}
        data-testid="problem-text"
      />
      <div className="button-row problem-report-buttons">
        <a
          className="button button-primary"
          href={problemAddress(text)}
          target="_blank"
          rel="noopener noreferrer"
          // Copied as well: a long report does not fit in an address, and is pasted there.
          onClick={copyIt}
          data-testid="problem-github"
        >
          {words('problem.github')}
        </a>
        <button type="button" className="button" onClick={copyIt} data-testid="problem-copy">
          <Icon name="copy" /> {words('problem.copy')}
        </button>
      </div>
      <p role="status" className="field-hint problem-report-said">
        {said === 'copied' && words('problem.copied')}
        {said === 'failed' && words('problem.copyFailed')}
      </p>
    </div>
  );
}
