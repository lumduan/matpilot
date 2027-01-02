# ADR 0022: Learn, a course of levels from code.org's basics to a WRO mission

- Status: **Accepted** 2026-12-03. The maintainer's child learns block coding on code.org.
  The maintainer asked for a plan to carry that on in MatPilot, step by step and level by level
  as code.org teaches. The aim: be ready for WRO RoboMission next year. They chose every
  recommended option (D1–D6 below) and said to start building at once, from easy levels to hard,
  telling them as each level is ready so they can review as it grows.
- Date: 2026-12-03
- Builds on:
  - [ADR 0010](0010-simple-blocks.md), the simple blocks a level gives;
  - [ADR 0016](0016-robots-and-mats.md), running a program on a mat;
  - [ADR 0020](0020-physics-on-the-mat.md), parcels that are pushed, the claw, the run in 3D;
  - [ADR 0017](0017-lego-part-builder.md), the robot from its LEGO model.
- Extended by:
  - [ADR 0023](0023-make-your-own-level.md), levels made on the page (2026-12-04);
  - [ADR 0028](0028-step-through-a-run.md), Step by step on a level (2026-12-08);
  - [ADR 0029](0029-languages.md), the levels' words in Thai too (2026-12-12);
  - [ADR 0031](0031-learners-and-keeping-work.md), Start at 1-1 and learners (2026-12-14);
  - [ADR 0033](0033-projects-in-learn.md), Projects, counted apart from the course (2026-12-16);
  - Watch how to pass (2026-12-17, PRs #270 and #272; `src/lib/learn/watch.ts`), in no ADR;
    ➡️ recorded here since 2026-12-21:
    [Watch how to pass, as built](#watch-how-to-pass-as-built-2026-12-17);
  - [ADR 0030](0030-lesson-videos.md), a lesson clip on each unit's row of the map (2026-12-18);
  - [ADR 0039](0039-ai-on-the-device.md), the Thinking helper under the hints of seven levels of unit
    1, and the learner's own reason why a program works (2026-12-24, step 26a).

## Context

In the maintainer's words: "ทุกอย่างทำเป็น step by step แบบที่ code.org สอนเป็น level เมื่อเค้า
ทำจบทุก step หุ่นก็จะสามารถทำงานได้ใน mat นั้นอย่างใดอย่างนึงเช่น เดินไปจับของไปวาง" ("everything
step by step, in levels as code.org teaches; when they finish every step, the robot can do a job
on the mat, such as going to grab something and put it down"). The simulation shows the run in
three.js, and the same program can be uploaded to the real hub later.

Their first idea was to clone MatPilot into a second project. The proposal of 2026-12-03 compared
three options:

- A: a clone;
- B: a Learn part of MatPilot;
- C: the same repository, published as a second site.

On B they answered "เห็นด้วยตามที่แนะนำ" ("agreed, as recommended") and "ทำใน repo เดียวกัน"
("do it in the same repo").

They also asked for an emphasis on code through problem solving, "เช่น มีกล่องต้องไปส่งยังพื้น
ต่างๆ" ("for example boxes that must be delivered to different areas"), and on the 3D view:
"เด็กๆ ชอบดูหุ่นเป็น 3d แบบ treejs render มาด้วย เค้าบอกสวยดี" ("kids like watching the robot in
3D, rendered with three.js; they say it is beautiful").

## Decisions

- **D1. A Learn part of MatPilot, in the same repository** (option B).
  - Every fix to the simulation, the physics, the blocks and the hub connection reaches the course
    at once.
  - A program made in a level is an ordinary MatPilot program: the same blocks, the same Python,
    the same Run on the hub.
  - The pages are `/learn` (the map) and `/learn/<level>` (one level). They are full-window pages
    like Blocks, Robots and Mats, and the top bar has Learn between Mats and Docs.
- **D2. English.** "ใช้ภาษาอังกฤษได้ เพราะ code.org ก็เป็นอังกฤษเหมือนกันอยู่แล้ว" ("English is
  fine, because code.org is in English too"). The levels' words follow MatPilot's English rule.
  ➡️ **Extended 2026-12-12 by [ADR 0029](0029-languages.md):** the site is in English and Thai;
  every level's words have a Thai twin (`src/lib/learn/texts/th/`), English stays their source,
  and the blocks start in English in every language.
- **D3. WRO RoboMission Elementary** is the category the course leads to ("Elementary"). The
  last unit's mission will be in its style. The 2026 Elementary rules check (`src/lib/robots/rules.ts`)
  will be used there, and 2027's when they are published.
  **Decided 2026-12-21 (delegated by the maintainer):** the plan to use the rules check
  (`rules.ts`) in Learn is dropped; it stays where it is used, the Robots page's rules checks and
  a mat's rules profile on the Mats page (its run time) — it checks a robot's size, weight and
  motors, and in Learn the robot is the fixed course robot, so a level would always get the same
  answer, while the WRO style is already in the levels' own goals and time limits and in unit 13's
  score sheets. A 2027 profile is added to `rules.ts` when the 2027 rules are published.
- **D4. A clickable mockup** ("ทำมาก็ดี", "good to have"), built beside the real pages for the
  maintainer to review on a phone. It is not a gate: the build goes ahead at the same time.
- **D5. The course robot is the example claw robot** (`src/lib/ldraw/fixtures/claw-bot.ldr`): "ทำ
  เป็นตัวอย่าง" ("make it the example").
  - It has the ports the levels' blocks name: left wheel B, right wheel A, claw E, colour sensors
    D (left) and C (right).
    ➡️ **Amended 2026-12-23 (the maintainer's decision, after building the robot): the left colour
    sensor is D and the right one C**, which were the other way round. The hub sits on this robot
    with its B, D and F ports on the robot's left and A, C and E on its right, so now every device
    is plugged in on its own side: the left wheel B, the left colour sensor D and the distance
    sensor F on the left; the right wheel A, the right colour sensor C and the claw E on the
    right. A child looking down at the robot can tell each port from where the device is, and no
    cable crosses the hub. The letters had been given in order (C, D) with no other reason.
    - The levels, their words in both languages, the projects' and the Docs follow. A level's
      robot, mat, solution and best number of blocks are the same.
    - **A child's programs carry over.** One kept from before (this browser's progress and made
      levels, a progress, level or backup file) is changed over once as it is read: its colour
      sensors' C and D change places, so each block keeps its sensor. A program kept since says so
      in itself (`robotPorts: 2`, `src/lib/learn/old-ports.ts`). Progress and backup files are now
      version 2, and a level file with a colour sensor in its program version 8, because a page
      from before would run them on the other sensor; older files still open.
    - **What cannot be changed over:** words a maker typed in a made level ("until C sees red"),
      and a robot already wired the old way: swap its two colour sensors' plugs at the hub.
    - Programs on the Blocks page keep their ports: each has its own robot's copy, with that
      robot's ports (ADR 0016).
    - Without a robot, the two-sensor blocks start with D on the left and C on the right
      (`leftFirst` in `src/lib/blocks/simple-toolbox.ts`).
  - It is balanced, pinned, and has build steps, so a child who builds it from Studio has the
    levels' robot. ➡️ Rebuilt from the SPIKE Prime set's parts on 2026-12-17, with a printable
    building guide; its ports are unchanged (ADR 0020, "The example robot from the SPIKE Prime
    set").
  - The site serves the same file at `/vendor/learn/claw-bot.ldr` (copied by
    `scripts/vendor-assets.mjs`). The course and the tests read one file. ➡️ Since 2026-12-23
    (a review of 2026-12-14, P1) a level's page reads each course robot from one file made of it
    when the site is built, `/vendor/learn/claw-bot.pack.json`: the model, its own parts' sizes
    and its 3D drawing already packed (`src/lib/learn/robot-pack.ts`, `scripts/robot-packs.mjs`).
    Before, the page asked for the model, every part's size, and 262 LDraw part files one by one.
    It is the same robot and the same drawing, which `robot-pack.test.ts` checks; when the one
    file does not load, the page goes file by file as before. The `.ldr` files stay where they
    were, to download, and so does the parts library, for every other model.
- **D6. Problem solving, deliveries, and the 3D view.**
  - Levels are small problems in Parcel Town: reach a house, back into the garage, push a parcel
    home, go round a flower bed, fix a wrong turn, say where a program will stop.
  - The run shows in 3D by default (the Mats page's 3D view, ADR 0020 13b), with the robot drawn
    from its LEGO model.
  - In a level the view shows the whole mat, with soft shadows and each parcel in its colour.
    Parcel Town gets little models for the look only, which nothing meets
    (`src/lib/learn/town-props.ts`, added 2026-12-03): a house beside each house zone, never on
    it, where the robot stops; flowers in a flower bed; trees in a park; a building on a city
    block. Found while building unit 8: a house stood above its zone, so a robot driving down
    into a house below the street drove through it in 3D. Since then the house stands on the
    side of its zone away from the robot's start, and `levels.test.ts` checks that no solution
    drives through a house.
  - Three cameras, from the mockup: the whole mat, from above, and following the robot from
    behind (`CameraView`, added 2026-12-03).
  - A ruler, asked for by the maintainer on 2026-12-03 ("ควรจะมีเครื่องมือ เช่นไม้บรรทัดช่วยวัด
    … จะได้ลองวัดแล้วใส่ค่าถูก ไม่ต้องลองผิดถูก", "there should be a tool such as a ruler to
    measure with, so he can measure and type the right value instead of trial and error"):
    📏 Measure, then a tap on the mat for each end. An end near the robot's middle, a zone's
    middle or a parcel snaps to it; any other to 5 mm. It says, for example, "450 mm from the
    robot's middle to the middle of the Green house". The maintainer then asked for the angle too,
    as the Mats page's ruler shows it: the line's direction on the mat ("at 52° on the mat"), and
    from the robot's middle the turn to face it in the blocks' words ("the robot turns left
    52°").

## How a level works

- **Data, not code.** A level (`src/lib/learn/level.ts`) is:
  - a story, a goal and a mat (`scene.ts`): coloured zones, black roads, parcels and fixed blocks,
    drawn from shapes;
  - where the robot starts;
  - the blocks it offers, which the editor shows always open at the side;
  - the program it starts with (for a "fix" or "predict" level);
  - its goals, its best number of blocks, hints shown one at a time, and a solution.
- **Its kinds.** build, fix (the program has a mistake), predict (choose where the robot will
  stop, then run it), and challenge.
- **A trial, 2026-12-24: judge** (ADR 0033, “A trial without a video”): an AI's answer to read and
  judge before Run.
- **Versions of the mat (added with unit 3).** A level may have more than one version of its
  mat, each with its own goals: the red line nearer or further, the card blue or green. The
  program runs on every version and passes only when it passes them all, as a WRO mat changes
  from run to run. The page shows a button for each version, marked ✓ or ✗ after a run.
  - A program that guesses (a fixed distance, a fixed turn) passes one and fails another. Each
    such level carries a "blind" program that shows this, and the tests check it.
  - A zone can be hidden: a place a goal checks, such as "just before the red line", that is not a
    colour on the mat.
- **The mat.** The same shapes make the picture the colour sensor reads, at 1 pixel per mm, and
  the 3D view's picture, at 2 pixels per mm with the zones' names. So what the child sees is what
  the robot finds.
- **Checked by the simulation** (`check.ts`). The run is made with physics on, and the result is
  read for the goals:
  - robot-in: the robot's middle ends in a zone;
  - robot-inside: the whole robot ends inside a zone;
  - avoid: no part of the robot ever crosses a zone;
  - visit: the robot's middle passes over a zone on its way (a flag), so a loop has to drive the
    whole path (added with unit 2);
  - parcel-in: a parcel ends in a zone;
  - no-bump: the robot touches no block and no wall;
  - uses: the program uses a kind of block;
  - facing: the robot ends facing a given way.

  Each goal says in words what happened: "The robot stopped 12 cm from the Green house."

- **Stars**, as code.org gives them. Three stars at the level's best number of blocks or fewer,
  two up to two more, and one otherwise. Only the blocks that run count: those under "when the
  program starts".
- **Progress stays in this browser** (`progress.ts`, `localStorage`). It holds the best stars and
  each level's last program. There is no account, nothing is sent anywhere, and nothing is locked:
  the map marks the next level to do. ➡️ Since 2026-12-14 it is kept per learner, several on one
  computer, with the level last played, and Start begins at 1-1
  ([ADR 0031](0031-learners-and-keeping-work.md) D1, D4).
- **The map shows each level as a picture** (operator, 2026-12-03: "อยากให้มี รูป thumbnail เล็กๆ
  ในกรอบสี่เหลี่ยม … รูปควรสื่อให้รู้ถึงเนื้อหาในบทเรียน … เอาเป็นรูปหุ่นจริงเลย render ออกมาจาก 3d
  เลย"; "small thumbnails in a square frame … the picture should say what the level is about …
  the real robot, rendered from the 3D view"). The picture is the level's own 3D view as it opens:
  the claw robot on the level's mat, with its houses, parcels, lines and walls. The number, name
  and stars are under the frame, and the frame's colour says passed, next or to do. On the picture
  are the idea the level teaches, from its solution's blocks (`idea.ts`: "repeat", "if / else",
  "claw" …), the kind of level when it is not a plain build (fix the bug, predict, challenge, real
  robot), and how many versions its mat has. The pictures are files in `public/learn-thumbs/`,
  taken by `scripts/docs-pictures/docs_pictures.py --thumbs-only`; `idea.test.ts` fails when a
  level has none, so a new level, or a change to a level's mat or the course robot, means
  retaking them.
- **Every level is shown to work.** `src/lib/learn/levels.test.ts` makes each level's solution
  into Python with the Blocks page's generator, and runs it with the course robot on the level's
  mat (MicroPython in Node, physics on). It checks that the solution passes in its best number of
  blocks or fewer, using only the level's blocks.
  - A fix level's starting program must not pass.
  - A predict level's answer must be where the robot really stops.

## The units

| #   | Unit                   | What it teaches                                                                                                                                                        |
| --- | ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0   | Build your robot       | Build the claw robot from its steps; ports. ➡️ Optional since 2026-12-14 ([ADR 0031](0031-learners-and-keeping-work.md) D1)                                            |
| 1   | First moves            | Millimetres and degrees, pushing a parcel, a fix, a prediction                                                                                                         |
| 2   | Loops                  | Repeat: squares, zigzags, rounds                                                                                                                                       |
| 3   | Sensors and decisions  | Colours and walls; if and else; wait until                                                                                                                             |
| 4   | Lines                  | Follow a road; find your place on a line                                                                                                                               |
| 5   | Your own blocks        | Functions and tabs                                                                                                                                                     |
| 6   | Variables              | Count, remember, choose from what was seen (WRO's random colours)                                                                                                      |
| 7   | The claw               | Grab, carry, put down                                                                                                                                                  |
| 8   | The controller         | Drive with the Xbox controller (fun and testing; RoboMission is not driven by hand)                                                                                    |
| 9   | Make it sure           | Starting areas, time, resets, nine runs in ten                                                                                                                         |
| 10  | The mission            | A WRO RoboMission Elementary style mission                                                                                                                             |
| 11  | Blocks with inputs     | A block of your own that takes a number: one block for a job of any size (added 2026-12-04)                                                                            |
| 12  | The parking sensor     | A distance sensor at the back, as cars have: back up until the wall is close (added 2026-12-05)                                                                        |
| 13  | Competition tables     | WRO-style tables with a score sheet and a time limit (described below; added 2026-12-05)                                                                               |
| 14  | Two things at once     | Built 2026-12-07, 7 levels: one robot doing two things at once ([ADR 0025](0025-tasks.md), step 15d); 132 levels in 15 units                                           |
| 15  | Two robots, one team   | Built 2026-12-07, 7 levels: two robots, each with its own program, and messages between them ([ADR 0026](0026-two-robots.md)); 139 levels in 16 units                  |
| 16  | When something happens | Built 2026-12-07, 4 levels: the "when" block, which reacts while the program does its job ([ADR 0025](0025-tasks.md), step 15c); 143 levels in 17 units                |
| 17  | Know where you are     | Built 2026-12-09, 5 levels: places by their x and y, keeping count, a black line that puts it right ([ADR 0027](0027-navigation.md), step 17d); 148 levels in 18 units |

➡️ 180 levels in 18 units since 2026-12-12 (see "Bonus levels in every unit" below);
`src/lib/learn/course.ts` holds the units, and `readme-numbers.test.ts` keeps the README's counts
equal to it. The projects' levels are counted apart ([ADR 0033](0033-projects-in-learn.md)).

Unit 1 was built first (7 levels), then unit 2 the same day (5 levels: round the block, up the
stairs, a loop to fix, a loop to predict, and a loop inside a loop), then unit 3 (5 levels: drive
until red, blue or green at a card, little steps until yellow, a question to fix, a decision to
predict). The course robot has two colour sensors and no distance or touch sensor, so unit 3 is
about colours. Then unit 4 (5 levels: follow a bending road between the two sensors to a line
across it, follow one edge for a distance, line up on a line to drive straight into a narrow
garage, a follower with its sensors swapped to fix, and a side road taken at a crossing). On line
levels the houses stand beside the roads and the place to stop is a hidden zone: a coloured zone
under a road looks like a line to the sensors (a green house stopped the first follower early).
Then unit 5 (4 levels: fill in a block of your own used twice, fix one mistake that is in every
use, a block of your own inside a loop, predict a program that uses one). A level can start with
blocks of your own ("define" blocks); their blocks count towards the stars, as part of the
program. Then unit 6 (2 levels: remember a card's colour in a variable after driving away from
it, and a spiral whose sides grow by "change side by 100") and unit 7 (3 levels: grab a parcel
with the claw, carry it home and let it go; a program that lets go too soon; sort a parcel by
the card it stands on). A level can start with variables, and a new goal, carried, checks that
the claw took hold of a parcel and let it go. ➡️ Since 2026-12-17 it also checks that the parcel
went at least 50 mm while held: the SPIKE Prime set's open fingers sweep a parcel along, so a
claw that let go at once passed (ADR 0020, "The example robot from the SPIKE Prime set").

Then unit 10's first mission, "Parcel day": two parcels on cards along a street, each sent by
its card's colour (which changes from run to run) to the house above or below it, then home to
the start area, within WRO's two minutes. Its solution uses a block of your own, "deliver"
(grab, read, carry, let go, come back), twice: 20 blocks.

Then unit 9, Make it sure (4 levels), and unit 0, Build your robot (3 guides), the same day.

- Unit 9's versions of the mat change only where the robot is put down: straight, turned 6°
  left or right, 3 cm back or 4 cm on, as a robot is put down by hand on competition day. A
  program of fixed moves passes one; one that lines up on a line, squares up on the wall or
  drives until it sees the line passes them all. The run's "how sure" spread (ADR 0016) could
  not be used: it replays a path without running the program again, so it cannot show a program
  correcting itself.
- Unit 0's levels are guides: steps to do with the real set (find the parts, build it from
  Studio's steps with `claw-bot.ldr`, plug each cable into its port, put Pybricks on the hub),
  ticked off one by one beside the robot in 3D. They have no blocks, and pass when every step is
  ticked.

A second batch the same day brought the course to 44 levels: a hexagon (repeat 6 times, turn
60°), the second red line (drive off the first before looking again), counting blue cards on the
way to decide where to go (three versions of the mat: one, two or three blue cards), how far a
growing "side" goes (predict), and a parcel carried round a flower bed.

Then unit 8, The controller (5 levels, 2026-12-03), with the controller as a **driver's
recording**: the operator chose "ทำแบบเล่นปุ่มที่บันทึกไว้ในด่านก่อน" ("do it with recorded button
presses first"), before a live controller.

- A level can carry a recording (`controller`, `src/lib/controller/tape.ts`): what the driver
  does with the sticks, triggers and buttons, moment by moment, each moment held until the next,
  counted from when the program connects the controller. The simulation's `XboxController` plays
  it back, in the ranges Pybricks gives (`src/lib/sim/pybricks.ts`; the citations are in
  `src/lib/blocks/pybricks.ts`). Every recording starts with the controller connecting, then a
  pause: the program's two beeps take 200 ms, and a move during them would be cut short. Each
  ends with Menu, which ends the program (ADR 0012).
- The level page shows the recording beside the story. While the run plays back, it marks the
  moment the program is reading, and draws the controller as the program reads it then (the
  Blocks page's controller drawing, ADR 0012), its sticks pushed and its buttons lit.
- The levels: drive with one stick, and see that a controller block reads the controller only
  when it runs, so it goes in "repeat forever"; a tank driver's recording with a one-stick
  program to fix; a racing-style program to predict (steering with no trigger turns on the
  spot); the claw on A and B, with both blocks in one loop; and a driver who uses the bumpers,
  so the claw's buttons must change.
- The recordings' times come from the course robot's speeds at full stick, measured in the
  simulation: about 195 mm/s straight and 167°/s turning.
- Still to come: a live controller (the browser's Gamepad API, and a run worked out as it
  goes rather than first and then played back), and making a recording of your own.
  ➡️ A recording of your own was built on 2026-12-04 (night): see 🎮 Record my own drive below.
  A live controller is still to come.

A third batch the same night (52 levels): two more missions and a counting level.

- **Three ways** (unit 10): one parcel on a card of three colours, and a house for each, so the
  program asks twice ("if … else …" inside the "else" of another). A program that asks only
  "blue or not" fails the red card.
- **Fetch it from the farm** (unit 10): follow a road that bends in a different place from run
  to run out to a line, grab the parcel just past it, turn round and follow the road back to a
  line behind the start. Found while building it: the open claw leaves only about 4 mm on each
  side of a 32 mm parcel, and a robot following a road arrives 3 to 4 mm to one side, so a
  finger sometimes knocked the parcel away (one road in four). Opening the claw wide before
  setting off made every road work, so the level teaches it: the story warns, and the solution
  opens the claw first (6 blocks).
- **The third line** (unit 6): count black lines across the street with a variable in "repeat
  until lines = 3", driving a little on after each so the next look does not count the same
  line; the lines move from run to run, so measuring fails.

A fourth batch the same night (55 levels):

- **Follow the signs** (unit 3): blue signs on the ground mean "turn left", a red line "stop", and
  there are one or two signs. A loop that looks before every small step passes both; the fixed
  "until blue, turn, until red" passes only one.
- **The second side road** (unit 4): count crossings with "repeat 2 times: follow until a
  crossing, drive 30 mm on", then turn onto the side road. The side roads move between versions.
- **Three parcels, one job** (unit 7, after the claw and blocks of your own): three parcels along the street, each up into a warehouse
  bay, with "deliver" inside "repeat 3 times". Found while building it:
  - opening the claw by a fixed amount ("run for 40 °") leaves it in a different place on each
    trip, because it closes until it holds, a little differently each time; by the third parcel
    the fingers knocked it away. So MatPilot has a new block, "motor … go to position … °"
    (ADR 0010, amendment of 2026-12-03), and the level opens the claw by going back to 0;
  - the claw grips a parcel 76 to 86 mm ahead of the wheels (measured in the simulation, driving
    straight). At 80 mm, where the claw levels put it, the claw's back just touches the parcel.
    A parcel already woken by an earlier grab was pushed about 5 mm, so this level stands its
    parcels 82 mm ahead. The other claw levels keep 80 mm and pass.
- Zones side by side named "house" put a house model on the next zone, where the robot drives:
  the warehouse's zones are "bays", without models.

A fifth batch the same night (60 levels):

- **Straight there** (unit 1): the house is on a slant; 📏 Measure gives the distance and the turn
  (541 mm, left 34°). The level is there to use the ruler.
- **Draw a star** (unit 2): "repeat 5 times: move 300 mm, turn left 144°", past the star's four
  flags and back; the hint works out 720 ÷ 5.
- **Let the road straighten you** (unit 9): the robot put down turned 8° left or right; following
  the road brings it straight into a narrow garage, a fixed drive does not.
- **The racing driver** (unit 8): a recording driven with the triggers and the claw on the
  bumpers; the child reads it and sets both blocks.
- **Busy day** (unit 10): two parcels on cards of three colours (three versions of the mat), a
  block of your own with "if … else if … else" inside, the claw opened with "go to position 0",
  then home within two minutes: 28 blocks.
- The map says how many levels of each unit are passed ("3 of 7", ✓ when all are).

A sixth batch the same night (64 levels), with more levels to fix and to predict:

- **Knock on every door** (unit 5): a block of your own up to a door and back, in a loop.
- **Counted wrong** (unit 6, fix): the line counter starts at 1, so the robot stops one line early.
- **Where does the follower stop?** (unit 4, predict): at the first crossing, not at the line at
  the end. Its choices are grey places on the road: the follower takes a line to be darker than
  half-way, and grey reflects about two thirds, so grey is safe under a road.
- **The bug in the mission** (unit 10, fix): Three ways with one wrong turn, which shows only on
  the green card.

A read-only review of every level's words against its own data the same night (by a separate
agent) found ten things, all fixed: a hint that said to drive further where the parcel needs less
(1-4), "five flags" where the star has four (2-7), hints naming blocks by words they do not show
(the move block's arrow, "open the claw"), places named that the mat does not draw (a bakery, a
shop), "until both see a line" for "… a crossing line", and 5 cm where 8° over 400 mm is about
6 cm. Every last hint matched its solution, and every prediction's answer was right.

Found while building unit 7: in the simulation, a parcel the claw's back touches while the robot
drives slides on about 4 cm, out of the fingers' reach, and then the claw turns without ever
stalling. So the claw levels place the parcel where a 250 mm drive stops 4 mm short of it, and a
hint says to stop before the claw touches it. Whether a real parcel slides as far is not known. The others follow, easy to
hard. The map shows a unit with no levels yet as coming.

## The level page: its Python, and the real robot (2026-12-03, night)

Added while the maintainer was away ("เรื่องไหนที่คิดว่าปรับปรุงแล้วดีขึ้น ทำได้เลย", "do whatever you
think makes it better"), for review:

- **🐍 Python** shows the Python the blocks make, beside the blocks (under them on a phone, and
  since 2027-01-01 in any window under 80rem wide), as
  they change: the step from blocks to text, as code.org's "show code" does. It is the same
  Python the Blocks page makes, read-only here. ➡️ Editable since 2026-12-08, within the
  level's blocks: see
  [below](#the-level-page-robot-to-start-an-exact-turn-and-editing-its-python-2026-12-08).
- **🤖 On the real robot** hands the program to the Blocks page, which connects to the hub (D1 says
  a level's program is an ordinary MatPilot program; until now there was no way to take it
  there). The hand-over is an ordinary program file with the course robot
  (`src/lib/learn/to-blocks.ts`), kept in this browser. The Blocks page offers it ("From Learn:
  …", Open it or Dismiss); opening it replaces the program open there, and its Undo brings that
  back.

**The real-robot guides at the end of their units** (2026-12-04, night): levels added after the
guides had put them in the middle of units 3, 4, 7 and 8; each guide is now its unit's last level
(3-9, 4-9, 7-8, 8-8), so the numbers below are the new ones. Progress is kept by each level's id,
so nothing a child has passed is lost.

**Right on the spot** (7-7, 2026-12-04 night; 83 levels): the parcel goes on a 60 mm X, at a
distance that is not round; 📏 Measure from the parcel to the X gives it (228 mm). WRO pieces often
go on a small mark, not just into a big area.

**And three more** (2026-12-04, night; 82 levels): 3-8 The right-hand sensor (a card only D
drives over: choose the sensor in the block; a fourth review moved the card to be centred under
D, 16 mm inside each edge, where at first D ran along its edge with no margin), 5-7 Predict the corners (a block of your own used
three times) and 7-6 Forgot to let go (fix: the claw never opens, so the parcel comes back).

**Three more levels** (2026-12-04, night; 79 levels): 8-7 Outside the loop (fix: the claw's block
before "repeat forever" reads the buttons once), 6-7 The first card (two cards on the street:
remember the first, whatever the second says) and 4-8 Follow, then read (follow to the road's end,
drive onto a card past the line, and let its colour decide).

**A third review of the guides** (2026-12-04, night), by a separate read-only agent:

- A guide's page has no 🧰 Set it up for real and no 🤖 On the real robot (they are on the
  levels' pages), so every guide's step now names the level whose page to use ("On 4-1's page,
  …").
- A 2 × 2 LEGO brick is 16 mm wide, not the parcel's 32 mm: the guides now say two 2 × 4 bricks
  side by side, four layers high.
- On the real robot the claw must be opened by hand before a run: "run until it stalls" closes
  it from wherever it is, and Busy day sets the claw's position to 0 where it starts, so a claw
  left closed would never open.

**The run's time** (2026-12-04, night): a passed level with its own time limit (the missions'
two minutes, as at WRO) says how long the run took: "The run took 41 s of the 120 s allowed",
for the slowest version of the mat (`check.ts` `timeWords`).

**Replay speed** (2026-12-04, night): after a run, ½×, 1× or 2× sets how fast it plays back, to
watch a turn or a grab closely.

**The first solid blocks, and a star to fix** (2026-12-04, night; 74 levels): 10-6 Road works is the
first level with a solid object (a barrier the robot must go round, the `no-bump` goal): the claw
robot is wide and its parcel swings when it turns, so the way round needs room. 2-8 Fix the star:
five turns of 72° are once round (a pentagon), a star needs 144°. And 10-7, the mission for real
(see the real robot below). ➡️ It is 10-10 since 2026-12-04 (second night), when three levels
came before it, so the guide stays its unit's last.)

**🏅 Certificates** (2026-12-04, night): when every level of a unit is passed, the map offers its
certificate: the child's name (typed on it, kept in this browser only, `matpilot.learn.name.v1`),
the unit, its stars, the date and the unit's levels, with Print. Printing prints only the
certificate. ➡️ Since 2026-12-14 the name is the learner's, and typing it renames the learner
([ADR 0031](0031-learners-and-keeping-work.md) D4).

**Two more levels and the claw's words** (2026-12-04, night; 67 levels):

- **A block that uses a block** (5-6): "stairs" is "repeat 3 times: step", and the program is
  stairs, across the landing, stairs.
- **The wall and the line** (9-6): put down anywhere along the bottom wall (and turned), squaring
  up gives the robot its place up the mat and a line across its way its place along it.
- When the claw misses a parcel, the result now says why, in words a child can act on
  (`check.ts`): the robot did not come close enough (and how far its wheels came), or it pushed
  the parcel away first (come at it straight), with where the parcel must be: between the open
  fingers, about 80 mm ahead of the wheels. Found while checking it: driving straight into a
  parcel pushes it against the claw's back, where the claw still grips it; a robot coming in at a
  slant knocks it aside with a finger.

**Your first real run** (1-9, a guide, 2026-12-04 night): after passing 1-1, set its mat up for
real, take the program to the Blocks page with 🤖 On the real robot, run it on the hub, and compare;
run it three times to see how sure it is (unit 9's question). 65 levels (before the two levels
above, which brought it to 67).

**🎮 Record my own drive** (2026-12-04, night), in every controller level, the step after the
drivers' recordings. Plug an Xbox controller into the computer (or pair it with the computer),
press a button on it, and after a count of three drive; Menu (☰) or Stop ends the recording.

- The page reads the controller every frame through the browser's Gamepad API
  (`src/hooks/useGamepad.ts`), in its standard layout. `src/lib/controller/recorder.ts` turns
  the readings into a recording (`tape.ts`): the sticks' y turned over and scaled to −100…100 as
  Pybricks gives them, small values taken as 0 as the hub's dead zone of 10 does, steps of 5, a
  moment only when the hands change. Before the first move it waits as the drivers' recordings
  do, and it ends with Menu, at two minutes at most.
- While recording, a quick preview moves a triangle on the level's mat, driven the way the
  child's program drives (one stick, two sticks or racing: `preview.ts`), at the measured speeds.
  It does not speed up, slow down or meet anything; it is there so the child can see where they
  are going.
- Run then plays the child's own recording to the program instead of the driver's, and the
  recording card says "Your own recording". "Use the driver's recording" goes back. The
  recording is not kept: it lasts until the page is left.
- Not yet: driving live, with the robot in 3D following at once (a run worked out as it goes).

**🧰 Set it up for real** (2026-12-04, night), under each level's goal (not on the guides, unit 0
and 1-9): the mat in words, to lay
it out on the floor for the real robot (`src/lib/learn/mat-sheet.ts`). It lists every coloured
area, line, parcel and block with its size and place in millimetres from the mat's bottom-left
corner, and where and which way to put the robot down, for the version of the mat shown. **Download
the mat picture** gives the mat at 4 pixels per mm, with its real size written into the PNG
(`png-density.ts`, a pHYs chunk), so printed at 100 % it comes out at the mat's size. Hidden zones,
which the goals check but the mat does not draw, are left out.

**Fourteen more levels, and unit 11** (2026-12-04, the second night; 97 levels in 12 units).
Each new level's solution, its starting program (fix levels) and its blind program (levels with
versions of the mat) run in `levels.test.ts`; the blind check, which runs twice as many runs, has
twice the time.

- Unit 5: 5-8 One step too many (a fix: the stairs block used four times, three are needed, with a
  fountain past the top) and 5-9 Two squares, one block (fill in "square", use it twice).
- Unit 6: 6-8 The spiral inward (a side that shrinks by 100 mm each time) and 6-9 Back where you
  started (count 20 mm steps to a red line at 600, 800 or 1000 mm, then take as many back; a fixed
  drive back fails the other versions).
- Unit 9, before its guide: 9-7 Into the corner (square up on two walls, then drive in; the robot
  put down turned) and 9-8 Line up, wherever you are (line up first, from three starting places).
- Unit 10, before its guide: 10-7 Three parcels (a 1600 mm street, three random cards), 10-8 Put
  down by hand (line up first, put down turned ±4°), and 10-9 Let it go (a fix: the claw opens 10°,
  not 40°, so it never lets go).
- Unit 11, Blocks with inputs: 11-1 One block, many heights (fill in "step (height)" for stairs of
  100, 200 and 150 mm), 11-2 Give it the numbers (use "square (side)" with 400 and 200), 11-3 The
  input nobody uses (a fix: "square" moves 200 whatever its input), 11-4 Where does zig go? (a
  prediction with inputs 100 and 300) and 11-5 Two inputs ("drive (distance, angle)"). It comes
  after the mission, so no unit's number changed.
- The guides 9-7 and 10-7 are now 9-9 and 10-10. ➡️ 9-9 became 9-11 on 2026-12-05 (two speed
  levels went before it).

**Unit 12, The parking sensor** (2026-12-05; 103 levels in 13 units). The operator asked for
levels with the distance or the touch sensor (they have one of each). The claw robot has no free
place for a sensor in front, so this unit's robot has a distance sensor at its back, looking
back, like a car's parking sensor, on port F (the one free port). ➡️ Superseded for the claw
robot as it is now (its claw rebuilt on 2026-12-17): it has a place in front, on the claw motor's
left side, which project 2's robot uses ([ADR 0033](0033-projects-in-learn.md), "As built:
project 2's robot", 2026-12-19). Unit 12 keeps its parking robot:

- **Its own robot, not the course's** (`Level.robot: 'parking'`; `course-robot.ts` has both).
  The sensor sticks out 31.6 mm behind the claw robot. On the course robot that would move every
  wall level's numbers (after squaring up, the middle is 92 mm from the wall), so the other units
  keep the claw robot, and only this unit's levels use the other.
- **Built as the claw robot plus one step** (`fixtures/claw-bot-parking.ldr`): two pins in the
  ball caster's outer holes, a 9-hole beam across the back on them, two pins in its second hole
  from each end, and the distance sensor on those. `parking-build.test.ts` checks, by the LDraw
  library's holes, that the beam and the sensor are each held on two pins, that the file is
  claw-bot.ldr line for line plus that step, and that the robot still stands on its wheels and
  ball (its weight stays ahead of the ball). A distance sensor tells MatPilot which way is the
  front, so this robot is read turned (the Robots page's "turned round").
- 12-1 Back up to the wall (start moving backward, wait until closer than 100 mm, stop), 12-2
  Little steps back (repeat until closer than 200 mm), 12-3 The wrong way (a fix: it drives
  forward, away from where the sensor looks), 12-4 Where will it park? (a prediction: the middle
  stops about 120 mm in front of the sensor), 12-5 Park, then turn in, and 12-6 A parking sensor
  for real (the guide: build the step, then check 33 in compatibility.md; ➡️ 12-8 since the
  afternoon of 2026-12-05, two levels having gone before it). Levels 12-1, 12-2 and
  12-5 put the robot down in three places, so a fixed drive cannot pass.
- Like unit 11's, these levels offer no "Make your own version": a made level's robot is the
  claw robot.

**The town's look, and five more levels** (2026-12-05, afternoon; 108 levels). The operator
asked for more levels, nicer scenes and a 3D view that does more with the GPU.

- The 3D view draws the robot's still parts as one mesh per material, keeps the claw's fingers
  apart, and draws the shadows again only when something moves: one frame of 1-1 went from 1174
  draw calls and 0.95 million triangles to 140 and 0.47 million (PR #145). A computer with two
  GPUs draws it with the faster one. ➡️ 0.36 million triangles since PR #152 (the same evening):
  LDraw's low-detail primitives, 8 segments to a circle (third_party/ldraw/README.md).
- The town (Learn levels only; the Mats page's runs are as before): a sky behind it, the mat on a
  light wooden table, houses with a gabled roof, windows and a chimney, and fuller trees of
  different sizes. The sun stays white, so the mat stays the white of paper. Every map picture is
  retaken.
- Unit 11: 11-6 Squares that grow (a variable as a block's input), 11-7 The numbers swapped (a
  fix: a use of "drive" with its two numbers the wrong way round) and 11-8 Stairs of any size
  ("step with up along").
- Unit 12, before its guide: 12-6 Near or far? (if the wall is closer than 300 mm drive away into
  the garden, else park; two versions of the mat, each with its own goal) and 12-7 Steps too big
  (a fix: 200 mm steps reach the wall before the robot looks again). The guide is now 12-8.
- Unit 7, before its guide: 7-8 Where will it go? (a prediction: the card says blue, the program
  turns right) and 7-9 Fetch! (bring the parcel back home, driving backward). The guide is now
  7-10. 110 levels.
- Unit 9, before its guide (now 9-11): 9-9 Against the clock (5 seconds for 1250 mm: at the
  default 40 % the robot needs over 6, so "set movement speed to 100 %" first) and 9-10 Too
  careful (a fix: round the block at 15 % runs out of its 10 seconds). Unit 9's "time" (the units
  table) has its first levels. 112 levels.
- Unit 8, before its guide (now 8-9): 8-8 The wrong style (a prediction: the racing driver's
  recording read by a one-stick program; the triggers do nothing, so the robot only turns on the
  spot and stays in the depot). 113 levels.

**Unit 13, Competition tables: the special unit** (2026-12-05, night; 122 levels in 14 units;
➡️ 123 since 2026-12-06).
The operator asked for levels made like old WRO problems, "as the last levels or a special". A
read of WRO's own game rules for every season since 2014 (wro-association.org, previous
challenges: the Elementary and Junior rules of 2014-2026) gave the kinds of job that come back
year after year. Unit 13 sets those kinds of job on MatPilot's own tables; it copies no season's
mat, pieces or words.

- **The table.** As big as WRO's mat (2362 × 1143 mm) with walls round it, two minutes a run,
  and a start area 300 mm square.
- **A score sheet.** A goal may carry points (`Goal.points`), as a line of a WRO score sheet
  does. The result shows the score even when the run does not pass ("Score: 60 of 100 points");
  over several versions of the mat it is the lowest. A level still passes only when every goal is
  done, and its stars are as everywhere. Every level in the unit adds up to 100. Only unit 13's
  goals carry points (`score.test.ts`).
  - As in WRO's rules, points for things left where they are are a bonus and always count
    (`Goal.bonus`; "you will always get bonus points", 2024 and 2025 game rules).
  - Parking counts only when a job has scored too (`Goal.afterAJob`; "only if other points, not
    bonus, are assigned", 2019, 2021 and 2023 game rules). A robot that never leaves the start
    area does not earn the parking points.
- **Three goals more**, which the maker offers too (ADR 0023 D2: every goal the course has):
  - the whole parcel inside a zone (WRO's "completely in");
  - the parcel off a zone (cleared off a road);
  - the parcel left where it is (WRO's "not moved": within 15 mm of where it started).
- **The levels**, one kind of job each, then all together:

  | Level                          | Kind of job                                                   | WRO seasons with it  |
  | ------------------------------ | ------------------------------------------------------------- | -------------------- |
  | 13-1 The score sheet           | a piece to its area, things to leave, parking completely in   | every season to 2023 |
  | 13-2 Red ones out              | pieces drawn at random; take the red ones, leave the rest     | 2016, 2021           |
  | 13-3 Read the code first       | a code card read first, acted on later (a variable)           | 2017, 2020, 2023     |
  | 13-4 Park in the other one     | the start area drawn; park in the other one                   | 2020, 2022           |
  | 13-5 Clear the road            | push pieces off a road, not into the fences                   | 2020, 2022, 2024     |
  | 13-6 Water where the fire is   | a piece carried from the start, to the room a card marks      | 2016, 2021, 2022     |
  | 13-7 The surprise rule         | a fix: a rule given out on the day                            | every season         |
  | 13-8 Full marks                | all of it on one table                                        |                      |
  | 13-9 Bring the right tool      | a colour is a number (a variable): how far to go, and back    | 2015                 |
  | 13-10 A table for real         | a guide: a table at home, a judge, a bag of cards, three runs |                      |
  | 13-11 Bonus: Three stops       | three cards drawn; your own "deliver" in a loop               | 2016, 2021           |
  | 13-12 Bonus: Against the clock | a fix: the same, in 23 seconds (set movement speed)           | every season (ties)  |

  ➡️ 13-9 Bring the right tool was added on 2026-12-06 (123 levels). The guide was 13-9 before
  it and is 13-10 now.
  ➡️ **13-11 and 13-12 added 2026-12-06 (night), 125 levels**, because the maintainer found the
  unit "ไม่ยากมาก" ("not very hard") and chose "harder bonus tables" for the night's work. They
  come after the guide, so no level's number changed.
  - 13-11 is 13-7's road with a third stop. The cards are drawn for each of three versions of the
    mat, and nothing is written for the child: they build "deliver" themselves and call it from a
    loop (21 blocks).
  - 13-12 starts from 13-11 solved: it scores 100 in 30.6 s, and the judge allows 23. The child
    must make the robot faster. 70 % takes 23.3 s, just too slow; 100 % takes 21.8 s. WRO ranks
    equal scores by time.

- **Played by the maintainer on 2026-12-06:** "ไม่ยากมาก" ("not very hard"). Nothing was
  changed for it.

- **Found while building it: where a parcel stands decides whether the claw grips it.** With
  the parcel 80 mm ahead of the wheels, the claw gripped it at some places on the table and not at
  others: at x = 640 and 660 mm, but not at 630, 650 or 670, wherever the robot started from.
  - The same happened 82 to 88 mm ahead.
  - ➡️ **Fixed 2026-12-06** (ADR 0020, "Contacts kept in advance, and what holds a part"): the
    prediction distance is 2 mm, a part is held by a free object only when the object cannot get
    out of the way, and 10-7's and 10-8's parcels stand within the claw's reach. What follows is
    how it was found.
  - ➡️ Looked at again the same night: the first explanation, a finger touching the parcel by
    half a millimetre and shoving it, was wrong. At a place where the grip fails, the parcel
    starts sliding forward at the robot's speed while it is still 91 mm ahead of the wheels, and
    no part of the robot touches it. The physics engine (Rapier 0.21, ADR 0020) reports only
    contacts kept in advance with the fingers' tips, 17 mm away.
    - Fingers 0.5 mm thinner (their boxes are the parts' bounding boxes) halved the places where
      it fails on 10-1's street, but did not end them.
    - Fingers without friction changed nothing.
    - **The cause:** how far apart the engine keeps contacts in advance, its prediction distance
      (`integrationParameters.normalizedPredictionDistance`). In Rapier 0.21 it is 0.02 m, read
      from a world: 20 mm, most of a parcel. At 2 mm (and at 1 and 5 mm) the claw gripped at
      every one of 16 places on 10-1's street and 10 on 13-1's table.
    - **Not fixed (➡️ fixed 2026-12-06, above):** at 2 mm the claw's own rules (ADR 0020 13c and 13d: a part is held when it
      presses into something, and an object squeezed between two parts is glued to the claw),
      tuned with the 20 mm contacts, went wrong in three levels.
      - In 10-7 Three parcels the claw stalled on the third parcel without taking hold of it.
      - In 10-8 Put down by hand parcels were pushed away.
      - In 13-8 Full marks a parcel just let go turned and held the opening finger, so "open
        the claw" never finished.
      - The next step is to change the prediction distance and those two rules together, then run
        every claw level and the physics tests again: a change to the physics, for its own
        review.
  - A claw closing on nothing then turns for ever, so the run ends at its time limit.
  - The course's levels are not affected: each level's parcels stand where its test shows the
    claw grips, and a child's program stops the robot at the same place.
  - A level maker can place a parcel where the claw fails. Not fixed (➡️ fixed 2026-12-06, above): it needs a change in the
    physics, with every claw level run again.

## The level page: Robot to start, an exact turn, and editing its Python (2026-12-08)

The maintainer asked for three things after using a level (their words, in Thai, translated):

1. "A reset button, so the robot goes back to where it starts. Now a child has to reload the page
   to get the robot back at the start, though the code stays the same."
2. "On the turn dial a user cannot type an exact number. Let them click the angle to type it,
   and the robot turns to match; or put an input before Done. The way (left or right) could be
   shown as pictures of the robot facing, so it is easy to understand, instead of + and −."
3. "In a lesson the Python cannot be edited. I want it editable, but if it is written wrong it
   must not update, so the program never has an error and blocks that cannot be made."

What was built:

- **Robot to start** (`learn-robot-to-start`), beside Start over (➡️ beside Run since
  2026-12-15, Start over having moved to the row's far end: see "Start over with Undo, and Stop"
  below): the run is put away
  (`useLevelRun`'s `reset`), so the robot stands at its start on the version of the mat shown and
  the result goes, and the blocks stay as they are. ➡️ The same day it became always there,
  greyed out until a run has moved the robot: shown only after a run, the maintainer looked for
  it before running and did not find it. **Start over** still puts the
  level's own blocks back; it now says so when the pointer rests on it.
- **The turn dial** (`src/lib/blocks/fields/turn.ts`, on every page with the simple turn block):
  under the dial, "turn ↶ left / ↷ right [degrees]°". The way is chosen with the two buttons and
  the degrees are typed, 0 to 360, whole degrees; the robot on the dial and the block follow as
  they are typed. A minus turns the other way from the way chosen, as in the Python
  (`robot.turn(-55)` is left 55°). Enter closes the dial. "− 5°" and "+ 5°", which did not say
  which way they went, became "↶ 1° more" and "↷ 1° more".
- **Edit on the Python view** opens the Blocks page's Python editor ([ADR 0014](0014-python-editing-on-blocks-page.md))
  in the level, with its checks: the hub's compiler, and every line must be a block. One more
  check in a level: **every block the Python needs must be one the level gives**
  (`src/lib/learn/offered.ts`: the toolbox's blocks with everything they hold, the blocks the
  level's programs start with, and "when the program starts"). A line that needs another block is
  marked in red on that line ("This level does not give you the block for this"), on the
  innermost line that needs it, never the whole loop round it, so the Python view is never a way
  round a level's blocks. Until every problem is fixed, **Update blocks** changes nothing; Run,
  Start over, robot A/B and On the real robot wait while the Python is being edited. A change
  made from the Python is undone with **Undo** under the buttons.
  - Checked for every level: its solution, typed as Python, is taken in its own level and makes
    the same Python again (`offered.test.ts`, for robot A and robot B). That found one case to
    handle: a "wait until" block writes its own `wait(10)`, which the reader had first read as a
    wait block a level may not give.
  - In a level with two robots, the Python edited is the one shown: with run_task and the
    robot's radio channels (the editor's `pythonEdit` now uses the program's generate options).
- Checked in a browser: `scripts/e2e/learn_level_tools.py` (28 checks).

The fourth idea in the same message, a debugger to go through a run step by step, is a design of
its own, proposed as [ADR 0028](0028-step-through-a-run.md) (step through a run).
➡️ Accepted the same day; Step by step on a level is built (18a to 18d, PRs #210 and #211).

## Bonus levels in every unit (2026-12-12)

The maintainer asked on 2026-12-12 for more levels in each unit, harder ones ("เพิ่มบทเรียนในแต่ละบท
ให้มากขึ้น โดยมี level ที่ยากขึ้น"). Every unit from 1 to 17 except 13, which already had two (13-11,
13-12, above), got two **Bonus** levels at its end, after its guide: 32 levels, **180 in all**. No
level's number changed, so the hints, guides and videos that name levels by number still hold.

They follow 13-11's pattern: a "Bonus:" title, a Parcel Town story, three hints whose last gives
the solution in words, and only blocks the unit or an earlier one teaches (no new block). They are
harder by joining this unit's idea with earlier ones, by more steps, by several versions of the
mat that a guess cannot pass, or by a time limit. Each passes the course's own checks
(`levels.test.ts`: its solution on every version in its best number of blocks; a blind program
that fails a version; a fix level's start that fails; never through a house), and `offered.test.ts`
and `steps.test.ts`. They were built by four agents at once, one per four units, and joined.

| Unit                      | Bonus levels                                         | What makes them harder                                                                    |
| ------------------------- | ---------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| 1 First moves             | 1-10 Zigzag; 1-11 A long day                         | slants and 45° turns between flower beds; push a parcel, then back into a narrow garage   |
| 2 Loops                   | 2-10 Four flower beds; 2-11 Slalom                   | a loop in a loop; a loop whose body turns right then left between barriers                |
| 3 Sensors and decisions   | 3-10 Three colours; 3-11 Left or right               | an if inside an else, three versions; two sign colours, repeat until red                  |
| 4 Lines                   | 4-10 Third on the left; 4-11 Round two blocks        | count crossings on roads that move; a loop in a loop of follow and turn                   |
| 5 Your own blocks         | 5-10 Doors on both sides; 5-11 Doors anywhere        | two blocks of your own and no pattern; your own block that finds a red line               |
| 6 Variables               | 6-10 Count, then climb; 6-11 Same or different       | the count drives the next loop; remember one card and compare it with the next            |
| 7 The claw                | 7-11 Two parcels, two houses; 7-12 Round the pond    | your own "deliver" with an if on the card; round a pond onto an X measured exactly        |
| 8 The controller          | 8-10 Two parcels; 8-11 Three things wrong            | a tank driver with X and Y; a fix with three mistakes (style, buttons, outside the loop)  |
| 9 Make it sure            | 9-12 Two walls and a road; 9-13 Sure and quick       | two walls, a road and a garage from three starts; put down turned and 8 seconds           |
| 10 The mission            | 10-11 The busiest street; 10-12 The card decides     | three parcels, three colours, 25 seconds; the card chooses the whole way round road works |
| 11 Blocks with inputs     | 11-9 Round any bed; 11-10 The steep hill             | a block with three inputs; two variables feeding a block with two inputs                  |
| 12 The parking sensor     | 12-9 The card says how far; 12-10 The narrow lane    | the card sets the distance to park at; line up, then back into a lane barely wide enough  |
| 14 Two things at once     | 14-8 Open, blink and go; 14-9 Bus stops              | three jobs in two places in 6 seconds; a race of line and clock inside a loop             |
| 15 Two robots, one team   | 15-8 There and back; 15-9 Hand it on                 | a fix: a message still being sent; a parcel passed from one claw to the other             |
| 16 When something happens | 16-5 Count, but mind the tape; 16-6 Round the corner | two "when" blocks at once; count from 0 again on each street, in a loop                   |
| 17 Know where you are     | 17-6 Fetch by numbers; 17-7 Cross a line on the way  | the claw with "drive to"; a route planned so a line puts y right                          |

Found while building them, and left as they are:

- **"line up on the line" never settles on the page's simulation.** The wheels rock across the
  edge until the helper gives up (`LINE_UP_MAX_STEPS`, meant as about 6 s, is about 18 s there,
  as each step takes about 15 ms of simulated time), then it prints "Could not settle on the line
  edge: stopped." and beeps, and skips `reset()`. 9-1 and 9-8 pass but take 26 to 27 s of their
  30, and 12-10 has 40 s for it. Tuning the helper changes the real robot too, whose line checks
  are not yet done: a question for those checks. ➡️ Decided so on 2026-12-21 (delegated by the
  maintainer): not tuned until hardware check 14 ([ADR 0021](0021-find-the-place-on-the-mat.md),
  the Status).
- Some bonus levels leave little room (10 to 15 mm round flower beds and barriers, a garage or
  lane little wider than the robot): the simulation is exact, and the hints give the numbers.
- 10-11's 25-second limit (which needs "set movement speed", 9-9) is a choice; WRO's 120 s
  without the speed block would make it a plain mission.
- 17-6 has one version of its mat: a robot that drives a little wrong still delivered with plain
  moves on 29 of 30 tries, so a "blind" version could not be made to fail.

## A level's fewest blocks is the true fewest (2026-12-13)

The maintainer's child passed 1-3 "Turn the corner" in two blocks, turn left 45° and drive
straight to the house, where the level said three was the fewest; nothing on the mat was in the
way. The maintainer's rule ("ในบทเรียน ถ้าไม่มีอุปสรรค ควรเปิดให้ผู้เรียนสร้างสรรได้เต็มที่
ถ้าเราต้องการให้ผู้เรียนทำตามที่เรากำหนด แล้วต้องใส่อุปสรรคขวางเอาไว้"):

- **Where nothing stands in the way, any route is fair**, and a level's `best` is the fewest blocks
  it really takes. A longer route still passes, with fewer stars and "It can be done in N: can
  you find how?".
- **Where a level wants its own route or its unit's skill, its mat must stop the shortcut**: an
  obstacle, or other versions of the mat (`trials`) that a fixed number cannot pass.

A check of every level by straight drives (turn to face each place to reach, drive to its middle)
found 13 that a straight drive passes in fewer blocks than their `best`:

| Levels                              | Decision (the maintainer's, 2026-12-13), and what was done                                                                               |
| ----------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| 1-3 Turn the corner, 1-6 Wrong turn | Opened: `best` 3 → 2, the straight drive is the solution, a hint says it                                                                 |
| 5-8, 11-1, 11-5, 11-6, 11-7, 11-8   | Made to need the unit's skill: a goal to use the level's own block ("step", "drive", "square"), as the units' other levels already had   |
| 12-7 Steps too big                  | Made to need the sensor: put down in two more places (further on, nearer), so one fixed "move backward" parks from one place only        |
| 17-4 Three robots                   | Made to need the navigator: a pond between the depot and the park, so the way goes round it, as the robots' own moves do                 |
| 12-3, 12-9, 16-5                    | Not shortcuts: the straight drive needs a plain move or turn block these levels neither offer nor start with, so a child cannot build it |

(5-8 is functions-8; 11-x inputs-x; 12-3 parking-3, 12-7 parking-8, 12-9 parking-9; 16-5
events-5; 17-4 where-4.) The check is a
test in `levels.test.ts` ("cannot be passed by driving straight in fewer blocks than its best"),
for every level: it uses only the blocks the level offers or starts with (blocks inside a level's
own ready-made block can be copied out, as in 11-6 and 11-7), and drives backward where that
turns less (12-7's shortcut is one "move backward"). It covers levels whose goals are places to reach,
visit or avoid; the 76 levels (on 2026-12-13) with parcels, the claw or lights to check are not
covered by it. ➡️ It checks the projects' levels too since they came (ADR 0033).

**Two limits of "the fewest", written down on 2026-12-24** (a second reader of projects 6 and 7
found shorter programs than their `best`):

- **A level's ready-made blocks count as they are given.** A child may shorten the inside of one
  and use fewer blocks than `best`: that earns the three stars too.
- **An open level has a par** (`Level.par`). Where chance decides, as in P6-2 and P6-4, many
  programs pass and nobody can say which is the shortest: `best` is then a good number for three
  stars, and the page says "a short program for this level", never "as few as it can take". The
  maintainer approved this on 2026-12-24.

**A search for shorter programs (accepted 2026-12-31).** The check of straight drives above cannot see a
block that a solution could do without. A search now runs every program one step shorter than a level's
solution: one block left out, the inside of a block without the block, or one block after an "if" in
place of the same block in each of its ways. Of the levels it ran, 54 pass with one of those, where
the page said "as few as it can take":

| What is not needed                                | Levels                                                                                 |
| ------------------------------------------------- | -------------------------------------------------------------------------------------- |
| The same block at the end of both ways of an "if" | 13 levels, 3-2 the first: “move 300 mm” can stand once, after the "if"                 |
| A good habit                                      | "stop" as the last block (most in unit 12), "set lines to 0" (unit 6), the claw's zero |
| A small move that makes the way surer             | units 3 and 4: 30 mm on at a crossing before the turn                                  |
| Something the level is about                      | 2-3 (four turns on the spot end in the depot too), 9-12 (without the wall), others     |

- **They are open levels with a par** (`Level.par`), so the page says "a short program for this level".
  Nothing else changes: the same blocks, hints, mats and number for three stars, and a shorter program
  earns three stars as before.
- _Not chosen:_ lowering `best`. A child who builds what the last hint says would get two stars, and
  "stop" at the end would cost one.
- **Left to decide:** whether the levels of the last row should ask for what they teach, as units 5 and 11
  were made to on 2026-12-13.
- `levels.test.ts` keeps it so: a level called "the fewest" may not have the same block at the end or the
  start of both ways of an "if" (always checked), and `SHORTER_LEVELS='^<level>$'` runs the whole search
  for a new level. It cannot prove a number the fewest; it finds what is one step away. Predict levels
  are left out (their program is given), and so are levels driven by a controller. Project 6's third
  level was not run: its runs are too long for it.

**One corner, and counts that did not agree (accepted 2027-01-01).** A reader of the lesson clips passed
level 1-5 in four blocks: two slanted drives with one corner between them, where the page said that six are
as few as it can take. The check of straight drives turns only at the places a level asks for, so it
cannot see such a way. Every level was then tried with one corner anywhere on its mat, and every `best`
was compared with the number of blocks in the level's own solution:

| Levels                                              | Found                                                | What is done                                                                                        |
| --------------------------------------------------- | ---------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| 1-5 Around the flower bed                           | four blocks do it, `best` 6                          | A par (`Level.par`): the plan of three turns keeps its three stars, and a shorter one gets them too |
| 5-1, 5-2 (two puddles), 11-2, 11-3 (two flowerbeds) | four blocks go past everything, `best` 13 and 9      | They ask for the unit's block, “go_round” or “square”, as their units' other levels do              |
| 5-3 Steps of your own, 14-7 Against the clock again | `best` 8 and 26, their own solutions 7 and 24 blocks | `best` is 7 and 24                                                                                  |

`levels.test.ts` now checks both for every level called "the fewest": its `best` is its own solution's
number of blocks, and no way with one corner passes.

## The level page's run controls: Start over with Undo, and Stop (2026-12-15)

The maintainer asked for two items of the review of 2026-12-14 to be fixed that night (their
words, in Thai, translated):

- **U1:** "Start over wipes the blocks at once, with no question and no Undo, and after a run it
  moves to where Run was, on a 1366×768 screen. A child who presses Run twice without moving the
  mouse loses the program for good."
- **U8:** "A program with an empty loop holds Run for 34 to 64 seconds, with no Stop button."

What was built (`src/components/learn/LevelPlayer.tsx`, `src/hooks/useLevelEditor.ts`,
`src/hooks/useLearn.ts`, `src/lib/sim/run.ts`, `src/lib/learn/trial-runs.ts`):

- **Start over offers Undo.** It shows the notice that blocks made from the Python show, "The
  level's own blocks are back. Undo brings yours back.", with Undo and OK. The saved copy keeps the
  child's program until the notice is answered or the new blocks change, so a reload, or leaving
  the level, keeps it too; once they change, Undo still brings the child's blocks back and saves
  them. A second press of Start over before anything changed does nothing, so a double click does
  not make the level's blocks the ones Undo brings back. Made levels (`/learn/play`) and the level
  maker's Try it use the same player.
- **Nothing moves under the pointer when a run ends.** The buttons for watching the run (Watch
  again or Skip to the end, Step by step or Pause, the speeds, Motor sound) are in the views' row,
  at its far end, always there and greyed before a run (the maintainer's rule that a control is
  shown, not hidden). A button whose words change keeps one size, the widest of its words. Run is
  first in its row, with Robot to start, Python, On the real robot, and the maker's buttons after
  it; **Start over is at the row's far end**, away from Run. Side by side, the stage's foot is
  fixed, so the buttons go last and a notice takes its room from the 3D view; one under the other
  (a phone), the notices come after the buttons. The version buttons keep the place of their ✓ or
  ✗ before a run.
- **Stop.** While a run is worked out, Run says Running… and, after a second
  (`STOP_AFTER_MS`), becomes **Stop**, which ends the simulation's worker at once (`runOnMat` and
  `runTeamOnMat` take an `AbortSignal`) and gives Run back, with "You stopped the run. If it was
  taking long, look at the loops: a loop needs a block that takes time, such as wait or move."
  Running… first means the second press of a double click on Run never stops the run; after Stop,
  and after a run has been worked out, Run waits 0.8 s (`RUN_AGAIN_AFTER_MS`), so a double click
  on Run or on Stop, or a press meant for Stop that comes just too late, never runs it again.
  A level with two robots says Running… while their programs are made, too. Leaving the level
  ends a run still being worked out.
- **A busy run stops at the first version of the mat.** A program that keeps the computer busy
  is still ended after 30 s (60 s with two robots, whose run now ends `busy` like one robot's
  instead of failing with English words), but the other versions are not run as well: before, a
  level with two versions made the child wait a minute. The result says "The program kept the
  computer busy without waiting or moving (a loop with nothing in it?), so it was stopped. A loop
  needs a block that takes time, such as wait or move.", the Mats page's words and what to do,
  instead of "The simulation was busy. Press Run again."
- ➡️ Since 2026-12-23 the Mats page has a Stop for its runs too
  ([ADR 0016](0016-robots-and-mats.md), amendment of that day).
- Checked in a browser: `scripts/e2e/learn_run_controls.py`, at 1366×768, 1366×657, 1280×800,
  1536×864, 1920×1080 and 390×844, in English and Thai.

## Watch how to pass, as built (2026-12-17)

**Decided 2026-12-21 (delegated by the maintainer):** Watch how to pass is recorded here, as built
in PRs #270 and #272, rather than in an ADR of its own — it is part of a level's page and follows
this ADR's rules (a level's own solution, the course robot, the simulation), and every choice in it
was already the maintainer's.

**The ask** (2026-12-17, after a mockup that drew a level's goals as abstract shapes): make it the
real robot on the level's own mat, like the run's view but small, driving to show how to pass,
"but never tell the code".

**What it shows.** Under a level's goal, a small fixed 3D view of the level's first version of the
mat, where the course robot (and robot B in a level with two robots) drives the level's own
`solution` in a loop: 0.7 s still at the start, the run, 1.8 s still at the end. The flags it
passes fade as in the big view. It cannot be turned or zoomed, and it is silent.

**When it shows** (the maintainer's decisions of 2026-12-17 and 2026-12-18, `watchUnderGoal` in
`src/lib/learn/watch.ts`):

- an ordinary level opens with a **Watch how to pass** button; pressed, the panel opens and plays;
- a run that does not pass (the page's Try again, on any version of the mat; never a run ended
  with Stop) opens the panel, which then stays open on that level until put away with ×; the
  choice is kept per level in the learner's progress (`LevelProgress.watch`, `'open'` or
  `'closed'`, through `keepText`), and survives a progress file, a backup and a merge;
- a competition table (unit 13, `watchAfterFailOnly`) has no button before such a run, because
  watching would give away the order of the jobs; a challenge had none either until 2026-12-18,
  when the maintainer asked for its button (PR #272);
- never on a guide or a predict level, nor on a level made on the page (`showsHowToPass`).

**It never shows the program.** The solution is made into Python and run once in the
simulation's worker inside `src/hooks/useWatchToPass.ts`, checked to pass, then reduced to
`playbackOnly`: poses, pushed objects, the claw's angles and (since 2026-12-24) how far the drive
wheels have turned, frame by frame. Nothing the program
printed, nor its steps, tasks, readings or errors, reaches `src/components/learn/WatchToPass.tsx`,
whose words and accessible names are its own. A solution that does not pass shows no panel.

**What it costs.** One simulation run per level, only after the page's editor has loaded, the
panel is on screen and the browser is idle, kept for the page (the last 8 levels); one small WebGL
view while the panel is open (pixel ratio at most 1.5 on a phone and 2 elsewhere, at most 30
frames a second), still while the child's own run plays in the big view, off screen, or in a
hidden tab. With `prefers-reduced-motion`, a panel opened by a failed run waits at its first frame
with Play, and one pressed open plays once.

**Checked by:** `watch.test.ts` (the rule of when it shows; real runs leak no block type and no
Python word), `WatchToPass.test.ts` (drawn for every level that shows it, in English and Thai,
with no block or Python in its markup), `progress.test.ts` (the `watch` field) and
`scripts/e2e/learn_watch.py`.

## Not yet decided, or not built

- **A live controller in the simulation.** ➡️ Unit 8 is built with recorded controllers (see
  "The units" above); outside its levels, a run that uses the Xbox controller still stops as not
  supported. Driving live needs:
  - the browser's Gamepad API, so a controller plugged into the computer drives the robot on
    screen;
  - a real-time mode, because today a run is worked out first and then played back.
    ➡️ The page reads the controller through the Gamepad API since 2026-12-04 (night), for recording
    only (🎮 Record my own drive). The real-time run is still not built.
- **Progress in a file**, to keep it safe or move it to another computer. ➡️ Built on
  2026-12-04 (night): **Save progress to a file** and **Load progress from a file** on the map
  (`progress.ts`: `matpilot-learn-progress` version 1). Loading merges, losing nothing: for each
  level the best stars (with the fewer blocks at the same stars), passed if either passed, and
  this browser's program, or the file's where this browser has none.
- **"Make it sure" levels**: passing nine runs in ten with the robot's drift (`src/lib/sim/spread.ts`).
  ➡️ Not built so: unit 9 uses versions of the mat instead (above), and since 2026-12-09 a
  version can be a slightly different robot (`Trial.drift`, [ADR 0027](0027-navigation.md),
  unit 17).
- **The real robot**: a step at the end of each unit, with a checklist, comparing the hub's run
  with the simulation's. ➡️ Started 2026-12-04 (night): 1-9 Your first real run, for unit 1, then
  guides for the units where the real world differs most from the screen: 3-9 Colours for real
  (paper and light), 4-9 A road for real (tape and floors), 7-8 A real parcel (two 2 × 4 bricks
  side by side, four layers high; the claw opened by hand first) and 8-8 The real controller
  (paired with the hub). 71 levels. ➡️ 7-8 A real parcel is 7-10 since 2026-12-05 (two levels went before it), and 8-8 The real controller is 8-9 (one went before it).
  Then 10-7 The mission for real: Busy day printed or laid out, real parcels, timed, with every
  version of the cards; 2-9 A square for real (four small errors add up: does the square close?)
  and 9-7 Sure for real (a fixed drive against one that lines up, the robot put down turned on
  purpose). 76 levels. ➡️ Since 2026-12-04 (second night) these two are 10-10 and 9-9: new levels
  went before them, as guides stay last (9-9 is 9-11 since 2026-12-05). Units 5 and 6, which are about the program rather than the robot, have
  none.

- **Levels made by a child, a parent or a coach**, and shared. ➡️ Built 2026-12-04 as
  [ADR 0023](0023-make-your-own-level.md): a level maker at `/learn/make`, a made level played by
  the same page (`LevelPlayer`), saved and loaded as a file or on GitHub.
- **Projects beside the course**: a short set of levels for each video of MatPilot's "tech clips"
  series, counted apart from the course. ➡️ Accepted 2026-12-16 in
  [ADR 0033](0033-projects-in-learn.md), being built (roadmap milestone 20). ➡️ Three are built:
  project 1 on 2026-12-16 (PRs #258 to #260), project 2 on 2026-12-19 and 20 (PRs #301 to #303,
  on the cruise robot, `claw-bot-cruise.ldr`) and project 3 on 2026-12-20 (PR #304).

## A page brings one level, not all of them (proposed 2026-12-28)

Every Learn page carried the whole course and the projects, with their mats, solutions and hints:
102 KB compressed, the largest of its scripts, for a level page that shows one. Now:

- the pages read each level's card, `src/lib/learn/cards.ts` (its title, number, place and its
  picture's words), from `cards.json`, which `cards.test.ts` writes from the levels and keeps
  equal to them;
- a level's page is built with its own level (`forItsPage`), without the programs that only the
  tests run;
- `page-imports.test.ts` fails when a page brings the course again;
- a level on the map fetches its page ahead once it has stayed in the window for a moment
  (`useRestedInView`). A link by itself does so as it comes into view, and scrolling to the map's end
  fetched the pages of all the levels: 478 files, 776 KB, more than its scripts. Waiting for a finger
  or a pointer instead was tried: a tap then took 0.2 to 0.3 s longer on a slow phone.

A Learn page's scripts are 80 KB lighter. The offline copy is a little larger, as each level is now
in its own page's files. A new level needs its card written again (`cards.test.ts -u`).

## Seeing how near it came (2026-12-29)

Found while the clip about this page was written. In level 1-1 a robot 50 mm short of the Green
house has its claw on the green, and the page said only "stopped 50 mm from the Green house", on a
sign that covered the robot. So:

- a robot whose front is in the place already is told what counts: "The robot's middle, between its
  wheels, stopped 50 mm from the Green house." Further away the words are the short ones;
- the sign over the 3D view comes at the bottom when the top would cover the robot, never over the
  hub's lights, and stays where it came (`src/lib/ldraw/sign-side.ts`);
- the 100 mm grid, which 1-1's first hint asks a child to count, has 3 mm lines in the 3D view: 1 mm
  was lost on a mat over a metre wide. The mat the sensors read keeps its 1 mm lines.

`scripts/e2e/learn_near_miss.py` checks it. The map's pictures of the levels were not taken again:
at their size the grid is not seen.

## Four ways out, as pictures (accepted 2026-12-30)

A level's page opens with more to read than any other: about 1,300 letters and 49 controls in the
first window. The ways out for a child who is stuck had grown one at a time, each a button with a
long name on a row of its own: Watch how to pass, the hints, the thinking helper, Ask your own AI.

Beside a level on a wide window they are one row of four little coloured pictures under "Stuck?",
each with a short word: **Watch**, **Hint**, **Think**, **Ask AI** (`HelpTile.tsx`). The whole
name is the tooltip and what a screen reader says. What a press shows stands under all four, whichever
it is. The hints' picture counts them ("Hint 1/3"). Nothing is hidden or taken away: a helper that
has to wait for a run is greyed, and says why when it is pressed.

The column goes to what a press opened, the goal still in sight where there is room
(`result-place.ts`). A run that does not pass opens the first by itself, as before: the goal, what
the run was, the four pictures and the replay are in the window together at 1280 × 800.

"Set up the real mat", which is for after the level, goes to the end of the column. In one column
(a phone) nothing changes: there the story, the goal, the robot, Run and the blocks come first.

The Docs and the how-to clip of the Learn page name the buttons by their long names: the pictures and
the clip are made again if this is accepted. The 18 lesson clips never name or press them (searched
in their captions and scripts); some show the old Hint button in the picture, and can stay.

## Consequences

- New: `src/lib/learn/` (framework-agnostic), `src/hooks/useLearn.ts` and `useLevelEditor.ts`,
  `src/components/learn/`, and the pages under `src/app/(studio)/learn/`.
- The block editor (`src/lib/blocks/editor.ts`) takes a level's blocks as a toolbox always open
  at the side (`toolbox`), and how big the blocks start (`startScale`). The Blocks page is
  unchanged.
- No new origin, no server, no tracking. The course robot's file is served from this site.

## Amendment (accepted 2026-12-30): a quick way to any unit on the map

The map of the levels is some fifteen windows long on a computer and more on a phone. A child told
"unit 9" by a clip, by a teacher or by the end of the last lesson had only the wheel.

- **Every unit and every project has a little picture of its own** (`UnitPicture.tsx`): one thing
  drawn in one of the home page's six colours, clear at 24 px. The levels' own pictures could not
  serve: they are all a white mat with a robot, and look alike when small. The picture stands before
  the unit's name on the map, with its number on it. `UnitPicture.test.ts` fails for a unit or
  project without one.
- **Beside the map**, where the window has room for it, a column of the units' pictures
  (`UnitFinder.tsx`). A ring round each fills with the levels passed, green when all are; the unit
  being read is marked. A button under the column shows every unit and project by name.
- **On a phone, a tablet or a low window** one round button instead, at the lower right: it shows
  the picture and number of the unit being read, and opens the same choice.
- They are plain links to the headings: Back comes back, nothing is locked, and nothing says that a
  child ought to be elsewhere.

`scripts/e2e/learn_find_unit.py` checks both. The Learn how-to clip and the Docs' pictures of the map
show it without the pictures and are made again if this is accepted.

## Amendment (accepted 2027-01-01): a level in a low window

Beside the brief, the robot, its buttons and the blocks share the window's height. The page was looked at
in windows 720 px high and more; the window of a laptop with a full HD screen enlarged to 150 %, as
Windows sets many of them, is about 1280 × 600. There the robot had 165 px. On an older screen at 125 %
(1093 × 520) it had 82, on a large phone on its side 45, and with the browser's text at its largest, on a
window of 1280 × 720, 19: a child who needs large letters did not see the robot at all.

- **The buttons give way before the robot does.** In a window up to 43rem high, those that watch a run
  show only their picture, and in one that is narrower too, all but Run: one row each. The words stay for a
  screen reader and as each button's title. (The robot: 201 px at 1280 × 600, 166 at 1093 × 520.)
- **Two columns need room, and room is measured by the reader's own text size.** Under 56.25rem of width a
  level is one column and the page scrolls, as it was under 900 px. So very large text gives the page that a
  zoomed one had already, with the robot 504 px high. A window under 60rem wide and 32rem high is one column
  too: a large phone on its side.
- **A wider window keeps its two columns however low it gets**, and under 30rem the page scrolls. Some
  browsers make a tablet's window lower while the keyboard is open. The thinking helper, Ask your own AI and
  the recorder change their place with the layout and would begin again, with what the child was typing gone.
- **The Python opens under the blocks in a window under 80rem wide**, as it does on a phone, and beside them
  in a wider one. Beside them on a tablet lying down it left the program 117 px of width at 1180 × 820 and 26
  at 1024 × 768: the two could not be compared, which is what it is for. (Now 435 and 279.) The blocks and
  the Python have 22rem together, so there is room to edit it: the robot's view gives up to 50 px, and in a
  low window the page scrolls, to the Python as it opens and back to the robot on Run. Step by step scrolls
  the lines alone.
- **A level that asks first** keeps 10rem for the program to judge; what does not fit is scrolled to.
- **In one column the robot leaves room for Run**: on a phone on its side the two fit in the window
  together.
- A window 720 px high, which the how-to clips show, is as it was.

`scripts/e2e/learn_low_window.py` checks it. The one place where the width and height are written, beside
the style sheet, is `ONE_COLUMN` in `src/lib/learn/in-view.ts`.

## Amendment (proposed 2027-01-02): the last run on the mat

A child changes one number and presses Run again. What did the change do? The run before is gone from the
screen by then, and must be remembered. Changing one thing and comparing is what the course wants to teach.

- **The run before is laid on the mat in dashes** while the next one plays and after it: where the robot
  went, its outline where it stopped, and one word there: "last time". It says what was, never what would
  be right: no help is given away.
- **Only when there is something to compare** (`src/lib/learn/last-run.ts`): nothing on a first run, nothing
  when the robot did the same again (within 15 mm and 8° all the way), nothing when it did not drive then.
  A level that opens looks as it did, and nothing needs to be switched on or off.
- Each version of a level's mat is compared with its own last run; in a level with two robots, each robot with
  itself. Draw with the robot has none (its line is the run itself), nor has a program that keeps track of
  where it is (unit 17: its ghost says where the robot thought it was, and two such things are one too many).
- Only for the eye: the sensors read the mat without it. Violet dashes with a white edge, as no line on a mat
  has; drawn from above where there is no 3D (ADR 0054), too.
- It is kept while the level is open, not between visits.

`scripts/e2e/learn_last_run.py` checks it.
