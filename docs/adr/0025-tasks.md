# ADR 0025: Do two things at once (Tasks)

- Status: **Proposed** 2026-12-06. For the maintainer to decide D1 to D6, after trying a
  clickable mockup (an Artifact page sent to the maintainer; it runs the timelines and the
  Python below). Nothing is built.
  - The maintainer chose this from the agent's suggestions for work that needs no robot: "ให้หุ่น
    ทำ 2 อย่างพร้อมกัน (Tasks) เรื่องนี้ก็ดีมากเช่นกัน" ("making the robot do two things at once
    is very good too"), and approved starting it.
  - ➡️ **Step 15a's groundwork built 2026-12-06 (night)**, at the maintainer's choice of
    "Tasks groundwork" for that night's work, before D1 to D6: the simulation runs `run_task` and
    `multitask` by the facts below (`src/lib/sim/pybricks.ts`, `_tasks.py`; tests in
    `src/lib/sim/tasks.test.ts`, several ported from the firmware's own). Nothing a child sees
    changed, and no block uses it yet. It is needed whichever of D1's designs is chosen.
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

## Decisions for the maintainer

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
- **D4. "Until the first one finishes": what happens to the others.** _Recommended: their motors
  stop._
  - The firmware coasts a motor whose move was cancelled, but leaves running a motor that was only
    started (the third fact above). MatPilot stops the motors each place used when it is cut short, so the
    child sees one rule: what stops, stops.
- **D5. Which firmware.** _Recommended: v4.1.3, the baseline._ The generator writes
  `async def` and `await` itself and does not use v4.2's `maybe_async`, which is in a beta.
- **D6. How it is checked before anyone uses it.** _Recommended: all of these._
  - The simulation runs tasks by the same rules (the facts above) on its virtual clock, so a run on the
    mat and the 3D view show both things moving at once.
  - Every Tasks block compiles with the real compiler in the tests, reads back from Python
    (ADR 0014), and has its entry in Every block.
  - Hardware checks for the maintainer: the drive-and-claw example, "until the first one
    finishes", the same motor in both places, and Stop in the middle.

## Steps, if accepted

| Step | What                                                                                                                                                                       | Size   |
| ---- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| 15a  | The simulation's `run_task`, `multitask` and awaitable moves, with tests that copy the firmware's own (`motor_cancel.py`, `basic.py`). ➡️ Built 2026-12-06, see the status | large  |
| 15b  | The generator's async mode (D2), the "at the same time" block (D1 A), its Python reader, Every block, the Docs                                                             | large  |
| 15c  | Event blocks (D1 C): sensor, hub button, controller button                                                                                                                 | medium |
| 15d  | Learn levels that need it (a unit-13 table with a time limit)                                                                                                              | medium |

## Consequences

- Programs that use the block run their parts at the same time on the hub and on the mat.
- The generator gets a second mode, which every block's Python must work in; the tests run every
  block in both.
- Live values while a program runs (roadmap, "later") becomes possible with the same mode.
