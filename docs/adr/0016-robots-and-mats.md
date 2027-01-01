# ADR 0016: Robots and Mats: robot profiles, mats at real size, and running a program on a mat

- Status: Accepted 2026-11-07, every recommended option. Built 2026-11-07/08: steps 7a to 7d,
  the calibration helper, how sure is the robot, and a path drawn on the mat → blocks (see the
  "Built" sections). The part builder (section 7) is [ADR 0017](0017-lego-part-builder.md),
  accepted 2026-11-08 (import a model exported from BrickLink Studio), steps 10a-1 and 10a-2
  built the same day.
  Amended 2026-12-18, after a real robot drove backward: the ports a program uses are always
  shown, a program with no robot is offered one and asked about before Run, and a new program
  starts with the robot last opened (see
  [the amendment](#amendment-2026-12-18-the-robot-a-program-is-for-after-a-real-robot-drove-backward)).
  Amended 2026-12-19, the maintainer's ask: a sensor block the child adds takes its port from the
  program's robot (see
  [the amendment](#amendment-2026-12-19-new-sensor-blocks-take-the-robots-ports)). Amended again
  the same day with the PR #289 follow-ups, approved by the maintainer as proposed: after another
  robot is chosen, the page offers to move the blocks to the new robot's ports (see
  [the amendment](#amendment-2026-12-19-move-the-blocks-to-another-robots-ports)), and a new
  motor block takes the robot's claw, never a wheel (see
  [the amendment](#amendment-2026-12-19-new-motor-blocks-take-the-robots-ports)), and the port
  picker names the robot's devices (see
  [the amendment](#amendment-2026-12-19-the-port-picker-names-the-robots-devices)).
  ➡️ The five amendments of 2026-12-18 and 2026-12-19 are built (PRs #281, #289, #295, #296 and
  #298), all on production by 2026-12-19 (releases #288, #291 and #300).
  Amended 2026-12-23: a run on the mat that is still being worked out can be stopped (see
  [the amendment](#amendment-2026-12-23-a-stop-button-for-a-run-on-the-mat)).
- Date: 2026-11-07
- Replaces: the one-line plan for milestone 7 ("Mat profiles with drag-and-drop objects") in
  [docs/roadmap.md](../roadmap.md)
- Builds on: [ADR 0004](0004-millimetre-units.md) (millimetres, which this ADR completes for angles
  and time), [ADR 0008](0008-block-editor.md) and [ADR 0010](0010-simple-blocks.md) (the drive base
  the blocks make), [ADR 0011](0011-save-load-github.md) (program files and GitHub),
  [ADR 0014](0014-python-editing-on-blocks-page.md) (every program is blocks)
- ➡️ Extended by:
  - [ADR 0020](0020-physics-on-the-mat.md): physics on the mat (solid objects stop the robot or
    are pushed, moving parts and a claw, a run in 3D);
  - [ADR 0021](0021-find-the-place-on-the-mat.md): the Path tab's line and wall moves, and the
    walls stopping the robot;
  - [ADR 0026](0026-two-robots.md): two robots on one mat;
  - [ADR 0027](0027-navigation.md): "drive like a real robot", one robot with the measured drift
    inside a run;
  - [ADR 0028](0028-step-through-a-run.md): stepping through a run, with its sensor readings;
  - [ADR 0037](0037-ports-from-the-hub.md): the robot's ports filled in from the hub.

## Context

On 2026-11-07 the maintainer asked for a plan, in their words:

- the bar at the top has **Blocks**; add **Robots** and **Mats**;
- in **Mats**, choose a robot made in **Robots** and run it on a mat;
- every robot has clear dimensions (width, length, height), because turns and angles are computed
  from them, plus the wheel size, the speed per second (when typed in by hand), and anything else
  that is needed;
- later, build the robot from LEGO parts, like BrickLink's tools or other sites that build a robot
  from parts;
- in **Mats**, upload a real-size PDF and test the robot on it.

They pointed at their earlier project, [lumduan/wro-2026](https://github.com/lumduan/wro-2026)
(MIT, same author as MatPilot), and asked to reuse what fits.

### What wro-2026 is, and what MatPilot can reuse

Read on 2026-11-07 at commit `46d8f28`. It is a Python analysis toolchain for a WRO 2026
RoboMission Elementary team, with no web page. It measures the official mat PDF, models the field
and the scoring, and estimates what a robot must achieve. Useful here:

| From wro-2026                                                       | Use in MatPilot                                                                                                                                                                                                                     |
| ------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `CLAUDE.md` §5.2, units and frames                                  | The MAT frame: origin at the mat's bottom-left corner, `+X` right, `+Y` up, heading `0° = +X`, counter-clockwise positive. A robot's pose `(x, y, θ)` is taken at the midpoint between its drive wheels. Adopted as is (section 2). |
| `tools/pdf_extract.py`, `docs/EXTRACTION_REPORT.md`                 | How to read a mat PDF's real size: the page's TrimBox (else CropBox, else MediaBox), in points of 1/72 inch, so mm = pt × 25.4 / 72, and the page rotation.                                                                         |
| The same report, on the WRO 2026 Elementary mat                     | A test target: its TrimBox is 6695.43 × 3240 pt, which is **2361.999 × 1143.000 mm**; one page, vector artwork (50,479 paths) with 4,448 small images, CMYK, 9.4 MB. MatPilot must read the same size from it.                      |
| `sim/geometry.py`                                                   | Oriented rectangles and the separating-axis test (a footprint wholly inside an area, or touching one), ported to TypeScript for "is the robot inside the start area" and "did it leave the mat".                                    |
| `docs/PHASE7_CONSTRAINTS.md` §1 and §2, `docs/citations.json`       | The WRO robot limits, quoted with rule numbers, and the start-area check for a robot turned by θ: `w·cos θ + l·sin θ ≤ 250` and `w·sin θ + l·cos θ ≤ 250` (mm).                                                                     |
| `docs/FIELD_TEST_PLAN.md` P3 (odometry drift per metre and per 90°) | Optional robot fields for a later "how sure is the robot" view: the spread of where the real robot may end, not just one line.                                                                                                      |
| `robot/robot_io_spike.py`                                           | A reminder confirmed by MatPilot's own citations: Pybricks turns clockwise for a positive angle, so the MAT frame (counter-clockwise positive) negates it at the boundary.                                                          |

Not reused: the scoring model, the travel and strategy models, and the WRO documents themselves.
wro-2026 does not commit the WRO PDFs (they are © World Robot Olympiad Association), and MatPilot
must not ship them either: a user uploads their own copy.

The WRO rule values used below come from wro-2026's quotes of the _WRO 2026 RoboMission General
Rules_, version January 15th 2026 (sha256 `90a28d8b…`, re-checked there on 2026-07-27):

- §5.1, p6: "maximum robot dimensions before the robot starts a run are 250mm x 250mm x 250mm";
- §10.1, p13: "Each robot attempt is 2 minutes";
- §7.8, p10: the start area "is exclusively the white area within a coloured border".

### What MatPilot has today

- The simple blocks build one drive base from "set movement motors" (default ports A and B) and
  "set wheel size" (default 56 mm wheels, 112 mm axle track) ([ADR 0010](0010-simple-blocks.md),
  `src/lib/blocks/generator.ts`).
- The Pybricks facts a simulation needs are already cited in `src/lib/blocks/pybricks.ts`, at
  pybricks-micropython v4.0.1 (`4104553405decb0384bcfb030fbfcb4b5a9854cc`): the drive base's
  sizes, `straight`/`turn`/`drive`, a positive turn being clockwise, `settings()`, and the default
  speeds (40 % of the top speed straight, 33 % turning).
  ➡️ Re-cited at v4.1.3 since 2026-11-08 (PR #49), when the tested baseline moved
  ([ADR 0018](0018-usb-connection.md), Consequences).
- New for this ADR, at the same commit: SPIKE Prime's medium and large motors are treated as the
  Technic M and L angular motors
  ([servo_settings.c#L340-L346](https://github.com/pybricks/pybricks-micropython/blob/4104553405decb0384bcfb030fbfcb4b5a9854cc/lib/pbio/src/motor/servo_settings.c#L340-L346)),
  whose rated top speed is 1000 °/s
  ([servo_settings.c#L300-L315](https://github.com/pybricks/pybricks-micropython/blob/4104553405decb0384bcfb030fbfcb4b5a9854cc/lib/pbio/src/motor/servo_settings.c#L300-L315)).
  So a robot's default speeds follow from its wheels: with 56 mm wheels the wheel's top speed is
  1000 × π × 56 / 360 ≈ 489 mm/s, and the default straight speed 40 % of that, about 196 mm/s.
  The drive base takes the slower motor's limits and makes its default speeds 40 % (straight) and
  33 % (turning) of the top speed, in its own units
  ([drivebase.c#L64-L78 and #L105-L108](https://github.com/pybricks/pybricks-micropython/blob/4104553405decb0384bcfb030fbfcb4b5a9854cc/lib/pbio/src/drivebase.c#L64-L108));
  how a motor's degrees become the drive base's millimetres and degrees, and its accelerations,
  are checked line by line when this is built and cited where the code uses them.

### Libraries checked on 2026-11-07

| Need                   | Candidate                                              | Licence    | Size (gzipped)                                                         | Notes                                                                                                                        |
| ---------------------- | ------------------------------------------------------ | ---------- | ---------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| Draw a PDF in the page | `pdfjs-dist` 6.5.438 (Mozilla pdf.js)                  | Apache-2.0 | about 133 KB, plus a 370 KB worker, plus WebAssembly decoders and data | Self-hosted like Blockly's media. Has a colour-management module for CMYK mats like WRO's. Loaded on the Mats page only.     |
| Run Python in the page | `@micropython/micropython-webassembly-pyscript` 1.29.0 | MIT        | about 199 KB WebAssembly plus a 110 KB loader (before gzip)            | MicroPython's own WebAssembly port: `runPython`, a file system for the program's files, JavaScript modules. In a Web Worker. |

Both fit the CSP that exists: workers and WebAssembly from this site (`'self'`,
`'wasm-unsafe-eval'`). No new origin is needed. pdf.js is used with its `eval` path off. Whether
any part of either needs `blob:` URLs is checked when building; if it does, that is a CSP change
reported before it is made.

## Proposal

### 1. Pages

The bar at the top of the full-window pages gets three places: **Blocks · Robots · Mats** (on a
phone, a menu). Robots and Mats are full-window pages like Blocks, in the `(studio)` group.

    ┌ MatPilot  [Blocks] [Robots] [Mats] ─────────────────────────────── Connect hub ┐
    │ Robots: [Rover 1 ▾] [+ New] [Copy] [Delete]                                     │
    │ ┌ top view, to scale ──────────────┐  Body      width 160  length 200  height 120 │
    │ │        front ▲                   │  Wheels    diameter 56  width 14  track 112  │
    │ │   ┌──────────────────┐           │  Axle      84 mm from the back              │
    │ │   ██      ●       ██  ← wheels   │  Motors    left A ↺   right B ↻   type L    │
    │ │   │   ○ colour C    │            │  Sensors   colour C (40 ahead, 0 left) ...  │
    │ │   └──────────────────┘           │  Speed     auto: about 196 mm/s     [edit]  │
    │ │  turning circle ◯ r = 141 mm     │  Checks    fits 250 mm cube ✓, start 0° ✓   │
    │ └──────────────────────────────────┘                                            │
    └─────────────────────────────────────────────────────────────────────────────────┘

    ┌ MatPilot  [Blocks] [Robots] [Mats] ─────────────────────────────────────────────┐
    │ Mat: [WRO 2026 Elementary ▾] [Upload PDF or image]   Robot: [Rover 1 ▾]          │
    │ ┌ the mat at real size: zoom, pan, mm grid ───────────────────────────────────┐ │
    │ │  ▭ start area                     ╭──→ path of the run                     │ │
    │ │  [robot]─────────────────────────╯                                          │ │
    │ └─────────────────────────────────────────────────────────────────────────────┘ │
    │ ▶ Run "main" on the mat   ⏸  ⏮  time ━━━━●━━━━ 12.4 s / 120 s   x 812 y 305 θ 90° │
    └─────────────────────────────────────────────────────────────────────────────────┘

### 2. Frames, units and angles (completes ADR 0004)

- Lengths in millimetres, angles in degrees, times in seconds in the models (milliseconds only
  where Pybricks uses them, converted at the boundary and cited).
- **MAT frame** (from wro-2026): origin at the mat's bottom-left corner, `+X` right, `+Y` up,
  heading `0° = +X`, counter-clockwise positive. The screen's `+Y` points down; that flip happens
  only where the mat is drawn.
- **ROBOT frame:** origin at the midpoint between the drive wheels (the point the robot turns
  around), `+X` forward, `+Y` to the robot's left. A robot's pose on a mat is `(x, y, θ)` of that
  point.
- Pybricks turns clockwise for a positive angle (cited in `pybricks.ts`), so a turn of `+90` in a
  program is `θ − 90°` in the MAT frame.

### 3. Robots

A robot profile, saved in this browser and as a `.matpilot-robot.json` file:

| Group        | Fields                                                                                                                                                                                   | Why                                                                                   |
| ------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| Name         | name; notes                                                                                                                                                                              |                                                                                       |
| Body         | width, length, height (mm); the axle's distance from the back (mm)                                                                                                                       | The footprint drawn on the mat, the turning circle, the size checks                   |
| Wheels       | diameter, width (mm); axle track: centre to centre of the two wheels (mm)                                                                                                                | Distance and turning, exactly as `DriveBase(…, wheel_diameter, axle_track)` uses them |
| Drive motors | left and right ports; which one is mounted turned round; the motor type (SPIKE large, medium)                                                                                            | The top speed (1000 °/s for both, cited above) and the ports the blocks use           |
| Other motors | port and a name each ("arm", "claw")                                                                                                                                                     | Names in the blocks; shown, not moved, on the mat at first                            |
| Sensors      | type (colour, distance, force), port, position in the ROBOT frame (mm), facing (down, forward, …)                                                                                        | Where the colour sensor reads the mat; drawn on the robot                             |
| Speed        | **auto** (from the motor and the wheels, by the firmware's own rules) or **typed in / measured**: straight speed (mm/s), acceleration (mm/s²), turn rate (°/s), turn acceleration (°/s²) | The run on the mat takes as long as the real one                                      |
| Optional     | mass (g); drift per metre (mm) and per 90° (°), measured                                                                                                                                 | Rules that limit weight; later, the spread of where the real robot may end            |

Shown, computed, never typed:

- mm per wheel degree, and the top and default speeds;
- the **turning circle**: the farthest corner from the turning point, which is the room the
  robot needs to turn on the spot;
- the size checks of a chosen **rules profile** (D9): for WRO 2026 RoboMission, fits the
  250 × 250 × 250 mm envelope (§5.1), and fits the 250 mm start area at a chosen heading;
- a calibration helper, later in this milestone: MatPilot makes two short programs (drive
  1000 mm; turn ten times), the child runs them and types what they measured, and MatPilot
  corrects the wheel diameter and the axle track. A ruler beats a typed guess. ➡️ Built
  2026-11-07: see "Built: the calibration helper" below.

The profile is the **contract** that the Mats page reads, and that a future part builder (section 7) would write. Building it first wastes nothing.

### 4. A program uses a robot

- On `/blocks`, a **Robot** choice beside the tabs. The program file (version 3) keeps a copy of
  the chosen robot, so a teammate who loads the program from a file or GitHub gets the robot too.
- The generator takes the drive ports, wheel diameter and axle track from the robot. The
  existing "set movement motors" and "set wheel size" blocks stay, and override the robot when a
  program has them (the page says so). Programs with no robot work as today. ➡️ They still run
  as before, but since 2026-12-18 the page shows their default ports as a warning, offers the
  robots, and asks before Run (the amendment of 2026-12-18). Since 2026-12-19 a sensor block the
  child adds also takes its port from the robot (the amendment of 2026-12-19), and after another
  robot is chosen the page offers to move the blocks to its ports (the follow-up of that day); a
  new motor block takes the robot's claw, never a wheel (the second follow-up), and the port
  picker names the robot's devices (the third).

### 5. Mats

- **Upload a PDF** (the real size comes from the file's TrimBox, as wro-2026 measures it) or
  **an image** (PNG, JPEG; its size typed in, in mm). A PDF with several pages asks which page.
- The PDF is drawn once, in the page, to a picture of a fixed resolution (about 2 pixels per mm,
  lower when a phone's canvas limit needs it), and kept in this browser with the PDF (IndexedDB:
  a WRO mat is about 9.4 MB). Nothing is uploaded anywhere.
- The mat view: zoom and pan, a millimetre grid, the MAT frame's coordinates under the pointer, a
  ruler (distance and angle between two points), and areas the user draws (start area, targets,
  "keep out") with a name each.
- **Place the robot:** drag it, turn it by a handle, snap it to a start area; the pose shows as
  `x, y, θ`, and the start-area check turns red when the footprint leaves the area.
- Mats are kept in this browser and saved and loaded as files. They are **not** saved to GitHub
  by default: a WRO mat is © WRO and a team repository may be public, and the files are large.
  ➡️ **Changed the same day (D5):** mats can be saved to GitHub too, to a public repository only
  after a tick ([the amendment](#amendment-2026-11-07-robots-and-mats-on-github-d5-changed)).

### 6. Run a program on a mat (simulation)

- **The same Python the hub runs**, run by MicroPython (WebAssembly) in a Web Worker, with a
  simulated `pybricks` package in place of the firmware. It implements only the names the
  generator uses (the list in `pybricks.ts`), each following the cited firmware behaviour:
  `DriveBase.straight`/`turn` with speed ramps from `settings()`, `drive`, `stop`, `brake`, motor
  angles, `wait`, `StopWatch`, `print`.
- **Virtual time.** The program runs as fast as the computer can; every waiting call moves a
  virtual clock, and each Pybricks call costs a small fixed step, so a loop that only reads a
  sensor still moves time on. The run stops at the rules profile's time limit (WRO: 2 minutes,
  §10.1) or when the program ends. A program stuck with no Pybricks call is stopped after a few
  seconds of real time.
- **The result is a timeline:** the pose over time, the motors, what was printed, each sensor
  reading. The page plays it back on the mat: play, pause, a time slider, the robot's footprint,
  its path, and warnings: left the mat, entered a "keep out" area, time ran out, ended outside
  the target.
  ➡️ As built (7c) a run keeps no sensor reading; since 2026-12-08 a run stepped through on a
  Learn level keeps each one as it changes ([ADR 0028](0028-step-through-a-run.md), `readings`).
- **Honest about what it is:** a kinematic model. The robot moves exactly as told: no slipping,
  no bumping into objects, no battery. The page says so, and the calibration helper and the drift
  fields (later) narrow the gap. ➡️ Both built 2026-11-07: see "Built: the calibration helper" and
  "Built: how sure is the robot" below. ➡️ Since 2026-11-30 the walls stop the robot
  ([ADR 0021](0021-find-the-place-on-the-mat.md), step 14a), and with physics, on by default,
  solid objects stop it or are pushed ([ADR 0020](0020-physics-on-the-mat.md), step 13a).
- **Sensors, in a second step:** the colour sensor reads the mat picture under its position
  (reflection and colour from the pixels, with Pybricks' colour rules cited when built). Distance
  sensors and objects on the mat come later. ➡️ Built as 7d on 2026-11-07, together with the
  distance and touch sensors and solid objects: see "Built: step 7d" below.
- Blocks that need a real device and have no simulation yet (the Xbox controller, for one) end
  the run with a clear message. Later, a controller plugged into the computer (the browser's
  Gamepad API) could drive the robot on the mat live.

### 7. Later: building the robot from parts

A part builder like BrickLink's is a large project of its own: a library of part shapes in 3D, a
3D view, snapping parts together, and working out the wheels, the sensors and the size from the
model. It gets its own ADR after research into the open part library LEGO builders use (LDraw: its
licence, file formats, and size) and into what can be imported from BrickLink's tools. Its output
is a robot profile (section 3), so everything above keeps working. ➡️ That ADR is
[ADR 0017](0017-lego-part-builder.md), proposed and accepted 2026-11-08 (import a model exported
from BrickLink Studio as LDraw, rather than a builder of MatPilot's own); its first step, a robot
profile from a model, was built the same day.

### 8. Order of work

```
7a Robots page + profiles ──┬──→ 7c Run on a mat ──→ 7d Colour sensor from the mat
                            │          ▲
7b Mats page ───────────────┴──────────┘
   (upload, view, place, measure)
7a + Blocks ──→ program uses a robot (part of 7a)
later: draw a path on the mat → blocks;  how sure is the robot (drift);  part builder (own ADR)
(built 2026-11-07/08: 7d with distance and touch, the calibration helper, how sure is the robot,
a path drawn on the mat → blocks)
```

## Decisions for the maintainer

- **D1, pages:** Blocks · Robots · Mats in the top bar, as asked (recommended).
- **D2, robot fields:** the fields in section 3 (recommended). Anything to add or drop?
- **D3, speed:** **auto** from the motor and the wheels by the firmware's rules, which you can
  replace with numbers typed in or measured; plus the calibration helper (recommended).
- **D4, programs and robots:** a program chooses a robot and its file keeps a copy; the "set
  movement motors" and "set wheel size" blocks still override it (recommended).
- **D5, mats:** PDF at real size, and images with the size typed in; kept in this browser and as
  files, not on GitHub by default (recommended). (Changed 2026-11-07: mats, like robots, can be
  saved to GitHub; see the amendment.)
- **D6, simulation engine:**
  - (a) the same Python as the hub, run by MicroPython in the page with a simulated Pybricks
    (recommended: one truth, whatever blocks or Python wrote it);
  - (b) a new interpreter of the blocks in TypeScript (easier to light up the running block, but a
    second copy of what every block means, which can drift from the generator).
- **D7, first simulation scope:** the drive base, motors as numbers, time limit, leaving the mat
  and the areas; the colour sensor next; distance sensors and objects later (recommended).
- **D8, order:** 7a → 7b → 7c → 7d as in section 8; the part builder later with its own ADR
  (recommended).
- **D9, rules profiles:** an optional rules profile per mat; the first is WRO 2026 RoboMission
  (250 mm envelope, 250 mm start area, 2-minute run), its values quoted with rule numbers
  (recommended). Others (school games, FLL) can be added the same way.

## Decision

The maintainer accepted every recommended option on 2026-11-07 (D1 to D9). On D2, in their
words: build the fields as recommended first; using them will show what to add or drop.

## Built (2026-11-07): step 7a, the Robots page and a program that uses a robot

- **Pages:** `/robots` (➡️ `/robot` since 2026-12-07: a static export served the page's data as
  `/robots.txt`, the file search engines read; `/robots` still arrives there, `src/lib/moved.ts`) beside `/blocks`; the top bar has **Blocks · Robots** (Mats comes with
  7b), as links on a wide screen and a small menu on a phone (`src/components/StudioNav.tsx`).
- **Robot profiles** (`src/lib/robots/profile.ts`): every field of section 3, kept in this browser
  (`src/hooks/useRobots.ts`, `matpilot.robots.v1`) and saved and loaded as
  `.matpilot-robot.json` files. A loaded robot that is already here is opened, not added twice.
  Every change is kept at once; a value out of range is marked in red with what to type, and
  such a robot cannot be chosen for a program until it is fixed.
- **Speeds** (`src/lib/robots/motion.ts`): auto, by the firmware's rules, each cited at v4.0.1:
  top speed from the motor's rating, 2000 °/s² motor acceleration, the drive base's ¾ of it, its
  40 % and ⅓ defaults, and the mm and degree scales. With SPIKE motors, 56 mm wheels and a 112 mm
  axle track: 195 mm/s and 733 mm/s² straight, 167 °/s and 750 °/s² turning, top 489 mm/s and
  500 °/s. "Type it in" starts from those numbers. ➡️ Re-cited at v4.1.3 since 2026-11-08
  (PR #49); the numbers did not change.
- **Shape and checks** (`src/lib/robots/shape.ts`, `rules.ts`): the footprint of body and wheels,
  the turning circle (152.6 mm for the default robot), and the WRO 2026 RoboMission Elementary
  checks (250 mm cube, the start area at a heading from 0° to 90°, 1.5 kg, 4 motors), each with
  its quoted rule. `src/lib/geometry/rect.ts` is the port of wro-2026's oriented rectangles,
  ready for the mats.
- **The drawing** (`src/components/robots/RobotDrawing.tsx`): to scale, front up, with the
  wheels, the turning point, the sensors and the turning circle.
- **A program uses a robot (D4):** a **Robot** choice at the end of the tab row on `/blocks`. The
  program's meta keeps a copy of the robot (so Undo, Save, Load and GitHub carry it), and the
  program file becomes version 3 only when it has a robot. The generator takes the drive ports,
  wheel diameter, axle track and which motor is mounted turned round from the robot; "set
  movement motors" and "set wheel size" in the program still win, and the choice says "blocks
  win" when they do. When the robot changes on the Robots page, the choice offers **Update**; a
  program loaded with a robot that is not here offers **Keep**.
- **Decided while building:**
  - a program file saved before robots keeps the robot chosen in this browser (a family usually
    has one robot), instead of dropping it; ➡️ **superseded 2026-12-18** (decision 4 of the
    amendment): an opened program keeps exactly the robot it was saved with, none included. A
    file without a robot cannot say whether it was saved before robots or with No robot, and
    taking this browser's robot hid that it had none;
  - Start over keeps the robot: a new program for the same robot; ➡️ **superseded 2026-12-18**
    (decision 4): Start over starts with the robot last opened on the Robots page;
  - the other motors' names are kept and shown on the Robots page; the blocks do not use them
    yet;
  - the calibration helper (section 3) is not built yet. ➡️ Built later the same day (see "Built:
    the calibration helper").
- **Tests:** unit tests for the profile, its file, the speeds (against the firmware's numbers
  above), the shape, the checks, the geometry, the generator with a robot (compiled with the
  real compiler), and the program file and meta with a robot. Headless Chromium on the production
  build: make and edit a robot, the checks, file save and load, the nav, choosing the robot on
  `/blocks` (the drive base in `setup.py` follows it, it survives a reload, **Update** works), a
  program file saved with it (version 3), phone width with no sideways scroll, and the dark
  theme.

## Built (2026-11-07): step 7b, the Mats page

- **Page:** `/mats`, and **Mats** in the top bar. The mat fills the window; a panel beside it
  (below it on a phone) holds the mat, the robot and the tools.
- **Adding a mat** (`src/hooks/useMats.ts`, `src/components/mats/AddMatDialog.tsx`): a PDF's real
  size comes from its TrimBox, read from the file's bytes when written as plain text, else from
  the page pdf.js shows (`src/lib/mats/pdf-box.ts`); a page with a bleed is cut to the trim box. A
  PDF with several pages asks which. A picture (PNG, JPEG, WebP) gets its width typed in, the
  height following its shape. The dialog says where the size came from, and the page shows it.
- **pdf.js** (`src/lib/mats/picture.ts`): `pdfjs-dist` 6.5.438, loaded only when a mat is added or
  read from a file. Its worker, WebAssembly decoders, ICC profile and character maps are copied to
  `out/vendor/pdfjs/` by `scripts/vendor-assets.mjs`, with their licences; `verify-export.mjs`
  requires the worker. Decided while building:
  - the worker is served as `pdf.worker.min.js`, not `.mjs`, because some static hosts (this
    project's own preview, nginx) serve `.mjs` as plain bytes, which browsers refuse for a
    module worker;
  - pdf.js's standard fonts are not served (some are under a GPL-based licence); fonts a PDF names
    without carrying are drawn with the computer's own, which a mat's pictures do not need;
  - pdf.js 6 has no `eval` path, and its script engine is not served;
  - (2026-12-28) the page and the worker use pdf.js's build for older browsers
    (`pdfjs-dist/legacy/build/`). Its ordinary build calls functions that came to browsers in 2025
    and 2026 (`Map.prototype.getOrInsertComputed`, `Math.sumPrecise`), so on a browser a year old
    no PDF mat could be added, the example mat neither. The build for older browsers still wants
    `Promise.withResolvers` (`src/lib/mats/older-browsers.ts`), and `scripts/vendor-assets.mjs`
    writes the worker's newest syntax the older way. It is 20 KB more for the page and 10 KB more
    for the worker (gzipped), only when a mat is added. What was tried where is in
    [compatibility.md](../compatibility.md#how-old-a-browser-may-be).
    No CSP change was needed: the worker and the decoders come from this site.
  - (2026-12-29) `isOffscreenCanvasSupported` is off: the worker hands over a PDF's pictures as plain
    pixels, not as bitmaps on the graphics card. With them the example mat was kept as a black
    sheet, every time, in Chrome 160 on Linux with an Intel Arc A380; as pixels the picture is the
    one drawn without a graphics card, to the last pixel (this one
    card tried, no other);
- **The picture** is drawn once at 2 pixels per mm (less when it would pass 16 million pixels),
  kept as a PNG in IndexedDB with the source file (`src/lib/mats/store.ts`), so reopening is
  fast and a colour sensor can read exact colours later.
- **The view** (`src/components/mats/MatView.tsx`): the picture on a canvas, and over it, in the
  MAT frame, a 100 mm grid, the areas, the robot, and a ruler. Drag the mat to move it, wheel or
  two fingers to zoom, **Fit** to see it all; the pointer's x and y in mm show in a corner.
  Tools: **Move** (drag the robot, or turn it by its round handle; 1° steps, 15° with Shift),
  **Ruler** (distance and angle), **Area** (draw a rectangle: the first is the start area, the
  next ones targets; each can be renamed or made a keep-out area). With the keyboard: arrows move
  the robot 1 mm (10 with Shift), `[` and `]` turn it.
- **The robot on the mat** (`src/lib/mats/pose.ts`): chosen from the Robots page (only robots
  with no problems); placed in the start area if there is one; its pose as x, y and facing; checks
  "on the mat" and "wholly inside the start area" (body and wheels, with the oriented-rectangle
  test); **Put it in the start area** centres its outline there.
- **Files:** a `.matpilot-mat.json` holds the description and the source file (base64), so the
  mat can be drawn again elsewhere; a WRO mat's file is about 13 MB. Mats are not saved to GitHub
  (D5). ➡️ They can be since the amendment of the same day (D5 changed, below).
- **Not built yet:** running a program on the mat (7c), the colour sensor (7d), objects on the
  mat, and turned areas (areas are square to the mat's edges). ➡️ 7c, 7d and solid objects were
  built the same day (sections below); turned areas are still not built.
- **Tests:** unit tests for the PDF size rules (wro-2026's WRO 2026 figure, a bleed, no trim box,
  a turned page, finding the trim box in bytes), the picture resolution, the mat file, and the
  robot on a mat. Headless Chromium on the production build with the CSP, with generated PDFs: a
  WRO-size trim box inside a 3 mm bleed becomes a 2362 × 1143 mm mat with the bleed cut off and
  its green start square, black line and red target at their places; a start area drawn; the
  robot placed in it, dragged 300 mm out (the check turns ✗), turned, put back, turned by the
  handle; the ruler (1500 mm, 0°); a reload (all kept); a mat file saved and loaded; a two-page
  PDF (page 2, 420 × 297 mm); a picture (1200 × 600 mm typed); a phone (no sideways scroll); no
  errors, and no request outside this site. The real WRO PDF was not available to the test (its
  download link returned a web page), so it is the maintainer's check.

## Built (2026-11-07): step 7c, running a program on a mat

- **Where:** **Run a program on the mat** in the Mats page's panel. The program is the one the
  Blocks page last made (it hands its Python files over in this browser, `src/lib/sim/handoff.ts`),
  or a program file loaded there (`.matpilot.json` files carry their Python). A program whose
  blocks still have problems is not run, as on the hub.
  ➡️ **Changed 2026-12-04, after a security review:** a loaded file's Python is made again from its
  blocks (`src/lib/blocks/headless.ts`), as the Blocks page makes it, and the Python the file
  carries is never run, since a file can carry any Python beside its blocks. A file whose blocks
  have a problem says which, as before.
- **How (D6):** the program's own Python runs in MicroPython's WebAssembly port
  (`@micropython/micropython-webassembly-pyscript` 1.29.0-6, MIT, served from
  `/vendor/micropython/`) in a Web Worker (`src/lib/sim/sim.worker.ts`). A simulated `pybricks`
  package (`src/lib/sim/pybricks.ts`) stands in for the firmware; its constants come from the
  blocks' own option lists. Every call goes to a TypeScript engine on a virtual clock
  (`src/lib/sim/engine.ts`), cited to the firmware for what it follows.
- **The engine:** the program's numbers (its DriveBase wheel diameter and axle track) turn
  distances into motor degrees; the robot's numbers on the mat turn motor degrees into movement.
  When they differ, the robot goes too far or not far enough, as it would, and the page explains
  why. Moves ramp at the drive base's accelerations; `drive()` runs until stopped; a motor command
  on a wheel takes it from the drive base; a negative `run_angle` speed turns the other way. Each
  read costs 1 ms of virtual time, so a loop that only reads still moves the clock on.
- **Decided while building:**
  - **Stopping:** at the time limit (the rules profile's run time, else 120 s) the simulated
    `pybricks` raises SystemExit, as the hub's stop button does, so the program's `finally`
    stops its motors. A JavaScript exception could not: MicroPython's WebAssembly port ends the
    whole run on one, without running `finally` (found in testing).
  - **A program that never waits** (a loop with nothing in it) is stopped after 30 s of real
    time, and the page says so. ➡️ Since 2026-12-23 Stop ends it sooner (the amendment below).
  - **Sensors read nothing yet** (7d): no colour, nothing in range, no press; the page lists the
    sensors a program read. ➡️ SUPERSEDED THE SAME DAY by 7d: sensors read the mat (see "Built:
    step 7d" below); the page now lists only sensors the robot does not have.
  - **The Xbox controller** ends the run with a message: the mat cannot drive it yet.
    ➡️ Since 2026-12-03 a run can carry a driver's recording (ADR 0022, unit 8), and then the
    program's controller plays it back; the Mats page's runs have none, so this still holds there.
  - Stop, brake and hold all stop at once; nothing slips or bumps.
- **The result** (`src/lib/sim/review.ts`): how the run ended (finished, time limit, an error
  with its file and line, something not supported), whether the robot stayed on the mat, touched
  a keep-out area, ended inside a target, where it ended, what it printed and showed, and how the
  program and the robot differ. The path is drawn on the mat; a bar plays it back (1× to 8×),
  with a time slider. **Back to the start** puts the robot back to be moved again.
- **Tests:** engine unit tests (straight, clockwise turns, bigger wheels, drive, other motors, a
  wheel motor taking over, the time limit, frames); MicroPython itself in the unit tests, in Node:
  hand-written programs, a program in tabs, the time limit with `finally`, the stop watch and
  sensors, Python errors with their line, the controller; and the generator's "every simple
  block" and "every detailed block" programs now also run on a simulated mat with no Python
  error. Headless Chromium on the production build: the Blocks page hands over the tabs-check
  program; it runs (the result shows about 0.2 s after Run), its square ends where it started,
  facing 0°; playback; the same program from its file; with 62.4 mm wheels instead of 56 mm the
  square opens up (each turn 100.3°) and the page says why.
- **Found while testing:** the global `main { flex: 1 }` rule made the Mats page as tall as its
  panel, hiding the playback bar below the window; the page is now fixed to the window's height.

## Built (2026-11-07): step 7d, sensors read the mat

- **The colour sensor** (`src/lib/sim/sensors.ts`) reads the mat's picture under it: the page
  draws the picture at 1 pixel per millimetre once per run (only for a robot with a colour
  sensor; mats up to 16 m² are read) and averages a spot of 4 mm radius. From there it follows
  the firmware in the same whole-number steps, cited line by line in the file:
  `reflection()` is the average of the raw red, green and blue in per cent; `color()` converts to
  hue, saturation and value, shifts low hues, doubles low saturation, lifts low values, and picks
  the nearest of the colours it may detect (by default red, yellow, green, blue, white and none;
  `detectable_colors()` changes the list), with the saturation heuristic: a grey measurement
  matches the nearest grey by value, any other the nearest colour by hue. `hsv()` gives the same
  numbers.
  - **The one estimate:** how a printed colour becomes the sensor's raw values. The picture's red,
    green and blue (0 to 255) are taken as raw values in proportion (255 → 1024). A real sensor
    depends on its height, the paper and the room's light, so the page says to set thresholds on
    the real mat. `ambient()` reads 0.
- **The distance sensor** measures along where it looks to the nearest wall or solid object: the
  mat's edges count as walls (a competition table has them), and beyond 2000 mm it gives 2000, as
  the firmware does. **A touch sensor** is pressed when a wall or a solid object is within 5 mm
  ahead of it (`force()` then reads 5 N, `distance()` 2 mm: estimates of a firm press).
- **Solid objects:** a new kind of area, **Solid object** (`object` in the mat file; older files
  read as before). Drawn like any area, it is what the distance and touch sensors find.
- **Decided while building:**
  - **The robot does not stop at walls or objects**: it drives through them, as before. The
    result says "Ran into “Box” at 4.3 s (on the mat it drives through)", in the same list as the
    keep-out areas. Stopping at an object needs contact physics; not planned.
    ➡️ **Superseded 2026-11-30:** the walls stop the robot (ADR 0021, step 14a), and with
    physics, on by default, solid objects stop it or are pushed (ADR 0020, step 13a).
  - **Where a sensor must look:** a colour sensor reads the mat only looking down; a distance or
    touch sensor only looking forward, back, left or right. A program that reads a sensor the
    robot does not have on that port, or that looks the wrong way, reads nothing (no colour,
    2000 mm, no press), and the result names it: "The program reads a colour sensor on port C,
    which the robot does not have…". The run goes on.
- **Tests:** the firmware steps (white, black, the printed red, yellow, green and blue, grey, a
  saturation of 73 where a hand calculation gave 75, reflection 32 for a full red alone), the spot with
  y up, the ray to a wall and to a box and its cap, touching; in MicroPython in Node: a line
  follower that stops about 40 mm on, a robot that drives until its touch sensor presses a box
  (the wheels stop at 195 to 200 mm), a list of detectable colours, a distance sensor looking
  down named in the result; the review of an object run into. Headless Chromium on the production
  build with the CSP: a 1200 × 600 mm picture with a blue patch and a black line, a solid object
  drawn and named Box; the program prints `start Color.WHITE 100 680`, `patch 95 Color.BLUE`,
  `line 393 Color.NONE 287`, `end 0`, and the result says it ran into "Box" at 4.3 s; with the
  robot's colour sensor moved to port F, the page names the missing sensor on port C.

## Built (2026-11-07): the calibration helper

- **Where:** **Measure on the floor…** on the Robots page (for a robot with no problems), a
  dialog with its own hub connection: it connects, runs each program, stops it, and lets the hub
  go when it closes.
- **The two programs** (`src/lib/robots/calibrate.ts`, each Pybricks name cited there) follow the
  hub code rules (config block, ports named once, every motor stopped in `finally`), wait 1 s so
  hands can come away, and use the robot's numbers on the page now, which the dialog shows:
  1. **drive 1000 mm** (`DriveBase.straight`): the child marks the front of the robot and
     measures how far it went, and, if they like, how far to the side it ended;
  2. **turn ten times on the spot**, clockwise (`DriveBase.turn(3600)`): the child counts the
     turns (about 8 to 12) and says whether it stopped before or past the way it started, and by
     how many degrees, with a picture that turns as they type. The drive base steers by its
     motors' encoders unless told to use the gyro (cited), so a wrong axle track shows.
- **The corrections:** new wheel diameter = diameter × driven / 1000; new axle track =
  track × (new diameter / old diameter) × 3600 / turned, because the turn depends on the wheels
  too. Either test can be done alone: a number not measured is kept. Numbers that cannot be right
  (driven under 500 or over 2000 mm, fewer than 5 or more than 15 turns, an impossible robot) ask
  for a new measurement. The sideways distance becomes the robot's drift per metre (D2's optional
  field). **Use these numbers** saves them; programs on Blocks that use the robot then offer
  **Update** (section 4), and the dialog suggests running both again to check.
- **Without Web Bluetooth** each program is shown as Python, to paste into the Pybricks app.
- **Tests:** the programs compile with the real compiler and follow the hub code rules; run in
  the simulator (MicroPython in Node), they drive 1000 mm and turn −3600° on the MAT frame; on a
  simulated robot with 62.4 mm wheels 120 mm apart told 56 and 112, they drive 1114 mm and turn
  3744°, and the helper gives back exactly 62.4 and 120. Headless Chromium on the production
  build with a fake hub: connect, run (the uploaded program is the 1000 mm one), stop, type 1114
  and 8 mm, then 10 turns and 144° past: 62.4 mm and 120 mm and a drift of 8 mm, saved to the
  robot and shown in the form; closing the dialog disconnects; a phone (no sideways scroll).

## Built (2026-11-07): how sure is the robot

- **What it shows:** after a run, **How sure is it?** under the result: "9 in 10 end within
  19 mm of this end, facing within ±4°", how many times in 100 the robot ends inside each target,
  touches each keep-out area or solid object, and goes off the mat. On the mat, 30 faint pretend
  runs fan out along the path, 100 dots mark where they end, and a dashed circle holds 9 in 10 of
  them. A checkbox hides them.
- **Where the numbers come from** (`src/lib/sim/spread.ts`): the robot's drift fields (section 3;
  the calibration helper fills the drift per metre, the drift per 90° is typed). 100 pretend
  runs replay the run's path, each as a slightly different robot that keeps its error from start
  to end: it drives (1 + a) times as far, creeps sideways as it drives, and turns (1 + b) times as
  far, with a, the creep and b drawn from normal distributions sized so that after 1 metre it is
  off by about the drift per metre forward or back and to the side, and a 90° turn by about the
  drift per 90°. A field not measured adds no error, and the page says so. The draws are seeded,
  so the same run shows the same spread.
- **Decided while building:**
  - **Only measured drift:** a robot with no drift gets a line saying how to measure it, not a
    guess.
  - **It replays the path; it does not run the program again.** A program that steers by its
    sensors (following a line, squaring up on a wall) corrects some of the error, so the real
    spread can be smaller; the page says so.
  - Pretend runs are checked every 100 ms of the run (50 mm at a SPIKE robot's top speed) and at
    the end; a 120 s run shows its result and spread in under a second.
- **Tests:** after 1 metre with 10 mm per metre, 4000 pretend runs spread about 10 mm forward or
  back and 10 mm to the side, and 9 in 10 end within 19 to 24 mm; a 90° turn with 2° per 90°
  spreads about 2°, in place; a sloppy robot ends inside a target in some runs, a few of its runs
  reach a box 60 mm past its front and all reach it 240 mm further on; the same run gives the same
  spread. Headless Chromium on the production build with the CSP: a robot with 15 mm per metre and
  2° per 90° drives 600 mm, turns left and drives 150 mm into a Garage beside a Ditch: "9 in 10
  end within 19 mm …, facing within ±4°", inside "Garage" 100 times in 100, touches "Ditch" 7
  times in 100; 30 paths, 100 ends and the circle drawn; the checkbox hides them; a 120 s run
  shows in 0.9 s; a robot without drift gets the line.

## Built (2026-11-08): a path drawn on the mat → blocks

- **Drawing:** the Mats page's **Path** tool. With the robot placed, each click on the mat adds a
  point (a drag still moves the view); the path starts where the robot stands, turns to face
  each point and drives straight to it. Numbered points and a dotted line show it on the mat;
  the panel lists the moves as the blocks say them ("move forward 600 mm", "turn left 90°") with
  **Undo point** and **Clear**. Points stay while the page is open (not saved with the mat).
  ➡️ Since 2026-11-10 the path is on its own Path tab and kept per mat in this browser (see
  "Amendment: the Path tab" below).
- **The moves** (`src/lib/mats/path.ts`): whole degrees and millimetres, as a child would type
  them; each one is worked out from where the robot really is after the moves before it, so the
  rounding does not add up (twenty awkward segments end within 2 mm of the last point). Turns
  use Pybricks' sign (positive is clockwise), so a left turn is negative, as in the blocks.
- **Run it on the mat** runs the path as a program on the robot's drive base
  (`src/lib/robots/drive-program.ts`, shared with the calibration helper; hub code rules, cited)
  and plays it back like any run, with "How sure is it?" when the robot has its drift.
- **Send to Blocks** keeps the moves in this browser (`src/lib/blocks/incoming.ts`, key
  `matpilot.blocks.incoming.v1`). The Blocks page then offers them: **Add at the end of main**
  attaches the simple blocks "move … mm" and "turn" to the end of the program in main (or puts
  them below it when its last block takes nothing after it), as one change the notice's **Undo**
  takes back; **Dismiss** drops them.
- **Decided while building:**
  - **Nothing changes on the Blocks page without a click there**: the Mats page only leaves the
    moves for it, like a paste.
  - **Forward only:** the robot turns, then drives forward; no reversing. Simple to read, and
    the same as the blocks a child would place by hand. ➡️ **Superseded on 2026-11-10:** a point
    can be backed up to, and a path takes drives, turns, waits and speeds of its own (see
    "Amendment: the Path tab" below).
  - **Only the simple blocks:** the moves become "move … mm" and "turn" with their pictures, so
    the robot's drive base (chosen with **Robot** on Blocks) turns them into motor degrees.
- **Tests:** the planner (a square path, the short way round, points on top of each other, no
  rounding drift), its program run in MicroPython ending on the path's last point, the handed-over
  steps read back strictly (anything else is refused), and the blocks they make loaded into
  Blockly, generating `robot.straight(600)`, `robot.turn(-90)`, `robot.straight(300)` and
  compiling with the real compiler. Headless Chromium on the production build: three clicks make
  five moves (1200 mm), a drag adds nothing, Undo point, **Run it on the mat** ends at x 500,
  y 500 facing 180°, **Send to Blocks**, the offer on `/blocks`, **Add at the end of main** (the
  Python has the five moves, the offer and the key are gone), **Undo** puts the program back,
  **Dismiss** drops a second offer.

## Amendment (2026-11-07): robots and mats on GitHub; D5 changed

After trying the Mats page with the real WRO 2026 Elementary PDF (it worked), the maintainer asked
for Load and Save on GitHub on the Robots and Mats pages too, in their words "using the GitHub
already set up for the code, not setting it up again; or, if it was never set up, adding the
token there", and usable on every page. This changes D5, which kept mats off GitHub by default.

- **One GitHub setup for every page.** The repository, folder, name and token set up on Blocks
  (ADR 0011) serve Robots and Mats as they are; each page's **Set up GitHub…** opens the same
  settings. The folder holds programs (`.matpilot.json`), robots (`.matpilot-robot.json`) and
  mats (`.matpilot-mat.json`) side by side, told apart by their endings (`src/lib/github/files.ts`);
  its label now reads "Folder for programs, robots and mats".
- **Load and Save** on both pages open one shared pair of dialogs (`src/components/files/`): this
  computer, or GitHub. Saving follows ADR 0011's rule: a teammate's newer version is never
  replaced without asking ("Save mine as a new …", "Replace it"). Which GitHub file each robot or
  mat came from is remembered in this browser (`matpilot.github.links.v1`). A robot loaded from
  GitHub that differs from the one here arrives beside it, as a copy.
- **Large files.** GitHub's contents API sends files of 1 to 100 MB without their content; the
  client then asks for them raw (`application/vnd.github.raw+json`), per
  [GitHub's documentation](https://docs.github.com/en/rest/repos/contents#get-repository-content)
  (checked 2026-11-07). A WRO mat's file is about 13 MB; GitHub states no size limit for saving
  through this API, so the first real save of a full mat is the maintainer's check.
- **Mats are the organiser's work.** Before a mat is saved, the dialog asks GitHub whether the
  repository is private. If it is public, or GitHub cannot say, saving waits for a tick: "A
  competition mat is the organiser's work: keep it for your own team, in a private repository."
- **No new origin:** `https://api.github.com` is already allowed (ADR 0011).
- **Tests:** unit tests for the raw read of a large file and for listing robots and mats apart.
  Headless Chromium against a fake GitHub: a robot saved into the Blocks page's repository and
  folder with no new setup; a teammate's change caught and replaced only when asked; their robot
  loaded beside mine; a mat saved (private: no tick) and loaded back through the raw read; a
  public repository needing the tick; the setup offered when GitHub is not set up.

## Amendment: a path into any tab, and how to measure (2026-11-08)

Asked for by the maintainer after using the path and the Robots page:

- **A path goes into the tab the child has open**, not only main: "the user should choose the
  tab first, then press Add at the end of …". In main, the moves go at the end of the program,
  as before. Another tab's blocks run only inside a "define" block (ADR 0013), so the moves go
  at the end of that tab's last "define" block, or, in a tab without one, into a new block of
  your own named "path" that main can call (`src/lib/blocks/add-to-tab.ts`).
  Since 2026-12-28, main's **untouched example** (the program a first visit starts with) gives
  its place to the path: the button then says "Use this path in place of the example". Before,
  the path ran after the example, whose motor moves the robot off its start, and a child had to
  drag the example into the bin first. Nobody's work is lost by it: one changed block makes the
  program somebody's own (`src/lib/blocks/starter.ts`), which keeps every block; and Undo brings
  the example back (`scripts/e2e/blocks_from_mats.py`).
- **An "i" beside Body and Wheels** on the Robots page opens how to measure, with pictures:
  the body from above and from the side, the wheel's diameter and width with a caliper, the
  axle track as (A + B) ÷ 2, and how to read a vernier. The Docs' Robots page shows the same
  help (`src/components/robots/MeasureHelp.tsx`).

## Amendment: see what you measure (2026-12-28)

Writing the how-to clip "measure your own robot" (the maintainer's ask) showed where the page needed
extra words. The words for some lengths ("wheel axle from the back", "axle track") are an engineer's,
and nothing on the page showed them without opening the "i". So:

- **Body, Wheels and Sensors show the robot itself**, small, from above and from the side, with a
  numbered arrow for every box and the same number beside the box. The box gone into has its arrow lit
  up. It is drawn from the robot's own numbers (`src/lib/robots/measures.ts`, drawn by
  `src/components/robots/MeasurePicture.tsx`), so it is on a phone too, where the big drawing is far
  below. A screen reader skips it: every box says in words what it asks for. ➡️ Superseded by "the
  Robots page as pictures" (below, accepted 2026-12-30): the numbered arrows and `MeasurePicture.tsx`
  are gone, the one drawing of the robot carries the arrows, and each box has a moving picture.
- **The axle track is measured from the left side of one wheel to the left side of the other**, which
  is as far as from middle to middle and can be done with a ruler. The number means what it did.
- **The width counts the wheels**, as the "i" already showed.
- The big drawing marks a sensor with its **port's letter**, not C, D or T for its kind: two colour
  sensors on D and C both read "C".
- A tap selects the number that is there, so typing replaces it. A number is not called wrong while its
  first digits are typed. Choosing the other wheel's port swaps the two. A new motor has a name.
- The empty page offers **Make from a LEGO model…** beside Make a robot, and that window keeps **Use
  these numbers** in view all the way down. What MatPilot is not sure of ("MatPilot found no hub in
  this model") is at the window's top, by the file's name, not under the ports. What keeps the button grey,
  such as two things on one port, is said right above it. Off after driving 1 m names the button that
  measures it.
- **MatPilot's own claw robot comes with its ports** when the robot it is made for has none yet: the
  ones its building guide and every level name (left wheel B, right wheel A, claw E, left colour
  sensor D, right one C; `courseChoices` in `src/lib/learn/course-robot.ts`). It started at A, B, E,
  C, D, crossed over, so the child had four ports to change or the robot drove backward. A robot
  with ports of its own keeps them, and any other model starts as before.

`scripts/e2e/robots_measure.py` checks it in English and Thai, on a computer and on a phone.

## Amendment: "It drives the wrong way?" (2026-12-28)

A robot whose wheels are plugged in the other way round, or whose other motor is the one mounted
turned round, backs up when it is told to go forward. It is the first thing that goes wrong with many
real robots, and nothing on the site helped: the settings that explain it (left and right wheel, mounted turned round) are
the words a child does not know, and "Measure on the floor" only drove a metre backward.

- **Two questions with pictures** in a window opened from Drive motors: the robot goes 200 mm forward
  and turns right 90° (or the child has seen it already), then "First it went… forward, backward, round and
  round" and "Then it turned… left, right".
- **The answers are enough.** There are four ways the two settings can be wrong or right, and each
  looks different: `drivePutRight` in `src/lib/robots/wrong-way.ts`, checked by its test against the
  wiring itself.

  | It went  | It turned | What is the other way round    |
  | -------- | --------- | ------------------------------ |
  | forward  | right     | nothing                        |
  | backward | right     | the two cables                 |
  | backward | left      | the motor mounted turned round |
  | forward  | left      | both                           |

- **"Round and round"** has no setting: one wheel turned the other way or not at all. It names the
  two ports to look at, then says that both motors are mounted the same way round.
- MatPilot says what is the other way round before it changes anything, and **Put it right** changes
  only the robot's two ports and the motor turned round. It runs on the hub only when Run is pressed,
  through the same runner as "Measure on the floor".

`scripts/e2e/robots_wrong_way.py` checks it in English and Thai, on a computer and on a phone.

## Amendment: the Path tab, with more moves and pictures (2026-11-10)

Asked for by the maintainer after their child learned a lot from the path: "move it out of the
Move / Ruler / Area / Path tool tabs, so it can hold more of the robot's movements: backing up
(now it only drives forward and turns), turns, stop and wait, faster and slower, and others; but
keep the simple mode: if nothing is changed, clicking along the mat still drives as now". After
the first version, which edited the moves as a form: "too hard to use; some children do not yet
know what a 45° turn is. Make an icon bar over the mat; a turn puts a handle beside the robot that
really turns it, with its degrees; make everything pictures; the speed a bar to speed up or slow
down", and then "but keep what was made too, to change the details quickly".

- **Its own tab.** The Mats page's side panel has three tabs: **Mat** (the mat, the robot and the
  tools Move, Ruler and Area), **Path**, and **Run** (a block program on the mat). The tab chosen
  is remembered in this browser (`matpilot.mats.side.v1`).
- **The simple mode stays.** On the Path tab a tap on the mat adds a point; the robot turns to
  face it and drives straight to it, as before.
- **More moves** (`src/lib/mats/path.ts`): a point can be **backed up to** (the robot turns its
  back to it and drives a negative distance; drawn in orange on the mat), and a path takes moves
  of its own: **forward** or **backward** so many mm, a **turn**, a **wait** and a **speed**.
  Each is the simple block a child would place: "move forward/backward … mm", "turn", "wait …
  seconds" and "set movement speed" (`src/lib/blocks/incoming.ts`). A point's moves are worked out
  from where the moves before it leave the robot, so a turn put in before a point changes how the
  robot gets there, not where the point is. ➡️ Since 2026-11-30 also **To a line**, **Follow
  line**, **Wall** and **Line up** ([ADR 0021](0021-find-the-place-on-the-mat.md)).
- **Pictures over the mat** (`src/components/mats/PathBar.tsx`): a bar with **Drive to** and
  **Back up to** (what a tap does), **Forward**, **Backward**, **Turn**, **Wait** and **Speed**
  (each adds a move after the highlighted one), **Undo** and **Clear**. Under it, the highlighted
  move with pictures that change it: a turn's pie and ready-made turns (a quarter or an eighth
  either way, and turning around); a drive's length (−/+ 10 mm); a wait's half seconds (−/+); a
  speed lever from slow to fast. On the mat: a **round handle around the robot** for the
  highlighted turn (a faint robot turns with it, and the angle and its way show on the mat, in
  steps of 5°, past 180° up to a full turn either way), a **handle past the robot's nose** for the
  highlighted drive (steps of 10 mm; a drive forward stays forward), numbered points that can be
  dragged, and badges for each turn, wait and speed. The arithmetic is in
  `src/lib/mats/path-handles.ts`. ➡️ Since 2026-12-30: the bar is there on a phone only; beside the
  mat, the panel has all of it (see "The bar over the mat, on a phone only" at the end).
- **Exact numbers too:** the Path tab's list shows every move in order, with menus and boxes to
  type exact numbers; tapping a move's number highlights it (new moves go after it, and the faint
  robot shows where the robot is then), with ↑ ↓ ✕ to move or remove it.
- **Kept per mat in this browser** (`src/lib/mats/path-edit.ts`, key `matpilot.mats.paths.v1`),
  read back strictly; not in the mat's file; a deleted mat's path goes too. Undo takes back the
  last change; a drag is one step.
- **Run it on the mat** runs the path's own program (`src/lib/robots/drive-program.ts`, with the
  blocks' `set_movement_speed`, shared from there) and shows the result on the Path tab.
- **Found while testing it:** the simulated drive base's `distance_control.limits()` and
  `heading_control.limits()` gave the motor's top speed in °/s, not the drive base's in mm/s and
  °/s of turning, so "set movement speed" on the mat drove at about the default speed. They now
  give the drive base's own limits, cited in `src/lib/sim/engine.ts`.
- **Tests:** the planner (backward points, moves of its own, points worked out after them, the
  limits a child may type), its program run in MicroPython (backward, a 2 s wait adding 2 s, 20 %
  slower than the default), the list's editing and storage, the handles' arithmetic, the
  hand-over read back strictly and made into blocks whose Python compiles
  (`set_movement_speed(60)`, `robot.straight(-300)`, `wait(1500)`, `robot.turn(180)`), and the
  simulated drive base's limits. Headless Chromium on the production build: the tabs, taps forward
  and backward, the bar's moves, the turn dial dragged from 90° right to 45° left and undone in
  one step, ready-made turns, a drive's handle pulled to 250 mm, a wait and the speed lever,
  badges, Run on the mat, Send to Blocks (the offer says "moves, turns, a wait and a speed"), the
  path kept after a reload, at 1440 and 390 px, light and dark, with no console errors.

## Amendment (2026-12-18): the robot a program is for, after a real robot drove backward

**What happened.** On 2026-12-18 at about 22:00 the maintainer made their claw robot on the
Robots page from MatPilot's own model, claw-bot.ldr, with their ports: the left wheel B (turned
round), the right wheel A, the claw's "Motor 1" D, the colour sensors F (left) and E (right). On
the Blocks page they ran "move ↑ for 3 rotations" on the real hub, and the robot drove
**backward**. The Robot choice beside the tabs said **No robot**, so the generator used
`DEFAULT_MOVEMENT` (left A, right B), which swaps the wheels on that robot. Nothing on the page
said which ports the program would use. With the robot chosen, it drives the right way (the
maintainer, the same evening). The Robots page itself was right: left B and right A stayed.

**Decisions** (proposed by the lead, approved by the maintainer on 2026-12-18; built in
`src/lib/blocks/program-robot.ts`, `src/components/blocks/RobotPicker.tsx` and
`src/components/blocks/RobotAsk.tsx`):

1. **The ports, always shown.** Beside the Robot choice the page shows the ports the program
   will use: the wheels, left and right, and where they come from (the robot, a "set movement
   motors" block, or MatPilot's default), then the sensors and other motors its blocks make (the
   generator's list of devices, less the drive base's wheels; a sensor port in the navigator
   comes from the robot too). With No robot and no "set movement motors", the wheels show as a
   warning: "Wheels: left A, right B · MatPilot's default". A block's port where the program's
   robot has no such device is underlined and makes the summary a warning too ("The robot …
   has no colour sensor on port D").
2. **Use it?** While a program has no robot and the Robots page has robots that can be chosen,
   a notice above the blocks says so ("its wheels are on MatPilot's default ports, left A and
   right B") and offers them, the one last opened on the Robots page first: **Use …** for up to
   three; the Robot choice has all. **Not now** puts it away for that program.
3. **Ask before Run.** Run on the hub with No robot, while the Robots page has a robot that can
   be chosen, first asks "Which robot is this program for?": each robot (the one last opened
   first, with its wheel ports, and the focus), **No robot** (MatPilot's default ports A and B, or
   the "set movement motors" block's), and **Cancel** (also Escape, ×, or a click outside).
   Nothing is sent to the hub until it is answered. A robot chosen there becomes the program's,
   and the program is sent once the blocks have made its Python for that robot (if a port then
   clashes, the page says so instead). No robot sends it as it is, and Run does not ask again
   while the program stays as it is (a change of its robot, its name or GitHub file, another
   program opened, or Start over asks again). The
   Blocks page has no simulated run; the Mats page's run does not ask. ➡️ Since 2026-12-18
   **Upload** (PR #283) and **Debug** ([ADR 0036](0036-debug-on-the-real-hub.md), D9) ask the
   same before they send the program.
4. **A new program starts with the robot last opened.** The first visit with nothing kept, and
   Start over, start with the robot open on the Robots page (`useRobots`' `openId`), else the
   first robot there, else No robot; a robot with something to fix is passed over. A program
   that is **opened** (a file, GitHub, the copy this browser kept) keeps exactly the robot it was
   saved with, **No robot included**: D4's copy rule is unchanged for it. This supersedes two
   rules decided while building 7a (above): a file without a robot no longer takes this
   browser's robot, and Start over no longer keeps the old program's.

Decision 5 of the same day, MatPilot's claw robot's moving parts filled in by the model dialog,
is recorded in [ADR 0020](0020-physics-on-the-mat.md#amendment-2026-12-18-the-claw-robots-moving-parts-filled-in),
which owns the moving parts.

**Decided while building:**

- the generator's `drive` gives the wheel ports too (`ProgramDrive`), and its list of devices
  marks the drive base's wheels (`HardwareUse.wheel`), so the summary lists a motor block on a
  wheel's port when the program makes no drive base (the starter program turns motor A);
- a motor block on the robot's wheel port counts as the robot's (a wheel's motor is a motor);
- the new blocks' own ports are unchanged: a new sensor block still takes the port the hub
  reports, else the bench layout (colour D, distance E, touch F), not the robot's. The summary
  marks a port the robot does not have. Taking the robot's ports for new blocks is a separate
  decision, not made here. ➡️ **Made the next day:** since 2026-12-19 a new sensor block takes
  the robot's port (the amendment of 2026-12-19, below); without a robot it is still as written
  here.

**Tests:** unit tests for the summary, the robots offered, the robot a new program starts with
and when Run asks (`src/lib/blocks/program-robot.test.ts`), and the generator's wheel ports.
`scripts/e2e/blocks_robot.py` checks it in headless Chromium against a pretend USB hub
(`scripts/e2e/fake_usb_hub.js`, which counts every command the page sends): a new program picks
the robot last opened and shows its ports; No robot shows the default as a warning and the notice
(Use, Not now); Run with No robot asks, sends nothing while it asks, Escape and Cancel send
nothing, a robot chosen there is used and the program sent, No robot sent as it is and not asked
again; a kept program keeps its robot or No robot; Start over takes the robot last opened; a file
saved with No robot opens with No robot; Thai; a phone's width.

**Not tested:** a real hub. The pretend hub speaks the USB protocol of `src/lib/usb/`; Bluetooth
goes through the same `run()`.

## Amendment (2026-12-19): new sensor blocks take the robot's ports

**The ask.** The maintainer, 2026-12-19 (translated from Thai): "Yes, I want new sensor blocks to
take their port from the robot automatically." Until then a new sensor block took the port the
hub reported, else the bench layout (colour D, distance E, touch F), whatever the program's robot
was. With their claw robot (colour sensors F on the left and E on the right, the claw's motor D)
every new colour block said D, the port of the claw's motor, so each one had to be changed by
hand, and a block left on a wrong port fails on the hub (with the hub connected, the page's port
check holds Run back until the port is changed). The summary beside the Robot choice (decision 1
of 2026-12-18) marked it, but only after the block was in the program.

**Decisions** (the maintainer's ask; the two-of-a-kind rule proposed by the lead with it; built
in `src/lib/blocks/simple-toolbox.ts`, `src/lib/blocks/toolbox.ts` and
`src/lib/blocks/program-robot.ts`):

1. **A sensor block the child adds takes the robot's port.** Every block with a colour, distance
   or touch sensor's port, simple and detailed (a new sensor's "set up" block), when the child
   adds it: from a category, from the search box (which shows the categories' own blocks) or with
   "Add to the program" on a touch screen's help sheet (which adds the toolbox's block as it is).
   The robot is the program's own copy (D4), as it is when the category opens. The Controller
   blocks have no sensor port.
2. **Two of a kind: the one on the robot's left.** The robot's sensors of a kind are taken from
   its left to its right, by where the Robots page says they sit (`yMm`, the ROBOT frame's +y
   being the robot's left; sensors level with each other in port order). A block for one sensor
   takes the first, the one on the left: F on the claw robot. A block for two takes them by side:
   "follow the line between …" and "line up on the line" take the leftmost as their left port and
   the rightmost as their right port (F and E); "follow the line … until … sees the line" follows
   with the left one and stops with the next one (F, then E). A new detailed "set up" block takes
   the robot's next sensor of that kind that is not set up yet (F, then E).

   _Why:_ the left sensor is the one a child names first ("the left colour sensor"), and it is
   what a robot's two sensors are told apart by on the Robots page. Port order, the rule without
   a robot, would have given the claw robot's right sensor E, and would have **swapped** the
   two-sensor blocks' left and right (E left, F right), so "line up on the line" would have turned
   the wrong wheel. One block per sensor in the toolbox was considered and not taken: it doubles
   every colour block in Movement, Sensors and Conditions, and their search results, for a choice
   the port picker makes in one tap.

3. **A kind the robot lacks: a port it leaves free.** The port where the hub sees such a sensor,
   else the bench layout's port if the robot leaves it free, else the first port the robot (its
   wheels, its motors, its sensors and a "set movement motors" block's wheels) leaves free and the
   hub sees nothing else on; else the bench layout's. The claw robot has no distance or touch
   sensor and uses A, B, D, E and F, so both take C, never one of its colour sensors. (MatPilot's
   example claw robot, the Learn course's, has its colour sensors on C, left, and D, right, and
   the claw on E: colour blocks take C, a pair C and D, and distance and touch blocks F. ➡️ Since
   2026-12-23 its left one is D and its right one C ([ADR 0022](0022-learn-course.md) D5, amended):
   colour blocks take D, a pair D and C.) The summary
   beside the Robot choice still marks such a port as one the robot does not have. With the hub
   connected, the robot's own sensor of a kind wins over the hub's report; the hub's is used for a
   kind the robot lacks.
4. **No robot: as before.** Without a robot the ports are chosen exactly as before (the hub's,
   else the bench layout: colour D, distance E, touch F; "line up" C and D). ➡️ Since 2026-12-23
   the two-sensor blocks start with the sensor on the hub's B, D and F side on the left, as on the
   course's claw robot: D and C.
5. **Nothing else changes a port.** Only the toolbox's flyouts read the robot. A program that is
   opened (a file, GitHub, the copy this browser kept) or brought up to date as it opens, a paste,
   Undo and Redo, a tab's Python read back into blocks (ADR 0014), the Mats page's Path tab handed
   over (`incoming.ts`), and a Learn level's blocks keep the ports they have, so the Python of
   every existing program is byte for byte what it was. Choosing another robot does **not**
   rewrite the blocks already in the program: their ports stay, and the summary underlines each
   one the new robot does not have; only blocks added after that take the new robot's ports.
   ➡️ **Still true of the choice itself; since the follow-up of the same day** the page then
   offers to move them, and moves them only when the child presses Move (the amendment
   "move the blocks to another robot's ports", below).
6. **Learn is left as it is.** A Learn level's editor has no categories, only the level's own
   blocks, which already name the course robot's fixed ports (`COURSE_PORTS`: colour D on the
   left, C on the right, since 2026-12-23, and the parking sensor F); a level's blocks and solutions, and so
   `levels.test.ts` and `offered.test.ts`, do not change.
7. **Motors are not part of it.** A new motor block still takes a motor the hub sees that is not a
   wheel, else a free port; the same rule could give it the robot's moving part's motor (the claw
   on D), but that is a separate decision, not made here. ➡️ **Made the same day:** a new motor
   block takes the robot's claw first, never a wheel (the amendment "new motor blocks take the
   robot's ports", below).

**Not built:** the port picker naming the robot's devices ("F: left colour sensor"); it names
what the hub reports, as before. ➡️ **Built the same day** (the amendment "the port picker names
the robot's devices", below).

**Tests:** `src/lib/blocks/sensor-ports.test.ts` (one sensor of each kind, two of a kind, three,
no robot, a robot without that kind, the hub's report against the robot's, the Robots page's
example claw robot read from its model, the detailed set-up blocks; a program for the claw robot opened, its Python, a paste, Undo and Redo, its Python read
back, a Path tab hand-over, and a check that only the toolbox's modules use the robot's sensors)
and `src/lib/blocks/program-robot.test.ts` (the robot's sensors left to right, and its ports).
`scripts/e2e/blocks_robot.py` adds colour, distance and touch blocks from the Sensors category,
the search box and Movement with Robot 1 (the claw robot) chosen, and with No robot, in headless
Chromium.

## Amendment (2026-12-19): move the blocks to another robot's ports

**The ask.** The first of three follow-ups the PR #289 work proposed (above: "Choosing another
robot does **not** rewrite the blocks already in the program"), approved by the maintainer as
proposed on 2026-12-19, "do them in order". A child who changes the program's robot, or moves a
cable and changes the port on the Robots page, had to find every block on the old ports and change
each one by hand; the ports line marked them, but nothing put them right.

**Decisions** (approved by the maintainer as proposed by the PR #289 follow-ups; built in
`src/lib/blocks/program-robot.ts` (`robotRoles`, `robotPortMoves`, `blockPortMoves`),
`src/lib/blocks/port-fields.ts`, `src/lib/blocks/editor.ts` (`moveBlockPorts`),
`src/components/blocks/RobotPicker.tsx` and `BlocksApp.tsx`):

1. **Offered, never done by itself.** When the child chooses another robot for the program (the
   Robot choice, or **Update** after the robot was changed on the Robots page) and blocks are on
   the old robot's ports that the new robot has elsewhere, the ports line beside the Robot choice
   asks "Move these blocks to Rover's ports?", with each move ("F → C, D → E"), **Move** and **Not
   now**. Not now, opening another program, Start over and choosing No robot put the offer away.
   Choosing a third robot while it waits offers the moves from the first robot's ports, where the
   blocks still are.
2. **By what each port is for, only where that is certain.** The left wheel's port to the new
   robot's left wheel's, the right to the right; a sensor kind of which both robots have as many,
   one to one from the robot's left to its right (`robotSensorPorts`; two or more only when each
   robot's sit at different places from left to right, so the left one is known); the other motors
   (a claw, an arm) by the same name on both robots, else the one to the one when each robot has
   exactly one. Two colour sensors and one, or two motors each with other names, are not certain,
   so they stay. A port whose device has no counterpart on the new robot stays as it is: the ports
   line underlines it, as before. A port moves only when every block on it uses the old robot's
   device there (a motor block on its claw's or a wheel's port, a colour block on its colour
   sensor's): a colour block on the claw's port was never on the robot's device, so its port
   stays; and a program whose robot was changed without moving its blocks, or moved and then
   undone, is not offered moves from a robot its blocks were not made for. A move that would put
   a block on a port another block keeps is left out, so two devices never end up on one port
   (the claw robot's colour sensor F → C stays when a block keeps C).
3. **Every block, in every tab, as one change.** Every field that names a port: a port picker
   (the ⊕ motors' too), "set movement motors"'s two wheels, the Controller's motors (each keeps its
   ↻ or ↺) and a detailed "set up" block's port. One press is one group of Blockly events, so one
   Undo in a tab puts all of that tab's ports back; the notice "Moved 3 blocks to the ports of the
   robot …" has **Undo** for every tab at once (each tab keeps its own history, ADR 0013).
4. **Not offered after No robot.** _Why:_ with No robot a block's port is no robot's device: it is
   the bench layout's (colour D, distance E, touch F), the port the hub reported that day, or a
   port the child chose for a robot MatPilot was never told about, and nothing in the program says
   which. The wheels are the only ports whose meaning is known (MatPilot's default, left A and
   right B), but blocks name them only in "set movement motors", which is there to win over the
   robot, or in a motor block, which may be an arm on A as well as a wheel. Any move would be a
   guess, and a wrong one is worse than none: the ports line underlines every port the new robot
   lacks, and each is one tap in the port picker to fix. A program also mostly leaves No robot
   through the notice's **Use** and the question before Run, which sends the program at once.
5. **Nothing else changes.** Choosing a robot still changes no block; a program nobody presses
   Move on keeps its blocks, and its Python is byte for byte what it is for that robot. The rules
   of the amendment above for opening, pasting, Undo and Redo, Python read back, the Mats page's
   hand-over and Learn are unchanged.

**Tests:** `src/lib/blocks/program-robot.test.ts` (what each port is for, a sensor's side, the
moves from the claw robot to the course's and to robots wired otherwise, two and one of a kind,
sensors level with each other, motors by name, the robot's own changed ports after Update, only
a port whose blocks use the old robot's device there, and never onto a port another block
keeps) and `src/lib/blocks/port-fields.test.ts` (every kind of
port field read and moved in two tabs, one Undo per tab, the ⊕ motor's and the Controller's
directions kept, the Python of the moved program, and the set-up blocks).
`scripts/e2e/blocks_robot.py` (its `move_ports` step) chooses the course's claw robot for a
program for Robot 1, presses Move and Undo, checks that going back to Robot 1 then offers
nothing, Not now and No robot, in English and Thai, on a desktop and a phone's width.

## Amendment (2026-12-19): new motor blocks take the robot's ports

**The ask.** The second of the PR #289 follow-ups (decision 7 of the amendment "new sensor blocks
take the robot's ports": "Motors are not part of it"), approved by the maintainer as proposed on
2026-12-19. With a robot chosen and no drive block in the program, a new single-motor block took
A, which is the claw robot's **right wheel**; with drive blocks it avoided A and B (the
generator's default without a robot), not the robot's real wheels, so on a robot wired C and D it
took C, a wheel. A motor block on a wheel's port turns that wheel: a block meant for the claw
turned the robot's right wheel instead.

**Decisions** (approved by the maintainer as proposed by the PR #289 follow-ups; built in
`src/lib/blocks/simple-toolbox.ts` (`newMotorPorts`), `src/lib/blocks/toolbox.ts`
(`newSetupPort`), `src/lib/blocks/more-motors.ts` (`nextMotorPort`) and
`src/lib/blocks/tabs.ts` (`TabActions.programRobot`)):

1. **A new motor block takes the robot's other motor first.** Every block with a motor's port that
   the child adds from the toolbox (the Motors category, the Controller's motor blocks, a detailed
   motor's "set up" block; the search box and the touch sheet show the same blocks): the robot's
   motor that is not a drive wheel (its moving part: the claw on D on the claw robot), the first
   on the Robots page's list; else a motor the hub sees on a port that is none of the robot's
   devices; else a port that is none of the robot's devices and where the hub sees nothing else;
   never a drive wheel. A robot that uses every port but its wheels gives a port that is not a
   wheel. The Controller's two-motor block takes the first two (on the claw robot D, then C).
2. **The wheels are the robot's.** With a robot, the program's wheels are its "set movement
   motors" block's, else the robot's, whether or not a block drives (the generator's rule, D4),
   and a new motor block avoids both. A new "set movement motors" block starts on the robot's
   wheels (left B, right A on the claw robot), where before it started on A and B.
3. **⊕ takes the next suitable port.** ⊕ on "run for", "start" and "stop" adds the robot's other
   motor that the block does not have yet, else a port as in 1 (a motor the hub sees, then a free
   port, the ones after the block's last motor first), never a wheel. It reads the program's robot
   through the tab's link to the editor (`programRobot`), which a Learn level's editor leaves
   empty: a Learn level is left as it is (decision 6 above).
4. **No robot: as before.** Without a robot, a new motor block takes a motor the hub sees that is
   not a wheel, else a free port that is not a wheel (A and B when a block drives, from "set
   movement motors" when the program has one); "set movement motors" starts on the hub's first two
   motors, else A and B.
5. **Nothing else changes a port.** As for the sensors (decision 5 above): only the toolbox's
   flyouts, and ⊕ on a block when it is pressed, choose a motor's port; a program that is opened,
   pasted, undone, read back from Python or handed over keeps its blocks' ports, and its Python is
   byte for byte what it was.

This replaces decision 7 above ("Motors are not part of it").

**Left as it is (the maintainer, 2026-12-19):** the starter program (`src/lib/blocks/starter.ts`,
the blocks a new program starts with) still turns motor A a quarter turn four times while it plots
the motor's position, although A is the claw robot's right wheel. Asked whether those blocks should
follow the program's robot, the maintainer answered that they need not change. Only blocks the
child adds from the toolbox, and ⊕, take the robot's ports; the starter's blocks are fixed, as
before.

**Tests:** `src/lib/blocks/motor-ports.test.ts` (the claw robot's claw D, then the free C, never
a wheel; a robot wired C and D; a robot with no other motor; a robot that uses every port; two
other motors; the hub's report against the robot's; no robot; "set movement motors" on the robot's
wheels; the Controller's motor and two motors; the detailed motor "set up" block; ⊕ on the claw
robot, on a robot without one, and with no robot; a program opened, pasted and read back keeps its
motors; only the toolbox and ⊕ choose a motor's port from the robot).
`scripts/e2e/blocks_robot.py` (its `motor_ports` step) adds motor blocks from Motors, the
Controller, the search box and Setup, ⊕, and "set movement motors" with Robot 1 and with No robot.

## Amendment (2026-12-19): the port picker names the robot's devices

**The ask.** The third of the PR #289 follow-ups ("Not built" in the amendment "new sensor blocks
take the robot's ports"), approved by the maintainer as proposed on 2026-12-19. A block's port
picker showed the hub's six ports and, with a hub connected, what the hub saw on each; nothing said
which of them was the robot's left colour sensor or its claw, so a child changing a port had to
remember the robot's wiring, or look it up on the Robots page.

**Decisions** (approved by the maintainer as proposed by the PR #289 follow-ups; built in
`src/lib/blocks/fields/port.ts` (`roleName`, `robotPortNames`, `FieldPortList`) and
`src/lib/blocks/definitions.ts`):

1. **Each port the robot uses says what it is.** With a robot chosen for the program, the hub
   drawing of every port picker (a port, "set movement motors"'s two wheels, the Controller's
   motors) writes beside each of the robot's ports what it is on that robot: "left wheel", "right
   wheel", "left colour sensor" and "right colour sensor" (from `robotRoles`: left and right of
   two or more by where the Robots page says they sit, "middle" between them, no side for one or
   for sensors level with each other), and a motor by the name the Robots page gives it, "claw
   motor" for "claw" (a name that already says motor, such as "Motor 1", as it is). The names of
   the kind the block wants (a colour block's colour sensors, a motor block's motors and wheels)
   are bold. A port the robot leaves free has no name. The names are read when the picker opens,
   from the program's robot (`TabActions.programRobot`), and each port's label for a screen reader
   says it too ("Port F: left colour sensor").
2. **What it shows today stays.** With a hub connected, what the hub sees on a port is written
   under the robot's name, smaller; the ● for a port with the device the block wants, the title
   and the notes are as before; a line under the drawing says whose names they are ("Names from
   the robot “Robot 1”.").
3. **A detailed "set up" block's port says it in its list.** Its port was a plain list of A to F;
   it is now a list (`FieldPortList`, `field_mp_port_list`) whose entries say "F: left colour
   sensor" with a robot chosen, and the block itself still shows only the letter.
4. **In the blocks' language.** The blocks start in English in every site language; when
   "แปลเป็นไทย" shows them in Thai, so are the names ("เซนเซอร์สีตัวซ้าย", "ล้อซ้าย",
   "มอเตอร์ claw", the touch sensor "เซนเซอร์สัมผัส": `texts/th.json`, as docs/translation/thai.md
   says). A motor's own name is the child's, never translated.
5. **The value and the Python do not change.** A port's value is its letter, as before: a program,
   its file and its Python are byte for byte the same with or without a robot's names.
6. **No robot, and Learn: as before.** Without a robot the pickers are as they were. A Learn level's
   editor gives no robot (`programRobot` is empty there, as for ⊕), so its pickers are unchanged;
   naming the course robot's ports there would be a separate decision.
   **Decided 2026-12-21 (delegated by the maintainer):** as built, Learn's pickers do not name the
   course robot's ports — the course robot's ports are fixed and a level's own words and hints
   name them where they matter (D left, C right since 2026-12-23, claw E), and fix levels such as 4-4 "Crossed
   sensors" (`lines-4`) ask the child to find a swapped sensor, which names in the picker would
   give away.

**Tests:** `src/lib/blocks/port-names.test.ts` (the claw robot's names, the course robot's "claw
motor" and one distance sensor, the kind a block wants, the names in Thai, a port's label, a
detailed "set up" block's list with and without a robot, the letter on the block, and the same
saved program and Python). `scripts/e2e/blocks_robot.py` (its `port_names` step) opens the port
picker of a colour block, of "set movement motors" and of a "set up" block with Robot 1 and with No
robot, in English, with the blocks in Thai, and at a phone's width.

## Amendment (2026-12-23): a Stop button for a run on the mat

A program that never waits (an empty "repeat forever") kept Run off for 30 s, with nothing to press.
Item U8 of the review of 2026-12-14 found this on Learn's levels, which got Stop on 2026-12-15
([ADR 0022](0022-learn-course.md), "Start over with Undo, and Stop"); the Mats page did not.

- **Stop is beside Run**, on the Run tab ("Run on the mat") and on the Path tab ("Run it on the
  mat"). It is always there, greyed with a tooltip while nothing is being worked out (the
  maintainer's rule that a control is shown, not hidden).
- **It works from the press of Run on**, and ends the simulation's worker at once (`runOnMat`'s
  `AbortSignal`). On a level Run itself becomes Stop, so it first says Running… for a second, or a
  double click on Run would stop the run. Here Stop has a place of its own and needs no such wait:
  the second press of a double click on one never reaches the other. Neither button changes size.
- **Run waits 0.8 s** after Stop, and after a run has been worked out, as on a level (one
  `RUN_AGAIN_AFTER_MS` for both, `src/hooks/useRunWait.ts`): the second press of a double click on
  Run runs nothing.
- After Stop the page says what Learn says: "You stopped the run. If it was taking long, look at the
  loops: …"; a drawn path has no loops, so there it says "You stopped the run." only.
- Leaving the page, or loading another program file, ends a run still being worked out.

It is the simulation only: nothing on the hub changes. **Tests:** `src/hooks/useMatRun.test.ts`,
`src/components/mats/MatRunPanel.test.ts`, and `scripts/e2e/mats_stop.py` in a browser.

## Amendment (2026-12-28): Run in reach on the Mats page

Two things kept a child from Run on the mat. On the Run tab, up to twenty lines of small print stood
between the ticks and Run. On the Path tab, the list grows with every move, and **Run it on the mat**
and **Send to Blocks** went below the panel's edge after five or six of them.

- **The small print is folded** under "What is real in this run?", after Run and its result, as five
  short points. Not one of its words is gone, and it still changes with the two ticks.
- **The Path tab's buttons stay at the bottom of its panel** while the list scrolls. On a phone the
  page scrolls instead of the panel, so there they stay at the end of the list, as before.

**Tests:** `scripts/e2e/mats_stop.py` (`in_reach`): each button is in the window without scrolling,
with eight moves, in English and Thai, and the fold opens to its five points.

## Amendment (2026-12-28): fewer steps to a first path

Writing the how-to clip for the Mats page meant doing every step by hand, slowly, and saying each one
aloud. Five places needed a sentence that began "careful":

- **Where the mat lies is asked when it is added**, as two pictures: on a table with walls, or on the
  floor. "Walls round the mat" stays on the Mat tab, but it was the last thing there, and a mat on the
  floor ran as if it had walls. A PDF starts on the table (a competition's printing file), a picture on
  the floor. A mat kept from before, or in a file, is unchanged.
- **The robot open on the Robots page stands on a new mat**, in the middle, as it does on the example
  mat. Before, the mat was empty until somebody found the robot's menu.
- **Area draws one rectangle and gives the hand back to Move.** The tool stayed on, so the drag that was
  meant for the robot drew a second area over it.
- **All of the mat is shown again when the view changes size**, as when the Path tab's bar comes in and
  cut off the mat's bottom edge, until somebody zooms or moves it. Fit gives the view back.
- **Send to Blocks opens the Blocks page**, which offers the path. Before, a line said it was sent and
  where to go next. If the browser would not keep the path, the page stays and says so.

The robot's round handle also has an arrow both ways round the robot, since a plain white dot did not
say that it turns. In Thai, the list of moves speaks the blocks' language, English until somebody asks
(ADR 0029), but the button to ask was only on the Blocks and Learn pages: it is beside the list now. And
what a path is made of ("moves and turns") is said in the page's language in the Blocks page's offer.

_2026-12-29, from the second take of that clip (the maintainer's OK of the same day):_

- **The tools come first on the Mat tab.** Move, Ruler and Area were under the mat's and the robot's
  settings, below the window's edge at 1280 × 720, so the first thing to do on a new mat had to be
  scrolled to.
- **The robot stands in its start area as soon as there is one.** It stayed in the middle of the mat
  until "Put it in the start area" was pressed. The button stays, for a robot moved away since. A mat
  that already has a path keeps its robot where it is, since the path starts there.

**Tests:** `scripts/e2e/mats_first.py`, from adding a mat to the offer on the Blocks page, on a computer
and a phone, in English and Thai.

## Amendment (2026-12-29): Try on screen, from the Blocks page

A child with no hub beside them can still see their blocks run: the Mats page has run the Blocks
page's program since step 7c. Writing the how-to clip of the Blocks page showed what that asks of
them: open Mats, put out the example mat, choose the Run tab, scroll down, press Run. It was the
part of the clip that took longest to explain.

- **Try on screen** (`ลองในจอ`) is beside Run on the Blocks page. It needs no hub, so it is on while
  Run waits for one; a program with problems can be tried nowhere.
- **One press does the five steps.** The page leaves a note (`src/lib/sim/try-on-screen.ts`: the
  program's robot, in this tab's session storage) and opens Mats, which takes the note once
  (`useTryOnScreen`), puts out the example mat if no mat is there, stands the program's robot on
  it, and runs the program in 3D. An open mat stays, and so does its robot when the program has
  none. The Mats page opened any other way runs nothing by itself.
- **A program with no robot** is asked about as before Run on the hub (the amendment of
  2026-12-18, decision 3). When the Robots page has no robot at all, MatPilot's example, the claw
  robot, is added there first, and the question names it: the child says yes before the program
  takes its ports.
- **Back to the blocks** is at the top of the Mats page's panel after it, since trying is done
  again and again.
- **Ending outside the mat's targets is told, not marked wrong**, after a try: a child who drove a
  square was not aiming at the example mat's houses. Opened any other way, the page marks it as
  before.
- Nothing is written to the hub, and the program is the hand-over the page always read.

`src/lib/sim/try-on-screen.test.ts`, and `scripts/e2e/try_on_screen.py` in a browser.

## Consequences (as accepted)

- Two new libraries, each loaded only on the page that needs it: pdf.js on Mats, MicroPython on a
  run. Both self-hosted; NOTICE grows; `verify-export.mjs` checks their files are present.
- No new origin and no server: mats, robots and runs stay in the browser.
- The program file format moves to version 3 (with a robot); version 2 files still open.
- A simulated `pybricks` becomes a second place that states Pybricks behaviour, so it carries the
  same citations as `pybricks.ts`, and a test runs every toolbox block's Python through it.
- The simulation is a plan, not a promise: what the real robot does still decides, and the page
  says so.

## Amendment (accepted 2026-12-30): the empty pages show their choices as pictures

The Robots and Mats pages opened, with nothing on them yet, as a paragraph, two or three small
buttons and another paragraph. The maintainer said of the home page and of the Learn map that a child
looks at pictures and not at a page of words (2026-12-29), and both were made over. The same goes
for these two:

- **Each choice is a drawn card** (`src/components/start/`), in the home page's look: a picture, the
  button's own name and one short line. Robots: Make a robot, Make from a LEGO® model…, Try an
  example. Mats: Add a mat, Try an example. The names are the ones the buttons had.
- **The paragraphs are gone.** The how-to clips under the cards show what they told, and the Docs'
  pages have all of it in words.
- **On a phone** two cards stand side by side, the first of three on a row of its own, so every
  choice is in the first window.
- The Docs' first page has its cards at the top too; what it says about languages and about light and
  dark comes after them.

`scripts/e2e/start_cards.py` checks the cards. The first seconds of the Robots and Mats how-to
clips show the pages as they were: they are filmed again if this is accepted.

## Amendment (accepted 2026-12-30): the side panel as pictures

The Mats page's side panel (tabs Mat, Path and Run) was a form: menus, boxes and paragraphs. The
maintainer asked for "pictures that are easy to understand, known at a look, with colours that go
with the buttons made already", said yes to the layout of a clickable model, and corrected three
things: each area's picture has the area's own colour, the robot that is dragged in the hint is the
little drawn robot, and the moves have a colour for each group.

- **Everything stays, with fewer words.** A tool, a move and a kind of area is a coloured picture
  with one word under it (`src/components/mats/panel-pictures.tsx`, `panel-parts.tsx`). What is long
  or in numbers opens when its row is pressed: the mat's name and exact size (the pencil), the
  robot's place in numbers, an area's kind, numbers, shape and weight (its picture), the lines and
  their readings, the competition rules, a move's numbers and its blocks, how sure the path is.
- **An area's picture has the colour the mat has there** (`src/lib/mats/area-colour.ts`), until
  another is chosen (below): the most common clearly coloured shade of the mat's picture inside it,
  read again when the area or the mat changes and never kept. On white, grey or black, the kind's own
  colour. Keep out is always the red and white sign. A colour that is also round the area counts only
  where it fills at least half of it: an area over a white road took the green of the grass beside the
  road (the maintainer's try; on the example mat, a rectangle of 300 × 300 mm over the crossing was
  `#97d27b`, and is the kind's now).
- **The moves' colours by group:** driving blue, turning purple, the line's moves teal, the wall
  brick, the speed yellow, waiting orange. The list draws a move as the button that added it.
- **The robot can be chosen on every tab** while there is none, on a card.
- **A move's row says it in a few words** ("Forward 300 mm"), in the page's language: a Thai page had
  an English list, since the rows followed the blocks' language ([ADR 0029](0029-languages.md)).
  "Translate into Thai" is no longer on this tab, where it would change nothing.
- **Run is green, Stop red, Send to Blocks purple**; the bin, Undo and Clear are grey.

### An area's colour can be chosen

The maintainer drew an area, called it "orange", got a green one and could not change it ("it may
start as green, but the user should be able to choose").

- **Under the five kinds, eight swatches:** "From the mat" first, which is how every area starts, then
  the seven colours a made level's zones have ([ADR 0023](0023-make-your-own-level.md)): one list for
  both, `src/lib/palette.ts`. Each has its name; the chosen one has a ring and a tick, and its name is
  said above.
- **The colour is on the area's picture, on the kinds and on the mat:** the outline and a light tint,
  with a darker line under a pale outline so that yellow is seen on white. A solid object has it in the
  3D view too, and while it is pushed.
- **Keep out stays the red and white sign:** its swatches are grey, and say why. The colour chosen before
  is kept, and is back with another kind.
- **Kept with the mat as a name** (`MatArea.colour`, `"orange"`), in this browser, the mat's file, a GitHub
  save and a backup, which all go through `readMat`. Anything that is not one of the names is left out as
  it is read, and the mat opens. The file's number stays 2: the site from before reads such a file and
  leaves the colour out, where a greater number would make it refuse the file.

### The bar over the mat, on a phone only

With the panel's pictures the bar over the mat said the same a second time, in one colour. The maintainer
said yes to leaving it out on a computer.

- **Beside the mat** (wider than 48rem) there is no bar, and the mat has its place. The chosen move with
  what changes it at a press (−10 and +10 mm, a turn's pies, the speed's lever, one sensor or two on a
  line) stands in the panel between the moves to add and the list, which is as near for the Tab key as in
  the bar. A move pressed on the mat brings it into view.
- **Why a move is grey is said in words** near the pictures, in both places: a finger cannot rest on a
  picture as a mouse can.
- **Under the mat** (a phone) the bar stays, since the panel is out of sight while the mat is seen. It has
  the panel's pictures, colours and order in one row that a finger moves sideways; the chosen move is
  there, and not a second time in the panel.

### Accepted

The maintainer tried it on 2026-12-30 and said yes; it goes to production together with the coloured
pictures on the bars' buttons, which it uses for a run's **From above** and **3D**. The Docs' words and
pictures say and show it so.

**Tests:** `src/lib/mats/area-colour.test.ts`, `src/lib/palette.test.ts`, `src/lib/mats/mats.test.ts` (the
colour in storage and files), `src/components/mats/panel-pictures.test.ts`, `src/lib/mats/path.test.ts` (the
rows' words) and `scripts/e2e/mats_panel.py` in a browser.

## Amendment (accepted 2026-12-30): the Robots page as pictures

The Robots page was one long form: twenty boxes and lists, a sentence under most of them, a column of
facts, and the pictures that show how to measure behind an **i**. The maintainer asked for "icons and
moving pictures" in place of the words, and for the pictures that show how to measure to come
forward. They tried it on its preview the same day and said yes.

- **Five tabs with coloured pictures:** Body, Wheels, Motors, Sensors, More, at most four things to
  measure on each, and **Next** at the foot of a tab. Tabs rather than one page of cards: the drawing
  of the robot stays beside the box that is being filled in. A tab says when something on it is wrong.
- **Each length is a card** (`src/components/robots/MeasureCard.tsx`): a drawn moving picture of how
  it is measured (`measure-pictures.tsx`: two books and a ruler, a book laid on top, a caliper), one
  word, and its box. A picture moves while it is pointed at or its box is open, and always goes on to
  the end of its round, where it stands as it began (`src/hooks/useMeasureMoves.ts`). On a touch
  screen the cards of a row take turns, each once. Where the device asks for less motion, none moves.
- **What is still to be measured is marked** (`src/lib/robots/to-measure.ts`). A new robot starts with
  numbers that look measured and are not. Its seven lengths have a ruler on their cards, the tab says
  how many are left, and the drawing has "?" for them, until a number is typed or the mark is pressed
  ("right as it is"); the first one shows itself once. The marks are kept in this browser beside the
  robots, never in a robot, its file or a backup: a robot from a file, the example and one from a
  LEGO model have none.
- **The drawing has the lengths on it** (`src/lib/robots/measures.ts`): from above, and on Body and
  Wheels from the side too, an arrow with its number in millimetres for each box of the tab, and the
  one whose box is open lit up. This takes the place of the numbered arrows of 2026-12-28 ("see what
  you measure"), which had a small drawing for each section.
- **The facts are four pictures with their numbers;** the exact ones, the sentences of each tab and
  the competition rules' checks open where they are pressed. Nothing of the form is gone.
- **Add a sensor is three pictures** (colour, distance, touch), and one sensor is open at a time.

The windows for a LEGO model, the ports from the hub, measuring on the floor and driving the wrong way
are as they were.

**Tests:** `src/lib/robots/measures.test.ts`, `to-measure.test.ts`,
`src/components/robots/robot-colours.test.ts`, `scripts/e2e/robots_pictures.py` and
`scripts/e2e/robots_measure.py` in a browser.

➡️ Its line drawings of motors, wheels and sensors are the real parts since "the Robots page shows the
real parts" (2027-01-01), below.

## Amendment (accepted 2026-12-31): a mat's areas in the 3D view of a run

A child draws areas on a mat, names them and chooses their colours, presses Run and then **3D**, and the
areas are gone: until now that view had the mat's own picture and the solid objects only.

- **The areas lie on the mat in 3D as they do from above** (`src/lib/mats/areas-picture.ts`): the outline
  and the light tint in the colour chosen or the kind's own, a darker line under a pale one, and the
  name. A solid object is not among them: the view builds it, in its colour, as before.
- **For the eye only.** The colour sensor reads the mat's own picture, the simulation and the goals are
  the same, and a program that looks for the orange of an area drawn on a white mat still finds white,
  as from above.
- **An area without a name has its kind's in the page's language,** in both views ("เป้าหมาย") and, in
  grey, in its row; it was the kind's name in the program's code ("target"), and an empty row.
- **The row of an area just drawn comes into view.** It opened under the panel's edge, so the five kinds
  that are to be chosen next were not seen. Not on a phone, where the panel is under the mat: the page
  would leave the mat the child is drawing on.
  Move, Ruler and Area stay under the tabs as the panel scrolls: the row coming into view pushed them
  out of sight, just when a child wants Area again. Not on a phone, nor in a low window.

**Tests:** `src/lib/mats/areas-picture.test.ts` (the looks are the ones in `globals.css`) and
`scripts/e2e/mats_areas_3d.py` in a browser.

## Amendment (accepted 2027-01-01): the Robots page shows the real parts

The Blocks page shows the hub, the motor and the sensors as they are; the Robots page, where a child
says which motor and which sensor a robot has, had line drawings of them. The maintainer asked for "real
pictures as on the Blocks page, because they are easy to understand and look like the real thing".

- **Motors, wheels and sensors are the parts themselves,** drawn from their LDraw models
  (`scripts/part-pictures/`, `src/components/robots/part-pictures.ts`) on the square of their group's
  colour, which the white sensors need to be seen: on the tabs and Next, in the three motor types (each
  its own motor, so that a child can hold theirs beside the picture), in the rows of the other motors
  and the sensors, in Add a sensor, and in the ports read from the hub.
- **The pictures of how to measure have the real robot in them:** the example robot, its wheel under the
  caliper, and in Ahead and Left the sensor that the row is about. What moves in them, and how, is as it
  was. The robot is pale where only its wheels or its sensor matter.
- **The line drawings stay where a small real picture cannot be told apart:** the claw over Other motors,
  the robot's face beside its name, the two motors of Mounted turned round, and the little robots of
  "It drives the wrong way?", where what counts is which way the front points. A motor of another set,
  which the hub can report, has the plain sign of a motor.
- **The small motor's shape is now in the LDraw subset** ([ADR 0017](0017-lego-part-builder.md)): it
  is in the SPIKE Essential set, so the keyword "Spike Prime" did not bring it. A model with one is now
  drawn with it, too.
- The drawing of the child's own robot, with the lengths on it, is as it was: it is drawn from the
  numbers they type, and no picture of a part can show those.

**Tests:** `src/lib/robots/robot-picture.test.ts`, `src/components/robots/measure-pictures.test.ts`, and
the page's checks in a browser (`scripts/e2e/robots_*.py`).
