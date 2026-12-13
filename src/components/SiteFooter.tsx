import { Say } from '@/components/Say';
import { NOTICE_FILE } from '@/lib/links';
import { PROJECT_NAME } from '@/lib/project';

/** The site's footer, in the language shown (ADR 0029 step 2d): the trademarks, and the licence. */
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
    </footer>
  );
}
