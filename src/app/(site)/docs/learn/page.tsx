import type { Metadata } from 'next';
import Link from 'next/link';
import { DocsNext } from '@/components/docs/DocsNav';
import { Shot } from '@/components/docs/Shot';
import { PROJECT_NAME } from '@/lib/project';

export const metadata: Metadata = {
  title: `Learn – ${PROJECT_NAME}`,
  description:
    'Learn to program a robot one level at a time: small problems for the claw robot on a mat, solved with blocks and watched in 3D, up to a WRO RoboMission style mission.',
};

export default function LearnDocs() {
  return (
    <>
      <h1>Learn</h1>
      <p className="home-lead">
        A course of short levels, like code.org’s, for a robot. Each level is a small problem on a
        mat: reach a house, push a parcel home, go round a flower bed, fix a program that goes the
        wrong way. You solve it with blocks, press Run, and watch the robot do it in 3D.
      </p>

      <section className="doc-section" aria-labelledby="map-title">
        <h2 id="map-title">The levels</h2>
        <p>
          Open <Link href="/learn">Learn</Link>. Each unit teaches one idea, and its levels go from
          easy to hard. Each level is a picture of its mat in 3D, with the robot where it starts;
          the words on the picture say what the level teaches. The next level to do has a blue
          frame, and every level you pass has a green one and shows its stars. Each unit says how
          many of its levels you have passed, and when you have passed them all, it has a{' '}
          <strong>🏅 Certificate</strong> to print, with your name on it (the name stays in this
          browser). Nothing is locked: open any level you like.
        </p>
        <Shot
          name="learn-map"
          alt="The Learn page: the units in order, and the First moves unit's levels as pictures of their mats in 3D, the first one marked as the next to do."
          marks={[
            { at: 'continue', label: 'Start, or carry on from the next level to do.' },
            {
              at: 'bubble',
              label:
                'A level: its mat in 3D and what it teaches, its number and name, and its stars once passed.',
            },
          ]}
        />
      </section>

      <section className="doc-section" aria-labelledby="level-title">
        <h2 id="level-title">A level</h2>
        <ol className="doc-numbered">
          <li>Read the story and the goal.</li>
          <li>
            Drag blocks from the side (the top on a phone) under{' '}
            <strong>when the program starts</strong>, and change their numbers. A level gives only
            the blocks it needs.
          </li>
          <li>
            Press <strong>Run</strong>. The robot does your program on the mat in 3D: drag to turn
            the view, pinch or scroll to zoom.
          </li>
          <li>
            The result says what happened, for example “The robot stopped 12 cm from the Green
            house”. Change the blocks and run again.
          </li>
        </ol>
        <Shot
          name="learn-level"
          alt="A Learn level: the story and goal on the left, the claw robot on the mat in 3D, the blocks below, and the result with three stars."
          marks={[
            { at: 'goal', label: 'What to do.' },
            { at: 'view', label: 'The robot on the mat, in 3D.' },
            { at: 'blocks', label: 'The blocks to use, and your program.' },
            { at: 'result', label: 'Passed, and the stars: three for the fewest blocks.' },
          ]}
        />
        <ul className="doc-notes">
          <li>
            <strong>Stars:</strong> three when your program uses no more blocks than it takes, two
            for a couple more, one otherwise. Only blocks joined to{' '}
            <strong>when the program starts</strong> count, because only they run.
          </li>
          <li>
            <strong>📏 Measure</strong> is a ruler: tap one place on the mat, then another, and it
            says how far apart they are and at what angle, for example “570 mm from the robot’s
            middle to the middle of the Yellow house, at 52° on the mat. To face it, the robot turns
            left 52°.” A tap near the robot’s middle, a zone’s middle or a parcel snaps to it.
            Measure first, then type the number: no guessing.
          </li>
          <li>
            <strong>Hints</strong> come one at a time. The last one nearly gives the answer.
          </li>
          <li>
            <strong>Kinds of level:</strong> build a program; fix the bug in one; and predict, where
            you choose where the robot will stop before you run it.
          </li>
          <li>
            <strong>Two versions of the mat:</strong> in some levels the red line moves, or the card
            changes colour, as a competition mat changes from run to run. Run tries your program on
            each version, and the buttons above the robot show ✓ or ✗ for each one. A program that
            guesses passes one version; a program that looks with the colour sensor passes them all.
          </li>
          <li>
            <strong>🎮 The driver’s recording:</strong> in the controller levels, a driver’s drive
            with the Xbox controller was recorded, and it plays back to your program on the mat: the
            sticks, the triggers and the buttons, moment by moment. The recording is listed beside
            the story. While the run plays, the controller is drawn as your program reads it, its
            sticks pushed and its buttons lit, and the moment is marked in the list. Your job is the
            program that turns the driver’s hands into the robot’s moves; on the real robot, the
            same program follows the real controller.
          </li>
          <li>
            <strong>🎮 Record my own drive</strong>, in the controller levels: plug an Xbox
            controller into the computer (or pair it with the computer), press a button on it, and
            after a count of three, drive. A quick preview shows where the robot is going. Press
            Menu (☰) or Stop to finish. Then Run plays your own drive to your program, instead of
            the driver’s. <strong>Use the driver’s recording</strong> goes back.
          </li>
          <li>
            <strong>🧰 Set it up for real</strong>, under the goal, says how to lay the level’s mat
            out on the floor for the real robot: each coloured area, line and parcel with its size
            and place in millimetres from the mat’s bottom-left corner, and where to put the robot
            down. <strong>Download the mat picture</strong> gives a picture that prints at the mat’s
            real size at 100 %.
          </li>
          <li>
            <strong>Time:</strong> the missions have WRO’s two minutes. When you pass one, it says
            how long the run took, for example “The run took 41 s of the 120 s allowed”.
          </li>
          <li>
            <strong>½× 1× 2×</strong>, after a run, choose how fast it plays: slowly to see a turn
            or a grab closely, quickly to get to the end. Then <strong>Watch again</strong>.
          </li>
          <li>
            <strong>🐍 Python</strong> shows the Python your blocks make, beside them, as you change
            them. The real robot runs exactly this.
          </li>
          <li>
            <strong>🤖 On the real robot</strong> takes your program to the{' '}
            <Link href="/blocks">Blocks</Link> page: press <strong>Open it</strong> there, connect
            the hub, and press Run. <strong>Undo</strong> on the Blocks page brings back the program
            that was open there before.
          </li>
          <li>
            Your progress and your programs stay in this browser. Nothing is sent anywhere, and no
            account is needed. <strong>Start over</strong> puts a level’s own program back.{' '}
            <strong>Save progress to a file</strong>, on the Learn page, keeps it safe;{' '}
            <strong>Load progress from a file</strong> brings it to another computer or browser.
            Loading keeps, for each level, the better of the two: nothing is lost.
          </li>
        </ul>
        <h3>A controller level</h3>
        <Shot
          name="learn-controller"
          alt="Level 8-4 as its run plays back: the driver's recording beside the story with the moment it is at marked, the Xbox controller drawn as the program reads it then, and the robot in 3D."
          marks={[
            { at: 'drawing', label: 'The controller as your program reads it at this moment.' },
            { at: 'now', label: 'What the driver is doing now, marked in the recording.' },
            { at: 'view', label: 'The robot doing it on the mat.' },
          ]}
        />
      </section>

      <section className="doc-section" aria-labelledby="robot-title">
        <h2 id="robot-title">The robot</h2>
        <p>
          The levels use MatPilot’s example claw robot: two large motors on 56 mm wheels (left wheel
          on port B, right wheel on A), a medium motor for the claw on E, and two colour sensors
          looking down on C (left) and D (right). You can build it from its LEGO® model: open{' '}
          <code>claw-bot.ldr</code> in BrickLink Studio and use its building steps (see{' '}
          <Link href="/docs/robots">Robots</Link>). A program from a level is an ordinary MatPilot
          program, so the same blocks run on the real robot from the Blocks page.
        </p>
      </section>
      <DocsNext from="/docs/learn" />
    </>
  );
}
