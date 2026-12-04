# Roadmap

Last reviewed: 2026-12-04

## At a glance

Milestone numbers are the planned order of work. Arrows are hard technical dependencies: a milestone
cannot be finished before the milestones that point to it.

```mermaid
flowchart TD
    M0["0 · Bootstrap: compatibility check and hub probe<br/>ACTIVE — code done, 1 of 7 supported rows verified on hardware"]
    M1["1 · Pybricks protocol documentation<br/>DONE"]
    M2["2 · mpy-cross in the browser<br/>adopt Pybricks build, golden tests<br/>DONE"]
    M3["3 · BLE transport and Program and Monitor page<br/>upload, start, stop, stdout, plotter<br/>DONE"]
    M4["4 · Blockly code generation<br/>with enforced safety rules<br/>ACTIVE — hub checks passed 2026-11-06,<br/>tabs and functions ran on the hub 2026-11-07,<br/>Tasks later"]
    M5["5 · Xbox controller blocks<br/>with a live controller view<br/>ACTIVE — built, Xbox check passed 2026-11-07,<br/>did not connect on v4.1.3 2026-11-08"]
    M6["6 · Offline PWA<br/>BLOCKED — needs 2"]
    M7["7 · Robots and Mats<br/>robot profiles, real-size mats, run a program on a mat<br/>ACTIVE — Robots, Mats, runs on a mat and sensors built 2026-11-07,<br/>calibration, how sure, path → blocks built"]
    M10["10 · A robot from its LEGO model<br/>ADR 0017 accepted 2026-11-08<br/>ACTIVE — robot profile from a Studio model<br/>and its 3D view built"]
    M8["8 · Edit the Python on the Blocks page<br/>back to blocks, errors marked<br/>ACTIVE — built and tried 2026-11-07,<br/>suggestions and comments added"]
    M9["9 · AI helper, any provider<br/>explain, review, write, learn to prompt<br/>ACTIVE — explain and review built 2026-11-07,<br/>passed with Claude, write mode later"]
    M11["11 · Connect with a USB cable<br/>ADR 0018 accepted 2026-11-08<br/>DONE — works on the hub (Pybricks v4.1.3)"]
    M12["12 · LEGO MINDSTORMS EV3<br/>ADR 0019 accepted 2026-11-08<br/>ACTIVE — Docs install steps; 12a next"]
    M13["13 · Physics on the mat<br/>solid objects, moving parts, grab and let go<br/>ACTIVE — ADR 0020 accepted 2026-11-30,<br/>13a solid objects and stalls built,<br/>with two stall blocks; 13b the run in 3D;<br/>13c/13d moving parts and grip"]
    M14["14 · Knowing where the robot is<br/>follow a line, square up on a line or a wall<br/>ACTIVE — ADR 0021 accepted 2026-11-30,<br/>all built the same day;<br/>checks on the real mat are the maintainer's"]
    M15["15 · Learn: a course of levels<br/>from code.org's basics to a WRO mission<br/>ACTIVE — ADR 0022 accepted 2026-12-03,<br/>unit 1 built the same day;<br/>make your own level, ADR 0023, 2026-12-04"]
    GOAL["First usable release<br/>for classrooms and competitions<br/>GOAL"]

    M0 --> M1
    M0 --> M2
    M0 --> M7
    M4 --> M7
    M7 --> M10
    M1 --> M3
    M2 --> M3
    M3 --> M4
    M3 --> M5
    M2 --> M6
    M4 --> GOAL
    M5 --> GOAL
    M6 --> GOAL
    M7 --> GOAL
    M2 --> M8
    M4 --> M8
    M4 --> M9
    M8 --> M9
    M3 --> M11
    M11 --> M12
    M4 --> M12
    M7 --> M13
    M10 --> M13
    M7 --> M14
    M4 --> M15
    M13 --> M15
    M15 --> GOAL

    classDef done     fill:#d4f4dd,stroke:#2d8a4e,color:#1a5c33
    classDef active   fill:#fff3cd,stroke:#cc9a06,color:#7a5c04
    classDef ready    fill:#d6e9ff,stroke:#3b7dd8,color:#1e4d8f
    classDef blocked  fill:#f0f0f0,stroke:#888,color:#555
    classDef goal     fill:#ede0fb,stroke:#8a5cd8,color:#4d2e8f
    classDef decision fill:#fde0e0,stroke:#d05555,color:#8f2e2e

    class M0,M4,M5 active
    class M1,M2,M3 done
    class M7 active
    class M6 blocked
    class M10 active
    class GOAL goal
    class M8 active
    class M9 active
    class M11 done
    class M12 active
    class M13 active
    class M14 active
    class M15 active
```

