# ADR 0010: Simple blocks with pictures, beside the detailed blocks

- Status: Accepted. ➡️ Built 2026-11-05 (PR #15: `simple-definitions.ts`, `simple-generator.ts`,
  `simple-toolbox.ts`, `fields/`); the amendments in PRs #44, #50, #62 and #108
- Date: 2026-11-05

## Context

After the first run of `/blocks` on a hub, and before the next round of hardware checks, the
maintainer asked for simpler blocks (2026-11-05):

- movement blocks with a picture that shows how they work and where the motors connect;
- turns shown as an angle, clearly, because some children cannot yet work with bare numbers;
- motor power as a slider, like the throttle lever of an aircraft, from 0 to 100 %;
- the hub's 5×5 lights as a grid to tap.

The maintainer named the LEGO SPIKE app as the example of what is easy for a beginner (their
child's first programming), and said MatPilot does not need to copy it in everything. **The
detailed blocks must stay:** experienced users prefer them because they are more precise.

- The detailed blocks ([ADR 0008](0008-block-editor.md)) name devices as typed variables, created
  in a "set up" block. That is two steps before anything moves, and their inputs are numbers in
  Pybricks units (degrees per second, milliseconds).
- MatPilot builds its own blocks and copies no artwork, icons or text (ADR 0008). The pictures
  below are drawn for MatPilot; the hub drawing follows only the port letters printed on the hub.

## Decision

1. **Two block sets in one toolbox.** The simple categories come first: Movement, Motors, Light,
   Sound, Control, Sensors, Operators and Variables. Then **Advanced**, which folds open like
   MakeCode's, holds the detailed categories unchanged: Setup, Output, Input, Flow, Data and Other.
   Both sets can be used in one program. ➡️ Later decisions added simple categories (Conditions,
   below; Controller, Functions, Messages and Where am I in later ADRs);
   `src/lib/blocks/simple-toolbox.ts` holds the list.
2. **Simple blocks choose a device by port**, not by name.
   - The generator creates one device for each port the program uses, for example
     `motor_a = Motor(MOTOR_A_PORT)`, with the port in Config. Hub code rules 3 and 4 still hold.
   - These problems disable Run until they are fixed: a port used for two kinds of device; a port
     the "set up" block already uses (use that device's blocks instead); a port that drives the
     robot's wheels.
3. **Pictures instead of bare numbers** (`src/lib/blocks/fields/`). Each opens as a Blockly
   drop-down in the block's colour:
   - **ports:** a drawing of the hub with A to F where they are printed. With a hub connected,
     each port says what is plugged into it ([ADR 0009](0009-live-device-values.md)), and new
     blocks from the toolbox take a port where a matching device is plugged in;
     ➡️ since 2026-12-19, with a robot chosen for the program, new sensor and motor blocks take
     the robot's ports first, and the drawing names each of the robot's ports ("left colour
     sensor"); without a robot, as here ([ADR 0016](0016-robots-and-mats.md), the amendments of
     2026-12-19);
   - **movement motors:** tap the left wheel's port, then the right wheel's;
   - **turn:** a dial with the robot seen from above, turned to where it will face, in 5° steps,
     with presets;
   - **steering:** the path the robot will drive, from spinning left to spinning right;
   - **speed, volume and brightness:** a lever from 0 to 100 %;
   - **pictures for the 5×5 lights:** tap or drag to draw, with ten brightness levels;
   - **direction arrows and colour swatches** as picture menus.

   Turn, steering and percentages are numbers underneath, in shadow blocks, so a variable can
   replace them. Every picture also works with the keyboard and has spoken labels.

4. **Movement drives a Pybricks `DriveBase`.**
   - "set movement motors" (default A + B) and "set wheel size" (default 56 mm wheels, 112 mm
     apart) apply to the whole program and become Config, in millimetres
     ([ADR 0004](0004-millimetre-units.md)). A second one with different values is a problem.
     ➡️ Since 2026-11-07 a program's robot gives these values when the blocks are not there, and
     the blocks still win ([ADR 0016](0016-robots-and-mats.md), D4); since 2026-12-19 a new "set
     movement motors" block starts on the robot's wheels.
   - The left motor counts counterclockwise as forward. That fits a robot whose two motors face away
     from each other, the usual build; a robot built the other way swaps the ports.
   - Rotations become millimetres through the wheel size.
   - Speed is a share of the drive base's top speed, at least 5 %, because the hub refuses a speed
     of 0. Until it is set, Pybricks' defaults apply: 40 % straight and 33 % turning.
   - Steering s keeps the outer wheel at the set speed and moves the inner wheel at
     (1 − 2|s|/100) of it: 0 drives straight, 50 stops the inner wheel, 100 spins on the spot.
   - Turns use the wheel motors' angles, not the hub's gyro (Pybricks' default). With the gyro, a
     turn on a bench would never end, because the hub itself does not turn.
5. **Motor speed** is a share of the motor's top speed, 50 % until a block sets it. Waits in the
   simple blocks are in seconds; the detailed blocks keep milliseconds.
6. **One simple block may make more than one line of Python.** This amends ADR 0008 decision 2
   (one block, one Pybricks call) for the simple blocks only: "move for 2 seconds" drives, waits
   and brakes; steering and speed call helper functions in a Helpers section. Every Pybricks name
   they use is still cited in `src/lib/blocks/pybricks.ts`.
7. **The "set up" block is optional.** Only "when the program starts" is required. A saved "set up"
   block may now be deleted, and Advanced › Setup offers a new one when there is none. This amends
   ADR 0008 decision 3 (the "set up" block was always present).
8. **The starter program is made of simple blocks** and behaves as before: motor A turns a quarter
   turn four times while its angle is plotted.

## Consequences

- A generated program has the sections Config, Setup, Helpers (when needed) and Main. `finally`
  stops the drive base and every motor.
- **Tests:** every simple block is generated into a program that compiles with the real compiler;
  the drive base program is compared line for line; the problems, the toolbox's port choices and
  the fields' limits have unit tests. The pictures were checked in a headless browser.
- **Hardware checks:** the simple-block and advanced checklists in
  [compatibility.md](../compatibility.md#simple-blocks-checks-milestone-4).
- **Not in this first set:**
  - event blocks such as "when the colour sensor sees red", which need tasks
    (ADR 0008 decision 9); ➡️ built 2026-12-07 as "when ⟨question⟩" ([ADR 0025](0025-tasks.md),
    step 15c, PR #189);
  - a motor "go to position" block with a dial; ➡️ built 2026-12-03 with a number, not a dial
    (the amendment of 2026-12-03 below);
  - turns with the gyro, for a later step with a built robot. ➡️ No gyro-turn block yet; a
    program with the "Where am I" blocks steers by the gyro (`use_gyro(True)`,
    [ADR 0027](0027-navigation.md) D2).

## Amendment (2026-11-08): Conditions and "switch on"

The operator could not find the condition blocks: "if" and "if … else" were in Control (as in the
LEGO SPIKE app), and the comparisons in Operators. Asked for "if, else, switch":

1. **A Conditions category**, after Control: "if", "if … else" and "if … else if … else"; two
   "switch on" blocks; the true-or-false questions (colour sensor sees, closer than, pressed, hub
   button, compare, and, or, not, true); the colour blocks; and one idea (red light when something
   is close). Control keeps its "if" blocks, so nothing moved.
2. **"switch on"** (`src/lib/blocks/switch.ts`) checks one value once, then does the case it
   equals, or "otherwise". ⊕ adds a case like the one before it (the next colour or number), ⊖
   removes the last one and leaves its blocks loose on the workspace; Undo takes either back.
   Its Python is the `if … elif … else` the other blocks already make, on `switch_value`, a name
   the program reserves, set just before (no `match` statement, so nothing new for the hub). Reading the value once keeps a
   changing sensor from matching two cases or none; a switch inside a case sets it again, which is
   safe because no further case is checked once one is chosen. The Python editor reads that shape
   back into the block ([ADR 0014](0014-python-editing-on-blocks-page.md)).
3. **Two colour blocks** for it: "colour sensor D colour" (`colour_sensor_d.color()`) and a colour
   swatch (`Color.RED`), with the colours `ColorSensor.color()` reports, already cited in
   `src/lib/blocks/pybricks.ts`. Advanced › Flow gains "if … else if … else" and a number "switch
   on".

Check: simple blocks check 11 in [compatibility.md](../compatibility.md#simple-blocks-checks-milestone-4).

## Amendment (2026-11-08): searching the blocks

The maintainer's child could not find the "wait" block (the maintainer found it through the
Python), and asked to search. A **search box** now sits at the top of the block categories
(`src/lib/blocks/search.ts`), as in MakeCode; the LEGO SPIKE app has none, but keeps "wait 1
seconds" in Control, and so does MatPilot. Typing shows every matching block from every category,
under its category's name, as the category would offer it (the hub's ports, the robot's wheels):

- by the block's own words ("wait", "turn", "motor A");
- by other words for what it does: "sleep", "pause" and "delay" find wait, "loop" finds the
  repeats, "switch" and "if" the conditions;
- by the Python it makes ("straight", "run_angle", "print"), from the Python editor's vocabulary,
  loaded only when the search is first used;
- in either spelling (colour or color, grey or gray, centre or center).

Movement also offers "stop moving" then "wait 1 seconds" as a pair, for a robot that should stop
for a moment. Check: simple blocks check 12 in
[compatibility.md](../compatibility.md#simple-blocks-checks-milestone-4).

## Amendment (2026-11-29): several motors at once

The maintainer's child wanted two motors that are not the wheels (an arm, a claw) to turn
together, each its own way. They looked in **Motors** and found one motor per block. "motor C run
for 1 rotations" waits until motor C is done, so a second such block for motor D starts only then:
the two turned one after the other.

A first version (PR #61, on the site for a few hours that day) added separate "motors … run for",
"motors … start" and "motors … stop" blocks and put the Controller's triggers block in Motors. The
maintainer then asked for the original block to take more motors instead, one by default, and not
to tie this to the controller. Decided:

1. **⊕ on "motor … run for", "motor … start" and "motor … stop"** adds a motor, and ⊖ removes the
   last one, as on "switch on". A block starts with one motor and at most has six (the hub's
   ports). Each added motor has its own port picker and, on "run for" and "start", its own ↻ or ↺:

       motor [C] run [↻] and [D] [↺] ⊖ ⊕ for [1] [rotations]
       motor [C] start [↻] and [D] [↺] ⊖ ⊕
       motor [C] and [D] ⊖ ⊕ stop

   All of them start in the same moment, each at its own speed ("set motor speed"), and "run for"
   waits until every one is done. An added motor takes a motor the hub sees, else a free port,
   the ones after the block's last motor first (C, then D); never a wheel of the program's robot
   or a port the block already has, while another port is left. A port chosen twice in one block
   is a problem to fix. ➡️ Since 2026-12-19, with a robot chosen for the program, ⊕ first adds
   the robot's motor that is not a wheel ([ADR 0016](0016-robots-and-mats.md), the amendment
   "new motor blocks take the robot's ports", decision 3).

2. **Saved programs:** the first motor keeps the fields `PORT` and `DIRECTION`, so programs saved
   before open unchanged, and a block with one motor saves exactly as before. The added motors are
   `PORT1`, `DIRECTION1`, and so on, and also go into the block's extra state, so Undo after ⊖
   brings back the same motor (`src/lib/blocks/more-motors.ts`). Programs saved with the first
   version's blocks are converted when they open, with the same motors, order and directions
   (`src/lib/blocks/upgrade.ts`).
3. **The Python:** a block with one motor makes the Python it always made. With more, it uses
   Pybricks' own way to move motors together, cited in `src/lib/blocks/pybricks.ts`
   (`run_angle()` and `run_time()` with `wait=False` return at once; `Motor.done()` says a motor
   has finished):

       motor_c.run_angle(motor_c_speed, 360, wait=False)
       motor_d.run_angle(motor_d_speed, -360, wait=False)
       wait_for_motors(motor_c, motor_d)

   `wait_for_motors()` is a helper the program defines; it waits for each motor's `done()`. An
   amount that is not a number (a variable, a random number, a sensor) is worked out once into
   `motors_amount`, so every motor turns by the same amount. "start" and "stop" write one `run()`
   or `brake()` line per motor. `wait_for_motors` and `motors_amount` are reserved names.

4. **The Python editor reads these lines back** into one block
   ([ADR 0014](0014-python-editing-on-blocks-page.md)). The lines of "start" and "stop" are also
   what blocks of one motor each make, so they become one block only in a tab that has such a
   block with ⊕ motors.
5. **The controller stays in Controller.** "triggers RT ↻ and LT ↺ runs motors" already runs
   several motors (ADR 0012 decision 11); the Controller category now also offers it on two
   motors, and the block search finds it by "trigger", "LT", "RT" and "two motors". It is not in
   Motors.

Motors says "⊕ on a motor block adds a motor: they turn at the same time", and the block search
finds the motor blocks by "two motors", "both", "together" and "same time". Not added: ⊕ on "set
motor speed". Each motor keeps its own speed, because two motors on one part may need different
speeds.

Checks: simple blocks check 13 and Controller blocks check 18 in
[compatibility.md](../compatibility.md#simple-blocks-checks-milestone-4).

## Amendment (2026-12-03, night): "motor … go to position … °"

Added while the maintainer was away, for review. Found while building a Learn level that
delivers three parcels with the claw (ADR 0022, level 7-5): the claw closes until it holds, which
stops at a slightly different angle each time, so opening it by a fixed amount ("motor E run
clockwise for 40 °") left the fingers in a different place on each trip, and by the third parcel
they knocked it away.

1. **A new Motors block, "motor A go to position 0 °"**, turns the motor to a position, in degrees
   from where its position was set to 0, whichever way it has to turn, then holds it there. The
   program waits until it is there. With "set motor A position to 0" at the start, an arm or a
   claw comes back to the same place every time.
2. **Its Python is `motor_a.run_target(motor_a_speed, 0)`**, at the motor's own speed. Pybricks
   ignores the speed's sign and turns whichever way reaches the angle, then holds
   (`src/lib/blocks/pybricks.ts`, citing `lib/pbio/src/servo.c` at v4.1.3). The Python editor
   reads the line back into the block, the block search finds it by "arm", "claw", "back" and
   "place", and Every block lists it.
3. **One motor per block**, like "until it stalls": no ⊕, because two motors going to positions
   would need two positions.
4. **On the real robot**, a SPIKE motor's position starts at its absolute position (its own 0
   mark), not at where it was when the program started: `Motor()` has `reset_angle=True` by
   default
   ([pb_type_motor.c#L84](https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/pybricks/common/pb_type_motor.c#L84)),
   which "reset[s] the current angle to the current absolute position if supported or 0"
   ([servo.c#L326](https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/lib/pbio/src/servo.c#L326)).
   So "set motor … position to 0" first says where 0 is; the Learn level teaches it. The
   simulation starts every motor at 0, so there it makes no difference.

## Amendment (Proposed, 2026-12-26): "light column … row …" takes numbers

Until now the column and the row of "light column [3] row [3] at (100) %" were two lists, so a
program could not work out which light to light: a dot that runs, a bar that grows with a sensor
or a picture read from the floor square by square needed one "if" for each of the 25 lights.

1. **Column and row are inputs**, as the brightness already was. The words stay, and so do the
   numbers: 1 to 5, column 1 on the left, row 1 at the top. A variable, a sum or a sensor's value
   goes in either.
2. **What sits in them is still a list of 1 to 5** (the shadow block `mp_light_place`), not a number
   to type. On a phone Blockly asks for a typed number in the browser's own dialog, with the
   keyboard over the blocks; the list is two taps, shows which numbers there are, and is what the
   block had. A value block dropped on it takes its place, and the list comes back when the value
   is taken out.
3. **Outside 1 to 5 nothing lights, and the program goes on.** That is what Pybricks says of
   `pixel()` too ("nothing will happen",
   [light_matrix.c#L185-L210](https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/lib/pbio/src/light/light_matrix.c#L185-L210)),
   but it keeps only the last 8 bits of the number
   ([light_matrix.h#L48](https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/lib/pbio/include/pbio/light_matrix.h#L48)),
   so column 257, a distance in millimetres say, would light column 1. The block checks the
   number itself.
4. **A fraction is rounded** as the "round" block rounds it: 2.7 is 3, and a half goes to the even
   number (2.5 is 2, 3.5 is 4:
   [modbuiltins.c#L461-L511](https://github.com/pybricks/micropython/blob/740cbf265cda4d404fef11848e3bdf32fcd24420/py/modbuiltins.c#L461-L511)).
   `pixel()` alone cuts it towards 0
   ([pb_obj_helper.c#L18-L24](https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/pybricks/util_mp/pb_obj_helper.c#L18-L24)),
   so 2.7 would be 2, and 0.5 would light column 1.
5. **The Python of two plain numbers does not change:** `hub.display.pixel(2, 2, 100)`. Anything
   else calls a helper that the program defines, `light_at(column, row, brightness)`, a reserved
   name, with the numbers as the block shows them:

       def light_at(column, row, brightness):
           # Column 1 is on the left, row 1 at the top. Outside 1 to 5, nothing lights.
           column = round(column)
           row = round(row)
           if 1 <= column <= 5 and 1 <= row <= 5:
               hub.display.pixel(row - 1, column - 1, brightness)

6. **The Python editor reads both forms back** (ADR 0014). `hub.display.pixel(…)` with a variable in
   its row or column is not turned into the block: it counts from 0, takes the row first and cuts
   a fraction, so the block would do something else. The message says to write `light_at(…)`.
7. **Saved programs** open with the same numbers in the same places and make the same Python
   (`src/lib/blocks/upgrade.ts`). A program saved with the new block cannot be opened by a copy of
   the site from before it, as with every new block.
8. **The simulation does what the hub does** with a number `pixel()` is given, and names the light
   in the block's own words in a run's list of what the hub did: "light column 3 row 1 at 100 %".

Rejected:

- **A number to type** in the block, as in most number blocks: the keyboard dialog on a phone, and
  nothing on the block says which numbers there are.
- **`hub.display.pixel(round(row) - 1, round(column) - 1, …)` without a helper:** shorter, but 257
  lights column 1, and the line is hard to read for a child who opens the Python.
- **The nearest light for a number outside** (6 counts as 5): a snake or a bar that has gone too
  far would light a wrong light, and a program could not run a dot off the edge.
- **An error for a number outside:** the program would stop with a motor's work half done, for a
  light.
- **A second block beside this one:** two blocks with the same words, and a child would have to
  know which of them takes a variable.

## Amendment (accepted 2026-12-30): a little picture for each category

**Why.** The categories were a list of words with a strip of colour. The blocks start in English on
the Thai site too (ADR 0029), so for many children the list said little until they had learned it.
The maintainer's rule for children is pictures before words (2026-12-25).

**What.** Each category's name has a little white drawing before it, on the category's own colour,
in place of the strip: a steering wheel for Movement, a motor's face for Motors, a loudspeaker for
Sound, a road that divides for Conditions, and so on (`src/lib/blocks/category-pictures.ts`). The
rows keep Blockly's height, so as many categories fit a low window as before. The names, their order
and the blocks in them are unchanged, so every lesson and clip still says the right thing.

The drawings are MatPilot's own, and say nothing to a screen reader: the name stands beside each.
Blockly lets a program replace its category class, which is how they get there
(`src/lib/blocks/toolbox-category.ts`), so nothing inside Blockly is changed.

Rejected: pictures alone, without names (a child has to be able to say "it is in Control", and a
clip says the name); emoji (a system without an emoji font shows a box).

## Amendment (accepted 2026-12-30): the hub, the motors and the sensors as the real parts look

**Why.** The maintainer, looking at the port picker, the light window and the sensor blocks: a picture
of the real hub, with its true proportions and buttons, says more than a drawing of one, and the faint
hub behind the lights shows which way up it is.

**What.**

- The port picker and the light window draw the hub from its LDraw model (`src/lib/hub/picture.ts`), and
  the help cards' moving pictures use the same one. The light window shows the whole hub where there is
  room and its middle on a low window; each light keeps a finger's room, 28 px or more.
- A motor block, a light block and a sensor block begin with a small picture of the part
  (`PART_PICTURES` in `src/lib/blocks/fields/images.ts`, files in `public/parts/`). The sensors are
  drawn white: as black as some of them are, they were lost on the coloured blocks.
- The pictures are made by `scripts/part-pictures/` from the LDraw library, never drawn by hand, and
  without LEGO's logo ([NOTICE](../../NOTICE)).

**What it costs.** Six files, 52 KB. The blocks are as high as before and 7 to 26 units wider, so two
stacks a child had put less than that apart may now touch; one of the films' programs did, and its
stack was moved.

Left as they were: the drawings in the category list, which are smaller still (the amendment above).

**Where these windows open** (2026-12-30, seen while filming the Blocks page's clip). With the whole
hub the windows are higher, and on a laptop there is seldom room for one below or above its block:
Blockly drew it partly outside the block area, with its title cut off, or over its own block. It opens
beside its block then, its arrow to the letter or number pressed, and over it only where neither side
has room, on a phone (`src/lib/blocks/fields/place.ts`; `scripts/e2e/block_picker_place.py`).
