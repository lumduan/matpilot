# ADR 0020: Physics on the mat: solid objects, moving parts, grabbing and letting go

- Status: **Accepted** 2026-11-30. Proposed 2026-11-29: the maintainer asked for this plan to be
  written then and kept up to date as the work comes nearer, because it will be built
  ("ยังไงก็ต้องทำอยู่แล้ว", "it has to be done anyway"). D6 was answered on 2026-11-29. **On
  2026-11-30 the maintainer accepted every other recommendation** (D1: "เริ่มเลย", "start now";
  D2 to D5 and D7 to D9: "เห็นด้วย", "agreed"). They also settled two things this plan had left
  open:
  - **No new page:** physics goes into the Mats, Robots and Blocks pages, with a "try the
    mechanism" corner ("เห็นด้วยตามที่แนะนำ", "agreed, as recommended"). See "Where it goes in
    the pages" below.
  - **A clickable mockup comes first,** as it did for ADR 0021 ("เห็นด้วย"). It is built, with
    two example LEGO models ("The mockup and the example models", below). Its findings are
    recorded here once the maintainer has tried it. ➡️ Superseded by the built feature
    (decided 2026-12-21, below): no findings will be recorded from it.
  - **Amended 2026-12-18:** after a research report on carrying an object, the maintainer decided
    to add the tipping check with a load ("ทำ", "do it"). See "Tipping with a load: the support
    triangle" below.
  - **Amended 2026-12-24:** the maintainer asked for the wheels to turn in 3D by the distance the
    robot really drives. See "The wheels turn as the robot drives" below.
