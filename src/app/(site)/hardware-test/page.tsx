import type { Metadata } from 'next';
import Link from 'next/link';
import { HardwareTestApp } from '@/components/HardwareTestApp';
import { RefusedFile } from '@/components/RefusedFile';
import { Say } from '@/components/Say';
import { PROJECT_NAME } from '@/lib/project';
import { TESTED_FIRMWARE_VERSION } from '@/lib/pybricks/baseline';

export const metadata: Metadata = {
  title: `Hardware test – ${PROJECT_NAME}`,
  description:
    'Step-by-step check of MatPilot with a real LEGO® SPIKE Prime hub, with a report for the compatibility table.',
};

export default function HardwareTestPage() {
  return (
    <main className="container">
      <section className="intro">
        <p className="muted">
          <Link href="/">
            ← <Say k="nav.home" slots={{ name: PROJECT_NAME }} />
          </Link>
        </p>
        <h1>
          <Say k="hwtest.title" />
        </h1>
        <p>
          <Say k="hwtest.intro" />
        </p>
        <h2 className="subheading">
          <Say k="hwtest.before" />
        </h2>
        <ul className="plain-list">
          <li>
            <Say k="hwtest.before.browser" />
          </li>
          <li>
            <Say k="hwtest.before.hub" slots={{ version: TESTED_FIRMWARE_VERSION }} />
          </li>
          <li>
            <Say k="hwtest.before.close" />
          </li>
          <li>
            <Say k="hwtest.before.android" />
          </li>
          <li>
            <Say k="hwtest.before.unsupported" />
          </li>
        </ul>
      </section>

      <noscript>
        <p className="notice notice-error">The hardware test needs JavaScript to be enabled.</p>
      </noscript>

      <HardwareTestApp />
      <RefusedFile />
    </main>
  );
}
