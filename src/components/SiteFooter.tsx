'use client';

import { PageLink as Link } from '@/components/PageLink';
import { Say } from '@/components/Say';
import { useLocale } from '@/hooks/useLocale';
import { MATPILOT_SOURCE, NOTICE_FILE } from '@/lib/links';
import { PROJECT_NAME } from '@/lib/project';

/**
 * The site's footer, in the language shown (ADR 0029 step 2d): the trademarks, the licence, privacy.
 * In Spanish, which no native speaker has read yet, also how its words were made and where to send
 * a better one (ADR 0061 D4).
 */
export function SiteFooter() {
  const { locale } = useLocale();
  return (
    <footer className="site-footer">
      <p>
        <Say k="footer.trademarks" />
      </p>
      <p>
        <Say
          k="footer.about"
          slots={{ name: PROJECT_NAME, notice: <a href={NOTICE_FILE}>NOTICE</a> }}
        />
      </p>
      <p>
        <Link href="/docs/privacy" data-testid="footer-privacy">
          <Say k="footer.privacy" />
        </Link>
      </p>
      <p>
        <Link href="/docs/grown-ups#problem-title" data-testid="footer-problem">
          <Say k="footer.problem" />
        </Link>
      </p>
      {locale === 'es' && (
        <p data-testid="footer-translation">
          <Say
            k="footer.translation"
            slots={{
              tell: (
                <a href={`${MATPILOT_SOURCE}/issues/new`} target="_blank" rel="noopener noreferrer">
                  <Say k="footer.tellWords" />
                </a>
              ),
            }}
          />
        </p>
      )}
    </footer>
  );
}
