# ADR 0036: Debug on the real hub

- Status: **Accepted** 2026-12-18 in its aim, by the maintainer's decision (below): on the Blocks
  page, options A and B together, behind one **Debug** button beside Run. D1 to D11, the
  recommendations it was built on the same day (PR #286), were **confirmed by the maintainer on
  2026-12-19**, D5 (every motor holds still while paused, so a "start moving … wait until" part
  stops at a pause) by name, after they tried Run, Upload and Debug with their robot on the dev
  site and approved the release to matpilot.org. The hardware checks (44 to 55 in
  [compatibility.md](../compatibility.md#finding-the-robots-place-again-milestone-14)) are not
  yet recorded one by one.
- Date: 2026-12-18 (D1 to D11 confirmed 2026-12-19)
- Builds on:
  - [ADR 0028](0028-step-through-a-run.md): the marked copy of a block program, a `_mp_step(n, …)`
    before every block, and its rule (the marked Python less its markers is the plain Python);
  - [ADR 0007](0007-ble-transport-writes.md): one writer, one write at a time, STOP on every exit
    path;
  - [ADR 0009](0009-live-device-values.md): `@` lines on stdout that the page reads and the Monitor
    hides; the user's program always wins over the REPL;
  - [ADR 0025](0025-tasks.md): programs that run with `run_task`.
- Extends ADR 0028, whose "Not proposed" said "stepping the **real** robot (its Python would have
  to change, and the page promises that it runs the Python shown)". That still holds for Run; this
  ADR is the one place where the hub is sent Python other than the Python shown, on purpose, for
  Debug only. A new ADR rather than an amendment (D1).

## Context

The maintainer, 2026-12-18 at about 22:15 (translated from Thai), deciding between options offered
to them: on the Blocks page, add debugging for the real robot, A and B together:

- **A. Watch it run on the real robot:** while the hub runs the program, the page highlights the
  block the hub is on now, and shows the program's variables and the robot's sensor readings
  beside it.
- **B. Step by step on the real robot:** the program stops before each block until the child
  presses Next (a button on the page and, if it can be done safely, a hub button other than the
  stop button), showing the sensor readings and variables at that moment.
- One **Debug** button beside Run; Run itself stays exactly as it is.

What existed: Step by step for the simulation only (ADR 0028). The generator makes, on request, a
marked copy with a numbered `_mp_step(n, globals(), 'count', …)` before every block
(`src/lib/blocks/step-marks.ts`, `steps.ts`), the simulation records each step, and the hub's upload
refuses any file with `_mp_step(` (`src/lib/pybricks/upload.ts`). The hub has no debugger of its
own: Pybricks sends the page only a program's status and its stdout
([protocol section 4](../protocol/pybricks-ble.md#4-events-notifications-from-commandevent)).

## What the hub offers (cited at Pybricks v4.1.3)

All of it is in [protocol section 9](../protocol/pybricks-ble.md#9-debug-on-the-hub-stdin-to-a-running-program-and-its-buttons),
and again beside the code that relies on it (`src/lib/debug/hub-module.ts`). No new command or
event: stdin is WRITE_STDIN, already used for `input()`, and stdout is WRITE_STDOUT.

- **A program can read stdin without waiting:** `pybricks.tools.read_input_byte(last, chr)`. The hub
  empties stdin as a program starts, so the page must wait for the program to speak first. The byte
  3 (Ctrl-C) never reaches the program: it stops it.
- **A program can tell whether it is inside `run_task`'s loop** (`run_task()` with no argument).
  Inside it, `wait()` and a sensor's reading only make something to await, so code that must not
  await (a marker) waits by watching a StopWatch, and cannot read sensors.
- **While Python runs, even a loop that waits like that, the hub's own work goes on**: Bluetooth,
  USB, the motors' control. STOP and the stop button raise SystemExit in the running code.
- **`Motor.hold()` stops a motor and holds it where it is, and stops the drive base that uses it;**
  `Motor.speed()` is the measured speed. Neither waits.
- **`hub.buttons.pressed()`** gives the Prime Hub's buttons pressed now. The centre one is the stop
  button, and the hub sets it back after every program. Making a `PrimeHub` sets the gyro's heading
  to 0.
- **Without a computer, printed text is dropped at once;** with one, `print` waits only while the
  hub's buffer of about two messages is full.
- **A motion that runs for ever reports itself done:** "Infinite maneuvers are always done"
  ([FW lib/pbio/src/control.c#L114-L118](https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/lib/pbio/src/control.c#L114-L118)).
  So a program cannot ask a motor what it was told to do, only how fast it turns (D5).

## Decisions

Each with what was built (recommended) and what else was weighed.

- **D1. A new ADR, not an amendment to ADR 0028.** ADR 0028 is a replay of a run already computed:
  Back is free, nothing waits, nothing is sent to a robot. On the hub the program pauses for real,
  a robot can be moving when it does, the page talks to the program over stdin, and the hub is sent
  Python other than the Python shown. Those need safety rules and hardware checks of their own.
  ADR 0028 gets a pointer here, in its Status and in "Not proposed".
- **D2. The hub gets a debug copy of its own, made from the marked copy, and clearly marked.**
  (`src/lib/debug/copy.ts`)
  - Each `_mp_step(n, …)` becomes `_mp_dbg(n, …)`, with the same arguments; beside the program's
    files goes `_mp_dbg.py`, the helper (`src/lib/debug/hub-module.ts`); where Setup makes the
    devices (main.py, or setup.py in a program of several files) the copy adds the import and
    `_mp_dbg_devices(hub, (motors…), ((port, sensor, kind)…))`. Each added line is a line of its
    own, so **each file less its debug lines is the plain file, byte for byte**, as the marked copy
    less its markers is (`copy.test.ts` holds every toolbox block to it, with and without
    `run_task`, under a "when" block, and in tabs; every file compiles with the real compiler).
  - **What stays refused:** the hub's upload refuses `_mp_step(` always, Debug or not; and it
    refuses `_mp_dbg` (a marker, the import or the module) unless the page sends a debug copy on
    purpose (`compileUpload(files, { hubDebug: true })`, only from the Debug button). So Run sends
    the plain Python shown, as before, and nothing can send the simulation's copy to a hub.
  - Built only when Debug is pressed, from the blocks as they are, and checked to be the program
    shown (the same plain files); `_mp_dbg` and `_mp_dbg_devices` join the generator's reserved
    names, so a variable cannot take them.
  - Rejected: sending the marked copy itself with a `_mp_step` that prints (one copy for both): the
    simulation's guard against its copy reaching a hub would have to go.
- **D3. The hub reports with `@stp` lines** (`src/lib/debug/lines.ts`), which the Monitor hides and
  hands to the debug session, as it does `@xbx` (ADR 0012) and the REPL's `@mpv` (ADR 0009):
  - `@stp hi <steps>`: the copy has started (the step count tells the page it is the copy it sent);
  - `@stp <n> r|p|m [values]`: the program reached step n's block, before it runs: `r` it runs on,
    `p` it is paused there, `m` paused, and the robot was moving, so the pause stopped it;
  - the values are a JSON array of names and values, only those that changed since the last line:
    the variables (a shared one as `setup.score`), a block of your own's inputs, and the sensor
    readings as `#` and the port and reading (`#Cr` reflection, `#Cc` colour, `#Ed` distance, `#Ff`
    force). A value that is not a number, text, true, false or None goes as its `repr`, short.
  - The program's own prints are untouched and still reach the Monitor.
- **D4. The page's commands go as stdin, one letter each**, through `HubConnection.writeStdin`
  (the only writer, one write at a time; no change to `hub-connection.ts` was needed):
  - `n`: pause before the next block (Next while paused, Pause while it runs on, and the answer to
    `@stp hi`, so a debug run starts paused before its first block, as B asks);
  - `c`: run on without pausing (Continue: A, watching it run);
  - **the handshake:** the copy says `@stp hi` at its first block and waits at most 500 ms for a
    command, then runs on. The hub empties stdin as a program starts, so nothing can be sent
    earlier; and a copy started without the page (below) is never stuck.
  - The Monitor's input box is off during a debug run: the helper reads the last byte waiting, and
    typed text could hide a command.
  - Stop is not a command: it is the hub's STOP, as for any program (ADR 0007), and it stops the
    program at once, paused or not: SystemExit goes through the helper (it never catches it) to the
    program's `finally`, which stops every motor (hub code rule 1).
- **D5. While paused, every motor holds still; the robot does not keep driving.** At a pause the
  helper calls `hold()` on every motor the program made (the drive base stops with its motors), and
  the bar says so: "Paused: every motor stops and holds still until you press Next or Continue."
  - Hold rather than stop: `stop()` lets a motor turn freely, so a closed claw would open and a
    raised arm drop while a child reads the screen.
  - **The cost, said on the screen:** a motion that was still going when the pause began does not
    start again. The helper measures each motor's speed before holding it; when one was turning
    (faster than 20°/s) the line says `m` and the bar says: "The robot was moving, so it stopped for
    this pause. A block that set it moving does not start it again: to watch the robot keep moving,
    press Continue before that block." So "start moving, wait until the colour sensor sees black,
    stop moving", stepped block by block, stops at the "wait until" and waits there; with Continue
    pressed before "start moving" it runs as it should.
  - Rejected: letting the robot drive on while paused (a robot driving off the table while a child
    reads the screen); stopping only when the robot is still (a motion just started measures 0, so
    the pause right after "start moving" would hold it anyway); restarting the motion afterwards (a
    program cannot ask a motor what it was told: a motion for ever reports itself done, and a
    measured speed cannot tell "run for ever" from "go to 90°", so a restart could run a motor for
    ever). If wanted later, the generator could note each "keeps running" block's command in the
    debug copy and give it again on Next (a step of its own, D11).
- **D6. The hub's right button is Next too, while paused only.** Pressed and let go, the program
  goes on one block and pauses again; the helper waits for the button to be let go first, so the
  program never sees that press. Running on, the button is the program's own. The centre button
  stays the stop button: the helper never calls `set_stop_button`. The helper uses the program's
  `hub` when it makes one, and otherwise makes one at its first marker, before the first block has
  run, because making a hub sets the gyro's heading to 0.
- **D7. Sensor readings: what the hub can read cheaply, from the devices the program makes.**
  - A colour sensor's reflection and colour (one mode, the one it starts in), a distance sensor's
    distance, a touch sensor's force: read at every pause, and at most every 100 ms while it runs
    on. The robot profile says where they are; the program's own devices say what exists, so the
    copy never makes a device the program does not.
  - A sensor the program also reads in another mode (a colour sensor's `ambient()` or its lights, a
    distance sensor's `presence()` or lights) is left out, and the bar says which: reading it would
    switch its mode back and forth.
  - None in a program that runs with `run_task`: a reading there is something to await, and a
    marker must not await (ADR 0028, section 2: awaiting would give the other parts a turn and
    change their order). The bar says so; the variables are still shown.
- **D8. "At the same time", "when" blocks and blocks of your own.** Every block of every part and
  tab has its step. A pause stops every part at once (the helper never awaits, so no other part
  gets a turn), and Next goes to the next block that runs, in whichever part. One block lights up:
  the one the hub reached last; with several parts the light moves between them as the hub does
  (ADR 0028 D5 A), and the bar says so. Rejected for now: a light for each part (ADR 0028 D5 B),
  since the hub does not report when a part ends, so an ended part's light would stay.
- **D9. The page.** (`src/components/blocks/DebugBar.tsx`, `BlocksApp.tsx`, `src/lib/debug/session.ts`)
  - **Debug** (a beetle from `Icon.tsx`) beside Run, enabled when Run is (connected, nothing
    running, no problems or port warnings, not editing Python), and greyed while a program runs.
    Like Run, it first asks which robot the program is for when the program has none and the
    Robots page has some ([ADR 0016](0016-robots-and-mats.md)'s amendment of 2026-12-18): it sends
    the program to the hub too.
  - The bar under the device bar: where the program is ("Paused before: move forward for 200 mm", "Running:
    …", "Running without pausing: …", how it ended, the last block reached, an error's message);
    **Next** (Pause while it runs on), **Continue**, **Stop** (Close once ended); the values; and
    what to know: a debug run is a little slower, the hub's right button, the parts, the sensors
    left out. In English and Thai; at a phone's width it stacks.
  - The block lights up as in ADR 0028: amber, scrolled into view and its tab opened, while paused
    or once ended; sky blue, where it is, while it runs on, moved at most every 150 ms; "×n" on a
    block reached more than once. The Python view marks its line. The blocks are locked while the
    debug run goes; the bar goes away with Close, a Run, or a change to the blocks.
- **D10. The slow-down, measured and said.** A block's report is about the work of 20 simple Python
  lines and one short print: measured on this server in MicroPython's WebAssembly build, a marker
  that reports two changed variables took about 64 µs against about 3 µs for `count = count + 1`
  (40,000 markers; the hub's own figure is check 51). A block that moves the robot takes hundreds of
  milliseconds, so it is not slowed; a fast loop, such as following a line, is: each block adds its
  report, and a print waits when Bluetooth cannot keep up. Each line is kept short (a step's number;
  only values that changed; sensors at most ten times a second). The bar says: "A debug run is a
  little slower: the hub tells the page about every block. Moves are not slowed; a fast loop, such
  as following a line, is."
- **D11. What the hub keeps afterwards.** Like any program, the debug copy is written to the hub's
  selected slot (ADR 0009, Context), and stays there until the next Run or Upload. Started later
  from the hub's button, without the page, it says hello to no one (the text is dropped), waits half
  a second, and runs as the plain program, its reports dropped too. **Upload** (beside Run since
  2026-12-18, PR #283) puts the plain program back without starting it. Recommended later (23d):
  the page doing that by itself after a debug run.

➡️ **Names, 2026-12-29:** the hub reports a value by its Python name, and the values card shows the
name the child gave it: “ระยะ”, not `_E0_B8_A3…`; “my speed”, not `my_speed`. The names never go to
the hub: the page keeps them with the copy's step table (`StepBlock.names`,
`src/lib/blocks/names-shown.ts`), and nothing the hub is sent has changed. When two tabs each have a
variable Python calls the same, the card says whose value it has now: “count (tab arm)”. It stays one
row, as the helper reports a value only when it differs from the last one of that name.

## Steps

| Step | What                                                                                                                                                                                                                                                                                                                                  | Status                 |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------- |
| 23a  | The debug copy and its helper (D2, D3, D5 to D7), the `@stp` lines, the session and its commands (D4), the upload's guard. Tests: every toolbox block's copy (the rule, every file compiles), the helper run in MicroPython with a scripted page and fakes for the hub, the lines, the session, and a debug run over the fake USB hub | built 2026-12-18       |
| 23b  | The page (D8, D9): Debug, the bar, the light, the Python line, English and Thai, the Docs' Blocks page; `scripts/e2e/blocks_debug.py` with a fake hub in the browser                                                                                                                                                                  | built 2026-12-18       |
| 23c  | Checks 44 to 55 on a SPIKE Prime hub, over Bluetooth and USB, including the slow-down's own figure (check 51)                                                                                                                                                                                                                         | the maintainer's       |
| 23d  | Optional, after 23c: the plain program put back after a debug run (D11); a "keeps running" motion given again on Next (D5); sensors in a program with `run_task`, read by a task of their own                                                                                                                                         | if the maintainer asks |

## Consequences

- A child can watch the real robot run block by block, or stop it before each block, and see the
  values the program and its sensors have there, with Next on the page or on the hub.
- The hub runs Python that is not the Python shown, but only from Debug, only as the debug copy,
  and only with lines that, taken out, give the Python shown exactly; Run is unchanged.
- Every new block keeps two rules: the marked copy's (ADR 0028) and, through it, the debug copy's;
  `copy.test.ts` checks every toolbox block, as `steps.test.ts` does.
- The helper relies on Pybricks facts that a firmware update could change (`read_input_byte`,
  `run_task()`, the stdin flush, the right button): each is cited, and the hardware checks are run
  again when the baseline moves.
- Paused robots stop: a stepped program whose robot must keep moving across blocks behaves
  differently from a run (D5), and the page says so when it happens.
