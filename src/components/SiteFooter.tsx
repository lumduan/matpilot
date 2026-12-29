import { PageLink as Link } from '@/components/PageLink';
import { Say } from '@/components/Say';
import { NOTICE_FILE } from '@/lib/links';
import { PROJECT_NAME } from '@/lib/project';

/** The site's footer, in the language shown (ADR 0029 step 2d): the trademarks, the licence, privacy. */
export function SiteFooter() {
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
    </footer>
  );
}
