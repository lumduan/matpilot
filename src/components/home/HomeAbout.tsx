'use client';

import { PageLink as Link } from '@/components/PageLink';
import { Icon } from '@/components/Icon';
import { Say } from '@/components/Say';
import { useLocale } from '@/hooks/useLocale';
import { VIDEOS_OUT } from '@/lib/video-programs/out';

/**
 * What a grown-up wants to know, at the very end of the home page: above, it stood between a child
 * and the pictures (the maintainer's ask of 2026-12-29). The box about the language is only for a
 * site that is not in English (ADR 0029, D5 step 3).
 */
export function HomeAbout() {
  const { locale } = useLocale();
  return (
    <section className="doc-section" aria-labelledby="about-title" data-testid="home-about">
      <h2 id="about-title">
        <Say k="home.about.title" />
      </h2>
      <ul className="home-cards home-about">
        <li>
          <h3>
            <Say k="home.about.what" />
          </h3>
          <p>
            <Say k="home.about" />
          </p>
          {/* Once an episode of the series is out (ADR 0044 D6). */}
          {VIDEOS_OUT && (
            <p>
              <Link href="/videos" data-testid="home-videos">
                <Say k="home.videos" />
              </Link>
            </p>
          )}
        </li>
        <li data-testid="home-parents">
          <h3>
            <Icon name="person" /> <Say k="home.about.parents" />
          </h3>
          <p>
            <Say
              k="home.parents"
              slots={{
                link: (
                  <Link href="/docs/grown-ups">
                    <Say k="docs.page.grownUps.title" />
                  </Link>
                ),
              }}
            />
          </p>
          <p>
            <Say
              k="home.teachers"
              slots={{
                link: (
                  <Link href="/docs/teaching" data-testid="home-teaching">
                    <Say k="docs.page.teaching.title" />
                  </Link>
                ),
              }}
            />
          </p>
        </li>
        {locale !== 'en' && (
          <li lang={locale} data-testid="language-note">
            <h3>
              <Icon name="globe" /> <Say k="home.about.language" />
            </h3>
            <p>
              <Say k="home.later" />
            </p>
          </li>
        )}
      </ul>
    </section>
  );
}
