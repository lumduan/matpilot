import type { Metadata } from 'next';
import Link from 'next/link';
import { DocsNext } from '@/components/docs/DocsNav';
import { Shot } from '@/components/docs/Shot';
import { PROJECT_NAME } from '@/lib/project';

export const metadata: Metadata = {
  title: `Mats – ${PROJECT_NAME}`,
  description:
    'Put a competition mat on the screen, place a robot on it, draw a path, and try a block program on the mat before the real run.',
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
          <li>Choose the competition’s rules, if there are any, to check your robot’s size.</li>
        </ol>
        <Shot
          name="mats-page"
          alt="The Mats page: the mat with a robot on it, and the mat's and robot's settings on the right."
          marks={[
            { at: 'add', label: 'Add a mat, and Load or Save one.' },
            { at: 'robot', label: 'Your robot on the mat: drag it, or turn it by its handle.' },
            { at: 'pose', label: 'Or type where it stands and which way it faces.' },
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
            <strong>Area</strong>: mark the start area and the targets.
          </li>
        </ul>
      </section>

      <section className="doc-section" aria-labelledby="path-title">
        <h2 id="path-title">Make a path</h2>
        <p>
          Open the <strong>Path</strong> tab: a bar of pictures appears over the mat.
        </p>
        <ol className="doc-numbered">
          <li>
            With <strong>Drive to</strong> on, tap on the mat where the robot should go, point by
            point. It turns to face each point, then drives straight to it. Drag a point’s number to
            move it.
          </li>
          <li>
            With <strong>Back up to</strong> on, the robot turns its back to the point and reverses
            there. The mat shows that part in orange.
          </li>
          <li>
            <strong>Forward</strong>, <strong>Backward</strong>, <strong>Turn</strong>,{' '}
            <strong>Wait</strong> and <strong>Speed</strong> add a move after the picked one.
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
            The list on the Path tab shows every move in order, with boxes to type exact numbers.
            Tap a move’s number to pick it: new moves go after it, and the faint robot shows where
            the robot is then. <strong>Undo</strong> takes the last change back.
          </li>
          <li>
            <strong>Run it on the mat</strong> to watch it. <strong>Send to Blocks</strong> makes it
            blocks: on the Blocks page, open the tab it goes in and press{' '}
            <strong>Add at the end of …</strong>.
          </li>
        </ol>
        <Shot
          name="mats-path"
          alt="The Path tab: the bar of pictures over the mat, a path with a part backed up in orange, and a turn's round handle around the robot."
          marks={[
            { at: 'tap', label: 'Drive to, or Back up to: what a tap on the mat does.' },
            { at: 'add', label: 'Add a move: forward, backward, turn, wait or speed.' },
            { at: 'turns', label: 'Pictures of turns: tap one.' },
            { at: 'dial', label: 'Or drag the round handle: the angle shows on the mat.' },
            { at: 'back', label: 'A part driven backward.' },
            { at: 'list', label: 'Every move, with exact numbers.' },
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
          sensor sees a line, follow the line, or back up against the wall, and carry on from there.
          A path does the same with <strong>To a line</strong>, <strong>Follow line</strong>,{' '}
          <strong>Line up</strong> and <strong>Wall</strong>.
        </p>
        <ol className="doc-numbered">
          <li>
            On the <strong>Mat</strong> tab, under <strong>Lines on this mat</strong>, press{' '}
            <strong>Pick a line</strong> and tap the line on the mat, near its edge. MatPilot works
            out what the colour sensor would read on the line and on the mat beside it. That is an
            estimate: a real sensor sees a printed line a little differently.
          </li>
          <li>
            For the real numbers, put the robot on the real mat, connect the hub, and press{' '}
            <strong>Measure on the real mat</strong>: read once with the sensor over the line, and
            once over the mat beside it. Nothing moves. The readings are kept for this robot.
          </li>
          <li>
            On the <strong>Path</strong> tab, <strong>To a line</strong> adds a move that drives
            forward, or backing up, until a colour sensor sees the line, or a colour such as red.
            The mat shows where it stops, and every move after it starts from there.
            <ul className="doc-notes">
              <li>
                <strong>✓ resets</strong> says what the move found.
              </li>
              <li>
                An orange note says what may go wrong: no line ahead, the mat’s edge, or the sensor
                stopping on something else that looks dark, such as a start area’s border.
              </li>
            </ul>
          </li>
          <li>
            <strong>Follow line</strong> follows one edge of the line with a colour sensor, for a
            distance, or until a second sensor meets a crossing line. Start it with the sensor on
            the edge it follows; the mat draws the curve the robot drives. It is for straight lines
            and gentle curves: at a sharp corner, stop at the crossing and turn.
            <ul className="doc-notes">
              <li>
                With two colour sensors looking down, choose{' '}
                <strong>two sensors, the line between</strong>: the robot keeps the line in the
                middle and runs straighter. Put the sensors about one and a half line-widths apart
                (30 to 35 mm for a 20 mm line); the move says so if they are too far apart or too
                close.
              </li>
              <li>
                Stop at a junction (“until both see a crossing line”) and drive through it: a robot
                that follows on into lines that split ahead takes one of them.
              </li>
            </ul>
          </li>
          <li>
            <strong>Line up</strong>, for a robot with two colour sensors looking down, one on each
            side: each wheel creeps to the line under its own side’s sensor, and back if it goes
            over, so the robot ends square to the line with both sensors on its edge. Drive close to
            the line first.
          </li>
          <li>
            <strong>Wall</strong> squares the robot up on the mat’s wall: it backs (or drives)
            towards the wall its back meets, stops 40 mm short, then pushes for a second, so it lies
            flat against the wall. Every move after it starts from there: its heading, and its
            distance from that wall. Turning right beside the wall would sweep the robot into it, so
            drive away first; the move list says so if you forget.
          </li>
          <li>
            On the <strong>Mat</strong> tab, <strong>Walls round the mat</strong> says whether the
            mat lies against walls, as on a competition table. Then a run on the mat stops at them
            too. Turn it off for a practice mat on the floor.
          </li>
          <li>
            <strong>How sure</strong>: when the robot has its drift on the Robots page, the Path tab
            runs the moves 40 times as slightly different robots. Each move says how close 9 in 10
            of them end (“9 in 10 within 12 mm”), and the mat draws the circle for the move you tap.
            The circle grows along drives and turns and shrinks where a move finds the robot’s place
            again. The panel compares the end with and without those moves, and says when a move
            does not find the place reliably.
          </li>
          <li>
            <strong>Send to Blocks</strong> makes them the blocks “set the line”, “move … until …
            sees …”, “follow the line”, “line up on the line” and “square up on the wall”.
          </li>
        </ol>
        <Shot
          name="mats-lines"
          alt="The Path tab with a move that drives to the line: where it stops on the mat, and the move in the list with what it resets."
          marks={[
            { at: 'toline', label: 'To a line: drive until a colour sensor sees the line.' },
            { at: 'follow', label: 'Follow line: follow one edge of the line.' },
            { at: 'stop', label: 'Where the robot stops, worked out from the mat’s picture.' },
            { at: 'resets', label: 'What the move resets.' },
          ]}
        />
      </section>

      <section className="doc-section" aria-labelledby="run-title">
        <h2 id="run-title">Try a program on the mat</h2>
        <p>
          On the <strong>Run</strong> tab, choose the program from the Blocks page and press Run.
          MatPilot runs it on the screen, without a hub: the robot drives, its colour sensor reads
          the mat, and you can play it back, faster or slower.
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
          pretend runs.
        </p>
      </section>
      <DocsNext from="/docs/mats" />
    </>
  );
}
