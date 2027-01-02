import type { Metadata } from 'next';
import Link from 'next/link';
import { BlockChip } from '@/components/docs/BlockChip';
import { DocsNext } from '@/components/docs/DocsNav';
import {
  BetweenDiagram,
  EdgeDiagram,
  JunctionDiagram,
  LineUpDiagram,
  WallDiagram,
} from '@/components/docs/PlaceDiagrams';
import { Shot } from '@/components/docs/Shot';
import { entryId, referenceEntries } from '@/lib/blocks/reference';
import { CLOSE_READINGS, MAX_MAT_LINES } from '@/lib/mats/lines';
import { WALL_APPROACH_MM, WALL_SLIDE_DEG } from '@/lib/mats/path';
import { PATH_SPREAD_RUNS } from '@/lib/mats/path-spread';
import { PROJECT_NAME } from '@/lib/project';
import {
  DEFAULT_LINE,
  LINE_SEARCH_DEFAULT_MM,
  LINE_WIDTH_DEFAULT_MM,
} from '@/lib/robots/line-program';
import { WALL_PUSH_DEFAULT, WALL_SECONDS_DEFAULT } from '@/lib/robots/wall-program';

export const metadata: Metadata = {
  title: `Lines and walls – Docs – ${PROJECT_NAME}`,
  description:
    'Find the robot’s place again on the Mats page: pick the line and measure it on the real mat, drive to a line, follow it with one colour sensor or two, line up on it, square up on the wall, see how sure the robot is, and make the moves blocks.',
};

/** The blocks a path's moves become (src/lib/blocks/incoming.ts), as Every block shows them. */
const PATH_BLOCKS = [
  'mp_line_set',
  'mp_move_until',
  'mp_follow_line',
  'mp_follow_line_until',
  'mp_follow_between',
  'mp_follow_between_until',
  'mp_line_up',
  'mp_square_wall',
] as const;

