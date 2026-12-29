# ADR 0047: Robots on tracks

- Status: **Proposed**, built as a draft to look at. The maintainer asked on 2026-12-29 whether a
  child's robot with two motors, on belts like a tank's, can be used with MatPilot, and wanted to see
  it drawn before deciding.
- Date: 2026-12-29
- Builds on:
  - [ADR 0016](0016-robots-and-mats.md): robot profiles, the ROBOT frame, Measure on the floor, and
    running a program on a mat;
  - [ADR 0017](0017-lego-part-builder.md): a robot from its LEGO model;
  - [ADR 0027](0027-navigation.md): the drive base and the hub's gyro;
  - [ADR 0029](0029-languages.md): every word in English and Thai.
- **Nothing here was tried with a real robot.** What a run on the real hub must show is listed at the
  end.

## Context

On the hub, a robot on tracks is a drive base: a motor for each side, and Pybricks' `DriveBase` turns
"200 mm" and "90 degrees" into motor angles from a wheel diameter and an axle track
([`pb_type_drivebase.c`](https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/pybricks/robotics/pb_type_drivebase.c)).
So the answer to the question was yes, with the right two numbers. But the site knew only wheels: it
asked for a "wheel axle", drew two wheels, and said nothing about the one thing that is different.

**What is different is the turn.** A wheel turns on one spot of the floor. A belt lies along the floor
and has to be dragged sideways to turn at all. The published work says:

