import type { Metadata } from 'next';
import { Esp32BenchApp } from '@/components/Esp32BenchApp';
import { Say } from '@/components/Say';
import { PROJECT_NAME } from '@/lib/project';

/** A trial page: in no menu, not in the sitemap, and not for search engines. */
export const metadata: Metadata = {
  title: `ESP32 bench – ${PROJECT_NAME}`,
  description: 'A trial page: an ESP32 board with MicroPython on a USB cable.',
  robots: { index: false, follow: false },
};

const BEFORE = [
  'bench.before.restart',
  'bench.before.spare',
  'bench.before.pins',
  'bench.before.cable',
  'bench.before.browser',
] as const;

export default function Esp32BenchPage() {
  return (
    <main className="container">
      <section className="intro">
        <h1>
          <Say k="bench.title" />
        </h1>
        <p className="muted">
          <Say k="bench.trial" />
        </p>
        <p>
          <Say k="bench.intro" />
        </p>
        <div className="notice notice-warn" data-testid="bench-before">
          <h2 className="subheading bench-first">
            <Say k="bench.before" />
          </h2>
          <ul className="plain-list">
            {BEFORE.map((key) => (
              <li key={key}>
                <Say k={key} />
              </li>
            ))}
          </ul>
        </div>
      </section>

      <noscript>
        <p className="notice notice-error">The ESP32 bench needs JavaScript to be enabled.</p>
      </noscript>

      <Esp32BenchApp />
    </main>
  );
}