function PathBlocks() {
  const entries = referenceEntries();
  return (
    <ul className="doc-block-list">
      {PATH_BLOCKS.map((type) => {
        const entry = entries.find((each) => each.block.type === type);
        if (!entry) throw new Error(`Every block has no entry for ${type}`);
        const { block, category } = entry;
        return (
          <li key={type}>
            <Link href={`/docs/every-block#${entryId(block)}`}>
              <BlockChip
                words={block.words}
                shape={block.shape}
                colour={block.colour ?? category.colour}
              />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

/** The sensors' best spacing for following between two (spacingAdvice in line-program.ts). */
const SPACING = `${Math.round(LINE_WIDTH_DEFAULT_MM * 1.5)} to ${Math.round(LINE_WIDTH_DEFAULT_MM * 1.75)} mm`;

export default function LinesAndWallsDocs() {
  return (
    <>
      <h1>Lines and walls</h1>
      <p className="home-lead">
        Find the robot’s place again on the way. On the <Link href="/docs/mats">Mats</Link> page, a
        path can drive to a line, follow it, line up on it, or square up on the wall. MatPilot shows
        where the robot stops, how sure it is, and makes it all into blocks.
      </p>

      <section className="doc-section" aria-labelledby="why-title">
        <h2 id="why-title">Why find the place again?</h2>
        <p>
          Every drive and every turn adds a small error, and the errors add up. A line on the mat
          and the wall round it are always in the same place. So a robot that stops on a line, or
          squares up on the wall, knows where it is again, whatever happened before. Competition
          robots do this again and again: short runs between places they can find.
        </p>
        <p>
          On the <strong>Path</strong> tab, four of the pictures are moves that do this. In the
          list, such a move has a green ✓ on its picture. Press it, and it says what it{' '}
          <strong>resets</strong>: what the robot knows again afterwards.
        </p>
        <ul className="doc-notes">
          <li>
            <strong>To a line</strong> drives until a colour sensor sees the line. It resets the
            robot’s place along the way it drives.
          </li>
          <li>
            <strong>Follow line</strong> drives along the line. It resets the robot’s place across
            the line, and it ends facing along the line. When it stops at a crossing line, it resets
            its place along the line too.
          </li>
          <li>
            <strong>Line up</strong> drives until two sensors are both on the line. It resets the
            way the robot faces (square to the line) and its place along the way.
          </li>
          <li>
            <strong>Wall</strong> backs up to the mat’s wall and pushes. It resets the way the robot
            faces (square to the wall) and its distance from the wall.
          </li>
        </ul>
        <Shot
          name="mats-lines"
          alt="The Path tab: the four pictures of moves that find the robot's place, and a path that drives to the line, turns and follows it."
          marks={[
            { at: 'follow', label: 'Follow line.' },
            { at: 'toline', label: 'To a line.' },
            {
              at: 'lineup',
              label: 'Line up: greyed out here, because this robot has one colour sensor.',
            },
            { at: 'wall', label: 'Wall.' },
            { at: 'stop', label: 'Where the robot stops, worked out from the mat’s picture.' },
            { at: 'resets', label: 'What the move resets.' },
          ]}
        />
        <p className="doc-tip">
          These moves use the colour sensors that look down, set on the{' '}
          <Link href="/docs/robots">Robots</Link> page: one for To a line and Follow line, two for
          Line up and for following between two sensors. When one is missing, the picture is grey,
          and the words near the pictures say why.
        </p>
      </section>

      <section className="doc-section" aria-labelledby="lines-title">
        <h2 id="lines-title">First, the line on your mat</h2>
        <p>
          The moves need to know what the line looks like to the colour sensor. On the{' '}
          <strong>Mat</strong> tab, press <strong>Lines on this mat</strong> to open it:
        </p>
        <ol className="doc-numbered">
          <li>
            Press <strong>+ Pick a line</strong> and tap the line on the mat, near where it meets
            the mat around it.
          </li>
          <li>
            MatPilot works out what the colour sensor would read on the line and on the mat beside
            it, in %. The row says <strong>estimate</strong>: it comes from the mat’s picture, and a
            real sensor sees a printed line a little differently. Picking also measures how wide the
            line is, for following with two sensors (below).
          </li>
          <li>
            If the two readings are less than {CLOSE_READINGS} points apart, an orange note says the
            sensor may not tell this line from the mat. Try a darker line, or measure on the real
            mat.
          </li>
          <li>
            A mat holds up to {MAX_MAT_LINES} lines. The moves look for the one whose round button
            is on.
          </li>
        </ol>
        <p>
          With no line picked, the moves look for a black line on a white mat: {DEFAULT_LINE.onLine}{' '}
          % on the line and {DEFAULT_LINE.onMat} % on the mat, a guess.
        </p>
        <Shot
          name="lines-mat"
          alt="The Mat tab: the black line picked on the mat, its readings in the opened row Lines on this mat, and Walls round the mat."
          marks={[
            { at: 'pick', label: '+ Pick a line, then tap the line on the mat.' },
            { at: 'line', label: 'The line: tap it near its edge.' },
            {
              at: 'estimate',
              label: 'estimate: from the picture. Measured on the real mat, it says measured.',
            },
            {
              at: 'readings',
              label: 'What the sensor reads on the line, and on the mat beside it.',
            },
            { at: 'measure', label: 'Measure on the real mat (below).' },
            { at: 'walls', label: 'Walls round the mat (below).' },
          ]}
        />

        <h3 id="measure-title">Measure on the real mat</h3>
        <p>
          The estimate is a good start. For the numbers your robot really reads, measure them with
          its sensor.
        </p>
        <div className="doc-pair">
          <div>
            <ol className="doc-numbered">
              <li>
                Put the robot on the real mat and press <strong>Measure on the real mat</strong>.
              </li>
              <li>
                Connect the hub, with Bluetooth or a USB cable. If the robot has two colour sensors,
                choose which one.
              </li>
              <li>
                Put the sensor over the line and press <strong>Read</strong>. Then put it over the
                mat beside the line and press <strong>Read</strong> again.
              </li>
              <li>
                Press <strong>Use these readings</strong>.
              </li>
            </ol>
            <ul className="doc-notes">
              <li>Nothing moves: MatPilot only reads the sensor.</li>
              <li>
                The row then says <strong>measured</strong>, with the robot, the sensor’s port and
                the date. The readings are kept for that robot only: another robot’s sensor may sit
                higher or lower, and read differently.
              </li>
              <li>The program gets them in the block “set the line”.</li>
            </ul>
          </div>
          <Shot
            name="lines-measure"
            alt="Measure on the real mat: Connect hub, the sensor to read, and a Read button for the line and one for the mat."
            marks={[
              { at: 'connect', label: 'Connect the hub: Connect hub, or USB for a cable.' },
              { at: 'sensor', label: 'Which colour sensor, when the robot has two.' },
              { at: 'now', label: 'What the sensor reads now, once the hub is connected.' },
              { at: 'line', label: 'Read with the sensor over the line…' },
              { at: 'mat', label: '…and over the mat beside it.' },
              { at: 'use', label: 'Use these readings keeps them with the line.' },
            ]}
          />
        </div>
      </section>

      <section className="doc-section" aria-labelledby="walls-title">
        <h2 id="walls-title">Walls round the mat</h2>
        <p>
          Also on the Mat tab, <strong>Walls round the mat</strong> says whether the mat lies
          against walls, as on a competition table. It starts as what you pressed when you added the
          mat. With it on, in a run on the mat, the walls stop the robot, the distance sensor sees
          them, and <strong>Wall</strong> squares up on them. Turn it off for a practice mat on the
          floor: a run then drives off the edge, and Wall is grey.
        </p>
      </section>

      <section className="doc-section" aria-labelledby="to-line-title">
        <h2 id="to-line-title">To a line</h2>
        <p>
          On the Path tab, press <strong>To a line</strong>. The robot drives straight until a
          colour sensor sees the line, then stops.
        </p>
        <ul className="doc-notes">
          <li>
            Choose <strong>forward</strong> or <strong>backing up</strong>, which sensor looks, and
            what it looks for: the line chosen on the Mat tab, or red, yellow, green, blue or white,
            such as a coloured square on the mat.
          </li>
          <li>
            The mat shows where the robot stops, worked out from the mat’s picture. Every move after
            it starts from there: a point you tap next is reached from the line, not from wherever
            the robot may have drifted.
          </li>
          <li>
            <strong>✓ resets</strong> says what it found: the robot’s place along the way it drives.
          </li>
          <li>
            An orange note says what may go wrong: no line within {LINE_SEARCH_DEFAULT_MM} mm, the
            mat’s edge first, or the sensor stopping on something else that looks dark, such as a
            start area’s border. Then drive past it first.
          </li>
        </ul>
        <Shot
          name="lines-to-line"
          alt="To a line on the Path tab: the robot drives up until its colour sensor sees the line, then turns right and drives on."
          marks={[
            { at: 'button', label: 'To a line.' },
            { at: 'way', label: 'Forward, or backing up.' },
            { at: 'target', label: 'The line, or a colour.' },
            { at: 'stop', label: 'Where the robot stops: its sensor on the line’s edge.' },
            { at: 'after', label: 'The moves after it start from there.' },
            { at: 'resets', label: 'What it resets.' },
          ]}
        />
        <p className="doc-tip">
          A real robot stops a little past the line’s edge, and further when it drives faster. Keep
          the speed the same each time, so it stops in the same place.
        </p>
      </section>

      <section className="doc-section" aria-labelledby="follow-title">
        <h2 id="follow-title">Follow line</h2>
        <p>
          On the Path tab, press <strong>Follow line</strong>. The robot drives along the line for a
          distance (<strong>− 50 mm</strong> and <strong>+ 50 mm</strong>, or press the move in the
          list and type it), or until it meets a crossing line. The mat draws the curve it drives,
          and every move after it starts where it ends. Choose how it follows: with one sensor on an
          edge, or with two sensors and the line between them.
        </p>

        <h3 id="follow-edge-title">One sensor, on an edge</h3>
        <p>
          Choose <strong>one sensor, on an edge</strong>, the sensor, and the edge it follows:{' '}
          <strong>left</strong> or <strong>right</strong>.
        </p>
        <EdgeDiagram />
        <ul className="doc-notes">
          <li>Start the move with the sensor on the edge it follows.</li>
          <li>
            With a second colour sensor, it can stop when that one sees a crossing line: “until …
            sees a crossing line”.
          </li>
          <li>
            It is for straight lines and gentle curves. At a sharp corner the sensor loses the edge:
            stop at the crossing and turn.
          </li>
          <li>
            An orange note says when the robot loses the line, turns round instead of following,
            reaches the mat’s edge, or finds no crossing line.
          </li>
        </ul>
        <Shot
          name="lines-follow-edge"
          alt="Follow line with one sensor: the robot drives up to the line, turns right and follows the line's right edge for 500 mm."
          marks={[
            { at: 'mode', label: 'One sensor, on an edge.' },
            { at: 'edge', label: 'Which edge: left or right.' },
            { at: 'until', label: 'How far, or until a second sensor sees a crossing line.' },
            { at: 'curve', label: 'The curve the robot drives, along the line’s edge.' },
            { at: 'resets', label: 'What it resets.' },
          ]}
        />

        <h3 id="follow-between-title">Two sensors, the line between</h3>
        <p>
          With two colour sensors looking down, Follow line starts with{' '}
          <strong>two sensors, the line between</strong>. The robot steers so that both sensors read
          the same, which keeps the line in the middle, between them. It drives straighter than on
          an edge.
        </p>
        <BetweenDiagram />
        <ul className="doc-notes">
          <li>
            Start with the line between the two sensors. Choose which sensor is on the left and
            which on the right.
          </li>
          <li>
            Put the sensors about one and a half times the line’s width apart, centre to centre:{' '}
            {SPACING} for a {LINE_WIDTH_DEFAULT_MM} mm line. More than twice the line’s width apart,
            the robot weaves; closer than the line is wide, it swings on curves.
          </li>
          <li>
            A grey note on the move says so when the sensors are too far apart or too close. It uses
            the width MatPilot measured when you picked the line ({LINE_WIDTH_DEFAULT_MM} mm when it
            has none). It is only advice: the move still works.
          </li>
          <li>
            Choose <strong>for a distance</strong>, or{' '}
            <strong>until both see a crossing line</strong>.
          </li>
        </ul>
        <Shot
          name="lines-follow-between"
          alt="Follow line with two sensors: the robot follows the line until both sensors see the crossing line, drives through the crossing, then follows on."
          marks={[
            { at: 'mode', label: 'Two sensors, the line between.' },
            { at: 'until', label: 'For a distance, or until both see a crossing line.' },
            { at: 'stop', label: 'It stops where both sensors see the crossing line.' },
            {
              at: 'through',
              label: 'A short Forward drives through the crossing, then it follows on.',
            },
            { at: 'resets', label: 'What it resets: on the line’s middle, facing along it.' },
          ]}
        />

        <h3 id="junction-title">At a junction: stop, then drive through</h3>
        <p>
          A robot that follows on into a junction where the lines split ahead takes one of the
          branches, with one sensor or two. So stop at the junction, drive through it, and follow on
          after it, as in the picture above.
        </p>
        <JunctionDiagram />
      </section>

      <section className="doc-section" aria-labelledby="line-up-title">
        <h2 id="line-up-title">Line up</h2>
        <p>
          <strong>Line up</strong> squares the robot to a line across its way. It needs two colour
          sensors looking down, one on each side of the robot.
        </p>
        <LineUpDiagram />
        <ul className="doc-notes">
          <li>
            Drive close to the line first, roughly facing it: lining up is slow on purpose, so it
            stops close to the edge.
          </li>
          <li>
            Choose <strong>forward</strong> or <strong>backward</strong>, and which sensor is on the
            robot’s left and which on its right. If they are the wrong way round, an orange note
            says to swap them.
          </li>
          <li>
            <strong>✓ resets</strong>: square to the line, both sensors on its edge. Every move
            after it starts from there.
          </li>
          <li>
            How square it ends depends on how far apart the two sensors are. Each finds the edge to
            within about a millimetre, and the closer together they are, the more that millimetre
            turns the robot. On the page’s simulation, starting up to 15° off, it ends within about
            2.5° of square with the sensors 32 mm apart, 1° at 48 mm and 0.6° at 80 mm.
          </li>
          <li>
            An orange note says when the sensors find no line within {LINE_SEARCH_DEFAULT_MM} mm,
            reach the mat’s edge, or never settle on the edge.
          </li>
        </ul>
        <Shot
          name="lines-line-up"
          alt="Line up on the Path tab: the robot starts a little turned below the line and ends square to it, both sensors on its edge."
          marks={[
            { at: 'button', label: 'Line up.' },
            { at: 'ports', label: 'Which sensor is on the left, and which on the right.' },
            { at: 'start', label: 'Where the robot starts, a little turned.' },
            { at: 'end', label: 'Where it ends: square to the line.' },
            { at: 'resets', label: 'What it resets.' },
          ]}
        />
      </section>

      <section className="doc-section" aria-labelledby="spacing-title">
        <h2 id="spacing-title">How far apart to put two colour sensors</h2>
        <p>
          Following the line between two sensors wants them close; Line up wants them far apart. We
          suggest close: about one and a half times the line’s width, centre to centre, which is 32
          mm, four holes, for a {LINE_WIDTH_DEFAULT_MM} mm line. A robot follows lines for much
          longer than it lines up, and following between two sensors keeps it far steadier than
          following one edge.
        </p>
        <ul className="doc-notes">
          <li>
            32 mm apart: following is at its best, and Line up ends within about 2.5° of square.
          </li>
          <li>48 mm apart: Line up ends within about 1°, but following weaves.</li>
          <li>
            80 mm apart: Line up ends within about 0.6°, but the gap between the sensors is too wide
            for the line: follow one edge instead.
          </li>
        </ul>
        <p className="doc-tip">
          2.5° turns into about 22 mm to the side after a 500 mm drive. After a Line up with the
          sensors close, follow the line on, or square up on a wall, before a long straight drive.
        </p>
      </section>

      <section className="doc-section" aria-labelledby="wall-title">
        <h2 id="wall-title">Wall</h2>
        <p>
          <strong>Wall</strong> squares the robot up on the mat’s wall. It backs up (or drives
          forward) towards the wall its back (or front) meets first, stops {WALL_APPROACH_MM} mm
          short, then pushes both wheels for {WALL_SECONDS_DEFAULT} second at {WALL_PUSH_DEFAULT} %
          power, so the robot lies flat against the wall.
        </p>
        <WallDiagram />
        <ul className="doc-notes">
          <li>
            <strong>− 0.5 s</strong> and <strong>+ 0.5 s</strong> change how long it pushes.
          </li>
          <li>
            <strong>✓ resets</strong>: the way the robot faces, and its distance from that wall. Not
            its place along the wall: a line, or a second wall at right angles, finds that.
          </li>
          <li>
            A turn right beside the wall would sweep the robot’s corners into it. Drive away from
            the wall first; an orange note on the turn says so if you forget.
          </li>
          <li>
            Other orange notes: the robot meets the wall more than {WALL_SLIDE_DEG}° off square (it
            may slide along it: turn to face the wall first), a push too short to reach the wall, or
            a mat without walls (Walls round the mat, above).
          </li>
          <li>
            It becomes two blocks: a “move backward … mm” that stops {WALL_APPROACH_MM} mm short,
            then “square up on the wall going backward for {WALL_SECONDS_DEFAULT} seconds”.
          </li>
          <li>
            Not sure how far the wall is? In blocks, “start moving backward”, “wait until the robot
            is stuck” and “stop moving” back up until the wall stops the robot (see{' '}
            <Link href="/docs/blocks#place-title">Blocks</Link>).
          </li>
        </ul>
        <Shot
          name="lines-wall"
          alt="Wall on the Path tab: the robot backs up to the bottom wall and ends flat against it; the turn after it has an orange note."
          marks={[
            { at: 'button', label: 'Wall.' },
            { at: 'push', label: 'How long it pushes.' },
            { at: 'end', label: 'Where it ends: flat against the bottom wall.' },
            { at: 'resets', label: 'What it resets.' },
            {
              at: 'problem',
              label: 'An orange note: a turn here would hit the wall, so drive away first.',
            },
          ]}
        />
      </section>

      <section className="doc-section" aria-labelledby="sure-title">
        <h2 id="sure-title">How sure</h2>
        <p>
          A real robot never drives exactly the same twice. Once your robot’s drift is on the Robots
          page (<strong>Measure on the floor</strong> finds it), the Path tab shows how far off the
          real robot may be after each move.
        </p>
        <ul className="doc-notes">
          <li>
            {PATH_SPREAD_RUNS} pretend runs, each a slightly different robot, run the moves
            themselves. So To a line, Follow line, Line up and Wall react to where each pretend
            robot really is, as the real robot would.
          </li>
          <li>
            Press a move in the list: it says how close 9 in 10 of them end, “9 in 10 within … mm,
            facing within ±…°”.
          </li>
          <li>
            The mat then draws where the pretend robots are after that move, and the circle that
            holds 9 in 10 of them.
          </li>
          <li>
            The circle grows along drives and turns, and shrinks where a move finds the robot’s
            place again, in what that move resets. After To a line, the pretend robots stand in a
            row along the line: their place along the way is found, but not yet their place
            sideways.
          </li>
          <li>
            Under the list, press <strong>How sure</strong> to open it. It compares the end with the
            path’s resets and without them: the same path driven by distance and angle only.
          </li>
          <li>
            When a reset’s pretend runs end up further apart than before it, the move does not find
            the place reliably, and an orange note says so instead of ✓ resets.
          </li>
          <li>
            A reset is not perfect either. Until it is measured on the real mat, MatPilot counts a
            line found within 2 mm along the way, a wall within 1° and a line-up within 0.5° (9 in
            10).
          </li>
        </ul>
        <Shot
          name="lines-how-sure"
          alt="How sure on the Path tab: the pretend robots after To a line stand in a row along the line; the opened move says how close they end, and How sure compares the end with and without the resets."
          caption="The numbers here come from an example drift, not from a real robot."
          marks={[
            {
              at: 'circle',
              label: 'The chosen move’s circle: after To a line, its pretend robots in a row.',
            },
            { at: 'toline', label: 'How close they end after that move.' },
            { at: 'sure', label: 'How sure: press it to open it.' },
            { at: 'compare', label: 'At the end, with the resets and without them.' },
          ]}
        />
      </section>

      <section className="doc-section" aria-labelledby="blocks-title">
        <h2 id="blocks-title">Send to Blocks</h2>
        <p>
          <strong>Send to Blocks</strong> makes the moves into blocks and opens the Blocks page:
          open the tab they go in and press <strong>Add at the end of …</strong>. When the moves
          look for the line, “set the line” comes first, with the readings they used: measured, or
          the estimate. These are the blocks:
        </p>
        <PathBlocks />
        <p>
          Tap one to see what it does and the Python it makes, on{' '}
          <Link href="/docs/every-block">Every block</Link>. To use them without the Mats page, see{' '}
          <Link href="/docs/blocks#place-title">Finding the robot’s place</Link> on the Blocks page.
        </p>
      </section>
      <DocsNext from="/docs/lines-and-walls" />
    </>
  );
}