- _Tracked Vehicles_, ENAE 788X lecture 10, University of Maryland, 2024
  ([slides](https://spacecraft.ssl.umd.edu/academics/788XF24/788XF24L10.tracks.pdf)): in a turn the
  outside track always slips; slip makes the turn wider and slower (p. 24-25). The resistance
  depends on the ground and the belt: for rubber tracks 0.65 to 0.66 on hard ground, 0.67 to 1.14 on
  grass (p. 18). With the weight spread evenly and at low speed the robot turns about the middle of
  the length on the ground (p. 19).
- S. Rabiee and J. Biswas, _A Friction-Based Kinematic Model for Skid-Steer Wheeled Mobile Robots_,
  ICRA 2019 ([paper](https://amrl.cs.umass.edu/papers/icra2019_skid_steer_kinematics.pdf)): the usual
  model keeps the two-wheel formula with a wider track, B·χ, where χ depends on the terrain and is 1
  or more; 1 means no slip.
- J. L. Martínez and others, _Approximating Kinematics for Tracked Mobile Robots_, IJRR 24(10), 2005
  ([DOI](https://doi.org/10.1177/0278364905058239)): slip makes the exact motion hard to predict from
  the belts' speeds, and constant values fitted for one terrain give an approximate model.

Three things follow, and they are all this page says about slipping:

1. The robot turns less than its motors count. How much is **measured, never guessed**: no figure for a
   LEGO belt was found, so the site gives none.
2. One number, a wider axle track, puts turns on the spot right on one floor. It is not right for
   another floor, nor exactly right for every curve.
3. The point the robot turns about is the middle of what lies on the floor, not the motor's axle. This
   is what a child is most likely to get wrong, and it is where every sensor's place is measured from.

## Options

**A. Only words.** A paragraph in the Docs: type the wheel with its belt as the wheel, then press
Measure on the floor. No code. But the page would still ask for an axle, draw two wheels, and the
robot's outline, its room to turn and its run on a mat would be wrong by the length of the belts.

**B. A choice on the Robots page, and the drive base as it is. Recommended, and built.** The same
robot, with a few numbers more. Programs and the simulation keep the two numbers they have always
used.

**C. A model of slipping in the simulation.** The robot on the mat would turn less, as the real one
does. It needs friction numbers for LEGO belts on a printed mat, which nobody has published that we
found, so it would show a guess as if it were known.

## Decision

### D1. Wheels or Tracks: two pictures to press

The Wheels part of the Robots page is now **Wheels or tracks**. Wheels is the default. **Tracks** (_like
a tank or a digger_; in Thai สายพาน) starts from the numbers that are there, and pressing Wheels again
gives back the very same robot.

The boxes ask only for what a ruler can find, each with its numbered arrow:

| Box                                 | What it is                                                   |
| ----------------------------------- | ------------------------------------------------------------ |
| 1 Wheel with its belt               | how tall the wheel the motor turns is, belt and all          |
| 2 Belt width                        | one belt, from side to side                                  |
| 3 Belt to belt                      | left edge to left edge, which is also middle to middle       |
| 4 Belt on the floor                 | how long the part that lies flat is                          |
| 5 Middle of the belts from the back | where the robot turns; the body part's axle box is not asked |

How to find 4 and 5 is in the "i": push a sheet of paper under the belt from each end until it stops.
The gap between the sheets is 4, and halfway between them is 5.

### D2. The ruler's numbers are for drawing, the measured ones for driving

`RobotProfile` gains `tracks: { heightMm, apartMm, onFloorMm, gyro }`, there only for a robot on tracks.
`wheels.diameterMm` and `wheels.trackMm` stay what a program's `DriveBase` is told.

They start equal. After **Measure on the floor** they differ: a robot that made 6 of 10 turns has a
120 mm gap on the ruler and an axle track of 200 mm for its programs. Drawing it 200 mm wide would be
wrong, and so would checking it against a competition's size. So the drawings, the outline, the room to
turn, the rules checks and what it can bump into on a mat use the ruler's (`runningGear` in
`src/lib/robots/shape.ts`); programs, paths, speeds and the simulated drive use `wheels`. Typing another ruler
number puts both back to the ruler's, since what was measured was for other belts. A line under the
note says which numbers programs use now.

Measure on the floor accepts down to a quarter of the turns it asked for (wheels: half), and offers 3 to
12 turns.

### D3. One note, with the button

"Put your hand flat on the table and turn it: your fingers rub sideways", with a small picture, and the
button that starts Measure on the floor. No percentages.

### D4. Programs for a robot on tracks steer by the hub's gyro

Setup gets one line, right after the drive base is made:

```python
robot.use_gyro(True)  # belts slip as they turn, so the gyro steers
```

Why. With it the drive base takes its heading from the hub's 3D gyro heading in place of the motors
([`pb_type_drivebase.c#L448-L465`](https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/pybricks/robotics/pb_type_drivebase.c#L448-L465),
[`drivebase.c#L180-L189`](https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/lib/pbio/src/drivebase.c#L180-L189)).
A turn then ends when the robot has turned, on any floor and in any curve, which one axle track cannot
do (Context, 2). The call stops the drive base when it changes the mode, and does nothing when the mode
is already right
([`drivebase.c#L374-L399`](https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/lib/pbio/src/drivebase.c#L374-L399)),
so it is safe in Setup and beside the navigator, which makes the same call.

Measuring stays useful: the wheel's size is still what makes distances right, and the motors still get
their speeds from the axle track.

- **Small.** One line from one function (`gyroSteering`), used by the blocks' generator and by a path's
  program. Setup is not read back from Python, so the readers did not change. Stepping, Debug, `run_task`
  and the simulation needed nothing.
- **Every other robot's Python is the same, letter for letter.** `src/lib/blocks/tracks.test.ts` makes every
  toolbox block's program for a robot on wheels and on tracks, and the difference is this line alone.
- **A tick box switches it off** (`tracks.gyro`), and then the Python is a wheeled robot's.

What can go wrong with it, and what the page does:

| What                                                                                                                                                                                                                                                                                                                      | What the page does                                                                                                     |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| The hub stands on its end. The heading is the hub's x axis seen from above ([`imu.c#L240-L262`](https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/lib/pbio/src/imu.c#L240-L262)), and an axis that points straight up has no direction. Lying flat or on its side, it works. | the tick box's hint says to untick it                                                                                  |
| The two cables are swapped, or the wrong motor is the turned-round one. The robot then turns away from where it should face, and by the control's own logic goes on. This is worked out from the code above, not seen on a robot.                                                                                         | the hint names **It drives the wrong way?…**, whose program never uses the gyro, and neither does Measure on the floor |
| Pybricks says the gyro can be "a few degrees off for big turns" ([documentation](https://docs.pybricks.com/en/latest/robotics.html)).                                                                                                                                                                                     | nothing: it is less than belts slip, or so we expect; to be measured                                                   |

### D5. Drawn on belts wherever a robot without a LEGO model is drawn

The Robots page, the mat from above, and a run in 3D. In 3D each belt goes round two wheels with bars, and
its cleats move along it as far as that side's motor turned (`src/lib/ldraw/belts.ts`). The box that stands for
the body is left open above the belts, since a run is looked at from above and the body hid them.

**A run on a mat does not slip**, and says so: "Real belts rub sideways in every turn: this run does not
show that." The typical drift figures ([ADR 0027](0027-navigation.md)) are from robots on wheels, and for a robot
on tracks they are called a guess.

### D6. Files: a robot on tracks is version 3, a program with one version 4

| Saved as                                      | What an older copy of MatPilot does with it                                                     |
| --------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| a robot on wheels, version 2 as before        | opens it: the file is the same, byte for byte                                                   |
| a robot on tracks, version 3                  | refuses it: "saved by a newer MatPilot. Reload the page"                                        |
| a program whose robot is on tracks, version 4 | refuses it in the same words; a program link and a backup hold the same files                   |
| the robots kept in this browser               | shows it on wheels, with the program's two numbers, and leaves the belts out when it next saves |

Refusing is on purpose: an older page would drop the belts in silence and make Python that turns too
little. The last row has no version to refuse by. It is met only when one browser goes back to an older copy
of the site, such as an offline copy that has not updated.

Files from before open unchanged, with no belts.

### D7. A robot from a LEGO model is on wheels

Tracks is shown, off, with the reason under it. Using a model's numbers on a robot on tracks puts it back
on wheels, and "What changes" says so first.

## What is not built

- **A LEGO model on tracks.** The model reader looks for two drive wheels on motor shafts. For tracks it
  would have to know the belts' parts, find the wheels inside them, and take the flat length from the
  outermost wheels that touch the belt's lower side. The LDraw library has both kinds of belt: links that clip
  together ([3873](https://library.ldraw.org/library/official/parts/3873.dat),
  [57518](https://library.ldraw.org/library/official/parts/57518.dat),
  [88323](https://library.ldraw.org/library/official/parts/88323.dat), "Technic Chain Tread"), and
  one-piece tracks put together from straight and bent segments
  ([53992k01](https://library.ldraw.org/library/official/parts/53992k01.dat)). Before starting, a real model of a
  child's robot on tracks is needed, to see how Studio exports one.
- **Slipping in the simulation** (option C).
- **Four driven wheels, and omni wheels.** Pybricks' `DriveBase` has a left and a right motor and no others.
  The motor blocks can already run several motors at once (⊕), but the movement blocks, a path and the drive base know
  two. Omni wheels drive sideways, which needs
  every motor worked out on its own; that is another kind of robot, and another ADR.
- **Belts with a raised front or back** (a triangle, as on some diggers) are drawn as a flat oval.
- **The balance note** belongs to a LEGO model, so a robot on tracks has none.

## Checks for a real robot

1. Tracks, sizes by ruler, gyro off: "turn 90" ten times. How many turns does it make?
2. Measure on the floor, both runs, then check 1 again, on a table and on a carpet.
3. Gyro on: "turn 90" four times, on both floors. Does it end the way it started?
4. A square of 300 mm, gyro on: does it close?
5. Cables swapped, gyro on: does it spin as D4 says, and does the hint help?

## Questions for the maintainer

| #   | Question                                                                 | Recommendation                                                                            |
| --- | ------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------- |
| Q1  | Is the choice, the picture and the note what you had in mind?            | Look at the preview first; everything below can change after                              |
| Q2  | May programs for a robot on tracks steer by the gyro, on from the start? | Yes, with its tick box, once checks 1, 3 and 5 are done. Until then this stays off `main` |
| Q3  | Does anybody have belts to try it with?                                  | Needed before `main`: no part of it has met a floor                                       |
| Q4  | LEGO models on tracks?                                                   | Later, when a child's own model on tracks is there to read                                |
| Q5  | Omni wheels and four motors?                                             | Not with this. Ask for it on its own; it changes the blocks, not only the robot           |
| Q6  | Should a level in Learn have a robot on tracks?                          | No. The course is one robot that every child can build                                    |
