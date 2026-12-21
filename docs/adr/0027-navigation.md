# ADR 0027: Know where you are, like a navigator

- Status: **Accepted** 2026-12-09, with every recommended option (D1 C, D2 the gyro, D3 the
  mat's black lines, D4 one coordinate at a time, gated, only with the gyro, D5 the ghost, D6 a
  switch, off by default, D7 v4.1.3). The maintainer, asked whether their "ทำเลย" ("do it") also
  meant building the navigator: "ทำเลย". Being built as roadmap milestone 17, steps 17a to 17e;
  how each decision is built is under "Decided" below. Proposed 2026-12-07 with a clickable
  mockup: https://claude.ai/artifact/FQh9b8x7BiZnfYxrGziMw7 (a WRO table with the robot, where it
  thinks it is, and switches for the gyro and the line corrections; the experiment's model).
  ➡️ **Built 2026-12-09:** 17a to 17d (PRs #216, #214, #215, #217; the "As built" sections
  below); 17e's checks 40 to 42 written the same day (#217), waiting for the maintainer's hub.
- Date: 2026-12-07
- Builds on:
  - [ADR 0025](0025-tasks.md): "at the same time" and the "when" block, which let a robot keep
    track of itself while its program does its job;
  - [ADR 0021](0021-find-the-place-on-the-mat.md): the lines on a mat, picked on its picture and
    measured on the real mat (`src/lib/mats/lines.ts`);
  - [ADR 0016](0016-robots-and-mats.md): the robot's profile (where its colour sensors are), its
    measured drift, and "how sure" (`src/lib/sim/spread.ts`).

## Context

The maintainer, 2026-12-07, after asking whether async programming helps a WRO robot: "เราไม่ได้
ให้มันทำงานพวกกลไก แต่อยากให้เช็คว่าตัวเองอยู่ตำแหน่งไหนของแบบตลอดเวลา โดยดูจากสี และเส้นที่วิ่งผ่าน
มาใน mat เพื่อคำนวณตำแหน่งตัวเองคร่าวคร่าวๆเหมือนการเดินเรือ" ("not for mechanisms: we want the
robot to check where it is on the table all the time, from the colours and lines it crosses on the
mat, to work out roughly where it is, like navigating a ship"). Asked whether to plan it, they
answered "เอาด้วยแล้วลงคิวงานต่อไว้ได้เลย" ("yes, queue it").

A navigator keeps track by **dead reckoning** (where we started, which way we went, how far) and
corrects the estimate at each **landmark** whose place is known. A robot can do the same:

- dead reckoning from what the drive base and the hub measure, all the time, beside the program
  (a task of its own, ADR 0025);
- a landmark each time a colour sensor crosses a line whose place on the mat is known.

What Pybricks gives, cited at v4.1.3 (FW = https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/):

