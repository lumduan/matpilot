import type { Metadata } from 'next';
import Link from 'next/link';
import { languagePair } from '@/app/share';
import { DocsNext } from '@/components/docs/DocsNav';
import { PrivacyPicture } from '@/components/docs/PrivacyPicture';
import { HOST, MATPILOT_SOURCE } from '@/lib/links';
import { PROJECT_NAME } from '@/lib/project';

export const metadata: Metadata = {
  ...languagePair('/docs/privacy'),
  title: `Privacy – Docs – ${PROJECT_NAME}`,
  description:
    'For parents and teachers: what MatPilot keeps in the browser, the few moments when something leaves the device, and how to delete it. No accounts, no adverts, no tracking.',
};

/**
 * What MatPilot does with data, for parents, teachers and anyone who asks for a privacy page.
 * Every sentence must be true of the code (src/lib/csp.ts, the stores, the ADRs): when one stops
 * being true, change it and the date at the end. ./privacy.test.ts in src/components/docs/ holds
 * it to the sites the pages may contact.
 */
export default function PrivacyDocs() {
  return (
    <>
      <h1>Privacy</h1>
      <p className="home-lead">
        For parents and teachers: what {PROJECT_NAME} keeps, and the few moments when something
        leaves the device.
      </p>
      <PrivacyPicture
        stays="Stays in this browser"
        programs="Programs"
        robots="Robots"
        mats="Mats"
        stars="Stars and levels"
        names="Learners’ names"
        hub="The hub: by Bluetooth or cable, not the internet"
        leaves="Leaves only when someone presses"
        github={{ press: 'Save, Load', to: 'GitHub, if your team uses it' }}
        ai={{ press: 'Ask the AI', to: 'The AI company an adult chose' }}
        site={{ press: 'A link', to: 'That website' }}
      />
      <ul className="doc-notes">
        <li>
          <strong>No account.</strong> Nobody signs up, and there is no password.
        </li>
        <li>
          <strong>No adverts, no analytics, no tracking.</strong> {PROJECT_NAME} sets no cookies.
        </li>
        <li>
          <strong>Nothing you make is sent to {PROJECT_NAME}’s makers.</strong> It has no server to
          keep it on.
        </li>
        <li>
          <strong>Children</strong> are never asked for their age, email address, school or photo.
          Where there is room for a name, a nickname will do.
        </li>
      </ul>

      <section className="doc-section" aria-labelledby="kept-title">
        <h2 id="kept-title">What stays in this browser</h2>
        <ul className="doc-notes">
          <li>
            Programs, robots and mats, with the picture, PDF or LEGO® model they were made from.
          </li>
          <li>
            The last programs of the <strong>Blocks</strong> page, until you clear them in its Load
            window.
          </li>
          <li>
            Each learner’s name, drawn face, stars and level programs, what they wrote to the
            thinking helper, and the levels you made.
          </li>
          <li>Choices, such as the language, and the results of the hardware test.</li>
          <li>
            From the <strong>Videos</strong> page: only a mark of the last program opened, never
            which videos you watched.
          </li>
          <li>
            Only if an adult sets them up: the GitHub settings and token, and the AI helper’s key
            and its earlier questions and answers.
          </li>
          <li>
            Only if you ask for it: a copy of {PROJECT_NAME} and its lesson clips, to use without
            the internet.
          </li>
        </ul>
        <p>Anyone who uses this browser on this device can see what is kept in it.</p>
      </section>

      <section className="doc-section" aria-labelledby="leaves-title">
        <h2 id="leaves-title">What leaves, and when</h2>
        <ul className="doc-notes">
          <li>
            <strong>GitHub</strong>, when you save there, press <strong>Load</strong> once GitHub is
            set up, or check its settings. What you save goes to your team’s repository and stays in
            its history, with the name typed in the GitHub settings. In a public repository anyone
            can read it.
          </li>
          <li>
            <strong>The AI helper</strong> is off until an adult turns it on with their own key from
            Anthropic, OpenAI or DeepSeek. The key goes only to that company. When a child presses{' '}
            <strong>Ask the AI</strong>, the program and the question go there too, and the
            company’s own rules apply.
          </li>
          <li>
            <strong>A link to another website</strong>, such as a video on YouTube, opens that
            company’s page, with its own rules. {PROJECT_NAME}’s pages hold no YouTube player.
          </li>
        </ul>
        <p>These send nothing over the internet:</p>
        <ul className="doc-notes">
          <li>
            <strong>Bluetooth and the USB cable</strong> go straight from this device to the hub.
          </li>
          <li>
            <strong>Ask your own AI</strong> writes a text to copy. You choose whether to paste it
            into another app: read it first, as names typed into a program are in it.
          </li>
          <li>
            <strong>Share</strong>, on the Blocks page, writes the program into the link itself: its
            name, blocks and robot. The link goes to nobody until you give it to someone, and anyone
            who has it can see the program.
          </li>
          <li>
            <strong>Take my stars to another device</strong>, in a learner’s menu on Learn, does the
            same with the drawn face, the levels passed, their stars and the level played last. The
            name is left out.
          </li>
          <li>
            <strong>The loudspeaker beside a goal, a hint or a result</strong> in Learn reads it
            aloud only with a voice that the browser says is on this device.
          </li>
          <li>
            <strong>A file you save</strong> stays on this device until you give it to someone. It
            can hold names: a learner’s, or the builder’s of a LEGO® model.
          </li>
        </ul>
      </section>

      <section className="doc-section" aria-labelledby="host-title">
        <h2 id="host-title">Opening a page</h2>
        <p>
          The pages of matpilot.org come from {HOST.name}, a hosting company. Like any web host, it
          sees the internet (IP) address of the device that asks for a page. When a page cannot be
          reached, some browsers, such as Chrome, can also tell {HOST.name} that it failed. What{' '}
          {HOST.name} does with this is in{' '}
          <a href={HOST.privacy} target="_blank" rel="noopener">
            {HOST.name}’s privacy policy
          </a>
          .
        </p>
      </section>

      <section className="doc-section" aria-labelledby="delete-title">
        <h2 id="delete-title">Keep a copy, or delete it</h2>
        <ul className="doc-notes">
          <li>
            <strong>A copy:</strong> <strong>Back up</strong>, on <Link href="/learn">Learn</Link>,
            puts the learners, levels, robots, mats, and the programs on the Blocks page and the
            Program &amp; Monitor page in one file. Settings are not in it, nor your GitHub token or
            AI key.
          </li>
          <li>
            <strong>One learner:</strong> on Learn, press the face, then <strong>Remove</strong>. It
            works when there are two learners or more.
          </li>
          <li>
            <strong>A robot, a mat or a level you made:</strong> <strong>Delete</strong>, where you
            made it.
          </li>
          <li>
            <strong>Keys and questions:</strong> <strong>Forget the token</strong> in the GitHub
            settings; <strong>Forget the keys</strong> and <strong>Clear the list</strong> in the AI
            helper.
          </li>
          <li>
            <strong>Everything:</strong> clear the data of matpilot.org in the browser’s settings.
            The stars and programs go too, so keep a copy first.
          </li>
        </ul>
        <p>What is already on GitHub, or with an AI company, is not deleted by this.</p>
      </section>

      <section className="doc-section" aria-labelledby="questions-title">
        <h2 id="questions-title">Questions</h2>
        <p>
          Ask{' '}
          <a href={`${MATPILOT_SOURCE}/issues`} target="_blank" rel="noopener">
            on {PROJECT_NAME}’s GitHub
          </a>
          . Anyone can read what is written there, so leave out names and anything private. For a
          security problem there is{' '}
          <a href={`${MATPILOT_SOURCE}/security/policy`} target="_blank" rel="noopener">
            a private way
          </a>
          .
        </p>
        <p className="muted">Last changed: 27 December 2026.</p>
      </section>
      <DocsNext from="/docs/privacy" />
    </>
  );
}
