# ADR 0059: Draw with the robot

- Status: **Accepted** 2027-01-01, as built (proposed 2026-12-31). A pen on a real robot is still to be tried.
- Date: 2026-12-31
- Builds on:
  - [ADR 0022](0022-learn-course.md): a level's page, its blocks and its run;
  - [ADR 0033](0033-projects-in-learn.md), "What the robot cleans goes": a picture on the mat that
    changes as a run plays;
  - [ADR 0054](0054-levels-without-3d.md): what a run's view gains is drawn from above too;
  - [ADR 0055](0055-todays-level.md): a level beside the course.

## Context

Everything on the Learn map is a task: a goal, a check, stars. There is no place to play, where a
child makes something of their own and nothing is right or wrong. Drawing with a robot is the oldest
such play there is: Logo, a language for children that Seymour Papert helped to make in 1967, drove a
"turtle" that was first a robot on the floor
([Logo Foundation](https://el.media.mit.edu/logo-foundation/what_is_logo/history.html)), and later
floor turtles drew with a pen
([cyberneticzoo.com](https://cyberneticzoo.com/cyberneticanimals/1969-the-logo-turtle-seymour-papert-marvin-minsky-et-al-american/)).
It shows what a loop is for, and what an angle is, at a glance.

## Decisions

**D1. A page of its own, `/learn/draw`, "Draw with the robot".** The robot stands in the middle of an
empty mat and leaves a coloured line where it drives, from the point between its wheels. It is one
line, never lifted: a real robot with a pen taped to it cannot lift the pen, so there is no block for
that, nor one for the colour. The program runs on the real robot as it is.

**D2. It is a level that asks nothing.** `Level.free` (`src/lib/learn/draw.ts`) keeps the course's
page, blocks, simulation, Python view, Step by step and hand-over to the Blocks page. Where a level
has its goal, its verdict and its help, `LevelPlayer` shows what the page gives it (`FreeParts`), so
no other level changes. It is in no unit: never in the counts, the stars, Carry on or a certificate.
The child's program is kept as a level's is, and so it is in the backup.

**D3. Eight blocks:** move, turn, repeat, and a variable with a random number, which is what a spiral
or a surprise needs. Run draws a line and a corner at once: the beginning of a square.

**D4. The line's colour is chosen beside the views' buttons:** six colours of the site's palette, and
a rainbow that changes along the way, which is what the page starts with. It is kept on the device.
Another colour paints the line that is there, with no new run. It is paint for the eye: the colour
sensor does not read it (there is no sensor block here).

**D5. Six pictures to try:** square, triangle, star, circle, flower, spiral. A press puts the
picture's dots on the mat, another takes them away. The page never shows the program for one and never
says whether the drawing is like it.

**D6. When the run is over the drawing is there, with Save the picture:** a square PNG, the line alone
on white from straight above, with a small matpilot.org. It is made in the browser and goes to
Downloads, or to the Share sheet of a phone or tablet. Nothing is sent by MatPilot.

**D7. The way in is one card on the Learn map, after unit 2 (Loops),** whose "repeat" is what a
drawing is made of. It is not at the map's top, and has no number.

**D8. No Thai address of its own.** `/th` (ADR 0048) is for the pages a grown-up may look for; this
one is a level's page, and like those it opens in the device's language at its one address.

## How the line is drawn

`drawn-line.ts` makes the line's points from the run's frames, once: a turn on the spot adds none.
`paper-picture.ts` puts them on the mat as overlays, as the dust of project 6 is, in tiles of 300 mm:
each tile paints only what the robot has added since the last picture, and is cleared only when the
time goes back or the colour changes. Both views, 3D and from above, draw the same overlays.

Measured in the tests' simulation: a square of 200 mm takes the robot 8 seconds, a star 13, a circle
of 36 steps 21, and a flower of eight squares of 150 mm 62. A run may be 120 seconds (a level has 30
unless it says more): twelve squares of 200 mm take 103. A program without an end stops by itself
after that, with its drawing. The page plays at twice the speed until another is chosen.

A run is worked out before it plays. An endless program of short moves takes the development server
about 4 seconds of work for its 120, and a run may keep a device working for 60 seconds here (30 on a
level), so a device some fifteen times slower still draws it. One slower than that is told that the
drawing is too long for it, and to try fewer repeats: a level's words for such a run, that a loop may
be empty, would not be true.

## Left out

- **A verdict, a kind word or a sound at the end.** Praise is a judgement too.
- **An "Again" button beside the drawing.** Run is beside it, and Watch again plays the same run.
- **Blocks of your own, "forever" and a curve block:** a circle from 36 small steps shows more, and
  the Blocks page has them all.
- **Sharing a drawing by a link:** the program goes to the Blocks page with On the real robot, and
  its Share is there.

## What is not known

Nobody has yet taped a pen to the course's robot and drawn with it. The page says "you can try it",
and promises nothing. On a real mat the wheels slip and the pen drags, so a square will not close as
the simulated one does.
