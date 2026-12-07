# ADR 0027: Know where you are, like a navigator

- Status: **Proposed** 2026-12-07, for the maintainer to decide D1 to D7 after trying a clickable
  mockup: https://claude.ai/artifact/FQh9b8x7BiZnfYxrGziMw7 (a WRO table with the robot, where it
  thinks it is, and switches for the gyro and the line corrections; the experiment's model).
- Date: 2026-12-07
- Builds on:
  - [ADR 0025](0025-tasks.md): "at the same time" and the "when" block, which let a robot keep
    track of itself while its program does its job;
  - [ADR 0021](0021-path-resets.md): the lines on a mat, picked on its picture and measured on
    the real mat (`src/lib/mats/lines.ts`);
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
