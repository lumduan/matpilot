# ADR 0026: Two robots on one mat

- Status: **Accepted** 2026-12-07, D1 to D8 as recommended. ~~Proposed the same day, for the
  maintainer to decide D1 to D8 after trying a clickable mockup (an Artifact page sent to the
  maintainer; it plays back runs made by the experiment below).~~
  - ➡️ **Accepted 2026-12-07.** To "two real robots need a second Pybricks hub", the maintainer
    answered "ทำให้ sim ก่อนได้ ยังไม่ต้องใช้หุ่นจริง และทำเป็น lesson ก่อนได้ เพราะตอนนี้ผมมีแค่ brick
    ของ spikeprime แค่อันเดียว" ("do it in the simulation first, no real robots yet, and make it
    lessons first, because I have only one SPIKE Prime hub now"): D1 and D8. Asked how to go on
    with the other choices, they chose "All as recommended", for this ADR and
    [ADR 0025](0025-tasks.md), built in steps, each still open to change after the mockups are
    tried.
  - ➡️ **Step 16a built 2026-12-07** (PR #180): the research's team runner, on `main`, about six
    times faster (two robots for 60 s on the mat: 1.3 s before, 0.22 s after, on this server), with
    what the page needs from a team's run: each robot's run, the touches, and the messages with
    who heard each and when. Nothing a child sees changed yet; 16c and 16d use it.
    [The section on 16a](#step-16a-the-team-runner-built-2026-12-07) says what changed.
  - ➡️ **Step 16c built 2026-12-07**: the Messages blocks, "send message", "wait until message"
    and "last message", on the Blocks page and in Learn levels, with their channels set by the
    level ([the section on 16c](#step-16c-the-messages-blocks-built-2026-12-07)).
  - ➡️ **Step 16b built 2026-12-07**: the robots of a team share one physics world, so a parcel
    one robot lets go of is the same parcel the other picks up
    ([the section on 16b](#step-16b-one-physics-world-built-2026-12-07)). D6 stays as it was:
    robots that meet stop each other as walls do.
  - ➡️ **Step 16d and unit 15's levels 1 to 5 built 2026-12-07**: a Learn level with two robots
    ("Robot A | Robot B" above the blocks, both robots in the 3D view, goals for each robot and
    "the robots never touch", and which robot waited for a message), and five levels
    ([the section on 16d](#step-16d-and-unit-15s-levels-1-to-5-built-2026-12-07)). ➡️ Levels 6 and
    7 the same day, once 16b was in: unit 15 has all seven. ➡️ Two harder Bonus levels more
    since 2026-12-12, 15-8 and 15-9 ([ADR 0022](0022-learn-course.md), PR #224).
  - The maintainer asked for this plan on 2026-12-07: "หุ่นทำงานสองอย่างพร้อมกัน เรื่องนี้เรา
    สามารถสร้างเป็นบทเรียนได้ด้วย เพราะมันเป็นแนวคิดเชิงพาราเรีบลโปรแกรมมิ่ง หรือแม้แต่ในสนาม
    มีหุ่นสองตัวช่วยทำงาน เรื่องนี้ถ้าทำได้ลองทำดู เพราะในโลกความจริงเค้าอาจต้องเจอสถานการณ์นี้ด้วย"
    ("A robot doing two things at once: we can make lessons of it too, because it is a
    parallel-programming idea. Or even two robots working together on the mat: if it can be done,
    try it, because in the real world they may meet this situation too.")
  - The first half, the lessons for one robot doing two things at once, is planned in
    [ADR 0025](0025-tasks.md) (step 15d, "Lessons"). This ADR is the second half.
  - "Try it": a research prototype runs two robots in the simulation, on the branch
    `research/two-robots` (commit `22ed602`), not merged. What it found is below. ➡️ The
    maintainer asked on 2026-12-07 for the branch to be deleted; its two commits were carried
    into step 16a's branch (PR #180), and the branch was then deleted the same day.
- Date: 2026-12-07
- Builds on:
  - [ADR 0025](0025-tasks.md) (Tasks): a robot in a team runs its program with `run_task`;
  - [ADR 0016](0016-robots-and-mats.md) and [ADR 0020](0020-physics-on-the-mat.md): a run on the
    mat must do what the hubs do;
  - [ADR 0022](0022-learn-course.md) and [ADR 0023](0023-make-your-own-level.md): the Learn
    course, its levels and their goals.

## Context

Robots that work in teams are common outside the classroom: warehouse robots share aisles,
and in robot competitions a team can field more than one robot. Two examples, from their
published rules (not checked for the 2026 season):

- WRO RoboSports Double Tennis: teams compete with two robots
  ([WRO 2024 RoboSports general rules](https://wro-association.org/wp-content/uploads/WRO-2024-RoboSports-Double-Tennis-General-Rules.pdf)).
- RoboCup Junior Soccer: two robots a team
  ([2026 soccer rules](https://robocup-junior.github.io/soccer-rules/master/rules.pdf)).

Two robots also teach the ideas of parallel programming that one robot cannot: each robot runs on
its own, they can only agree by sending messages, a message can be late, and two robots that each
wait for the other first wait forever.

The maintainer has one SPIKE Prime hub, so the simulation is where two robots can happen first. Two real robots need a second hub that has
Pybricks' radio (below).

### How two Pybricks hubs talk

Pybricks hubs send each other small messages over Bluetooth without connecting: one hub
broadcasts on a channel, others observe it. Read from the firmware at the baseline, v4.1.3
(commit `c860b6a00301fb7c6ecd429da11dcb5a6c557c7a`), with its API docs at `pybricks-api` v4.1.1
(`cbc6643`):

| Fact                                                                                                                                                                                                                               | Source                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| It is `from pybricks.messaging import BLERadio`, then `BLERadio(broadcast_channel=None, observe_channels=[])`. Channels are 0 to 255.                                                                                              | [`pb_module_messaging.c#L38-L49`](https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/pybricks/messaging/pb_module_messaging.c#L38-L49), [`pb_type_ble_radio.c#L533-L581`](https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/pybricks/messaging/pb_type_ble_radio.c#L533-L581)                                                                                                                                           |
| The SPIKE Prime hub has it, as do the Essential, Technic, City and Move hubs; the EV3 does not.                                                                                                                                    | [`primehub_f4/mpconfigport.h#L46`](https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/bricks/primehub_f4/mpconfigport.h#L46), [`ev3/mpconfigport.h#L47`](https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/bricks/ev3/mpconfigport.h#L47)                                                                                                                                                                               |
| The older `PrimeHub(broadcast_channel=..., observe_channels=...)` still works, and prints that it has moved to `BLERadio`.                                                                                                         | [`pb_type_ble_radio.c#L583-L591`](https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/pybricks/messaging/pb_type_ble_radio.c#L583-L591), [`pb_type_primehub.c#L69-L77`](https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/pybricks/hubs/pb_type_primehub.c#L69-L77)                                                                                                                                                      |
| `broadcast(data)` sends one value, or a tuple or list of them: `True`, `False`, `int`, `float`, `str`, `bytes`. Encoded, at most 26 bytes; `None` stops broadcasting. Without a broadcast channel it raises `RuntimeError`.        | [`pb_type_ble_radio.c#L40-L41`](https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/pybricks/messaging/pb_type_ble_radio.c#L40-L41), [`#L165-L250`](https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/pybricks/messaging/pb_type_ble_radio.c#L165-L250), [`#L274-L321`](https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/pybricks/messaging/pb_type_ble_radio.c#L274-L321) |
| Inside `run_task`, `broadcast` is something to `await`.                                                                                                                                                                            | [`pb_type_ble_radio.c#L252-L259`](https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/pybricks/messaging/pb_type_ble_radio.c#L252-L259)                                                                                                                                                                                                                                                                                                                               |
| `observe(channel)` returns the last data heard on the channel, in the form it was sent, or `None` when nothing came for 1 s. It returns at once (nothing to await). A channel not given to `observe_channels` raises `ValueError`. | [`pb_type_ble_radio.c#L40`](https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/pybricks/messaging/pb_type_ble_radio.c#L40), [`#L413-L481`](https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/pybricks/messaging/pb_type_ble_radio.c#L413-L481)                                                                                                                                                                          |
| A `BLERadio` with channels to observe starts observing as it is made, which must be before `run_task`.                                                                                                                             | [`pb_type_ble_radio.c#L566-L571`](https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/pybricks/messaging/pb_type_ble_radio.c#L566-L571)                                                                                                                                                                                                                                                                                                                               |
| A broadcasting hub sends its data every 30 ms; an observing hub listens 35 ms of every 70 ms. So a message takes about 30 ms or more to arrive, and can be missed.                                                                 | [`bluetooth_btstack.c#L1240-L1241`](https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/lib/pbio/drv/bluetooth/bluetooth_btstack.c#L1240-L1241), [`#L1260-L1263`](https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/lib/pbio/drv/bluetooth/bluetooth_btstack.c#L1260-L1263)                                                                                                                                              |
| The docs: receiving is more reliable when the hub is not connected to a computer at the same time; when multitasking, only one task can broadcast at a time.                                                                       | [`messaging.py#L76-L79`](https://github.com/pybricks/pybricks-api/blob/cbc6643c4a3dfa4bdd13eaa07bfaf66632634859/src/pybricks/messaging.py#L76-L79), [`#L106-L107`](https://github.com/pybricks/pybricks-api/blob/cbc6643c4a3dfa4bdd13eaa07bfaf66632634859/src/pybricks/messaging.py#L106-L107)                                                                                                                                                                                                                   |

## The experiment (research, not merged)

➡️ This section is the record of the research as it was. Its code reached `main` in step 16a
([below](#step-16a-the-team-runner-built-2026-12-07)), which changed how fast it runs and what
it gives.

Branch `research/two-robots`, commit `22ed602` (➡️ deleted 2026-12-07 at the maintainer's
request; the same commits are in PR #180):

- **`src/lib/sim/team.ts`: the team runner.**
  - Each robot's program runs in its own MicroPython, as each robot has its own hub.
  - A program in a team must hand its work to `run_task`. There, `run_task` hands the task to
    the runner instead of running it.
  - The runner runs every robot's task one round (5 ms) at a time, then moves every robot's clock
    on by the same round. So the robots share one clock, and the run is the same every time.
  - The other robots are solid: they stop a robot as the mat's fixed objects do, and its distance
    sensor sees them.
  - The robots share a radio: a broadcast arrives one advertising interval (30 ms) later, and a
    channel with nothing for 1 s reads `None`.
- **`src/lib/sim/pybricks.ts`: `pybricks.messaging.BLERadio`.** The encoding is ported from the
  firmware byte for byte, with its 26-byte limit and its error messages.
- **`src/lib/sim/runner.ts`: a run in parts** (start, step, result), which a team needs.
  `runProgram` runs the parts in a row, so a run of one robot is as before: every existing test
  still passes (the full suite: 127 files, 1,219 tests with the 9 new ones).

What it showed, in `src/lib/sim/team.test.ts` (9 tests, all pass):

| Test                                                             | Result                                                                                                                                                                                                 |
| ---------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Both drive at once, 300 mm and 600 mm                            | The run takes the longer one's time. The two robots' frames carry the same times.                                                                                                                      |
| A drives, then broadcasts `'ready'`; B waits for it, then drives | B heard it at least 30 ms and under 50 ms after A sent it (35 ms in the mockup's run: 30 ms on the air, and B looks every 10 ms), and had not moved before.                                            |
| Each waits for the other's message first                         | Neither ever moves: a deadlock, until the time limit. With one robot speaking first, both finish.                                                                                                      |
| Head on, each with a distance sensor, stop at 100 mm             | Each sees the other and stops, the same distance from the middle; they never touch.                                                                                                                    |
| Head on, blind                                                   | They meet as solids: "touched robot B", never more than a step's overlap.                                                                                                                              |
| Data                                                             | `(True, False, 5, 300, 70000, 1.5, 'go', b'\x01')` arrives as sent; 25 characters raise "payload limited to 26 bytes" as on the hub; after `broadcast(None)` the last data stays for 1 s, then `None`. |
| A program that does not use `run_task`                           | Stopped with a clear reason: it would move its robot's clock alone.                                                                                                                                    |
| Run twice                                                        | Identical frames.                                                                                                                                                                                      |

How long 60 s on the mat takes to run (this server, two runs each):

| Run                                       | Time          |
| ----------------------------------------- | ------------- |
| One robot, a program without `run_task`   | 57 to 72 ms   |
| One robot, the same moves with `run_task` | 219 to 221 ms |
| One robot through the team runner         | 479 to 505 ms |
| Two robots through the team runner        | 1.7 to 2.1 s  |

Found on the way:

- **MicroPython's WebAssembly port keeps some of its state on `globalThis`**: the interpreter
  its JavaScript side talks to, and its table of JavaScript objects. Each new interpreter replaces
  them, which broke the first robot ("NULL object"). The prototype puts each robot's back while
  it runs (`team.ts`). This depends on the package's own names (`micropython.mjs` 1.29.0-6), so an
  update could break it; the team tests would show it at once. Other ways: both robots in one
  interpreter (each robot's modules kept apart), or a change upstream.
- **Every program in a team needs `run_task`.** A program that waits outside it (a plain
  `robot.straight(300)`) cannot be paused part way, so it cannot share a clock with another. So
  team programs need the generator's async mode (ADR 0025 step 15b) even when the child used no
  Tasks block.
- **The program's `try`/`finally` runs as it hands over.** `run_task` hands the task over by
  ending the program's first part, so the `finally` around it runs then, at time 0, and the runner
  stops the robot's motors when its task ends. For MatPilot's programs, whose `finally` only
  stops motors, this is the same; other code in a hand-typed `finally` would run early.
- **Speed:** two robots run at about 30 s on the mat per second here. Enough for a level's run;
  too slow for "how sure" (`spread.ts`, many runs), which needs work in 16a. ➡️ Done in 16a:
  about 270 s on the mat per second.

Not tried: parcels that both robots can push (each robot has its own physics world in the
prototype, so each pushes its own copy), the 3D view and the run's review with two robots,
"how sure", and real hubs.

## Step 16a: the team runner (built 2026-12-07)

PR #180. The research's code (`src/lib/sim/team.ts`, the `BLERadio` port in
`src/lib/sim/pybricks.ts`, the run in parts in `src/lib/sim/runner.ts`) is on `main`, with these
changes:

- **Faster, the same run.** How long 60 s on the mat takes, on this server (the speed test in
  `team.test.ts`; times vary by a few tens of ms between runs):

  | Run                                     | The research | 16a    |
  | --------------------------------------- | ------------ | ------ |
  | Two robots through the team runner      | 1311 ms      | 224 ms |
  | One robot through the team runner       | 423 ms       | 91 ms  |
  | One robot, a program with `run_task`    | 182 ms       | 222 ms |
  | One robot, a program without `run_task` | 39 ms        | 49 ms  |

  The single-robot rows are as before, within this server's spread (a CPU profile showed no new
  cost there). What made the team runs faster:
  - A robot whose task waits for a time, a move or a stall takes its turn only in a round where
    that may have happened. Each time a task gives the others a turn, it tells the runner what it
    waits for (`_tasks.wake_on` in `pybricks.ts`); a turn that did more than read (a move, a stop,
    a light, a message) means the robot takes its turn the next round too, because a newer
    command on a motor ends another task's await of it. Any other turn would only find the task
    still waiting. A test runs every situation of unit 15's first levels both ways, and one with
    two tasks on one drive base, and finds the runs identical.
  - The runner switches MicroPython's global tables only when the next robot is another, and
    keeps only the one that changes (the next free index); the robots take their turns A, B,
    then B, A, which halves the switches. Within a round no robot can see what another did until
    the next round, so the order changes nothing.
  - The JavaScript functions the simulated `pybricks` calls are looked up once, not on every
    call; the task's step function is fetched once, not each round.
  - Seeing whether the robot meets an object (and, here, the other robot) first checks whether
    the circles round the two meet (`contactWith` in `src/lib/physics/footprint.ts`); the answer
    is the same.

- **What the page needs** (`runTeam` gives a `TeamResult`):
  - each robot's run as `runProgram` gives one robot's (frames, events, how it ended), for the 3D
    view and the run's review, and when its program ended;
  - `touches`: when two robots began to touch. Pressed together they touch and part every few
    steps, so a touch is a new one only after the frames show them more than 5 mm apart;
  - `messages`: each message broadcast (the same data again is the same message), as Python
    shows it (`'go'`, `('red', 3)`), when, and who first heard it and when: "robot A sent 'go'
    at 2.83 s; robot B heard it 35 ms later";
  - `waitingSince` for each robot still running at the end, listening to the radio in the last
    second, and standing still: from when (0: the whole run), for "robot A waited for a message
    the whole run";
  - `neverTouch(result)`: the goal "the robots never touch" (D6), passed or the first touch.
- **A loop that never waits** inside a team robot's task (`while radio.observe(1) != 'go':
pass`) would never let the round end, because time moves only between rounds. After 1000 reads
  in one round the robot stops, with the reason "a loop that never waits, in a team of robots";
  the others run on. (On a real hub such a loop runs, but its other tasks never get a turn.)
  `observe()` now counts as a read, as every other read does (1 ms on the mat alone).
- Not yet: parcels both robots can push (16b, ➡️ built below), the 3D view and the review with
  two robots (16d, ➡️ built below), "how sure" for a team, and real hubs (16f).

## Step 16b: one physics world (built 2026-12-07)

D7 as built (`src/lib/physics/world.ts`, `src/lib/sim/team.ts`, `src/lib/sim/engine.ts`):

- **One world for the team.** When a team's mat has objects to push, or a robot has moving parts
  (a claw), `runTeam` makes one Rapier world (`PhysicsWorld.shared`) with every parcel once and
  every robot's bodies and moving parts in it. Each robot's simulation runs on its own view of it
  (`view(k)`): it moves its own robot, grips and lets go with its own claw, and sees every parcel
  where it is. The robots must be given the same mat objects (the runner checks).
- **A round in two halves.** A robot alone steps its world in the middle of each 5 ms step: it
  moves, says where it is, the world moves on, then it sees what it pushed and what its claw
  holds. A team's round now does the same for all robots at once: each robot's first half
  (`Simulation.beginStep`), the world's one step (`stepAll`), then each robot's second half. So a
  robot in a team pushes, grips and lets go at the same moments as alone: a test runs the same
  claw program both ways and gets the same contacts at the same times, and the parcel left within
  a millimetre of the same place. (A first try, stepping the world after both robots' whole steps,
  read the objects one step late, and the claw took hold of a parcel again just after letting it
  go.)
- **Who pushed it.** Every parcel moves in one world, so each robot's run would say it pushed a
  parcel the other robot moved. A parcel's push counts for the robot nearest it when it first
  moved more than 2 mm.
- **D6 stays: robots stop each other as walls do.** Rapier does not make two kinematic bodies push
  each other, and the robots are kinematic (they go where their wheels take them, ADR 0020 D7):
  robots pushing each other would need them to be pushed back, which a robot's wheels do not do
  on the mat. So robots that meet are still stopped by each other's outline, in two dimensions,
  and "the robots never touch" (`neverTouch`) is unchanged. A parcel between them meets both: two
  robots driving at one box from both sides each push or are stopped by it, and it stays between
  them.
- **For 16d:** each robot's result's frames carry every parcel's pose (`frames[i].objects`, in
  the order of `result.physics.pushable`): the same parcels in every robot's run, so a page draws
  them once, from robot A's frames. A parcel another robot holds cannot be gripped until it is let
  go. Nothing else in `TeamResult` changed.
- **Speed:** two claw robots for 60 s on the mat in one world took 3.8 to 6.1 s on this server,
  against 5.6 to 6.6 s for the same two robots each in its own world (as 16a ran them), with the
  server busy with other builds (load average about 25): no slower. A robot alone runs exactly as
  before.
- **Checked** (`src/lib/sim/team-physics.test.ts`): a robot in the shared world does what it does
  alone; a hand-over (A carries the block 300 mm and lets it go, B drives up, grips the same block
  and carries it on); the same frames on a second run; two robots pushing one box from both sides;
  and the minute's speed.

## Step 16c: the Messages blocks (built 2026-12-07)

D3 as built (`src/lib/blocks/messages.ts`; the Pybricks facts cited in
`src/lib/blocks/pybricks.ts`):

- **A Messages category**, after Controller, with three blocks:
  - "send message [go]", a word or a number: `radio.broadcast('go')`. The hub keeps sending it
    until the next message, so the other robot can look for it later.
  - "wait until message [go]": `while not radio.observe(RADIO_HEAR_CHANNEL) == 'go':` then
    `wait(10)`, the shape of "wait until" (the reader takes it back as either; the block the tab
    had wins, as for any two blocks that make the same Python).
  - "last message", a round value: `radio.observe(RADIO_HEAR_CHANNEL)`. Before anything comes,
    and a second after the other robot stops sending, it is `None`, as in Pybricks: it equals no
    word and no number, and prints as None. Comparing it with `<` before a message comes would be
    an error on the hub, so Every block says to compare it with `=`.
  - A word longer than 24 bytes is a problem to fix before the program runs: the radio carries at
    most 26 bytes, two of them for one value's marks.
- **Channels: robot A sends on 1 and hears 2; robot B the other way round.** They are Config
  constants (`RADIO_SEND_CHANNEL`, `RADIO_HEAR_CHANNEL`), and the radio is made in Setup, before
  `run_task`, as the firmware requires. A level with two robots passes each robot's channels to the
  generator (`GenerateOptions.radio`, `ROBOT_A_CHANNELS` and `ROBOT_B_CHANNELS`); every other
  program is robot A.
  - **Open:** on the Blocks page every program is robot A, so two real hubs running Blocks-page
    programs would both send on 1 and hear on 2, and not hear each other. A "this robot is B"
    choice for a program (in its meta, beside its robot) belongs with the checks on two real hubs
    (16f), when there is a second hub to try it on.
- **In a program that runs with `run_task`** (every robot's in a team, D4), `broadcast` is
  awaited (`src/lib/blocks/async-python.ts`); `observe` returns at once and is not.
- **On the mat alone** (the Blocks and Mats pages, or a one-robot level) a message goes to nobody
  and "last message" is None, so "wait until message" waits until the run's time is up.
- **Checked** (`src/lib/blocks/messages.test.ts`): the Python of each block, with and without
  `run_task`, compiles with the real compiler; robot B's channels; the word limit; a run alone;
  and two robots generated from blocks with `runTask` and their channels swapped, through the team
  runner: A drives and sends "go", B waits for it and then drives, starting only after it heard
  it. Every block reads back from Python in both modes (the every-block tests).

## Step 16d and unit 15's levels 1 to 5 (built 2026-12-07)

**A Learn level with two robots** (D1, D2, D6):

- A level may have `partner`: robot B, with its own start, program and solution (and the test
  programs). The level's own are robot A's. A goal may name robot B (`robot: 'B'`); one that names
  no robot is robot A's. The goal "the robots never touch" is the team's.
- **The page**: "Robot A | Robot B" above the blocks switches which robot's program the editor
  shows; each is kept in the progress (robot B's under the level's id and `:b`). The Python view
  shows that robot's Python, as its hub runs it: with `run_task` (D4) and its own channels (robot A
  sends on 1 and hears 2, robot B the other way round). Run makes both programs and runs them
  together in one Web Worker (`runTeamOnMat`). The 3D view draws both robots, robot A with a blue
  ring under it and robot B an orange one, standing at their starts before a run.
- **The result** (`checkTeamRun`): each robot's goals checked on its own run ("Robot B stopped in
  the Blue house"), "the robots never touch" from the team's touches ("The robots touched at
  3.8 s. Take turns: one waits for the other's message."), and, for each robot that stood still
  waiting for a message at the end, a note: "Robot A waited for a message the whole run." The
  blocks counted for the stars are both programs'.
- Made levels (ADR 0023) have one robot: a course level with two robots cannot be made your own,
  and a made level's file cannot hold "the robots never touch".
- 🤖 On the real robot hands over the program of the robot the editor shows; two real hubs wait
  for 16f.

**Unit 15's levels 1 to 5**, `src/lib/learn/units/team.ts`, as planned below, with these changes:

- **15-4 One lane**: each robot is 184 mm long and 126 mm wide, and the lane between its two walls
  is 260 mm wide, too narrow to pass. Robot A stops at x 850 so its nose stays 40 mm from robot
  B's, then turns off the road before it sends "clear". Both going at once, they meet in the lane.
- **15-5 Who is home first?** (➡️ renamed **Where will robot A be?** the same day, after a wording review: no robot goes home; its choices are "spot 1" to "spot 3", not A to C, beside robots A and B) asks where robot A is when the run stops at 3 s (a zone, as every
  predict level asks): robot A waits for robot B's "go", sent after 1 s, then drives, so it has
  driven about 2 s. Robot B keeps sending for 2 s after "go": a message sent as a program ends can
  be missed (D5).
- The tests run both robots' solutions through the team runner, as every level's is; 15-3's
  starting programs show both robots waiting the whole run, and 15-4's naive programs show the
  robots touching.

**Levels 6 and 7** (the same day, after 16b), each robot with the claw, the parcels in one
physics world:

- **15-6 Split the work**: two parcels on the street, robot A's for the Blue house above and robot
  B's for the Green house below. Each robot carries its own at the same time, about 5 s, within 8
  s; robot B's parcel's goals name robot B, so one robot doing both does not pass.
- **15-7 Bonus: Tell me the colour**, with a blue and a green card: robot A stands on the card and
  sends its colour as a word, then keeps sending for 3 s (a message sent as a program ends can be
  missed, D5). Robot B drives to its parcel and grips it, by when the message has come, and
  reads "last message" to choose the house. The blind program reads the message but always goes
  up.

## Decisions

➡️ All eight accepted as recommended on 2026-12-07 (the status above). D1 and D8 are the
maintainer's own words: lessons first, in the simulation, before real robots.

- **D1. Where two robots appear first.** _Recommended: Learn levels, a new unit (below)._ Then
  levels made on the page (ADR 0023), and later the Mats page.
- **D2. How the child sees two programs.** _Recommended: A._ The mockup shows both.
  - **A. A switch above the blocks, "Robot A | Robot B"**, each robot its own blocks, as tabs are
    today. Works on a phone.
  - B. Side by side. Shows both at once on a wide screen; too narrow on a laptop with the mat
    open, and on a phone.
- **D3. How robots talk, in blocks.** _Recommended: three blocks, in a new "Messages" group._
  - "send message [go]": a word or a number.
  - "wait until message [go]".
  - "last message" (round), for a level that sends a number, such as a colour seen.
  - Each robot broadcasts on its own channel and listens to the others'; the level sets the
    channels, and the child never sees them.
  - Alternative: Pybricks' channels and tuples as they are. Closer to the Python, harder at first.
- **D4. Every team program uses `run_task`.** _Recommended: yes._ It is the only way the
  simulation can run them together (above), and the same Python runs on the real hubs. The
  Python view shows `async` and `await` for these programs.
- **D5. How late a message is on the mat.** _Recommended: 30 ms, the same every run; "how sure"
  makes it later and drops one now and then._ A program that sends once and stops broadcasting
  at once can be missed on the real hubs, so the pretend runs should show it.
- **D6. Robots that meet.** _Recommended: as built: they stop each other as walls do, and a goal
  "the robots never touch"._ Robots pushing each other would need 16b. ➡️ Kept after 16b: the
  robots are kinematic bodies in the shared world, which do not push each other (the 16b
  section). ➡️ A second goal of the team's came on 2026-12-19, for project 2's levels where
  robot A follows robot B: `keep-gap`, robot A never touches robot B and the gap between their
  outlines is never more than so many millimetres ([ADR 0033](0033-projects-in-learn.md), "As
  built: project 2's levels"). It is checked from the team's run as this goal is; the
  simulation is unchanged. The other robot is solid to a robot's distance sensor, as the
  team's runner already made it.
- **D7. Parcels both robots can touch.** _Recommended: one physics world for all the robots
  (16b), before the levels where both robots handle parcels._ Until then, levels keep each
  parcel for one robot. ➡️ Built 2026-12-07 (the 16b section).
- **D8. Real robots.** _Recommended: the simulation first; the real-robot checks when a second
  Pybricks hub is at hand._ Then the Blocks page sends each robot's program to its own hub, and
  the checks are: how late a message is, at what distance it is lost, and whether it still
  arrives while the computer is connected (the docs warn it is less reliable then).

## Steps

```mermaid
flowchart TD
    T["ADR 0025 D1-D6<br/>the Tasks decisions<br/>ACCEPTED 2026-12-07"] --> B15["15b async generator<br/>and the at-the-same-time block<br/>BUILT 2026-12-07"]
    D["ADR 0026 D1-D8<br/>this ADR's decisions<br/>ACCEPTED 2026-12-07"] --> A["16a team runner<br/>from the research<br/>BUILT 2026-12-07"]
    B15 --> U14["Unit 14 levels<br/>Two things at once<br/>BUILT 2026-12-07"]
    A --> C["16c message blocks<br/>BUILT 2026-12-07"]
    A --> P["16d level page<br/>with two robots<br/>BUILT 2026-12-07"]
    B15 --> C
    B15 --> P
    C --> U15a["Unit 15 levels 1-5<br/>robots and messages<br/>BUILT 2026-12-07"]
    P --> U15a
    D --> W["16b one physics world<br/>for all the robots<br/>BUILT 2026-12-07"]
    W --> U15b["Unit 15 levels 6-7<br/>shared parcels<br/>BUILT 2026-12-07"]
    U15a --> U15b
    H["A second Pybricks hub<br/>the maintainer's"] --> R["16f checks on two real hubs"]
    C --> R

    classDef done     fill:#d4f4dd,stroke:#2d8a4e,color:#1a5c33
    classDef ready    fill:#d6e9ff,stroke:#3b7dd8,color:#1e4d8f
    classDef decision fill:#fde0e0,stroke:#d05555,color:#8f2e2e
    classDef blocked  fill:#f0f0f0,stroke:#888,color:#555
    classDef goal     fill:#ede0fb,stroke:#8a5cd8,color:#4d2e8f
    class T,D,A,B15,C,W,P,U14,U15a,U15b done
    class H decision
    class R blocked
```

| Step | What                                                                                                                                                                                                                                                                                               | Needs                                                                  | Size   |
| ---- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- | ------ |
| 16a  | The team runner, from the research: faster, two robots' frames for the 3D view and the run's review, a team's goals checked. ➡️ Built 2026-12-07 (PR #180, [above](#step-16a-the-team-runner-built-2026-12-07))                                                                                    | D4 (the research had it after 15b; the runner itself does not need it) | large  |
| 16b  | One physics world for every robot (`MovableObjects` takes several robots), so they can hand a parcel over or push each other. ➡️ Built 2026-12-07 (PR #185), [above](#step-16b-one-physics-world-built-2026-12-07); robots still stop each other as walls do (D6)                                  | D7                                                                     | large  |
| 16c  | The message blocks (D3), their Python readers, Every block, the Docs; `BLERadio` cited in `src/lib/blocks/pybricks.ts`. ➡️ Built 2026-12-07 (PR #183), [above](#step-16c-the-messages-blocks-built-2026-12-07)                                                                                     | 16a, ADR 0025 15b                                                      | medium |
| 16d  | A Learn level with two robots: the switch (D2), both in the 3D view, goals for each robot, "the robots never touch", and the reason a run stopped ("both robots waited for a message the whole run") ➡️ Built 2026-12-07 (PR #186), [above](#step-16d-and-unit-15s-levels-1-to-5-built-2026-12-07) | 16a, ADR 0025 15b                                                      | medium |
| 16e  | Unit 15's levels (below), with solutions and blind programs, tested as every level is ➡️ All seven built 2026-12-07 (1 to 5 in PR #186, then 6 and 7 after 16b, #187)                                                                                                                              | 16c, 16d (16b for levels 6-7)                                          | medium |
| 16f  | Checks on two real hubs (D8), recorded in compatibility.md                                                                                                                                                                                                                                         | a second hub, 16c                                                      | small  |

## The lessons: unit 15, "Two robots, one team"

Each level teaches one idea of parallel programming, and each has an everyday example the child
already knows. Unit 14, "Two things at once" (one robot, Tasks), comes first: ADR 0025.

| Level                          | Kind                     | What the robots do                                                                                         | The idea                                                  | Like                                          |
| ------------------------------ | ------------------------ | ---------------------------------------------------------------------------------------------------------- | --------------------------------------------------------- | --------------------------------------------- |
| 15-1 Two jobs                  | build                    | Each robot drives to its own house; the run ends when both are home.                                       | Two programs run at the same time, each on its own robot. | Two cooks in one kitchen                      |
| 15-2 Pass it on                | build                    | A drives to the middle and sends "go"; B waits for "go", then drives to the end.                           | Send a message; wait for it.                              | A relay race's baton                          |
| 15-3 Both waiting              | fix                      | Each robot waits for the other's "go" first: nothing moves. Make one speak first.                          | Deadlock.                                                 | Two people at a door, each saying "after you" |
| 15-4 One lane                  | build                    | One narrow lane between walls. A crosses and sends "clear"; B waits, then crosses. Goal: they never touch. | Take turns for something shared (mutual exclusion).       | A one-lane bridge                             |
| 15-5 Who is home first?        | predict                  | Both start; A stops to send "go" halfway. Which robot reaches its house first?                             | Time in parallel: the longest path decides.               | Two queues at a shop                          |
| 15-6 Split the work            | challenge                | Four parcels, two robots, a time limit one robot alone cannot meet.                                        | Divide the work.                                          | Two people clearing a table                   |
| 15-7 Bonus: tell me the colour | challenge, with versions | A reads a random card and sends its colour as a number; B delivers to that house.                          | Send data, not only a signal.                             | Calling ahead with an order                   |

- The mockup plays 15-1, 15-2, 15-3 and 15-4 (with and without the message) as the experiment
  ran them.
- 15-3 needs the reason on the page, because nothing happening is hard to read: "Robot A waited
  for a message the whole run. So did robot B."
- 15-6 and 15-7 need 16b (parcels both robots can reach). ➡️ 16b built 2026-12-07, and both levels the same day.
- A real-robot guide level (two hubs) only once 16f has passed.

## Consequences

- A level can have two robots, each with its own program, on one clock, the same every run.
- The simulation gains a second way to run: a team, whose programs all use `run_task`.
- The Blocks page gains a Messages group, which also works with one robot and another hub.
- The team runner relies on MicroPython's WebAssembly port's own global names until a better way
  is found (the experiment above).
