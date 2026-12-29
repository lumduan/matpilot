import type { Metadata } from 'next';
import Link from 'next/link';
import { DocsNext } from '@/components/docs/DocsNav';
import { Shot } from '@/components/docs/Shot';
import { LDRAW, STUDIO } from '@/lib/links';
import { MeasureHelp } from '@/components/robots/MeasureHelp';
import { PROJECT_NAME } from '@/lib/project';

export const metadata: Metadata = {
  title: `Robots – Docs – ${PROJECT_NAME}`,
  description:
    'Describe your robot to MatPilot: its size, wheels, motors and sensors, measured with a ruler, on the floor, or from a LEGO® model built in BrickLink Studio.',
};

export default function RobotsDocs() {
  return (
    <>
      <h1>Robots</h1>
      <p className="home-lead">
        Tell MatPilot about your robot once: how big it is, its wheels, and which ports its motors
        and sensors use. Then the movement blocks drive the right distances, and the robot can try
        programs on a mat.
      </p>

      <section className="doc-section" aria-labelledby="page-title">
        <h2 id="page-title">The Robots page</h2>
        <p>
          No robot to measure yet? While the page has no robots, press{' '}
          <strong>Try an example</strong>: MatPilot adds its example robot, the claw robot from the{' '}
          <Link href="/learn">Learn</Link> course, made from its LEGO® model. Its name starts with
          “Example”, so you can tell it from your own. Change it, or delete it when you have made
          yours.
        </p>
        <Shot
          name="robots-page"
          alt="The Robots page: a robot's numbers on the left, its drawing and facts on the right."
          marks={[
            { at: 'choice', label: 'Your robots. New makes another one.' },
            { at: 'name', label: 'Its name, size and wheels, in millimetres.' },
            { at: 'drawing', label: 'The robot drawn to scale, seen from above.' },
            { at: 'model', label: 'Make it from a LEGO® model (below).' },
            { at: 'calibrate', label: 'Measure it on the floor with the hub.' },
            { at: 'save', label: 'Save it as a file, or on your team’s GitHub.' },
          ]}
        />
      </section>

      <section className="doc-section" aria-labelledby="measure-title">
        <h2 id="measure-title">Measure it with a ruler</h2>
        <ul className="doc-notes">
          <li>
            <strong>Wheel size</strong>: the first number printed on the tyre, such as 56 for the
            SPIKE Prime wheel (56 mm across).
          </li>
          <li>
            <strong>Track</strong>: from the middle of one wheel to the middle of the other. With a
            ruler, measure from the left side of one wheel to the left side of the other: it is just
            as far.
          </li>
          <li>
            <strong>Ports</strong>: which port each motor and sensor is plugged into. Say which
            wheel motor is on the left. A sensor block you add on the Blocks page takes its port
            from here; with two colour sensors, the one you put on the robot’s left. A motor block
            takes the motor that is not a wheel (the claw), never a wheel, and a block’s port picker
            names each port by what you say here (“F: left colour sensor”). Moved a cable to another
            port? Change it here, then press <strong>Update</strong> beside the robot on the Blocks
            page: it offers to move the program’s blocks to the new port.
          </li>
        </ul>
        <p>
          On the Robots page, every box to measure has a number, and the small pictures beside the
          boxes show what that number measures: press in a box and its arrow lights up. The{' '}
          <strong>i</strong> beside <strong>Body</strong> and <strong>Wheels or tracks</strong>{' '}
          shows how to measure, with pictures. The same help is here.
        </p>
        <h3 id="measure-body-title">How to measure the body</h3>
        <MeasureHelp topic="body" />
        <h3 id="measure-wheels-title">How to measure the wheels, with a caliper</h3>
        <MeasureHelp topic="wheels" />
        <p>
          A ruler is close, not exact. <strong>Measure on the floor</strong> runs two short moves
          with your hub and corrects the wheel size and the track, so the robot drives as far and
          turns as much as the program says.
        </p>
        <h3 id="tracks-title">It drives on tracks</h3>
        <p>
          Built it like a tank or a digger, with a belt on each side? Under{' '}
          <strong>Wheels or tracks</strong>, press <strong>Tracks</strong>. The boxes then ask for
          the belts, and MatPilot draws your robot on them everywhere.
        </p>
        <MeasureHelp topic="tracks" />
        <p>
          Put your hand flat on the table and turn it: your fingers rub sideways. A belt does too,
          so the robot turns less than its motors count, and a ruler cannot see how much. Two things
          put it right:
        </p>
        <ul className="doc-notes">
          <li>
            <strong>Measure on the floor</strong> finds the numbers your programs need. The number
            between the belts comes out bigger than your ruler’s, and that is right. Measure again
            when the floor changes: a carpet rubs more than a smooth table.
          </li>
          <li>
            <strong>Turn by the hub’s gyro</strong> is ticked for you. The hub feels how far the
            robot really turned and stops there. Untick it if the hub stands on its end.
          </li>
        </ul>
        <p>
          On a mat, MatPilot’s robot does not rub: it moves exactly as told. A robot made from a
          LEGO® model is on wheels for now, so for tracks you type the sizes yourself.
        </p>
        <h3 id="wrong-way-title">It drives the wrong way?</h3>
        <p>
          The robot backs up when the program says forward, or turns left when it says right: a
          cable is in the other motor’s port, or the other motor is mounted turned round. You do not
          have to work out which. In <strong>Drive motors</strong>, press{' '}
          <strong>It drives the wrong way?…</strong>, watch the robot do two short moves, and press
          the picture of what it really did. MatPilot says what is the other way round, and{' '}
          <strong>Put it right</strong> changes it.
        </p>
        <Shot
          name="robots-wrong-way"
          alt="The window “It drives the wrong way?”: the robot went backward and then turned right, and MatPilot says that the two cables are the other way round."
          marks={[
            { at: 'run', label: 'The robot does two short moves. Seen it already? Go on to 2.' },
            { at: 'went', label: 'Press the picture of what it did first.' },
            { at: 'turned', label: 'And the way it turned.' },
            { at: 'apply', label: 'What is the other way round, and the button that changes it.' },
          ]}
        />
      </section>

      <section className="doc-section" id="lego-model" aria-labelledby="model-title">
        <h2 id="model-title">Make it from a LEGO® model</h2>
        <p>
          Built your robot in{' '}
          <a href={STUDIO.download} target="_blank" rel="noopener">
            BrickLink Studio
          </a>
          , the LEGO Group’s free building program? MatPilot can measure the model for you.
        </p>
        <ol className="doc-numbered">
          <li>
            In Studio, choose <strong>File → Export As</strong> and save it as{' '}
            <strong>LDraw (.ldr or .mpd)</strong> (
            <a href={STUDIO.exportHelp} target="_blank" rel="noopener">
              Studio’s help
            </a>
            ). Studio’s own .io file does not work: export it first.
          </li>
          <li>
            On the Robots page, press <strong>Make from a LEGO® model…</strong> and choose the file.
          </li>
          <li>
            MatPilot finds the hub, the wheels, the motors and the sensors, and shows the model in
            3D. Drag it to turn it. Check the arrow points to the front; if not, press{' '}
            <strong>Turn the front round</strong>.
          </li>
          <li>
            Give each motor and sensor the port it is plugged into on the real robot, or let the hub
            fill them in (<a href="#hub-ports">below</a>).
          </li>
          <li>
            Press <strong>Use these numbers</strong>. The robot keeps the model, so you can open it
            again later.
          </li>
        </ol>
        <p>
          MatPilot also adds up the robot’s weight from its parts: LEGO Education’s figure for the
          hub, BrickLink’s catalogue for the motors, the sensors, the wheels and the common beams (a
          general guide), and a guess by size for the rest. A robot with no weight yet takes it. A
          kitchen scale is better: weigh the robot and type its weight under <strong>More</strong>{' '}
          on the Robots page, and it stays.
        </p>
        <p>
          It also shows where that weight is, and whether the robot will stand, before you build it.
          A robot on two wheels stands on them and on something else that touches the floor, such as
          a ball caster, and only while its weight is between them. <strong>Balance</strong> says
          what it stands on, and warns when it would lean onto a part that is not meant to touch the
          floor (a colour sensor, say), or fall over. Under it, three lines say what would tip the
          robot over, against its own drive base: stopping pushes the weight forward, as braking
          does in a bus; starting pushes it back; and a turn pushes it out to the side, at the
          robot’s own speed and turn rate. Seen from above, a robot on two wheels and a ball caster
          stands on a triangle, so it tips over sideways sooner than its wheels alone would say.
          When a line warns, <strong>What helps</strong> says what to change. In the drawing from
          the side, ◐ is the weight, a triangle is where it stands, and a ring is what it would lean
          or tip onto.
        </p>
        <p>
          A robot that carries something, such as a claw that lifts an object, has its weight moved
          towards that object. Type it under <strong>With a load</strong>: its weight in grams, how
          far its middle is ahead of the wheels’ axle (behind: below 0), and how high above the
          floor (and how far to the left, if it is not in the middle). The balance counts it at
          once, and a small square marks it in the drawings. An object held far ahead and high can
          tip the robot at every stop: carry it lower or nearer the wheels, or stop more gently. The
          robot keeps the load with its model when you press <strong>Use these numbers</strong>.
        </p>
        <ul className="doc-notes">
          <li>
            A robot stands best with its heavy parts, the hub and the motors, close above its
            wheels, and a ball caster on the side where its weight is.
          </li>
          <li>
            MatPilot works it out from the parts’ boxes and published weights, without the cables,
            and as if each change of speed lasted a while: a very short stop needs a little more,
            and a program that stops at once (stop or brake) can stop harder than its drive base’s
            own rate. A few millimetres of weight move the result a lot. Put the real robot on the
            floor and drive it to be sure.
          </li>
        </ul>
        <Shot
          name="robots-model"
          alt="The LEGO® model window: the model in 3D, drawings from above and the side, the balance note, and the ports."
          marks={[
            { at: 'file', label: 'Choose the LDraw file you exported from Studio.' },
            {
              at: 'view3d',
              label:
                'The model in 3D: drag to turn it, scroll to zoom, drag with two fingers or the right mouse button to move it. The view stays on the model; Put the view back returns it to the start.',
            },
            { at: 'weight', label: 'Its weight (◐), and the part it would lean onto (the ring).' },
            { at: 'front', label: 'Where MatPilot thinks the front is, and why.' },
            {
              at: 'balance',
              label:
                'Balance: this robot has nothing ahead of its wheels on the floor, so it would lean onto its colour sensor. Under it, With a load.',
            },
            { at: 'ports', label: 'The ports: one for each motor and sensor it found.' },
            { at: 'apply', label: 'Use these numbers for your robot.' },
          ]}
        />
        <p className="muted">
          The shapes and sizes of the parts come from the{' '}
          <a href={LDRAW.site} target="_blank" rel="noopener">
            LDraw Parts Library
          </a>
          , made by volunteers. See the <Link href="/docs/credits">Credits</Link>.
        </p>
      </section>

      <section className="doc-section" id="hub-ports" aria-labelledby="hub-ports-title">
        <h2 id="hub-ports-title">Let the hub fill in the ports</h2>
        <p>
          A model has no cables, so it cannot say which port each motor and sensor is plugged into.
          The hub can. In the LEGO® model window, press <strong>Fill in from the hub…</strong> above
          the ports.
        </p>
        <ol className="doc-numbered">
          <li>
            Turn the hub on and press <strong>Connect hub</strong> (or <strong>USB</strong>).
            MatPilot only reads the ports: no motor turns, no light changes, and the program on the
            hub stays there.
          </li>
          <li>
            It shows what the hub sees on each port. A kind the robot has only once is found at
            once: the claw robot’s one medium motor is its claw, whatever port it is on.
          </li>
          <li>
            Two of a kind look the same to the hub, so you tell them apart. Lift the robot so its
            wheels are off the table, and turn the <strong>left</strong> wheel by hand, about a
            quarter turn: the port that turns is the left wheel’s, and the other one is the right
            wheel’s. Then hold your hand under the <strong>left</strong> colour sensor and take it
            away. Left is the robot’s own left: stand behind it, looking the way it drives.
          </li>
          <li>
            The result lists each motor and sensor with its port and how it was found. Turn a wheel
            or cover a sensor again, and its row lights up: a check that you turned the right one.
          </li>
          <li>
            Press <strong>Use these ports</strong>: the ports change, each changed one marked “from
            the hub”. <strong>Use these numbers</strong> keeps them, as before.
          </li>
        </ol>
        <Shot
          name="robots-hub-step"
          alt="Fill in from the hub, its third step: the robot from above with its left wheel marked, Turn the left wheel by hand, and ports A and B read live."
          marks={[
            { at: 'stages', label: 'Connect, Read the ports, Tell them apart, Check.' },
            { at: 'robot', label: 'The robot from above: the part to turn or cover is marked.' },
            { at: 'todo', label: 'What to do with your hands.' },
            {
              at: 'live',
              label: 'The ports it could be, read live: only what moves from now on counts.',
            },
          ]}
        />
        <Shot
          name="robots-hub-result"
          alt="Fill in from the hub, the result: each motor and sensor of the claw robot with its port, how it was found and the port it had before."
          marks={[
            { at: 'row', label: 'The left wheel is on B: you turned it. It was A.' },
            { at: 'only', label: 'The claw’s motor: the only medium motor.' },
            { at: 'use', label: 'Use these ports: the ports list changes; nothing is saved yet.' },
          ]}
        />
        <ul className="doc-notes">
          <li>
            Something the model has but the hub does not see is <strong>not plugged in</strong>,
            with an empty port to plug it into. Something on the hub that the model does not have is
            listed under <strong>Also plugged in</strong> and never added to the robot: add it to
            the model in Studio, or unplug it. A motor of another size than the model’s is said too;
            when both drive motors are, you can use their speeds.
          </li>
          <li>
            Both wheels turned (the robot rolled)? The step starts again: lift the robot. Nothing
            moved in 20 seconds? <strong>Try again</strong>, <strong>It is not plugged in</strong>,
            or <strong>Pick by hand</strong>, which keeps what was found and lets you pick the rest.
          </li>
          <li>
            The robot’s own program comes first: while it runs (started with the hub’s button), the
            ports wait. If the connection is lost, connect again: your answers stay if the cables
            did not move.
          </li>
          <li>
            A program on the Blocks page keeps its own copy of the robot: press{' '}
            <strong>Update</strong> there to take the new ports.
          </li>
        </ul>
      </section>

      <section className="doc-section" aria-labelledby="moving-title">
        <h2 id="moving-title">Parts that move</h2>
        <p>
          An arm, a lift or a claw is a part that a motor turns. On the Mats page, with physics on,
          a run turns it too. A part that presses on something stops its motor, which stalls, so
          “motor … run … until it stalls” closes a claw. A claw that stalls on an object holds it,
          and lets go when it opens.
        </p>
        <ol className="doc-numbered">
          <li>
            In Studio, make the moving part a submodel, and put the submodel’s origin on the axle it
            turns about.
          </li>
          <li>
            Open the model on the Robots page. Under <strong>Moving parts</strong>, choose the motor
            that turns it, the axis of the submodel it turns about, and the gear ratio: how far it
            turns for each degree of the motor. For two gears of the same size, one turning the
            other, the second one’s ratio is −1.
          </li>
          <li>
            <strong>Try it</strong> turns the motors in the 3D view, so you can see each part turn
            the right way. Nothing is sent to the hub.
          </li>
          <li>
            Press <strong>Use these numbers</strong>.
          </li>
        </ol>
        <p>
          MatPilot’s own claw robot (claw-bot.ldr, the robot of the Learn course) has its claw
          filled in for you: both fingers turned by the claw’s motor (“Motor 1”), on the port you
          give it, about their y axis, the left one the other way (ratio −1). Change them if your
          claw is built another way.
        </p>
        <Shot
          name="robots-moving"
          alt="The LEGO® model window with MatPilot’s claw robot: its two fingers filled in as moving parts, turned by motor E, and the claw half closed in 3D."
          marks={[
            {
              at: 'list',
              label: 'Each submodel: the motor that turns it, its axis, its gear ratio.',
            },
            {
              at: 'check',
              label: 'The axle check: what would stop a part turning as built, or nothing.',
            },
            { at: 'try', label: 'Try it: turn the motors and watch the parts in 3D.' },
            { at: 'view', label: 'The claw’s fingers, turned by the slider.' },
            {
              at: 'filled',
              label: 'Filled in for MatPilot’s claw robot: its claw’s motor turns both fingers.',
            },
          ]}
        />
        <ul className="doc-notes">
          <li>
            MatPilot turns the whole submodel, but a real one turns only if its parts are held to
            the axle. Put the axle through an <strong>axle hole</strong> (the + shape) of the part
            on it: in a round hole the axle turns and the part stays still. Join the parts of a
            finger to each other with two pins, or with an axle through axle holes, or they swing
            apart. Under <strong>Moving parts</strong> the page checks this by the holes in the
            parts, and names what would stop a part turning: a part on its axle by a round hole, an
            axle locked in a part that does not turn, or an axle no motor turns.
          </li>
          <li>
            Each part counts as a box of its size. An L-shaped beam’s box fills the inside of the L,
            so a claw made with one would grip air there: make the fingers from straight beams for
            now.
          </li>
          <li>
            A claw that closes on nothing never stalls on the page: give that move a number of
            degrees instead.
          </li>
        </ul>
      </section>
      <DocsNext from="/docs/robots" />
    </>
  );
}