| Fact                                                                                                                              | Source                                                                                                                                                                                                                                                                                                                      |
| --------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `DriveBase.distance()` and `angle()` give the distance driven (mm) and the angle turned (degrees) at once, with nothing to await. | [`pb_type_drivebase.c#L342-L367`](https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/pybricks/robotics/pb_type_drivebase.c#L342-L367)                                                                                                                                           |
| `DriveBase.state()` gives distance, drive speed, angle and turn rate in one call.                                                 | [`pb_type_drivebase.c#L369-L384`](https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/pybricks/robotics/pb_type_drivebase.c#L369-L384)                                                                                                                                           |
| `DriveBase.use_gyro(True)` makes the drive base steer by the hub's gyro heading.                                                  | [`pb_type_drivebase.c#L448-L465`](https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/pybricks/robotics/pb_type_drivebase.c#L448-L465)                                                                                                                                           |
| `hub.imu.heading()` gives the gyro heading; it cannot be reset while the drive base uses the gyro.                                | [`pb_type_imu.c#L299-L303`](https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/pybricks/common/pb_type_imu.c#L299-L303), [`#L320-L335`](https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/pybricks/common/pb_type_imu.c#L320-L335) |

## What an experiment says

`scripts/research/navigation.py` (run: `python3 scripts/research/navigation.py 400`): a robot
drives a 6.4 m route with 6 turns, all on a WRO-sized table (2362 × 1143 mm) with black lines 20 mm
wide at x = 600, 1200 and 1800 mm and y = 300 and 850 mm. Each of 400 seeded runs is a slightly
wrong robot, by `spread.ts`'s model (a choice, not a measurement): it drives a little further than
its wheels say, curves a little, and turns a little off. Four ways to estimate where it is:

| Drift 10 mm per metre, 2° per 90° turn | End, median | End, 9 in 10 | Worst on the way, 9 in 10 |
| -------------------------------------- | ----------: | -----------: | ------------------------: |
| Wheels only                            |       34 mm |        65 mm |                    275 mm |
| Wheels, corrected at each line         |       54 mm |       105 mm |                    302 mm |
| Wheels' distance, gyro heading         |       14 mm |        24 mm |                     36 mm |
| Gyro heading, corrected at each line   |        6 mm |        11 mm |                     23 mm |

The same with a less steady gyro (its heading off by a constant amount, typically):

| Gyro off by | Gyro: end, 9 in 10 | Gyro and lines: end, 9 in 10 |
| ----------- | -----------------: | ---------------------------: |
| 0.5°        |              24 mm |                        11 mm |
| 2°          |              70 mm |                        33 mm |
| 4°          |             139 mm |                        88 mm |

- **The heading decides almost everything.** A wrong heading puts the robot more and more to the
  side as it drives: on the way, 9 runs in 10 were within 275 mm with the wheels only, and within
  36 mm with the gyro's heading. (The wheels-only estimate ends closer than it was on the way,
  because errors of turns all the same way partly cancel by the end.)
- **With the gyro's heading, lines halve what is left**: 24 mm becomes 11 mm at the end and 36 mm
  becomes 23 mm on the way; with a gyro 2° off, 70 mm becomes 33 mm. Each run crossed about 13
  lines.
- **Without a good heading, lines do harm.** The wheels-only estimate corrected at lines ended
  further off than without them (105 mm against 65 mm), because a line fixes one coordinate while
  the heading stays wrong; and with a poor robot (20 mm per metre) 22 of about 3,600 crossings
  were matched to the wrong line. So a robot corrects itself at lines only when its heading comes
  from the gyro (D4).
- **A gate keeps a lost robot from snapping to the wrong line**: a crossing is used only when the
  estimate is within 80 mm of a known line. With the gyro's heading, no crossing was matched to a
  wrong line in any run.
- **One line crossed at speed fixes the heading poorly**: with two colour sensors 32 mm apart (the
  spacing ADR 0021 recommends), one 10 ms poll at 300 mm/s is 3 mm, so the angle from the two
  crossings is good to only about ±5°, worse than the gyro. (Standing still, "line up" does
  better: about 2.7° in the simulation, ADR 0021.)

## Decisions

- **D1. What the child sees.** _Recommended: C, a navigator that runs by itself, explained by lessons._
  - A. Lessons only: the child builds a navigator from blocks (variables x and y, a "when" block
    for each line, "distance driven" and "heading" blocks). Teaches the idea; too fiddly for a
    whole mission.
  - B. A navigator only: a switch "keep track of where the robot is" and blocks "robot x",
    "robot y", "robot heading", "drive to x, y". Powerful; a black box.
  - C. Both: B for missions, and a unit of lessons that shows how it works (one level builds a
    small navigator with A's blocks).
- **D2. The heading.** _Recommended: the gyro, on by default while the navigator runs_
  (`use_gyro(True)`). The experiment's main result.
- **D3. The landmarks.** _Recommended: the mat's black lines first_: the lines picked and measured
  on the Mats page (ADR 0021), and a Learn level's lines and stripes. Coloured areas later.
- **D4. A correction.** _Recommended: one coordinate at a time, gated at 80 mm, and only with the
  gyro's heading_: a line across the way sets the robot's x, one along it sets y, where the sensor
  that saw it says; a crossing far from every known line is ignored and the page says so. Without
  the gyro, the experiment's corrections made the estimate worse.
- **D5. What the page shows.** _Recommended: a "ghost" robot_: in the 3D view and on the Path tab,
  where the robot thinks it is beside where it is, a mark at each correction, and in the run's
  review the error over time. Children see the estimate drift and snap back at each line.
- **D6. The simulation drifts on purpose.** _Recommended: a switch, "drive like a real robot", off
  by default_, using the robot's measured drift (ADR 0016's fields). Today a run on the mat is
  exact, so the ghost would never leave the robot and there would be nothing to see.
- **D7. Which firmware.** _Recommended: v4.1.3, the baseline_; everything above is in it.

## Steps

| Step | What                                                                                                              | Size   |
| ---- | ----------------------------------------------------------------------------------------------------------------- | ------ |
| 17a  | The simulation's "drive like a real robot" (D6): the robot's wheels and gyro report what a drifting robot's would | medium |
| 17b  | The navigator (D1 B, D2 to D4): its Python, a task beside the program, and the blocks                             | large  |
| 17c  | The ghost and the corrections in the 3D view, the Path tab and the review (D5)                                    | medium |
| 17d  | Learn unit 17, "Know where you are" (D1 C)                                                                        | medium |
| 17e  | Hardware checks on the maintainer's hub: the gyro heading over a WRO run, and lines crossed at speed              | small  |

## Consequences

- A program can ask where its robot is, and drive to a place, rather than only by distances.
- A WRO run on a mat with lines keeps its place even after a bump, as long as it crosses lines.
- The simulation gains a second mode (17a), which every check of a run must keep exact by default.

## Decided (2026-12-09)

The decisions are D1 to D7 as recommended. Two things were found while accepting them, and they
change how D3 and D5 are built, not what they decide:

- **ADR 0021's mat lines keep a line's colours, not where it runs.** A line picked on the Mats
  page (`src/lib/mats/lines.ts`) has its readings on the line and beside it, but no position. So
  the navigator's landmarks are given by a block, "a line at x = 600 mm" (a line across the
  table) or "a line at y = 300 mm" (along it), as WRO tables' black lines run. What black reads
  as stays the line blocks' own setting (ADR 0021's "set line" readings, or black on white).
  Picking where a line runs on the mat's picture is left for later.
