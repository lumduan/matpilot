import type { Metadata } from 'next';
import Link from 'next/link';
import { languagePair } from '@/app/share';
import { DocsNext } from '@/components/docs/DocsNav';
import { ProblemReport } from '@/components/docs/ProblemReport';
import { Shot } from '@/components/docs/Shot';
import { MATPILOT_SOURCE, PYTHON_DOWNLOADS, SCHOOL_COPY } from '@/lib/links';
import { PROJECT_NAME } from '@/lib/project';

export const metadata: Metadata = {
  ...languagePair('/docs/grown-ups'),
  title: `For grown-ups – Docs – ${PROJECT_NAME}`,
  description:
    'For the adults helping: what MatPilot sends where, saving a team’s work on GitHub, the AI helper and its key, using MatPilot without the internet, and checking a computer.',
};

export default function GrownUpsDocs() {
  return (
    <>
      <h1>For grown-ups</h1>
      <p className="home-lead">For the teachers, coaches and parents setting MatPilot up.</p>

      <section className="doc-section" aria-labelledby="privacy-title">
        <h2 id="privacy-title">What MatPilot sends, and where</h2>
        <p>
          MatPilot runs entirely in the browser. It has no server and no accounts, and it keeps
          programs, robots and mats in this browser. It sends something only in two cases, and only
          when someone asks:
        </p>
        <ul className="doc-notes">
          <li>
            <strong>GitHub</strong>, when you save or load on your team’s GitHub repository.
          </li>
          <li>
            <strong>The AI company you chose</strong>, when a child presses Ask in the AI helper,
            after you have turned it on with your own key.
          </li>
        </ul>
        <p>
          What stays on this computer: programs, robots, mats, levels you made, Learn progress, the
          name on certificates, the AI helper’s earlier questions and answers, and, if you choose,
          the GitHub token and AI keys. {PROJECT_NAME}’s makers never receive any of it. To remove
          it, press <strong>Forget the keys</strong> and <strong>Clear the list</strong> in the AI
          helper, or clear this site’s data in the browser’s settings. When you turn the AI helper
          off, it asks whether to keep the key in this browser or forget it.
        </p>
        <p>
          Names can travel with files. The name you give for GitHub saves goes with each save (see
          below). A robot made from a LEGO® model keeps the model file, and a model saved by
          BrickLink Studio may name its builder in its “Author” line: the robot’s file and GitHub
          saves carry it. A <strong>Share</strong> link on the Blocks page holds the program itself,
          with its name and its robot’s name (not the LEGO model): {PROJECT_NAME} sends it nowhere,
          and whoever you give it to can see the program.
        </p>
        <p>
          On matpilot.org the site’s files come through Cloudflare, which, like any web host, sees a
          device’s internet address when pages are downloaded. {PROJECT_NAME} adds no analytics or
          tracking.
        </p>
        <p>
          To show a parent or a school: <Link href="/docs/privacy">Privacy</Link> has all of this on
          one page, and how to delete it.
        </p>
      </section>

      <section className="doc-section" aria-labelledby="adverts-title">
        <h2 id="adverts-title">Free, with no adverts</h2>
        <p>
          All of {PROJECT_NAME} is free: every page, every level and every tool, with no account.
          There are no adverts on this site.
        </p>
        <ul className="doc-notes">
          <li>
            Everyone gets the same, at the same time. Nobody can pay for more of {PROJECT_NAME}, or
            get anything sooner: every child should be able to learn the same things.
          </li>
          <li>
            Our videos are on YouTube, and YouTube may show adverts with them. YouTube chooses those
            adverts; {PROJECT_NAME} does not.
          </li>
          <li>If the videos earn money one day, it goes into making more of them.</li>
        </ul>
      </section>

      <section className="doc-section" aria-labelledby="github-title">
        <h2 id="github-title">Saving a team’s work on GitHub</h2>
        <p>
          Save and Load keep a program, a robot, a mat or a Learn level you made in a file on this
          computer, or in one GitHub repository the whole team shares. In the Save window, press
          Save to GitHub and set the repository once: its name, a folder, your name for each save,
          and a token.
        </p>
        <ul className="doc-notes">
          <li>
            The token comes from a GitHub account, and GitHub accounts are for people 13 and older:
            use a parent’s, teacher’s or coach’s account, and give the token access to the team’s
            repository only.
          </li>
          <li>
            The name you give is written into each saved program and into GitHub’s history. In a
            public repository anyone can read it, and it stays: use a first name, a nickname or
            initials.
          </li>
          <li>
            The token is needed to save, and to load from a private repository. Under{' '}
            <strong>How to get a token</strong>, the settings open GitHub’s new token page with
            MatPilot’s choices filled in (“Contents: Read and write”); choose only your team’s
            repository.
          </li>
          <li>
            On a shared computer, untick <strong>Remember the token</strong>: it is then forgotten
            when the page closes.
          </li>
          <li>MatPilot never silently replaces a teammate’s newer file: it asks first.</li>
          <li>
            GitHub lists at most 1,000 files of a folder. When a team’s folder has that many, Load
            says some files may not be shown: start a new folder in the settings, or move old files
            out on GitHub. Nothing is lost; the files stay on GitHub.
          </li>
        </ul>
        <Shot
          name="grown-ups-github"
          alt="The GitHub settings: repository, folder, your name, and the token."
          caption="GitHub for your team: set it once on this computer."
        />
      </section>

      <section className="doc-section" aria-labelledby="ai-title">
        <h2 id="ai-title">The AI helper</h2>
        <p>
          The AI helper explains a program, or reviews it, in words a child can follow. It is off
          until an adult turns it on with an API key from Anthropic, OpenAI or DeepSeek.
        </p>
        <ul className="doc-notes">
          <li>
            The key goes from this browser straight to that company. MatPilot has no server, and the
            key is never put in program files or GitHub saves.
          </li>
          <li>Make a key just for MatPilot, so you can delete it on its own.</li>
          <li>
            On a shared computer, leave <strong>Remember the keys</strong> unticked, and press{' '}
            <strong>Forget the keys</strong> when you are done: a browser that reopens closed tabs
            can bring the keys back.
          </li>
          <li>Set a daily limit of questions; the helper counts them in this browser.</li>
          <li>Nothing is sent until a child presses Ask.</li>
        </ul>
        <Shot
          name="grown-ups-ai"
          alt="The AI helper settings: the company, the model, the key and the daily limit."
          caption="Turning the AI helper on: for an adult, with their own key."
        />
      </section>

      <section className="doc-section" aria-labelledby="own-ai-title">
        <h2 id="own-ai-title">Asking an AI of your own</h2>
        <p>
          In Learn, <strong>Ask your own AI</strong> writes a question for a child to copy into an
          AI app: about a level, about a run that did not pass, or about a whole unit or project.{' '}
          {PROJECT_NAME} sends nothing and connects to no AI. The child, or you, chooses the app and
          pastes the text.
        </p>
        <ul className="doc-notes">
          <li>
            The box shows all of the text, and it can be changed before it is copied. It holds the
            level, the robot, the child’s program and what the run did. A name typed into a variable
            or a block of your own is in it too, so read it together.
          </li>
          <li>
            It asks the AI to be a tutor: one question at a time, small hints, and never the
            finished program. The level’s answer is not in the text. An AI may not keep to this.
          </li>
          <li>The child is asked to write first what they think. That is where the learning is.</li>
          <li>
            Many AI apps have an age limit: check the app’s rules, and sit beside a younger child.
            No name, school or photo belongs in the text.
          </li>
          <li>An AI can be wrong. The robot has the last word: try the idea in the level.</li>
        </ul>
      </section>

      <section className="doc-section" aria-labelledby="offline-title">
        <h2 id="offline-title">Without the internet</h2>
        <p>
          MatPilot can keep a copy of itself on a computer, a Chromebook or a tablet, so it works
          where the internet is poor: at a competition, or in a classroom. The copy is all of it:
          every page, the compiler, the simulation, the Learn course and the LEGO® parts. The button
          at the top of every page shows its size before you start.
        </p>
        <ol className="doc-numbered">
          <li>
            With the internet, open MatPilot in Chrome or Edge and press <strong>Install</strong> at
            the top of the page, then <strong>Install MatPilot</strong>. It opens in its own window,
            like an app, and saves its copy. To keep the copy without installing, press{' '}
            <strong>Keep on this device</strong> instead.
          </li>
          <li>
            Wait until the button says <strong>Offline ready</strong>.
          </li>
          <li>
            Before you leave, try it: turn the Wi-Fi off, open MatPilot from its icon, open the
            pages you will use, and connect the hub.
          </li>
        </ol>
        <ul className="doc-notes">
          <li>
            Without the internet everything works except saving or loading on GitHub, the AI helper,
            and the Learn page’s lesson clips that were not saved with{' '}
            <strong>Save for offline</strong>. Bluetooth and the USB cable need no internet.
          </li>
          <li>
            When MatPilot changes, the copy saves the new version by itself the next time it is
            online, and a notice says <strong>A new version of MatPilot is ready</strong>. The copy
            you have keeps working until you press <strong>Reload now</strong>, so choose a quiet
            moment, not the middle of a match. To have it update by itself instead, choose{' '}
            <strong>Update by itself the next time MatPilot opens</strong> under New versions in the
            button&apos;s dialog.
          </li>
          <li>
            Programs, robots, mats and Learn progress stay in the browser as before. Removing the
            copy does not remove them.
          </li>
          <li>
            The address must start with <code>https://</code>: browsers keep no copy for an{' '}
            <code>http://</code> address.
          </li>
        </ul>
      </section>

      <section className="doc-section" aria-labelledby="room-title">
        <h2 id="room-title">One copy for a whole room</h2>
        <p>
          Many computers, and no internet or one slow line? One computer can give {PROJECT_NAME} to
          all the others over the room’s own Wi-Fi or cable. On the others nothing is installed:
          they open an address in the browser.
        </p>
        <ol className="doc-numbered">
          <li>
            Where there is internet, get{' '}
            <a href={SCHOOL_COPY} target="_blank" rel="noopener noreferrer">
              the copy for a school
            </a>
            , one zip file, and unpack it on one computer. For Windows 10 or 11 take{' '}
            <strong>matpilot-school-windows.zip</strong>: nothing has to be installed. The other
            one, <strong>matpilot-school.zip</strong>, is for any computer with{' '}
            <a href={PYTHON_DOWNLOADS} target="_blank" rel="noopener noreferrer">
              Python
            </a>
            , which is free.
          </li>
          <li>
            In the room, start it from the unpacked folder: double-click{' '}
            <strong>Start-MatPilot</strong> on Windows, or start <code>serve.py</code> with Python.
            It opens a page for the big screen, with the address for the others and its QR code.
          </li>
          <li>On every other device, type that address in the browser, or scan the code.</li>
        </ol>
        <ul className="doc-notes">
          <li>
            The first time, Windows may warn about a file from the internet, and its firewall asks
            about Python. The zip’s README says what to press, and what to do if the others cannot
            open the address.
          </li>
          <li>
            Every device has internet? Then no copy is needed:{' '}
            <Link href="/room">the page for the big screen</Link> shows matpilot.org and its QR
            code.
          </li>
          <li>
            Three things do not work on the others, because browsers allow them only at{' '}
            <code>https://</code> addresses: connecting a robot, installing {PROJECT_NAME}, and
            keeping a copy on the device. Connect the robot to the computer that gives{' '}
            {PROJECT_NAME} away, in Chrome or Edge, at the <code>http://localhost</code> address it
            shows.
          </li>
          <li>
            What a child makes stays in that device’s browser, under the address it was made at. Use
            the same address every time (the zip’s README says how), or press{' '}
            <strong>Back up</strong> on the Learn page at the end and <strong>Restore</strong> at
            the next meeting.
          </li>
          <li>
            Type no key or password at an <code>http://</code> address, and use it only on a network
            you trust.
          </li>
          <li>The lesson clips are not in the copy: they would make it ten times as large.</li>
          <li>
            Only a few computers, or a robot for each? Let every computer keep its own copy, as
            above.
          </li>
        </ul>
      </section>

      <section className="doc-section" aria-labelledby="check-title">
        <h2 id="check-title">Checking a computer and a hub</h2>
        <p>
          The home page checks this browser and connects to a hub to read its name and Pybricks
          version: <Link href="/#check-title">Check this computer and your hub</Link>. The{' '}
          <Link href="/hardware-test">hardware test</Link> goes through every check with a hub and
          makes a report to send to MatPilot’s maintainers.
        </p>
      </section>

      <section className="doc-section" aria-labelledby="problem-title">
        <h2 id="problem-title">Something does not work</h2>
        <p>
          Tell us, in any language. Answer the three questions in the box: the page has filled in
          the browser and the computer below them. Then put it on GitHub, or copy it to send another
          way. MatPilot sends nothing by itself.
        </p>
        <ProblemReport />
        <ul className="doc-notes">
          <li>
            GitHub needs an account, and <strong>anyone can read what is written there</strong>:
            leave out a child’s name, school and photo.
          </li>
          <li>A picture of the page, or the program’s saved file, often shows it at once.</li>
          <li>
            For a security problem there is{' '}
            <a href={`${MATPILOT_SOURCE}/security/policy`} target="_blank" rel="noopener">
              a private way
            </a>
            .
          </li>
        </ul>
      </section>
      <DocsNext from="/docs/grown-ups" />
    </>
  );
}
