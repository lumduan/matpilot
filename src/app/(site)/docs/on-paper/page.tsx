import type { Metadata } from 'next';
import { languagePair } from '@/app/share';
import { DocsNext } from '@/components/docs/DocsNav';
import { PaperGames } from '@/components/paper/PaperGames';
import { PaperSets } from '@/components/paper/PaperSets';
import { UNPLUGGED } from '@/lib/links';
import { PROJECT_NAME } from '@/lib/project';

export const metadata: Metadata = {
  ...languagePair('/docs/on-paper'),
  title: `On paper – Docs – ${PROJECT_NAME}`,
  description:
    'Robot programming without a computer: print the blocks, a floor and a paper robot, cut them out, and play four games with three children or with thirty. Free, in English and Thai.',
};

export default function OnPaperDocs() {
  return (
    <>
      <h1>{PROJECT_NAME} on paper</h1>
      <p className="home-lead">
        No computer, or one for the whole room? Print, cut and play. The cards are {PROJECT_NAME}’s
        own blocks, and a child is the computer.
      </p>

      <section className="doc-section" aria-labelledby="print-title">
        <h2 id="print-title">Print and cut</h2>
        <PaperSets />
        <ul className="doc-notes">
          <li>A4 or Letter paper. Black and white is fine, and thick paper lasts longer.</li>
          <li>
            <strong>Twenty children?</strong> Print seven sets, one for every three. The games once.
          </li>
          <li>
            Cut on the thin grey lines. <strong>“repeat” is two pieces:</strong> move them apart
            until your cards fit in between.
          </li>
        </ul>
      </section>

      <section className="doc-section" aria-labelledby="games-title">
        <h2 id="games-title">Four games</h2>
        <p>
          Three children, three jobs: read the cards, move the robot, watch for mistakes. Change
          over after each try. <strong>One rule:</strong> the robot does what the card says, even
          when it is wrong.
        </p>
        <PaperGames />
      </section>

      <section className="doc-section" aria-labelledby="no-printer-title">
        <h2 id="no-printer-title">No printer?</h2>
        <ul className="doc-notes">
          <li>
            <strong>The floor:</strong> squares on the ground, with chalk or a stick. One square is
            one step.
          </li>
          <li>
            <strong>The cards:</strong> an arrow and a number on any piece of paper.
          </li>
          <li>
            <strong>The robot:</strong> a child. A box is the house, a bag is the flower bed.
          </li>
        </ul>
      </section>

      <section className="doc-section" aria-labelledby="why-title">
        <h2 id="why-title">Does it help?</h2>
        <p>
          In{' '}
          <a href={UNPLUGGED.madrid} target="_blank" rel="noopener">
            a small study in two schools in Madrid
          </a>
          , children of 10 to 12 years had ten hours of lessons without computers. They got better
          at a test of computational thinking, and the children without those lessons did not. Its
          authors call it a good way to begin, not the whole way: so each game has a twin on the
          screen.
        </p>
      </section>
      <DocsNext from="/docs/on-paper" />
    </>
  );
}