- **The simulated gyro reads 0 today** (`hub.imu.heading()` in `src/lib/sim/pybricks.ts`). 17a
  makes it read the heading the robot really turned, so the navigator can run in the simulation
  at all. In an exact run, that is the heading the wheels give. (➡️ Done in 17a, 2026-12-09: see
  "As built (17a)" below.)

The Pybricks facts below are cited at v4.1.3 (FW = https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/):

- `hub.imu.heading()` is the hub's 3D heading
  ([`pybricks/common/pb_type_imu.c#L299-L303`](https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/pybricks/common/pb_type_imu.c#L299-L303),
  [`lib/pbio/src/imu.c#L686-L688`](https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/lib/pbio/src/imu.c#L686-L688)),
  positive clockwise: the angle of the hub's x axis in the horizontal plane as atan2(−y, x)
  ([`lib/pbio/src/imu.c#L240-L262`](https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/lib/pbio/src/imu.c#L240-L262)).
  (Corrected while building 17b: this first quoted the 1D heading's "positive-clockwise
  convention", at #L690-L695, which `heading()` does not use; both are positive clockwise.)
  The MAT frame turns counter-clockwise, so the navigator negates it, as the rest of MatPilot does
  at that boundary.
- With `use_gyro(True)`, the drive base's heading, both for its control and for `angle()` and
  `state()`, is the gyro's: "Optionally use gyro to override the heading source"
  ([`lib/pbio/src/drivebase.c#L180-L189`](https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/lib/pbio/src/drivebase.c#L180-L189),
  read by `pbio_drivebase_get_state_user` at
  [`#L855-L869`](https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/lib/pbio/src/drivebase.c#L855-L869)).
  Its distance stays the wheels'.

### 17a: the simulation drives like a real robot (D6)

- **A switch, off by default.** On the Mats page, "Drive like a real robot" sits with the run's
  other switches. A Learn level can ask for it (unit 17). With it off, a run is exactly as before,
  and a test keeps every level's run unchanged.
- **The model is `spread.ts`'s**, now inside the run rather than replayed after it. Each run draws
  one slightly wrong robot from a seed: it moves (1 + a) times as far as its wheels say, turns
  (1 + b) times as far, and creeps sideways by k for each millimetre it drives. The spreads are the
  robot's measured drift, or, when it was never measured, the experiment's typical 10 mm per
  metre and 2° per 90° (a choice, not a measurement, and the page says so). Each Run is another
  robot (a new seed). A Learn level lists its seeds, as it lists versions of its mat.
- **What the robot can measure keeps to its wheels.** `Motor.angle()` and the drive base's
  `distance()` and `angle()` report what the wheels turned, so they drift from the truth, as on a
  real robot.
- **The gyro** reads the heading the robot really turned, times (1 + g), with g of spread 1° per
  full turn: a choice, roughly the error that Pybricks' `heading_correction` setting exists for.
  In an exact run, g is 0.
- **`use_gyro(True)`** makes the drive base steer by that heading (as the firmware does, above), so
  its turns end where the gyro says and its straight lines hold the gyro's heading: the turn error
  b and the creep k are gone, and only g and the distance's a are left. That is the experiment's
  "wheels' distance, gyro heading".

**As built (17a, 2026-12-09):**

- **The model** is `src/lib/sim/drift.ts`: a, k, b drawn in `spread.ts`'s order and with its
  spreads, then g, from the seeded random numbers both now share (`src/lib/sim/random.ts`;
  `spread.ts` works as before). The run's input takes `drift: { seed, perMetreMm, per90Deg }`
  (`SimInput.drift`), and the run's result gives back the robot it drew. A scale error is kept
  within ±50 %, so a typed drift of hundreds of millimetres per metre still makes a robot.
- **In the engine** (`src/lib/sim/engine.ts`, `stepBegin`, where "the robot moves by what its own
  wheels did"): forward × (1 + a), turn × (1 + b) + k × |forward|. With physics, the engine works
  back from what the robot did to what its wheels did, so its own drift is never taken for a wheel
  that something stopped.
- **The gyro, in every run:** `hub.imu.heading()` is (1 + g) times the real clockwise turn since
  the start, less what `reset_heading(angle)` took off; a float, as the hub's, to a millionth of a
  degree. A wall or an object that turns the robot turns the gyro too. `reset_heading` needs its
  angle and raises OSError while a drive base that uses the gyro is driving or holding: after a
  move that ends with Stop.HOLD (the default) or Stop.NONE, until `stop()` (FW
  [`drivebase.c#L938-L958`](https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/lib/pbio/src/drivebase.c#L938-L958),
  [`control.c#L28-L37`](https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/lib/pbio/src/control.c#L28-L37),
  [`pb_type_stop.c#L38-L48`](https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/pybricks/parameters/pb_type_stop.c#L38-L48)).
- **`use_gyro(True)`** stops the drive base when it changes (FW
  [`drivebase.c#L374-L399`](https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/lib/pbio/src/drivebase.c#L374-L399)).
  Each step the drive base then turns its wheels so that the gyro changes by what its reference
  does; `angle()` and `state()` give the gyro's heading, and `reset(distance, angle)` sets the
  gyro to `angle` (FW
  [`drivebase.c#L893-L936`](https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/lib/pbio/src/drivebase.c#L893-L936)).
  `reset()` now takes its distance and angle, which the simulation ignored before (the blocks
  only ever call `reset()`). As without the gyro, the drive base takes a turn that a wall or an
  object gives the robot as its own rather than fighting it.
- **In an exact run**, `use_gyro(True)` changes nothing when the program's wheel numbers are the
  robot's (a test runs a robot squaring up on a wall both ways, with and without physics). Where
  they differ, the gyro corrects the turns, as it would on the real mat: a choice beyond the
  decision's "changes nothing", because it is what the hub does.
- **On the Mats page** the switch sits under **Physics** on the Run tab and, like it, is kept only
  while the page is open. Turned on, a hint says each Run is another robot, with the robot's drift
  or the typical one ("typical, not measured"), and a new seed each Run; under the run, the page
  says how that Run's robot was off.
- **Not built here:** a Learn level's seeds (17d; ➡️ built there, `Trial.drift`), and drift in a
  team's run (a team member's input
  can carry one, but nothing sets it yet). `state()`'s speeds stay 0, as before.

### 17b: the navigator (D1 B, D2 to D4)

- **The blocks, in a new "Where am I" group of the simple blocks:**
  - "keep track of where I am: start at x … mm, y … mm, facing …°" (facing as on the Mats page:
    0° is to the right, 90° up the mat). Used again later, it says "I am here now", for example
    after squaring up on a wall;
  - "a line at x = … mm" and "a line at y = … mm": the landmarks (D3);
  - "where I am: x / y / facing", a value;
  - "drive to x …, y …": turn to face the point, then drive to it, by the estimate;
  - "turn to face …°".
- **Its Python** is a task beside the program, as the "when" blocks are (ADR 0025): a program that
  uses a navigator block runs with `run_task`, and `navigator()` joins `main()` in
  `multitask(…, race=True)`. Every 10 ms it adds the distance driven, in the direction of the gyro's
  heading (D2: the first navigator block calls `use_gyro(True)`).
- **A correction (D4):** when a colour sensor first reads black, the navigator works out where
  that sensor is, from the estimate and the sensor's place on the robot (the program's robot
  profile). If the sensor is within 80 mm of a known line, the robot's x (for a line at x) or y is
  moved so that the sensor is at the line's near edge (lines are taken as 20 mm wide, WRO's).
  Otherwise the crossing is ignored. (➡️ Refined while building 17d: only lines the sensor itself
  is crossing count; see "As built (17d)".) A program without a robot profile does not know where its
  sensors are, so it keeps track without corrections, and the page says so.
- **What it reports:** it prints `@nav` lines, its estimate every 100 ms and each correction or
  ignored crossing, the same on the hub and in the simulation, for 17c.

### 17c: the ghost (D5)

Where the robot thinks it is, from the `@nav` lines: a see-through robot in the 3D view, beside
where it is, a mark at each correction, and in the run's review the distance between the two over
time.

### As built (17b, 2026-12-09)

- `src/lib/blocks/navigator.ts`: the five blocks in a "Where am I" group of the simple blocks, and
  their Python: `nav_start`, `nav_line`, `nav_x()`, `nav_y()`, `nav_facing()`, `nav_drive_to`,
  `nav_face`, and `navigator()`, which joins `main()` in `multitask(…, race=True)` before any
  "when" block. Its constants are in Config (`NAV_GATE_MM`, `NAV_LINE_WIDTH_MM`,
  `NAV_REPORT_MS`) and the colour sensors it watches in Setup (`NAV_SENSORS`, from the program's
  robot). A crossing is "a colour sensor first sees the line", by the line blocks' own threshold
  (`sees_line`, ADR 0021).
- **MicroPython's `math` has no `hypot`** (cited in `src/lib/blocks/pybricks.ts`), so "drive to"
  works out its distance with `sqrt`; a test keeps the navigator to the `math` functions the hub
  has.
- "drive to" turns and drives twice at most: if a line put the estimate right on the way, the
  second time drives what is left, unless that is under 10 mm.
- A program with a navigator block but no "keep track of where I am" is a problem to fix; one
  whose robot has no colour sensor looking down, or that has no robot, is told it keeps track
  without the lines.
- Tested: the Python compiles; it uses only the hub's `math`; on a test mat, a robot driving up
  across a line at y = 600 makes one correction there of at most 4 mm and ends within 4 mm of where
  it is; a line it was not told about is ignored (`@nav far`).

### As built (17c, 2026-12-09)

- `src/lib/sim/nav-trace.ts` reads the `@nav` lines of a run (or of the Monitor) back: where the
  robot thought it was over time, each correction with where it then thought it was, and the
  crossings it ignored; and how far that was from where it really was.
- The 3D view (`src/lib/ldraw/view3d.ts`) draws the ghost: the robot's outline, see-through, with
  an arrow the way it thinks it faces, and an orange mark at each correction as the run reaches
  it. The Mats page's 2D view draws the ghost's way, dashed, with the same marks.
- "Where it thought it was" (`src/components/NavReport.tsx`), beside a Learn level's story and in
  the Mats page's run review: half the time within, at most and at the end, how many corrections,
  and a small chart of the distance over the run with a dot at each correction (one series, the
  site's accent colour, a crosshair to read any moment). The `@nav` lines are left out of what
  the program printed.
- The run's timeline names the navigator ("the program and the navigator") instead of showing it
  as a place of "at the same time".
- Found while looking at it: a correction set the sensor exactly at the line's edge, but the
  navigator sees the line up to 10 ms after it reaches it. It now allows for half of the last
  10 ms's travel, as the experiment did; in an exact run the estimate at the end went from 4 mm
  off to 2 mm.
- Each colour sensor that reaches a line corrects once, so two sensors side by side make two
  corrections at one line; the report counts them as times, not lines.

### As built (17d, 2026-12-09)

- **Learn unit 17, "Know where you are"** (`src/lib/learn/units/navigator.ts`), five levels on
  Parcel Town's mat, whose faint lines every 100 mm let a child read x and y:
  - 17-1 Where is the house? (a place is two numbers: "drive to" the Green house);
  - 17-2 Two stops (a flag, then a house: one "drive to" each);
  - 17-3 Keep count yourself (D1 A's idea in one level: a variable x that the program adds 100 to
    each time it drives 100 mm, until it reaches the house; what the navigator does inside);
  - 17-4 Three robots (D6: three versions of the mat, each a slightly different robot; the moves
    and turns it starts with reach the park with the first and miss with the other two; the
    navigator, steering by the gyro, reaches it with all three);
  - 17-5 Put down a little off (the robot put down 30 to 40 mm off its mark: without the lines it
    arrives as far off; with "a line at" for the mat's three black lines it stops on a 60 mm spot
    every time).
- **A version of a level can be a slightly different robot:** `Trial.drift` (and `Level.drift` for
  the first version) is the seed of the robot it draws from the course robot's drift, by 17a's
  model (`src/lib/learn/run-input.ts`).
- **Made levels** may offer the five blocks ("Where am I" in the list of blocks to offer).
- **Two corrections to the navigator, found by running the unit's levels on 30 robots:**
  - A crossing is now judged by the **sensor's own movement** since the last look, not the
    robot's heading: a line counts only when the sensor crosses it at least half squarely
    (`NAV_ACROSS`). Driving along a line it straddles, a sensor slips on and off it; turning on
    the spot over a line, the sensor sweeps across it while the robot's heading says "along".
    Judged by the heading, the first made spurious corrections (one robot ended 48 mm off), and the
    second blamed the wrong line, 73 mm away, and put y wrong by 63 mm. The nearest line the sensor
    crosses is used; a crossing near only lines it moves along is left out (`@nav along`).
  - When both sensors reach a line together, the first correction no longer counts as the second
    sensor's movement: each correction moves where every sensor was last seen too.
  - With both, a robot put down 35 to 40 mm off its mark ended within 10 mm of the spot in 9 runs
    of 9 (three placements on three robots), against 43 to 58 mm without the lines. A robot put
    down turned by 3° still ended 16 to 30 mm off: a line puts x or y right, not the heading (D4).
- Tests: `levels.test.ts` runs every level's solution (and 17-4's and 17-5's blind programs,
  which pass the first version and fail another); `navigator.test.ts` has a test for each
  correction above.
- ➡️ Since 2026-12-12 the unit also has two harder Bonus levels, 17-6 and 17-7
  ([ADR 0022](0022-learn-course.md), PR #224).

### 17e: the checks on the real hub (written 2026-12-09)

Checks 40 to 42 in `docs/compatibility.md`, and in session 5 of the maintainer's checklist page:
the gyro's heading over a square driven both ways (and the `@nav` facing it prints), a line crossed
at speed with the robot put down 30 mm off its mark, and "drive to" on a grid, then on a mat with
black lines. They wait for the maintainer's hub; the results go into `docs/compatibility.md`.

➡️ Project 3, "Where am I?" (2026-12-20, PR #304, [ADR 0033](0033-projects-in-learn.md)), puts
these blocks in five more levels on the claw robot (`tunnel-1` to `tunnel-5`); its checks 70 to
72 build on 40 to 42.
