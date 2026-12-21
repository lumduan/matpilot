# ADR 0037: The robot's ports from the hub

- Status: **Accepted** 2026-12-19 by the maintainer, as proposed (in their words, "เอาตามที่เสนอ",
  "as proposed"): D1 to D9 as recommended (A each), and the six open points answered as proposed
  ([below](#open-for-the-maintainer)). The ADR was proposed the same day with a clickable mockup,
  which the maintainer asked for before deciding. Steps 24a to 24c follow (the build); 24d, the
  hardware checks, is the maintainer's. ➡️ 24a to 24c built 2026-12-19 (PRs #294 and #297,
  "Built" below) and on production the same day (PR #300); 24d, checks 56 to 66, is still open.
- Date: 2026-12-19 (proposed and accepted)
- Builds on:
  - [ADR 0009](0009-live-device-values.md): the read-only reader pasted into the hub's REPL, its
    `@mpv` lines, the user's program always wins, nothing written to a program slot;
  - [ADR 0016](0016-robots-and-mats.md): the robot profile and its `.matpilot-robot.json`, and its
    amendment of 2026-12-18 (the ports a program uses, always shown);
  - [ADR 0017](0017-lego-part-builder.md): a robot from its LEGO model, the ports picked by the
    child (`src/lib/ldraw/apply-model.ts`);
  - [ADR 0007](0007-ble-transport-writes.md) and [ADR 0018](0018-usb-connection.md): one writer,
    STOP on every exit path, the same commands over Bluetooth and a USB cable.

## Context

**The maintainer's question**, 2026-12-19 (translated from Thai): "After a robot is imported (its
LEGO model) on the Robots page, can we Connect the hub so the Robots page fills in the ports
automatically, to match the devices actually plugged in?"

**What there is today.** The LEGO model dialog (`src/components/robots/ModelDialog.tsx`) finds the
robot's drive wheels and their motors, its other motors and its sensors, and where each one is
(`src/lib/ldraw/robot-from-model.ts`). A model has no ports, so the child picks one for each in the
dialog's **Ports** list, starting from `defaultChoices` (`apply-model.ts`): the robot's own ports
where they match, then free ones in order. For a new robot made from MatPilot's claw robot that is
left wheel A, right wheel B, Motor 1 E, the colour sensors C and D. Nothing checks them against the
real robot on the Robots page.

**Why it matters.** On 2026-12-18 the maintainer's claw robot drove backward on the Blocks page:
its program had no robot, so it drove on MatPilot's default ports, and that robot is wired left B,
right A ([ADR 0016, amendment of 2026-12-18](0016-robots-and-mats.md#amendment-2026-12-18-the-robot-a-program-is-for-after-a-real-robot-drove-backward)).
The same robot is wired Motor 1 D, colour sensors F (left) and E (right): five of its five ports
differ from what the dialog starts with. A child types them from the cables, or guesses. The Blocks
page already compares a program's ports with what the hub sees and holds Run back when one is empty
or holds another kind (`src/lib/blocks/hardware.ts`, PR #56), so a wrong port is caught there, but
only after the robot was made, and only as a warning.

**Measure on the real mat** (`src/components/mats/MeasureLineDialog.tsx`, [ADR 0021](0021-find-the-place-on-the-mat.md))
already connects to the hub from a dialog outside the Blocks page and reads a colour sensor through
the same live values. This ADR does the same on the Robots page.

## What the hub can tell the page (cited at Pybricks v4.1.3)

Every link is at pybricks-micropython v4.1.3, commit `c860b6a00301fb7c6ecd429da11dcb5a6c557c7a`,
or pybricksdev v2.3.2, commit `65210a23f53cc62a4b32c0599eac398aeea0c282`, the commits
[protocol/pybricks-ble.md](../protocol/pybricks-ble.md) uses.

1. **Which kind of device is on each port, A to F: yes.** A LEGO device with a cable tells the hub
   its type when it is plugged in: "The payload is one byte that gives the unique type ID for an
   I/O device" ([lump.h#L182-L191][lump-type]). `PUPDevice(port).info()` returns that id as
   `"id"`, with the device's modes ([pb_type_iodevices_pupdevice.c#L89-L127][pup-info]); on an
   empty port the constructor raises OSError at once (cited in `src/lib/devices/hub-source.ts`).
   The ids MatPilot's robots use ([lump.h#L428-L486][lump-ids]):

   | Type id | Pybricks' name                       | The model's part (`src/lib/ldraw/parts.ts`)  |
   | ------- | ------------------------------------ | -------------------------------------------- |
   | 48      | SPIKE Medium Motor                   | `spike-medium` (54696…)                      |
   | 49      | SPIKE Large Motor                    | `spike-large` (54675…, 69730…)               |
   | 65      | SPIKE Small Motor                    | `spike-small` (68488…)                       |
   | 61      | SPIKE Color Sensor                   | `color` (37308…)                             |
   | 62      | SPIKE Ultrasonic Sensor              | `distance` (37316…)                          |
   | 63      | SPIKE Prime Force Sensor             | `force` (37312…), the blocks' "touch sensor" |
   | 75, 76  | Technic Medium / Large Angular Motor | none: MatPilot knows no LDraw part for them  |

   So the hub tells a medium motor from a large one, and a colour sensor from a distance sensor.
   **Verified on hardware:** live values check 3 ("A and B 'large motor', C 'medium motor', D
   'colour sensor'…") passed on 2026-11-06 (SPIKE Prime, Pybricks v4.0.1, Chrome 156, macOS 27.0.1,
   the maintainer's report: [compatibility.md, Blocks results](../compatibility.md#blocks-results));
   not yet run on v4.1.3.

2. **Which one of two of the same kind: no.** What a device tells the hub as it is plugged in is
   its type id, its modes, its speed and, on Powered Up devices, its firmware and hardware version
   ([lump.h#L182-L301][lump-cmds]), and `info()` gives the id and the modes only. None of these is
   a number of its own for each motor, so the robot's two large motors look the same except for
   the port they are on. Telling them apart needs the child (D4).
3. **A motor's angle while it is turned by hand: yes, read-only.** The reader makes `Motor(port)`
   (cited in `hub-source.ts`), whose setup coasts the motor: "Coast and configure dcmotors"
   ([servo.c#L342-L346][servo-coast]); nothing drives it, so it turns freely by hand. `angle()`
   ([pb_type_motor.c#L223-L230][motor-angle]) reads the motor's own rotation sensor: "Read physical
   angle" ([servo.c#L444-L458][servo-state], through [servo.c#L468-L479][servo-user]). Making the
   motor sets its angle to its absolute position ([pb_type_motor.c#L84][motor-reset]); it does not
   move it. **Verified on hardware:** live values check 4, "Turn motor A by hand: its angle
   changes", passed in the same run of 2026-11-06 (v4.0.1).
4. **A colour sensor's reflection: yes.** `reflection()` ([pb_type_pupdevices_colorsensor.c#L44-L51][color-reflection])
   in the mode `color()` uses too (cited in `hub-source.ts`). Coloured paper under the sensor
   showed its colour and reflection in live values check 4 (2026-11-06, v4.0.1). **A hand held under a sensor of a
   lifted robot is not yet checked** (check 59 below). The distance sensor's `distance()` (2000
   when nothing is in range, [pb_type_pupdevices_ultrasonicsensor.c#L36-L39][distance]) and the
   force sensor's `pressed()` are read too.
5. **Through which path: the reader of ADR 0009, over Bluetooth and over USB.** It runs in the
   REPL, program id 128 ([protocol section 8](../protocol/pybricks-ble.md#8-repl-sessions-live-device-values)),
   so the program in the hub's slot stays there. `HubConnection.runInRepl()` is the same over both
   links: over USB a command is the Bluetooth command in a frame
   ([pybricks-usb.md, section 4](../protocol/pybricks-usb.md#4-messages)). USB check 5 (live values
   over the cable) was reported "tried, works", not itemised, on 2026-11-08 (v4.1.3).

**Two other ways, looked at and not used** (D1):

- **Pybricks' own port view program**, id 129, "detects attached devices, displays sensor values,
  and relays sensor data to host if connected" ([protocol.h#L62-L66][port-view-id]). SPIKE Prime
  has it switched on ([prime_hub_f4/pbsysconfig.h#L5][prime-port-view]), and it runs the module
  `_builtin_port_view.py` ([micropython.c#L384-L388][port-view-run]). At v4.1.3 that module, the
  only file of that name in the firmware's tree, is still a placeholder that prints "Port View
  Placeholder" ([\_builtin_port_view.py#L1-L2][port-view-py]), as ADR 0009 found at v4.0.1.
- **The hub's telemetry**, new in protocol 1.7.0: a command to switch it on
  ([protocol.h#L209-L221][tel-command]), an event the hub sends ([protocol.h#L291-L299][tel-event])
  and a status flag ([protocol.h#L397-L402][tel-flag]). SPIKE Prime has it
  ([pbsysconfig.h#L32][prime-tel]), and for each port it would report what is there: a motor's
  type id, angle and speed, a colour sensor's readings ([port.c#L747-L863][tel-port], in the
  format of [telemetry.h#L30-L53][tel-format]). Not used, for four reasons, each in the source:
  - the event is marked "@since Unreleased. Should not be considered final." ([protocol.h#L291-L299][tel-event]);
  - its format and its code are marked "All rights reserved", a "non-free component"
    ([telemetry.h#L1-L3][tel-licence], [telemetry.c#L1-L3][tel-code]), unlike the rest of Pybricks
    (MIT, as [port.c#L1][pbio-mit]), so its constants cannot be ported with a NOTICE entry as
    MatPilot ports the others;
  - switching it on also stores a setting on the hub so that it starts at every boot
    ([telemetry.c#L183-L195][tel-level]): a write that outlives the session, which ADR 0009's
    reader never makes;
  - the reference tool, pybricksdev v2.3.2, knows no command after WRITE_STDIN (6)
    ([pybricks.py#L59-L136][dev-commands]).

  When Pybricks releases it under a free licence, it could replace the REPL reader for this and
  for live values: a later ADR.

## Decisions

Each with a recommendation and what else was weighed. The mockup shows the recommended ones.
**All nine were accepted as recommended (A) on 2026-12-19**; what else was weighed stays as history.

- **D1. The path: the live values reader in the REPL, unchanged.** _Recommended: A._
  - **A. The reader of ADR 0009 as it is** (`src/lib/devices/hub-source.ts`), through
    `useHubRunner({ liveDevices: true })`, as Measure on the real mat does. Its `@mpv` line already
    gives each port's type id, a motor's angle, a colour sensor's reflection, the distance and the
    force (`src/lib/devices/live.ts`), about six times a second. No new hub code, no new command,
    nothing new to cite in the protocol page; Bluetooth and USB alike.
  - B. A reader of its own that prints the type ids once and ends: one more MicroPython text to
    cite, compile-test and keep in step, and the steps of D4 need the live readings anyway.
  - C. Pybricks' port view (program 129): a placeholder on SPIKE Prime at v4.1.3 (above).
  - D. The hub's telemetry: unreleased, non-free, and it stores a setting (above).
  - E. Uploading a small program that reports the ports: it would replace the robot's program in
    the hub's slot, which ADR 0009 rejected for the same reason.
- **D2. Where: a button in the LEGO model dialog's Ports list.** _Recommended: A._
  - **A. "Fill in from the hub…"** (ให้ฮับบอกพอร์ต…) at the top of the dialog's **Ports** list,
    where the child picks the ports today. It opens a panel in the dialog with its own
    **Connect hub** and **USB** (`ConnectButton`), as Measure on the real mat has. What it finds
    goes into the dialog's lists; **Use these numbers** saves the robot, as today.
  - B. On the Robots page itself, for any robot, a model or not: a robot typed in by hand lists its
    motors and sensors too, with where they are. More useful later; the maintainer asked about the
    model dialog, and one place is enough to try. Left open (question 2).
  - C. On the Blocks page, which already sees the hub: it would change a robot from a program's
    page, and a program keeps its own copy of its robot (ADR 0016, D4). The Blocks page keeps
    warning; it could link here (question 5).
- **D3. What matches what: the kind first, the size as a check.** _Recommended: A._
  - **A.** The model's devices and the hub's ports are put in four classes: motor, colour sensor,
    distance sensor, touch sensor (table above). Within a class:
    - a class with one device in the model and one on the hub matches at once, even when the
      motors' sizes differ (D6 says so);
    - among motors, a size that the model has once and the hub has once matches at once: on the
      claw robot, its one medium motor is the claw's, whatever port it is on;
    - what is left is several of one class: the child tells them apart (D4).
  - B. The exact kind only, size included: a medium motor where the model has a large one would
    come out as "not plugged in" plus "not in the model", when the robot does have a motor there,
    on the wheel the child can turn.
- **D4. Two of the same kind: the child moves one, the page watches.** _Recommended: A._
  - **A. One short step for each device that is not yet clear**, the last one of a class by
    elimination:
    - first, "Lift the robot so its wheels are off the table: put it on a box, or hold it";
    - motors: "Turn the **left** wheel by hand, about a quarter turn" (for a motor that is not a
      wheel: "Turn Motor 1 by hand, gently"). The port whose angle changes by 45° or more, while
      every other port of that class changes by under 15°, is that wheel's;
    - colour sensors: "Hold your hand under the **left** colour sensor, then take it away": the
      port whose reflection changes by 15 points or more, the others by under 5;
    - a distance sensor (if a robot has two): a hand in front, 100 mm or more of change; a touch
      sensor: pressed;
    - each step shows the robot from above with that device marked, says that left is the robot's
      own left (stand behind it, looking where it drives), and shows each candidate port's
      reading live. Only readings after the step starts count (its starting values are the
      baseline), so a wheel turned before does not count;
    - **more than one moved** ("Both wheels turned: the robot rolled. Lift it, then turn only the
      left wheel"): the step starts again; **nothing in 20 seconds**: **Try again**, **It is not
      plugged in** (that device is then "not on the hub", D6), or **Pick by hand** (what was found
      so far goes into the lists, marked, the panel closes, and the child picks the rest);
    - the claw robot needs two steps: the left wheel, then the left colour sensor. Its right wheel,
      right colour sensor and claw follow without a step;
    - **a free check at the end:** on the result list, a row lights up whenever its port moves, so
      turning a wheel or covering a sensor once more shows the child which row it is. A child
      who turned the right wheel when asked for the left sees it there.
    - The thresholds and the 20 seconds are starting values: checks 57 and 59 set them.
  - B. Unplug the left wheel's cable and plug it back: the port that goes empty. It works for every
    kind and nothing moves, but it is slow (the reader looks at an empty port about once a
    second), wears the cables, and a cable plugged back into another port makes the answer wrong.
  - C. The hub turns each motor a little and the child says which moved: the reader would move a
    motor, which ADR 0009 forbids it, with no program to stop it; a claw could close on a finger.
    Rejected.
  - D. A guess, such as "the left wheel is on the earlier letter": right half the time, and never
    to be filled in silently.
  - E. No steps: the child picks the pairs by hand, each list saying what the hub has on each port.
    It is A's way out (**Pick by hand**), not the main way.
- **D5. Which way the wheel turned: not used.** _Recommended: A._
  - **A.** Only which port turned counts. The turned-round motor stays the model's
    (`robot-from-model.ts` works it out from which way each motor's shaft points).
  - B. Ask "turn it forward" and compare the sign of the angle with the model's turned-round motor
    (a `Motor` counts clockwise as positive unless told otherwise, [pb_type_motor.c#L82][motor-dir],
    clockwise as seen looking at the shaft, as `robot-from-model.ts` cites): a child who turns it
    backward would get a wrong warning about a model that is right. Possible later (question 3).
- **D6. Mismatches: said, never filled in silently.** _Recommended: A._
  - **A.** The panel ends on a result list, one row per device of the model, each with its port and
    how it was found: "the only medium motor", "you turned it", "the one left". A row whose port
    changes is highlighted with what it was ("was A"). Then:
    - **in the model, not on the hub** (the parking robot without its distance sensor): the row
      says "Not plugged in", amber, and takes a port the hub sees empty, preferring the one it
      had: "Plug it into C (empty)". A program that uses it is still warned on the Blocks page
      (`hardware.ts`) until it is plugged in;
    - **on the hub, not in the model** (a distance sensor on C that the model lacks): listed under
      "Also plugged in", with "Add it to the model in Studio, or unplug it". It is never added to
      the robot: the model says where a sensor is, and the page cannot;
    - **another size of motor** (a medium motor on the right wheel, where the model has a large
      one): the motor keeps the port the child turned, and the row says, amber, "The hub has a
      medium motor here; the model has a large one". When both drive motors differ the same way,
      one button, **Use medium motors for the speeds**, changes the robot's motor type (it sets
      the robot's speeds, `src/lib/robots/motion.ts`); never by itself;
    - **another kind on the port where a device should be** (a touch sensor on E where the right
      colour sensor was): it is the two cases above at once, and said as both;
    - a device the hub names but MatPilot's robots do not use (a light matrix, a WeDo motor) is
      listed under "Also plugged in", by its name in live values.
  - Nothing in the dialog changes until **Use these ports**; then its lists change, each changed
    row marked "from the hub". Nothing is saved until **Use these numbers**, as today, and
    **Cancel** leaves the robot as it was.
  - B. Fill in what matched and leave the rest unmarked: a child would not see that a device was
    missing until a program stopped on the hub.
- **D7. Saved as the robot's ports: nothing new in the file.** _Recommended: A._
  - **A.** The result is a `ModelChoices` (`apply-model.ts`): the wheels' ports, each other motor's
    port and each sensor's port. `applyModel` puts them in the robot profile as today, and
    `robotRecord` keeps them in this browser and in `.matpilot-robot.json`, whose version stays 2.
    A moving part on the port of a motor whose port changed moves with it (MatPilot's claw robot
    already follows Motor 1's port, `courseClawMoving`; for other models the dialog would do the
    same, a new rule in 24b). Nothing records that the hub filled them in: it is a moment, not a property of the
    robot.
  - B. A `portsCheckedOn: "2026-12-19"` field: a new file version for a fact that is stale as soon
    as a cable moves.
  - **What the Blocks page gains:** nothing to build. A program keeps a copy of its robot and takes
    its ports from it ([ADR 0016](0016-robots-and-mats.md), the amendment of 2026-12-18); after a
    change on the Robots page it says "“{name}” was changed on the Robots page" with **Update**.
    After Update its ports are the hub's, so the ports summary beside the Robot choice and the port
    check before Run (`hardware.ts`) agree with the robot: the wheels drive forward, and Run is not
    held back.
- **D8. Safety: read-only, the robot's program first, and a lost link.** _Recommended: A._
  - **The reader stays read-only** (ADR 0009 D1): it moves no motor and changes no light, sound or
    display. Making a `Motor` coasts it (above), which is what lets the child turn it. The steps add
    nothing on the hub: the page only watches the readings it already gets. Nothing is written to a
    program slot.
  - **The robot's program wins.** While a program runs on the hub (started from its button), the
    reader waits (ADR 0009 D3) and the panel says: "A program is running on the hub. Stop it with
    the hub's centre button, then the ports are read." The panel never stops it itself.
  - **It never runs unattended:** the keep-alive and the reader's own 4-second limit (ADR 0009 D4);
    a hidden page stops it.
  - **A lost link** (Bluetooth off, the cable pulled): the panel says "The hub disconnected" and
    offers **Connect hub** again. After connecting it reads the ports again; the answers of the
    steps already done are kept only when the hub sees the same kinds on the same ports, else the
    steps start again (a cable may have moved).
  - **Closing the panel or the dialog** lets go of the hub as every page does: STOP first if
    anything runs (ADR 0007), then the link is released (`HubConnection.dispose`).
  - Live values switched off (the Blocks page's switch, kept in this browser): the panel says so
    and offers to switch them on, as Measure on the real mat does.
- **D9. Where it lives.** _Recommended: A._
  - **A.**
    - `src/lib/robots/hub-ports.ts`, pure, with `hub-ports.test.ts` beside it: the classes (D3);
      the match of a model's devices with a reading's ports; the steps as a reducer that is given
      each reading and the time (`hubPortsStep(state, event)`), so the thresholds, the "more than
      one moved", the 20 seconds and a lost link are unit-tested without a hub; the result rows
      and the new `ModelChoices`. It imports `LiveReading` from `src/lib/devices/live.ts` and the
      model's types; no React.
    - `src/hooks/useHubPorts.ts`: `useHubRunner({ liveDevices: true })` and the reducer, with a
      clock. It is the only new code that touches the hub, and only through `HubConnection`.
    - `src/components/robots/HubPortsPanel.tsx`, inside `ModelDialog.tsx`'s Ports list, with the
      robot from above (from `ModelDrawing`'s parts) for each step; pictures from `Icon.tsx`.
    - English and Thai in `en.ts` and `th.ts` (`hubPorts.*`), the Thai by
      [docs/translation/thai.md](../translation/thai.md); the Docs' Robots page and its Thai twin;
      `scripts/e2e/robots_hub_ports.py` with a pretend hub in the browser whose REPL answers with
      scripted `@mpv` lines (as `fake_debug_hub.js` does).
  - B. In `src/lib/ldraw/` beside `apply-model.ts`: it would tie the match to a model, and D2 B
    (any robot) would move it again.

## The flow (as the mockup shows it)

1. Robots page → **Make from a LEGO® model…** → `claw-bot.ldr`. The **Ports** list shows L A, R B,
   M1 E, S1 C, S2 D (`defaultChoices`), and above it **Fill in from the hub…**.
2. **Connect hub** (or **USB**). "Reading the ports…", then the hub's six ports: A large motor,
   B large motor, C empty, D medium motor, E colour sensor, F colour sensor, each with what it is
   for so far: "the claw (Motor 1): the only medium motor"; "a wheel: which one? Next step".
3. "Lift the robot … Turn the left wheel": B turns, so the left wheel is B and the right wheel A.
4. "Hold your hand under the left colour sensor": F changes, so the left one is F and the right E.
5. The result: the left wheel B (was A), the right wheel A (was B), Motor 1 D (was E), the left
   colour sensor F and the right one E (they were C and D), every row highlighted, and nothing
   else on the hub. **Use these ports**, then **Use these numbers**.

The mockup also plays the mismatches of D6 (a switch for each) and the safety cases of D8 (a
program running on the hub, a lost link).

## Not proposed

- Filling the ports in without the child pressing **Use these ports**, or saving without **Use
  these numbers**.
- Moving a motor to find it (D4 C), or any change to the reader.
- The EV3 ([ADR 0019](0019-ev3-support.md)): its live values are not built.
- Adding a device to the robot that the model does not have (D6).

## Steps

| Step | What                                                                                                                                                                            | Status                 |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------- |
| 24a  | `src/lib/robots/hub-ports.ts` and its tests: the classes, the match, the steps' reducer (thresholds, more than one moved, 20 s, a lost link), the result rows, the new choices  | built 2026-12-19       |
| 24b  | `useHubPorts`, `HubPortsPanel` in the model dialog, the moving parts following their motor, English and Thai, the Docs' Robots page (English and Thai) and its pictures retaken | built 2026-12-19       |
| 24c  | `scripts/e2e/robots_hub_ports.py` with a pretend hub: the claw robot's flow, each mismatch, a program running, a lost link, Thai, a phone's width                               | built 2026-12-19       |
| 24d  | Checks 56 to 66 below on a SPIKE Prime hub, over Bluetooth and USB; the thresholds set from checks 57 and 59                                                                    | the maintainer's       |
| 24e  | Optional: the panel on the Robots page for any robot (D2 B); the Blocks page linking to it when the hub's ports differ (question 5); the direction check (D5 B)                 | if the maintainer asks |

## Built (2026-12-19)

24a to 24c were built the same day as accepted, into `dev` (24a: PR #294; 24b and 24c: PR #297):

- `src/lib/robots/hub-ports.ts` (D9): the classes, the match, `hubPortsStep(state, event)`, the
  result rows and the new choices; `movingFollowsPorts` in `src/lib/ldraw/apply-model.ts` (D7);
- `src/hooks/useHubPorts.ts`, `src/components/robots/HubPortsPanel.tsx` in `ModelDialog.tsx`'s
  Ports list, the robot from above with the part marked (`ModelFromAbove` in `ModelDrawing.tsx`),
  the words in English and Thai (`hubPorts.*`), the Docs' Robots page (English and Thai, "Let
  the hub fill in the ports", two new pictures);
- `scripts/e2e/robots_hub_ports.py` with `scripts/e2e/fake_ports_hub.js`, a pretend hub whose
  REPL prints the reader's `@mpv` lines.

Where the build settles what the decisions left open (none changes a decision):

- **The steps' order** is by class: motors (the wheels first), then colour, distance and touch
  sensors.
- **"More than one moved"** is also when one candidate moved by the threshold and another by the
  "still" value or more (15° of a motor, 5 points of a colour sensor, 30 mm of a distance
  sensor): the other one did not stay still. The 30 mm is a starting value too.
- **A pause in the readings** (a program running, the reader stopped, live values off) starts the
  step's watch again from the next reading: the program may have turned the motors, and the
  reader's next session reads their angles afresh (D8).
- **The hub's centre button** while the panel reads stops the reader (it is a program on the hub);
  the panel says so and offers **Read the ports again**. If the child then starts the robot's
  program with the button, the panel waits, and reads again by itself once that program ends
  (check 63). It does not start the reader again at once after the button stopped it: that would
  stop the child from starting the program.
- **Use medium motors for the speeds** (D6) is a tick box on the result list, taken with **Use
  these ports**; the ports list then says so beside the wheels, and **What changes** now lists the
  drive motors' type when it changes (it did not before), so the change is seen before **Use
  these numbers**.
- **The moving parts follow their motor's port** whenever a motor's port changes in the dialog,
  from the hub or by hand (D7's rule, for every model; MatPilot's claw robot already did).
- **Use these numbers** is greyed while the panel is open (a control shown, not hidden), so
  nothing is saved from a list the panel covers.
- A row of the ports list changed by hand after **Use these ports** loses its "from the hub"
  mark.

➡️ **On production since 2026-12-19:** the maintainer tried the dev site and gave the OK, and
`dev` went to `main` the same day (with the Blocks page's three follow-ups in ADR 0016's
amendments of 2026-12-19). Left: 24d, checks 56 to 66 on a hub; 24e only if asked.

## Hardware checks (proposed, for docs/compatibility.md once built)

➡️ In [compatibility.md](../compatibility.md#finding-the-robots-place-again-milestone-14) since
2026-12-19, open: the maintainer tried the dev site on 2026-12-19 and gave the OK for production,
but no check is recorded one by one yet.

Numbered after check 55, the last in [compatibility.md](../compatibility.md#finding-the-robots-place-again-milestone-14).
(➡️ The last then; ADR 0033's projects have since added checks 67 to 72.)
They need one SPIKE Prime hub on Pybricks v4.1.3 and the claw robot, with `claw-bot.ldr` (or the
parking robot's `claw-bot-parking.ldr` for check 61) open in the LEGO model dialog. Run them over
Bluetooth, then check 65 over USB. Note the browser and OS.

56. **The kinds.** Fill in from the hub… and Connect: does the list show each port's device as the
    Blocks page's device bar does (the two large motors, the medium motor, the colour sensors)?
    Does nothing on the robot move, and do the hub's lights stay as during live values?
57. **The left wheel.** Lift the robot and turn the left wheel a quarter turn: is its port picked
    within about a second, and the right wheel's after it? Note the smallest turn that worked, and
    whether a slow turn works (it sets the 45°).
58. **Rolled, not lifted.** On the table, push the robot so both wheels turn: does the panel say
    both turned, and start the step again?
59. **The left colour sensor.** Robot lifted, a hand about 1 cm under the left colour sensor, then
    away: is its port picked? Note both sensors' reflection with and without the hand, also with
    the robot on the mat (it sets the 15 points).
60. **Nothing for 20 seconds** in a step: Try again, It is not plugged in and Pick by hand; Pick by
    hand keeps what was found and lets the lists be changed.
61. **Missing and extra.** The parking robot with its distance sensor unplugged: "Not plugged in",
    with an empty port to plug it into. The claw robot with a distance sensor on C: "Also plugged
    in", and the robot does not get it.
62. **Another size.** A medium motor on the right wheel (the model has large): the step still finds
    it, and the row says the sizes differ.
63. **The robot's program first.** With the panel open, start the robot's program with the hub's
    button: does the panel wait and say so, and go on once the program is stopped? Did the page
    never stop the program itself?
64. **A lost link** during "Turn the left wheel" (Bluetooth off on the computer): the panel says so.
    Wait 5 seconds (the reader ends itself after 4 without the page), then Connect again: is the
    hub idle (no "a program is running"), and are the ports read again?
65. **USB.** Checks 56, 57 and 59 again over the USB cable.
66. **On the Blocks page.** After Use these numbers, a program for this robot offers Update; after
    it, the ports beside the Robot choice are the hub's, Run is not held back, and "move forward"
    drives the robot forward (the case of 2026-12-18).

## Consequences

- A child connects the hub once and two small actions with their hands fill in every port of the
  claw robot; the robot from the model and the real robot agree before any program runs.
- What the page cannot know is said, never guessed: a device missing, an extra one, another size.
- The reader and the protocol do not change; the risk is in the steps' thresholds (a sensor that
  hardly changes, a wheel turned too little), which the checks set and the way out (Pick by hand)
  covers.
- A wrong answer stays possible (the right wheel turned when asked for the left). The robot from
  above at each step, the result list that lights a row when its port moves, and the Blocks page's
  port check after it make it visible.
- It works with what the hub reports today. If Pybricks releases its telemetry, the reader under
  this panel could change without changing the panel.

## Open, for the maintainer

➡️ **Answered 2026-12-19, all as proposed** (the maintainer: "เอาตามที่เสนอ", "as proposed"):

1. D1 to D9 are accepted as recommended, A in each.
2. Only in the LEGO model dialog for now (D2 A). The Robots page for any robot (D2 B) stays in 24e,
   optional.
3. The turn's direction is not used (D5 A).
4. 45°, 15 points and 20 seconds are the starting values until checks 57 and 59 set them.
5. The Blocks page does not link to the panel now (24e, optional, if the maintainer asks).
6. Technic angular motors (ids 75 and 76) are treated as a motor of another size (D6's
   recommendation).

The questions as they were asked, kept as history:

1. **Accept D1 to D9, or change them**, after trying the mockup.
2. **Also on the Robots page for any robot** (D2 B), or only in the LEGO model dialog for now?
3. **Check the turned-round motor** with the turn's direction (D5 B), or leave it to the model?
4. **The starting thresholds** (45°, 15 points, 20 seconds) until checks 57 and 59 set them: fine?
5. **The Blocks page**: when the hub's ports differ from the program's robot (today a warning),
   should it link to this panel on the Robots page?
6. **Technic angular motors** (ids 75 and 76, as in some Technic sets): treat them as a motor of
   another size (recommended, D6), or say MatPilot does not know them?

[lump-type]: https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/lib/lego/lego/lump.h#L182-L191
[lump-cmds]: https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/lib/lego/lego/lump.h#L182-L301
[lump-ids]: https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/lib/lego/lego/lump.h#L428-L486
[pup-info]: https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/pybricks/iodevices/pb_type_iodevices_pupdevice.c#L89-L127
[servo-coast]: https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/lib/pbio/src/servo.c#L342-L346
[servo-state]: https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/lib/pbio/src/servo.c#L444-L458
[servo-user]: https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/lib/pbio/src/servo.c#L468-L479
[motor-angle]: https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/pybricks/common/pb_type_motor.c#L223-L230
[motor-reset]: https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/pybricks/common/pb_type_motor.c#L84
[color-reflection]: https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/pybricks/pupdevices/pb_type_pupdevices_colorsensor.c#L44-L51
[distance]: https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/pybricks/pupdevices/pb_type_pupdevices_ultrasonicsensor.c#L36-L39
[port-view-id]: https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/lib/pbio/include/pbio/protocol.h#L62-L66
[prime-port-view]: https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/lib/pbio/platform/prime_hub_f4/pbsysconfig.h#L5
[port-view-run]: https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/bricks/_common/micropython.c#L384-L388
[port-view-py]: https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/bricks/_common/modules/_builtin_port_view.py#L1-L2
[tel-command]: https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/lib/pbio/include/pbio/protocol.h#L209-L221
[tel-event]: https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/lib/pbio/include/pbio/protocol.h#L291-L299
[tel-flag]: https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/lib/pbio/include/pbio/protocol.h#L397-L402
[prime-tel]: https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/lib/pbio/platform/prime_hub_f4/pbsysconfig.h#L32
[tel-port]: https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/lib/pbio/src/port.c#L747-L863
[tel-format]: https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/lib/pbio/include/pbsys/telemetry.h#L30-L53
[tel-licence]: https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/lib/pbio/include/pbsys/telemetry.h#L1-L3
[pbio-mit]: https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/lib/pbio/src/port.c#L1
[motor-dir]: https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/pybricks/common/pb_type_motor.c#L82
[tel-code]: https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/lib/pbio/sys/telemetry.c#L1-L3
[tel-level]: https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/lib/pbio/sys/telemetry.c#L183-L195
[dev-commands]: https://github.com/pybricks/pybricksdev/blob/65210a23f53cc62a4b32c0599eac398aeea0c282/pybricksdev/ble/pybricks.py#L59-L136
