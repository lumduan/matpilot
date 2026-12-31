import type { Metadata } from 'next';
import Link from 'next/link';
import { DocsNext } from '@/components/docs/DocsNav';
import { Shot } from '@/components/docs/Shot';
import { PROJECT_NAME } from '@/lib/project';

export const metadata: Metadata = {
  title: `Mats – Docs – ${PROJECT_NAME}`,
  description:
    'Put a competition mat on the screen, place a robot on it, draw a path that finds its place on lines and walls, and try a block program on the mat before the real run.',
};

export default function MatsDocs() {
  return (
    <>
      <h1>Mats</h1>
      <p className="home-lead">
        Put your competition mat on the screen at its real size. Place your robot on it, measure,
        draw a path, and try a program on the mat before you try it on the table.
      </p>

      <section className="doc-section" aria-labelledby="add-title">
        <h2 id="add-title">Add a mat</h2>
        <ol className="doc-numbered">
          <li>
            Open <Link href="/mats">Mats</Link> and press <strong>Add a mat</strong>.
          </li>
          <li>
            Choose the mat’s PDF, the printing file a competition gives out: MatPilot reads its real
            size from it. A photo or a picture works too; then you type its size.
          </li>
          <li>
            Press the picture of where it lies: <strong>On a table with walls</strong>, as at a
            competition, or <strong>On the floor</strong>.
          </li>
          <li>Choose the competition’s rules, if there are any, to check your robot’s size.</li>
        </ol>
        <p>The robot open on the Robots page stands in the middle of the new mat.</p>
        <p>
          No mat file? While the page has no mats, press <strong>Try an example</strong>: MatPilot
          adds its own mat, <strong>Example – Harbour Town</strong>, as big as a competition table.
          Its garage to start in, four houses to deliver to, a pond to keep out of and its black
          line are marked already, and the robot open on the Robots page stands in the garage.
        </p>
        <Shot
          name="mats-page"
          alt="The Mats page: the mat with a robot on it, and the mat's and robot's settings on the right."
          marks={[
            { at: 'add', label: 'Add a mat, and Load or Save one.' },
            { at: 'robot', label: 'Your robot on the mat: drag it, or turn it by its handle.' },
            { at: 'pose', label: 'Its place in numbers: press it to type where it stands.' },
            { at: 'tools', label: 'Move, Ruler and Area.' },
            { at: 'tabs', label: 'Mat, Path and Run: what the panel shows.' },
          ]}
        />
      </section>

      <section className="doc-section" aria-labelledby="tools-title">
        <h2 id="tools-title">The tools</h2>
        <p>
          On the <strong>Mat</strong> tab:
        </p>
        <ul className="doc-notes">
          <li>
            <strong>Move</strong>: drag the robot, or the mat to look around.
          </li>
          <li>
            <strong>Ruler</strong>: measure from one point to another, in millimetres.
          </li>
          <li>
            <strong>Area</strong>: mark the start area and the targets, one rectangle at a time. The
            first one is the start area, and the robot goes and stands in it.
          </li>
        </ul>
        <p>
          Each area has a row under <strong>Areas</strong>. Press its picture to open it, and
          choose:
        </p>
        <ul className="doc-notes">
          <li>
            what it is: <strong>Start area</strong>, <strong>Target</strong>,{' '}
            <strong>Keep out</strong>, <strong>Solid object</strong> or <strong>Other</strong>;
          </li>
          <li>
            its colour: <strong>From the mat</strong>, the colour the mat has there, or one of
            seven. Keep out is always the red and white sign.
          </li>
        </ul>
        <p>Two more rows:</p>
        <ul className="doc-notes">
          <li>
            <strong>Lines on this mat</strong>: the line the colour sensor looks for, picked on the
            mat and measured on the real one.
          </li>
          <li>
            <strong>Walls round the mat</strong>: on when the mat lies against walls, as on a
            competition table.
          </li>
        </ul>
        <p>
          Both are for finding the robot’s place again: see{' '}
          <Link href="/docs/lines-and-walls#lines-title">Lines and walls</Link>.
        </p>
      </section>

      <section className="doc-section" aria-labelledby="path-title">
        <h2 id="path-title">Make a path</h2>
        <p>
          Open the <strong>Path</strong> tab. Every move is a picture there. On a phone the pictures
          are in a bar over the mat too, so you see the mat while you press them.
        </p>
        <ol className="doc-numbered">
          <li>
            Under <strong>Tap on the mat, and the robot goes</strong>, press{' '}
            <strong>Forward</strong> (<strong>Drive to</strong> in a phone’s bar). Then tap on the
            mat where the robot should go, point by point. It turns to face each point, then drives
            straight to it. Drag a point’s number to move it.
          </li>
          <li>
            With <strong>Backward</strong> there (<strong>Back up to</strong> on a phone), the robot
            turns its back to the point and reverses there. The mat shows that part in orange.
          </li>
          <li>
            Under <strong>Add a move</strong>, <strong>Forward</strong>, <strong>Backward</strong>,{' '}
            <strong>Turn</strong>, <strong>Speed</strong> and <strong>Wait</strong> add a move after
            the chosen one. What you can change about it is right under the pictures.
            <ul className="doc-notes">
              <li>
                A turn puts a round handle around the robot: drag it, and a faint robot turns with
                it, with the angle written on the mat. Or tap a picture: a quarter turn, an eighth,
                or turning around.
              </li>
              <li>
                A drive has a handle past the robot’s nose: pull it to make the drive longer or
                shorter.
              </li>
              <li>A wait has − and + for half seconds; a speed has a lever from slow to fast.</li>
            </ul>
          </li>
          <li>
            The list shows every move in order. Press a move to choose it and open it: there are
            boxes for exact numbers, and ↑ and ↓ to change the order. New moves go after the chosen
            one, and the faint robot shows where the robot is then. The round arrow at the bottom,{' '}
            <strong>Undo</strong>, takes the last change back.
          </li>
          <li>
            <strong>Run it on the mat</strong> to watch it. <strong>Send to Blocks</strong> makes it
            blocks and opens the Blocks page: open the tab it goes in and press{' '}
            <strong>Add at the end of …</strong>. If only our example program is there, the button
            says <strong>Use this path in place of the example</strong>.
          </li>
        </ol>
        <Shot
          name="mats-path"
          alt="The Path tab: the moves as pictures, a path on the mat with a part backed up in orange, and a turn's round handle around the robot."
          marks={[
            { at: 'tap', label: 'Forward or Backward: how the robot goes where you tap.' },
            { at: 'add', label: 'Add a move: press its picture.' },
            { at: 'turns', label: 'Pictures of turns: tap one.' },
            { at: 'dial', label: 'Or drag the round handle: the angle shows on the mat.' },
            { at: 'back', label: 'A part driven backward.' },
            { at: 'list', label: 'Every move in order: press one for its exact numbers.' },
          ]}
        />
        <p>
          The path stays with the mat in this browser, so it is still there tomorrow. It is not put
          in the mat’s file.
        </p>
      </section>

      <section className="doc-section" aria-labelledby="find-title">
        <h2 id="find-title">Find the robot’s place again</h2>
        <p>
          A robot that only drives and turns ends a little off, and more with every metre and every
          turn. Competition robots find their place again on the way: they drive until a colour
          sensor sees a line, follow the line, or square up on the wall, and carry on from there.
          Four of the Path tab’s pictures do the same, and the mat shows where the robot stops.
        </p>
        <Shot
          name="mats-lines"
          alt="The Path tab with a move that drives to the line: where it stops on the mat, and the move opened in the list with what it resets."
          marks={[
            { at: 'follow', label: 'Follow line: along the line, with one sensor or two.' },
            { at: 'toline', label: 'To a line: drive until a colour sensor sees the line.' },
            { at: 'lineup', label: 'Line up: square to the line, with two sensors.' },
            { at: 'wall', label: 'Wall: square up on the mat’s wall.' },
            { at: 'stop', label: 'Where the robot stops, worked out from the mat’s picture.' },
            { at: 'resets', label: 'What the move resets.' },
          ]}
        />
        <p>
          How each one works, with pictures, and how sure the robot is after it:{' '}
          <Link href="/docs/lines-and-walls">Lines and walls</Link>.
        </p>
      </section>

      <section className="doc-section" aria-labelledby="run-title">
        <h2 id="run-title">Try a program on the mat</h2>
        <p>
          The <strong>Run</strong> tab has your program from the Blocks page ready; the folder
          beside it opens one from a file. Press <strong>Run on the mat</strong>. MatPilot runs it
          on the screen, without a hub: the robot drives, its colour sensor reads the mat, and you
          can play it back, faster or slower. Watch it <strong>From above</strong> or in{' '}
          <strong>3D</strong>: press the picture on the play bar. A long run takes a moment to work
          out: <strong>Stop</strong>, beside Run, ends it at once. Under them,{' '}
          <strong>What is real in this run?</strong> opens to say what the run copies from a real
          robot and what it leaves out.
        </p>
        <Shot
          name="mats-run"
          alt="After a run on the mat: the path the robot drove, and the play bar."
          marks={[
            { at: 'path', label: 'The path the robot drove.' },
            { at: 'playback', label: 'Play it back, or drag to any moment.' },
          ]}
        />
        <p>
          <strong>How sure is it?</strong> A real robot never drives exactly the same twice. Once
          your robot is measured on the floor, MatPilot shows where it may really end, from many
          pretend runs. On the Path tab it does so after every move: see{' '}
          <Link href="/docs/lines-and-walls#sure-title">How sure</Link> on Lines and walls.
        </p>
        <p>
          <strong>Drive like a real robot.</strong> A run on the screen is exact: the robot goes
          exactly where its wheels take it. Turn on <strong>Drive like a real robot</strong> on the
          Run tab, and each Run is another robot that is a little off, as real ones are: it drives a
          little further or not as far, turns a little more or less, and drifts to one side. How
          much comes from the robot’s drift on the Robots page; where it was not measured, MatPilot
          takes a typical 10 mm per metre and 2° per 90° turn, and says so. The wheels still say
          what they turned, so a program that only counts on them ends a little off, as on a real
          mat, and one that steers by the hub’s gyro keeps its heading. Under the run, MatPilot says
          how that Run’s robot was off.
        </p>
      </section>

      <section className="doc-section" aria-labelledby="physics-title">
        <h2 id="physics-title">Solid objects and physics</h2>
        <p>
          Competition mats have things on them: boxes to push, models to move, pieces of wall. Mark
          them on the mat, and a run treats them as solid: the robot pushes what it can, and stops
          at what it cannot move.
        </p>
        <ol className="doc-numbered">
          <li>
            On the <strong>Mat</strong> tab, choose <strong>Area</strong> and drag a rectangle where
            the thing stands. Under <strong>Areas</strong>, press its picture and then{' '}
            <strong>Solid object</strong>, and give it a shape (box, cylinder or ball), a height and
            a weight. Weigh it on a kitchen scale.
          </li>
          <li>
            With a weight, the robot pushes it. Leave the weight empty, or tick{' '}
            <strong>Fixed</strong>, for something the robot cannot move, such as a piece of wall or
            a model screwed down.
          </li>
          <li>
            On the <strong>Run</strong> tab, <strong>Physics</strong> is on. Run the program as
            usual. The walls, the fixed objects and anything the robot cannot push stop it, and it
            squares up against a flat side it pushes into.
          </li>
          <li>
            Where something stops the robot, its wheels stop and its motors stall, as on the hub. So
            the blocks “motor … run … until it stalls” and “motor … is stalled” work (see{' '}
            <Link href="/docs/blocks">Blocks</Link>). A move such as “move forward 500 mm” that
            cannot get there keeps the program waiting, as the hub’s firmware does.
          </li>
          <li>
            The list under the run says what happened, and when: what the robot touched and pushed,
            what would not move any further, which motors stalled, and which objects ended inside a
            target.
          </li>
          <li>
            Press the <strong>3D</strong> picture on the play bar to see the robot stand on the mat,
            with your areas, their names and their colours. The robot is its LEGO model if it was
            made from one on the Robots page, and a box if not. Drag to turn the view, scroll to
            zoom; <strong>From above</strong>, beside it, goes back.
          </li>
        </ol>
        <Shot
          name="mats-objects"
          alt="The Mat tab with a box drawn on the mat, made a solid object of 120 g."
          marks={[
            { at: 'object', label: 'The box, drawn with the Area tool.' },
            { at: 'kind', label: 'Press the area’s picture, then Solid object.' },
            { at: 'colour', label: 'Its colour on the mat: From the mat, or one of seven.' },
            { at: 'shape', label: 'Its shape and height.' },
            { at: 'weight', label: 'Its weight, from a kitchen scale.' },
            { at: 'fixed', label: 'Fixed: the robot cannot move it.' },
          ]}
        />
        <Shot
          name="mats-physics"
          alt="After a run with physics: the box pushed along by the robot, and the list of what happened."
          marks={[
            { at: 'start', label: 'Where the box stood.' },
            { at: 'pushed', label: 'Where the robot pushed it.' },
            { at: 'happened', label: 'What happened, and when.' },
          ]}
        />
        <Shot
          name="mats-3d"
          alt="The same run in 3D: the robot pushing the box along the mat."
          marks={[
            { at: 'button', label: 'How to watch: From above, or in 3D.' },
            { at: 'robot', label: 'The robot and the box, half way through the run.' },
          ]}
        />
        <ul className="doc-notes">
          <li>
            What it leaves out for now: a heavy object does not slow the robot down, and the wheels
            never slip. How sure does not run the objects again.
          </li>
          <li>
            An arm or a claw turns and stalls too, once its moving parts are set on the Robots page
            (see <Link href="/docs/robots#moving-title">Parts that move</Link>). A claw that stalls
            on an object holds it, and the list says “Gripped” and “Let go of”.
          </li>
          <li>
            Turn <strong>Physics</strong> off to see a run as before: the robot drives through the
            objects you mark, and nothing stalls.
          </li>
        </ul>
      </section>
      <DocsNext from="/docs/mats" />
    </>
  );
}
