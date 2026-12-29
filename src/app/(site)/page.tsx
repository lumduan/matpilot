import type { Metadata } from 'next';
import Link from 'next/link';
import { shareCard } from '@/app/share';
import { MatPilotApp } from '@/components/MatPilotApp';
import { BlocksBasics } from '@/components/docs/BlocksBasics';
import { PybricksCredit } from '@/components/docs/PybricksCredit';
import { PybricksInstall } from '@/components/docs/PybricksInstall';
import { HomeCards } from '@/components/home/HomeCards';
import { Icon } from '@/components/Icon';
import { LanguageNote } from '@/components/LanguageNote';
import { Say } from '@/components/Say';
import { Shot } from '@/components/docs/Shot';
import { PROJECT_NAME } from '@/lib/project';
import { VIDEOS_OUT } from '@/lib/video-programs/out';
import {
  BlocksIcon,
  BluetoothIcon,
  BookIcon,
  ComputerIcon,
  HubIcon,
  MatIcon,
  RobotIcon,
} from '@/components/docs/icons';

export const metadata: Metadata = shareCard({
  title: `${PROJECT_NAME}: code your robot, test it in 3D`,
  description:
    'Code your LEGO® SPIKE Prime robot with blocks, test it on a mat in 3D, and learn one level at a time. Free, in your browser, with Pybricks on the hub.',
});

export default function HomePage() {
  return (
    <main className="home">
      <section className="container container-wide home-hero">
        <h1>
          <Say k="home.title" />
        </h1>
        <p className="home-lead">
          <Say k="home.lead" />
        </p>
        {/* The five pages, in pictures: a child chooses one without reading the page. */}
        <HomeCards />
      </section>

      <div className="container">
        <section className="home-about">
          <p>
            <Say k="home.about" />
          </p>
          <p className="home-parents" data-testid="home-parents">
            <Icon name="person" />{' '}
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
          {/* Once an episode of the series is out (ADR 0044 D6). */}
          {VIDEOS_OUT && (
            <p>
              <Link href="/videos" data-testid="home-videos">
                <Say k="home.videos" />
              </Link>
            </p>
          )}
          <LanguageNote />
        </section>

        <section className="doc-section" aria-labelledby="start-title">
          <h2 id="start-title">
            <Say k="home.steps" />
          </h2>
          <ol className="home-cards">
            <li>
              <ComputerIcon />
              <h3>
                <Say k="home.step1.title" />
              </h3>
              <p>
                <Say k="home.step1.text" />
              </p>
            </li>
            <li>
              <HubIcon />
              <h3>
                <Say k="home.step2.title" />
              </h3>
              <p>
                <Say
                  k="home.step2.text"
                  slots={{
                    link: (
                      <a href="#install-pybricks">
                        <Say k="home.step2.link" />
                      </a>
                    ),
                  }}
                />
              </p>
            </li>
            <li>
              <BluetoothIcon />
              <h3>
                <Say k="home.step3.title" />
              </h3>
              <p>
                <Say
                  k="home.step3.text"
                  slots={{
                    button: (
                      <strong>
                        <Say k="home.step3.button" />
                      </strong>
                    ),
                  }}
                />
              </p>
            </li>
            <li>
              <BlocksIcon />
              <h3>
                <Say k="home.step4.title" />
              </h3>
              <p>
                <Say
                  k="home.step4.text"
                  slots={{
                    button: (
                      <strong>
                        <Say k="home.step4.button" />
                      </strong>
                    ),
                  }}
                />
              </p>
            </li>
          </ol>
        </section>

        <PybricksInstall />

        <section className="doc-section" aria-labelledby="blocks-title">
          <h2 id="blocks-title">
            <Say k="home.blocksPage" />
          </h2>
          <Shot
            name="blocks-page"
            alt="The Blocks page: blocks on the left, their Python on the right."
          />
          <BlocksBasics />
          <p>
            <Link href="/docs/blocks">
              <Say k="home.blocksMore" />
            </Link>
          </p>
        </section>

        <section className="doc-section" aria-labelledby="more-title">
          <h2 id="more-title">
            <Say k="home.more" />
          </h2>
          <ul className="home-cards home-cards-links">
            <li>
              <RobotIcon />
              <h3>
                <Link href="/robot">
                  <Say k="nav.robots" />
                </Link>
              </h3>
              <p>
                <Say k="home.robots" />
              </p>
            </li>
            <li>
              <MatIcon />
              <h3>
                <Link href="/mats">
                  <Say k="nav.mats" />
                </Link>
              </h3>
              <p>
                <Say k="home.mats" />
              </p>
            </li>
            <li>
              <BookIcon />
              <h3>
                <Link href="/docs">
                  <Say k="nav.docs" />
                </Link>
              </h3>
              <p>
                <Say k="home.docsCard" />
              </p>
            </li>
          </ul>
        </section>

        <PybricksCredit />

        <section className="doc-section" aria-labelledby="check-title">
          <h2 id="check-title">
            <Say k="home.check" />
          </h2>
          <p className="muted">
            <Say
              k="home.checkText"
              slots={{
                program: (
                  <Link href="/program">
                    <Say k="home.checkProgram" />
                  </Link>
                ),
                test: (
                  <Link href="/hardware-test">
                    <Say k="home.checkTest" />
                  </Link>
                ),
              }}
            />
          </p>
          <noscript>
            <p className="notice notice-error">MatPilot needs JavaScript to be enabled.</p>
          </noscript>
          <MatPilotApp />
        </section>
      </div>
    </main>
  );
}
