# ADR 0025: Do two things at once (Tasks)

- Status: **Accepted** 2026-12-07, D1 to D6 as recommended. ~~Proposed 2026-12-06, for the
  maintainer to decide D1 to D6 after trying a clickable mockup (an Artifact page sent to the
  maintainer; it runs the timelines and the Python below).~~
  - ➡️ **Accepted 2026-12-07.** Asked about two robots, the maintainer said "ทำให้ sim ก่อนได้
    ยังไม่ต้องใช้หุ่นจริง และทำเป็น lesson ก่อนได้" ("do it in the simulation first, no real robots
    yet, and make it lessons first"). The lessons need this ADR's choices too, so the agent asked
    how to go on; the maintainer chose "All as recommended": every open choice here and in
    [ADR 0026](0026-two-robots.md) as recommended, built in steps, each still open to change after
    the mockups are tried.
  - ➡️ **Step 15c built 2026-12-07**: the "when ⟨question⟩" block (D1 C), asked for by the
    maintainer that afternoon: "อยากได้ ทำต่อได้เลย" ("I want it, go ahead")
    ([below](#step-15c-as-built-2026-12-07)).
  - ➡️ **Step 15d built 2026-12-07**: Learn unit 14, "Two things at once", seven levels
    ([below](#unit-14-as-built-2026-12-07)).
  - ➡️ **Step 15b built 2026-12-07**: the "at the same time" block, programs that run with
    `run_task`, the Python reader, Every block and the Docs
    ([below](#step-15b-as-built-2026-12-07)).
  - The maintainer chose this from the agent's suggestions for work that needs no robot: "ให้หุ่น
    ทำ 2 อย่างพร้อมกัน (Tasks) เรื่องนี้ก็ดีมากเช่นกัน" ("making the robot do two things at once
    is very good too"), and approved starting it.
  - ➡️ **Step 15a's groundwork built 2026-12-06 (night)**, at the maintainer's choice of
    "Tasks groundwork" for that night's work, before D1 to D6: the simulation runs `run_task` and
    `multitask` by the facts below (`src/lib/sim/pybricks.ts`, `_tasks.py`; tests in
    `src/lib/sim/tasks.test.ts`, several ported from the firmware's own). Nothing a child sees
    changed, and no block uses it yet. It is needed whichever of D1's designs is chosen.
  - ➡️ **Lessons planned 2026-12-07**, at the maintainer's request: unit 14, "Two things at
    once" ([below](#lessons-unit-14-two-things-at-once-planned-2026-12-07)). Two robots working
    together, asked for in the same message, is [ADR 0026](0026-two-robots.md) (proposed;
    ➡️ accepted the same day, as recommended).
- Date: 2026-12-06
- Builds on:
  - [ADR 0008](0008-block-editor.md), which listed Tasks (`multitask`) as needing an
    `await`-aware generator;
  - [ADR 0010](0010-simple-blocks.md) (the simple blocks, and ⊕ for several motors at once);
  - [ADR 0012](0012-controller-blocks.md), whose "when button A is pressed" blocks wait for this;
  - [ADR 0016](0016-robots-and-mats.md) and [ADR 0020](0020-physics-on-the-mat.md): a run on the
    mat must do what the hub does.

## Context

A block program today does one thing after another. A robot that drives to a parcel and then
lowers its claw wastes the time the claw takes, on every mission. In WRO-style games the time
adds up. The roadmap has had Tasks as milestone 4's next step since 2026-11-06.

Pybricks runs things at the same time with `async`/`await`: `run_task(main())` runs a coroutine,
and `multitask(a(), b())` runs several. The facts below were read from the firmware at the
baseline, v4.1.3 (commit `c860b6a00301fb7c6ecd429da11dcb5a6c557c7a`), with its API docs at
`pybricks-api` v4.1.1 (`cbc6643`), and checked against the firmware's own tests.

| Fact                                                                                                                                                                                           | Source                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `multitask(*coroutines, race=False)` waits for all; `race=True` waits for the first and cancels the others. It returns a tuple, `None` for the cancelled.                                      | [`pb_type_task.c#L68-L130`](https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/pybricks/tools/pb_type_task.c#L68-L130); docs [`tools.py#L258-L275`](https://github.com/pybricks/pybricks-api/blob/cbc6643c4a3dfa4bdd13eaa07bfaf66632634859/src/pybricks/tools.py#L258-L275)                                                                                                                                                                                 |
| Inside `run_task`, every move, `wait`, beep and sensor read is something to `await`; outside, the same call blocks. One global switch decides it, not the function.                            | [`pb_type_async.c#L104-L151`](https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/pybricks/tools/pb_type_async.c#L104-L151), [`pb_module_tools.c#L39-L45`](https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/pybricks/tools/pb_module_tools.c#L39-L45); docs [`index.rst#L110-L120`](https://github.com/pybricks/pybricks-api/blob/cbc6643c4a3dfa4bdd13eaa07bfaf66632634859/doc/main/tools/index.rst#L110-L120) |
| A move awaited in a task that is cancelled stops its motor **by coasting**, even with `then=Stop.HOLD`. A motor only started (`run()`, `wait=False`) keeps going.                              | [`pb_type_motor.c#L307-L317`](https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/pybricks/common/pb_type_motor.c#L307-L317); test [`motor_cancel.py#L86-L91`](https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/tests/virtualhub/multitasking/motor_cancel.py#L86-L91)                                                                                                                                         |
| Two tasks commanding one motor: **the later command takes over**; the earlier task's `await` ends at once, the motor not stopped, and that task goes on with its next line.                    | [`pb_type_motor.c#L315-L316`](https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/pybricks/common/pb_type_motor.c#L315-L316); test [`motor_cancel.py#L97-L111`](https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/tests/virtualhub/multitasking/motor_cancel.py#L97-L111)                                                                                                                                       |
| Commanding one wheel of a drive base on its own stops the drive base, and its `await` returns as if finished (code reading, no upstream test).                                                 | [`servo.c#L746-L757`](https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/lib/pbio/src/servo.c#L746-L757), [`drivebase.c#L241-L265`](https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/lib/pbio/src/drivebase.c#L241-L265)                                                                                                                                                                                      |
| Devices (`Motor(...)`, sensors, `XboxController(...)`) must be made before `run_task`: inside it they raise.                                                                                   | [`pb_module_tools.c#L47-L51`](https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/pybricks/tools/pb_module_tools.c#L47-L51)                                                                                                                                                                                                                                                                                                                                  |
| A sensor read that already has fresh data does not give the other tasks a turn, so a waiting loop needs `await wait(0)` (code reading, no upstream test).                                      | [`protocol.c#L961-L993`](https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/lib/pbio/src/port_lump/protocol.c#L961-L993), [`pb_type_async.c#L72-L90`](https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/pybricks/tools/pb_type_async.c#L72-L90)                                                                                                                                                                |
| On Stop, the `try/finally` around `run_task(main())` always runs, in ordinary mode, and the firmware stops every motor when the program ends. A task's own `finally` is not guaranteed to run. | [`pb_module_tools.c#L187-L192`](https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/pybricks/tools/pb_module_tools.c#L187-L192), [`port.c#L651-L665`](https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/lib/pbio/src/port.c#L651-L665)                                                                                                                                                                          |
| Pybricks v4.2.0b1 (a beta, 2026-11-26) adds `maybe_async` and makes `run_task` return the result; nothing above changes in v4.2.0b2.                                                           | commits [`ba7f1a82`](https://github.com/pybricks/pybricks-micropython/commit/ba7f1a82cf334616cba3cf4128ab3b3fbacb11d0), [`a247b4eb`](https://github.com/pybricks/pybricks-micropython/commit/a247b4eb2272dae36f2b83810c53022730cd0218)                                                                                                                                                                                                                                                                  |

Checked in this repository on 2026-12-06: MatPilot's compiler (`@pybricks/mpy-cross-v6`) compiles
a program with `async def`, `await`, `multitask(..., race=True)` and `run_task` (a throwaway test;
the build adds a real one).

## Decisions

➡️ All six accepted as recommended on 2026-12-07 (the status above).

- **D1. What the child sees.** _Recommended: A first, then C._
  - **A. An "at the same time" block** with two places for blocks, ⊕ for a third, and a choice
    at its top: **wait for all** or **until the first one finishes**. The program goes on below it
    when they are done. Reads top to bottom like the rest of the program; one block to learn.
  - B. More than one "when the program starts": each stack runs at the same time (Scratch's
    way). Harder to read: which stack does what, and when does the program end?
  - C. Event blocks, run beside the program until it ends: "when the colour sensor sees red",
    "when button A is pressed" (the controller blocks have waited for these, ADR 0012).
- **D2. Which programs change.** _Recommended: only those that use a Tasks block._
  - Such a program's Python becomes `async def main()`, `await` before every move, wait, beep and
    sensor read, and `run_task(main())` inside the usual `try/finally`. Its tabs' functions become
    `async def` and are called with `await`.
  - Every other program's Python stays exactly as today, so the Python view does not fill with
    `await` for children who never use the block.
  - Alternative: every program async. Simpler for the generator; noisier for everyone.
- **D3. The same motor in two places at once.** _Recommended: allow it, and say so on the block._
  - The firmware's rule applies: the later command takes over, and the other place goes on with
    its next block (the fourth fact above). The block shows a warning: "motor A is in both: the later one takes
    over".
  - Alternative: an error that stops the program from running.
  - ➡️ **Note of 2026-12-21: a bug fix in what the check counts as moving the robot, not a change
    of D3.** A place whose only drive base block is "set movement speed" no longer counts as
    moving the robot, so "set the speed in one place, drive in the other" is not marked.
    - Why: that block makes `DriveBase.settings()` with keywords, which only stores the default
      speeds and accelerations
      ([`pb_type_drivebase.c#L403-L447`](https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/pybricks/robotics/pb_type_drivebase.c#L403-L447),
      [`drivebase.c#L997-L1035`](https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/lib/pbio/src/drivebase.c#L997-L1035)).
      Unlike `drive()`, it cancels no `await`
      ([`pb_type_drivebase.c#L306-L307`](https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/pybricks/robotics/pb_type_drivebase.c#L306-L307))
      and starts no move. A move reads those values only as it starts: `drive(speed, turn_rate)`
      runs at the speed it is given
      ([`control.c#L716-L724`](https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/lib/pbio/src/control.c#L716-L724)),
      and `straight()` and `turn()` take the default speed when they start
      ([`drivebase.c#L622-L624`](https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/lib/pbio/src/drivebase.c#L622-L624),
      [`control.c#L503-L508`](https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/lib/pbio/src/control.c#L503-L508)).
      So nothing takes over, and the warning's "the later command takes over" was false there.
    - Found on project 2's P2-4, "Lane and gap together" (`cruise-4`), whose own solution has
      that shape: the Blocks page listed it under "Good to know", and the level page put a
      warning mark on its "at the same time" block, telling a child that a right answer was
      wrong.
    - Still marked: two places that drive, turn or stop the robot, a place that sets the speed
      and also drives, and the same motor in two places. Not marked: two places that only set
      the speed (the last one set is in effect, as with a variable both places set).
    - Unchanged: what a place cut short stops (D4), so the Python is the same.
    - Code: `src/lib/blocks/tasks.ts` and `robotName` in `src/lib/blocks/generator-context.ts`;
      tests in `src/lib/blocks/tasks.test.ts` and `src/lib/learn/levels.test.ts` (no solution is
      marked but 14-6 and 14-8, whose claw motor really is in both places).
  - ➡️ **2026-12-21, later the same day: wording softened, and levels 14-6 and 14-8 explain the
    mark** (the maintainer's choice, 2026-12-21: option (a), not an exemption for places that take
    turns by a signal).
    - The note no longer reads as an error. Now: "Motor E is used in two places at the same time.
      If two places command it at once, the later command takes over. That is fine when the places
      take turns, for example when one waits for a signal from the other." For the drive base it
      starts "The robot is driven in two places at the same time." Before: "… is in two places at
      the same time: the later command takes over, and the other place goes on with its next
      block." It follows the blocks' language, with its Thai in `src/lib/blocks/texts/th.json`.
    - 14-6 (the delivery waits for the "ready" signal) and 14-8 (no signal: the claw is open
      before the robot closes it on the parcel) say in their story, in English and Thai, that
      "at the same time" will warn about motor E and why that is fine there.
      `src/lib/learn/levels.test.ts` checks that a level whose own solution is marked says so in
      its story.
    - The mark's bubble wraps the note at 40 characters a line (`src/lib/blocks/editor.ts`):
      Blockly's warning bubble draws each line as it is, so the longer note would have run past
      the edge of a Learn level's blocks. (First 60, which still cut the English off on a phone,
      390 px wide; 40 since the same day.)
    - ➡️ Later the same day, after the maintainer read the Thai on a phone: the bubble's lines
      are spaced for Thai, its Thai is in a normal weight, and "in two places" is a sentence of
      its own, so the Thai reads ในสองช่อง, not "ใน สอง ช่อง" (ADR 0029, "Thai in the blocks'
      small text (2026-12-21)").
    - The check is unchanged: places that take turns are still marked, since the generator cannot
      tell taking turns from a clash.
  - ➡️ **Note of 2026-12-26 (on a branch, waits for the maintainer): a motor that a place only
    reads no longer counts.** The same bug as 2026-12-21's, for motors by port and set-up motors.
    - Why: "motor A position" only asks the motor (`Motor.angle()`,
      [`pb_type_motor.c#L491`](https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/pybricks/common/pb_type_motor.c#L491)),
      and "set motor A speed" only sets the variable its next move starts with, so nothing can take
      over. Yet "one place runs the motor until it stalls, the other watches how far it has gone"
      was marked, and that is the natural way to write a second ending.
    - Still marked: two places that command the same motor. Unchanged: what a place cut short stops
      (D4), so the Python is the same.
- **D4. "Until the first one finishes": what happens to the others.** _Recommended: their motors
  stop._
  - The firmware coasts a motor whose move was cancelled, but leaves running a motor that was only
    started (the third fact above). MatPilot stops the motors each place used when it is cut short, so the
    child sees one rule: what stops, stops.
  - ➡️ **Note of 2026-12-23: a bug fix in which motors a place used, not a change of D4.** A place
    cut short now also stops the motors that the blocks of your own it calls command.
    - Why: step 15b counted only the place's own blocks, and said so ([below](#step-15b-as-built-2026-12-07)).
      A place that calls a block of your own holding "start moving" got no stop, so the robot drove
      on after the cut (a review's finding of 2026-12-22). On the mat, in the 2 seconds after the
      cut: 390 mm before, 0 mm now, the same as with "start moving" in the place itself.
    - Which: every block of your own the place calls, those they call in their turn, in any tab,
      each looked at once, so one that calls itself is fine; inside a "when" block and inside
      another block of your own alike. The drive base, motors by port and "set up" motors.
    - Not more than that, since another place, a "when" block or the program may be using a motor:
      a place still stops no motor that nothing in it uses, the place that finished stops nothing,
      and a block of your own that only reads a motor or the robot (a position, "the robot is
      stuck") or only sets a speed stops nothing.
    - Unchanged: what the place's own blocks stop (one that only sets the movement speed still
      stops the robot, D3's note of 2026-12-21), and D3's "in two places" note, which still counts
      only the places' own blocks.
    - Only such programs' Python changes: the stops are in the place's `except GeneratorExit:`, as
      before, which the reader leaves out when it turns the Python back into blocks.
    - Code: `movesOfCalls` in `src/lib/blocks/generator-context.ts` and `src/lib/blocks/tasks.ts`;
      a program whose places need it is generated twice, since what a block of your own moves is
      known once every tab is made. Tests: `src/lib/blocks/tasks-functions.test.ts`. On the hub:
      [compatibility.md](../compatibility.md) check 83, open.
- **D5. Which firmware.** _Recommended: v4.1.3, the baseline._ The generator writes
  `async def` and `await` itself and does not use v4.2's `maybe_async`, which is in a beta.
- **D6. How it is checked before anyone uses it.** _Recommended: all of these._
  - The simulation runs tasks by the same rules (the facts above) on its virtual clock, so a run on the
    mat and the 3D view show both things moving at once.
  - Every Tasks block compiles with the real compiler in the tests, reads back from Python
    (ADR 0014), and has its entry in Every block.
  - Hardware checks for the maintainer: the drive-and-claw example, "until the first one
    finishes", the same motor in both places, and Stop in the middle.

## Steps

| Step | What                                                                                                                                                                                                  | Size   |
| ---- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| 15a  | The simulation's `run_task`, `multitask` and awaitable moves, with tests that copy the firmware's own (`motor_cancel.py`, `basic.py`). ➡️ Built 2026-12-06, see the status                            | large  |
| 15b  | The generator's async mode (D2), the "at the same time" block (D1 A), its Python reader, Every block, the Docs. ➡️ Built 2026-12-07, [below](#step-15b-as-built-2026-12-07)                           | large  |
| 15c  | Event blocks (D1 C): sensor, hub button, controller button. ➡️ Built 2026-12-07, [below](#step-15c-as-built-2026-12-07)                                                                               | medium |
| 15d  | Learn unit 14, "Two things at once": the seven levels [below](#lessons-unit-14-two-things-at-once-planned-2026-12-07), planned 2026-12-07. ➡️ Built 2026-12-07, [below](#unit-14-as-built-2026-12-07) | medium |

## Lessons: unit 14, "Two things at once" (planned 2026-12-07)

The maintainer asked on 2026-12-07 for lessons from this, "เพราะมันเป็นแนวคิดเชิงพาราเรีบล
โปรแกรมมิ่ง" ("because it is a parallel-programming idea"). Two robots working together, which
the maintainer asked for in the same message, is [ADR 0026](0026-two-robots.md), whose unit 15
follows this one.

Each level teaches one idea of parallel programming with an everyday example. The levels assume
D1 A (the "at the same time" block with "wait for all" and "until the first one finishes") and
D3 (the same motor in two places is allowed, with a warning on the block).

| Level                            | Kind      | What the robot does                                                                                                     | The idea                                                                          | Like                                      |
| -------------------------------- | --------- | ----------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- | ----------------------------------------- |
| 14-1 Drive and open              | build     | Drives to a parcel while its claw opens. The time limit is met only when both happen at once.                           | Two things at once save time.                                                     | Rice cooking while you cut the vegetables |
| 14-2 Which is faster?            | predict   | Two programs: open, then drive; and both at once. How long does the second take?                                        | The whole takes as long as its longest part.                                      | Waiting for the slower of two friends     |
| 14-3 Blink while you drive       | build     | The light blinks for ever while the robot drives; "until the first one finishes" ends the blinking when the drive ends. | A part that never ends needs another to end it.                                   | Music that stops when you arrive          |
| 14-4 Red, or two seconds         | build     | Drive until red, but give up after 2 s: the colour and the clock race.                                                  | A time limit (a timeout).                                                         | Waiting for a bus, then walking           |
| 14-5 Two hands on one motor      | fix       | Both parts move the claw's motor; the later command takes over, and the claw ends the wrong way.                        | Something shared: the later command wins (a race).                                | Two people steering one bike              |
| 14-6 Ready, then fast            | build     | One part opens the claw and then sets "ready"; the other drives slowly until "ready", then fast.                        | A shared variable as a signal between the parts; unit 15 sends it between robots. | A traffic light                           |
| 14-7 Bonus: beat the clock again | challenge | Unit 13's table (13-12) with a stricter limit, met only when the claw moves while the robot drives.                     | Two things at once in a WRO-style run.                                            |                                           |

- The run's review shows each part as a bar on a timeline under the mat, as the Tasks mockup
  does, so "the longest part" can be seen.
- Every level has a solution, checked by `levels.test.ts` as today; 14-4 has versions of its mat
  (the red line near and far), with a blind program.
- The simulation side is built (15a); ~~the levels wait for D1 to D6 and step 15b~~ ➡️ D1 to D6
  were accepted on 2026-12-07, and step 15b was built the same day: the levels are next (15d).

## Unit 14, as built (2026-12-07)

`src/lib/learn/units/together.ts`. The plan above held, with these changes, each found by running
the levels in the simulation:

- **14-1 Drive and open** starts with the claw shut by position ("motor E go to position -70°")
  and turning slowly (10 %): closing a claw on nothing ("until it stalls") never ends, since
  the fingers press on nothing. Opening while driving takes 5.7 s, opening then driving 6.4 s:
  the limit is 6 s.
- **14-2 Which is faster?** (➡️ renamed **Wait for the slower one** the same day, after a wording review: it asks no question of speed) asks where the robot is when the run stops at 3 s: after 1 s of
  driving (A, as if the places ran one after the other), the program's answer (B: 1 s, a stop
  until the 2-second place is done, then 1 s more), or 3 s of driving (C, as if the block ended
  with its first place). Each wrong idea lands in its own zone.
- **14-3 Blink while you drive** and **14-4 Red, or two seconds** as planned; 14-4's line is near
  on one version and too far to reach in 2 s on the other.
- **14-5 Two hands on one motor**: the second place opens the claw 0.2 s after the first starts
  closing it, so the claw never holds the parcel; the block shows its "Good to know" warning.
- **14-6 became "Ready, then go"**: driving fast with a shut claw did not knock the parcel away in
  the simulation, so "creep, then fast" taught nothing checkable. Now one place opens the claw,
  sets `ready` to 1 and sings a 2-second song; the other waits until `ready` is 1 and delivers.
  The song and the delivery overlap only with the signal: 6.4 s, against 8.4 s one after the
  other; the limit is 7 s, and the goals ask for "wait until".
- **14-7 Bonus: Beat the clock again** (➡️ renamed **Bonus: Against the clock again** the same day, after unit 13's "Against the clock"): Three stops (13-12) with the claw opened while the robot
  backs away: 21.0 s, against 21.8 s; the limit is 21.4 s. It keeps 13-12's score sheet.
- **Two goals** were added: the program ends by itself (14-3), and the hub's light changes at least
  a number of times (14-3). Made levels may use them, and may offer "at the same time" and the
  light (ADR 0023 D18).
- **Each time limit is tested**: a level's `naive` program, what a child might try first (the jobs
  one after another, or "wait for all" round a part that never ends), must fail.
- ~~Not built: the run's review showing each place as a bar on a timeline.~~ ➡️ Built the same
  day: see "The run's timeline" below. The goals and the time
  on the result say whether the parts overlapped; ~~the bars are left for later~~.
- ➡️ Since 2026-12-12 the unit also has two harder Bonus levels, 14-8 and 14-9
  ([ADR 0022](0022-learn-course.md), PR #224).

## Step 15b, as built (2026-12-07)

- **The block** (`src/lib/blocks/tasks.ts`): "at the same time, [wait for all | until the first
  one finishes]", with places "do" and "and"; ⊕ adds a place, up to four, and ⊖ removes the
  last, keeping its blocks loose; Undo takes either back. It is in Control and in
  Advanced › Flow. Each place is a function `part_1`, `part_2`, … defined just before
  `await multitask(part_1(), part_2())`, with `race=True` for "until the first one finishes".
- **D4 as built**: a place cut short catches `GeneratorExit`, stops the motors its own blocks used
  (the drive base, motors by port, set-up motors), and ends. ~~Motors used inside a block of your
  own that the place calls are not counted;~~ the program's `finally` still stops every motor when
  it ends. ➡️ Since 2026-12-23 those a called block of your own commands are stopped too
  ([D4's note](#decisions)).
- **D3 as built**: the same motor (or the drive base) in two places is a warning, not a problem:
  the block is marked, and the Blocks page lists it under "Good to know". The program runs.
  ➡️ Since 2026-12-21 a place that only sets the movement speed does not count as moving the
  robot, and the warning says that places taking turns are fine ([D3's notes](#decisions)).
- **D2 as built** (`src/lib/blocks/async-python.ts`): a program runs with `run_task` when it uses
  the block, or when the page asks (`GenerateOptions.runTask`, for a robot in a team, ADR 0026
  D4). Then:
  - main's program becomes `async def main()`, run by `run_task(main())` inside the usual
    `try/finally`; it says `global` only for the names it sets;
  - every call the firmware makes awaitable gets `await` (the list, each cited, is in the
    module's header); a move with `wait=False` does not, since it gives back `None`;
  - a helper or block of your own that awaits something, calls one that does, or has a `while`
    loop becomes `async def`, and calls to it are awaited;
  - a `while` loop whose body might not give the other places a turn (no wait, move or sound
    among the lines it always runs) gets `await wait(0)` as its first line: a sensor read with
    fresh data does not give one (the facts above). Without it, "repeat until ready" in one
    place would keep the other from running on the hub. The reader leaves that line out, so a
    "wait 0 seconds" block typed first in such a loop is read back as nothing.
  - A program without the block keeps exactly the Python it had.
- **The reader** reads `await x` as `x`, `async def main()` and `run_task(main())` as the program,
  and the places with `multitask` back into the block.
- **Checked**: every toolbox block, in a program that runs with `run_task` and in both modes of
  the block, compiles with the real compiler, runs on the mat and reads back to the same Python;
  following a line with two sensors stops at the crossing line with `run_task` as without; on the
  mat, driving 300 mm while motor C turns two rotations takes under 80 % of doing them one after
  the other, and "until the first one finishes" ends an endless place when the drive ends.
- Not yet: ~~event blocks (15c)~~ ➡️ built the same day, [below](#step-15c-as-built-2026-12-07);
  the hardware checks of D6 on the maintainer's hub ([compatibility.md](../compatibility.md)
  checks 34 to 37).

## The run's timeline, as built (2026-12-07)

The plan above said the run's review shows each part as a bar on a timeline under the mat. The
maintainer chose it from the agent's suggestions for work without the robot ("ทำตามแนะนำ").

- The simulation notes each `multitask` the program runs: when it began, and when each part
  finished or was stopped (`src/lib/sim/pybricks.ts`, `TaskGroup` in `src/lib/sim/runner.ts`, the
  first 12 of a run). Nothing changes in the program's Python, on the mat or on the hub.
- The level page shows them under the 3D view (`src/components/learn/RunTimeline.tsx`, the words
  from `src/lib/sim/timeline.ts`): "at the same time" as "place 1", "place 2"…, a program with
  "when" blocks as "the program" and "“when” block 1"…; a stopped part is striped and says when it
  stopped, and a line follows the replay. The first three groups show, then "and N more".
- Checked: on the mat, "wait for all" with 1 s and 2 s places gives bars of 1 s and 2 s;
  "until the first one finishes" stops the forever place when the other ends; a "when" block is
  stopped when the program ends.
- ➡️ Since 2026-12-12, Step by step marks each step on its part's bar
  ([ADR 0028](0028-step-through-a-run.md), 18e, PR #223).

## Step 15c, as built (2026-12-07)

D1 said "A first, then C"; the maintainer asked for C after trying A's lessons were planned: "อยาก
ได้ ทำต่อได้เลย" ("I want it, go ahead"). The choices below were the agent's, following D1 to D6;
each can change after the maintainer tries it.

- **One block, any question** (`src/lib/blocks/events.ts`): "when ⟨…⟩", a hat like "when the
  program starts", with a place for any true-or-false block. One block covers the sensor, the hub
  button and the controller button, and a child uses the questions already learnt (unit 4). The
  toolbox offers it ready-made: in Control with "hub button left is pressed", in Conditions with
  "colour sensor sees red" and "distance closer than 100 mm", and in Controller (with a rumble
  under "Y is pressed"); in Advanced › Flow for the detailed blocks.
- **When it runs**: each time the question becomes true, the blocks under it run while the
  program goes on; then it waits until the question is false again. So it counts a red line once,
  however long the sensor sees red (Scratch's "when … >" hat does the same). If the question
  becomes true again while its blocks still run, that time is missed: the blocks finish first.
- **Until the program ends** (D1 C): the program and its "when" blocks run with
  `run_task(multitask(main(), when_1(), …, race=True))`. `main()` is the first task, so when it
  ends, the "when" blocks are cancelled and the `finally` stops every motor, as in every program.
  A "when" block never ends by itself, so it cannot end the program early. The firmware facts
  (`run_task` runs any iterable; `multitask` gives one; race cancels the others) are cited in the
  module's header at v4.1.3.
- **The Python**: each block is `async def when_1():` after `main()`, with
  `while True:`, `while not question: await wait(10)`, its blocks, and
  `while question: await wait(10)`. Its waiting loops always give the program a turn, so the
  `await wait(0)` of D2 is never needed there. A "when" block makes the program run with
  `run_task` (D2), like "at the same time"; a program without either keeps its Python.
- **What the page says**: a problem when the block has no question, or is in another tab than
  main; under "Good to know", when nothing is under it, or when the program has no blocks (it
  would end before the "when" blocks get a turn).
- **The reader** reads each `async def` after `main()` of that shape back into a "when" block, in
  its old place on the workspace; a new function becomes a new block, and a deleted one removes
  its block. The line that runs them is made from the blocks, so it is not read.
- **Learn** counts a "when" block and the blocks under it as part of the program
  (`src/lib/learn/program.ts`).
- **Checked**: every toolbox block under a "when" block compiles, runs and reads back to the same
  Python, and so do the toolbox's ready-made ones; on the mat, a robot driving over three red
  stripes runs a "when red" block three times, a "when" block that adds 1 to a variable stops the
  program's drive after the second stripe, and a "when" block that never ends stops with the
  program.
- Hardware checks for the maintainer: [compatibility.md](../compatibility.md) checks 38 and 39.
- ~~Not yet: lessons for it.~~ ➡️ Unit 16, built the same day, [below](#unit-16-as-built-2026-12-07).

## Unit 16, as built (2026-12-07)

Learn unit 16, "When something happens" (`src/lib/learn/units/events.ts`), four levels, each one
idea about events with an everyday example. Not asked for separately: the maintainer asked for the
block, and lessons followed units 14 and 15's way.

| Level                    | Kind    | What the robot does                                                                                  | The idea                                                         |
| ------------------------ | ------- | ---------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| 16-1 Stop at the tape    | build   | Drives its usual route; "when the sensor sees red: stop the program" stops it at a road crew's tape. | React at any moment, whatever the program is doing (a doorbell). |
| 16-2 It drove on!        | fix     | "stop moving" in the "when" block stops the wheels, and the program turns and drives on.             | "stop moving" against "stop the program".                        |
| 16-3 Count the crossings | build   | A "when" block adds 1 to "crossings" at each red crossing; the program drives until it is 3.         | Count what happens, with a variable the program waits for.       |
| 16-4 Wide or thin?       | predict | Counts a wide red mat and a thin line, and stops at 2: where?                                        | Once each time it becomes true, not all the time it is true.     |

- 16-1 and 16-3 have a second version of the mat (the tape round the corner; crossings far apart),
  each with a blind program that the second version catches. Their goals need no "use a when
  block": with the blocks they offer, only a "when" block can look.
- A level gives its "when" stacks in `defines` and `solutionDefines`, beside its blocks of your
  own: both are stacks beside the program.
- A goal zone is painted on the mat, so it ends where the red begins: painted over a stripe, it
  hid it from the sensor (found while building 16-3).
- Made levels can offer the blocks too ([ADR 0023](0023-make-your-own-level.md) D19, file version
  6), so "Make your own version" keeps 16-4's program.
- ➡️ Since 2026-12-12 the unit also has two harder Bonus levels, 16-5 and 16-6
  ([ADR 0022](0022-learn-course.md), PR #224).

## Consequences

- Programs that use the block run their parts at the same time on the hub and on the mat.
- The generator gets a second mode, which every block's Python must work in; the tests run every
  block in both.
- Live values while a program runs (roadmap, "later") becomes possible with the same mode.