- Date: 2026-11-29; accepted 2026-11-30
- Built: 13a and 13b on 2026-11-30 (PRs #72 to #75, with the stall blocks and the Docs), 13c and
  13d the next night (PRs #76, #77), each in its "built" section below. 13e was only researched
  and 13f only proposed (both 2026-12-06); neither is decided (➡️ both deferred on 2026-12-21,
  below). Amendments, each built: D6's
  weights (2026-12-01, PR #79), the balance note (2026-12-03, PR #89), contacts kept 2 mm ahead
  (PR #160, accepted 2026-12-06), the claw robot's moving parts filled in (2026-12-18, PR #281)
  and tipping with a load (2026-12-18, PR #284).
- **Decided 2026-12-21 (delegated by the maintainer)**, the open points of the review of that day:
  - **The title** drops "(a plan)" — 13a to 13d and every amendment are built, so it is no longer
    a plan; nothing links to the title's words.
  - **13e** (a grip held by friction, and how sure a run is with objects) **and 13f** ("strong
    enough?") **are deferred: revisit when the real claw has given its numbers** (hardware checks
    21 to 23: the grip at each strength, a block of known weight held while the robot drives, the
    robot and its heavy parts weighed; and the claw checklist's M3 and M4, named under "What 13e
    would take"), or when a level
    or a child's robot needs a weak grip to drop a parcel or a weak motor to fail a lift — both
    change runs that pass today, and without those numbers they would be tuned blind (motor
    figures of ±15 %, a guessed friction of 0.3 to 0.5).
  - **The mockup of 2026-11-30** (below) **is superseded by the built feature**: no findings will
    be recorded from it — it showed this ADR's rules before they were built, and 13a to 13d,
    built on 2026-11-30 and 2026-12-01, are what the Mats, Robots, Blocks and Learn pages run.
  - **The parts' own weights** (D6, check 23) **and the claw fingers' real geometry** (checks 25
    and 27: the short arm on its axle, the fingers' height above the floor) **stay open as hardware
    checks**; nothing else changes until they are done.
- Builds on: [ADR 0016](0016-robots-and-mats.md) (running a program on a mat: the engine, the
  sensors, how sure a run is) and [ADR 0017](0017-lego-part-builder.md) (a robot from its LEGO®
  model: the reader, the size table, the 3D view).

## Context

The maintainer plans physics for runs on a mat: for example, a robot that grabs an object and
lets it go, where the child designs **both the robot and the object** in BrickLink Studio and
exports them as LDraw. MatPilot already simulates the motors and the sensors (ADR 0016) and reads
LDraw models (ADR 0017). The question is what physics needs on top of that, in what order, and
which choices are the maintainer's.

**Today's run is kinematic, and says so:** the robot moves exactly as told, "slipping, bumping
into things, the battery, and the small overshoot of real motors" are left out
(`src/lib/sim/engine.ts`, its header), and a solid object is a rectangle that the distance and
touch sensors see but "the robot itself does not stop at" (`src/lib/mats/mat.ts`, `AreaKind`).

**three.js only draws.** It does not work out forces or contacts. Physics needs a physics engine
beside it: the engine decides where everything is, and three.js shows it.

Every Pybricks fact below was read from source on 2026-11-29 and is cited at
pybricks-micropython v4.1.3, commit `c860b6a00301fb7c6ecd429da11dcb5a6c557c7a` ("FW" =
`https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/`).
Library facts were read from the npm packages named, downloaded on 2026-11-29. Nothing was built
or tried.

## What was found

### 1. What MatPilot has, and what physics would need

| Piece                     | Today                                                                                                                                                                | With physics                                                                                   |
| ------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| Motors and the drive base | `src/lib/sim/engine.ts`, on a virtual clock, following the firmware (cited there)                                                                                    | Unchanged: it still decides what each motor is asked to do                                     |
| Sensors                   | Colour from the mat picture; distance and touch against the mat's edges and solid rectangles (`src/lib/sim/sensors.ts`)                                              | Distance and touch against the objects where they are now, which may have been moved           |
| Solid objects             | Rectangles on the mat; the robot passes through them                                                                                                                 | Bodies with a shape, a weight and a place, that can be pushed, blocked, lifted and dropped     |
| The robot's shape         | Each part's box from the size table (`third_party/ldraw/boxes.json`, in LDU, in the part's own frame), placed through every submodel (`src/lib/ldraw/model.ts`)      | The robot's collision shape: one box per part, or its footprint box when it has no model       |
| 3D                        | The model in the Robots dialog (`src/lib/ldraw/view3d.ts`: three.js 0.186.1 and its LDrawLoader)                                                                     | A 3D playback of the run                                                                       |
| Stalls                    | The simulated `pybricks` ends the run at `run_until_stalled` as not simulated, `stalled()` always answers `False` and `load()` answers 0 (`src/lib/sim/pybricks.ts`) | A motor stalls when something blocks it, by the firmware's rule (section 2)                    |
| How sure a run is         | Replays the run's path 100 times, each as a slightly different robot (`src/lib/sim/spread.ts`); it does not run the program again                                    | Where an object ends depends on the path, so each pretend run would need the physics run again |

### 2. When a Pybricks motor is stalled

- `Motor.run_until_stalled(speed, then=Stop.COAST, duty_limit=None)` runs the motor at `speed`
  until it stalls, then does `then` (FW `pybricks/common/pb_type_motor.c#L345-L370`). With
  `duty_limit` the torque is limited to that share; without it, the limit is the motor's
  maximum (`#L358-L363`). Stopping on a stall is the move's goal (FW
  `lib/pbio/src/servo.c#L650-L684`).
- **Stalled** means the controller "cannot maintain the target speed or position while using
  maximum allowed torque" (FW `lib/pbio/src/servo.c#L809-L812`). The defaults: slower than
  20 °/s for 200 ms (FW `lib/pbio/src/servo.c#L269-L270`). The firmware lets both be changed (FW
  `lib/pbio/src/control_settings.c#L357-L376`).
- `Motor.stalled()` reports it (FW `pybricks/common/pb_type_motor.c#L436-L444`).

This is how a real claw closes on an object and how a robot squares up against a wall: the motor
runs until it cannot turn, and stops. A simulator that knows when something blocks a motor can
follow the same rule, so the same program works on the mat and on the page.

### 3. three.js and physics engines

- three.js r186 ships three small bridges to physics engines
  (`examples/jsm/physics/`: `AmmoPhysics.js` 366 lines, `JoltPhysics.js` 334, `RapierPhysics.js`
  461). **Each one loads its engine from a CDN** (cdn.jsdelivr.net or cdn.skypack.dev, the
  `*_PATH` constant at the top of each file), which MatPilot's CSP and `verify-export.mjs` forbid
  (hard constraint 3 in `CLAUDE.md`). MatPilot would serve the engine from `/vendor/`, as it
  serves MicroPython (ADR 0016), and write its own bridge, with these files as a reference.
- The engine would run in the simulator's Web Worker, beside MicroPython. The CSP already allows
  WebAssembly and workers from this site (`'wasm-unsafe-eval'`); no new origin is needed.

### 4. What LDraw gives, and what it does not

- **It gives:** every part, its place and its turn, through submodels (`src/lib/ldraw/model.ts`);
  each part's box (the size table); which parts are SPIKE motors, sensors and wheels, and where
  their shafts and fronts point (`src/lib/ldraw/parts.ts`).
- **It does not give:**
  - weight, or what anything is made of;
  - how parts connect, or which parts move: an `.ldr` is one pose of the model;
  - a collision shape better than a box.
- **Weights in BrickLink Studio stay in Studio:**
  - Studio takes part weights from BrickLink's catalogue; a custom part gets one only when it is
    linked to a catalogue entry (a BrickLink moderator,
    [forum thread 367570](https://www.bricklink.com/messageThread.asp?ID=367570)).
  - The LDraw file Studio exports carries none: the format has no line for weight
    ([LDraw file format](https://www.ldraw.org/article/218.html)). None of the 1,622 library
    files MatPilot serves mentions a mass, a weight or grams (➡️ nor do the 1,667 it serves since
    2027-01-01).
  - BrickLink says its catalogue weights "are supplied by BrickLink members and are not
    guaranteed to be accurate", and are "a general guide and not a scientific absolute"
    ([Item Weight](https://www.bricklink.com/help.asp?helpID=260), read 2026-11-29).
  - MatPilot cannot fetch them while it runs (hard constraint 3), and copying them would need
    BrickLink's terms checked first.
- **A box is wrong for an L-shaped part:** it fills the inside corner. A claw finger made of an
  L-shaped beam would grab air there.
- **A submodel has its own origin and axes:** it is placed like a part, by a type 1 line. So a
  child can put the moving part of a mechanism, such as an arm or a claw, into a submodel in
  Studio.

### Libraries checked on 2026-11-29

| Engine    | npm package and version                                             | Licence    | Download (gzipped)                            | Same result on every computer?                                                                                                                                                                          | Notes                                                                                                                                                                      |
| --------- | ------------------------------------------------------------------- | ---------- | --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Rapier    | `@dimforge/rapier3d-deterministic` 0.21.0 (published 2026-09-25)    | Apache-2.0 | 3.1 MB WebAssembly (1.17 MB)                  | **Yes:** this build has "a guarantee of a cross-platform deterministic execution"; the plain `@dimforge/rapier3d` is deterministic only "on the same machine" (the package README, "Feature selection") | Maintained; three.js has a bridge for its plain build. The `-compat` packages put the WebAssembly inside a 4.4 MB JavaScript file instead of a separate `.wasm`            |
| Jolt      | `jolt-physics` 1.1.2 (2026-11-21)                                   | MIT        | 2.0 MB WebAssembly, single-threaded (0.75 MB) | A build option (`-DCROSS_PLATFORM_DETERMINISTIC=ON`, README "Building"); whether the npm builds use it is not stated                                                                                    | Fast; three.js has a bridge for it                                                                                                                                         |
| MuJoCo    | `@mujoco/mujoco` 4.0.1 (2026-11-11), Google DeepMind's own bindings | Apache-2.0 | 11.2 MB WebAssembly (2.76 MB)                 | Not stated                                                                                                                                                                                              | Made for robotics research, where contacts and grasping are everyday work. Its README: "still a WIP", and "as of November 13th 2025, Windows support remains experimental" |
| cannon-es | `cannon-es` 0.20.0                                                  | MIT        | 346 KB plain JavaScript (75 KB)               | Not stated                                                                                                                                                                                              | The smallest; no release since 2022                                                                                                                                        |

Ammo.js (a port of Bullet) was not compared: its npm package, `ammo.js` 0.0.10, has no licence
field and no release since 2022. For scale: three.js's main chunk in MatPilot's build is about
356 KB (84 KB gzipped, the export of 2026-11-10), and the MicroPython WebAssembly about 199 KB
before gzip (ADR 0016).

## Proposal

**Milestone 13**, step by step. Each step is useful on its own.

1. **13a · Solid objects.**
   - A physics engine runs in the simulator's worker.
   - **Objects** on the mat become bodies:
     - a plain box, cylinder or ball, with its size and weight; or
     - a LEGO model (`.ldr`), from its parts' boxes, with its weight;
     - placed on the Mats page as areas are today.
   - **The robot** is a body made of its parts' boxes (its footprint box when it has no model).
     The engine moves it exactly as today (a kinematic body).
   - **Pushing and blocking:**
     - the robot pushes light objects;
     - it stops when a wall or an object marked fixed blocks it. Its wheels stop, and its motors
       stall by the firmware's rule (section 2).
     - So `run_until_stalled`, `stalled()` and squaring up on a wall work on the page.
   - The 2D playback shows objects where they are, and the distance and touch sensors see them
     there.
2. **13b · 3D playback.** The run in 3D with three.js: the mat picture as the floor, the robot's
   model (or its box) and the objects. No new physics.
3. **13c · Moving parts.**
   - In the Robots dialog, a submodel of the robot is turned (or slid) by a motor, with its gear
     ratio: an arm, a lift or a claw.
   - The engine moves it as the program asks. It stops when blocked, and its motor stalls, as in
     13a.
   - A "run until stalled" block comes with its citation, Python reader, vocabulary word and
     Every block entry. ➡️ Built earlier, with 13a, as two blocks: see "Step 13a, built".
4. **13d · Grab and let go ("glue").**
   - When both sides of a claw touch an object and the claw's motor has stalled closing, the
     object is fixed to the claw and moves with the robot.
   - When the claw opens, the object is let go and falls.
   - An object too heavy for the claw's motor slips out.
5. **13e · Later:** a grip held by friction (the engine's own contacts), and how sure a run is
   with objects (each pretend run runs the physics again).
   ➡️ Neither is built. The friction grip was researched on 2026-12-06: see
   [A grip held by friction, researched](#a-grip-held-by-friction-researched-13e-2026-12-06).
   ➡️ Deferred on 2026-12-21 until the real claw's numbers are in (the Status, "Decided
   2026-12-21").

```
13a Solid objects (engine, stalls) ──┐
                                     ├──→ 13c Moving parts ──→ 13d Grab and let go ──→ 13e later
13b 3D playback (no physics) ────────┘
```

13c needs 13b because a lift or a claw moves up and down, which the 2D view from above cannot
show. Rough size, against what was built for ADR 0016:

| Step | Size   |
| ---- | ------ |
| 13a  | large  |
| 13b  | medium |
| 13c  | medium |
| 13d  | small  |
| 13e  | large  |

## Decisions for the maintainer

- **D1 · Do it, and when?** **Answered 2026-11-29: it will be built** ("ยังไงก็ต้องทำอยู่แล้ว").
  **When: answered 2026-11-30: start now** ("เริ่มเลย"), with the real-world checks of milestones
  7 and 10 (the run on the real mat, the model against a ruler) done alongside. The building does
  not wait for them. Comparing a physics run with the real robot does, so they should be done
  before that comparison is trusted.
  - This ADR had recommended waiting for those checks. On 2026-11-30 the recommendation offered
    was to start now with the checks alongside, and the maintainer accepted it.
- **D2 · The physics engine.** **Accepted 2026-11-30: Rapier's deterministic build.**
  - It gives the same result on every computer, so a teammate's run matches yours.
  - Its licence fits, it is maintained, and its size is in the middle.
  - Alternatives:
    - MuJoCo: the best at contacts and grasping, but about 2.4 times the download, and its own
      README calls Windows support experimental;
    - Jolt: smaller and fast, but whether it gives the same result on every computer is unclear.
  - Check the choice with a small trial at the start of 13a: the load time on a school laptop, a
    box pushed, a claw closing.
- **D3 · How a grip works.** **Accepted 2026-11-30: glue first (13d), friction later or never
  (13e).**
  - In every engine, a grip held by friction shakes, slips or throws the object unless it is
    tuned for each object. ➡️ Not so for Rapier in a simple case, researched 2026-12-06: a claw
    whose squeeze is limited held a parcel by friction, smoothly, with a threshold as worked by
    hand ("A grip held by friction, researched", below). Glue stays until the maintainer decides
    13e.
  - Glue behaves the same every time, which a child can plan with.
- **D4 · How moving parts are marked.** **Accepted 2026-11-30: a submodel in Studio, with its
  origin on the axle.**
  - The page asks which motor moves it, about which axis, and the gear ratio. The ratio can also
    be measured: turn the motor 360° and read how far the arm turned.
  - Alternative: tap the moving parts in the 3D view. No Studio work, but parts are picked one by
    one.
- **D5 · Collision shapes.** **Accepted 2026-11-30:**
  - each part's box first, with wheels and round parts as cylinders;
  - later, convex pieces for L-shaped parts, worked out once per part by
    `scripts/ldraw-library.mjs` from the shapes subset, and never in the browser.
- **D6 · Weight.** **Answered 2026-11-29: typed in grams, plus a table of the heavy SPIKE parts**
  ("เห็นด้วย", "agreed").
  - **How much:** an object's or the robot's total weight is typed in grams, weighed on a kitchen
    scale. This is one real measurement of the whole thing, which also counts parts that are not
    LEGO (a ball, tape, rubber bands).
  - **Where the weight sits** (the centre of mass, which decides whether a lifted object tips):
    - MatPilot keeps a table of the heavy SPIKE parts' weights. The maintainer weighs each once on
      a kitchen scale: the hub with its battery (`45601`), the large motor (`54675`), the medium
      motor (`54696`), the colour sensor (`37308`), the distance sensor (`37316`) and the force
      sensor (`37312`).
    - In a model, these parts carry their own weight where they are. The rest of the typed total
      is spread over the other parts by the volume of their boxes. If the total is less than the
      SPIKE parts weigh, the page says so.
    - Each weight in the table says how it was measured (the scale, how many parts were weighed
      together, the date), like any claim checked on hardware. Parts nobody has yet, such as the
      small motor (`68488`) or the Robot Inventor hub (`67718`), are spread by volume until
      someone weighs one.
  - **Not used:** BrickLink's catalogue weights (section 4). MatPilot cannot fetch them, copying
    them needs BrickLink's terms checked, and BrickLink calls them a general guide.
    ➡️ **Superseded on 2026-12-01 by the maintainer, until the parts are weighed:** see "D6
    amended" below.
- **D7 · The robot when it pushes.** **Accepted 2026-11-30: a kinematic robot**: it moves exactly as told,
  as today, and stops at walls and fixed objects.
  - Later, only if runs on the real mat show the need: a heavy object slowing the robot, and
    wheels slipping.
  - Alternative: a fully physical robot, with wheels held by friction. Truer, but it changes
    every run that works today and needs much tuning.
- **D8 · How sure a run is, with objects.** **Accepted 2026-11-30: later (13e).** Until then, how sure a run
  is shows the robot's spread only, and says that objects are not run again.
- **D9 · Part of the first usable release?** **Accepted 2026-11-30: no.**

## Where it goes in the pages (decided 2026-11-30)

No page of its own: a physics run is still a run on a mat, of the same program, with the same
robot.

| What                                                                 | Where                                                                   |
| -------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| Objects with a shape, a size, a weight, and "fixed"                  | The Mats page, Mat tab: today's "Solid object" areas become them        |
| The run with physics, from above or in 3D (13b)                      | The Mats page's run, with a switch between the view from above and 3D   |
| What happened: touches, pushes, stalls, grips, letting go            | The run's review, as lines with their time                              |
| Moving parts (D4), with their motor, axis and gear ratio             | The Robots page, in the LEGO model dialog                               |
| The robot's weight, and the heavy SPIKE parts' table (D6)            | The Robots page, beside the moving parts                                |
| "Try the mechanism": turn a moving part, or close it until it stalls | The Robots page, in the LEGO model dialog, with nothing sent to the hub |
| "Run until it stalls" and "is stalled?"                              | The Blocks page, with the motor blocks                                  |

## The mockup and the example models (2026-11-30)

**The mockup** is a private claude.ai artifact the maintainer can open:
https://claude.ai/artifact/JB6BQW2ZorbWmZd2jiZ6Gy. ➡️ Superseded by the built feature on
2026-12-21 (the Status, "Decided 2026-12-21"): it stays as history, and no findings will be
recorded from it.

- **It runs no physics engine.** Two runs are scripted by this ADR's rules:
  - **grab and carry:** drive, close the claw until it stalls, glue, turn, drive, open, back up;
  - **push a box:** the robot pushes it to the wall and is blocked.
- **Each can be switched to "today":**
  - grab and carry stops at "until it stalls", which today's simulated `pybricks` does not run;
  - push a box passes through the box and stops at the wall by milestone 14's wall rule.
- **It shows the pages above**, drawn as MatPilot's.
- **Two of its rules are examples, not decisions:**
  - an object over 200 g slips out of this claw. The real limit comes from the motor's
    strength, in 13d;
  - a blocked move ends after its motors have stalled. How a blocked `DriveBase` move ends on
    the hub has not been read from the firmware yet: 13a must cite it before the engine copies
    it.
- **The mockup, unlike MatPilot, loads three.js from jsDelivr,** because a claude.ai artifact
  cannot serve files of its own. MatPilot keeps serving three.js itself (hard constraint 3).

**Two example LEGO models**, sent to the maintainer, were written for it. They are not in the
repository yet: 13c can take them as its test models.
➡️ Both are in `src/lib/ldraw/fixtures/` since 13c (PR #76), as its test models.

- **`claw-bot.ldr`:** a SPIKE Prime driving base with a two-finger claw, 21 parts.
  - The chassis: an 11 × 15 frame on two large motors, with 56 mm wheels and a ball caster.
  - Two colour sensors look down, 32 mm apart.
  - A medium motor turns two meshing 24-tooth gears. Each finger, with its gear and axle, is a
    submodel with its origin on its axle, as D4 says: `claw-right.ldr` (ratio 1) and
    `claw-left.ldr` (ratio −1).
  - **MatPilot's reader** (`readLdraw`, `robotFromModel`, `packModel`) gets:
    - 56 mm wheels, a 104 mm track, the large motors driving, the left one turned round;
    - both colour sensors 54 mm ahead of the axle and 16 mm to each side, 8 mm above the floor,
      looking down;
    - the medium motor as a motor that drives nothing;
    - the front from the colour sensors;
    - no notes, no unknown parts, and every shape found (14 of them).
  - The parts come from the library MatPilot serves. They were placed by their sizes and hole
    positions, not checked against a set's parts list, and not built: Studio may show some parts
    as not connected.
  - ➡️ **Renamed on 2026-12-01:** Studio drew five of its parts as "?", because they had LDraw's
    names. The file is now written as Studio exports, with Studio's names and colours (ADR 0017,
    [Studio's names for parts](0017-lego-part-builder.md#studios-names-for-parts-read-2026-12-01)),
    and the ball caster is its beam and its ball. That makes 24 parts and 15 shapes; MatPilot reads
    the same robot as above.
  - ➡️ **Rebuilt on 2026-12-01, the same day:** as built, its claw could not have turned (the
    fingers' beams had round holes, a thin liftarm locked both axles together, and the motor's
    axle did not reach its turning hub). The claw now works as built, with 16-tooth gears; that
    makes 35 parts and 20 shapes. See
    [The example claw, rebuilt to work as built](#the-example-claw-rebuilt-to-work-as-built-2026-12-01).
- **`game-block.ldr`:** 16 Technic bricks 1 × 4, 32 × 32 × 40 mm.

## Step 13a, built (2026-11-30)

The maintainer asked for the physics to be built overnight, in the parts that can be built and
checked in the simulator without them ("พัฒนาระบบฟิสิกเองยาวๆ ข้ามคืน ... ในส่วนที่คุณทำเองแล้ว
sim ทดสอบเองได้"). 13a is built; the choices made while building it are below, for the
maintainer to review.

### What a run does with physics

- **The robot is stopped by:**
  - the mat's walls (milestone 14's rule, unchanged);
  - the fixed objects, by the same rule against each flat face, so it squares up on a box as on a
    wall;
  - an object it cannot push, for example one pinned against a wall.
- **Its wheels stop where it is stopped:** they do not slip. So its motors fall behind and stall
  by the firmware's rule (section 2, and `src/lib/sim/engine.ts`'s header):
  - **a motor:** slower than 20 °/s while its reference is not, for 200 ms;
  - **the drive base:** when its distance control or its heading control is held. Each takes its
    motors' stall speed and time (FW `lib/pbio/src/drivebase.c#L57-L76`, `#L1049-L1072`).
- **While stalled, a move waits** ("This compensates for any time we may have spent pausing when
  the motor was stalled": FW `lib/pbio/src/control.c#L248-L250`). A move is done only on its
  target (`control.c#L93-L145`), and nothing in v4.1.3 sets "stop on stall" for the drive base.
  So `straight()` into a wall keeps the program waiting, as the firmware says it does on the hub.
  The run's review then says the time ran out while the robot was held. This is read from the
  firmware, not yet seen on the hub: compatibility check 20.
- **What a program can now ask:**
  - `run_until_stalled()` runs a drive wheel's motor until it stalls, stops it, and gives the
    angle (FW `pybricks/common/pb_type_motor.c#L345-L370`, `#L308-L316`);
  - `Motor.stalled()` and `DriveBase.stalled()` answer.
  - On a motor that turns nothing the mat can stop (a claw, before moving parts in 13c), the run
    says so and stops.
- **Pushing:** the robot pushes the objects that have a weight. Rapier's deterministic build
  moves them, each a dynamic body on the floor, with the walls and the fixed objects round it.
- **Sensors:** the distance and touch sensors see the objects where they are now: turned boxes,
  and discs for cylinders and balls.
- **Two runs of the same program give the same result** to the last digit (a test).
- **With physics off** (a switch on the Run tab), a run is as before: the wheels slip at the
  wall, the robot drives through objects, and nothing stalls.

### On the page

- **Mat tab:** a "Solid object" area has a shape (box, cylinder or ball), a height, a weight in
  grams from a kitchen scale, and **Fixed**. Mat files are version 2. An object marked before
  has no weight, so it stops the robot.
- **Run tab:** **Physics: solid objects and stalls**, on by default.
- **The run:**
  - the playback draws each pushed object where it is;
  - the review lists, with times, what was touched and pushed, what would not move further, and
    which motors and the drive base stalled;
  - it names the objects that ended inside a target.

### Choices made while building, for the maintainer

1. **The engine's package:** `@dimforge/rapier3d-deterministic-compat` 0.21.0. It is the same
   deterministic build as ADR's section 3, packed as one ES module with its WebAssembly inside:
   4.37 MB, 1.66 MB gzipped.
   - The plain package's modules import each other without file extensions and import the
     `.wasm` as a module, which a browser cannot load without a bundler step.
   - The cost: about 0.5 MB more to download than the separate `.wasm` (1.17 MB gzipped).
   - It is served from `/vendor/rapier/`, checked by `verify-export.mjs`, with its licence in
     NOTICE, and the worker loads it only when the mat has an object the robot can push.
2. **Rapier moves the objects; the robot's own stops are two-dimensional**, as the walls' were.
   So squaring up on a wall or a fixed face still ends as the Path tab's Wall move plans it, and
   a mat with only walls and fixed objects never downloads the engine.
3. **Not weighed means it does not move.** Typing a weight lets the robot push it, unless
   **Fixed** is ticked.
4. **While held, the drive base takes the turn the wall gave it as its own heading.** A
   simplification: the real one may fight the wall a little.
5. **A held motor is taken to be at its maximum torque**, so `duty_limit` is not modelled:
   blocking is all or nothing.
6. **Physics is on by default.** It changes a run only where something stops the robot.

### Found while building

- **A body at rest sleeps,** and the robot coming at it did not wake it in time: the robot sank
  44 mm into a box before the box moved, against 0.1 mm with the box awake. The world now wakes
  every object the robot comes near.
- **The engine trial, in Node on the build server:**
  - Rapier initialised in 161 ms;
  - pushing a box for 10 s of run (2,000 steps of 5 ms) took 0.43 s;
  - two runs gave the same numbers.
  - The browser's load time on a school laptop is still to be measured: compatibility check 18.

### Not built yet

- objects made from a LEGO model (`.ldr`): objects are boxes, cylinders and balls for now;
- the Docs;
- 13c and 13d.

➡️ The Docs came the same night (PR #75), and 13c and 13d the next (below). Objects made from a
LEGO model are still not built.

**The blocks came the same night**, with 13a rather than 13c (the plan's section 13c named
them), because a drive wheel can already stall:

- "motor … run ↻ until it stalls, strength … %" makes
  `run_until_stalled(speed, then=Stop.HOLD, duty_limit=…)`;
- "motor … is stalled" makes `stalled()`.

Each has its reader, vocabulary word, Every block entry, search words and Pybricks citations
(`src/lib/blocks/pybricks.ts`), and a Docs section on the Blocks page. On the Mats page, only a
drive wheel's motor can stall until moving parts come.

One limit, for the maintainer: the generator refuses a simple motor block on a wheel's port in
a program that also drives with Movement blocks, as it did before. So "start moving backward,
then wait until motor A is stalled" is refused, and squaring up that way needs a block for the
drive base ("the robot is stuck", `DriveBase.stalled()`), which is not built.
➡️ Built the next day: see
["The robot is stuck", built](#the-robot-is-stuck-built-2026-12-01).

## Step 13b, built (2026-11-30)

**A run in 3D:** the playback bar's **3D** button shows the run with three.js, in place of the
view from above, and **From above** goes back. No new physics: it draws the run's frames
(`createRunView` in `src/lib/ldraw/view3d.ts`, still the only module that imports three.js).

- **The floor** is the mat's own picture, at most 2,048 pixels across, with the walls round it.
- **The objects:** the fixed ones stand where they are. The pushed ones move and turn, from
  each frame's objects (their full rotation, so a ball that rolls shows it).
- **The robot** is its LEGO model, packed with the shapes this site serves and stood in the
  ROBOT frame the Robots page worked out. Without a model, it is a box with two wheels from its
  outline, and the view says how to make it from a model.
- **The camera** starts in front of the robot's start and follows it, keeping the turn and
  zoom the viewer chose.
- three.js, and the parts' sizes for a model, are loaded only when 3D is chosen.

## Steps 13c and 13d in the engine, built (2026-12-01)

The simulation now turns a robot's moving parts and lets a claw grip.

**On the page (built the same night):**

- the Robots page's model dialog lists every submodel under **Moving parts**, each with the
  motor that turns it, the axis and the gear ratio;
- **Try it** turns the motors in the 3D view;
- a run with physics takes the moving parts from the robot's model;
- the run in 3D turns them;
- the Robots Docs have "Parts that move", and compatibility check 22 compares a real claw.

- **What a moving part is** (D4): a submodel of the robot's LEGO model, its origin on its axle,
  turned about one of its own axes by a motor through a gear ratio.
  - The robot keeps them with its model (`RobotModel.moving`); robot files are version 2.
  - `src/lib/ldraw/moving.ts` works out each part's boxes and axle in the ROBOT frame, and the
    boxes of everything else, the robot's body.
- **In the physics engine:**
  - each moving part is a kinematic body turned by its motor's angle times its ratio;
  - the robot's body is its parts' boxes (D5), not one outline box, so an object can stand
    inside an open claw;
  - a part pushes the objects it meets.
- **When a part is held:**
  - **held** means deeper than the tolerance, 1.5 mm, in something (a wall, the floor, a fixed
    object, or an object it squeezes), and deeper than a step before; ➡️ since 2026-12-06 an
    object the robot can push counts only when it cannot get out of the way (see "Contacts kept
    in advance, and what holds a part" below);
  - its motor then stops there and stalls by the firmware's rule (section 2), so
    `run_until_stalled()` closes a claw on an object.
  - The motor may turn back at once.
- **Grip (13d, D3):**
  - when a moving part's motor stalls with an object touching two of the robot's bodies (two
    fingers, or a finger and the robot), the object is glued to the claw and moves with it;
  - when the motor turns back, the claw lets go and the object falls.
  - The run's review says "Gripped" and "Let go of".
- **Stuck** (an object the robot cannot push) is now tested against the robot's body boxes, not
  its moving parts. A claw that squeezes an object does not push the robot away from it.
- **Tested with the example claw robot** (`src/lib/ldraw/fixtures/claw-bot.ldr`): the claw
  closes on the 32 mm block, the motor stalls near −24° (the block is met near −13° and
  squeezed until held), and the block is carried through a turn and a drive and let go.
  - ➡️ **With the claw rebuilt on 2026-12-01** (below), the motor still stalls near −24°; the
    wider fingers meet the block's sides near −21° instead.

### Found while building

- **D5 in practice, at once:** each finger of the first example claw was one L-shaped beam
  (32526), whose box fills the L's inside. So the block stood inside both fingers' boxes, and the
  claw "stalled" at 0°.
  - The example's fingers are now two straight beams each, stacked and pinned: a 3-hole beam
    out from the axle and a 5-hole beam forward. Their boxes are right.
  - ➡️ **Not so, found on 2026-12-01:** no pin joined those beams, and their holes were round, so
    the axle turned inside them. The fingers are now two straight thin liftarms locked to the
    axle and to each other by axle holes (below). Straight parts still keep the boxes right.
  - A child's claw made with L-shaped beams has the same problem until those parts get their
    convex pieces (D5's later step).
  - ➡️ **2026-12-17:** the example's fingers are L-shaped beams again, because the SPIKE Prime set
    has no thin liftarms. The 3 × 5 L-shaped beam (32526) is now a box along each arm, from a
    table checked against its holes (`BEAM_ARMS` in `src/lib/ldraw/moving.ts`). D5's later step,
    pieces for every bent part from the library script, is still to come. See
    [The example robot from the SPIKE Prime set](#the-example-robot-from-the-spike-prime-set-2026-12-17).
- **A claw that closes on nothing never stalls on the page.** The moving parts do not meet each
  other or the robot's body (an axle passes through the beam that holds it), so nothing stops
  fingers that meet. Give such a move a number of degrees instead.
- **A weight is not yet a reason to slip out** ("An object too heavy for the claw's motor slips
  out", 13d): the motor's strength is not modelled (as `duty_limit` is not).

## "The robot is stuck", built (2026-12-01)

After the overnight report, the maintainer asked for the drive-base block it proposed ("อยาก",
"I want it"): backing into the wall until it stops the robot, to square up.

- **The block:** "the robot is stuck", a question in Movement, makes `robot.stalled()`
  (`DriveBase.stalled()`, cited in `src/lib/blocks/pybricks.ts`). It counts as a movement block,
  so the program sets up the drive base.
- **The toolbox:** under "Back up until the wall stops the robot", after "square up on the wall":
  "start moving backward", "wait until the robot is stuck" and "stop moving" together, and the
  block alone.
- **Why a drive-base block:** a program that drives with Movement blocks may not also use a
  wheel's motor on its own (the generator refuses it), so "motor A is stalled" cannot be used
  for this.
- **On the page and on the hub:** the page lets the wall turn a robot that meets it turned until
  it lies flat (Step 13a, choice 4). On the hub, the drive base's heading control holds the
  heading while it drives, so a robot that meets the wall turned may count as stuck before it
  lies flat. The Docs suggest "square up on the wall … 0.5 seconds" after it, which pushes each
  wheel on its own. Compatibility check 19 compares the two.
- **Also fixed:** three texts still said that moving parts "come later" (the Mats and Blocks
  Docs, the Every block entry of "until it stalls", and the message of a run that stalls a motor
  nothing on the mat stops).

## D6 amended: the parts' published weights, until they are weighed (2026-12-01)

The maintainer will weigh the SPIKE parts later. Until then they asked for the parts' figures
from the internet, added up ("ใช้ข้อมูลจาก internet ของแต่ละชิ้นบวกกันไปก่อน", "for now, use
the internet figures for each part and add them up").

- **The figures** (`src/lib/ldraw/weights.ts`, each with its page, looked up on 2026-12-01):
  - the hub without its battery, 63 g, is LEGO Education's own figure (the Technic Large Hub
    tech spec sheet);
  - the rest come from BrickLink's catalogue, a general guide. That covers the battery
    (86.7 g, counted with the hub), the motors (the angular motors with their cables), the
    sensors, the two wheels with moulded tyres, the ball caster, the big panel plate and 20
    common beams, pins, axles and a gear;
  - LEGO's motor, sensor and battery sheets give no weight, and no page by someone who weighed
    the parts was found.
  - NOTICE names the sources. MatPilot fetches nothing.
- **A part with no figure** counts by the size of its box, at 0.55 g per cm³: the middle of the
  plastic parts with figures (0.15 for the open frames, up to 0.8 for the axles). A part the size
  table does not know counts nothing, and the model dialog says how many there were.
- **Where it shows:** the Robots page's model dialog, under "What MatPilot found":
  - the total;
  - how much comes from published figures;
  - how much is estimated by size.
- **What it sets:** "Use these numbers" sets it as the robot's weight only when the robot has
  none. A weight typed on the Robots page, a kitchen scale's, stays.
- **The example claw robot:**
  - all 23 parts have figures, adding to 429.6 g;
    - ➡️ with the claw rebuilt (below): all 35 parts, 431.0 g;
    - ➡️ since 2026-12-17, from the
      [SPIKE Prime set's parts](#the-example-robot-from-the-spike-prime-set-2026-12-17): 89
      parts, 471.6 g;
  - the ball caster (9.04 g) was looked up after its box gave about 19 g: an H-shaped beam is
    mostly air, so a guess by size can be twice too much for such parts.
- **Still as decided:** the heavy SPIKE parts' own weights, measured on a kitchen scale, replace
  these figures when the maintainer has them, each with how it was weighed. Where the weight
  sits (the centre of mass) is not used yet. Compatibility check 23 compares a real robot.
  ➡️ Used since 2026-12-03 (`centreOfMass`), for the balance note: see
  [The balance note on the Robots page](#the-balance-note-on-the-robots-page-2026-12-03).

## The example claw, rebuilt to work as built (2026-12-01)

The maintainer opened the example claw robot in Studio a third time, and it opened ("ได้แล้ว",
"it works now"). Then they asked how the motor would move the fingers, since the axle did not seem
locked to them ("ถ้ามอเตอร์หมุนจริงมันจะขยับแขนคีบได้ยังไง ... เพราะ pole มันไม่ได้ล็อคกับแขนหรือเปล่า",
"if the motor really turned, how would it move the claw's arms? ... isn't it because the pole is
not locked to the arm?"). They were right: as built, the claw could not turn. MatPilot turned the
fingers anyway, because a submodel turns as one piece (D4). Nothing checked that its parts were
held to the axle.

### What was wrong

Checked against the holes that the LDraw library draws for each part:

| Part                                                      | What it does as built                                                           | What follows                                                                                                      |
| --------------------------------------------------------- | ------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| Each finger's 3-hole beam (32523) and 5-hole beam (32316) | Only round holes: the axle turns inside the 3-hole beam                         | The gears turn; the fingers do not                                                                                |
| The same two beams                                        | No pin joins them                                                               | Each finger falls apart                                                                                           |
| The thin 4-hole liftarm (32449) above the gears           | Its axle holes, one at each end, are on both axles                              | It locks the two axles together. The gears turn them opposite ways, so nothing turns and the motor stalls at once |
| The right finger's 6-stud axle                            | Ends at the face of the motor's turning hub; the hub's axle hole is 1 stud deep | The motor turns nothing                                                                                           |
| The left finger's axle                                    | Held only by that thin liftarm                                                  | Nothing holds it                                                                                                  |

The rest of the robot has no pins either. Its frame, hub, motors, wheels and sensors are placed
where they belong, but nothing pins them together. That is unchanged: making the whole robot
buildable is a decision for the maintainer.
➡️ Decided the same night ("ใส่ pin เลย", "put the pins in"): the whole robot is now pinned, with
build steps. See [The whole example robot, pinned](#the-whole-example-robot-pinned-with-build-steps-2026-12-01).

### The new claw

- **The gears:**
  - The claw motor moves 4 mm to the robot's left, so the fingers' axles are 8 mm to each side
    (they were 12 mm), 16 mm apart.
  - Two 16-tooth gears (94925) mesh at that spacing, so the ratios are still 1 and −1.
- **Right finger (`claw-right.ldr`):**
  - A 7-stud axle (44294) goes 1 stud up into the motor's turning hub, by its axle hole.
  - A bush (3713) keeps the gear off the hub. Then come the gear and the finger.
- **Left finger (`claw-left.ldr`):**
  - A 10-stud axle (3737) turns in the round middle holes of two cross blocks (32184).
  - Four axle pins (43093) in the pin holes of the motor's left side hold the blocks.
  - Bushes between and under the blocks keep the axle from sliding.
  - Its gear is turned half a tooth (11.25°), so the teeth mesh.
  - ➡️ The cross blocks went on 2026-12-03: both axles now turn in beams fixed to the robot. See
    [The example robot, made sturdy](#the-example-robot-made-sturdy-2026-12-03).
- **Each finger:**
  - A thin 4-hole liftarm (32449) sits on the axle by its axle hole and reaches 3 studs out.
  - A thin 5-hole liftarm (11478) reaches 4 studs forward.
  - A 2-stud axle (32062) through both their end axle holes joins them.
  - Straight parts keep the boxes right (D5).
  - ➡️ **Replaced on 2026-12-17** (the SPIKE Prime set has none of these three parts): a 2-hole
    beam and an L-shaped beam joined by a pin. See [The example robot from the SPIKE Prime set](#the-example-robot-from-the-spike-prime-set-2026-12-17).
- **Counts:**
  - 35 parts (there were 24) and 20 shapes.
  - 431.0 g, every part with its BrickLink figure. The seven new parts' figures were looked up on
    2026-12-01.
- **What MatPilot reads is the same robot:**
  - 56 mm wheels and a 104 mm track;
  - the colour sensors 54 mm ahead and 16 mm to each side;
  - no notes, and the body 88 × 189.6 mm.
  - ➡️ Changed when the whole robot was pinned (below): a 112 mm track, the sensors 56 mm ahead,
    and 74 parts. ➡️ And when it was balanced (2026-12-03, below): the sensors 24 mm ahead.
- **The grip test** (`src/lib/sim/claw.test.ts`):
  - The fingers' short arms touch the block's back near 4° and push it a little.
  - Their long arms meet its sides near 21°. They open wider than before: 57 mm between them, where
    it was 49 mm.
  - The motor still stops near −24°.

### How it is checked

`src/lib/ldraw/claw-build.test.ts` uses a connection check that only the tests use
(`src/lib/ldraw/test-connections.ts`). The check reads each part's hole primitives from the
library, and knows axles, pins and gears by their numbers. The test confirms that:

- the right axle is locked 20 LDU into the motor's turning hub;
- every part of each finger turns with its axle, locked on it or on a shaft locked to it;
- outside its own finger, an axle is locked only in the motor's hub, and the left axle turns in
  the cross blocks' two round holes;
- each axle pin has its axle in a cross block and its pin in the motor;
- the gears' centres are 40 LDU apart, where 16 and 16 teeth mesh.

Run on the file as it was before this change, the same test fails: the motor turns nothing, and
the thin liftarm locks both axles.

### Not confirmed

- Nobody has built the claw. Studio checked only that its parts exist: it does not say whether
  they connect. The check above reads holes only, and parts were kept apart by their boxes.
  ➡️ The maintainer built the whole robot, the claw included, on 2026-12-03 and again on
  2026-12-17 (sections below).
- The colours are common ones for each part. They are not checked against Studio's Color
  Validator; compatibility check 24 covers it. ➡️ Checked the same evening: the maintainer
  opened the file in Studio, with no "?" and no "!" on any part.
- The parts are not checked against the SPIKE Prime set's parts list: BrickLink's and
  Rebrickable's inventories did not load. ➡️ Checked since 2026-12-17 (`claw-build.test.ts`,
  "The set's parts"): see
  [The robot from the SPIKE Prime set](#the-example-robot-from-the-spike-prime-set-2026-12-17).
- The chassis is not pinned (above). ➡️ Pinned the same night (below).

### Proposed, not built

The Robots page could check a moving submodel the same way and say which part of it does not turn
with its axle, for example "the finger's axle turns in a round hole". That would be a new note on
the page, so it needs the maintainer's decision. Until then, the Robots Docs ("Parts that move")
say to lock a finger to its axle with an axle hole.
➡️ The maintainer wants it (2026-12-01, "อยาก", "I want it"). Built the same night: see
[The Robots page's axle check](#the-robots-pages-axle-check-built-2026-12-01).

## The whole example robot, pinned, with build steps (2026-12-01)

The maintainer will build the example robot from Studio's instructions, and decided that its
chassis should be pinned too ("ใส่ pin เลย", "put the pins in"). Every part of
`src/lib/ldraw/fixtures/claw-bot.ldr` is now held by pins or axles, by the holes the LDraw
library draws. The file is written in build steps.

### How it is held together

- **Drive motors to the frame:**
  - The two large motors move 8 mm out, so the holes on their tops come under the frame's side
    rims.
  - Two pins on each motor go up into the frame. The frame lies 8 mm further forward, so the holes
    line up.
- **Wheels:** each wheel sits on its motor's turning hub by two pins, through the hub's pin holes
  and the wheel's.
- **Hub:** it stands on four pins in the frame's back rim, through the holes in its bottom.
  ➡️ That is one row, so the hub could rock. Since 2026-12-03 it is pinned on two rows: see
  [The example robot, made sturdy](#the-example-robot-made-sturdy-2026-12-03).
- **Ball caster** (now behind the motors):
  - Two 9-hole beams cross the motors' backs, pinned into the holes there.
  - Two upright 5-hole beams are pinned to both.
  - The caster's H-beam is pinned to the upright beams by four pins.
- **Colour sensors:**
  - Two 11-hole beams hang under the frame's front rim on long pins.
  - Each sensor hangs from them by two long pins into the holes in its back.
- **Claw motor:**
  - A 13-hole beam is pinned to the hub's right side.
  - A 9-hole beam is pinned to the claw motor's right side.
  - The two beams are joined by a long pin through both and into the motor, and by a pin
    between them.
  - The motor moves 6 mm up and 2 mm forward to meet the hub's hole rows.
- **Left finger's axle:** a 12-stud axle, with a bush on top above the cross blocks. Nothing sits
  between the blocks, so it can be pushed in from below. The right finger's axle is 8 studs.
- ➡️ The claw motor and both axles are held differently since 2026-12-03 (the motor in three
  directions, each axle in two places): see [The example robot, made sturdy](#the-example-robot-made-sturdy-2026-12-03).

### What changes in what MatPilot reads

|                | Before               | Now                                                                                              |
| -------------- | -------------------- | ------------------------------------------------------------------------------------------------ |
| Parts          | 35                   | 74 (35 pins and 4 axle pins among them)                                                          |
| Shapes in 3D   | 20                   | 23                                                                                               |
| Weight         | 431.0 g              | 455.2 g (every part with its BrickLink figure; the 8- and 12-stud axles looked up on 2026-12-01) |
| Track          | 104 mm               | 112 mm                                                                                           |
| Colour sensors | 54 mm ahead, 8 mm up | 56 mm ahead, 8.4 mm up (still 16 mm to each side)                                                |
| Claw axles     | 86 mm ahead          | 88 mm ahead (still 8 mm to each side)                                                            |
| Body           | 88 × 189.6 mm        | 120 × 214.8 × 104 mm                                                                             |

The grip test still stops the claw motor near −24°. The block ends about 110 mm ahead of the axle
after the turn and the drive.

➡️ The sensors, the claw axles, the body and the block's place changed again when the robot was
balanced: see [The example robot, balanced](#the-example-robot-balanced-2026-12-03).

### The build steps

- The main model has 16 steps; each has a `0 //` comment saying what it adds:
  - 1-3: the drive motors with their pins, then the frame;
  - 4-6: the caster's beams, then the caster;
  - 7: the wheels;
  - 8-9: the front beams, then the sensors;
  - 10-11: the hub, then the beam on its side;
  - 12-14: the claw motor with its cross blocks and side beam, then onto the robot;
  - 15-16: the fingers.
  - ➡️ 20 steps since 2026-12-03, with the hub's beams and the beams under the gears: see
    [The example robot, made sturdy](#the-example-robot-made-sturdy-2026-12-03).
- The right finger has 2 steps and the left finger 3. The bush on the left finger's top comes
  last.
- The steps are LDraw `0 STEP` lines, which Studio writes in its own exports (spike_transporter,
  above, has them between its groups).

### How it is checked

`claw-build.test.ts` adds two checks:

- Every part other than a pin or an axle is held at two places, or locked on an axle. A pin or
  axle counts only when it joins the part to another part.
- Every part is joined to the hub through pins and axles.

The ball is the only exception: the caster's socket holds it. Run on the file as it was before,
the first check lists 13 parts, the hub and the frame among them.

### Not confirmed

- That Studio's Instruction Maker starts from these steps. Studio's own exports have them, but
  nothing here runs Studio. ➡️ A printable guide was made in Studio on 2026-12-17 (PR #267);
  since v7 (PR #275, 2026-12-18) it is laid out from a model of its own,
  `scripts/build-guides/claw-bot/claw-bot-guide.ldr`, the same parts in the order a child builds
  them.
- The parts' fit beyond their holes. Where boxes overlap, it is a box being too big for the
  shape: the wheels' tyres around the motors' turning hubs, and the caster's socket beside the
  upright beams.
- Whether the parts are all in the SPIKE Prime set (as above). ➡️ Checked since 2026-12-17.

## The Robots page's axle check, built (2026-12-01)

The maintainer asked for it ("อยาก", "I want it"). Under **Moving parts**, the model dialog checks
each moving part by the holes in its parts, and says what would stop it turning as built. That
check had been only in the example's tests; it is now `src/lib/ldraw/connections.ts`, and the
tests' `test-connections.ts` reads the library's files from the repository through it.

### What it reads

- **The parts' files:** the ones the 3D view has already packed, every library file the model
  uses. Nothing more is fetched.
- **A part MatPilot has no file for** (drawn as a box): not checked, and the note says how many
  were not.
- **Holes:** as in "How it is checked" above. A hole inside an angular motor's turning hub
  (`u9363…`, `u9534…`) turns with the motor.
- **What a motor turns:** an axle locked in a motor, and then any axle locked in a spur gear that
  meshes with a gear on such an axle.
- **The axle pin (43093) has two different halves**, and the check reads each by itself. Corrected
  2026-12-27: its file draws the round half on −X (`confric4`) and the axle half on +X
  (`axleend20`), and until then the code had them the other way round. A part held by such a pin
  was then taken for one that turns on it, and the note could be wrong.

### What it says

- **A part that would not turn:** a part of the submodel that is not held to its axle, neither
  locked on it nor joined by two shafts to parts that turn. It names the part:
  - on the axle by a round hole: "… sits on its axle by a round hole, so the axle turns inside it.
    Use an axle hole (+).";
  - otherwise: "… is not held to the parts that turn. Join it with two pins, or with an axle
    through axle holes."
  - Up to four such parts are named.
- **An axle held still:** the axle is locked in a part outside the submodel that does not turn:
  - "Its axle is locked in …, which is held still, so the axle cannot turn."
  - If that part is held by nothing else: "… is locked on its axle but is not in …: put it in
    the submodel, so it turns too."
- **An axle that nothing turns:** "Nothing turns its axle: it is not in a motor's turning hub, and
  it has no gear on it" (or "its gears do not reach one that is").
- **No axle at all:** the submodel has no axle on the line it turns about, and is not pinned to a
  motor's turning hub.
- When nothing is wrong: "Checked by the holes in its parts: each moving part turns with its axle,
  and a motor turns it."

### Where it keeps quiet

It says nothing it cannot tell:

- the "nothing turns it" note waits when a gear on the axle is a double bevel gear, which can
  mesh at a right angle, or when within 200 LDU of the axle there is a part with no file or a
  gear-like part it does not follow (a worm, a rack, a turntable, a differential, a chain or a
  pulley, by its name);
- the "no axle" note waits when a pin or an axle joins the submodel to a motor.

So an axle turned by a worm, a rack or a bevel gear at a right angle gets no note at all, right
or wrong.

### Tested

`src/lib/ldraw/connections.test.ts`, on the example and on three copies with one line changed:

| Copy                                           | What it says                                                                    |
| ---------------------------------------------- | ------------------------------------------------------------------------------- |
| The example                                    | nothing wrong, for both fingers                                                 |
| The example, from the packed text the page has | the same                                                                        |
| A finger's liftarm swapped for a 3-hole beam   | the beam sits on its axle by a round hole, and the liftarm in front is not held |
| A thin 3-hole liftarm across both axles        | both axles are locked in it, which is held still                                |
| The right axle a stud shorter                  | nothing turns either axle                                                       |
| Without the motor's and gears' files           | one part of each finger not checked, and nothing claimed                        |

➡️ Since 2026-12-17 the fingers have no thin liftarm: that copy swaps a finger's 2-hole beam for
a 3-hole beam instead, and the note names that beam and the L-shaped beam (both on round holes).

A headless Chromium run of the built site showed the same two notes in the dialog: the example
and the jammed copy.

## The example robot, balanced (2026-12-03)

The maintainer built the example robot from the 74-part file ("แบบที่คุณทำมาต่อได้จริง", "the
design you made really does go together"). Their three photos show it standing on its wheels and
its colour sensors, with the ball caster in the air: "รถล้มไปข้างหน้า ข้างหลังยก ทำให้ color sensor
ติดกับพื้น" ("the car tips forward, its back lifts, so the colour sensors touch the floor"), so it
might not work on a real mat.

### Why it tipped

- A robot on two wheels and a ball caster stands only while its weight is between the wheels'
  axle and the caster. The farther behind the axle, the harder it is to tip forward.
- Worked out from its parts (`centreOfMass`, below), the weight was 2.4 mm behind the axle and
  49.6 mm up. The claw motor (49.5 g, its box's middle 64 mm ahead) and the colour sensors
  (56 mm ahead) nearly balanced the hub (16 mm behind) and the drive motors.
- Slowing down tips a robot forward when it slows faster than g × (how far behind) ÷ (how high):
  481 mm/s² here. A drive base on these wheels slows down at 733 mm/s² (`src/lib/robots/motion.ts`,
  which cites the firmware), so the robot in the file tipped at every stop.
- The real one tipped standing still, so its weight sits a little further forward than the file
  says: the cables are not in the model, and a motor's weight need not be at its box's middle.

### What was looked at first

The maintainer suggested starting from designs others have proved. They are linked here, not
copied (ADR 0017):

- **LEGO Education's Advanced Driving Base:** its five building-instruction books, from the
  lesson
  [Assembling an Advanced Driving Base](https://education.lego.com/en-us/lessons/prime-competition-ready/assembling-an-advanced-driving-base/).
  - Two large motors drive, two medium motors are for tools, and there are two colour sensors:
    the same motors and sensors as the maintainer's set.
  - The hub sits right over the drive wheels.
  - Two ball casters sit at one end, one beside each colour sensor, so the casters hold the
    sensors' height.
- **Pybricks' [StarterBot for SPIKE Prime](https://pybricks.com/learn/building-a-robot/spike-prime/):**
  each motor drives a wheel, and "a ball caster in the back is used for support".
- **The Advanced Driving Base puts its heaviest part, the hub, over the drive wheels.** The
  example had the hub behind the wheels and the claw motor, its second heaviest part after the
  drive motors, far in front.

### The change

The drive module moves 4 studs (32 mm) forward under the frame:

- both drive motors, with their wheels;
- the ball caster with its beams, which are pinned to the motors' backs, so it stays 80 mm
  behind the axle.

The motors' pins go into the frame's side rims 4 studs further forward. Nothing else moves, and
the build steps are the same. It is the smallest change that brings the wheels under the weight:
the hub, the claw and the sensors stay where they were.

Considered, and not done:

- **The Advanced Driving Base's way:** casters beside the colour sensors at the front, and the
  wheels further back. It holds the sensors' height whatever the weight does. But the frame has
  no holes for the motors further back, so it means a new chassis.
- **2 studs forward:** the weight would be 11.7 mm behind the axle. The real robot already sat
  at least 2.4 mm further forward than the file, so that margin is thin.
- **The hub further back:** 2 studs back moves the weight only 5 mm. The hub's side beam carries
  the claw motor, so the claw's mounting would be rebuilt too.

### What changes in what MatPilot reads

|                                     | Before                                               | Now                                                          |
| ----------------------------------- | ---------------------------------------------------- | ------------------------------------------------------------ |
| Where the weight is                 | 2.4 mm behind the axle, 49.6 mm up                   | 21.0 mm behind the axle, 49.6 mm up; 59 mm ahead of the ball |
| It tips forward when slowing faster | 481 mm/s² (a drive base slows at 733 mm/s²)          | about 4,150 mm/s², over five times that                      |
| Colour sensors                      | 56 mm ahead, 8.4 mm up                               | 24 mm ahead, 8.4 mm up (still 16 mm to each side)            |
| Claw axles                          | 88 mm ahead                                          | 56 mm ahead (still 8 mm to each side)                        |
| Ball caster                         | 80 mm behind the axle                                | the same                                                     |
| Body                                | 120 × 214.8 × 104 mm, the axle 91.2 mm from the back | 120 × 183.6 × 104 mm, the axle 92 mm from the back           |
| Parts, weight, track                | 74 parts, 455.2 g, 112 mm                            | the same                                                     |

- The sensors now look 24 mm ahead of the axle. The line programs (ADR 0021) take that distance
  from the robot's profile, so nothing else changes for them.
- ➡️ The parts, the weight and its height changed again when the robot was made sturdy
  (80 parts, 467.1 g, 21.3 mm behind the axle and 52.4 mm up): see [The example robot, made sturdy](#the-example-robot-made-sturdy-2026-12-03).
- The grip test still stops the claw motor near −24°. After the turn and the drive, the block ends
  about 78 mm ahead of the axle, where it was 110 mm.

### How it is checked

- `centreOfMass` in `src/lib/ldraw/weights.ts`: each part's grams, counted as the robot's weight
  counts them, placed at the middle of its box. D6 planned this ("where the weight sits").
- `claw-build.test.ts` checks that the weight is 21 mm behind the axle and more than 50 mm ahead
  of the ball. It also checks that tipping forward needs more than five times the drive base's
  own slowing down. Run on the file as it was before, it fails: the weight is 2.4 mm behind.

### Not confirmed

- Nobody has built the new layout yet. Nobody has measured how much further forward the real
  robot's weight sat than the file's. ➡️ The maintainer built it (made sturdy, below) from its
  printed guide on 2026-12-17; the weight's place is still not measured.
- What the old robot leant onto. The photos show the colour sensors on the floor and the claw's
  fingers in the air. In the file, the fingers' boxes reach 8.0 mm from the floor, 124 mm ahead
  of the axle, so a lean forward would meet them first (at 3.7°; the sensors need 8.9°), and the
  balance note (below) names them. So the real fingers sit higher than the file's, by roughly a
  centimetre judged from a photo; not measured.
- The fit at the front: the drive motors' front ends now come within 0.4 mm of the colour
  sensors' backs (their boxes, from the LDraw library's shapes).
- The weights are BrickLink's figures, placed at each part's box middle, without cables.
- How the sensors 24 mm ahead follow a line on a real mat.

### Proposed, not built

➡️ **Built the same day, on the maintainer's decision: see
[The balance note on the Robots page](#the-balance-note-on-the-robots-page-2026-12-03) below.**
As proposed:

The Robots page could say this for any model:

- where its weight is;
- "it would tip forward onto its colour sensors" when the weight is not between the wheels and
  what else it stands on.

That would be a new note on the page, so it needs the maintainer's decision.

## The balance note on the Robots page (2026-12-03)

The maintainer's answer to the proposal above: "ต้องการ ช่วยทำให้ด้วย" ("I want it; please build
it"). The point is to see it while the robot is still a Studio model, before building it.

### What it shows

In the LEGO model dialog, under **What MatPilot found**, a **Balance** line says:

- where the robot's weight is: ahead of or behind the wheels' axle, to which side, and how high;
- what the robot stands on besides its wheels (the ball caster);
- what would happen:
  - it stands, and only a change of speed well past its drive base's own tips it: a plain line;
  - it stands, but its drive base's own starts or stops tip it, or nearly do (the drive base's
    rate is more than half of what tips it): marked **Balance: check it.**, in the warning
    colour;
  - it cannot stand level and leans onto a part (with the angle), or it falls over: marked the
    same way.
- each warning ends with what to change: heavy parts back or the wheels forward (or the other
  way), or a ball caster where the weight is.

The drawing from the side marks the weight (◐) with a line down to the floor, a triangle under
each place it stands on, and a ring where it would lean or tip onto. The drawing from above marks
the weight too. The key under the drawings names them.

The words for the example robot (`claw-bot.ldr`):

> Its weight is 21 mm behind the wheels' axle, 1.3 mm to the right and 50 mm up: it stands on its
> wheels and the ball caster. Only stopping (or starting backward) faster than 4148 mm/s² tips it
> forward onto claw-right.ldr and claw-left.ldr: 5.6 times its drive base's 733 mm/s².

➡️ Those were the words until the robot was made sturdy on 2026-12-03. Now they are: "Its weight
is 21 mm behind the wheels' axle, 1.4 mm to the right and 52 mm up: it stands on its wheels and the
ball caster. Only stopping (or starting backward) faster than 3982 mm/s² tips it forward onto
claw-right.ldr and claw-left.ldr: 5.4 times its drive base's 733 mm/s²." See [The example robot, made sturdy](#the-example-robot-made-sturdy-2026-12-03).
➡️ Since 2026-12-18 the note has a line each for stopping, starting and turning, and a load: see
[Tipping with a load](#tipping-with-a-load-the-support-triangle-2026-12-18), which quotes it.

And for the robot as the maintainer first built it (`fixtures/claw-bot-tipped.ldr`, kept for the
tests):

> Balance: check it. Its weight is 2.4 mm behind the wheels' axle, 1.3 mm to the right and 50 mm
> up: it stands on its wheels and the ball caster, but stopping (or starting backward) tips it
> forward onto claw-right.ldr and claw-left.ldr every time: 480 mm/s² tips it, and its drive base
> speeds up and slows down at 733 mm/s². Move heavy parts back, or the wheels forward.

### How it works out the balance (`src/lib/ldraw/balance.ts`)

- **The weight:** `centreOfMass` (each part's published weight at its box's middle), in the ROBOT
  frame.
- **What it stands on:** the drive wheels, and every part whose bottom is within 2 mm of the floor
  while the robot stands level. A ball caster's ball (LDraw 52629 or 99948) touches at one point,
  under its middle; any other part by its box.
- **Standing:** if the weight is over the ground between them, seen from above, it stands. If the
  weight is ahead of the axle and nothing ahead touches the floor (or behind, and nothing behind),
  it leans about the axle until a part's box corner touches: the part that needs the least lean.
  A weight further out than what it stands on, or beside it, falls over.
- **Starts and stops:** about where the wheels touch the floor, a change of speed a turns the
  robot by a × (the weight's height) and the weight holds it by g × (its distance from the axle).
  So a robot standing on something behind its wheels tips forward when it slows down faster than
  g × (how far behind) ÷ (how high); one standing on something ahead tips backward when it speeds
  up as fast. That is compared with the robot's straight acceleration on the Robots page: the
  firmware's default (`src/lib/robots/motion.ts`, cited there) or the speeds typed in.
- **Why "more than half" warns:** the robot the maintainer built had its weight at least 2.4 mm
  further forward than its file says (it leant at rest; the file says it stands), so the file's
  figure can be millimetres out. At the example's height (50 mm), twice the drive base's rate
  means the weight is at least 7.5 mm behind the axle: three times that 2.4 mm. How far out the
  file really was is not measured.
- **Names:** a part MatPilot knows by its label (colour sensor, large motor, SPIKE Prime hub), a
  ball caster as "ball caster", a part in a submodel by the smallest submodel it is in (a claw's
  finger: `claw-right.ldr`) unless that submodel is most of the robot, and any other part by its
  LDraw number.

### What it leaves out

- Each part is its box: a box's corner can touch the floor a little sooner than the real part's
  round end would.
- The weights are published figures at each box's middle, and a model has no cables.
- Turning: a sharp turn pushes the weight sideways, and that is not checked. ➡️ Checked since
  2026-12-18, at the drive base's own speed and turn rate, on the support triangle: see
  [Tipping with a load](#tipping-with-a-load-the-support-triangle-2026-12-18).
- A sudden stop: a program that brakes at once slows the robot faster than its drive base's rate.
- Slopes, bumps, and pushing or carrying something. ➡️ Carrying is counted since 2026-12-18 (the
  note's With a load, same section); slopes, bumps and pushing are not.

The robot on the floor is the test: check 27 in `docs/compatibility.md`.

### How it is checked

`src/lib/ldraw/balance.test.ts`: the example robot and the robot as first built, word for word;
leaning onto a sensor, with the angle worked out by hand; falling over backward, past a caster and
to one side; standing on casters both ways; the warning when the drive base's rate is more than
half of what tips it, both ways; and the names. `claw-build.test.ts` reads the example's balance
the same way the page does.

## The example robot, made sturdy (2026-12-03)

Looking at the balanced robot before building it, the maintainer wrote: "hub มันไม่ลอยก็จริง
แต่มันยึด pin แค่ สองจุดตามรูปแบบนี้รันจริงจะไม่มั่นคง … m-motor ก็ควรยึดให้มันคงกว่านี้
แกนที่ต่อลงมันจากมอเตอร์ เมื่อรถวิ่งไปเรื่อย มันก็จะขยับลงมาเรื่อยๆ ทำให้เกียร์ไม่ขบกัน
หรืออาจจะหลุดออกไปได้" ("the hub doesn't float, true, but it is pinned in only one place like
this, so on a real run it won't be steady … the M-motor should be held more firmly; the axle
going down from the motor will creep down as the robot runs, until the gears no longer mesh, or
it may come out"). A red arrow in their picture pointed at the right finger's axle.

### What was wrong

- **The hub:** its four pins all stood in one row, across the frame's back rim. Its front sat
  over the frame's open middle, with nothing under it. So it could rock about that row, like a
  hinge.
- **The claw motor:** two pins in a 9-hole beam on its right side held it, and that beam hung
  from the hub's side beam. Both pins were on one line along the motor, so a push on the claw
  would twist the motor about that line.
- **The right finger's axle:** it went 1 stud into the motor's turning hub, and nothing was
  under its gear. Its bush stopped it going up; nothing stopped it going down.
- The left finger's axle was fine: two cross blocks held it, with a bush on top.

### The change

- **The hub goes up one beam (8 mm), onto three beams:**
  - two 13-hole beams lying along the robot, 1 stud either side of its middle (the "front
    beams"), each pinned into the frame's front rim and reaching 2 to 4 studs in front of it;
  - an 11-hole beam across the frame's back rim.
  - Two pins go from the hub's front bottom holes into the front beams. Four long pins go through
    its back bottom holes, the back beam and the frame's back rim. That is two rows, 80 mm apart.
- **The claw motor**, still upside down in front of the hub, is now held in three directions:
  - by its right side, as before;
  - by its back: a pin into the hub's front. With the hub one beam higher, the hub's front
    holes meet the motor's back holes;
  - by its top: an L-shaped 3 × 5 beam (32526) over the hub's front corner, pinned into the
    hub's top and the motor's top;
  - and it rests on the right front beam.
- **The fingers' axles:**
  - Each turns in two places:
    - the right one in the motor's turning hub and in a 3-hole beam under the gears;
    - the left one (now a 7-stud axle) in the left front beam's first hole and in its own 3-hole
      beam under the gears.
  - The two 3-hole beams hang under the front beams, each on a long pin.
  - ➡️ **Not stiff enough, found when the maintainer built it on 2026-12-17:** each 3-hole beam
    swung about its one long pin, the axles spread and the gears slipped. Each axle now turns in
    a 5-hole beam on two long pins, the two tied by a 3-hole beam across. See
    [The example robot from the SPIKE Prime set](#the-example-robot-from-the-spike-prime-set-2026-12-17).
  - Each gear sits on its beam under the gears, so its axle cannot slide down. Going up, the
    right one's bush meets the motor's hub, and the left gear meets the left front beam.
  - The axles are held 16 mm apart at two heights, so the gears stay in mesh.
  - The right front beam stops short of the claw motor's turning hub, so nothing fixed rubs on
    it.
  - Gone: the cross blocks, their four axle pins, and the left finger's three bushes.
- **The build order at the front:** the beams under the gears go on before the fingers. Each
  finger's axle goes in with its gear (and, on the right, its bush) held in the gap. The finger
  goes onto the axle's end last. The file says so in its steps: 20 in the main model, and in each
  finger the axle and gear come before the finger.

The colour sensors, the wheels, the drive motors, the ball caster and the claw's fingers are
where they were, so the Learn course's levels and the grip test are unchanged.

### Looked at, and not done

- **The hub turned across the robot.** Its end holes would come down on the frame's side rims:
  eight pins in two rows, without raising it. But the drive motors' pins take one of those rim
  holes, and the claw motor's mount would have been rebuilt from nothing.
- **Long pins through the open frame into the drive motors' tops.** The hub's front holes are
  right above holes in the motors' tops, but with an empty stud between them.

### What changes in what MatPilot reads

|                                     | Before                                  | Now                                                             |
| ----------------------------------- | --------------------------------------- | --------------------------------------------------------------- |
| Parts                               | 74                                      | 80                                                              |
| Weight                              | 455.2 g                                 | 467.1 g (the L-shaped beam's 1.77 g from BrickLink, 2026-12-03) |
| Where the weight is                 | 21.0 mm behind the axle, 49.6 mm up     | 21.3 mm behind the axle, 52.4 mm up                             |
| It tips forward when slowing faster | 4148 mm/s² (5.6 times the drive base's) | 3982 mm/s² (5.4 times)                                          |
| The fingers' parts                  | 6 and 8 (the body 60 parts)             | 6 and 5 (the body 69 parts)                                     |
| Body, track, sensors, claw axles    | 120 × 183.6 × 104 mm, 112 mm, as above  | the same                                                        |

### How it is checked

`claw-build.test.ts` adds two checks:

- **No hinge:** the hub and each motor are held by pins along more than one line. For each, the
  test finds the pins and axles that join it to a part still joined to the frame when it is
  taken away (a hole in a motor's turning hub holds nothing), and checks that where they pass
  through it is not one straight line. It also checks that the hub's rows are at its back and
  front, and that the claw motor has four such pins.
- **Axles that stay in:** each finger's axle is held by two parts outside the finger, and on each
  side of one of them a part locked on the axle meets it face to face, so the axle cannot slide
  either way along itself.

Both fail on the robot as it was (`fixtures/claw-bot-tipped.ldr` has the same hub and claw): the
hub's and the claw motor's pins are each on one line; the right axle is held by the motor's hub
alone, and nothing stops it going down.

The boxes of the new parts overlap no other part's (a check by script, not in the tests; the only
overlaps are the ones listed for the pinned robot, and the two gears' teeth).

### Not confirmed

- Nobody has built this version, and Studio has not opened it (check 25 in
  `docs/compatibility.md`). ➡️ The maintainer built it on 2026-12-17, from a printed guide made
  in Studio from this file: see
  [The robot from the SPIKE Prime set](#the-example-robot-from-the-spike-prime-set-2026-12-17).
- How freely the claw turns: each gear turns against a fixed beam's face, and the right finger's
  bush against the motor's hub.
- Whether each beam under the gears, held by one long pin and the axle, is stiff enough when the
  claw squeezes. The long pin crosses an empty stud: the gears' layer.
  - ➡️ **Answered 2026-12-17: it was not** (the gears slipped). See
    [The example robot from the SPIKE Prime set](#the-example-robot-from-the-spike-prime-set-2026-12-17).
- The beams under the gears are 40 mm above the floor, as tall as the course's parcels: a parcel
  pulled right back between the fingers would touch them. The Learn levels and the grip test still
  pass.

## Contacts kept in advance, and what holds a part (2026-12-06)

**Accepted 2026-12-06 by the maintainer** ("ok"), after PR #160 had made the change. The open
item below stays open.

Found while building the Learn course's competition tables (ADR 0022, unit 13): the claw
gripped a parcel 80 mm ahead of the wheels at some places on the table and not at others, as
the robot approached it in the same way.

- **The cause:** Rapier keeps contacts between two bodies before they touch, out to its
  prediction distance. In Rapier 0.21 that is 0.02 m (`normalizedPredictionDistance`, read from a
  world, with `lengthUnit` 1): 20 mm, most of a parcel. A parcel between the open fingers slid
  forward with the robot while still 91 mm ahead of the wheels and touched by nothing, and at
  some places it slid out of the claw's reach.
- **The change** (`src/lib/physics/world.ts`):
  - the prediction distance is 2 mm (`PREDICTION_M`). The robot moves at most about 5 mm in a
    5 ms step, less than any object is thick. The claw then gripped at every place tried: 16 on
    10-1's street and 10 on 13-1's table, where it had failed at 9 and 6 of them;
  - a part is held by an object the robot can push only when the object cannot get out of the
    way: when it is squeezed against another of the robot's bodies (the claw's other finger), or
    pressed against something else (a wall, a fixed object, another object). With 2 mm contacts
    an opening finger sank into a parcel just let go, was held by it, and "open the claw" never
    finished (13-8). A free object a part sinks into is pushed, as before.
  - **Open, found by a review the same night:** an object a part presses **down onto the floor**
    does not hold it, as the floor does not count: an arm lowered onto a parcel (a robot made on
    the Robots page) would stop on the floor under it, not on the parcel. The course's claw closes
    sideways and is not affected. Tried: counting a contact whose direction is near straight down.
    It does not work: a claw finger is a thin box (4 mm tall), and where one sinks into a
    parcel's side the engine often gives the contact a vertical direction, so the claw stalled
    too early and the unit 13 levels' runs ran to their time limits.
- **Two levels had been laid out on the old contacts:** their parcels stood 90 mm ahead of where
  the robot stops, outside the claw's reach (76 to 86 mm), and were pulled into it. 10-7's third
  parcel stands at x = 1332, 82 mm ahead as its first two (it was 1340), and 10-8's line is at
  x = 384, so the robot stops where 10-1's does (it was 374). Their hints stay true.
- Every course level, the made-level tests and the example claw's build tests pass with it.
- **Made levels kept in a browser** that were proved before this change keep their proof: the
  proof's fingerprint covers the level, not the simulation (ADR 0023 D11). A made level whose
  solution relied on the old contacts (as 10-7 and 10-8 did) may still say it was solved, and not
  pass. A level loaded from a file or GitHub is run again before it is kept, so it is not
  affected. Not changed: undoing every kept proof would make every maker prove every level again.

## The motors' official figures, and what the simulation leaves out (2026-12-06)

The maintainer asked, away from the robot, how far the simulation's gripping, building and weight
can be trusted, and whether there is official data to try things with first ("มีข้อมูล official
มาลองก่อนไหม").

### What a run uses, and what it leaves out

| What                                 | How a run does it                                                                        | So it cannot say                                            |
| ------------------------------------ | ---------------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| Where parts and objects are, touches | Boxes and cylinders in Rapier (D5), contacts 2 mm ahead                                  | Shapes finer than a part's box                              |
| When a motor stalls                  | The firmware's rule: under 20 °/s for 200 ms (section 2)                                 |                                                             |
| A grip                               | Glue (D3): an object squeezed between two moving parts moves with them until they open   | Whether a heavy or slippery object slips out of a real claw |
| How strong a motor is                | A held motor is at its maximum torque; blocking is all or nothing (13a, choice 5)        | Whether an arm is strong enough to lift what it carries     |
| The robot driving                    | Kinematic (D7): it moves exactly as told                                                 | A heavy object slowing it, wheels slipping                  |
| Weight                               | The hub's from LEGO Education, the other parts' from BrickLink (D6 amended), for balance | How the weight loads a motor or the wheels                  |
| Whether a moving part turns          | The library's holes and axles (the Robots page's axle check)                             | How tight a joint is, or how much a long beam bends         |

### Official figures

LEGO Education's technical specification sheets for SPIKE Prime, read 2026-12-06 from
`https://education.lego.com/en-us/product-resources/spike-prime/downloads/technical-specifications`.
"All performance data is based on a 7.2V power supply", each ±15 %:

| Motor (LDraw)                                 | No load | Best efficiency     | Stall   |
| --------------------------------------------- | ------- | ------------------- | ------- |
| Technic Large Angular Motor, 45602 (`54675`)  | 175 RPM | 8 N·cm at 135 RPM   | 25 N·cm |
| Technic Medium Angular Motor, 45603 (`54696`) | 185 RPM | 3.5 N·cm at 135 RPM | 18 N·cm |

- Large: `https://assets.education.lego.com/v3/assets/blt293eea581807678a/bltb9abb42596a7f1b3/5f8801b5f4c5ce0e93db1587/le_spike-prime_tech-fact-sheet_45602_1hy19.pdf`
- Medium: `https://assets.education.lego.com/v3/assets/blt293eea581807678a/blt692436dd1e8fa71c/5f8801d5c8a27c1d9614c27e/techspecs_technicmediumangularmotor.pdf`
- Both sheets also give the rotation sensor: 360 counts a turn, accurate to ±3° (the sensor and
  the gearbox's slack together), read 100 times a second. Neither gives a weight; the hub's sheet
  gives the hub's, 63 g without its battery, which `src/lib/ldraw/weights.ts` already uses.
- The firmware keeps its own measured model of each motor (`model_technic_m_angular` and
  `model_technic_l_angular`, FW `lib/pbio/src/motor/servo_settings.c#L40-L78`). It is in the
  firmware's internal units and is not used here.

### What the figures say, worked by hand

An arm held level, turned straight by the motor (no gears), carries at its end
**weight = torque ÷ (g × length)**. The arm's own weight counts too, at its middle.

| Motor  | Torque used                     | Arm 5 cm | Arm 10 cm |
| ------ | ------------------------------- | -------- | --------- |
| Large  | best efficiency, 8 N·cm         | 163 g    | 82 g      |
| Large  | stall, 25 N·cm (holds, no lift) | 510 g    | 255 g     |
| Medium | best efficiency, 3.5 N·cm       | 71 g     | 36 g      |
| Medium | stall, 18 N·cm (holds, no lift) | 367 g    | 183 g     |

A gear train of 1 : 3 (a small gear on the motor turning one three times its size) triples each
figure and turns the arm three times slower. A claw that closes sideways, like the course's, holds by squeezing:
what it can carry depends on the friction between its fingers and the object, which no sheet
gives, so only the real claw can tell. `run_until_stalled` with a strength (`duty_limit`)
gives that share of the motor's maximum torque (section 2).

### Proposed, not built: "strong enough?" (13f)

Use the figures above where the simulation now takes every motor to be strong enough:

- the Robots page works out what each moving part's motor must hold (the part's own weight from
  `weights.ts`, and what it carries, at their distance from its axle, through its gear ratio) and
  says when that is more than the motor's best-efficiency torque, and when it is more than its
  stall torque;
- in a run, a motor whose load is more than its stall torque (times the strength it was given)
  stalls instead of lifting.

This changes runs where an arm lifts something heavy, and the figures are ±15 % at 7.2 V, so it is
the maintainer's to decide. Weighing the parts (D6) and the hardware checks would tell how close
the figures are to the maintainer's own motors.
➡️ Deferred on 2026-12-21, with 13e, until those numbers are in (the Status, "Decided
2026-12-21").

## A grip held by friction, researched (13e, 2026-12-06)

The maintainer chose "claw friction research" for the night of 2026-12-06: can the simulation hold
a parcel between the claw's fingers by friction, as a real claw does, and how close would that be
to the real claw? It was research only. **The site keeps the glue grip (D3); nothing changed.**

D3 said that in every engine a friction grip "shakes, slips or throws the object unless it is
tuned for each object". This tested that claim with Rapier itself.

### The experiment

`src/lib/physics/friction-grip.experiment.test.ts`, on the branch `research/claw-friction`
(commit `b19e9f1`), not merged. ➡️ The branch was deleted on 2026-12-07 at the maintainer's
request; this section is the record of what it did and found:

- It uses Rapier's deterministic build alone, with no MatPilot code. It is skipped unless
  `FRICTION_EXPERIMENT=1`.
- A 40 mm parcel stands on the floor (friction 0.4). A claw sits 100 mm in front of a kinematic
  robot, as on the course's robot.
- The claw closes. The robot then drives 300 mm (up to 200 mm/s, at 1 m/s²), stops hard
  (2 m/s²), and makes a quarter turn in 0.6 s.
- What is measured:
  - where the parcel ended from the claw's middle ("slip"; over 15 mm counts as lost);
  - how high it rose;
  - how fast it moved up or down while held.

Two kinds of finger:

- **E1:** kinematic fingers, closing 1 mm into each side of the parcel, as the simulation's claw
  closes until it is that deep.
- **E2:** each finger a light body (10 g) on a prismatic joint to the robot, pushed closed by
  Rapier's force-based position motor. This is a spring, so the squeeze has a limit: the force is
  the stiffness × how far past the parcel's side the target is.

### What it found

| Fingers      | Squeeze per finger | Friction | 40 g parcel                          | 60 g parcel     |
| ------------ | ------------------ | -------- | ------------------------------------ | --------------- |
| E1 kinematic | no limit           | 0.3–0.5  | held, 2 mm slip                      | held, 2 mm slip |
| E1 kinematic | no limit           | 0.8      | held, 6 mm slip, shaking (2.5 mm up) | the same        |
| E2 motor     | 0.1 N              | 0.3–0.5  | lost                                 | lost            |
| E2 motor     | 0.3 N              | 0.5      | held, 1 mm                           | lost            |
| E2 motor     | 1 N or 3 N         | 0.3–0.5  | held, 1 mm                           | held, 1 mm      |

- **E2 grips as a real claw does.**
  - A weak squeeze loses the parcel. A strong enough one holds it.
  - Between the two, the heavier parcel goes first.
  - The parcel did not shake (0 to 3 mm/s up or down) or jump.
  - Run twice, the result was identical, so Rapier's deterministic build keeps the "same run, same
    end" rule (D2).
- **The threshold is plain physics, as worked by hand.**
  - The parcel is dragged along the floor, so the claw must pull it against its floor friction
    (0.45 between them, Rapier's average of 0.4 and 0.5) and its own inertia as it speeds up.
    For 60 g that is about 0.27 + 0.06 = 0.33 N.
  - Two fingers at 0.3 N with friction 0.5 give 0.3 N: too little. At 1 N they give 1 N.
  - For 40 g the need is about 0.18 + 0.04 = 0.22 N, so 0.3 N holds.
- **E1 is what glue does, less cleanly.** Kinematic fingers have no force limit, so they hold
  anything, and they shook the parcel at high friction. Glue gives the same "always holds"
  without the shaking, so D3's glue stays the better of the two.

So D3's claim does not hold for Rapier in this case: a force-limited claw grips by friction,
smoothly and the same every time. The case is simple (flat fingers, a box, gentle moves). A
parcel gripped by a corner, a ball, or a robot that bumps into things were not tried.

### What 13e would take

- **Fingers that push with a force, not a position.**
  - Today a moving part is a kinematic body turned by its motor (13c).
  - For a friction grip, the claw's parts would be dynamic bodies on revolute joints (their
    axles), driven by motors whose torque is limited.
  - The limit would be the motor's, from LEGO Education's figures (the section above), times the
    strength the program gives (`run_until_stalled`'s `duty_limit`), through the claw's gears.
  - That joins 13e to 13f: "strong enough?" and "does it hold?" are the same model.
- **The stall from the physics.** A claw closed on a parcel stalls because the parcel pushes back,
  not because it is deeper than a tolerance. The firmware's rule (under 20 °/s for 200 ms) would
  stay.
- **The fingers' real friction.**
  - Rapier needs a number for LEGO plastic on a parcel. 0.3 to 0.5 are guesses.
  - Checklist M3 (the lowest strength that still holds the heaviest parcel, on the real claw)
    gives the number to set it from, together with the claw's gear ratio.
- **Worth it?** It would make a weak grip drop a heavy parcel, as on the real robot. It is the
  biggest change to the physics since 13c, and it changes runs that pass today. It is the
  maintainer's decision, best after M3 and M4 on the real robot.
  ➡️ Deferred on 2026-12-21 until then (the Status, "Decided 2026-12-21").

## The example robot from the SPIKE Prime set (2026-12-17)

The maintainer built the robot from its printed building guide (made in Studio from
`claw-bot.ldr`, `scripts/build-guides/`) with real parts, and found:

- **The gears did not stay in mesh.** Each finger's axle turned in a 3-hole beam that hung on one
  long pin from a front beam. The beam swung about that pin, so the axles spread and the gears
  skipped (the stiffness the 2026-12-03 section had left "not confirmed"). In their build they
  tied both axles with a third 3-hole beam across, under the two, and asked for a holder with no
  part free to swing ("just make the holes line up").
- **Parts not in the set.** The fingers' thin liftarms (32449, 11478) and their 2-stud axle
  (32062) are not in the LEGO Education SPIKE Prime set (45678), nor are the 16-tooth gears
  (94925), and the robot used 13 long pins (6558) where the set has 10. Their rule since: "it
  should mainly use the parts in the SPIKE Prime set that everyone has".
- **Pins shown where they cannot go in.** A pin was shown going in before the part it had to pass,
  or into two parts already in place.

The maintainer's decisions the same day:

- **The gears stay:** two 16-tooth gears (94925), symmetric, the left finger at ratio −1 as before
  ("keep the 16-tooth gears as they are; the gears are not hard to find, users can probably get
  them"). The set's double bevel gears (12, 20, 28 and 36 teeth) mesh as an equal pair only at
  half a stud more than a whole number of holes (12 + 12 teeth at 1.5 studs, 20 + 20 at 2.5), and
  12 with 20 at 2 studs turns the fingers unevenly (0.6 of the other's angle).
- **Each finger, their design:** a 2-hole beam with an axle hole (60483) locked on the axle; an
  L-shaped 3 × 5 beam (32526) on the same axle; a pin (2780) joining the 2-hole beam's other hole
  to the L-shaped beam's next hole, so the L-shaped beam is held at two places; the finger at 90
  degrees, like the one before.
- **Axle first:** the axle and its gear go through the holder, and the finger's parts go onto the
  axle's end last.
- **Every pin goes in** in the order of the steps, from the side it goes in from, past the parts
  already built.

### The change

- **Each finger** (`claw-right.ldr`, `claw-left.ldr`): the 2-hole beam locked on the axle, its
  other hole a stud out; the L-shaped beam under it, the end of its short arm on the axle and its
  middle hole on the pin, its long arm pointing forward from the bend 2 studs out. The decision
  as passed on said the L-shaped beam's **corner hole** goes on the axle. That would put both long
  arms on the axles, 16 mm apart, which no 32 mm parcel fits between; the maintainer's photo of
  their build has the short arm's end on the axle and the bend 2 studs out, as the finger before
  had its bend 3 studs out. The model follows the photo (to confirm).
- **Drawn open:** each finger is drawn turned 12° outward, where a run on the page starts.
  Straight, the long arms are 40 mm apart (the old fingers', 56 mm), 4 mm either side of a 32 mm
  parcel, and level 10-9's robot, put down turned and lined up on the line, pushed its first
  parcel away with a finger. Open 12°, 10-9 passes again, and the claw closes on the grip test's
  block near −24°, as before.
- **Lower down:** two bushes on each axle under the holder bring the finger to 8 to 24 mm above
  the floor (the thin liftarms were 8 to 14 mm). The right axle is a black 8-stud axle, the left a
  yellow 7-stud one.
- **The holder:** each axle turns above its gear as before (the right one in the claw motor's
  turning hub, the left one in the left 13-hole beam's first hole) and, under the gear, in a
  5-hole beam on **two** long pins from the 13-hole beam above, a stud apart, so it cannot turn
  about either. A 3-hole beam across, on a pin into each 5-hole beam's middle hole, ties the two
  together. Each gear sits between two fixed faces, so neither axle can slide out.
- **Long pins, 13 to 9:** the colour sensors hang on the lower 11-hole beam by short pins (the long
  ones had their collar between the two 11-hole beams, so they could not have gone in), and two of
  the hub's four back pins are short pins into the 11-hole beam across the frame's back.
- **The set's colours:** 13-hole and L-shaped beams azure, 9-hole black, 11- and 5-hole magenta,
  3-hole yellow, the 7-stud axle yellow. The hub, the motors and the sensors keep the colours
  Studio gives them (`studio.ts`).
- **Steps (37 in the main model):** a pin that goes into the robot already built has a step of its
  own, before the part it holds (the guide's regrouping of 2026-12-17, now in the file). New
  orders where a pin could not have gone in:
  - the 11-hole beam across the frame's back goes on before the two long pins through it (they
    went in first, and the beam would have had to pass their collars);
  - the claw's holder goes on before the colour sensors, which stand under its long pins' way in;
  - the claw motor's 9-hole beam and the long pin through it go on before the 13-hole beam on the
    hub's side (that long pin's collar sat between the two beams, both already in place);
  - the pin between the claw motor's back and the hub's front joins two holes a stud deep, each
    closed behind, so it cannot go in once both are there, "after the motor" as the maintainer
    put it. It goes in with the motor: into the motor's back hole first, then the motor slides
    back so the pin goes into the hub (the same move as the pin into the hub first and the motor
    slid onto it).
- **In the physics:** the L-shaped beam is two boxes, one along each arm (`BEAM_ARMS`,
  `src/lib/ldraw/moving.ts`), not one box round the bend, which filled the claw's inside so that
  it "stalled" at 0° (as in "D5 in practice" above). A table, checked against the part's holes and
  its size, until D5's later step makes pieces for every bent part.
- **Electronics unchanged:** two large motors, one medium motor, two colour sensors (and the
  parking robot's distance sensor). The set has one large motor and one colour sensor; the second
  of each comes from the SPIKE Prime Expansion Set (45681).

### What changes in what MatPilot reads

|                                     | Before (2026-12-03)                 | Now                                    |
| ----------------------------------- | ----------------------------------- | -------------------------------------- |
| Parts                               | 80                                  | 89 (the parking robot 95)              |
| Long pins                           | 13                                  | 9 (the set has 10)                     |
| Weight                              | 467.1 g                             | 471.6 g                                |
| Where the weight is                 | 21.3 mm behind the axle, 52.4 mm up | 20.4 mm behind the axle, 52.2 mm up    |
| It tips forward when slowing faster | 3982 mm/s² (5.4 times)              | 3837 mm/s² (5.2 times)                 |
| The fingers                         | 3 studs out, 4 forward              | 2 studs out, 4 forward, drawn 12° open |
| The fingers' boxes                  | 6 and 5 (the body 69)               | 9 and 8 (the body 75)                  |
| The grip test's 32 mm block         | held near −24°                      | held near −24° (−12° drawn straight)   |
| Wheels, track, sensors, claw axles  | as before                           | the same                               |

### The Learn course with this claw

`levels.test.ts` on 2026-12-17, the fingers drawn 12° open: 451 of its 453 tests passed before the
"carried" fix below, all of them after it.

- **Drawn straight first:** 448 passed. Level 10-9 (Put down by hand) failed on its two turned
  mats: lined up on the line, the robot still came at the first parcel a little to one side and
  pushed it away with a finger, 4 mm off each side of it. Drawn 12° open, it passes.
- **7-2 (Too soon), a level to fix, failed first.** The program it starts with opens the claw
  just after closing it, and should leave the parcel behind. With these fingers the open claw
  keeps the parcel in front of it: the turn sweeps it along and the drive pushes it into the Blue
  house, so the program passed, "carried" included (the claw did take hold of it, and let it go).
  ➡️ **Fixed the same evening in `check.ts`:** "carried" now also needs the parcel to have gone
  at least `CARRIED_MM` (50 mm) between a grip and the release after it, which is what the word
  means. The program 7-2 starts with fails again, with "The claw let go of the parcel before it
  carried it anywhere" (`check.letGoTooSoon`); every level's solution still passes.
- **Slower: 10-9's blind program.** On its turned mats it now pushes the first parcel away and
  closes the claw on nothing, which never stalls on the page, so those runs go to the level's
  120 s: about 100 s for that test, which had 90. It still fails on those mats and passes on the
  straight one, as it should; the test has 150 s now.
- The grip test's block, the hand-over between two robots and every other claw level pass as
  before.

### How it is checked

`claw-build.test.ts`:

- **Nothing swings:** each 5-hole beam under the gears is on two long pins a stud apart and a pin
  into the 3-hole beam across; and a finger's turning axle no longer counts as holding a part
  outside the finger, which is how the beam on one long pin passed before.
- **Every pin goes in** when its step comes (`test-build-order.ts`): the parts already in place
  that it joins are all on the end it goes in by; a part put on it later comes from a free end;
  and its way in, from its collar back as far as it travels, misses every part already in place
  (a beam as stud-sized cells round its holes, any other part its box). The test also moves the
  back 11-hole beam after its long pins, and the check finds both.
- **The set's parts:** every part but the electronics is in the set, in its colour and within its
  count, but for the two 16-tooth gears; the parking robot too.
- **The fingers** turn with their axles: the L-shaped beam is on two shafts that turn (the axle
  and the pin in the 2-hole beam).

### Not confirmed

- Nobody has built this version; the guide is to be made again in Studio from the new file.
  ➡️ Made again: guide v7, laid out in Studio from its own model, axle first (PR #275,
  2026-12-18, `scripts/build-guides/`).
- The finger: the short arm's end on the axle, as in the maintainer's photo (above).
- The colours of the parts whose colour the set's list did not give: the bushes, the wheels and
  the ball caster keep the file's.
- The Learn levels' thumbnails (`public/learn-thumbs/`) and the Docs' pictures of the robot still
  show the robot before; retake them when this version is accepted. ➡️ Retaken in PR #275
  (2026-12-18): the map's pictures, the Docs' and the README's.

## Amendment (2026-12-18): the claw robot's moving parts, filled in

**What happened.** On 2026-12-18 the maintainer made their claw robot on the Robots page from
MatPilot's own model, claw-bot.ldr, through **Open the LEGO model…**. Its **Moving parts** started
at "Nothing (it does not move)", as every model's did, so the claw did not move in a run on the
mat until the fingers were set by hand. The course's robot (`src/lib/learn/course-robot.ts`) and
the Robots page's example have them (`COURSE_MOVING`), but a child loading the same file did not.

**Decision** (decision 5 of the five the maintainer approved that day; decisions 1 to 4 are
[ADR 0016's amendment](0016-robots-and-mats.md#amendment-2026-12-18-the-robot-a-program-is-for-after-a-real-robot-drove-backward)):
when the model is MatPilot's claw robot, the dialog fills in its moving parts: `claw-right.ldr`
turned by the claw's motor, about its y axis, ratio 1, and `claw-left.ldr` by the same motor,
ratio −1, the values of `COURSE_MOVING`. "The claw's motor" is the one motor that does not drive
a wheel ("Motor 1"), on whatever port the child gives it: the fingers follow that port until the
child changes a finger. A note under the heading says they were filled in. The child can still
change them, and Nothing then stays for the rest of the dialog.
➡️ Since 2026-12-19 a finger the child changed follows its motor's port too, as every model's
moving parts do ([ADR 0037](0037-ports-from-the-hub.md) D7, `movingFollowsPorts` in
`src/lib/ldraw/apply-model.ts`).

**How it is recognised** (`courseClawMoving` in `src/lib/learn/course-robot.ts`): the model places
both finger submodels by those names (claw-bot.ldr and claw-bot-parking.ldr do; ➡️ and
claw-bot-cruise.ldr since 2026-12-19, [ADR 0033](0033-projects-in-learn.md)) and has exactly
one motor besides the wheels. Any other model starts at Nothing, as before. A robot whose model
already has moving parts keeps its own.

**Decided while building:** the robot keeps no "Nothing" of its own (an empty list is not
stored), so a child who set both fingers to Nothing and pressed **Use these numbers** sees them
filled in again the next time the dialog opens on that model.

**Tests:** `src/lib/learn/course-robot.test.ts` (claw-bot.ldr on the port given, the parking
robot, the dialog's first port for Motor 1 kept by **Use these numbers**, and none for the
driving base, a renamed finger or no port); `scripts/e2e/blocks_robot.py` opens claw-bot.ldr in
the dialog, sees both fingers on Motor 1's port, moves Motor 1 to F and sees them follow, keeps
them with **Use these numbers**, and sees another model start at Nothing. The Docs' picture
`robots-moving` shows the filled-in claw and its note.

## Tipping with a load: the support triangle (2026-12-18)

The maintainer asked how carrying an object changes a LEGO robot's tipping, grip and odometry,
and had it researched. On 2026-12-18, after reading the report, they decided: "add the tipping
check to MatPilot" ("ทำ", "do it").

The report and its runnable code are on the NAS, outside this repository:
`/mnt/downloads/matpilot/research/carrying-physics-2026-12-18/` (`report.md`, and `tipcheck.py`
for the closed form). Every number below is either the report's own or computed by MatPilot and
checked in `src/lib/ldraw/balance.test.ts`; which one is said each time.

### What the report found

From the report, its sections 1 and 3:

- **With a ball caster the robot stands on a triangle:** its two wheels' contacts and the
  caster's. The textbook sideways limit, g × (half the axle track) ÷ height, ignores that, and says
  too much by up to a third (33 %) for its made-up robot.
- **Stopping is the risk, forward.** Its made-up robot (800 g, its weight 45 mm up, track 112 mm,
  the caster 80 mm behind; its weight 20 mm behind the axle ASSUMED) holding 150 g 80 mm ahead:
  its weight moves from 20 to 4.2 mm behind the axle, and the deceleration that tips it falls
  from 4.36 m/s² (no object) to 0.97 m/s² (object 30 mm up) and 0.73 m/s² (object 120 mm up).
  Pybricks' drive base stops at 0.733 m/s² by default, so the raised object tips it at every
  normal stop.
- **Turns are not a risk at Pybricks' speeds:** sideways tipping needs at least 9.15 m/s², and on
  a 100 mm turn at least 0.9 m/s; the drive base's top speed is 0.49 m/s.
- **Slowing down is negligible:** each drive motor needs about 1 to 1.6 N·cm (against the large
  motor's 8 N·cm best efficiency and 25 N·cm stall, the sheets in "The motors' official figures"
  above), with a rolling resistance the report had to ASSUME.
- Its recommendation: no new engine; extend `balance.ts` with the support-polygon check and count
  a carried object's weight in the robot's.

The method is the report's section 1.2, from three papers it cites (checked there through
Crossref):

- the support polygon and its margin: McGhee & Frank 1968,
  https://doi.org/10.1016/0025-5564(68)90090-4;
- tipping under acceleration, the zero-moment point: Vukobratović & Borovac 2004,
  https://doi.org/10.1142/S0219843604000083;
- the general force-angle form for mobile manipulators: Papadopoulos & Rey 1996,
  https://doi.org/10.1109/ROBOT.1996.509185.

The report checked its closed form against pymunk, planck.js, PyBullet and MuJoCo with stiff
contacts (within 0.5 %), and against Rapier, MatPilot's engine (−3.5 % to +7.7 %, needing tuning);
its section 3.8.

### What is built

`src/lib/ldraw/balance.ts`, in the ROBOT frame (x forward, y left, z up, mm):

- **The support:** the drive wheels where their tyres touch the floor, across their width (the
  outer edge of each tyre, as the standing check always took it), and every part on the floor (a
  ball caster's ball at one point). Seen from above, their convex hull. With two wheels and a
  ball caster it is the report's triangle; its margin is how far the point under the weight is
  from the nearest edge.
- **What tips it:** a change of speed a moves the zero-moment point from P, the point under the
  weight, to P − (h ÷ g) a, h the weight's height. Along a direction u the robot tips at
  **g × D(u) ÷ h**, D(u) being how far the support's edge is from P in the direction −u. So:
  - **stopping (or starting backward)** tips it forward over its wheels at g × (how far its
    weight is behind the axle) ÷ h, the figure the note has given since 2026-12-03, or over a part
    on the floor ahead when there is one;
  - **starting forward (or stopping while backing up)** tips it backward, over the ball caster's
    edges;
  - **sideways**, over the edge from a wheel to the caster: less than g × (half the track) ÷ h
    whenever the weight is ahead of the caster.
- **A turn at the drive base's own rates:** a differential drive turns about a point C on its axle
  line, so its weight is pushed towards C at **ω² × |C − P|** (ω in radians per second). Driving
  at its straight speed v while turning at its turn rate ω is a turn of radius v ÷ ω from the
  axle's middle (there, v × ω = v² ÷ radius); spinning on the spot turns about the axle's middle,
  ω² × (the weight's distance from it). The note takes the worst of a left curve, a right curve
  and a spin, and compares that push with what tips the robot in its direction. The fastest
  steady speed on a turn of radius R is R × √(what tips it ÷ |C − P|) (`turnSpeedLimit`), and the
  fastest spin √(what tips it ÷ |P|) (`spinRateLimit`), as `tipcheck.py` has them.
- **The rates it is weighed against** are the robot's as the Robots page has them
  (`src/lib/robots/motion.ts`, cited there): the firmware's defaults or the speeds typed in. With
  56 mm wheels and SPIKE's large motors, 733 mm/s², 195 mm/s and 167 °/s. The report also read
  that `drive()` uses the same acceleration
  ([control.c#L716-L722](https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/lib/pbio/src/control.c#L716-L722)),
  and that `stop()` and `brake()` hand a coast or a brake straight to the motors, with no ramp
  ([drivebase.c#L408-L430](https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/lib/pbio/src/drivebase.c#L408-L430),
  [pb_type_drivebase.c#L314-L326](https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/pybricks/robotics/pb_type_drivebase.c#L314-L326)),
  so they can stop harder than the drive base's rate; how much harder is UNVERIFIED (the report,
  section 6).
- **A load:** its weight, how far its middle is ahead of the wheels' axle (behind: below 0), how
  high above the floor, and how far to the left (right: below 0). It is added to the robot's
  weight at its middle (`withLoad`): the robot and the load are one rigid body, as in the report.
  Then everything above is worked out again: a load can make the robot lean forward onto its
  claw, or tip past its caster.
- **Warning:** as since 2026-12-03, a line warns when its change of speed tips the robot, or is
  more than half of what does ("Why more than half warns", above). Each warning ends with what
  helps: carry the load lower or nearer the wheels' axle; move heavy parts back (or forward), or
  the wheels; stop (or start) more gently, below half of what tips it, which no block sets (in
  Python, `robot.settings(straight_acceleration=…)`, cited in `src/lib/blocks/pybricks.ts`); for a
  turn, turn or drive more slowly, which “set movement speed” does (it sets the straight speed and
  the turn rate, not the acceleration: `src/lib/robots/drive-program.ts`, cited there).

### On the page

In the LEGO model dialog the **Balance** line now has its sentence (where the weight is, what it
stands on) and, for a robot that stands, three lines: **stopping**, **starting** and **turning**,
each against its drive base's own; a line that warns is marked, and **What helps** follows. Under
them, **With a load**: four boxes (its weight in g; ahead of the wheels' axle, its middle above
the floor, to the left, in mm) and **No load**. The note changes as the boxes are typed; the
drawings mark the load with a small square and move the weight's mark with it. The note is in the
word tables (`balance.*`), so it is Thai in Thai (docs/translation/thai.md, "The balance note").

For the example claw robot (`claw-bot.ldr`), computed and tested here:

> Balance: Its weight is 20 mm behind the wheels' axle, 1.3 mm to the right and 52 mm up: it
> stands on its wheels and the ball caster.
>
> - Stopping (or starting backward): 3837 mm/s² tips it forward onto claw-right.ldr and
>   claw-left.ldr, 5.2 times its drive base's 733 mm/s².
> - Starting forward (or stopping while backing up): 10879 mm/s² tips it backward over the ball
>   caster, 14.8 times its drive base's 733 mm/s².
> - Turning: driving at 195 mm/s while turning at 167°/s (a turn of 67 mm radius) pushes its
>   weight at 605 mm/s²; 7241 mm/s² would tip it over to the right, 11.9 times as much.

### Kept with the robot

The load is kept with the robot's LEGO model, `RobotModel.load`, beside its moving parts: in this
browser's storage, in robot files and GitHub saves (`robotRecord`), and in a backup (ADR 0031),
each read back by `readModel`, which drops a load with a value missing or out of its limits. A
program's copy of its robot (`robotData`) leaves it out, as it leaves out the model. Robot files
stay **version 2**: unlike moving parts, a load changes no run (a run on a mat is kinematic, D7),
so a MatPilot from before reads the file and only leaves the load out, where a version 3 would
have refused the whole file. The load is set in the dialog and kept when **Use these numbers** is
pressed, as the ports and moving parts are.

### What changes in what MatPilot reads

Computed and tested here (`balance.test.ts`), for the example claw robot (471.6 g, its weight
20.4 mm behind the axle, 1.3 mm right, 52.2 mm up; the caster's ball 80 mm behind; 56 mm wheels,
14 mm wide, 112 mm apart):

|                                              | Before                 | Now                                               |
| -------------------------------------------- | ---------------------- | ------------------------------------------------- |
| Stopping tips it forward at                  | 3837 mm/s² (5.2 times) | the same                                          |
| Starting forward tips it backward at         | not given              | 10879 mm/s² (14.8 times), over the ball caster    |
| Sideways                                     | not checked            | 9072 mm/s² to the left, 8567 mm/s² to the right   |
| A turn at 195 mm/s and 167 °/s               | not checked            | pushes 605 mm/s²; 7241 mm/s² tips it (11.9 times) |
| Its 40 g parcel lifted 78 mm ahead, 30 mm up | not counted            | stopping tips it at 2473 mm/s² (3.3 times)        |
| 120 g held 60 mm ahead, 80 mm up             | not counted            | 696 mm/s²: every stop tips it                     |
| The same, 30 mm up                           | not counted            | 844 mm/s²: stands, less than twice                |
| 150 g held 80 mm ahead, 120 mm up            | not counted            | it leans forward about 5° onto its fingers        |

The report's own figures for the same robot (its Table 6) used its weight as the robot was before
2026-12-17 (21.3 mm behind, 52.4 mm up) and a tyre as a line in its middle (56 mm out, not 63):
3.99 m/s² to stop (5.44 times), 7.43 m/s² sideways, 799 mm/s on a 100 mm turn. The tests give
the same from the same inputs. The parcel in the course is dragged, not lifted (above), so the
lifted rows are hypothetical, as the report says.

### What it leaves out

From the report (its sections 1.3, 3.2 and 3.7), and in the note's own words where it says so:

- **Short stops need more:** the closed form takes each change of speed as lasting long enough.
  In pymunk a stop of 45 ms needed 21 % more than the formula (report, 3.2). So the note errs
  on the safe side for short moves.
- **`stop()` and `brake()`:** not ramped (above); how hard they stop is not known, and not checked.
- **The weight's place is a few millimetres uncertain:** box middles and published weights, no
  cables. In the report, 1 mm of the weight's place moved the raised case's limit by 24 %, and
  mesh centroids instead of box middles moved the example robot's weight 1.6 mm forward and its
  stopping limit 10 % down (3.99 to 3.60 m/s²). The "more than half" warning is for this.
- **A tyre** touches along its width, taken out to its outer edge; the report took the tyre's
  middle line, which says a few mm less sideways.
- **The load is typed in:** arm angles do not move the weight, and a claw that lifts in a run
  does not add its catch (the report's step 2, below).
- **A turn's own start and stop** (its turn acceleration) and the straight start of a curve are
  not added to the turn's push.
- **Slipping:** braking tips the robot before its wheels slide only if the tyre's friction is more
  than (how far behind) ÷ height (report, 1.2, item 5); tyre friction on a mat is not known
  (report, 6), so the note does not say which comes first.
- Slopes and bumps.

The robot on the floor is the test: check 27 in `docs/compatibility.md`, and check 43 for a load.

### How it is checked

`src/lib/ldraw/balance.test.ts`:

- **The report's tables, from its own inputs:** for the made-up robot (wheels 0 mm wide, as the
  report counts them), each case's margin, stopping limit, times the drive base, starting limit,
  sideways limit, fastest speed on 100 and 300 mm turns and fastest spin (its Tables 1 and 2:
  20.0 / 4.2 / 4.2 mm; 4.36 / 0.97 / 0.73 m/s²; 5.95 / 1.32 / 0.99; 13.08 / 17.43 / 13.08 m/s²;
  9.15 / 12.20 / 9.15 m/s²; 896 / 1089 / 943 and 1620 / 1904 / 1649 mm/s; 1465 / 3687 / 3193 °/s),
  the safe halves of its brief table, the textbook sideways figure (12.20 / 12.88 / 9.66 m/s², a
  third more than the triangle's with no object), and its Table 6 for the claw robot;
- **the claw robot today**, its support (the ball and the tyres' outer corners), each limit and
  its words in English, the turn's push worked out by hand (ω² × |C − P|, and v × ω = v² ÷ r at
  the axle's middle), and with loads: the parcel lifted, 120 g ahead and high, 150 g that makes it
  lean, a load behind (surer stops, less sure starts) and one far behind that tips it past the
  caster, and one to the side;
- **edge cases:** no caster (it leans, with or without a load), something on the floor both ways
  (it tips forward only over what is ahead), and a load read back with a value missing or out of
  its limits;
- the Thai words for a lean, a load and what helps.

`src/lib/robots/profile.test.ts` and `src/lib/backup/backup.test.ts` read a load back from a robot
file (still version 2) and a backup.

### Not built

- **The report's step 2:** working the weight out again during a run, when a claw lifts something
  or an arm turns, and marking "would tip here" in the run's review. The course's claw drags its
  parcel, so nothing in the course lifts yet.
- **Its step 3:** a dynamic robot in Rapier (pitching, tipping, slipping), which needs tuning first
  (report, 3.5), and which D7 left kinematic.
- **A block that sets the straight acceleration:** none today; "Stop more gently" names the Python.
- **Check 43** on the real robot is the maintainer's.

## The wheels turn as the robot drives (2026-12-24)

The maintainer asked: on the lesson pages and the mats the wheel's size is known, and so is how far
the robot goes in one turn, so can the wheels in 3D really turn, by the real speed and the real
distance? Until then a robot in 3D slid over the mat on still wheels.

### How far a wheel is turned

- **The wheel motors' own angles, not the robot's path.** The simulation already turns the two
  wheel motors, 5 ms at a time. Each frame now keeps how far each wheel has turned since the run
  began (`Frame.wheels`, degrees, left then right, forward positive), added up in the engine
  (`src/lib/sim/engine.ts`) after a wheel that a wall holds has been put back.
- One turn is π × the diameter of the robot's own wheel: 176 mm for the 56 mm wheel, and 405 mm is
  2.3 turns. Backing up turns the wheels back; a turn on the spot turns them opposite ways.
- **Worked out from the time alone** (`wheelsAt` in `src/lib/sim/wheels.ts`): the two frames round
  a moment, and a straight line between them. Nothing is added up while a run plays, so going back,
  stepping, looping and every speed show the same wheels at the same moment.
- What this shows that the path could not:
  - a wheel **held** by a wall or a solid object stands still, as its motor does (physics on);
    with physics off, a run lets the wheels slip at a wall, and they are seen slipping;
  - with "drive like a real robot" ([ADR 0027](0027-navigation.md)) the wheels turn as the
    motors did, though the robot goes a little astray;
  - a program with the wrong wheel size turns the wheels as far as it asks, and the robot's real
    wheels carry it as far as they do;
  - `reset_angle` sets a number and turns no wheel.

### What turns

- **In a LEGO model:** the two drive wheels the Robots page found (`robot-from-model.ts`): the rim
  and tyre, and what is fixed in them: an axle along the wheel's own line, and pins inside the rim;
  and the turning hub of the motor right behind it, which is seen through the wheel's spokes
  (`ModelRobot.turning`). They are found again in the drawing by part and place
  (`gatherWheels` in `src/lib/ldraw/view3d.ts`), put together in a group whose middle is on the
  axle, and merged as every still part is.
- It is worked out as the model is drawn, never kept with the robot, so a robot saved before this
  turns its wheels too.
- **A robot with no model** has its two plain wheels, now with two light bars across each, so
  that they are seen to turn. The box round it hid them (it goes round the robot's whole outline,
  wheels included), so it now has a wheel well on each side (`src/lib/ldraw/box-robot.ts`).
- **Every robot of a level with two** turns its own.
- When a wheel's parts are not found again in the drawing, that robot's wheels stay still, as
  before, and nothing else changes.

### What stays still

- A ball caster's ball, and the turning hub of the claw's motor.
- The robot's see-through ghost ([ADR 0027](0027-navigation.md)).
- Wheels that are not drive wheels.
- At the start of a run every wheel is as the model has it, so the levels' pictures are the same.

### What it costs

A robot's parts of one colour are drawn together, and each wheel is now drawn apart: 24 draw calls
more a picture for the course's robot, shadows included (96 before in level 1-4, 120 after; over a
thousand before its parts were first drawn together, ADR 0022). Turning a wheel sets four numbers. The kept drawing of a model is shared between views, and each view turns its
own copy.

### How it is checked

- `src/lib/sim/wheels.test.ts`: one turn is π × the diameter (56 and 88 mm), a straight drive, back,
  a turn on the spot, one wheel, a curve, the wheels against the path at every frame, walls,
  drift, a motor turned round, and the same moment asked for in any order.
- `src/lib/ldraw/view3d-wheels.test.ts`: the course's robot and small models (a wheel in a
  submodel, one submodel twice and mirrored, a Studio export): the drawing at the start is as it
  was, a turned wheel keeps its middle and its axle, and rolls forward.
- `src/lib/ldraw/box-robot.test.ts`: the box leaves both wheels open to the side, whatever the
  robot's sizes, and is as long, as wide and as tall as before.
- `scripts/e2e/run_wheels.py`, on the built site: it reads from what the page sends the graphics
  card where the robot is and how each wheel is turned, and compares the two between every two
  pictures: the Path tab, a Learn level, a level with two robots, and a robot with no model.

## Consequences (as accepted)

- **Roadmap:** milestone 13, after milestones 7 and 10.
- **The engine:**
  - served from `/vendor/` (copied by `scripts/vendor-assets.mjs`), with its licence in `NOTICE`;
  - checked by `verify-export.mjs` as MicroPython is;
  - no new origin, and the CSP unchanged.
- **The simulated `pybricks`:**
  - `run_until_stalled` and `stalled()` follow the firmware's rule (section 2), with tests;
  - the page's "what it leaves out" text loses "bumping into things".
- **Files:**
  - mats gain objects with a shape, a size and a weight (a new mat file version);
  - robots gain moving parts and a weight (a new robot file version);
  - the heavy SPIKE parts' weights (D6), each with how it was measured, sit beside the parts'
    other facts (`src/lib/ldraw/parts.ts`); ➡️ since D6 was amended (2026-12-01) the parts'
    published figures are in `src/lib/ldraw/weights.ts`, until the parts are weighed;
  - both are saved on GitHub as today.
- **Checks:** `docs/compatibility.md` gains checks that compare the real robot with the page:
  pushing a box, closing a claw, picking an object up.
- **Blocks:** every new block (run until stalled, a claw) needs its Python reader, vocabulary
  word, Every block entry and Pybricks citations, as every block does.
