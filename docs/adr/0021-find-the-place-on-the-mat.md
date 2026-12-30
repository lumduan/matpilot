# ADR 0021: Knowing where the robot is: following a line, and squaring up on a line or a wall

- Status: **Accepted** 2026-11-30, every recommended option. The maintainer asked for this
  design and said to propose before building ("ถ้ามีอะไร เสนอก็ เสนอมาก่อนได้เลย", "if you have
  suggestions, propose them first"). D1 was answered first: build it as milestone 14, in the
  recommended order ("เห็นด้วยตามที่แนะนำ", "agreed, as recommended"), keeping "Line up" (14c)
  after 14d. After trying the clickable mockup, they accepted D2 to D8 as recommended ("ทำต่อตามที่
  แนะนำมาได้เลย ลองเล่นแล้วโอเค", "carry on as recommended, I tried it and it's fine"). The
  mockup's findings are in "Found with the mockup" below. **Built in full on 2026-11-30:** 14b,
  14d, 14a, 14c and 14e (lines on the mat, "set the line", "move … until … sees …", "To a line",
  "Follow line", the walls and "Wall", "Line up", how sure with resets). The checks on the real
  mat are the maintainer's (`docs/compatibility.md`). PRs #65 to #69 (14b, 14d, 14a, 14c, 14e),
  #70 (the two-sensor follower, amendment below) and #80 (the sensors' spacing, 2026-12-01).
- **Decided 2026-12-21 (delegated by the maintainer)**, the open points of the review of that day:
  - **The title** drops "(a plan)" — every step (14a to 14e) and both amendments are built, so it
    is no longer a plan; nothing links to the title's words.
  - **14c's time limit is not tuned now: revisit when hardware check 14** (Line up on the hub from
    five slanted starts) **has given real numbers** — on the page's simulation the course robot
    never settles and gives up after about 18 s, not 6, but tuning `line_up` changes the real
    robot too, and the simulation alone cannot say whether the rocking is the helper's or the
    simulation's.
  - **14c's swapped-ports problem on the block is deferred, not dropped: revisit if a swapped
    "line up" is seen in use** (a hardware check, a made level or the maintainer) — ADR 0037 does
    not cover it (it fills the robot's ports in from the hub's wiring; it does not compare a
    block's two fields with the robot); since ADR 0016's amendments of 2026-12-19 a new "line up" block
    takes the robot's left and right colour sensors and its pickers name them, so a swap now
    needs a deliberate change, and the Path tab already reports it. Whoever builds it: Learn's
    fix level 4-4 "Crossed sensors" (`lines-4`) teaches finding the same swap in a follower
    block, so a problem shown on blocks must not give that level away.
- Date: 2026-11-30
- Builds on: [ADR 0016](0016-robots-and-mats.md) (the Mats page and its Path tab, the colour sensor
  reading the mat, how sure a run is) and [ADR 0010](0010-simple-blocks.md) (the simple blocks a
  path becomes). Touches [ADR 0020](0020-physics-on-the-mat.md) (accepted the same day): its step
  13a would later replace the wall rule in section 5. ➡️ It did not: 13a, built the same night,
  kept this rule and stops the robot at fixed objects by the same rule
  ([ADR 0020, "Step 13a, built"](0020-physics-on-the-mat.md#step-13a-built-2026-11-30)).
- Extended by: [ADR 0027](0027-navigation.md) (accepted and built 2026-12-09), the navigator,
  whose "a line at x = … mm" and "a line at y = … mm" blocks put x or y right where a colour
  sensor meets a line, read with the line blocks' own setting.

## Context

The maintainer asked for the Path tab of the Mats page to have three things that competition
robots use a lot. In their words:

1. "ให้ robot เดินตามเส้น โดยทั่วไปจะเป็นสีดำ (ต้องการให้ user สามารถตั้งสีเองได้)": follow a
   line, usually black, with a colour the user can set.
2. "ให้ robot ดูสีที่พื้น เพื่อให้รู้ว่าตัวเองอยู่ตรงไหนของ mat แล้ว จะได้ calibate ตัวเองให้ตรง
   จะได้เดินต่อไปได้ถูกต้อง": read the colour on the floor to know where it is on the mat, and
   correct itself so it carries on the right way.
3. "ในบางครั้งเราจะใช้วิธีให้ robot เดินไปชนขอบผนัง mat เพื่อ reset ตำแหน่งตัวเอง": sometimes,
   drive into the wall at the mat's edge to reset its position.

And why: "ให้นึกถึงการแข่ง wro ในการให้ robot reset ตำแหน่งตัวเองเพื่อให้เดินได้ถูกต้อง เพราะเรา
ไม่ได้เขียน code ให้เดินยาวๆ จนจบภาระกิจทีเดียว": think of WRO, where the robot resets its
position so it keeps moving correctly, because a program does not drive one long way to the end
of the missions.

**The idea underneath all three:**

- A robot that only drives and turns drifts. Each metre and each turn adds a little error, and
  the errors add up. ADR 0016's "how sure" shows this as a spread of pretend runs from the
  robot's measured drift.
- A **reset** is a move whose end does not depend on where the robot was. It drives until a
  sensor or the robot's body meets something whose place on the mat is known, such as a line or
  a wall. After it, some of the error is gone, whatever happened before.
- A competition program is short runs between resets, so the error never has time to grow.

### What MatPilot has today

| Piece               | Today                                                                                                                                                                                                                                                    |
| ------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Path moves          | Drive to a point (or back up to it), forward or backward so many mm, turn, wait, speed (`src/lib/mats/path.ts`). They become the simple blocks "move", "turn", "wait" and "set movement speed" (`src/lib/blocks/incoming.ts`)                            |
| Path planning       | Each point's turn and drive are worked out from where the robot is after the moves before it (`planPath`). Every move ends where the plan says, because nothing on the mat changes where it ends                                                         |
| Colour sensor       | Reads the mat's picture under it by the firmware's rules. What it would measure from a printed colour is an estimate, and the file says to set thresholds on the real mat (`src/lib/sim/sensors.ts`)                                                     |
| Walls               | The distance and touch sensors find the mat's edges as walls. The robot itself drives through them (`src/lib/mats/mat.ts`, `AreaKind`; `src/lib/sim/engine.ts`, "what it leaves out")                                                                    |
| The robot's profile | Each sensor's port, its place (mm, ROBOT frame) and where it looks; the body's length, and how far the axle is from the back (`src/lib/robots/profile.ts`)                                                                                               |
| Blocks              | Colour sensor values ("sees colour", "reflection"), "start moving with steering", "wait until". **No block follows a line or squares up**, so a child must build a line follower from a loop, a sensor value and a steering block                        |
| How sure            | Replays the run's path as 100 slightly different robots. Its own header says it "does not run the program again, so a program that steers by its sensors (following a line, squaring up on a wall) would correct some of this" (`src/lib/sim/spread.ts`) |
| Live values         | The page already reads a colour sensor's `reflection()` from the hub, read-only (`src/lib/devices/hub-source.ts`, ADR 0009)                                                                                                                              |

### Pybricks facts this needs

Read from source on 2026-11-30 at pybricks-micropython v4.1.3, commit
`c860b6a00301fb7c6ecd429da11dcb5a6c557c7a` ("FW" =
`https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/`).

- `DriveBase.drive(speed, turn_rate)` starts driving and keeps going until another command (it
  calls "drive forever"): FW `pybricks/robotics/pb_type_drivebase.c#L295-L312`.
  `DriveBase.distance()`: `#L342-L351`. `DriveBase.brake()`: `#L314-L326`.
- `DriveBase.reset(distance=0, angle=0)`:
  - stops the motors;
  - sets the distance and angle it reports from now on;
  - and, when the drive base uses the gyro, sets the hub's heading to the same angle.

  Sources: FW `pybricks/robotics/pb_type_drivebase.c#L46-L58`,
  FW `lib/pbio/src/drivebase.c#L893-L936`.

- `DriveBase.stalled()` is true when the drive base's distance or heading control is stalled.
  When the drive base is not driving under control, it is true when either wheel's motor is
  stalled: FW `pybricks/robotics/pb_type_drivebase.c#L393-L401`,
  FW `lib/pbio/src/drivebase.c#L1036-L1090`. ADR 0020 section 2 has what "stalled" means.
- `Motor.dc(duty)` sets a voltage worked out from the duty percentage, not a speed:
  FW `pybricks/common/pb_type_motor.c#L164-L176`. `Motor.dc()`, `stop()` and `brake()` first stop
  the drive base that uses the motor, if any: FW `lib/pbio/src/dcmotor.c#L214-L226`. The sign
  follows the motor's positive direction: FW `lib/pbio/src/dcmotor.c#L188-L191`.
- `Motor.run(speed)` runs until another command: FW `pybricks/common/pb_type_motor.c#L263-L274`.
  It first stops the drive base that uses the motor: FW `lib/pbio/src/servo.c#L603-L607`, in
  `pbio_servo_run_time_common`, which `run()` uses (`#L630-L633`). (This said `#L548-L552`, which
  is `stop()`'s own; corrected 2026-11-30.)
- `ColorSensor.reflection()`: FW `pybricks/pupdevices/pb_type_pupdevices_colorsensor.c#L44-L51`.
  `color()`: `#L112-L124`. `hsv()`: `#L98-L110`. `detectable_colors()`: `#L126-L132`. How
  `color()` picks a colour is followed step by step in `src/lib/sim/sensors.ts`, where it is
  cited. Black is not among the colours it detects by default (FW
  `lib/pbio/src/color/color_map.c#L50-L57`). So "sees the black line" is a `reflection()`
  threshold, not `color()`.
- `hub.imu.reset_heading(angle)` refuses while a drive base is using the gyro: FW
  `pybricks/common/pb_type_imu.c#L320-L335`. MatPilot's programs make their drive base without
  the gyro today (`src/lib/blocks/generator.ts`, the `DriveBase(...)` line). `DriveBase.reset()`
  keeps the two in step either way. ➡️ Since 2026-12-09 a program with the navigator's blocks
  turns the gyro on (`use_gyro(True)`, `src/lib/blocks/navigator.ts`, ADR 0027).

**Not Pybricks facts, and said so wherever they are used:**

- **Squaring up on a wall is mechanics.** Both wheels push, one corner meets the wall first, and
  the body turns until it lies flat against it. How well this works depends on the robot: a flat
  back or a bumper, the push, the wheels' grip. It is checked on the real mat (Consequences).
- **A line follower's steering rule** (below) is ordinary control, not Pybricks behaviour.

## Proposal

**Milestone 14**, step by step. Each step is useful on its own.

### 1. Four new moves on the Path tab, and their blocks

| Move (bar button) | What the robot does                                                                                                | What it resets                                                  | Needs                                                |
| ----------------- | ------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------- | ---------------------------------------------------- |
| **Follow line**   | Follows one edge of the line with one colour sensor, for so many mm, or until a second sensor sees a crossing line | Its place across the line, and its heading along it             | One colour sensor looking down                       |
| **To a line**     | Drives forward or backward until a sensor sees the line, or a colour                                               | Its place along the way it drives                               | One colour sensor looking down                       |
| **Line up**       | Drives until both sensors are on the line, each wheel stopping on its own                                          | Its heading (square to the line) and its place along the way    | Two colour sensors looking down, one on each side    |
| **Wall**          | Drives close to the wall, then pushes against it for a moment so it lies flat                                      | Its heading (square to the wall) and its distance from the wall | Nothing more: the body's length and the axle's place |

A move the robot cannot do is greyed out, with why (for example, "Line up needs two colour
sensors looking down: add them on the Robots page").

**The blocks** (simple blocks; their place in the toolbox is D7):

```
follow the line with [C ▾] on its [left ▾] edge for [300] mm
follow the line with [C ▾] on its [left ▾] edge until [D ▾] sees the line
move [forward ▾] until [C ▾] sees [the line ▾]      (or red, yellow, green, blue, white)
line up on the line going [forward ▾] with [C ▾] and [D ▾]
square up on the wall going [backward ▾] for [1] seconds
set the line: on the line [8] %, on the mat [92] %
```

- "set the line" gives the two readings once, and the other blocks use the point halfway between
  them. A path's hand-over puts it first. Without it, a program uses 10 % and 90 %, a black line
  on a white mat.
- Every block comes with what every block needs:
  - its Pybricks names cited in `src/lib/blocks/pybricks.ts` (the facts above);
  - a reader in `from-python/reader.ts` and a word in `from-python/vocabulary.ts`;
  - an Every block entry;
  - search words such as line, black line, wall, align, reset, calibrate and square.

**The Python** is one helper per block in the Helpers section. Each helper uses only the names
cited above and `wait()` (already cited in `src/lib/blocks/pybricks.ts`), so the simulated
`pybricks` runs it as it is. Sketches, not final code:

```python
def drive_to_line(sensor, speed):
    start = robot.distance()
    robot.drive(speed, 0)
    while sensor.reflection() > line_threshold:
        if abs(robot.distance() - start) > LINE_SEARCH_MM:
            break  # no line: stop rather than drive off the table
        wait(5)
    robot.brake()


def follow_line(sensor, edge, mm):
    start = robot.distance()
    while abs(robot.distance() - start) < mm:
        error = sensor.reflection() - line_threshold
        robot.drive(FOLLOW_SPEED, edge * FOLLOW_GAIN * error)
        wait(10)
    robot.brake()


def square_on_wall(direction, ms):
    left_wheel.dc(direction * WALL_PUSH)
    right_wheel.dc(direction * WALL_PUSH)
    wait(ms)
    left_wheel.brake()
    right_wheel.brake()
    robot.reset()
```

- **"Line up"** runs each wheel with `Motor.run()` and brakes it when its own sensor sees the
  line.
- **Every helper has a limit**, so a missed line never drives the robot off the table: a
  distance for searching, a time for pushing. If it stops at the limit, it beeps and prints why.
- **A reset is repeatable, not exact.** A real robot stops a few millimetres past the line's
  edge. It does so the same way every time at the same speed, so the page keeps the speed of
  every reset move fixed unless the child changes it. (The run on the page stops at once:
  `src/lib/sim/engine.ts`, "what it leaves out".)

### 2. The line's colour, set by the child

The Mat tab gets a short list, **Lines on this mat**. It starts with "Black line".

**Picking a line:**

1. The child presses **Pick a line** and taps the line on the mat picture.
2. The page takes the colour under the tap, averaged over the sensor's spot (`SPOT_RADIUS_MM`),
   and the mat's colour beside it.
3. It shows both swatches, with what the sensor would read, for example:

        Black line   on the line ≈ 9 %   on the mat ≈ 88 %   (an estimate from the picture)

**When the sensor cannot tell them apart:**

- If the two estimates are close, the page warns. For example, a yellow line on white: "The
  sensor may not tell this line from the mat. Try its other edge, a darker line, or measure on
  the real mat."
- This is reflection's limit: it sees a line darker or lighter than the mat. Following a line
  by its hue is D5.

**Measuring on the real mat (better than the estimate):**

1. With the hub connected, the child presses **Measure on the real mat**.
2. They put the sensor over the line and press Read, then over the mat and press Read.
3. The page uses the read-only live values it already has (ADR 0009). No new hub code, and
   nothing moves.
4. The readings are kept with the line, with the robot, the sensor's port and the date (D4).
5. They are the numbers "set the line" gets, and the line's row says **measured**, not
   **estimate**.

**Coloured areas:** "To a line" can also stop at a colour (red, yellow, green, blue, white), such
as a coloured square on a WRO mat. That uses `color()`, as the "sees colour" block does.

### 3. The plan: where each new move ends, drawn on the mat

`planPath` gets what it needs to work out where each new move ends:

- the mat's picture, as the sensors read it;
- the line's two readings;
- the robot's sensors and body.

| Move            | How the page works out where it ends                                                                                                                                                          | Drawn on the mat                                         | Problems it can find                                                                                     |
| --------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| **To a line**   | Moves the sensor forward 1 mm at a time over the picture until the reading passes the halfway point                                                                                           | A straight drive ending with a mark on the line          | "C finds no line within 1500 mm": drawn stopping at the limit                                            |
| **Line up**     | Runs each wheel in small time steps until its sensor is on the line                                                                                                                           | The two wheels' tracks, and the robot square to the line | "D never reaches the line": the robot meets it too slanted, or the line ends                             |
| **Follow line** | Runs the same steering rule as the Python, every 10 ms, over the picture                                                                                                                      | A curve along the line                                   | "The robot lost the line at 230 mm": both sides read as the mat                                          |
| **Wall**        | Finds the first mat edge the robot's back (or front) reaches going straight. It ends flat against it: facing straight away, its axle the axle-to-back distance (or the front's) from the wall | A drive to the wall, and the robot flat against it       | "The robot meets the wall 40° off square. It may slide along it: turn to face the wall first" (over 30°) |

- **Every move after a reset is planned from where the reset ends.** So a point tapped after
  "Wall" gets its turn and drive from the wall's known place, not from the drifted one.
- **"Wall" becomes two blocks:** a "move backward … mm" that stops 40 mm short of the wall, then
  "square up on the wall" for the push. The push alone works anywhere, so the block is useful
  without the Path tab too.
- **Each new move's row says what it reset**, for example "✓ resets: facing straight up, 62 mm
  from the bottom wall".
- **The plan and the run must agree.** The real run (MicroPython with the simulated `pybricks`)
  decides; the plan is a fast preview of it. A test runs each new block's Python on the page and
  checks that it ends within 3 mm and 1° of where the plan says.

### 4. How sure, with resets: the picture that shows why

This is the reason resets matter, shown on the mat:

- **On the Path tab**, each move gets the robot's spread from its drift (ADR 0016), for example
  "9 in 10 within 34 mm, facing within ±4°". The highlighted move's circle is drawn on the mat.
- **Each pretend run runs the moves itself**, instead of replaying the path. Its sensor moves
  react to where that pretend robot really is: one that drifted left meets the line a little
  later, and still stops on it.
- **So the circle grows along drives and turns, and shrinks at every reset.** The child sees
  which reset fixed what, and where a reset is missing.
- **A reset is not perfect either.** It leaves a small error of its own. That error is a choice
  until it is measured on the real mat:
  - a line: ±2 mm along the way it drives;
  - a wall: ±1°.
- **Only the Path tab gets this**, because its moves are known. A block program's run keeps
  today's replay, and its caveat.

### 5. The run on the mat: walls stop the robot

Squaring up on the wall needs the walls to stop the robot, which they do not today. Proposed: a
narrow rule in `src/lib/sim/engine.ts`, for the mat's edges only (D2):

- The robot's outline (`footprint` in `src/lib/robots/shape.ts`) cannot cross the mat's edges.
- When a corner meets the wall and the wheels still push, the robot turns about that corner
  until its side lies flat, then stops. Its wheels stop, and `stalled()` follows the firmware's
  rule for a motor that is not under speed control, read and cited when this is built.
- The run's review says so: "pushed against the bottom wall from 4.2 s". Today it would say the
  robot left the mat.
- **Not for solid objects yet.** The robot still passes through them until ADR 0020's step 13a,
  whose physics engine replaces this rule. ➡️ 13a (built 2026-11-30) kept this rule for the walls
  and uses it for fixed objects too; Rapier moves only the objects the robot pushes (ADR 0020,
  "Step 13a, built", choice 2).
- Some practice mats lie on the floor with no walls. A mat gets **Walls round the mat**, on by
  default as `sensors.ts` already assumes. Turned off, the distance sensor sees no walls, the
  robot drives off the edge, and "Wall" is greyed out.

### 6. What the Path tab looks like

The bar over the mat gets a second group after Speed (on a phone it wraps). ➡️ Proposed 2026-12-30: on
a computer these are in the side panel, as pictures ([ADR 0016](0016-robots-and-mats.md), "the side
panel as pictures"):

```
[Drive to] [Back up to] [Forward] [Backward] [Turn] [Wait] [Speed]
[Follow line] [To a line] [Line up] [Wall]        [Undo] [Clear]
```

The list, with the new rows:

```
4  ⟿  follow the line with [C ▾] on its [left ▾] edge
      for [400] mm  · or until [D ▾] sees the line
      ✓ resets: on the line's left edge, facing along it
      9 in 10 within 6 mm across, 30 mm along
5  ⊥  square up on the wall going [backward ▾]
      move backward 412 mm · push for 1 s
      ✓ resets: facing straight up, 62 mm from the bottom wall
```

(Made-up example numbers. On the page they come from the mat's picture and the robot's measured
drift.)

The Mat tab, under Areas:

```
Lines on this mat                         [+ Pick a line]
■ Black line   on the line 9 %  mat 88 %  estimate  [Measure on the real mat]
Walls round the mat  [✓]
```

### 7. Order of work

```
14a Walls stop the robot, and "Wall" ─────────────────────────────┐
                                                                  ├──→ 14e How sure, with resets
14b The line's colour, and "To a line" ──┬──→ 14c "Line up" ──────┤
                                         └──→ 14d "Follow line" ──┘
```

| Step | What                                                                                                          | Size   |
| ---- | ------------------------------------------------------------------------------------------------------------- | ------ |
| 14a  | The wall rule in the run; "square up on the wall" block; the "Wall" move; Walls round the mat                 | medium |
| 14b  | Lines on this mat (pick, estimate, measure on the real mat); "set the line"; "move until … sees"; "To a line" | medium |
| 14c  | "line up on the line" block and the "Line up" move                                                            | small  |
| 14d  | "follow the line" blocks and the "Follow line" move, with the drawn curve                                     | medium |
| 14e  | How sure on the Path tab, with pretend runs that run the moves                                                | medium |

- 14c and 14d need 14b, because they need the line's readings.
- 14a needs nothing else, so it can be built beside 14b.
- 14e works with whichever reset moves exist, so it could follow the first of them. It shows the
  most once there are several.

## Decisions for the maintainer (all answered 2026-11-30 as recommended)

- **D1 · Build it, and in what order?** **Answered 2026-11-30: yes, as recommended**
  ("เห็นด้วยตามที่แนะนำ"). Recommended was: yes, as milestone 14, in this order:
  - 14b, then 14d (following a line came first in the request);
  - 14a beside them;
  - then 14c, then 14e.

  Or in the order the child needs for their next mission.

- **D2 · Walls stop the robot now, before ADR 0020's physics?** Recommended: **yes, the mat's
  edges only** (section 5), with **Walls round the mat** on by default.
  - It is small, needs no physics engine, and the wall is what a WRO robot bumps most.
  - 13a replaces it later. ➡️ It did not: 13a kept it (section 5).
  - Alternative: wait for 13a (large). Until then "Wall" could only be planned, not run on the
    page.
- **D3 · How the child sets the line's colour.** Recommended: **tap the line on the mat
  picture** for an estimate, then **measure on the real mat** for the numbers the program uses.
  - Alternative: type the two numbers. Simpler, but a child has no way to know them.
- **D4 · Where the measured readings are kept.** Recommended: **with the mat's line, one set per
  robot**. They depend on the mat's print and on the sensor's height. They are saved in the mat
  file and on GitHub, so a teammate's mat carries them. (It is a new optional field, so older
  mat files still open.)
- **D5 · Lines of a colour.** Recommended: **reflection only for now.**
  - It works for any line darker or lighter than the mat (black, blue, dark green, red on white).
  - The page warns when the estimate says the sensor cannot tell the line from the mat.
  - Following by hue (yellow on white) is later, if a mat needs it.
- **D6 · How "Wall" pushes.** Recommended: **push for a time** (1 s, at 40 % duty, both values
  changeable on the block). It behaves the same on every robot and on the page.
  - Alternative: push until `stalled()`. Shorter, but how soon a stall is seen depends on the
    robot, so it is harder to plan with.
- **D7 · Where the blocks go.** Recommended: **Movement**, after "turn", under a label "Find your
  place: lines and walls".
  - Alternative: a new category "Lines and walls". Easier to find, but one more category.
- **D8 · How the line is followed.** Recommended: **one sensor on one edge**, with a steering
  strength the page works out from the speed. It is the simplest follower that works, and the one
  most children learn first.
  - Later, if asked: the line between two sensors, and a "how sharp" setting.

## Found with the mockup (2026-11-30)

The maintainer asked for a clickable mockup before deciding D2 to D8. It runs this ADR's plan in
the browser, on a made-up mat and a made-up robot (150 × 190 mm, two colour sensors 110 mm ahead of
the axle), with a made-up drift of 20 mm per metre and 2° per 90°. It is a sketch, not MatPilot
code: its colour estimate and its "sees red" are simpler than `src/lib/sim/sensors.ts`. Building it
turned up four things the plan must handle:

1. **A start area's coloured border looks like a line.** "Line up" from inside the start area
   stopped on the start area's green border, which reads darker than the halfway point between
   the black line and the mat. The plan must say what the sensor stopped on when it is not the
   chosen line, for example "C stops on the start area's border, not on the line: drive out of
   the start area first".
2. **A turn beside a wall swings the robot into it.** A turn right after "Wall" sweeps the robot's
   back corners into the wall. The plan checks the robot's outline during turns, not only during
   drives, and says "drive away from the wall before turning". (The example drives 120 mm away
   first.)
3. **A reset can look right in the plan and still not reset.** Following the line's right edge,
   starting on its left side, worked in the plan. The pretend runs, which start a few millimetres
   off, ended up to 880 mm apart. So each reset is judged by its pretend runs, on what it fixes:
   - the heading, for Line up, Follow line and Wall;
   - the place along the drive, for To a line.

   When that spreads wider than before the move, the row says the reset is unreliable, and why,
   instead of "✓ resets".

4. **A wall fixes one direction only.** After "Wall" the heading and the distance from the wall
   are known, but not the place along the wall: the approach drive's sideways drift stays (27 mm,
   9 in 10, in the example). A line or a second wall at right angles fixes the other direction.

With these made-up numbers, the example path (three resets, about 3.1 m of driving) ends within
73 mm, 9 in 10. The same moves driven by distance and angle only end within 256 mm. The numbers
come from the made-up drift and show the idea, not the real robot.

## Built (2026-11-30): step 14b, lines on the mat and "To a line"

- **Lines on this mat** (Mat tab; `src/lib/mats/lines.ts`, `src/components/mats/MatLines.tsx`):
  - **Pick a line**, then tap the line on the mat's picture. The page takes the colour under the
    sensor's spot and, of the colours 30 mm round the tap, the one most unlike it as the mat's.
  - The estimate follows the simulated sensor (`src/lib/sim/sensors.ts`). The line is named by
    the colour `color()` would give there, so black is "Black line".
  - Readings closer than 20 points are flagged.
  - A mat keeps up to 8 lines and which one the moves look for (`Mat.lines`, `Mat.lineId`). These
    are optional fields, so the mat file stays version 1 and older files open with none.
    ➡️ Mat files are version 2 since ADR 0020's step 13a, the same night (solid objects); the
    lines stay optional.
- **Measure on the real mat** (`src/components/mats/MeasureLineDialog.tsx`) connects the hub on
  the Mats page and reads the sensor's `reflection()` with the live values reader (ADR 0009,
  read-only).
  - It takes one reading over the line and one over the mat.
  - They are kept with the line for that robot, with the port and the date (D4).
  - A measured reading wins over the estimate, for that robot only.
- **The blocks** "move … until … sees …" and "set the line" sit in Movement after the blocks
  that drive (move, turn, start, stop), under the label "Find your place: lines and walls" (D7).
  They call the Python helpers in
  `src/lib/robots/line-program.ts`, shared by the simple blocks and a path's own program.
  - `drive_until_line` drives with `DriveBase.drive` until `reflection()` passes the halfway
    point between the two readings (the other way for a line lighter than the mat).
  - `drive_until_color` waits for `color()` instead.
  - Both stop after `LINE_SEARCH_MM` (1500, in Config), then beep and print.
- **"To a line" on the Path tab** (`src/lib/mats/path.ts`, `findLine`):
  - The sensor moves 1 mm at a time over the picture until the reading passes the halfway point
    (or `color()` gives the colour). The robot is drawn stopping there, and every later move
    starts from there.
  - "set the line" goes first in the path's blocks, with the readings in use.
  - Problems it reports:
    - no colour sensor looking down on the chosen port;
    - nothing found within 1500 mm;
    - the mat's edge reached first;
    - the mat's picture not drawn yet;
    - a stop on something that is not the chosen line, found with the mockup (point 1):
      `color()` a little further in differs from the line's.
  - A test runs the path's Python in MicroPython with the simulated `pybricks` on a picture
    with a line. It stops within 4 mm of the plan.
- **Checks:** `docs/compatibility.md`, "Finding the robot's place again", checks 1 to 5.

## Built (2026-11-30): step 14d, "Follow line"

- **The helpers** (`src/lib/robots/line-program.ts`) are one sensor on one edge (D8):
  - `steer_on_line` is `robot.drive(FOLLOW_SPEED_MM_S, edge * FOLLOW_GAIN * error)` every 10 ms;
  - `follow_line` runs it for so many mm;
  - `follow_line_until` runs it until the other sensor meets a line it was not already on, or
    `LINE_SEARCH_MM`, then beeps and prints.
- **The steering strength follows the speed:** `FOLLOW_GAIN = FOLLOW_SPEED_MM_S / 100` (150 mm/s
  by default), in Config.
  - Chosen on the page's simulation: the sensor held the edge of a straight line exactly, 60 or
    110 mm ahead of the axle.
  - Twice as strong wobbled (60 mm) and circled (110 mm).
  - At 1.5 the tightest turn is about 13 cm across, so a sharp corner loses the line: stop at the
    crossing and turn. The Docs say so.
  - It is to be checked on the real mat (`docs/compatibility.md`, check 7).
- **The blocks:** "follow the line with … on its … edge for … mm" and "… until … sees the line".
- **On the Path tab, "Follow line"** runs the same rule over the mat's picture and draws the
  curve.
  - Every later move is planned from where it ends.
  - It says when the robot loses the line (only the mat for 120 mm), turns round instead of
    following (found with the mockup, point 3, for the planned run), reaches the mat's edge,
    finds no crossing, or has one sensor where two are needed.
  - A test runs the path's Python in the simulated `pybricks`. It ends within 10 mm and 3° of the
    plan.
- **Fixed on the way:** the Path tab's saved list dropped "To a line" moves on a reload (14b).
  `readItem` now reads both new kinds back.

## Built (2026-11-30): step 14a, the walls and "Wall"

- **The walls stop the robot in a run** (`src/lib/sim/engine.ts`, the wall rule; D2).
  - The run gets the robot's outline (`footprint` in `src/lib/robots/shape.ts`) and the mat's
    size.
  - When the outline would cross a mat edge and the robot pushes into it with its back or front
    (within 60° of square), it turns about the corner that touches until it lies flat. The far
    corner closes in at the push speed.
  - It then stays at the wall while its wheels slip. A wheel never reports a stall here, which
    the time-based push (D6) does not need. ➡️ With physics on (ADR 0020's step 13a, the same
    night, on by default) the wheels stop at the wall and the motors stall by the firmware's
    rule; with it off, as here.
  - A glancing touch slides along the wall.
  - The run says when the robot met each wall. Objects are still driven through, until ADR
    0020's step 13a. ➡️ Since 13a, fixed objects stop the robot by the same rule, and objects
    with a weight are pushed.
  - Tests run real programs: backed into a wall at 20°, the robot ends facing straight away with
    its back on the wall; driven straight in, it does not turn.
- **Walls round the mat** (Mat tab, `Mat.walls`) is on by default. It is an optional field, so
  older mats have walls. Turned off, a run drives off the edge, the distance and touch sensors
  find no walls, and Wall is greyed out.
- **The block** "square up on the wall going [backward] for [1] seconds" calls `square_on_wall`
  (`src/lib/robots/wall-program.ts`, cited). It pushes both wheels with `Motor.dc(WALL_PUSH)`
  (40 %, in Config) for the time, brakes, and resets the drive base.
- **"Wall" on the Path tab** works out three things:
  - which wall the robot's back (or front) meets first;
  - a drive to 40 mm short of it;
  - the push, ending flat, turned about the corner that touches as the run does.

  It reports:
  - a wall met more than 30° off square;
  - a push too short to reach the wall;
  - no walls on the mat.

  A test runs the path's Python with the walls. The robot ends flat where the plan says.

- **Every move is checked against the walls** (the mockup's finding 2): a drive or a turn that
  sweeps the robot's outline through a wall says so, for example "The robot turns into the
  bottom wall here: drive away from it before turning".

## Built (2026-11-30): step 14c, "Line up"

- **The helper `line_up`** (`src/lib/robots/line-program.ts`) does not do what section 1
  sketched (each wheel brakes when its sensor first sees the line). On the page's simulation
  that left the robot about 4° off square from a 15° start: once one wheel stops, the robot
  pivots and that sensor slides off the edge. Instead:
  - each wheel heads for the edge under its own side's sensor, at up to `LINE_UP_SPEED`
    (150 °/s), with `LINE_UP_GAIN` (4 °/s per % off the halfway point);
  - it backs up if the sensor goes over the edge;
  - it stops when both sensors have read within 10 points of the halfway point for 50 ms, then
    resets the drive base;
  - it gives up after about 6 s without settling (it brakes, prints and beeps), because the
    blocks' tests found a dark grey line whose sharp printed edge left the sensors rocking
    across it. The plan says the same.
  - From starts up to 30° off, it ends within 0.4° of square in about 2.5 s. Both numbers are in
    Config, to be checked on the real mat (`docs/compatibility.md`, check 14).
  - ➡️ Found on 2026-12-12 with the Learn course's robot: on the page's simulation it never
    settles, and its limit (`LINE_UP_MAX_STEPS`) is about 18 s there, not 6. Left as it is until
    the real-mat checks: see "Bonus levels in every unit" in
    [ADR 0022](0022-learn-course.md#bonus-levels-in-every-unit-2026-12-12).
    ➡️ Decided so on 2026-12-21: not tuned until check 14 (the Status).
- **The block:** "line up on the line going [forward] with [C] on the left and [D] on the right".
  ➡️ Since 2026-12-23 the two-sensor blocks start with [D] on the left and [C] on the right
  ([ADR 0022](0022-learn-course.md) D5, amended).
- **"Line up" on the Path tab** runs the same rule over the mat's picture every 5 ms, with the
  robot's wheels.
  - It is greyed out for a robot with fewer than two colour sensors looking down.
  - It reports: the same port twice, the ports the wrong way round, no line within 1500 mm, the
    mat's edge, or a robot that never settles.
  - A test runs the path's Python in the simulated `pybricks`. It ends within 3 mm and 1° of the
    plan.

- **Not done yet:** the block itself cannot tell when its left and right ports are swapped on the
  program's robot. Then the robot turns round and drives away from the line until
  `LINE_SEARCH_MM`. The Path tab says so ("swap them"); a problem on the block is a follow-up.
  ➡️ Deferred on 2026-12-21 until a swapped block is seen in use; new blocks take the robot's
  sensors and their pickers name them since 2026-12-19 (the Status).

## Built (2026-11-30): step 14e, how sure with resets

- **Pretend runs that run the moves** (`src/lib/mats/path-spread.ts`): 40 per path, each a
  slightly different robot.
  - The errors follow ADR 0016's drift model: it drives (1 + a) times as far and creeps sideways,
    and turns (1 + b) times as far.
  - Each runs the plan's steps itself, so To a line, Follow line, Line up and Wall react to
    where that pretend robot is, with the same code as the plan.
  - A reset's own error is the choice of section 4 until measured: lines found within 2 mm
    along, walls within 1° and line-ups within 0.5°, 9 in 10.
  - It needs the robot's drift; without it, the panel says how to measure it.
- **On the Path tab:**
  - each move says "9 in 10 within … mm, facing within ±…°";
  - the mat draws the highlighted move's pretend ends and circle;
  - **How sure** compares the end with the path's resets against the same moves driven by
    distance and angle only.
- **The mockup's finding 3:** a reset is judged by its pretend runs on what it fixes (the
  heading, or for To a line the place along the way). When that ends wider apart than before the
  move, the row says the reset is unreliable instead of "✓ resets".
- **Smooth editing:** the plan and the spread live in `usePathPlan` (`src/hooks/`), and the spread
  is worked out from a deferred copy of the plan, so dragging a handle stays smooth.
- **Tests:** without drift there is no spread; a full spin's heading error is taken away by a
  line-up; a metre's drive spreads the ends again; with resets the end is closer than without;
  To a line pins the place along the way to within 4 mm (9 in 10).

## Amendment (2026-11-30): following with two sensors, the line between them

After trying the Path tab, the maintainer asked about competition robots that follow with two
sensors and run straighter: "เหมือนบล็อคเส้นไว้ตรงกลางถูกต้องไหม" ("like keeping the line in
the middle, right?"). They asked for a simulation first, then accepted every recommendation:

- build it as a new block ("สร้างเลย");
- warn about the sensors' spacing;
- run more experiments on junctions and a "D" term.

### The experiment (the page's own engine; nothing on a hub)

- **The mat:** the WRO 2026 Junior mat, from the maintainer's screenshot, scaled to 1 px/mm
  (1.57 mm per screenshot pixel) with MatPilot's grid removed. Its main line is a 20–22 mm black
  line (10 % reflection) with a 40 mm white band (100 %) on each side, on green (57 %). **The
  green reads close to the halfway point (55 %):** a one-sensor robot that slides off the white
  band may take the green for the line's edge.
- **The method:**
  - the engine's motors and drive base, 56 mm wheels, sensors 60 mm ahead of the axle, a 10 ms
    loop;
  - three courses on real lines (the end of an S-bend then straight, a straight then a curve,
    a straight), started along the line;
  - three conditions: ideal; 2 % reading noise; and "hard" (4 % noise, light dimming by up to
    20 %, the right sensor reading 5 % low);
  - 150, 300 and 400 mm/s;
  - wobble measured as the standard deviation of the robot's distance from the line's middle.
  - The noise model is a guess: there is no measured SPIKE noise.
- **Results** (sd in mm; two sensors 32 mm apart with gain = speed / 200, against today's one
  sensor with speed / 100):
  - straights: 0.6–0.7 against about 1.4, with the worst swing 2–3 against 9–10 mm;
  - the curve: 0.7–1.1 against 1.4–1.5;
  - the S-bend at 300 mm/s: at most 1.9 against 4–7 (swings up to 15 mm). Halving the one-sensor
    gain fixed the S-bend but spoilt the curve, so one sensor needs tuning per situation; two
    sensors did not.
  - Two sensors stayed steady up to 400 mm/s, where one sensor failed on the S-bend.
  - Two sensors ride on the line's middle (0.5 mm off; 1.7 mm with mismatched sensors); one
    sensor rides about 11 mm to the side, on its edge.
- **Slanted starts** (10–20°): two sensors lost the line 0 times in 24 runs; one sensor 6 times,
  every time turned 20° toward the line.
- **Spacing** (line 20 mm):
  - 16 mm: swings on the curve;
  - 24 mm: unsteady at 300 mm/s;
  - 32 mm: best everywhere;
  - 48 mm: weaves;
  - 64 mm: weaves a lot.
  - So the best is about 1.5 times the line's width.
- **A "D" term** (how fast the reading changes) helped only at 300 mm/s and above, by up to 30 %
  on the S-bend, and made 150 mm/s slightly worse. It is left out.
- **Junctions:**
  - Following east through the mat's central junction, where the lines split ahead, every
    follower took a branch: one sensor followed its edge's branch, and two sensors drifted up a
    curving branch.
  - Following west, where the lines join from behind, all came through at 150 mm/s, and at
    300 mm/s only two sensors did (4 of 4; one sensor 0 of 8).
  - The two-sensor "both see a line" stop fired at the first junction in both directions.
  - So: **stop at a junction and drive through it.**

### What was built

- **The Python** (`src/lib/robots/line-program.ts`): `steer_between`, `follow_between` and
  `follow_between_until`, with `BETWEEN_GAIN = FOLLOW_SPEED_MM_S / 200` in Config.
- **The blocks:** "follow the line between [C] and [D] for [300] mm" and "… until both see a
  crossing line".
- **On the Path tab:**
  - Follow line has a choice: "one sensor, on an edge" or "two sensors, the line between".
  - A robot with two colour sensors looking down starts with the two-sensor choice.
  - The plan runs the same rule over the picture, draws the curve, and plans every later move
    from where it ends.
  - It reports a missing sensor, the same port twice, the ports the wrong way round, no line
    between the sensors for 120 mm, a turn round, the mat's edge, or no crossing.
  - How sure runs it too.
- **The spacing warning:**
  - Pick a line now also measures its width on the picture (`MatLine.widthMm`, optional).
  - The two-sensor move notes when the sensors are more than twice the line's width apart, or
    closer than it is wide, and says what suits: 1.5 to 1.75 times the width.
  - The note does not stop the move or hide "✓ resets".
- **A test** runs the path's Python in the simulated `pybricks`. It ends within 10 mm and 2° of
  the plan.

## The sensors' spacing, chosen (2026-12-01)

Building the Docs, an agent found that Line up ends about 2.7° off square with the sensors 32 mm
apart, the spacing the amendment above recommends for following between them, and under 0.5° at
80 mm. Asked how far apart to put them, the maintainer left it to the recommendation
("เอาตามที่คุณแนะนำได้เลย", "go with what you recommend").

### The experiment (the page's engine; nothing on a hub)

- **The setup:**
  - `line_up` as the blocks make it, run on the engine every 5 ms: gain 4, at most 150 °/s, done
    when both readings are within 10 of halfway for 50 ms;
  - a 20 mm black line on white, at 1 px/mm;
  - the sensors 60 mm ahead of the axle, starting 40 mm before the line, turned −15° to 15° in
    steps of 5°, 6 seeds each;
  - the amendment's conditions: ideal, 2 % noise, a right sensor reading 5 % low, and "hard"
    (4 % noise, light dimming by up to 20 %, the right sensor 5 % low).
- **How far off square it ends,** mean and worst, in degrees:

  | Sensors apart | 24 mm     | 32 mm     | 40 mm     | 48 mm     | 64 mm     | 80 mm     | 100 mm    |
  | ------------- | --------- | --------- | --------- | --------- | --------- | --------- | --------- |
  | Ideal         | 2.8 / 3.7 | 1.9 / 2.3 | 1.3 / 1.6 | 0.9 / 1.0 | 0.6 / 0.8 | 0.2 / 0.3 | 0.1 / 0.1 |
  | Hard          | 1.5 / 4.1 | 1.0 / 2.7 | 0.7 / 1.8 | 0.6 / 1.1 | 0.4 / 0.8 | 0.2 / 0.6 | 0.1 / 0.3 |

- **Why:**
  - the error keeps the sign of the start's slant and grows as the sensors come closer;
  - each sensor finds the edge to about 1 mm, because the 1 px/mm picture changes a reading in
    steps of about 14 points per millimetre and the loop stops within 10 points of halfway;
  - 1 mm over 32 mm is about 1.8°. A real sensor reads the edge smoothly, so on the real mat it
    may end squarer; nothing here was measured on a hub.
- **A tighter "done" band does not help on the page:** within 5 points, a reading at a step
  never settles. With 2 % noise, up to 16 of the 42 runs at each spacing never settled within the
  limit, rocking across a step while already square. That is the picture's steps, not
  something a hub shows. So `line_up` is unchanged.

### The choice

- **Close: 1.5 times the line's width, 32 mm (four holes) for a 20 mm line,** as the amendment
  above found best for following between two sensors.
  - A robot follows lines for much longer than it lines up.
  - Two sensors followed far steadier than one: S-bend wobble 1.9 against 4–7 mm, and no lost
    lines from slanted starts against 6 of 24.
  - At 48 mm the follower already weaves.
- **The cost:** Line up ends within about 2.5° of square, which is about 22 mm to the side after
  a 500 mm drive. The Docs say to follow the line on, or square up on a wall, before a long
  straight drive.
- **Built:**
  - the Lines and walls Docs say how square Line up ends at each spacing, in the new section
    "How far apart to put two colour sensors";
  - Line up's Every block entry gives the figure.
- **To check on the real mat** (compatibility check 14): how square it ends with the sensors
  32 mm apart.

## Consequences (as accepted)

- **Roadmap:** milestone 14, after the Path tab of milestone 7. It does not wait for milestone
  13: section 5's wall rule is a small forerunner of 13a.
- **Blocks:**
  - six new simple blocks (two of them the two endings of "follow the line") and their helpers;
  - their names reserved in `SIMPLE_RESERVED` (`src/lib/blocks/generator-context.ts`);
  - the Pybricks names above cited in `src/lib/blocks/pybricks.ts`;
  - readers, vocabulary words, Every block entries, search words, and the Docs' Blocks page with
    new pictures;
  - in a program of several files (ADR 0013), the line's readings live in `setup.py`, as motor
    speeds do.
- **Path:**
  - `PathItem` gains four kinds, read back strictly as today (`readItem`);
  - the hand-over (`incoming.ts`) gains the new blocks;
  - `planPath` takes the mat's picture and the robot's sensors.
- **Mats:** a mat gains its lines (with estimates and measured readings) and **Walls round the
  mat**. Both are optional fields, so the mat file stays version 1 and older files open.
  ➡️ The file is version 2 since ADR 0020's step 13a (solid objects); both stay optional.
- **The run:**
  - the mat's edges stop the robot (D2);
  - `stalled()` answers when the robot pushes against a wall;
  - the "what it leaves out" text says the walls stop the robot but objects do not. ➡️ Fixed
    objects stop it too since ADR 0020's step 13a.
- **Checks:** `docs/compatibility.md` gains checks on the real mat:
  - square up on the wall five times, from different angles, and measure the distance and angle
    each time;
  - drive to a line, and line up on it, five times each, and measure where the robot stops;
  - follow the black line for 500 mm and see that it stays on;
  - measure the line on the real mat, and compare with the estimate.

  The measured spread of each reset can then replace the chosen error in section 4.
