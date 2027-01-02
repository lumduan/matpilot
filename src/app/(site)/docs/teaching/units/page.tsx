import type { Metadata } from 'next';
import { languagePair } from '@/app/share';
import { DocsNext } from '@/components/docs/DocsNav';
import { UnitSheets } from '@/components/docs/UnitSheets';
import SHEETS from '@/components/docs/unit-sheets.json';
import { PROJECT_NAME } from '@/lib/project';

export const metadata: Metadata = {
  ...languagePair('/docs/teaching/units'),
  title: `Unit by unit – Docs – ${PROJECT_NAME}`,
  description:
    'One sheet to print for each unit of a free robot programming course: two minutes without a computer, what to ask the children, and what is easy to get wrong. In English, Spanish and Thai.',
};

export default function UnitsDocs() {
  return (
    <>
      <h1>Unit by unit</h1>
      <p className="home-lead">
        One sheet for each unit: what it is about, two minutes without a computer, what to ask, and
        what is easy to get wrong. Print the one you teach next.
      </p>
      <UnitSheets texts={SHEETS} />
      <section className="doc-section" aria-labelledby="sheets-title">
        <h2 id="sheets-title">About the sheets</h2>
        <ul className="doc-notes">
          <li>
            <strong>Questions, not answers.</strong> The children find the answer. A level’s hints
            are there when somebody is stuck.
          </li>
          <li>
            <strong>Easy to get wrong</strong> comes from the levels: a mistake that the level named
            beside it is made to show. Nobody has counted how often children make it.
          </li>
          <li>
            <strong>Levels, not minutes.</strong> How long a level takes depends on the child, so
            the sheets say how many there are, and which can wait.
          </li>
        </ul>
      </section>
      <DocsNext from="/docs/teaching/units" />
    </>
  );
}