| Milestone                           | Status     | What it is                                                                                                                                                                                                                                                                                                                                                                                                                               | Blocker                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| ----------------------------------- | ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **0 · Bootstrap**                   | 🟡 ACTIVE  | Static Next.js app, Docker toolchain, CI, docs, ADRs, compatibility check, read-only hub probe, hardware test page                                                                                                                                                                                                                                                                                                                       | Hardware verification of the other 6 supported rows (Chrome on macOS verified 2026-11-04; [checklist](compatibility.md#how-to-verify-a-row-on-hardware))                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| **1 · Pybricks protocol docs**      | ✅ DONE    | [`docs/protocol/pybricks-ble.md`](protocol/pybricks-ble.md): capabilities, commands, events, program format and upload sequence, every statement cited to an upstream commit                                                                                                                                                                                                                                                             | —                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| **2 · mpy-cross in the browser**    | ✅ DONE    | Adopt Pybricks' `@pybricks/mpy-cross-v6` WebAssembly build ([ADR 0006](adr/0006-adopt-pybricks-mpy-cross.md)); golden tests prove byte-for-byte identical output to `pybricksdev` for the same source                                                                                                                                                                                                                                    | — (goldens byte-identical; the `.wasm` loads from this site under the CSP)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| **3 · BLE transport**               | ✅ DONE    | Upload a compiled program, start and stop it, stream stdout, in `src/lib/ble/`; Program and Monitor page with text monitor and plotter                                                                                                                                                                                                                                                                                                   | — (9 of 9 [hardware checks](compatibility.md#program-and-monitor-results) passed 2026-11-05)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| **4 · Blockly code generation**     | 🟡 ACTIVE  | `/blocks` ([ADR 0008](adr/0008-block-editor.md)): Blockly editor that generates Pybricks MicroPython and enforces the hub code rules (`try`/`finally` motor stop, config block, no hardcoded ports); tabs of functions become Python files ([ADR 0013](adr/0013-block-tabs.md))                                                                                                                                                          | Hardware checks passed 2026-11-06, and the undo, save and load checks too ([results](compatibility.md#blocks-results)). Tabs and functions are built ([ADR 0013](adr/0013-block-tabs.md)); the maintainer tried their first [checks](compatibility.md#tabs-and-functions-checks-milestone-4), copy and paste between tabs and shared variables followed, and the hub checks passed 2026-11-07. Left: Tasks (an `await`-aware generator)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| **5 · Xbox controller**             | 🟡 ACTIVE  | Controller blocks: the hub reads an Xbox controller (hub-direct, [ADR 0003](adr/0003-hub-direct-gamepad.md)) and the page shows it live ([ADR 0012](adr/0012-controller-blocks.md))                                                                                                                                                                                                                                                      | The [controller blocks checks](compatibility.md#controller-blocks-checks-milestone-5) on a hub. The Xbox check (2026-11-07) showed that the link to the page holds, and the controller blocks were tried on the hub the same day with no failure reported. On v4.1.3 (2026-11-08) the controller did not connect, reason not reported; the hub now shows the search (blinking blue, green and beeps) and the Monitor gives the hub's reason ([ADR 0012](adr/0012-controller-blocks.md) amendment, checks 12 to 15). Xbox only                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| **6 · Offline PWA**                 | ⬜ BLOCKED | Service worker and manifest so the app, including the WebAssembly compiler, works without a network                                                                                                                                                                                                                                                                                                                                      | Needs 2 (the compiler must be cacheable to compile offline)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| **7 · Robots and Mats**             | 🟡 ACTIVE  | Robots page (profiles: size, wheels, motors, sensors, speed), Mats page (a PDF or picture at real size, place and measure the robot), and running a block program on a mat in the page ([ADR 0016](adr/0016-robots-and-mats.md), accepted)                                                                                                                                                                                               | 7a (Robots), 7b (Mats, with GitHub), 7c (running a program on a mat) and 7d (sensors read the mat) built 2026-11-07; the Mats checks passed with the real WRO PDF; the [Robots](compatibility.md#robots-checks-milestone-7) and [run](compatibility.md#running-a-program-on-a-mat-milestone-7) checks are the maintainer's; the calibration helper (measure on the floor), how sure a run is (the spread from the robot's drift) and a path drawn on the mat → blocks built 2026-11-07/08, and since 2026-11-10 on its own Path tab with backing up, turns, waits and speeds, changed with pictures on the mat (a turn dial, drive handles, a speed lever) or exact numbers ([compatibility](compatibility.md) check 13 is the maintainer's); the part builder is milestone 10                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| **8 · Python editing**              | 🟡 ACTIVE  | Edit a tab's Python on `/blocks`; it goes back to blocks only when correct, with errors marked where they are; suggestions with help, and comments kept ([ADR 0014](adr/0014-python-editing-on-blocks-page.md))                                                                                                                                                                                                                          | Tried 2026-11-07; suggestions, help and comments added the same day ([checks](compatibility.md#python-editing-checks-milestone-8) 10 to 12)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| **9 · AI helper**                   | 🟡 ACTIVE  | Explain, review and write code with any AI provider, and learn to prompt ([ADR 0015](adr/0015-ai-helper.md))                                                                                                                                                                                                                                                                                                                             | Explain and review are built; the [checks](compatibility.md#ai-helper-checks-milestone-9) with a real key passed with Claude on 2026-11-07, DeepSeek not tried yet. Left: the write mode, which uses 8                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| **10 · LEGO part builder**          | 🟡 ACTIVE  | A robot profile from a LEGO model built in BrickLink Studio and exported as LDraw: its size, wheels, motors and sensors, the ports picked by the child ([ADR 0017](adr/0017-lego-part-builder.md), accepted 2026-11-08: route A, import)                                                                                                                                                                                                 | Steps 10a-1 (read the model, make the profile) and 10a-2 (the 3D view) built 2026-11-08; Studio's own names for the hub, wheels, battery and sensors read 2026-12-01 ([ADR 0017](adr/0017-lego-part-builder.md#studios-names-for-parts-read-2026-12-01); a real Studio export had come in with no hub and its colour sensor 19.6 mm into the floor), Robots check 24 opens the example in Studio; [Robots check 10](compatibility.md#robots-checks-milestone-7), with a Studio export of the real robot, is the maintainer's; the note to LDraw.org (D5) is agreed, to be sent by the maintainer once matpilot.org is registered                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| **11 · USB cable**                  | ✅ DONE    | Connect with a USB cable as well as Bluetooth: the same commands and events over Web Serial ([ADR 0018](adr/0018-usb-connection.md), [protocol](protocol/pybricks-usb.md))                                                                                                                                                                                                                                                               | — Built and tried on the hub 2026-11-08 after updating it to v4.1.3: works ([results](compatibility.md#usb-results), not itemised). The baseline moved to v4.1.3 the same day; the maintainer reports the main Bluetooth features work on it too                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| **12 · LEGO MINDSTORMS EV3**        | 🟡 ACTIVE  | A second hub type: EV3 bricks on Pybricks v4.1.1+, over USB (the same link as 11) and later Bluetooth Classic; EV3 blocks (screen, gyro, ports A–D and S1–S4) ([ADR 0019](adr/0019-ev3-support.md), accepted 2026-11-08: D1 go, D3 the hub type is remembered)                                                                                                                                                                           | Pybricks v4 on the maintainer's EV3 (it runs ev3dev now; the Docs' steps were written 2026-11-08, [check](compatibility.md#ev3-checks-milestone-12)); 12a to build; decisions D4–D6 still open                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| **13 · Physics on the mat**         | 🟡 ACTIVE  | Objects on the mat that are really solid (pushed, or blocking the robot so its motors stall as on the hub), moving parts of the robot (an arm, a lift, a claw) turned by a motor, and grabbing and letting go of an object, with the robot and the object designed in Studio ([ADR 0020](adr/0020-physics-on-the-mat.md), accepted 2026-11-30)                                                                                           | Accepted 2026-11-30 as recommended: start now, Rapier's deterministic build, glue first, moving parts as Studio submodels, no page of its own (Mats, Robots and Blocks, with a "try the mechanism" corner). A clickable mockup with two example LEGO models waits for the maintainer's try. **13a built 2026-11-30:** solid objects (pushed, or stopping the robot), wheels that stop and motors that stall by the firmware's rule, `run_until_stalled()` and `stalled()`, Rapier served from `/vendor/rapier/`; the Motors blocks “motor … run … until it stalls, strength … %” and “motor … is stalled” the same day; checks 18–21 are the maintainer's. **13b built the same night:** the run in 3D (playback bar, **3D**). **13c and 13d in the engine (2026-12-01):** moving parts turned by their motors, held parts that stall them, and a claw that grips and lets go; set on the Robots page's model dialog (Moving parts, Try it) and turned in the run's 3D; check 22. **The example claw rebuilt to work as built (2026-12-01):** as first drawn its fingers could not turn (round holes, both axles locked together); now each finger is locked to its axle, checked against the LDraw library's holes; check 25. The same night the whole example robot was pinned and written in build steps, for Studio's Instruction Maker, and the Robots page got its axle check: under Moving parts it names what would stop a part turning as built (check 26). **Built by the maintainer (2026-12-03):** it went together but tipped forward onto its colour sensors, its weight 2.4 mm behind the wheels; the drive motors and wheels now sit 4 studs further forward (21 mm behind), checked by the parts' weights. The same day, on the maintainer's decision, the Robots page got a balance note: where a model's weight is, what it stands on, and whether it leans or its own starts and stops tip it, before it is built (check 27). The real-mat checks of 7 and 10 run alongside. Needs 7 and 10                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| **14 · Knowing where the robot is** | 🟡 ACTIVE  | Four new moves on the Mats page's Path tab, each a new simple block: follow a line, drive to a line or a colour, line up on a line with two sensors, and square up on the wall; a line colour the child picks on the mat picture and measures on the real mat; the mat's walls stopping the robot in the run; and how sure the robot is shrinking at each reset ([ADR 0021](adr/0021-find-the-place-on-the-mat.md), proposed 2026-11-30) | ADR 0021 accepted 2026-11-30 with every recommended option (after a clickable mockup). All five steps built the same day (14b, 14d, 14a, 14c, 14e): lines picked on the mat and measured on the real mat, "set the line", "move … until … sees …", "follow the line", "square up on the wall", the mat's walls stopping the robot in a run, "line up on the line", To a line, Follow line, Line up and Wall on the Path tab, and how sure on the Path tab, which shrinks at each reset. Next: the maintainer's checks on the real mat. Its real-mat checks are the maintainer's. Needs 7 (the Path tab)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| **15 · Learn**                      | 🟡 ACTIVE  | A course of short levels, as code.org teaches, for the example claw robot on MatPilot's own mats: problems to solve (deliver a parcel, go round a flower bed, fix a wrong turn, predict where it stops), checked by the simulation, shown in 3D, with stars and hints, up to a WRO RoboMission Elementary style mission ([ADR 0022](adr/0022-learn-course.md), accepted 2026-12-03)                                                      | **Unit 1 built 2026-12-03:** 7 levels (First moves), the map and the level pages at `/learn`, progress in the browser, every level's solution run through the simulation by a test; check 28 is the maintainer's. **Unit 2 the same day:** 5 Loops levels, with flags to pass on the way. **Unit 3 the same day:** 5 Sensors and decisions levels (the colour sensor, if and else, repeat until), each but the last with two versions of its mat that a guess cannot pass. **Unit 4 the same day:** 5 Lines levels (follow a road between the two sensors, one edge, line up, a crossing). **Unit 5 the same day:** 4 levels of blocks of your own (functions). **Units 6 and 7 the same day:** 2 Variables levels and 3 claw levels (grab, carry, let go, sort by a card). **Unit 10's first mission the same day:** two parcels sorted by random cards, then home, within two minutes. **Units 9 and 0 the same day:** 4 Make it sure levels (the robot put down differently each time) and 3 guides to build and plug in the real robot. A second batch of 5 levels the same day: 44 in all. **Unit 8 the same day:** 5 controller levels, with the controller as a driver's recording played back to the program (49 levels in all); a live controller is still to come. **That night:** the controller drawn as the recording plays, two pictures a row on a phone, the level's Python beside its blocks, 🤖 On the real robot (the program handed to the Blocks page), and three levels (two missions and a counting level): 52 in all. Then three more (follow the signs, the second side road, three parcels with a block of your own) and a new Motors block, “motor … go to position … °” (ADR 0010 amendment): 55 in all. Then five more (straight there with the ruler, a star, the road that straightens, the racing driver, busy day) and each unit's progress on the map: 60 in all. Then progress saved to and loaded from a file, four more levels to fix and predict, and ten wording fixes from a review of every level: 64 in all. Then 🧰 Set it up for real (the mat in words and a picture that prints at its real size), 🎮 Record my own drive (a controller on the computer, through the Gamepad API), and a guide to the first real run: 65 in all. Then a block that uses a block, the wall and the line, and the claw's words when it misses: 67 in all. Then certificates for finished units, a second review's twenty fixes, and four guides to try units 3, 4, 7 and 8 on the real robot: 71 in all. Then the first level with a solid barrier (road works), a star to fix, and the mission on the real robot: 74 in all. Then replay speeds, and two more real-robot guides (a square, and making it sure): 76 in all. Then the run's time on missions, a third review's fixes to the guides, and three more levels: 79 in all. Then three more (the right-hand sensor, predict the corners, forgot to let go): 82 in all. Then a fourth review's fixes, and the parcel put right on the spot: 83 in all. **2026-12-04: make your own level** ([ADR 0023](adr/0023-make-your-own-level.md)): ➕ Make a level under Your levels on the map, a mat editor (zones, lines, parcels, blocks, the robot's start), goals, the blocks offered and the words; ▶ Try it proves a level (its maker's passing program sets its three stars); levels kept in the browser, saved and loaded as a `.matpilot-level.json` file on this computer or in the team's GitHub folder; check 31 is the maintainer's. **The same day, the maintainer's answers** (ADR 0023 D11–D13): a loaded level's proof is run again in the simulation before it is kept, made levels have up to 4 versions of the mat, and Predict levels. Needs 4 and 13 |
| **Goal: first usable release**      | 🟪 GOAL    | Students program a robot with blocks, run it on a hub, drive it with a controller, and use the app offline                                                                                                                                                                                                                                                                                                                               | Needs 4, 5, 6 and 7                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |

**The real bottleneck is hardware access.** Hardware verification (a real SPIKE Prime hub on each
supported browser and platform) gates milestone 0 and every BLE feature; it cannot be replaced by
unit tests. Milestone 3, the only join on the critical path, is done (verified on a hub
2026-11-05). Milestone 4's blocks, layout and live values passed their hardware checks on
2026-11-06; undo, save and load are built and passed their checks. Tabs and functions (a program
in several Python files) are built; the maintainer tried the checks that need no hub, and copy
and paste between tabs and shared variables were added from that. The checks that run such a
program on a hub passed on 2026-11-07. Milestone 5 has its controller blocks and live view built; they wait for
their hardware checks. The Xbox check showed on 2026-11-07 that the hub keeps its link to the page while it uses the
controller. On 2026-11-08, after the hub moved to v4.1.3, the controller did not connect; the reason was not reported,
and the program now shows the search on the hub and prints the hub's own reason.

**Milestones 8 and 9 were asked for and decided on 2026-11-07**
([ADR 0014](adr/0014-python-editing-on-blocks-page.md), [ADR 0015](adr/0015-ai-helper.md)): 8 is
built and was tried; 9's explain and review are built and passed with Claude (DeepSeek not tried
yet), and its write mode comes later. Milestones 8 and 9 are not part of the first usable
release unless the maintainer says so.

**Milestone 11, the USB cable, was asked for, built and tried on the hub on 2026-11-08**
([ADR 0018](adr/0018-usb-connection.md)): the maintainer updated the hub to Pybricks v4.1.3, the
new tested baseline, and reports that USB and the main Bluetooth features work on it (not itemised
check by check).

**Milestone 13, physics on the mat, was asked for as a plan on 2026-11-29 and accepted on
2026-11-30** ([ADR 0020](adr/0020-physics-on-the-mat.md)): solid objects, moving parts, and
grabbing and letting go. Work starts now, with a clickable mockup first; it builds on 7 and 10 and
is not part of the first usable release (D9).

**Milestone 14, knowing where the robot is, was asked for on 2026-11-30**
([ADR 0021](adr/0021-find-the-place-on-the-mat.md), proposed): following a line, and squaring up on
a line or on the mat's wall, as moves on the Path tab, so a robot can reset its place between
missions as WRO robots do. The maintainer asked for the design first and accepted it the same
day, after a clickable mockup. All five steps are built (lines on the mat, To a line, Follow line,
the walls and Wall, Line up, how sure); the checks on the real mat are the maintainer's. It needs only milestone 7's Path tab.

**Milestone 7 is built in full (ADR 0016) and waits on real-world checks:** the robot measured or
calibrated on the floor, and runs on the real mat compared with the page. **Milestone 10 is being
built** ([ADR 0017](adr/0017-lego-part-builder.md), accepted 2026-11-08): its first step, a robot
profile from a Studio model, and its second, the model in 3D, wait on one real-world check (a
model of the real robot against a ruler). Asking LDraw.org (D5) is a courtesy, not a blocker: the
library's licence allows serving its files with attribution. The maintainer agreed on 2026-11-08 to
send the note from MatPilot's own site address, once matpilot.org is registered.

**Milestone 7, which the first release needs, was planned and accepted on 2026-11-07** as Robots
and Mats ([ADR 0016](adr/0016-robots-and-mats.md)); its steps 7a to 7d (the Robots and Mats
pages, running a program on a mat, sensors reading the mat) and three follow-ups (the calibration
helper, how sure a run is, a path drawn on the mat → blocks) were built on 2026-11-07/08.

## Milestones in planned order

### 0 · Bootstrap (this release)

Repository, CI, documentation, ADRs, and the first feature: a compatibility check and a read-only
hub probe that reads the device name, firmware revision, and protocol version. A hardware test page
(`/hardware-test`) guides the hardware checks and produces a report. Verified so far: Google Chrome
on macOS (2026-11-04, Pybricks 4.0.1, all five steps). Remaining: the other six supported rows
(Chrome and Edge on Windows, Edge on macOS, Chrome on ChromeOS, Chrome and Edge on Android),
recorded in [compatibility.md](compatibility.md).

**Home page and Docs (built 2026-11-08, asked for: "start the docs alongside, with lots of
pictures, because children understand pictures fast"):** the home page says what MatPilot is,
gets a hub started in four steps, explains putting Pybricks on the hub with Pybricks' own
installer (linked, not copied), and credits Pybricks at length. **Docs** (`/docs`, in the top bar
of every page) explain each page with screenshots whose numbered marks follow the pictures:
Get started, Blocks, Robots, Mats, Lines and walls (added 2026-11-30, with pictures and drawings
for finding the robot's place, and the Mats page's "Solid objects and physics"), For grown-ups and
Credits, with Every block beside them. The Blocks page's introduction moved
there, so the blocks get the whole window. The pictures are retaken with
`scripts/docs-pictures/docs_pictures.py` after a change to a page they show.

**Every block and the Docs search (built 2026-11-08, asked for: "the Docs should explain every
block, what it is for and when to use it, in case some overlap", and "a search in the Docs").**
A Docs page, **Every block**, gives each block its words, what it does, when to use it, the
Python it makes and the blocks it is easy to mix up with (print or write, wait in seconds or
milliseconds, and eight more), from `src/lib/blocks/reference.ts`; a test fails when a toolbox
block has no entry or an entry's words, shape or Python differ from the real block. A search box
at the top of the Docs' menu finds any section or block; it reads the Docs pages from the site
the first time it is used, so it never needs its own list.

### 1 · Pybricks protocol documentation (done)

[`docs/protocol/pybricks-ble.md`](protocol/pybricks-ble.md) describes every part of the Pybricks BLE
protocol MatPilot uses (capabilities, commands, events, status flags, the program format, and the
upload sequence). Each statement has a permalink to the upstream source at Pybricks v4.0.1 and
pybricksdev v2.3.2, and the protocol version each feature first appeared in.

### 2 · mpy-cross in the browser with golden tests

Adopt Pybricks' published WebAssembly build of the MicroPython cross-compiler,
`@pybricks/mpy-cross-v6`, served from MatPilot's own origin
([ADR 0006](adr/0006-adopt-pybricks-mpy-cross.md)). Golden tests compile a corpus of programs with
both the browser build and `pybricksdev`, and require byte-for-byte identical output.

### 3 · BLE transport, and the Program and Monitor page (done)

Upload, start, stop, stdin, and stdout over Web Bluetooth, framework-agnostic in `src/lib/ble/`,
with unit tests against fake GATT objects and an on-hardware test checklist. This is the first code
that writes to the hub, so it starts with its own design ADR. The first user of it is a "Program
and Monitor" page: a Python editor with Run and Stop, a text monitor for the program's output (like
Arduino's Serial Monitor), and a live plotter for printed numbers (like its Serial Plotter).

### 4 · Blockly code generation with enforced safety rules

The block editor and Python generator ([ADR 0008](adr/0008-block-editor.md)), on `/blocks`. The
generator guarantees the hub code rules in [CLAUDE.md](../CLAUDE.md) structurally, so a block
program cannot omit them.

- **First block set (built 2026-11-05):**
  - Setup: motors, colour, distance and touch sensors by name and port.
  - Output: motor moves, hub light, display and beep.
  - Input: motor, sensor, hub button, tilt, timer.
  - Flow, Data, Variables, and Other (print and plot).
- **Full-window layout and live device values (built 2026-11-05, after the first run on a hub):**
  the blocks fill the window, Python opens beside them or fills the window, the Monitor and
  Plotter open in a drawer, and a device bar shows what is plugged into each port with live values
  ([ADR 0008](adr/0008-block-editor.md) amendment, [ADR 0009](adr/0009-live-device-values.md)).
- **Simple blocks with pictures (built 2026-11-05, asked for before the next hardware checks):**
  Movement, Motors, Light, Sound, Control, Sensors and Operators for beginners, choosing devices by
  port, with pictures to set ports, turns, steering, speeds and the 5×5 lights; the first set
  folds under **Advanced** ([ADR 0010](adr/0010-simple-blocks.md)). The starter program uses them.
- **Hardware checks passed (2026-11-06):** every simple, advanced, and layout and live values
  check ([results](compatibility.md#blocks-results)). The maintainer's child tried the simple blocks
  and liked them. Still open: which way a drawn picture appears on the hub's lights (simple check
  8).
- **Undo, Save and Load (built 2026-11-06, asked for after the checks):** undo and redo buttons;
  Save and Load as a file on this computer, or in a GitHub repository a team shares, without
  silently replacing a teammate's newer version; opening a program and Start over are one undo
  step each ([ADR 0011](adr/0011-save-load-github.md),
  [checks](compatibility.md#undo-save-and-load-checks-milestone-4), all passed 2026-11-06).
- **Tabs and functions (built 2026-11-06, asked for while the controller checks wait for the
  hardware):** blocks of your own (define, call, inputs) and tabs like a browser's; each tab with
  functions becomes a Python file that main imports, with the ports and devices in `setup.py`
  ([ADR 0013](adr/0013-block-tabs.md),
  [checks](compatibility.md#tabs-and-functions-checks-milestone-4): 1 to 7 and 11 to 15 tried
  by the maintainer, the hub ones, 6, 7 and 14, on 2026-11-07; 8 to 10 not reported). Opening a program, Start over, closing a tab and
  moving a function are undone from the notice that appears, no longer with ↶ (this replaces part
  of ADR 0011). After the first try, the same day: copy and paste between tabs, a cut and pasted
  function that keeps its calls, and shared variables (🌐) for a value every tab needs (ADR 0013
  decisions 10 and 11).
- **Searching the blocks (built 2026-11-08, asked for: a child could not find "wait"):** a search
  box at the top of the categories finds blocks by their words, other words ("sleep" for wait)
  and the Python they make ([ADR 0010 amendment](adr/0010-simple-blocks.md#amendment-2026-11-08-searching-the-blocks),
  [check 12](compatibility.md#simple-blocks-checks-milestone-4)).
- **Conditions and "switch on" (built 2026-11-08, asked for: the "if" blocks were hard to find):**
  a Conditions category with "if", "else if", "else", the questions they ask, and a "switch on"
  block that checks a colour or a number once and does the matching case
  ([ADR 0010 amendment](adr/0010-simple-blocks.md#amendment-2026-11-08-conditions-and-switch-on),
  [check 11](compatibility.md#simple-blocks-checks-milestone-4), not yet run on a hub).
- **Several motors at once (built 2026-11-29, asked for: a child wanted two motors that are not
  the wheels to turn together, each its own way):** ⊕ on "motor … run for", "motor … start" and
  "motor … stop" adds a motor with its own port and direction, and they all move in the same
  moment; the Controller category offers its triggers block on two motors
  ([ADR 0010 amendment](adr/0010-simple-blocks.md#amendment-2026-11-29-several-motors-at-once);
  simple check 13 and controller check 18 in [compatibility.md](compatibility.md), not yet run on
  a hub). It replaced, the same day, separate "motors …" blocks; programs saved with them are
  converted when they open.
- **Next:** milestone 5 comes first, by the maintainer's choice (2026-11-06). Then Tasks
  (`multitask`), which need an `await`-aware generator, and with them event blocks such as "when
  the colour sensor sees red"; then examples.
- **Later:** live values while the user's program runs. The reader cannot run beside the user's
  program; the program would report them itself, which needs the same `await`-aware generator.

### 5 · Xbox controller blocks with a live controller view

The hub reads an Xbox controller, and the page shows what it reads while the program runs. The
browser displays only; it is not in the control loop ([ADR 0003](adr/0003-hub-direct-gamepad.md)).
First planned as a test panel; the maintainer asked on 2026-11-06 for the controller in the
blocks instead, for children: sticks drive, buttons run motors, and it can be watched.

- **Controller blocks and the live view (built 2026-11-06,
  [ADR 0012](adr/0012-controller-blocks.md)):**
  - drive with the controller (one stick, tank, racing);
  - a motor runs with a button pair, a stick or the triggers;
  - button is pressed / was just pressed;
  - stick and trigger values;
  - rumble.
  - The program reports the controller in `@xbx` lines, which the page draws in a Controller
    pane, not in the Monitor. Menu stops the program; a lost controller stops every motor.
  - After the maintainer's review (same day): a "use the controller" choice with the
    controller's picture (Xbox only for now), buttons and sticks picked on the controller with the
    finger that reaches them, one block for several motors with a direction each, and a "Your
    controls" list in the pane.
  - [Checks](compatibility.md#controller-blocks-checks-milestone-5).
- **The hub shows the search (2026-11-08, [ADR 0012](adr/0012-controller-blocks.md) amendment).**
  The controller did not connect on v4.1.3, reason not reported. The maintainer asked for a
  blinking blue light while the hub looks, a steady green light and a beep once connected, and
  for a controller paired before to connect by itself. Built: the blinking, two rising beeps (as
  in the maintainer's car program), 30 s per attempt (about a minute), the hub's own reason in
  the Monitor, and words saying that after the first pairing the Xbox button is enough (Pybricks
  already reconnects such a controller and keeps it connected between runs). Checks 12 to 15. The
  second try the same evening connected, but the program's "repeat forever" group was not
  attached, so nothing ran; the page now lists blocks that are not attached ("Not running"), and
  the Monitor says when the controller is connected (decision 17). A third try showed why the
  blocks still did not connect while the `/program` example did: the ready-made group made a
  motor on port C, which was empty, so the program stopped at once. The Blocks page now checks
  the ports against what the hub sees and keeps Run off until they fit, explains a run that
  stopped on a missing device, and the ready-made group only drives (decision 18).
- **Next:** the hardware checks; then "when button pressed" hat blocks with Tasks (milestone 4's
  `await`-aware generator); reconnecting after the controller is lost.

**Controller choice (requested 2026-11-04).** The maintainer wants a choice of controller, for
example Xbox or PS4. **Answered 2026-11-05: the maintainer has an Xbox controller, and PS4 is not
needed for now.** Milestone 5 therefore builds the Xbox path only; the PS4 notes below stay as
the record of what a PS4 path would need.

- An Xbox controller connects to the hub directly ([ADR 0003](adr/0003-hub-direct-gamepad.md)).
- `PlayStationController` exists in Pybricks v4.1.2, but it is enabled only for EV3. It is off
  for SPIKE Prime
  ([`bricks/primehub_f4/mpconfigport.h#L36`](https://github.com/pybricks/pybricks-micropython/blob/511f6c20fb70d9d8951a85a50c383064747d5bc0/bricks/primehub_f4/mpconfigport.h#L36),
  [`bricks/ev3/mpconfigport.h#L38`](https://github.com/pybricks/pybricks-micropython/blob/511f6c20fb70d9d8951a85a50c383064747d5bc0/bricks/ev3/mpconfigport.h#L38)).
- A PS4 controller would therefore connect to the computer, and the page would pass its input on
  to the hub. That puts the browser in the control loop, against ADR 0003, so it needs its own
  ADR first. Its hub program would stop the motors when input stops arriving.

**Starting point (researched 2026-11-06).** The maintainer drove motors with an Xbox controller
from Python before, in
[lego-spike-prime-remote-car](https://github.com/lumduan/lego-spike-prime-remote-car) (commit
`798160126be916d92472ebcb14b7bac9b629e948`, `bench/04_tank_drive.py`): arcade and tank mixing,
`Motor.dc()`, a speed scale, expo, a slew limit and a minimum duty. Its notes record what milestone
5 must answer first:

- **The link to the computer may drop.** On 2026-08-28 the maintainer's SPIKE Prime hub (Pybricks
  4.0.1, driven by `pybricksdev`; computer OS not recorded) dropped its Bluetooth link to the
  computer as soon as a program began searching for the controller, so `print()` output never
  arrived (that repository's `ROADMAP.md`, the "Prime Hub drops its Bluetooth connection" row).
- **The firmware source does not explain it.**
  - The option to disconnect from the computer exists on the Technic Hub only
    ([`pb_type_iodevices_xbox_controller.c#L463-L471`](https://github.com/pybricks/pybricks-micropython/blob/4104553405decb0384bcfb030fbfcb4b5a9854cc/pybricks/iodevices/pb_type_iodevices_xbox_controller.c#L463-L471)).
  - The SPIKE Prime's Bluetooth stack allows two host connections and two peripherals
    ([`prime_hub/pbdrvconfig.h#L30-L33`](https://github.com/pybricks/pybricks-micropython/blob/4104553405decb0384bcfb030fbfcb4b5a9854cc/lib/pbio/platform/prime_hub/pbdrvconfig.h#L30-L33)).
  - While the hub searches for the controller, its Bluetooth loop waits for the search to finish
    before it sends the next notification, such as program output
    ([`bluetooth.c#L644-L670`](https://github.com/pybricks/pybricks-micropython/blob/4104553405decb0384bcfb030fbfcb4b5a9854cc/lib/pbio/drv/bluetooth/bluetooth.c#L644-L670)).
- **So the first step of milestone 5 is a hardware check with MatPilot's own connection:** start a
  program that connects the controller and prints its sticks, and see whether the output keeps
  arriving. Record which sign "stick up" gives in the same run; the operator's script leaves it as
  a constant because the documentation does not say.
  - **Built 2026-11-06:** the example **Xbox controller check (no motors)** on `/program`, and its
    [checklist](compatibility.md#xbox-controller-check-milestone-5). Its lights also show which
    way up the hub's 5×5 lights are, the question simple check 8 left open.
  - **Run 2026-11-06 ([results](compatibility.md#xbox-controller-check-results)):** the controller
    connected, and the hub's Bluetooth light stayed blue, which in Pybricks v4.0.1 means a
    computer is connected. So the link most likely held, unlike the 2026-08 `pybricksdev` run.
    The stick sign and the lights' top side were not reported; the controller blocks' checks
    show both. (➡️ Both answered the next day, see the next point.)
  - **Run 2026-11-07 ([results](compatibility.md#xbox-controller-check-results)):** passed. The
    program's output kept arriving while the controller was connected, so the link holds; the
    top of the 5×5 lights is the end with ports A and B; pushing the stick away gives a positive
    `left_y` (reported as passed). Pairing the controller took several tries.
- (➡️ Not needed: the link held on 2026-11-07.) If the link drops, the "live telemetry in the browser" part of this milestone, and
  [ADR 0003](adr/0003-hub-direct-gamepad.md)'s note that the browser displays telemetry, need a
  new decision by the maintainer. The hub would still drive from the controller on its own.

### 6 · Offline PWA

Make the app installable and usable offline, including compilation. This milestone adds the service
worker that earlier milestones deliberately leave out.

### 7 · Robots and Mats (accepted 2026-11-07; 7a to 7d built)

Asked for on 2026-11-07: **Robots** and **Mats** beside **Blocks** in the top bar. A robot has
clear dimensions, wheels, motors, sensors and speed; a mat is a real-size PDF or picture; a robot
made in Robots runs on a mat in Mats. The maintainer pointed at their earlier project
[lumduan/wro-2026](https://github.com/lumduan/wro-2026), whose mat frame, PDF size rule, geometry
and WRO rule quotes are reused. [ADR 0016](adr/0016-robots-and-mats.md), accepted with every
recommended option on 2026-11-07, plans it in steps:

1. 7a: the Robots page and robot profiles, and a program on `/blocks` that uses a robot;
2. 7b: the Mats page: upload a PDF or picture at real size, view, place the robot, measure;
3. 7c: run a block program on the mat: the same Python as the hub, run by MicroPython in the
   page with a simulated Pybricks, played back on the mat;
4. 7d: the colour sensor reads the mat.

On 2026-11-08 (ADR 0016 amendment): a path from the Mats page goes into the tab the child has
open (main's program, or a block of your own in another tab), and the Robots page's **i** beside
Body and Wheels shows how to measure, with pictures and how to read a vernier caliper.

On 2026-11-10 (ADR 0016 amendment): the path has its own **Path** tab on the Mats page. Tapping
the mat still drives to each point; a point can also be backed up to, and a path takes drives,
turns, waits and speeds of its own, changed with pictures over the mat (a bar of moves, a round
handle that turns the robot with its angle shown, a handle that stretches a drive, a speed lever)
or with exact numbers in the list. The simulated drive base's speed limits were fixed on the way
(mm/s and °/s, as the firmware gives them), so "set movement speed" now changes the speed on the
mat.

Later in ADR 0016: the calibration helper, how sure the robot is (drift), and a path drawn on the
mat turned into blocks.

7a was built on 2026-11-07: the Robots page (profiles, a drawing to scale, speeds by the
firmware's cited rules, the turning circle, WRO 2026 checks, robot files) and the **Robot** choice
on `/blocks`, which sets the drive base of the program. Its
[checks](compatibility.md#robots-checks-milestone-7) are the maintainer's. 7b followed the same
day: the Mats page (a PDF at real size from its trim box, drawn by self-hosted pdf.js, or a
picture with its size typed in; areas; the robot placed, moved and turned, with the start-area
check; a ruler; mat files), with its own [checks](compatibility.md#mats-checks-milestone-7), which
passed with the real WRO 2026 PDF; GitHub Load and Save followed on every page. 7c, running a
program on a mat (its own Python in MicroPython in the page, played back on the mat), was built
the same day, and 7d too: the colour sensor reads the mat's picture by the firmware's cited
colour rules, and distance and touch sensors find the mat's edges and the solid objects marked on
it. The calibration helper followed: two short programs run from the Robots page, measured
with a tape measure, correct the wheel diameter and the axle track; then how sure a run is: 100
pretend runs from the robot's measured drift show where the real robot may end; and a path drawn
on the mat (click point by point) becomes "turn" and "move" blocks the Blocks page adds at the end
of main.
Building a robot from LEGO parts is milestone 10 ([ADR 0017](adr/0017-lego-part-builder.md)).

### 10 · Build a robot from LEGO parts (ADR 0017 accepted; steps 10a-1 and 10a-2 built 2026-11-08)

Asked for on 2026-11-07 as a future step: build the robot from parts, like BrickLink's tools, and
get its size, wheels and sensors from the model. It writes a robot profile (milestone 7), so
everything built for 7 keeps working. [ADR 0017](adr/0017-lego-part-builder.md), proposed
2026-11-08, holds the research (the LDraw part library: CC BY 4.0, about 147 MB, the SPIKE Prime
hub, motors, sensors and wheels all in it; BrickLink Studio exports LDraw) and recommends
importing a model exported from Studio, with a 3D view and the ports picked by the child, rather
than a builder of MatPilot's own. Accepted the same day ("continue with item 5, because it is a
very good feature"), and its first step built: on the Robots page, **Make from a LEGO model…**
reads a `.ldr` or `.mpd`, sizes every part from a table made from the whole LDraw library, finds
the drive wheels, the front, the drive motors (and which one is turned round), the other motors
and the sensors, and fills in the robot profile once the child has picked the ports. The robot
keeps its model. The second step followed the same day: the model drawn in 3D with three.js and
the SPIKE Prime and Technic parts' LDraw shapes, served from this site. Its
[check](compatibility.md#robots-checks-milestone-7) (10) needs a Studio export of the real robot.

### 8 · Edit the Python on the Blocks page (built 2026-11-07)

Asked for on 2026-11-07: edit a tab's Python on `/blocks` and turn it back into blocks; Python that
is wrong, or has no block, is marked in red where it is wrong and never replaces the blocks.
[ADR 0014](adr/0014-python-editing-on-blocks-page.md), accepted with every recommended option and
built the same day. Every block has a reader, kept in step with the generator by a test that reads
every toolbox block back. The maintainer tried the
[checks](compatibility.md#python-editing-checks-milestone-8) the same day and asked for
suggestions with help, and for comments that are kept; both were added (checks 10 to 12).

### 9 · AI helper with any provider (explain and review built 2026-11-07)

Asked for on 2026-11-07: AI that explains, reviews and writes code through an API, so that
children learn to prompt, and not tied to one provider (OpenAI, Anthropic, DeepSeek and others).
[ADR 0015](adr/0015-ai-helper.md), accepted with every recommended option: provider-neutral core,
bring-your-own key set by an adult, a fixed list of provider origins in the CSP, hint mode for
children, and every answer checked like a person's code. Explain and review need only 4; writing
code needs 8, so 9 cannot be finished before 8.

Built on 2026-11-07: the **AI helper** panel on `/blocks` with Explain and Review, for Anthropic,
OpenAI and DeepSeek through their official SDKs (loaded only when used), the adult's settings
(key, model from the provider's list, language, questions a day), the prompt checklist, "What the
AI sees", answers marked as from an AI with **Line N** links into the Python, tokens per answer,
and the prompt journal. Tested with a fake provider in the browser; the
[checks](compatibility.md#ai-helper-checks-milestone-9) with a real key are next. The write mode
is not built.

### 11 · Connect with a USB cable (ADR 0018; built and tried on the hub 2026-11-08)

Asked for on 2026-11-08: "besides Bluetooth, support connecting over USB too". Pybricks has a USB
link on SPIKE Prime from v4.1.0 (v4.1.1 fixed lost replies); MatPilot's tested v4.0.1 only charges
over USB. The hub is a USB serial port, so the page uses Web Serial; the commands and events are
the Bluetooth ones in COBS frames ([protocol](protocol/pybricks-usb.md)). A **USB** button beside
**Connect hub** (when the browser has Web Serial) connects over the cable; uploading, running,
stopping, input, live values and the calibration helper work the same way. Next: the maintainer
updates the hub with Pybricks' installer and runs the
[USB checks](compatibility.md#usb-connection-checks-milestone-11). The tested baseline moved to
v4.1.3 on 2026-11-08 (the maintainer's decision), with every firmware citation re-checked there;
the Bluetooth checks are to be run again on it. **Tried the same day:** the maintainer updated
the hub and reports that USB and the main Bluetooth features work on v4.1.3
([results](compatibility.md#usb-results)).

### 12 · LEGO MINDSTORMS EV3 (ADR 0019 accepted 2026-11-08)

Asked for on 2026-11-08 as a plan. Pybricks v4 runs natively on the EV3 (no SD card); over USB it
speaks exactly milestone 11's protocol, and over Bluetooth it is Classic RFCOMM, reached with Web
Serial after pairing in the operating system. Its Python differs (EV3Brick with a screen and no
IMU, ev3devices with gyro and infrared sensors, ports A–D and S1–S4), so EV3 programs need their
own blocks. [ADR 0019](adr/0019-ev3-support.md) proposes four steps (hub type and USB, EV3 blocks,
Bluetooth, the rest of the app) and lists the maintainer's decisions.

**Accepted 2026-11-08:** the maintainer said to start (D1) and that programs and robots
remember whether they are for SPIKE Prime or EV3 (D3), and asked for the steps to put Pybricks v4
on an EV3. **Built the same day:** those steps, on the Docs' Get started page ("LEGO MINDSTORMS
EV3 (coming soon)"), following Pybricks' installer, with what to do about an ev3dev microSD card
([check](compatibility.md#ev3-checks-milestone-12)). Next: 12a, the hub type and USB. D4
(Bluetooth for EV3 after USB), D5 (Pybricks v4.1.1+ only) and D6 (extras) wait for the
maintainer; their recommendations stand.

### 13 · Physics on the mat (ADR 0020 accepted 2026-11-30)

Asked for on 2026-11-29 as a plan: a robot that grabs an object and lets it go, where the child
designs both the robot and the object in BrickLink Studio. Today's run on a mat is kinematic: the
robot moves exactly as told and passes through solid objects. three.js only draws, so physics
needs a physics engine as well, served from this site like MicroPython (three.js's own bridges
load their engines from CDNs, which the CSP forbids). [ADR 0020](adr/0020-physics-on-the-mat.md)
proposes five steps:

- 13a: solid objects, and motors that stall by the firmware's rule;
- 13b: a 3D playback of the run;
- 13c: moving parts;
- 13d: grabbing and letting go by "glue";
- 13e, later: a grip held by friction, and how sure a run is with objects.

**The maintainer said on 2026-11-29 that it will be built** ("ยังไงก็ต้องทำอยู่แล้ว"). D6 was
answered the same day: weights are typed in grams, and the heavy SPIKE parts (the hub, the motors
and the sensors) are weighed once on a kitchen scale into a table that places the centre of mass.

**Accepted on 2026-11-30, every decision as recommended:**

- D1: start now, with the real-mat checks of 7 and 10 alongside;
- D2: Rapier's deterministic build;
- D3: glue first;
- D4: moving parts as Studio submodels with their origin on the axle;
- D5: boxes and cylinders;
- D7: a kinematic robot;
- D8: How sure with objects later;
- D9: not in the first usable release.

Physics gets **no page of its own**. It goes into the Mats, Robots and Blocks pages, with a "try
the mechanism" corner in the Robots page's model dialog.

A **clickable mockup** with two example LEGO models (a claw robot and a game block, which
MatPilot's reader reads correctly) waits for the maintainer's try. Its findings go into the ADR;
then 13a starts with the engine trial (load time on a school laptop, a box pushed, a claw
closing).

**13a was built on 2026-11-30**, overnight at the maintainer's request:

- solid objects with a shape, a height, a weight and Fixed on the Mat tab;
- the robot pushes the weighed ones (Rapier's deterministic build, served from `/vendor/rapier/`)
  and is stopped by the walls, the fixed ones and what it cannot push;
- its wheels then stop and its motors stall by the firmware's rule, so `run_until_stalled()` and
  `stalled()` work, and a blocked `straight()` keeps the program waiting as on the hub;
- a Physics switch on the Run tab, and the run's review says what was touched, pushed and stalled;
- the same day, two blocks in Motors: “motor … run … until it stalls, strength … %” (one motor at
  a time; it then holds the motor there) and “motor … is stalled”. On the mat only a wheel motor
  could stall then; moving parts came the next night (13c, below).
- 2026-12-01, the maintainer's interim choice for D6: a robot made from a LEGO model gets its
  parts' published weights added up (LEGO's figure for the hub, BrickLink's catalogue for the
  rest, a guess by size for parts without one), until the SPIKE parts are weighed; check 23.
- 2026-12-01, asked for by the maintainer: “the robot is stuck” in Movement
  (`DriveBase.stalled()`), with “start moving backward” and “stop moving” in the toolbox, to back up
  until the wall stops the robot.

The choices made while building it are in ADR 0020, "Step 13a, built"; checks 18–21 in
[compatibility.md](compatibility.md) are the maintainer's.

**13b was built the same night:** the playback bar's **3D** button shows the run in 3D on the
mat's own picture, with the walls, the objects (the pushed ones moving), and the robot as its
LEGO model (or a box), the camera following it.

### 14 · Knowing where the robot is (ADR 0021 accepted 2026-11-30; built 2026-11-30)

Asked for on 2026-11-30: the Path tab should have what competition robots use to find their place
again: follow a line (usually black, in a colour the child sets), read the floor's colour to know
where the robot is, and drive into the mat's wall to reset its position. A robot that only drives
and turns drifts, and the error adds up; a reset ends where a line or a wall is, whatever happened
before. [ADR 0021](adr/0021-find-the-place-on-the-mat.md) proposes five steps:

- 14a: the mat's walls stop the robot in the run, and "square up on the wall";
- 14b: the line's colour (picked on the mat picture, measured on the real mat), and "move until
  it sees the line" or a colour;
- 14c: "line up on the line" with two colour sensors;
- 14d: "follow the line" for a distance or until a crossing line;
- 14e: how sure on the Path tab, where the spread grows along drives and turns and shrinks at
  each reset.

14c and 14d need 14b; 14a needs nothing else. The maintainer asked for the design before any
building ("ถ้ามีอะไร เสนอก็ เสนอมาก่อนได้เลย"). D1 was answered the same day ("เห็นด้วยตามที่แนะนำ"):
build it, in the order 14b, 14d, with 14a beside them, then 14c and 14e. A clickable mockup came
next, at their request; what it found is in the ADR. After trying it they accepted D2 to D8 as
recommended ("ทำต่อตามที่แนะนำมาได้เลย ลองเล่นแล้วโอเค").

**14b was built on 2026-11-30:**

- lines picked on the mat's picture (an estimate) and measured on the real mat with the hub's live
  values (kept per robot);
- the blocks "set the line" and "move … until … sees …";
- **To a line** on the Path tab, which plans where the robot stops from the mat's picture and
  says what may go wrong.

**14d followed the same day:** "follow the line" for a distance or until a second sensor meets a
crossing line, and **Follow line** on the Path tab, which draws the curve the robot drives.

**14a too:** the mat's walls stop the robot in a run (it turns flat against a wall it pushes
into), **Walls round the mat** on the Mat tab, "square up on the wall", and **Wall** on the Path
tab; every move now says when it would sweep the robot into a wall. **And 14c:** "line up on
the line" and **Line up**, which square the robot to a line with two colour sensors. **And 14e:**
how sure on the Path tab, from pretend runs that run the moves, so the spread shrinks at each
reset; a reset that does not reset is flagged.

**Amended the same day:** following with two sensors, the line between them, after a
simulation on the WRO 2026 Junior mat showed it about twice as steady as one sensor on an edge,
steady up to 400 mm/s, and never lost from a slanted start. "Follow the line between …", the
Path tab's choice for it, and a warning when the sensors are too far apart or too close for the
line's width (measured on the picture).

Their [checks](compatibility.md#finding-the-robots-place-again-milestone-14) on the real mat are the
maintainer's. The wall rule of 14a is a
small forerunner of milestone 13's step 13a, which would replace it.

## Keeping this roadmap current

Any change that completes or materially advances a milestone must update this file in the same pull
request: the diagram node text and class, the table row, the bottleneck statement if it changed, and
the "Last reviewed" date. A roadmap that disagrees with the code is a bug.
