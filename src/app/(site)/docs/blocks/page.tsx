import type { Metadata } from 'next';
import Link from 'next/link';
import { BlocksBasics } from '@/components/docs/BlocksBasics';
import { DocsNext } from '@/components/docs/DocsNav';
import { Shot } from '@/components/docs/Shot';
import { LIST_MAX } from '@/lib/blocks/list-mistakes';
import { STALL_STRENGTH_DEFAULT } from '@/lib/blocks/pybricks';
import { PROJECT_NAME } from '@/lib/project';
import { DEFAULT_LINE, LINE_SEARCH_DEFAULT_MM } from '@/lib/robots/line-program';
import { WALL_PUSH_DEFAULT } from '@/lib/robots/wall-program';

export const metadata: Metadata = {
  title: `Blocks – Docs – ${PROJECT_NAME}`,
  description:
    'The Blocks page with pictures: the categories, Run, Upload and Stop, the picture fields, several motors at once, a motor that turns until something stops it, finding the robot’s place on a line, following a line with one colour sensor or two, lining up on a line, squaring up on a wall, if, else and switch, lists, Python, tabs, Undo, Save and Load, sharing a program by a link or a QR code.',
};

export default function BlocksDocs() {
  return (
    <>
      <h1>Blocks</h1>
      <p className="home-lead">
        Build a program by snapping blocks together, then run it on your hub. Every block also
        becomes a line of Python, so you can see real code grow as you build.
      </p>

      <section className="doc-section" aria-labelledby="tour-title">
        <h2 id="tour-title">The Blocks page</h2>
        <Shot
          name="blocks-page"
          alt="The Blocks page, with numbers on its parts."
          marks={[
            { at: 'search', label: 'Search: type a word, such as “wait” or “turn”.' },
            {
              at: 'categories',
              label: 'The block categories, each with its picture. Tap one to see its blocks.',
            },
            {
              at: 'start',
              label: '“when the program starts”: put your blocks under it, in order.',
            },
            { at: 'run', label: 'Run sends the program to the hub and starts it.' },
            { at: 'try', label: 'Try on screen runs it in 3D, with no hub.' },
            {
              at: 'upload',
              label: 'Upload sends it without starting it: the hub’s centre button starts it.',
            },
            { at: 'connect', label: 'Connect hub, over Bluetooth; USB beside it, for a cable.' },
            { at: 'devices', label: 'What is plugged into each port, live.' },
            { at: 'view', label: 'Blocks, or Python on the whole page.' },
            { at: 'python', label: 'The Python your blocks make.' },
            { at: 'undo', label: 'Undo and redo.' },
            { at: 'save', label: 'Load, Save, Share and Start over.' },
            { at: 'tabs', label: 'Tabs: + adds a tab for blocks of your own.' },
            { at: 'robot', label: 'The robot this program drives, and the ports it uses.' },
            { at: 'panes', label: 'Python, Monitor, Plotter and the AI helper.' },
            { at: 'help', label: 'Help: opens this page.' },
          ]}
        />
        <BlocksBasics />
        <p className="doc-tip">
          In Thai and Spanish, the blocks start in English. <strong>Translate into Thai</strong>, or{' '}
          <strong lang="es">En español</strong>, beside the tabs above the blocks (and among a Learn
          level&apos;s buttons), shows their words in that language, and the same button then shows
          them in English again. The program and its Python stay the same, and this browser keeps
          the choice.
        </p>
        <p className="doc-tip">
          What does each block do, and which one should you use? <strong>print</strong> or{' '}
          <strong>write</strong>? See <Link href="/docs/every-block">Every block</Link>: every
          block, when to use it, the Python it makes, and the blocks that look alike. Or rest the
          pointer on a block, in the toolbox or among your blocks: a card says what it does and when
          to use it, with its Python and a small moving picture of what it does with its own
          numbers. The card speaks the language the site shows.
        </p>
        <p className="doc-tip">
          A <strong>faded</strong> block (striped in the dark theme) is not attached, so it does not
          run. Drag it under “when the program starts” (or into the blocks above it) until it snaps
          in. The page lists such blocks under <strong>Not running</strong>; tap one to find it.
        </p>
        <p className="doc-tip">
          Building makes small sounds: a click as a block snaps into place, a softer knock when it
          is put down on its own, a knob’s click as a turn or a number changes, a rev for a speed,
          and a tap for a choice. Undo makes none. The loudspeaker in the top bar switches them off
          (and the robot’s motor sounds on the Learn and Mats pages) for this browser.
        </p>
        <p className="doc-tip">
          With a hub connected, MatPilot checks that every motor and sensor your program uses is
          plugged into its port. If one is missing, it says which port and which block, and{' '}
          <strong>Run</strong> waits until you plug it in or choose another port.
        </p>
      </section>

      <section className="doc-section" aria-labelledby="pictures-title">
        <h2 id="pictures-title">Pictures on blocks</h2>
        <p>
          Many blocks have a picture you can tap. It opens a bigger picture to choose from: no
          numbers to remember.
        </p>
        <div className="doc-pair">
          <Shot
            name="blocks-port"
            alt="The port picker: a drawing of the hub with ports A to F."
            caption="Ports: tap where the motor or sensor is plugged in. With your robot chosen, each of its ports says what it is, here its left and right colour sensors. With a hub connected, each port also says what it sees."
          />
          <Shot
            name="blocks-turn"
            alt="The turn dial: the robot seen from above, turned to where it will face, and under it the way (left or right) and the degrees in a box."
            caption="Turns: drag the robot on the dial to where it should face, or choose ↶ left or ↷ right and type the degrees."
          />
        </div>
      </section>

      <section className="doc-section" aria-labelledby="motors-title">
        <h2 id="motors-title">Several motors at once</h2>
        <p>
          “motor … run for” waits until its motor is done, so two such blocks turn one motor after
          the other. To turn two or more motors together, such as the two sides of a claw, press{' '}
          <strong>⊕</strong> on the motor block.
        </p>
        <ul className="doc-notes">
          <li>
            Each ⊕ adds a motor with its own port and its own ↻ or ↺: “motor C run ↻ and D ↺ for 1
            rotations”. ⊖ takes the last one off. Motors that face each other need opposite arrows.
          </li>
          <li>
            <strong>run for</strong> starts them in the same moment and waits until every one is
            done. <strong>start</strong> and <strong>stop</strong> have ⊕ too.
          </li>
          <li>
            With a controller: in <strong>Controller</strong>, “triggers RT ↻ and LT ↺ runs motors
            …” turns its motors with RT and the other way with LT, faster the harder you press. Tap
            the motors on it to choose more than one.
          </li>
        </ul>
      </section>

      <section className="doc-section" aria-labelledby="together-title">
        <h2 id="together-title">Two things at once</h2>
        {/* run_task and multitask: Pybricks v4.1.3, cited in src/lib/blocks/tasks.ts and
            src/lib/blocks/async-python.ts (ADR 0025). */}
        <p>
          Blocks run one after the other: the robot drives, then its claw opens. To do both at the
          same time, put them in <strong>at the same time</strong>, in <strong>Control</strong>: a
          list of blocks in each place. It saves time on every mission.
        </p>
        <ul className="doc-notes">
          <li>
            <strong>wait for all</strong>: the program goes on below when every place is done, so
            the whole takes as long as its longest place.
          </li>
          <li>
            <strong>until the first one finishes</strong>: when one place is done, the others stop,
            with their motors. A light that blinks for ever stops when the drive ends, and “wait 2
            seconds” in one place is a time limit for the other.
          </li>
          <li>⊕ adds a place, up to four; ⊖ removes the last one.</li>
          <li>
            The same motor in two places works, but the later command takes over and the other place
            goes on with its next block. The page says so under “Good to know”.
          </li>
          <li>
            In Python each place is an <code>async def</code>, and <code>multitask</code> runs them
            together. A program with this block runs with <code>run_task</code>, so its moves and
            waits have <code>await</code> in front. A program without it stays as it was.
          </li>
          <li>
            On a Learn level, the run shows each place as a bar under the mat, from when it began to
            when it ended: the whole takes as long as the longest bar.
          </li>
        </ul>
        <Shot
          name="blocks-tasks"
          alt="“at the same time, wait for all” with “move forward 300 mm” in one place and “motor C run for 90 degrees” in the other, and its Python: two async def parts and await multitask."
          caption="Drive and turn motor C at the same time, then turn: the Python runs both parts with multitask."
          marks={[
            { at: 'mode', label: 'Wait for all, or until the first one finishes.' },
            { at: 'plus', label: '⊕ adds a place; ⊖ removes the last one.' },
            { at: 'python', label: 'multitask runs the parts at the same time.' },
          ]}
        />
      </section>

      <section className="doc-section" aria-labelledby="when-title">
        <h2 id="when-title">When something happens</h2>
        {/* run_task and multitask: Pybricks v4.1.3, cited in src/lib/blocks/events.ts (ADR 0025,
            D1 C). */}
        <p>
          A <strong>when</strong> block starts a stack of its own, beside{' '}
          <strong>when the program starts</strong>. It keeps asking its question while the program
          goes on, and each time the answer becomes true, the blocks under it run. It is in{' '}
          <strong>Control</strong>, and ready-made with a sensor in <strong>Conditions</strong> and
          with a button in <strong>Controller</strong>.
        </p>
        <ul className="doc-notes">
          <li>
            After its blocks it waits until the question is false again, so a robot that drives over
            one red line runs them once, however long the sensor sees red.
          </li>
          <li>
            It stops when the program ends. Keep the program going, with{' '}
            <strong>repeat forever</strong> or blocks that take a while: a program that ends at once
            gives the “when” blocks no time, and the page says so under “Good to know”.
          </li>
          <li>
            A “when” block can change a variable that the program waits for: count the red lines,
            and stop after the third.
          </li>
          <li>
            In Python each one is an <code>async def</code> after <code>main()</code>, and the last
            line runs them all with <code>multitask</code> until <code>main()</code> ends. Like{' '}
            <strong>at the same time</strong>, it makes the program run with <code>run_task</code>.
          </li>
        </ul>
        <Shot
          name="blocks-when"
          alt="The program drives for 3 seconds; beside it, “when colour sensor D sees red” plays a beep. Its Python: async def main, async def when_1 with its two waiting loops, and run_task(multitask(main(), when_1(), race=True))."
          caption="The robot drives for 3 seconds and beeps at each red line it crosses."
          marks={[
            { at: 'when', label: 'Each time the sensor comes to red, the beep plays.' },
            { at: 'python', label: 'The “when” block is a function of its own.' },
            { at: 'run', label: 'It runs beside main() until main() ends.' },
          ]}
        />
      </section>

      <section className="doc-section" aria-labelledby="messages-title">
        <h2 id="messages-title">Messages between robots</h2>
        {/* BLERadio: Pybricks v4.1.3, cited in src/lib/blocks/pybricks.ts (ADR 0026). */}
        <p>
          Two robots can tell each other things over the hub’s radio, with the blocks in{' '}
          <strong>Messages</strong>. A team of robots takes turns, passes on a job, or says what it
          found.
        </p>
        <ul className="doc-notes">
          <li>
            <strong>send message “go”</strong> sends a word or a number. The robot keeps sending it
            until it sends another, so the other robot can look for it later. A word is at most 24
            letters.
          </li>
          <li>
            <strong>wait until message “go”</strong> waits until the other robot sends it.
          </li>
          <li>
            <strong>last message</strong> is what the other robot is sending now, or None before
            anything comes. Compare it with <strong>=</strong>, for example to choose a house by the
            colour the other robot saw.
          </li>
          <li>
            Each robot sends on a channel of its own and hears the other’s; a Learn level with two
            robots gives each its channels. On the mat with one robot, nothing comes back, so “wait
            until message” waits until the time is up.
          </li>
          <li>
            Two robots that each wait for the other to speak first wait for ever. One has to send
            first.
          </li>
        </ul>
      </section>

      <section className="doc-section" aria-labelledby="stall-title">
        <h2 id="stall-title">Until something stops it</h2>
        {/* What a stall is: Pybricks v4.1.3, cited in src/lib/blocks/pybricks.ts
            (https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/lib/pbio/src/servo.c#L269-L270
            and https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/lib/pbio/src/servo.c#L809-L812). */}
        <p>
          A motor <strong>stalls</strong> when it is told to turn but something stops it: it turns
          slower than 20 degrees a second for 0.2 seconds. In <strong>Motors</strong>, under “Until
          something stops it”:
        </p>
        <ul className="doc-notes">
          <li>
            <strong>motor A run ↻ until it stalls, strength {STALL_STRENGTH_DEFAULT} %</strong>{' '}
            turns the motor until it stalls, then holds it there. The next block waits until then.
            Use it for a claw that closes on an object, or an arm that goes to its end. Strength is
            how hard it may push, from 1 to 100 %: less grips more gently. It turns one motor at a
            time.
          </li>
          <li>
            <strong>motor A go to position 0 °</strong> turns the motor to that position, whichever
            way it has to turn, and holds it there. Positions count from where{' '}
            <strong>set motor A position to 0</strong> last set 0. The same number is always the
            same place: open a claw to 0 after letting go, and it is just as open for the next
            parcel.
          </li>
          <li>
            <strong>motor A is stalled</strong> is true while the motor is stalled, for example in
            “wait until”.
          </li>
        </ul>
        <p className="doc-tip">
          On the Mats page, with Physics on, a wheel motor stalls when the robot is against a wall
          or a solid object, and a claw’s or an arm’s motor stalls when the part presses on
          something, once its moving parts are set on the Robots page (see{' '}
          <Link href="/docs/robots#moving-title">Parts that move</Link>). On any other motor, “until
          it stalls” stops the run and says so.
        </p>
      </section>

      <section className="doc-section" aria-labelledby="place-title">
        <h2 id="place-title">Finding the robot’s place</h2>
        <p>
          Every drive and every turn adds a small error, and the errors add up. A line on the mat
          and the wall round it are always in the same place, so a robot that stops on the line, or
          squares up on the wall, knows where it is again. In <strong>Movement</strong>, under “Find
          your place: lines and walls”:
        </p>
        <ul className="doc-notes">
          <li>
            <strong>move forward until D sees the line</strong> drives straight until the colour
            sensor on that port is over the line, then stops. Tap “the line” to stop at red, yellow,
            green, blue or white instead, such as a coloured square on the mat. If the sensor finds
            nothing within {LINE_SEARCH_DEFAULT_MM} mm, the robot stops, beeps and says so in the
            Monitor.
          </li>
          <li>
            <strong>set the line</strong> says what the sensor reads on the line and on the mat
            beside it, in %. The robot stops halfway between the two. Without it, the blocks expect
            a black line on a white mat ({DEFAULT_LINE.onLine} % and {DEFAULT_LINE.onMat} %).
            Measure both on the real mat with “colour sensor … reflection”, and put this block at
            the start of the program.
          </li>
          <li>
            <strong>follow the line with D on its left edge for 300 mm</strong> drives along the
            line, keeping the colour sensor on one edge of it, then stops. On the left edge the line
            is on the sensor’s right, seen the way the robot drives. Put the sensor on that edge
            before it starts.
          </li>
          <li>
            <strong>follow the line with D on its left edge until C sees the line</strong> follows
            the line until a second colour sensor sees a line across the way, then stops. It needs
            two colour sensors on different ports. If the second finds nothing within{' '}
            {LINE_SEARCH_DEFAULT_MM} mm, the robot stops, beeps and says so in the Monitor.
          </li>
          <li>
            <strong>follow the line between D and C for 300 mm</strong> needs two colour sensors
            looking down, one on each side of the line, the left port on the robot’s left. The robot
            steers so both read the same, which keeps the line in the middle, between them, so it
            drives straighter than following one edge. Start with the line between the sensors.
          </li>
          <li>
            <strong>follow the line between D and C until both see a crossing line</strong> follows
            the line the same way until both sensors see a line together, such as a line across the
            way or a junction, then stops. If they find nothing within {LINE_SEARCH_DEFAULT_MM} mm,
            the robot stops, beeps and says so in the Monitor.
          </li>
          <li>
            <strong>line up on the line going forward with D on the left and C on the right</strong>{' '}
            needs two colour sensors looking down, one on each side of the robot. Each wheel creeps
            to the line under the sensor on its own side, and back a little if it goes over, so the
            robot ends square to the line, with both sensors on its edge. From then on the robot
            counts its distance and its turns from there. If the sensors find no line within{' '}
            {LINE_SEARCH_DEFAULT_MM} mm, the robot stops, beeps and says so in the Monitor.
          </li>
          <li>
            <strong>square up on the wall going backward for 1 seconds</strong> pushes both wheels
            towards the wall for that time, at {WALL_PUSH_DEFAULT} % power, so the robot comes to
            lie flat against it, then stops. From then on the robot counts its distance and its
            turns from there. It pushes for a time and does not drive the whole way to the wall: put
            a “move backward … mm” before it that stops the robot close to the wall, or plan the
            drive on the Mats page’s Path tab, which works out the distance.
          </li>
          <li>
            <strong>the robot is stuck</strong> is true when the robot is told to drive but
            something stops it, such as the wall: it moves slower than 20 degrees of its wheels a
            second for 0.2 seconds. Under “Back up until the wall stops the robot”, the toolbox has
            it with “start moving backward” and “stop moving”, so the robot finds the wall however
            far away it is. To be sure it lies flat, add “square up on the wall going backward for
            0.5 seconds” after it. On the Mats page it needs Physics on the Run tab.
          </li>
        </ul>
        <p className="doc-tip">
          A real robot may stop a little past the edge of the line, and further when it drives
          faster. Keep the movement speed the same each time, so it stops in the same place.
        </p>
        <p className="doc-tip">
          Following works on straight lines and gentle curves. At a sharp corner the sensor loses
          the edge: stop at the corner with “follow the line … until … sees the line”, turn, and
          follow the next line.
        </p>
        <p className="doc-tip">
          For “follow the line between …”, put the two sensors about one and a half times the line’s
          width apart: about 30 to 35 mm for a 20 mm line, measured centre to centre. More than
          twice the line’s width apart, the robot weaves. At a junction where the lines split ahead,
          stop with “… until both see a crossing line” and drive through it with “move … mm” before
          you follow on, or the robot takes one of the branches.
        </p>
        <p className="doc-tip">
          Lining up is slow on purpose, so drive close to the line first, roughly facing it, with
          “move … mm” or the Mats page’s Path tab. Choose the ports so the sensor on the left is the
          one on the robot’s left, seen the way it drives forward. With your robot chosen, a new
          block starts that way.
        </p>
        <p className="doc-tip">
          How flat the robot lies against the wall depends on the robot: a flat back or a bumper
          helps. After squaring up, drive away from the wall before you turn, so the robot’s corners
          do not hit it.
        </p>
        <p>
          The Mats page’s Path tab plans these moves on your mat, shows where the robot stops, and
          makes them into these blocks. <Link href="/docs/lines-and-walls">Lines and walls</Link>{' '}
          shows each one, with pictures.
        </p>
      </section>

      <section className="doc-section" aria-labelledby="navigator-title">
        <h2 id="navigator-title">Where am I: keep track like a navigator</h2>
        {/* The gyro and the drive base: Pybricks v4.1.3, cited in src/lib/blocks/pybricks.ts (ADR 0027). */}
        <p>
          A ship’s navigator knows where the ship is from where it started, which way it went and
          how far, and puts that right at each landmark it sees. With the blocks in{' '}
          <strong>Where am I</strong>, the robot does the same on the mat, all the time, while its
          program does its job.
        </p>
        <ul className="doc-notes">
          <li>
            <strong>keep track of where I am: start at x … y … facing …</strong> goes first, with
            where the robot stands: x and y in mm from the mat’s bottom left corner, and which way
            it faces, 0° to the right and 90° up the mat. From then on the robot adds how far its
            wheels drive, in the direction its gyro says, and steers by the gyro too. Use the block
            again to say “I am here now”, for example after squaring up on a wall.
          </li>
          <li>
            <strong>a line at x = … mm</strong> and <strong>a line at y = … mm</strong> tell it
            where the mat’s black lines are. Each time a colour sensor reaches one, it puts its x or
            y right. A line far from where it expects one (more than 80 mm) is ignored, so a lost
            robot does not jump to the wrong line.
          </li>
          <li>
            <strong>where I am</strong> is its x, its y or which way it faces;{' '}
            <strong>drive to x … y …</strong> and <strong>turn to face …°</strong> move by it.
          </li>
          <li>
            The program needs its robot (the Robots page) to know where its colour sensors are.
            Without one, it keeps track without the lines.
          </li>
          <li>
            On the mat, a see-through robot shows where it thinks it is, beside where it is, with an
            orange mark each time a line put it right. After the run, “Where it thought it was” says
            how far off it was and draws it over the run. On the real robot it prints the same, as
            lines that start with @nav in the Monitor.
          </li>
        </ul>
      </section>

      <section className="doc-section" aria-labelledby="conditions-title">
        <h2 id="conditions-title">Conditions: if, else and switch</h2>
        <p>
          The <strong>Conditions</strong> category has the blocks that decide. Each question block
          (the six-sided ones) is true or false: “colour sensor sees red”, “distance sensor is
          closer than 100 mm”, “touch sensor is pressed”.
        </p>
        <ul className="doc-notes">
          <li>
            <strong>if</strong> does the blocks inside only when the question is true.
          </li>
          <li>
            <strong>if … else</strong> does one thing or the other.
          </li>
          <li>
            <strong>else if</strong> asks another question when the first one was false.
          </li>
          <li>
            <strong>switch on</strong> checks one thing once, such as the colour the sensor sees,
            then does the case that matches, or “otherwise”. Press ⊕ for another case and ⊖ to
            remove the last one.
          </li>
        </ul>
        <div className="doc-pair">
          <Shot
            name="blocks-conditions"
            alt="The Conditions category open: if, if else, else if, switch on, and the question blocks."
            caption="The Conditions category."
          />
          <Shot
            name="blocks-switch"
            alt="A switch on the colour sensor with a case for red, blue and yellow, and its Python."
            caption="A switch on the colour sensor, and the Python it makes: an if … elif … else."
            marks={[
              { at: 'plus', label: '⊕ adds a case; ⊖ removes the last one.' },
              { at: 'python', label: 'The colour is read once, into switch_value.' },
            ]}
          />
        </div>
        <p className="doc-tip">
          Put a switch inside <strong>repeat forever</strong> so the robot keeps checking.
        </p>
      </section>

      <section className="doc-section" aria-labelledby="lists-title">
        <h2 id="lists-title">Lists: many things in order</h2>
        <p>
          A variable keeps one thing. A <strong>list</strong> keeps many, in order: the turns of a
          route, or the places you showed an arm by hand. Its blocks are in <strong>Lists</strong>.
        </p>
        <ul className="doc-notes">
          <li>
            <strong>add</strong> puts a thing at the end. The first one is item 1.
          </li>
          <li>
            <strong>for each</strong> runs the blocks inside once for each thing, from the first to
            the last. The variable on it, <code>item</code>, is that thing.
          </li>
          <li>
            <strong>take out</strong> gives a thing, and the list is one shorter. Take out the first
            for a queue, like people at a door. Take out the last to go back the way you came.
          </li>
          <li>
            A list starts empty each time the program starts, and belongs to its tab. It holds{' '}
            {LIST_MAX} things at most.
          </li>
          <li>
            Asking for item 7 of a list of 3 stops the program, with every motor, and the page says
            why.
          </li>
        </ul>
        <Shot
          name="blocks-lists"
          alt="“add 90 to route”, “add -90 to route” and “add 90 to route”, then “for each item in route” with “move forward 100 mm” and “turn item” inside, and its Python: three list_add lines and for item in list(route)."
          caption="A route is a list of turns: the robot drives 100 mm and turns, once for each."
          marks={[
            { at: 'add', label: 'Each “add” puts a turn at the end.' },
            { at: 'each', label: 'The blocks inside run three times, with one turn each time.' },
            { at: 'python', label: 'The same loop in Python.' },
          ]}
        />
      </section>

      <section className="doc-section" aria-labelledby="python-title">
        <h2 id="python-title">Python</h2>
        <p>
          Press <strong>Python</strong> to see the code your blocks make. It changes as you move
          blocks. Press a block to see its own lines marked, or press a line to find the block that
          made it. Press <strong>Edit</strong> to change the Python itself: when you press{' '}
          <strong>Update blocks</strong>, MatPilot turns it back into blocks, and marks any line it
          cannot turn into a block.
        </p>
      </section>

      <section className="doc-section" aria-labelledby="tabs-title">
        <h2 id="tabs-title">Blocks of your own, in tabs</h2>
        <p>
          In <strong>Functions</strong>, a “define” block makes a block of your own, such as
          “square” that drives a square. Give it inputs with ⊕, like the length of a side. Keep such
          blocks in their own tab (the + beside “main”): each tab becomes a Python file that main
          uses, so long programs stay tidy.
        </p>
      </section>

      <section className="doc-section" aria-labelledby="robot-title">
        <h2 id="robot-title">Which robot</h2>
        <p>
          Choose your robot above the blocks (<strong>Robot</strong>), and the movement blocks use
          its wheels and ports. Make the robot first on the <Link href="/docs/robots">Robots</Link>{' '}
          page.
        </p>
        <ul className="doc-notes">
          <li>
            Beside the choice, the page always shows the ports the program will use: the wheels,
            left and right, and where they come from (the robot, a “set movement motors” block, or
            MatPilot’s default), then the sensors and motors its blocks use. A port the robot does
            not have is underlined.
          </li>
          <li>
            A sensor block you add, from a category, the search box or{' '}
            <strong>Add to the program</strong> on a touch screen, takes its port from the robot.
            With two colour sensors, a block for one takes the one on the robot’s left, and “follow
            the line between …” and “line up on the line” take the left one as left and the right
            one as right. A sensor the robot does not have gets a port the robot leaves free. Blocks
            already in the program keep their ports, also when you choose another robot.
          </li>
          <li>
            A motor block you add takes the robot’s motor that is not a wheel, such as its claw,
            else a port the robot leaves free, and never one of its wheels. <strong>⊕</strong> on a
            motor block adds the claw too, if the block does not have it yet. A new “set movement
            motors” block starts on the robot’s wheels.
          </li>
          <li>
            A block’s port picker names the robot’s ports: “left wheel”, “left colour sensor”, “claw
            motor”. A “set up” block’s list of ports says the same, such as “F: left colour sensor”.
            The block still keeps only the letter, so its Python does not change.
          </li>
          <li>
            Chose another robot? When blocks are on the old robot’s ports, beside the ports the page
            asks <strong>Move these blocks to …’s ports?</strong> and shows each move, such as F →
            C. <strong>Move</strong> puts each block on the new robot’s port for the same thing: the
            left wheel’s on the left wheel’s, the left colour sensor’s on the left one’s, the claw’s
            on the claw’s. A port the new robot has nothing for stays as it is, and is underlined.
            One <strong>Undo</strong> puts them all back; <strong>Not now</strong> keeps every port.
            It never moves a block by itself, and it is not offered after <strong>No robot</strong>,
            whose ports belong to no robot.
          </li>
          <li>
            With <strong>No robot</strong>, the wheels are MatPilot’s default, left A and right B,
            shown in yellow. A robot wired another way drives the wrong way, backward or round in
            circles. When the Robots page has robots, a note above the blocks offers them:{' '}
            <strong>Use …</strong> chooses one.
          </li>
          <li>
            <strong>Run</strong> with No robot first asks which robot the program is for. Nothing
            goes to the hub until you choose a robot, or No robot.
          </li>
          <li>
            A new program, and <strong>Start over</strong>, start with the robot you last opened on
            the Robots page. A program you open (from a file, from GitHub, or the one this browser
            kept) keeps the robot it was saved with, or none.
          </li>
        </ul>
      </section>

      <section className="doc-section" aria-labelledby="try-title">
        <h2 id="try-title">Try it on the screen first</h2>
        <p>
          <strong>Try on screen</strong>, beside <strong>Run</strong>, needs no hub. One press opens
          the <Link href="/mats">Mats page</Link>, puts your robot on a mat and runs your program in
          3D. <strong>Back to the blocks</strong>, at the top there, brings you back to change
          something and try again.
        </p>
        <ul className="doc-notes">
          <li>
            If you have a mat open on the Mats page, the robot drives on that one. If not, MatPilot
            puts out its example mat.
          </li>
          <li>
            With No robot, the page first asks which robot the program is for, as Run does. If you
            have made no robot yet, it offers MatPilot’s example, the claw robot.
          </li>
          <li>
            The Blocks page closes while you try, so a connected hub is let go. Connect it again
            when you come back.
          </li>
        </ul>
        <p>
          What a run on the screen can and cannot tell you is in{' '}
          <Link href="/docs/mats#run-title">Try a program on the mat</Link>.
        </p>
      </section>

      <section className="doc-section" aria-labelledby="upload-title">
        <h2 id="upload-title">Send it now, run it later</h2>
        <p>
          <strong>Upload</strong>, beside <strong>Run</strong>, sends the program to the hub without
          starting it, and the page says which slot of the hub it went to. Press the hub’s centre
          button when you are ready, for example with the robot in its start area: the program runs,
          and the page shows it running, so <strong>Stop</strong> still stops it.
        </p>
        <ul className="doc-notes">
          <li>
            The program waits in the hub’s selected slot, which the bottom row of the hub’s lights
            shows; the hub’s left and right buttons choose another slot. The hub keeps it when it is
            turned off.
          </li>
          <li>With No robot, Upload first asks which robot the program is for, as Run does.</li>
        </ul>
      </section>

      <section className="doc-section" aria-labelledby="debug-title">
        <h2 id="debug-title">Debug on the robot</h2>
        <Shot
          name="blocks-debug"
          alt="The Blocks page during a debug run, paused before a move block, with the debug bar under the ports"
          marks={[
            { at: 'debug', label: 'Debug: run the program on the robot one block at a time' },
            { at: 'state', label: 'Where the program is: paused before this block' },
            { at: 'next', label: 'Next: run this block, then stop before the next one' },
            { at: 'continue', label: 'Continue: run on without stopping' },
            { at: 'values', label: 'The values there: your variables and what the sensors read' },
            { at: 'block', label: 'The block the robot is at glows' },
          ]}
        />
        <p>
          <strong>Debug</strong>, beside <strong>Run</strong> and <strong>Upload</strong>, runs the
          program on the real robot one block at a time. It stops before the first block: that block
          glows, and the bar under the ports says which block is next and shows the values there,
          your variables and what the sensors read. Press <strong>Next</strong> to run that block
          and stop before the next one (the hub’s right button does the same),{' '}
          <strong>Continue</strong> to run on without stopping while each block lights up as it
          runs, and <strong>Pause</strong> to stop again.
        </p>
        <p>
          While it is stopped, every motor stops and holds still, so the robot never drives off
          while you read. A block that set the robot moving does not start it again: to watch the
          robot keep moving, press <strong>Continue</strong> before that block. A debug run is a
          little slower than a run, because the hub tells the page about every block: moves are not
          slowed, but a fast loop is. <strong>Stop</strong> ends it at once, as always.
        </p>
      </section>

      <section className="doc-section" aria-labelledby="share-title">
        <h2 id="share-title">Share a program</h2>
        <p>
          <strong>Share</strong>, beside <strong>Save</strong>, shows the program as a QR code and
          as a link. Show the code big, for a class to point its tablets at, or press{' '}
          <strong>Copy link</strong> and paste the link into a message. On a phone or tablet,{' '}
          <strong>Send to a friend</strong> opens the device’s own list of apps. Whoever opens it
          sees the same blocks, on their own computer, and can change them there: yours stay as they
          are.
        </p>
        <ul className="doc-notes">
          <li>
            The link itself holds the program: its name, its blocks and its robot (without its LEGO
            model). Nothing is uploaded, and there is no account. Anybody with the link can see the
            program, so put nobody’s name in it.
          </li>
          <li>
            A link never runs anything, and never replaces your own program without asking: when you
            have one, press <strong>Open it</strong>, and Undo brings yours back.
          </li>
          <li>
            A computer has no camera? Send its user the link. Teach everybody to look before they
            open one, from a message or a camera: a real one starts with{' '}
            <strong>https://matpilot.org/</strong>, slash included. Opening a program never asks for
            a password. If the start is different, or you do not know who sent it, ask a grown-up.
          </li>
          <li>
            The link holds the program as it was when you made it. Changed it since? Share it again.
          </li>
          <li>
            A big program is too big for a QR code, and a very big one for a link: the page says so.
            Save it as a file and send that.
          </li>
          <li>
            <strong>Save as a picture</strong>, in the same window, makes one picture for a wall, a
            notebook or the family’s chat: the program’s name, the blocks of the open tab and the QR
            code. A long program goes on in the next column, where you see the same number again.
          </li>
        </ul>
      </section>

      <section className="doc-section" aria-labelledby="keys-title">
        <h2 id="keys-title">With the keys, without a mouse</h2>
        <p>
          The keyboard is enough to build a whole program, here and in the Learn levels. Press{' '}
          <kbd>Tab</kbd> once when the page is open: <strong>To the blocks</strong> comes up in the
          corner. <kbd>Enter</kbd> takes you there.
        </p>
        <dl className="doc-keys">
          <dt>
            <kbd>↑</kbd> <kbd>↓</kbd>
          </dt>
          <dd>
            From block to block. On the Blocks page, from category to category: <kbd>→</kbd> goes
            into one.
          </dd>
          <dt>
            <kbd>Enter</kbd>
          </dt>
          <dd>Take the block. The arrows choose its place, and Enter puts it there.</dd>
          <dt>
            <kbd>←</kbd> <kbd>→</kbd>
          </dt>
          <dd>
            To a number or a menu in the block. Enter opens it, and Enter again when it is right.
          </dd>
          <dt>
            <kbd>M</kbd>
          </dt>
          <dd>Move a block that is in the program already: arrows, then Enter.</dd>
          <dt>
            <kbd>Delete</kbd>
          </dt>
          <dd>Take the block away.</dd>
          <dt>
            <kbd>T</kbd>
          </dt>
          <dd>Back to the blocks you can take.</dd>
          <dt>
            <kbd>W</kbd>
          </dt>
          <dd>Back to your program.</dd>
          <dt>
            <kbd>Esc</kbd>
          </dt>
          <dd>Never mind: put down what you were moving, or close a menu.</dd>
          <dt>
            <kbd>Ctrl</kbd> <kbd>Z</kbd>
          </dt>
          <dd>Undo, and ⌘ Z on a Mac.</dd>
        </dl>
        <p>
          In a level, <kbd>Shift</kbd> <kbd>Tab</kbd> goes back from the blocks to{' '}
          <strong>Run</strong>. A screen reader says where a block would go, such as “Moving after
          when the program starts”.
        </p>
      </section>

      <section className="doc-section" aria-labelledby="safe-title">
        <h2 id="safe-title">Stopping safely</h2>
        <p>
          <strong>Stop</strong> ends the program and every motor stops with it. If the Bluetooth
          connection drops while a program runs, the program keeps going on the hub: press the hub’s
          centre button to stop it.
        </p>
      </section>
      <DocsNext from="/docs/blocks" />
    </>
  );
}
