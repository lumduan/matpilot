import type { Metadata } from 'next';
import Link from 'next/link';
import { languagePair } from '@/app/share';
import { DocsNext } from '@/components/docs/DocsNav';
import { CoursePlan, MeetingPicture } from '@/components/docs/Teaching';
import { PAIR_PROGRAMMING } from '@/lib/links';
import { PROJECT_NAME } from '@/lib/project';

export const metadata: Metadata = {
  ...languagePair('/docs/teaching'),
  title: `Teaching – Docs – ${PROJECT_NAME}`,
  description:
    'For teachers, parents and club leaders: a robot programming meeting in four steps, the whole course as a plan, and what to do when somebody is stuck. Free, in English, Spanish and Thai.',
};

export default function TeachingDocs() {
  return (
    <>
      <h1>Teaching with {PROJECT_NAME}</h1>
      <p className="home-lead">
        For a class, a club or the kitchen table. You need not know how to program: play each unit
        before the children do, and you are one step ahead.
      </p>

      <section className="doc-section" aria-labelledby="meeting-title">
        <h2 id="meeting-title">A meeting, in four steps</h2>
        <MeetingPicture
          watch={{ word: 'Watch', text: 'The unit’s lesson clip, together. About two minutes.' }}
          tryIt={{
            word: 'Try',
            text: 'The levels, two children at one screen: one says, one presses. Change over at each level.',
          }}
          drive={{
            word: 'Drive',
            text: 'The same program on the real robot, on the floor.',
          }}
          tell={{
            word: 'Tell',
            text: 'Each pair says one thing that did not work at first, and what they changed.',
          }}
        />
        <p>
          A unit is about ten short levels. Take one in a meeting, or spread it over a few: nothing
          is locked, and <strong>Carry on</strong> finds the place again. No robot, or one robot for
          many? Everything runs on the screen too, and the robot goes round from pair to pair.
        </p>
      </section>

      <section className="doc-section" aria-labelledby="two-title">
        <h2 id="two-title">Two children at one computer</h2>
        <ol className="doc-numbered">
          <li>
            On the Learn page, a child presses their own face, then <strong>Two of us</strong>, and
            the friend’s face.
          </li>
          <li>
            On a level, the two faces show who presses and who tells. They change places at each new
            level, and whenever somebody presses them.
          </li>
          <li>
            Both get the stars of a level they pass, and each keeps their own best. To check one
            child alone, let them play a level alone.
          </li>
          <li>
            <strong>Just me</strong>, in the same menu, ends it. So does closing the tab, or an hour
            in which nobody uses the page: the next class starts afresh.
          </li>
        </ol>
        <p>
          Programmers work in twos as well, and call it <em>pair programming</em>. The one who
          presses is the <strong>driver</strong>, and the one who tells is the{' '}
          <strong>navigator</strong>. The{' '}
          <a href={PAIR_PROGRAMMING} target="_blank" rel="noopener">
            Raspberry Pi Foundation’s two pages for teachers
          </a>{' '}
          say why it helps, and what to look out for: change over often, and let neither of the two
          do it all.
        </p>
      </section>

      <section className="doc-section" aria-labelledby="plan-title">
        <h2 id="plan-title">The course as a plan</h2>
        <p>
          Press a unit for its sheet, to print: two minutes without a computer, and what to ask.
        </p>
        <CoursePlan
          stretches={[
            {
              title: 'Drive',
              learns: 'Put moves in order, and say “again” instead of building them twice.',
              robot: 'The claw robot, or any robot with two wheels.',
            },
            {
              title: 'Look and decide',
              learns: 'The robot sees a colour, chooses what to do, and follows a road.',
              robot:
                'Two colour sensors that look down. Only one? Choose it under “My real robot has”, beside unit 0 on the Learn page, and the levels say what to change.',
            },
            {
              title: 'Tidy up',
              learns: 'Give a job a name, give a number a name, and use them again.',
              robot: 'The same robot.',
            },
            {
              title: 'Do a whole job',
              learns: 'Fetch, carry and deliver, and make it work every time.',
              robot: 'The claw.',
            },
            {
              title: 'More, as you like',
              learns: 'Each of these is a new idea. Pick what they are curious about.',
              robot:
                'Unit 8: an Xbox controller. Unit 12: a distance sensor at the back. Unit 15: two robots; on the screen there are two already.',
            },
          ]}
        />
        <p>
          Building the robot first? <Link href="/docs/teaching/units#unit-build">Unit 0</Link> has
          its building guide. Older children may like the{' '}
          <Link href="/learn/projects">projects</Link>: a few levels each, about how a real thing
          works, such as a car that keeps its lane.
        </p>
      </section>

      <section className="doc-section" aria-labelledby="before-title">
        <h2 id="before-title">Before the first meeting</h2>
        <ol className="doc-numbered">
          <li>
            On each computer, <Link href="/#check-title">check the browser and the hub</Link>.
          </li>
          <li>
            Put Pybricks on each hub: <Link href="/docs/get-started">Get started</Link> shows how.
          </li>
          <li>
            Poor internet in the room? Press <strong>Keep on this device</strong> at home:{' '}
            <Link href="/docs/grown-ups#offline-title">Without the internet</Link>. Many computers?
            One can give {PROJECT_NAME} to all of them:{' '}
            <Link href="/docs/grown-ups#room-title">One copy for a whole room</Link>.
          </li>
          <li>
            Children who share a computer: press the round <strong>+</strong> on the Learn page for
            each. They choose a face, and a nickname will do.
          </li>
          <li>
            Somebody mixes up red and green? The round button for light or dark, at the top of the
            page, has <strong>Colours’ names</strong>: the colours’ names on the mat and on the
            blocks.
          </li>
          <li>Play levels 1-1 to 1-3 yourself.</li>
        </ol>
      </section>

      <section className="doc-section" aria-labelledby="stuck-title">
        <h2 id="stuck-title">When somebody is stuck</h2>
        <p>Try these in order, and keep your hands off the mouse.</p>
        <ol className="doc-numbered">
          <li>
            <strong>Ask two things:</strong> What did you want it to do? What did it do?
          </li>
          <li>
            <strong>Step by step</strong>, after a run: the robot goes block by block, and the block
            it is doing lights up. Ask at which block it goes wrong.
          </li>
          <li>
            <strong>Hint</strong>, one of the four little pictures under <strong>Stuck?</strong>:
            one at a time. The last one nearly gives the answer.
          </li>
          <li>
            <strong>Watch</strong>, the first of them: the robot does it, and the blocks are not
            shown.
          </li>
          <li>Leave it, and play the next one. It is easier tomorrow.</li>
        </ol>
        <p>A run that goes wrong is not a mistake to hide: it is what the meeting is about.</p>
      </section>

      <section className="doc-section" aria-labelledby="speeds-title">
        <h2 id="speeds-title">The quick and the slow</h2>
        <ul className="doc-notes">
          <li>
            <strong>Quick:</strong> the Bonus levels, three stars with fewer blocks, or{' '}
            <strong>Make a level</strong> for a friend to solve.
          </li>
          <li>
            <strong>Slow:</strong> go on to the next unit without the Bonus levels. They wait.
          </li>
          <li>
            <strong>Not the same age?</strong> Let the younger one say what the robot should do, and
            the older one find the blocks.
          </li>
        </ul>
      </section>

      <section className="doc-section" aria-labelledby="after-title">
        <h2 id="after-title">After the meeting</h2>
        <ul className="doc-notes">
          <li>
            <strong>Back up</strong>, on the Learn page, puts every learner’s stars and programs in
            one file. A school computer may forget what the browser kept:{' '}
            <Link href="/docs/learn#learners-title">why, and how to restore</Link>.
          </li>
          <li>
            A finished unit has a <strong>Certificate</strong>, with the child’s face and name, to
            print or to send home as a picture.
          </li>
        </ul>
      </section>
      <DocsNext from="/docs/teaching" />
    </>
  );
}
