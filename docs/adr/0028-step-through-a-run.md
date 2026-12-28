# ADR 0028: Step through a run

- Status: **Accepted** 2026-12-08, with every recommended option (D1 A, D2 A, D3 B, D4 B, D5 B,
  D6 B, D7 A). The maintainer, after trying the mockup: "ตามที่แนะนำ ทำออกมาดีมาก" (as
  recommended; very well done). Being built as roadmap milestone 18, steps 18a to 18e. Proposed
  the same day, with a clickable mockup (see the end of "Proposal"). The mockup:
  https://claude.ai/artifact/4swZsZgeiCmJYHDqqz8XJK (private to the maintainer). It has two
  example runs written out by hand (a loop with a variable, and "at the same time"), and lets
  D2, D4, D5 and D7 be switched to see each option.
  ➡️ **Built:** 18a to 18d on 2026-12-08 (PRs #210, #211), 18e by 2026-12-28 (its timeline ticks
  2026-12-12, PR #223; both robots' steps last); 18f (optional) and 18g (later) not built. See "As built" below.
- ➡️ **Extended 2026-12-18 by [ADR 0036](0036-debug-on-the-real-hub.md), Debug on the real hub:**
  the maintainer decided that the Blocks page steps the real robot too. The hub gets a debug copy
  of its own, made from this ADR's marked copy (`_mp_dbg` in place of `_mp_step`); the marked copy
  itself stays the simulation's, and the hub's upload still refuses `_mp_step(` always.
- Date: 2026-12-08
- Builds on:
  - [ADR 0016](0016-robots-and-mats.md): a run on the mat is the program's own Python on a
    virtual clock, recorded first and then played back;
  - [ADR 0022](0022-learn-course.md): the Learn course and its level page;
  - [ADR 0025](0025-tasks.md) and [ADR 0026](0026-two-robots.md): parts that run at the same
    time, "when" blocks, two robots on one clock, and the run's timeline;
  - [ADR 0015](0015-ai-helper.md): the Python view's marked line ("Line N").

## Context

The maintainer, 2026-12-08 (translated from Thai), about a Learn level page: "I propose the idea
of a debug button to help look at each step, like in VS Code: when I want to check how it works in
detail, I use the debug feature." The Learn course is for children of about 8 to 14; the
maintainer is an engineer.

Today a Learn run works like this. Run makes the Python, the simulation runs all of it in a Web
Worker on a virtual clock (`src/lib/sim/run.ts:9-42`), the level's goals are checked, and only then
does the page play the recorded run back, moving a time value forward
(`src/hooks/useLearn.ts:284`, the playback loop at `:410-422`). The child can skip to the end, watch
again and change the speed (`src/components/learn/LevelPlayer.tsx:612-653`). The child cannot pause,
and nothing on the page says which block made the robot do what.

A debugger in VS Code pauses at a line, shows where the program is and its values, steps, goes on,
and stops at breakpoints. A MatPilot run is recorded before it is shown, so stepping can be a
**replay**: going back a step costs nothing, which a live debugger cannot do.

What is already written about this:

- [ADR 0016](0016-robots-and-mats.md) §6: "The result is a timeline: the pose over
  time, the motors, what was printed, each sensor reading. The page plays it back on the mat:
  play, pause, a time slider". The Mats page has play, pause and a slider
  (`src/components/mats/MatRunPanel.tsx:245-291`); the Learn page has no pause; and the run keeps
  neither the drive motors' angles nor any sensor reading (below).
- [ADR 0015](0015-ai-helper.md), Proposal 4.2: a review answer is "structured
  (line, what, hint) so the page can highlight the blocks". As built, "Line N" marks a line of the
  Python (`src/components/blocks/AiPanel.tsx:355-364`, `CodeView`'s `mark`), not a block: no table
  from a Python line to its block exists.
- [ADR 0025](0025-tasks.md), "The run's timeline, as built": a bar for each part of "at the same
  time" and for each "when" block, with a line where the replay is.
- [Roadmap](../roadmap.md) milestone 4: "Later: live values while the user's
  program runs ... the program would report them itself". That is about the real hub; this ADR is
  about the simulation only.
- Nothing in the roadmap or the other ADRs mentions debugging, stepping, breakpoints or
  highlighting the running block.

## What a run records today

| What                    | Where                                                                                                                                    | Says which block ran? |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- | --------------------- |
| Frames, one every 20 ms | `src/lib/sim/engine.ts:285-297`, `record()` at `:346-355`: the time, the robot's pose, the pushable objects, the moving parts' angles    | No                    |
| Events                  | `src/lib/sim/runner.ts:103-108`, `:441-458`, `:612-613`: printed lines, light, display and sound, each with its virtual time             | No                    |
| Task spans              | `runner.ts:110-129`, `:616-632`, from `_multitask` in `src/lib/sim/pybricks.ts:290-331`: when each `multitask` began and each part ended | Only by name          |
| How the run ended       | `runner.ts:131-141`; an error's file and line from the traceback, `readTraceback` at `:193-210`                                          | Only an error's line  |
| The review              | `src/lib/sim/review.ts:16-43`: left the mat, walls, touches, pushes, stalls, each with a time                                            | No                    |
| Two robots              | `src/lib/sim/team.ts`: each robot's result, the messages and who heard them, the touches                                                 | No                    |

- **Nothing links a moment of the run to a block or a Python line.** The timeline names a part only
  by its Python function, `part_1`, `main` or `when_1` (`src/lib/sim/timeline.ts:155-185`).
- **Values:** frames carry the moving parts' angles (the claw), not the drive motors' (➡️ since
  2026-12-24 they carry the drive wheels' turns too, ADR 0020). No sensor
  reading is kept: the event kind `'sensor'` is declared (`runner.ts:106`) but nothing emits it,
  although ADR 0016 §6 said the timeline would hold "each sensor reading". Variables are not kept
  at all. ➡️ Readings (`SimResult.readings`) and variables are kept since 18b; the `'sensor'`
  kind was removed on 2026-12-21 (Consequences).

## Proposal

### 1. Mark each step, in a copy of the Python that only the simulation runs

Blockly's generator can put code before every statement: `STATEMENT_PREFIX`, "Arbitrary code to
inject before every statement. Any instances of '%1' will be replaced by the block ID of the
statement" (blockly 13.5.0, `core/generator.d.ts:63-68`). `blockToCode` adds it to every statement
block not marked `suppressPrefixSuffix`; Blockly's own loops add it again at the end of each round
(`addLoopTrap`, `:170-178`), and its "if" block adds it itself. MatPilot's generator is Blockly's
`pythonGenerator` (`src/lib/blocks/generator.ts:262-268`), and its blocks' code goes through
`blockToCode` and `statementToCode`: in the experiment below, every statement block of every
solution got its marker, and step 18a checks every block of the toolbox.

- **A second output of the generator:** `GenerateOptions.steps` (`generator.ts:147-160`) makes the
  program once more with `STATEMENT_PREFIX` set to `_mp_step(N)`, and returns the marked files and a
  table: step N → the tab, the block, and its line in the Python the child sees. Everything else
  (the code shown, the files, problems and warnings) is the ordinary program's, as today.
- **A number, never the block's id.** Blockly's `injectId` puts the id between quotes without
  escaping it (blockly 13.5.0, `CodeGenerator.injectId`: `msg.replace(/%1/g, "'" + id + "'")`), and
  MatPilot loads a file's block ids as they are (`src/lib/blocks/register.ts:47-49`). A crafted
  program file with a quote in an id would write Python of its own into the marked copy. So, for
  the marked copy, `injectId` gives a number from a table kept in JavaScript.
- **The line table comes free.** Taking every marker line out of the marked file gives the plain
  file exactly (tested below), so a marker's line in the marked file, less the markers above it, is
  its block's line in the Python view.
- **`_mp_step` is a builtin** that the runner installs before main.py runs, so the marked files need
  no import line. Checked on 2026-12-08: this MicroPython build
  (`@micropython/micropython-webassembly-pyscript` 1.29.0-6) lets `builtins._mp_step = …` be called
  from main.py and from a tab's own module. A name that starts with `_` can never be a block of
  your own's (`src/lib/blocks/tabs.ts:91`, `src/lib/learn/own-names.ts:12`); it joins the
  generator's reserved words (`generator.ts:173-199`), in both copies alike, so a variable called
  that is renamed the same way in each.
- **It never leaves the simulation.** The Python shown, saved, handed to the AI helper or to the
  Blocks page, and sent to the hub stays byte for byte as today. `pythonGenerator` is one shared
  object, so `STATEMENT_PREFIX` is set for one call and put back in `finally`; and the hub's upload
  refuses any program that contains `_mp_step(`, as a guard.

**Tried on 2026-12-08** (a throwaway test, not committed): every level's solution, 130 levels (all
but the guides; 17 of them run with `run_task`, unit 15's seven with two robots), on the first
version of each mat, made into Python as `levels.test.ts` does and run once without and once with
markers.

- In every file of every level, the marked Python less its marker lines was the plain Python.
- Every run with markers was the same as without: frames, events, the end, the time, the task
  spans, the walls and the physics, compared as JSON; with two robots, each robot's result and the
  team's time.
- The cost was lost in the noise: the 130 runs took 78.6 s of real time with markers and 78.1 s
  without, on this server.
- 4,009 steps in all; at most 331 in one run (controller-4, a forever loop driven by a recorded
  controller). 556 steps (14 %) came at the same virtual time as the step before: blocks that take
  no time, such as a variable, a light or an "if".
- Every statement block of the solutions got its marker. Blockly's repeat loops got one more line
  each (their marker at the end of each round, from `addLoopTrap`); "repeat forever" did not,
  because its generator uses `statementToCode` without `addLoopTrap` (`generator.ts:366-369`), so
  it would light up only once. Step 18a makes it light up each round, like the others.

Found by reading, not hit by any solution: the hats ("when the program starts", "when …") get a
marker too, because their generators return `''` (`generator.ts:280-287`) and `blockToCode` puts
the prefix before it. The generator checks main's body and a "when" block's body for being empty
(`generator.ts:1232`, which writes `pass`; `src/lib/blocks/events.ts:124`), so a program with
nothing under its hat would differ by more than its markers. Step 18a gives the hats their markers
explicitly.

### 2. Record the steps without changing the run

- `_mp_step(N, …)` makes one call into the runner's bridge (`runner.ts:480-639`), which notes the
  step: N, the virtual time, and the part that is running.
- **It takes no virtual time.** It never calls `tick` or `wait`; a read costs 1 ms
  (`pybricks.ts:8-9`, `runner.ts:484-488`), a marker nothing.
- **In a team it only reads** (`READ_ONLY_CALLS`, `runner.ts:235-262`), so each robot's turns are
  planned as before (the `team.ts` header), and it does not count towards
  `TEAM_READS_PER_ROUND` (`runner.ts:276`).
- **After a halt it never raises `SystemExit`** (`SAFE_AFTER_HALT`, `pybricks.ts:967-980`), so the
  program stops exactly where it does today.
- **With `run_task` it is a plain call:** it is not among the calls that are awaited
  (`src/lib/blocks/async-python.ts:48-63`), so it never gives the other parts a turn, and the order
  in which they run does not change.
- **Which part:** the simulated `multitask` runs each unfinished part once a round, in order
  (`pybricks.ts:299-304`, following the firmware's `pb_type_task.c#L46-L162`, cited at
  `pybricks.ts:35-38`). It notes which part it is running, so a step knows its part by the name the
  timeline uses (`part_2`, `when_1`, `main`).
- **What is kept**, in `SimResult` (`runner.ts:143-172`): the steps, at most a fixed number, as
  printed lines are (`MAX_PRINTED`, `runner.ts:213`); each sensor's reading when it changed, from
  the bridge's sensor calls (`runner.ts:578-611`); and, with D3 B, the variables' values when they
  changed, passed by the marker itself.
- **Errors:** a run of the marked copy reports the marked file's line numbers (`readTraceback`).
  They go through the line table before a page shows them (the Mats page shows them:
  `MatRunPanel.tsx:22`; Learn shows only the message, `src/lib/learn/check.ts:132`).

### 3. What the child sees and does: "Step by step" on a Learn level

1. After a run, beside **Watch again**: **Step by step** (a new SVG icon in
   `src/components/Icon.tsx`). A **Pause** button during the playback (new on this page) opens it at
   that moment. On a predict level, only once the answer is chosen and the run has played.
2. The buttons under the 3D view become **Back**, **Next**, **Play to the end** and **Done** (their
   pictures from `Icon.tsx`, never emoji), with a slider over the steps: "Step 12 of 48 · 2.4 s".
   **Next** plays the robot from this step to the next and pauses there, so the child sees what the
   block did; **Back** jumps back. The arrow keys do Back and Next, and a screen reader hears each
   step ("Step 12: move forward 200 mm, from 2.4 s to 3.1 s").
3. **The blocks:** the step's block glows with Blockly's own highlight
   (`WorkspaceSvg.highlightBlock(id, state)`, blockly 13.5.0 `core/workspace_svg.d.ts:586`, which
   can light several blocks at once) and is scrolled into view, as `showBlock` does
   (`src/lib/blocks/editor.ts:757-763`). The blocks are locked while stepping (the editor's
   `setLocked`, `editor.ts:814`). **Changing a block ends step mode**: the steps belong to the run,
   not to a program that has changed since.
4. **The robot** stands where it was at the step's time: the page sets its time value to the step's,
   and the playback already finds the pose at any time between frames (`poseAt`,
   `src/hooks/useMatRun.ts:63-83`).
5. **The Python view**, when it is open, marks the step's line with `CodeView`'s `mark`
   (`src/components/blocks/CodeView.tsx:13-32`, `:71-80`), built for the AI helper's "Line N". The
   note above it still says, truly, "The real robot runs this, just as it is"
   (`LevelPlayer.tsx:723-724`).
6. **Values** (D3), in a small card beside the buttons: the time; the robot's x and y in mm and its
   heading; the claw's angle; the hub's light, display and last sound; what each sensor last read;
   each variable. A value that changed at this step is in bold.
7. **At the same time** (D5): the timeline under the 3D view (`RunTimeline.tsx`) gets a tick at each
   step, and each running part's current block glows in its row's colour.
8. **The last step** says how the run ended, at the block that was running: "The program ended",
   "Time ran out here", or "The program stopped with an error here".

What a child can find this way: which block moved the robot where; how many times a loop ran; which
way an "if" went and the sensor reading that decided it; when a variable changed; and, with "at the
same time", two blocks running at one moment.

Not proposed: stepping the **real** robot (its Python would have to change, and the page promises
that it runs the Python shown); pausing the simulation while it computes (the run is complete
before the playback, which is what makes Back free); changing values while paused.
➡️ **Superseded for the real robot on 2026-12-18:** the maintainer decided to step it too, on the
Blocks page only, with its own debug copy and safety rules ([ADR 0036](0036-debug-on-the-real-hub.md)).
Run still sends the Python shown, just as it is.

**A clickable mockup of 1 to 8 above is offered to the maintainer before D1 to D7 are decided**
(➡️ built 2026-12-08: its link is in the Status above).

## Decisions

- **D1. Where step mode lives.** _Recommended: A now, B later._
  - **A. Learn level pages only** (`LevelPlayer`, so the course's levels and made levels on
    `/learn/play`): the blocks, the 3D view and the run are all on one page.
  - B. Also the Mats page, marking Python lines only: it runs the Python the Blocks page hands it
    and has no blocks (`src/lib/sim/handoff.ts:10-17`), unless the hand-over gains the line table.
  - C. Also the Blocks page: it has no run of its own today; it hands its Python to the Mats page.
- **D2. What one step is.** _Recommended: A._
  - **A. Each block, each time it runs**: a loop's blocks each time round, the loop block at each
    new round, "when the program starts" at the start, a "when" block each time it fires. The time
    beside each step shows which took none (14 % of the steps in the experiment).
  - B. Only the blocks that take time or move something: fewer steps, but "if" and variables
    disappear, and they are what a child most often gets wrong.
  - C. A, but **Next** skips the blocks that take no time unless "small steps" is on.
- **D3. Which values the card shows.** _Recommended: B._
  - A. What the run has today: the time, where the robot is, the claw's angle, and the light,
    display, sounds and printed lines so far.
  - **B. A, plus each variable** (inside a block of your own, its inputs too) **and each sensor's
    last reading**, recorded when they change (section 2).
  - C. B, plus a watch list of any expression, as in VS Code, and the drive motors' angles.
- **D4. Getting to the step that matters.** _Recommended: B._
  - A. Only Next, Back, the slider and Play to the end. A forever loop of 2 minutes can have
    thousands of steps.
  - **B. Tap a block to jump to the next time it runs** (and back to the time before), and a small
    count on each block that has run, "×3". Nothing to set up and nothing saved.
  - C. VS Code's ways, as options: pause-points (a red dot on a block, kept with the program, where
    Play stops), stepping over a block of your own, and pause-points with a condition ("when
    crossings is 2"). Each is a search through the recorded steps, so none needs another run.
- **D5. "At the same time", "when" blocks and two robots.** _Recommended: B._
  - A. One glowing block, in the order the simulation ran the steps: each round runs each part in
    turn, so the glow hops between places within one moment.
  - **B. Each running part keeps its current block glowing**, in the colour of its row on the
    timeline; **Next** moves whichever part steps next, and the buttons say which ("place 2: open
    the claw"). With two robots, Next steps through both robots' steps on their shared clock; the
    blocks shown are the chosen robot's (Robot A | Robot B), and the other robot's current block is
    named in words.
  - C. B, but **Next** moves time on to the next moment, taking every part's steps at that moment
    together.
- **D6. When the steps are recorded.** _Recommended: B._
  - A. On every Learn run: the page runs the marked copy, and the goals are checked on it. One run,
    and Step is instant; but every ordinary run then runs Python with marker lines, where ADR 0016
    §6 promises "the same Python the hub runs", which stays true only as far as the tests above
    prove the markers change nothing.
  - **B. Only when Step by step or Pause is pressed:** the page runs the shown version of the mat
    again with the marked copy (0.1 s to 4 s on this server in the experiment). Every ordinary run,
    the goals and `levels.test.ts` stay exactly as today. The page checks that the second run ended
    at the same time and place as the first.
  - C. B, started in the background as soon as the ordinary run ends, so the steps are ready when
    the playback is.
- **D7. The button's words.** _Recommended: A._
  - **A. "Step by step"**, with the tooltip "Debug: look at each step of the run, as programmers
    do". Says what it does, and teaches the word.
  - B. "Debug", the word the maintainer used and programmers use.

## Steps

| Step | What                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | Size   |
| ---- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| 18a  | The marked copy and its line table (generator only, nothing a child sees). Tests: every toolbox block, with and without `run_task`, and every level's solution, start program and naive program: the marked Python less its markers is the plain Python; `STATEMENT_PREFIX` is `null` after every call, even one that throws; a block id with a quote, a backslash or a line break changes nothing; hats with nothing under them; "repeat forever" marks each round; the line table points at each block's first line; the hub's upload refuses `_mp_step(` | medium |
| 18b  | The steps in the simulation (section 2): the builtin, the part, the cap, sensor readings and (D3 B) variable values in `SimResult`, for one robot and for each robot of a team. Tests: every level's solution gives the same run with and without markers apart from the steps (the experiment above, kept); `team.scenarios.test.ts` with markers; a run past the cap; a "when" block's steps carry its part; an error's line comes back as the plain file's line                                                                                          | medium |
| 18c  | Step by step on the Learn level page (D1 A, D2, D3, D6, D7): the button and Pause, Back, Next, the slider, the glowing block, the Python view's mark, the values card, the last step, the keyboard and screen reader. The step logic (next, back, the step at a time, the values at a step) in a pure module with unit tests; a maintainer's check in `scripts/e2e/`; the Docs' Learn page and its pictures retaken (`scripts/docs-pictures/docs_pictures.py`)                                                                                              | large  |
| 18d  | Jumping to a block and the counts on the blocks (D4 B); pause-points (D4 C) only if the maintainer asks                                                                                                                                                                                                                                                                                                                                                                                                                                                     | small  |
| 18e  | Parts and robots (D5 B): a glow per part in its row's colour, the ticks on the timeline, the levels with two robots                                                                                                                                                                                                                                                                                                                                                                                                                                         | medium |
| 18f  | Optional, lessons: two or three "fix" levels whose mistake is easiest found by stepping (a variable counted twice; a "when" block that misses a line; a wrong turn inside a block of your own), checked by `levels.test.ts` like every level                                                                                                                                                                                                                                                                                                                | medium |
| 18g  | Later (D1 B): Python lines on the Mats page, the hand-over carrying the line table                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | small  |

What none of the steps may change: the Python shown, saved and sent to the hub; the virtual clock
(a marker takes no time); a team's rounds and reads; where a halted program stops; the order in
which parts run; and, with D6 B, the ordinary run, the goals and `levels.test.ts`.

## As built (2026-12-08)

- ➡️ **18a and 18b built** (PR #210): `src/lib/blocks/step-marks.ts` and `steps.ts` (the marked
  copy, `GenerateOptions.steps`, `GeneratedProgram.stepped`), the hub's upload refusing a marked
  file (`src/lib/pybricks/upload.ts`), and the steps, readings and variables in a run
  (`SimResult.steps`, `readings`, `stepsCut`). As built:
  - a block of your own's inputs are among a step's variables, and a shared variable is named
    `setup.score`;
  - the readings are `color`, `hsv`, `reflection`, `ambient`, `distance` and `force` (pressed is
    worked out from force in Python, so it is not one);
  - a block that makes no code of its own, alone in a body, has no step; "break out of loop" marks
    its loop too, as Blockly writes it;
  - every level's solution runs the same with and without markers (`src/lib/learn/steps.test.ts`).
- ➡️ **18c and 18d built** (PR #211): **Step by step** after a run, and **Pause** while it plays,
  on the Learn level page (`src/components/learn/StepBar.tsx`; the step logic, pure, in
  `src/lib/sim/stepping.ts`). Back, Next (which plays the robot to the next block), the slider, ←
  and →, Play to the end, Done; the block glowing (the editor's `showSteps`), its Python line
  marked, the values card, tapping a block, and "×2" on a block that ran more than once. As built:
  - one step more than the blocks run: **the run's end**, where Next from the last block plays the
    robot to where it stopped and how the run ended is said (with "at the same time", the last
    block can start long before the run ends);
  - the result is hidden while stepping, so Pause gives nothing away;
  - on a wide screen the values card sits beside the level's story, as the mockup had it (first
    built beside the buttons, it hid most of the 3D view on a 720-pixel-high window), and the bar
    stays at the bottom of the stage, so the 3D view keeps its room;
  - colours read as words ("blue", not `Color.BLUE`).
- **18e, part built**: each running part's block glows (D5 B) and the step names the others
  ("also running: place 1: …"). ➡️ **Since 2026-12-12 the timeline has its ticks too:** step by
  step, each block that started in a part is a mark on that part's bar (`rowSteps` in
  `src/lib/sim/timeline.ts`, drawn by `RunTimeline.tsx`); the replay's time line is at the step
  looked at. Still to come: in a level with two robots, Next going through both robots' steps on
  their one clock (today Step by step goes through the robot whose program is shown).
- ➡️ **18e finished 2026-12-28: both robots' steps on their one clock** (D5 B). In a level with two
  robots, Next, Back, the slider and ← → go through both robots' steps in the order the simulation
  ran them: by time, and at one moment robot A's before robot B's (`inTurn` in
  `src/lib/sim/stepping.ts`; each robot keeps its own list, which everything else is asked of). As
  built:
  - the step says whose it is, and what the other robot is doing then: "Robot B: wait until message
    go · at the same time: Robot A: move forward for 320 mm", or that its program has ended;
  - Robot A | Robot B stays there while stepping, at the same step: the blocks, the marked Python
    line, the values and the timeline are the chosen robot's. A dot marks the robot whose step it
    is. A step of the other robot's marks no Python line, and the chosen robot's block glows in the
    colour of a block another part is running;
  - tapping a block goes to the next time the chosen robot runs it;
  - the other robot's blocks are said in the language the blocks are shown in, read from its saved
    program (`src/lib/blocks/saved-words.ts`).

## Consequences

- A child can see which block made the robot do what, and the values at that moment, going back as
  easily as forward.
- The generator gains a second output, and every block must keep the rule that the marked Python
  less its markers is the plain Python. A test holds every block to it, as
  `src/lib/blocks/from-python/tab.test.ts` holds every block to reading back.
- The table from a Python line to its block is also what ADR 0015's Proposal 4.2 needs to make the
  AI helper's "Line N" light up blocks: a possible follow-up, not part of this proposal.
- Runs record a little more: steps, sensor readings and, with D3 B, variables, each capped. The
  declared but unused `'sensor'` event kind (`runner.ts:106`) gets a use in 18b, or is removed.
  ➡️ As built, 18b keeps the readings in `SimResult.readings`; the `'sensor'` kind is still
  declared and unused (`runner.ts:117`, 2026-12-21).
  **Decided 2026-12-21 (delegated by the maintainer):** the `'sensor'` event kind is removed from
  `SimEvent` — nothing emitted it (the simulated `pybricks` sends only light, display and sound
  through `hub_event`, and prints as `'print'`) and nothing read it, while the readings it was
  meant for are `SimResult.readings`; to revert, add `'sensor'` back to `SimEvent['kind']` in
  `src/lib/sim/runner.ts`.
- The real hub is untouched: stepping a real robot would need its Python changed, and is not
  proposed. ➡️ Superseded 2026-12-18 by [ADR 0036](0036-debug-on-the-real-hub.md): Debug on the
  Blocks page sends the hub a debug copy of its own; Run is untouched.
