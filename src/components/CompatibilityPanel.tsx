import { useWords } from '@/hooks/useLocale';
import type { CompatibilityReport } from '@/lib/compat';
import { sayPhrase } from '@/lib/i18n/phrase';
import { StatusBadge } from './StatusBadge';

interface CompatibilityPanelProps {
  readonly report: CompatibilityReport | null;
  readonly checking: boolean;
  readonly onRecheck: () => void;
}

export function CompatibilityPanel({ report, checking, onRecheck }: CompatibilityPanelProps) {
  const words = useWords();
  return (
    <section className="card" aria-labelledby="compat-heading" aria-busy={checking}>
      <div className="card-header">
        <h2 id="compat-heading">{words('compat.title')}</h2>
        <button type="button" className="button" onClick={onRecheck} disabled={checking}>
          {words('compat.recheck')}
        </button>
      </div>

      {report === null ? (
        <p role="status">{words('compat.checking')}</p>
      ) : (
        <>
          <ul className="checks">
            {report.checks.map((check) => (
              <li key={check.id} className="check" data-check={check.id} data-status={check.status}>
                <StatusBadge status={check.status} />
                <div>
                  <h3>{sayPhrase(words, check.words.title)}</h3>
                  <p>{sayPhrase(words, check.words.explanation)}</p>
                </div>
              </li>
            ))}
          </ul>

          {report.ready ? (
            <p className="notice notice-ok" role="status" data-testid="compat-summary">
              {words('compat.ready')}
            </p>
          ) : (
            <div className="notice notice-error" role="alert" data-testid="compat-summary">
              <p>
                <strong>{words('compat.cannot')}</strong>
              </p>
              <p>{words('compat.support')}</p>
            </div>
          )}
        </>
      )}
    </section>
  );
}
