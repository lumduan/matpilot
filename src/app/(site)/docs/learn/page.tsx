import type { Metadata } from 'next';
import Link from 'next/link';
import { DocsNext } from '@/components/docs/DocsNav';
import { Shot } from '@/components/docs/Shot';
import { ButtonPicture } from '@/components/ButtonPicture';
import { Icon } from '@/components/Icon';
import { PROJECT_NAME } from '@/lib/project';

export const metadata: Metadata = {
  title: `Learn – Docs – ${PROJECT_NAME}`,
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
          easy to hard. Every unit after the first ends with <strong>Bonus</strong> levels: harder
          ones, for when the unit felt easy. Each level is a picture of its mat in 3D, with the
          robot where it starts; the words on the picture say what the level teaches. The next level
          to do has a blue frame, and every level you pass has a green one and shows its stars. Each
          unit says how many of its levels you have passed, and when you have passed them all, it
          has a{' '}
          <strong>
            <Icon name="medal" /> Certificate
          </strong>{' '}
          with your face and name on it (the name stays in this browser), to print or to save as a
          picture. No robot? The levels for the real robot can be left out, and the certificate is
          yours all the same. Nothing is locked: open any level you like.
        </p>
        <p>
          Each unit has a little picture of its own, with its number. Beside the levels stands a
          column of these pictures: press one to go to its unit. The ring round it fills as you pass
          its levels. On a phone there is one round button at the bottom instead, which shows every
          unit and project.
        </p>
        <p>
          You need no robot: <strong>Start</strong> opens level 1-1, and everything from unit 1 on
          runs in 3D. Unit 0, <strong>Build your robot</strong>, says{' '}
          <strong>No robot? Skip it</strong>: it is for when you have the real robot, to build it
          and plug it in first. <strong>Carry on</strong> goes on from the level you played last:
          back to it if you have not passed it yet, or on to the next one you have not passed.
        </p>
        <p>
          Under the two big pictures is <strong>Today’s level</strong>: a small new level every day,
          the same one for every child. The levels of the six days before stand beside it, so a day
          away loses nothing. It gives stars like any other level, and is not counted in the course.
        </p>
        <p>
          Each unit’s row starts with its lesson clip, before the first level: a short video, about
          two minutes, of what the unit teaches. Press <strong>Watch the lesson</strong> to play it.
          You hear it in the site’s language, English or Thai, with captions; the language buttons
          under the clip change it, even while it plays. The clip is not a level: it has no stars
          and is not counted. The clips are not part of the copy that{' '}
          <strong>Keep on this device</strong> saves, so they need the internet, unless you keep
          them too.
        </p>
        <p>
          To watch a clip without the internet, press <strong>Save for offline</strong> under it: it
          keeps the clip in the language you are using, with the captions in both languages, on this
          device (6 to 11 MB each), and its tile on the map says <strong>Saved</strong>.{' '}
          <strong>Also save</strong> keeps the other language too. Without the internet, a clip
          plays in the languages it was saved in. <strong>Remove</strong> under the clip takes it
          away again. The top bar’s <strong>MatPilot on this device</strong> says how many clips are
          saved and how much space they take, saves all 18 at once in the site’s language (it says
          how much first), and has <strong>Remove all</strong>.
        </p>
        <Shot
          name="learn-map"
          alt="The Learn page: two pictures to press, level 1-1 to start and Make a level, then Today’s level, then who is learning, each a drawn face and a name, unit 0 marked for children with a robot, and the First moves unit: its lesson clip first, then its levels as pictures of their mats in 3D, the first one marked as the next to do."
          marks={[
            { at: 'learners', label: 'Who is learning: each learner has their own stars.' },
            {
              at: 'continue',
              label:
                'Press the picture: start at level 1-1, or carry on from the level played last.',
            },
            { at: 'lesson', label: 'The unit’s lesson clip: watch it first.' },
            {
              at: 'bubble',
              label:
                'A level: its mat in 3D and what it teaches, its number and name, and its stars once passed.',
            },
          ]}
        />
      </section>

      <section className="doc-section" aria-labelledby="learners-title">
        <h2 id="learners-title">Who is learning, and keeping it safe</h2>
        <p>
          Brothers and sisters, or a class, can share one computer. At the top of the Learn page
          each learner has a drawn face and a name: press yours before you play. Each learner has
          their own stars and the programs they left in the levels, and their name goes on their
          certificates. The round <strong>+</strong> adds a learner: choose one of the twelve faces,
          or <strong>Make my own</strong>, and type a name, or leave it empty. With more than eight
          learners, press <strong>+4</strong>, or the number it shows, to see the others.
        </p>
        <p>
          Press your own face once more for your menu: <strong>Two of us</strong>,{' '}
          <strong>Change face or name</strong>, <strong>Take my stars to another device</strong>,{' '}
          <strong>Save stars as a file</strong> and <strong>Open stars from a file</strong>, and{' '}
          <strong>Remove</strong>, which deletes your stars and programs from this computer, after
          asking. A learner is a name and a drawn face on this computer only: no photo, no account,
          and nothing is sent anywhere.
        </p>
        <p>
          <strong>Two of us</strong> is for two at one computer: choose who is with you, and both
          get the stars of each level you pass. Each of you keeps your own best, and your own
          programs. On a level, your two faces show who presses and who tells. They change places at
          each new level, and when you press them. <strong>Just me</strong>, in the same menu, ends
          it.
        </p>
        <p>
          <strong>Take my stars to another device</strong> shows a QR code, and the same as a link.
          Point the camera of the other phone or tablet at the code, or send the link to yourself.
          There MatPilot shows the face, the levels and the stars that came, and asks whose they
          are: each level keeps the better of the two, and nothing there is lost. The same link
          opened again changes nothing. Your name stays behind, and so do your programs and the
          levels you made: <strong>Back up</strong> takes those. Anybody with the link can see the
          stars. A real one starts with <strong>https://matpilot.org/</strong>, the last / included.
        </p>
        <p>
          Everything stays in this browser, and a browser can lose it: a private window forgets it
          when it closes, and a computer that clears its browsing data clears it too.{' '}
          <strong>Back up</strong> saves one file with the learners’ stars and programs, your own
          levels, the robots, mats and paths made on the other pages, and the programs on the Blocks
          page and the Program &amp; Monitor page. Settings are not in it, nor your GitHub token or
          AI key. With more than one learner, it asks whether the file is for the one pressed or for
          everyone. <strong>Restore</strong> opens such a file, here or on another computer: it says
          what the file holds first, then adds what is missing. A learner with the same name keeps
          the better of each level, and nothing here is deleted. If the Blocks page already has a
          program of yours, the one in the backup does not replace it:{' '}
          <strong>Open it on the Blocks page</strong> asks there first, and{' '}
          <strong>Save it as a file</strong> keeps it for later.
        </p>
        <p>
          If the browser will not keep your work, a notice at the bottom of the page says so and
          what to do: save your work as a file, or open MatPilot in a normal window instead of a
          private one.
        </p>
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
            the view, pinch or scroll to zoom, and drag with two fingers or the right mouse button
            to move along the mat. The view always keeps the mat in its middle, and pressing{' '}
            <strong>Whole mat</strong>, <strong>From above</strong> or{' '}
            <strong>Follow the robot</strong> again puts it back where that view starts. A flag the
            level asks the robot to pass fades and gets a green tick once the robot’s middle has
            been over it, with a short chime the first time, so you can see which flags are done.
          </li>
          <li>
            When the run ends, a sign over the robot says <strong>Success!</strong> in green, or{' '}
            <strong>Try again</strong> in orange with what went wrong under it, for example “The
            robot stopped 12 cm from the Green house”. The result beside the story says it all.
            Change the blocks and run again.
          </li>
        </ol>
        <Shot
          name="learn-level"
          alt="A Learn level: the story and goal on the left, the claw robot on the mat in 3D, the blocks below, and the result with three stars."
          marks={[
            { at: 'goal', label: 'What to do.' },
            { at: 'watch', label: 'Watch how to pass: the robot passing the level, small.' },
            { at: 'view', label: 'The robot on the mat, in 3D.' },
            { at: 'blocks', label: 'The blocks to use, and your program.' },
            { at: 'result', label: 'Success, and the stars: three for the fewest blocks.' },
          ]}
        />
        <ul className="doc-notes">
          <li>
            <strong>On a phone</strong>, or a tablet held upright, the goal, the robot, Run and the
            blocks come first, one under the other. The rest is below the blocks: Python, the views,
            Watch again, the hints, Watch how to pass and Set it up for real.
          </li>
          <li>
            <strong>Stuck?</strong> Under the goal are four little pictures: <strong>Watch</strong>,{' '}
            <strong>Hint</strong>, <strong>Think</strong> and <strong>Ask AI</strong>. What you
            press opens under them. <strong>Think</strong> is grey until a run did not pass: press
            it and it says so. On a phone they are buttons with their whole names, below the blocks.
          </li>
          <li>
            <strong>
              <Icon name="eye" /> Watch
            </strong>{' '}
            (Watch how to pass) shows the robot passing the level, small, on the level’s own mat: it
            drives a program that passes, again and again, so you can see what the goal means
            without reading it. It never shows that program, only the robot: the blocks are still
            yours to make. Pause stops it, and <strong>×</strong> puts it away. After a run that
            does not pass it shows by itself, and stays on that level until you put it away. On a
            competition table it has no button: it shows only after a run that does not pass,
            because there the order of the jobs is the puzzle. It holds still while your own run
            plays.
          </li>
          <li>
            <strong>Stars:</strong> three when your program uses no more blocks than it takes, two
            for a couple more, one otherwise. Only blocks joined to{' '}
            <strong>when the program starts</strong> count, because only they run.
          </li>
          <li>
            <strong>
              <Icon name="ruler" /> Measure
            </strong>{' '}
            is a ruler, like a map’s: tap one place on the mat, then another. The line on the mat
            has a tick every 100 mm, and its end says how long it is and its angle, or, from the
            robot’s middle, how far the robot turns to face it: “570 mm · turn left 52°”. Under the
            mat it is said in words too, with the places its ends snapped to: “570 mm from the
            robot’s middle to the middle of the Yellow house, at 52° on the mat. To face it, the
            robot turns left 52°.” A tap near the robot’s middle, a zone’s middle or a parcel snaps
            to it. Measure first, then type the number: no guessing.
          </li>
          <li>
            <strong>Hints</strong> come one at a time, and the picture counts them. The last one
            nearly gives the answer.
          </li>
          <li>
            <strong>Think</strong> (Help me think), on many of the levels, opens the thinking helper
            after a run that did not pass. It asks you questions and points at a block or at a
            moment of your own run, and never tells you the answer. It is a small program on this
            device and sends nothing anywhere.
          </li>
          <li>
            <strong>Ask AI</strong> (Ask your own AI) writes a question about the level for you to
            copy into an AI app you choose. MatPilot sends nothing itself. After the thinking
            helper, <strong>Take this to my own AI</strong> puts what you found together into the
            question, in your own voice, for you to check and change.
          </li>
          <li>
            <strong>Undo and Redo</strong>, the round arrows at the bottom of your blocks, take back
            a change to the blocks and put it back again, as on the Blocks page (Ctrl+Z works too).
          </li>
          <li>
            <strong>
              <Icon name="sound" /> Sounds:
            </strong>{' '}
            a block clicks as it snaps into place, a turn’s dial clicks like a knob, a speed revs,
            Run beeps, a flag reached chimes, and a pass or a try again has its own short sound.
            While the run plays, you hear the robot’s motors, higher as they go faster.{' '}
            <strong>Motor sound</strong>, beside Watch again and the speeds, mutes the motors; the
            loudspeaker in the top bar switches the block sounds and the motors on or off for this
            browser.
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
            <strong>
              <Icon name="controller" /> The driver’s recording:
            </strong>{' '}
            in the controller levels, a driver’s drive with the Xbox controller was recorded, and it
            plays back to your program on the mat: the sticks, the triggers and the buttons, moment
            by moment. The recording is listed beside the story. While the run plays, the controller
            is drawn as your program reads it, its sticks pushed and its buttons lit, and the moment
            is marked in the list. Your job is the program that turns the driver’s hands into the
            robot’s moves; on the real robot, the same program follows the real controller.
          </li>
          <li>
            <strong>
              <Icon name="controller" /> Record my own drive
            </strong>
            , in the controller levels: plug an Xbox controller into the computer (or pair it with
            the computer), press a button on it, and after a count of three, drive. A quick preview
            shows where the robot is going. Press Menu (☰) or Stop to finish. Then Run plays your
            own drive to your program, instead of the driver’s.{' '}
            <strong>Use the driver’s recording</strong> goes back.
          </li>
          <li>
            <strong>
              <Icon name="toolbox" /> Set it up for real
            </strong>
            , under the goal, says how to lay the level’s mat out on the floor for the real robot:
            each coloured area, line and parcel with its size and place in millimetres from the
            mat’s bottom-left corner, and where to put the robot down.{' '}
            <strong>Download the mat picture</strong> gives a picture that prints at the mat’s real
            size at 100 %.
          </li>
          <li>
            <strong>Time:</strong> the missions have WRO’s two minutes. When you pass one, it says
            how long the run took, for example “The run took 41 s of the 120 s allowed”.
          </li>
          <li>
            <strong>½× 1× 2×</strong>, beside the views, choose how fast a run plays: slowly to see
            a turn or a grab closely, quickly to get to the end. Then <strong>Watch again</strong>.
            They are always there, and work once you have pressed Run.
          </li>
          <li>
            <strong>
              <Icon name="restart" /> Robot to start
            </strong>
            , beside Run, puts the robot back where it starts after a run. Your blocks stay as they
            are, so you can change one and Run again.
          </li>
          <li>
            <strong>Start over</strong>, at the far end of the row, puts the level’s own blocks
            back. A notice says so, and its <strong>Undo</strong> brings yours back. Your own
            program stays saved until you press <strong>OK</strong> or change the new blocks, so
            leaving the level before that keeps it too.
          </li>
          <li>
            <strong>
              <Icon name="stop" /> Stop:
            </strong>{' '}
            working out a run usually takes a moment. When it takes longer than a second, Run
            becomes <strong>Stop</strong>: press it to stop the run. A program that never waits,
            such as a loop with nothing in it, is stopped by itself after 30 seconds (60 with two
            robots), on the first version of the mat. A loop needs a block that takes time, such as
            wait or move.
          </li>
          <li>
            <strong>
              <Icon name="steps" /> Step by step
            </strong>
            , after a run (or <strong>Pause</strong> while it plays), goes through the run one block
            at a time, as programmers do with a debugger. <strong>Next</strong> plays the robot to
            the next block and stops; <strong>Back</strong> goes back a block. The block running
            glows in your program, its line is marked in the Python, and a card shows the values as
            it starts: where the robot is, the claw, what each sensor last read, and your variables,
            with what changed in bold. When two places run at the same time, each place&apos;s block
            glows, and the timeline under the robot marks each block that started on its
            place&apos;s bar. In a level with two robots, Next goes through both robots&apos; blocks
            in the order they ran, and says what the other robot is doing. Tap a block to go to the
            next time it runs; a block that ran more than once shows how many times.{' '}
            <strong>Done</strong> goes back to your blocks.
          </li>
          <li>
            <strong>
              <ButtonPicture name="python" /> Python
            </strong>{' '}
            shows the Python your blocks make, as you change them: beside them, or under them in a
            narrow window. The real robot runs exactly this. <strong>Edit</strong> lets you change
            the Python yourself; then <strong>Update blocks</strong> turns it back into blocks. It
            can only become this level’s blocks: a mistake, or a line that needs a block the level
            does not give you, is marked in red, and your blocks stay as they are until it is fixed
            or you press <strong>Cancel</strong>. <strong>Undo</strong>, in the notice by the
            buttons, puts the blocks back as they were before.
          </li>
          <li>
            <strong>
              <Icon name="robot" /> On the real robot
            </strong>{' '}
            takes your program to the <Link href="/blocks">Blocks</Link> page: press{' '}
            <strong>Open it</strong> there, connect the hub, and press Run. <strong>Undo</strong> on
            the Blocks page brings back the program that was open there before.
          </li>
          <li>
            Your progress and your programs stay in this browser. Nothing is sent anywhere, and no
            account is needed. <strong>Start over</strong> puts a level’s own program back.{' '}
            <strong>Save stars as a file</strong>, in your menu on the Learn page, keeps it safe;{' '}
            <strong>Open stars from a file</strong> brings it to another computer or browser.
            Loading keeps, for each level, the better of the two: nothing is lost.
          </li>
        </ul>
        <h3>Step by step</h3>
        <Shot
          name="learn-steps"
          alt="Level 2-2 gone through step by step: step 6 of 9, the move block glowing in the repeat's second round in the blocks, its line marked in the Python, and, beside the level's story, the values at that moment."
          marks={[
            {
              at: 'bar',
              label: 'Which step, and what its block does. Next plays the robot to the next one.',
            },
            { at: 'glow', label: 'The block running now glows.' },
            { at: 'line', label: 'Its line in the Python.' },
            {
              at: 'values',
              label: 'Where the robot is, and your variables and sensors, as the block starts.',
            },
          ]}
        />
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

      <section className="doc-section" aria-labelledby="tables-title">
        <h2 id="tables-title">
          <Icon name="trophy" /> Competition tables
        </h2>
        <p>
          This unit is special: jobs like those of past WRO RoboMission seasons, on a table as big
          as WRO’s (2362 × 1143 mm) with walls round it, two minutes a run, and a score sheet.
        </p>
        <Shot
          name="learn-tables"
          alt="Level 13-1 after a run that delivered the blue box but did not park: the result says Try again, with the score, 70 of 100 points, and the job left undone with its 30 points. Under the goal, Watch how to pass has opened, as it does after a run that does not pass."
          marks={[
            { at: 'score', label: 'The score, even when the run does not pass.' },
            { at: 'table', label: 'A table as big as WRO’s, with walls round it.' },
          ]}
        />
        <ul className="doc-notes">
          <li>
            <strong>Points:</strong> each job has some, such as 30 for a parcel in its area and 20
            more when it is completely in, or 10 for a barrier left where it is. A job not done says
            how many points it would have given.
          </li>
          <li>
            <strong>As at WRO:</strong> points for things left where they are always count, but
            parking counts only when a job has scored too. A robot that never leaves the start area
            scores nothing for parking.
          </li>
          <li>
            <strong>Random pieces:</strong> with several versions of the mat, the score is the
            lowest of them. The level passes when every job is done.
          </li>
          <li>
            <strong>Your own:</strong> a level you make can have points too (below).
          </li>
        </ul>
      </section>

      <section className="doc-section" aria-labelledby="projects-title">
        <h2 id="projects-title">Projects</h2>
        <p>
          After the units, the Learn page has <strong>Projects</strong>. Each one goes with one of
          MatPilot’s videos: a real technology explained, a few levels to program a small version of
          it in 3D, and then the real robot. Project 1,{' '}
          <Link href="/learn/projects/lane-keeping">Staying in the lane</Link>, keeps the claw robot
          on a line the way a car keeps its lane: colour sensor D watches the line’s edge, and the
          robot steers by how far off it is, times a number you choose, the gain. Project 2,{' '}
          <Link href="/learn/projects/adaptive-cruise">Don’t hit the car ahead</Link>, keeps a gap
          to the car ahead the way a car’s adaptive cruise control does: with the distance sensor on
          its front (one more build step), the robot sets its speed by the gap, slows down before it
          stops, and in two of its levels follows robot B, the car ahead, on the screen. One robot
          is enough for real: the car ahead is then a light box you pull by hand. Project 3,{' '}
          <Link href="/learn/projects/where-am-i">Where am I?</Link>, finds the way without GPS, as
          a car does in a tunnel: the robot counts its way with unit 17’s navigator, robots that are
          each a little off show the error growing the further they go, and a black line whose place
          is known puts the count right. Project 4,{' '}
          <Link href="/learn/projects/warehouse-robots">Warehouse robots</Link>, brings a shelf to
          the packer as robots in a warehouse do: the shelf is made small, a box the claw holds; the
          robot drives from place to place, stops at the shelf by a black line on the floor, its
          floor code, which also puts its count right, and reads a card to take the aisle another
          robot has not booked. The other robot is only on the screen. Project 5,{' '}
          <Link href="/learn/projects/robots-that-talk">Robots that talk</Link>, takes turns at a
          crossing with a building on every corner, where neither robot can see the other: robot B,
          a bus on the screen, and your robot say “crossing” and “clear” to each other with unit
          15’s messages, obey one rule about who goes first, and settle a tie, when both say it at
          the same moment. Project 6,{' '}
          <Link href="/learn/projects/robot-vacuum">The robot vacuum</Link>, cleans a floor of tiles
          with a touch sensor on the robot’s front for a bumper (one more build step): by chance,
          turning somewhere new at every bump, then row by row, and then with both, because there is
          a sofa in the way. The dust goes as the robot drives over it, and a count under the view
          says how many tiles are clean. Project 7,{' '}
          <Link href="/learn/projects/two-minutes">Two minutes</Link>, gives the robot several jobs
          and one clock, as in a robot contest: each job is a block of its own, the nearest job
          first turns out too slow, the robot looks at the timer before its last job, and three of
          24 orders fit in 38 seconds.
        </p>
        <Shot
          name="learn-projects"
          alt="The Projects part of the Learn page: project 1, Staying in the lane, project 2, Don’t hit the car ahead, project 3, Where am I?, project 4, Warehouse robots, project 5, Robots that talk, project 6, The robot vacuum, and project 7, Two minutes, each with its five levels as pictures, how many are passed, its own Start, and About this project."
          marks={[
            {
              at: 'project',
              label: 'A project: its levels, numbered P1-1 to P1-5, and how many you have passed.',
            },
            { at: 'start', label: 'The project’s own Start, or Carry on.' },
            {
              at: 'about',
              label: 'Its page: what it is, what you need, and the video for grown-ups.',
            },
          ]}
        />
        <ul className="doc-notes">
          <li>
            <strong>Counted apart:</strong> a project’s levels do not count towards the course, nor
            change its Start and Carry on. A project has its own count, its own{' '}
            <strong>Start</strong> or <strong>Carry on</strong>, and its own{' '}
            <strong>
              <Icon name="medal" /> Certificate
            </strong>
            .
          </li>
          <li>
            <strong>Its page:</strong> <strong>About this project</strong> says how the real thing
            works, what you will program, what you need (no robot to start: every level runs in 3D),
            and has a part for parents and teachers.
          </li>
          <li>
            <strong>The video:</strong> the part for parents and teachers, on the project’s page and
            under each of its levels, links to the video on MatPilot’s YouTube channel. It opens in
            a new tab, outside MatPilot; the channel is made for teenagers and grown-ups. Nothing is
            played inside MatPilot. Until the video is out the link is greyed and says{' '}
            <strong>The video is coming</strong>; without the internet it says{' '}
            <strong>Needs the internet</strong>.
          </li>
          <li>
            <strong>The real robot:</strong> the last level of a project is a guide for the real
            robot. In projects 1 and 2, the real robot’s best gain is not the screen’s: try a few.
            In project 3, measure how far off your own robot is after 1 metre, then put it right
            with a line of tape. In project 4, set out an aisle with tape and boxes, and see where
            your robot puts the shelf with its floor code and without it. In project 5 you play
            robot B: a red paper card under your robot’s colour sensor means “robot B is crossing”,
            and a green one slid on top means “clear”. In project 6, tape a pen to the robot’s back
            and let it draw where it has been, once by chance and once row by row. In project 7, set
            out the room with paper, time three orders with a stopwatch, and see which one works
            most often.
          </li>
        </ul>
      </section>

      <section className="doc-section" aria-labelledby="own-title">
        <h2 id="own-title">Make your own level</h2>
        <p>
          Make a problem for a friend to solve, and share it. At the top of the Learn page, press{' '}
          <strong>
            <Icon name="plus" /> Make a level
          </strong>
          . The levels you made or loaded are at the end of the page, under{' '}
          <strong>Your levels</strong>; the link beside the button goes there. Or start from a level
          of the course: open it and press{' '}
          <strong>
            <Icon name="pencil" /> Make your own version of this level
          </strong>
          , which copies its mat (every version of it), goals, blocks and words for you to change.
        </p>
        <Shot
          name="learn-maker"
          alt="The level maker: two versions of the mat above it; a mat with the robot, a block, a black line, a parcel, a flower bed and the Green house, which is chosen, with its name, colour and numbers beside it."
          marks={[
            {
              at: 'versions',
              label: 'The versions of the mat. A program must pass every one.',
            },
            { at: 'add', label: 'Add a coloured zone, a black line, a parcel or a block.' },
            {
              at: 'piece',
              label:
                'Press a piece to choose it and drag it. Drag a zone’s corner to size it, a line’s points to bend it, and the small circle in front of the robot to turn it.',
            },
            {
              at: 'tabs',
              label: 'The mat’s pieces, the goals, the blocks the level gives, and its words.',
            },
            { at: 'fields', label: 'The chosen piece’s numbers, in millimetres.' },
            { at: 'try', label: 'Play the level yourself, to show it can be done.' },
          ]}
        />

        <ol className="doc-numbered">
          <li>
            <strong>Mat:</strong> add zones, lines, parcels and blocks, and put the robot where it
            starts. Pieces move in steps of 10 mm; the arrow keys move the chosen one too. Every
            number can be typed, in millimetres from the mat’s bottom-left corner, and the mat can
            be any size from 300 mm to a WRO table. A small parcel (32 mm) is one the claw can
            carry; a big one (60 mm) is for pushing. Name a zone “… house”, “flower bed”, “park” or
            “city block” and the 3D view puts a little house, flowers, trees or a building there. A
            zone can be <strong>not drawn on the mat</strong>: a place a goal checks, such as just
            before a line, shown dashed.
          </li>
          <li>
            <strong>+ Another version of the mat</strong> copies the mat you see, for you to change:
            move a card, a line or a block. A program must pass every version, so it has to look,
            not guess. A level can have up to 4 versions. Each has its own name, robot start and
            goals, chosen in the row above the mat. The mat’s size, grid and walls are the same on
            all of them.
          </li>
          <li>
            <strong>Goals:</strong> what a run must do to pass: stop in a zone, keep off one, pass
            over one, get a parcel into one (or the whole parcel inside it, or off it), leave a
            parcel where it is, carry a parcel with the claw, never bump into anything, end facing a
            way, or use a kind of block. A goal can have <strong>Points</strong> too, for a score
            sheet as the competition tables have: a job’s, a bonus’s (they always count), or
            parking’s (only after a job has scored). The result then shows the score.
          </li>
          <li>
            <strong>Blocks:</strong> the blocks the level gives. Fewer blocks make it harder.
          </li>
          <li>
            <strong>Words:</strong> its title and kind (Build it, Fix the bug, Challenge, Predict or
            With the real robot), the story, the goal in a sentence, up to three hints, the time
            limit, and, if you like, who made it.
          </li>
          <li>
            <strong>Blocks of your own:</strong> tick them in the Blocks tab and name them
            (go_round, say). Each name gives the level a block that runs it, and an empty “define”
            block. Fill it in ▶ Try it, or leave it for the players to fill, and keep it with{' '}
            <strong>Use these blocks as the starting program</strong>.
          </li>
          <li>
            <strong>The controller:</strong> tick its blocks in the Blocks tab, and the level is
            driven by a recording, as unit 8’s levels are. In ▶ Try it, plug an Xbox controller into
            the computer, press{' '}
            <strong>
              <Icon name="controller" /> Record my own drive
            </strong>
            , drive, and press <strong>Use this recording for the level</strong>. Every player’s
            program is then driven by your drive.
          </li>
          <li>
            <strong>With the real robot:</strong> a guide, as unit 0’s. Write up to 12 steps, each
            with a link to one of MatPilot’s pages if you like. It has no mat, goals or blocks:
            players pass it by ticking every step.
          </li>
          <li>
            <strong>Predict:</strong> players are given a program and say where the robot will stop
            before they run it. Make the program in ▶ Try it and press{' '}
            <strong>Use these blocks as the starting program</strong>. Then, in the Goals tab, write
            the question, tick 2 to 4 zones to choose from, and choose the right answer. The answer
            is a goal too: the robot must stop in it.
          </li>
          <li>
            <strong>▶ Try it</strong> plays the level. Pass it to show it can be done: the number of
            blocks you pass with becomes its three stars, and a pass with fewer blocks lowers it.
            Change the mat, the goals, the blocks or the time, and it must be tried again. For a Fix
            the bug level, make the program with its mistake here and press{' '}
            <strong>Use these blocks as the starting program</strong>.
          </li>
          <li>
            <strong>Save…</strong> keeps the level as a file on this computer (
            <code>.matpilot-level.json</code>), or in your team’s GitHub folder, beside your
            programs (see <Link href="/docs/grown-ups#github-title">For grown-ups</Link> for setting
            GitHub up). On the Learn page, <strong>Load a level…</strong> opens one from a file or
            from GitHub, to play or to change. A level someone else made can be changed:{' '}
            <strong>Make a copy</strong> first, to keep theirs as it is.
          </li>
        </ol>
        <p>
          <strong>Share</strong> sends a level you have passed yourself to a friend: as a QR code to
          scan, or as a link. The friend sees its mat and its goal, presses <strong>Play it</strong>
          , and has it in their own browser. The level is in the link itself, your solution too,
          packed so that nobody reads it by looking; nothing is uploaded. Anybody with the link can
          play it, and changes you make later need a new link.
        </p>
        <p>
          A friend whose computer has no camera uses the link. Before opening it, from a message or
          a camera, look how it starts: a real one starts with{' '}
          <strong>https://matpilot.org/</strong>, slash included, and playing a level never asks for
          a password. If the start is different, or you do not know who sent it, ask a grown-up.
        </p>
        <p>
          Levels you make stay in this browser, up to 50, as you make them. A file you load is
          checked first: a level that is not whole, or that offers a block MatPilot does not know,
          is not opened. When it says its maker solved it, MatPilot runs its maker’s program on
          every version of the mat before it believes it; if the program does not pass, the level
          opens as not solved yet. A name in <strong>Made by</strong> goes with the file, so leave
          it empty to keep a name private.
        </p>
      </section>

      <section className="doc-section" aria-labelledby="robot-title">
        <h2 id="robot-title">The robot</h2>
        <p>
          The levels use MatPilot’s example claw robot: two large motors on 56 mm wheels (left wheel
          on port B, right wheel on A), a medium motor for the claw on E, and two colour sensors
          looking down on D (left) and C (right). You can build it from its building guide: print{' '}
          <a href="/vendor/learn/claw-bot-build-guide.pdf" target="_blank" rel="noopener">
            claw-bot-build-guide.pdf
          </a>{' '}
          and follow it step by step (level 0-2 links to it too). Its LEGO® model,{' '}
          <code>claw-bot.ldr</code>, opens in BrickLink Studio to see it in 3D (see{' '}
          <Link href="/docs/robots">Robots</Link>). A program from a level is an ordinary MatPilot
          program, so the same blocks run on the real robot from the Blocks page.
        </p>
      </section>
      <DocsNext from="/docs/learn" />
    </>
  );
}
