# ADR 0040: Race levels, where a plan is a picture flow chart

- Status: **Accepted** 2026-12-25 for the look and for the six races, on the maintainer's words
  below: they tried a clickable mockup of three of the races and passed it ("usable"). The smaller
  decisions, D1 to D12, are **chosen by the builder, open to change**. Built the same day, on the
  dev site first, and live since 2026-12-28 (#400; roadmap milestone 27).
- Date: 2026-12-25
- Builds on:
  - [ADR 0022](0022-learn-course.md): a level as data, its page, stars, hints, the map;
  - [ADR 0033](0033-projects-in-learn.md): projects beside the course, and a project on trial,
    without a video;
  - [ADR 0029](0029-languages.md): English and Thai;
  - [ADR 0039](0039-ai-on-the-device.md): the rule for AI on MatPilot: it never connects to the
    outside, it advises, and it never does the whole job.

## Context

The fourth season of MatPilot's videos is about planning: jobs that can be done at the same time, a
call instead of looking again and again, the slowest one of several, one rule for something shared,
the order of the stops, and a dinner that needs them all. Each video has a race between two plans:
the child's, and one written beforehand and shown as "written by AI". The maintainer asked for the
races as levels.

**The maintainer's words**, 2026-12-25 (translated from Thai), which are the acceptance rules:

1. Of the first version: "hard and complicated, because there are too many buttons." So a race has
   **one main button, Undo, and boxes to drag**. Nothing else.
2. "Design it as a flow, like a flow chart: children see how the work flows. Jobs that can be done at
   the same time stand on the same level. Like designing a project in real life."
3. "The flow is about pictures: many children do not like a lot of text", "keywords only", and "in a
   flow box there should be a word under the picture too".
4. Dishes and customs must be known all over the world.
5. The AI never connects to the outside. It is an opponent and an adviser, written beforehand, never
   the one who does it all: the child must think. The best ending is a plan better than both, made by
   taking the good part of each.

None of this is a robot on a mat. A race has no program, no blocks and no 3D view: its plan is run by
a small simulation of its own.

## What a race is

**The plan is a flow chart.** Time goes down the page. A box is a job: its picture, its time, and one
word under them; it is as tall as the job is long. One below the other means first this, then that.
Side by side means at the same time, and a level is over when its longest box is.

**The way through a race**, the same in all six:

| Step        | What the child sees                                                                                                                                                                                     | The one button |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------- |
| 1. Plan     | their own plan as boxes, a small drawn scene above it; the AI's plan is under lock                                                                                                                      | Run            |
| 2. Race     | the AI's plan beside theirs. Who wins? They press one of the two charts, and both run                                                                                                                   | (the charts)   |
| 3. Better   | both plans with their times; they move boxes and run again until theirs beats both                                                                                                                      | Run            |
| 4. Too late | where a box has free time after it: which box can't be late? They press one                                                                                                                             | (the boxes)    |
| 5. The star | the boxes that decide are thick: in races 1, 3 and 6 with the lines between them, the critical path; in 2, 4 and 5 the bell, the half that both take first, and floor 5. The race's idea in a few words | Next           |

**The six races.** A time in **bold** is the best there is, which a test proves by trying every plan
the boxes can make.

| Race                      | The child's first plan                  | The AI's plan, and what is wrong with it                                         | Best                              |
| ------------------------- | --------------------------------------- | -------------------------------------------------------------------------------- | --------------------------------- |
| 1 While the eggs boil     | one job after another, 30               | the short jobs first, 30: then it stands and waits                               | **21**: the pot first             |
| 2 It will call you        | stir three times, then look             | looks once a round: a quick press between two looks is missed                    | the bell beside the stirring: all |
| 3 The slowest one decides | choose one machine to speed up, 30      | speeds up the slowest one, 24. It is right, and wins                             | **24**                            |
| 4 After you               | each slider takes the half it stands at | both back off, wait 3 and try again: in step, for ever. With 3 and 5: 8.9        | **3.6**: both take the same first |
| 5 Who first?              | the floors as they were pressed, 7.5    | always the nearest: a draw with four calls; on a busy day floor 5 waits for ever | **2.5**, and nobody is forgotten  |
| 6 Dinner at six           | one arm, then the other, 16             | both at once: two arms over one plate                                            | **12**, with the egg still hot    |

The AI's plan is right once (3), draws once (5, on a quiet day) and is nearly right once (4: one
number was missing). A child who always distrusts it, or always copies it, does not get far.

## Decisions (chosen by the builder, open to change)

**D1. A race is a level of a new kind, `race`, that names its race and no more.** `Level.race` is the
race's id. The jobs, the AI's plan and the best plan are in `src/lib/learn/race/`, so nothing that
reads a level's texts (the map, "Ask your own AI") can say the answer. Like a guide level, a race has
no blocks, no goals and no solution; the fields a level must have are filled with an empty mat.
Where a rule of the course's tests cannot apply to it, the test says why, and
`src/lib/learn/race/races.test.ts` holds the races to the same rules in their own way: the best plan
passes, the first plan does not, and a luckier or shorter one does not exist.

**D2. Project 9, "Race two plans" (`two-plans`), on trial.** One level for each video, `race-1` to
`race-6`, in the videos' order. It is on trial as project 8 is (ADR 0033): no video yet, and no level
with the real robot. When the season is out, the project can get its video and lose `trial`; the
levels' addresses stay.

**D3. A pass is the best plan, and earns three stars.** A race has no half passes: a plan that is
quicker than before but not the best one is told so by the clock, and the child goes on.

**D4. The AI's plan is locked until the child's own has run.** A plan of one's own is what makes the
AI's plan worth looking at. In races 1, 3 and 6 the plan must also work (one pair of hands, one plate)
before it may race.

**D5. A fault stops the plan where it happens,** says it with pictures and two or three words, and
marks the boxes: "One pair of hands", "Pot first", "One plate". It never says what to do instead.

**D6. Race 2, the bell.** The child has three boxes of stirring and one box with an eye, "Look". In
the line it is one look at that moment. Beside the stirring it becomes a bell that listens all that
time: a `when` block of ADR 0025, in one drag. Three guests press during a run, at other moments in
each run, some of them quickly; a run always shows a set of moments that the plan misses, if there is
one, and the plan passes only when it misses none in any set. So a lucky look never passes.

**D7. Race 4, the bridge: boxes stay in their slider's column.** Each slider's column is the order in
which it takes the two halves, so a box of red's cannot go to blue. This is the one place where the
boxes do less than in race 1: a slider cannot do the other one's job. Being stuck is what the race is
about, not a fault to mend first, so a plan that gets stuck may still meet the AI's. After the first
race the AI mends one number, 3 to 5, and races again: "a plan that does not work may lack only one
number". A slider that waits is not on the bridge and holds nothing.

**D8. Race 5, the lift: a box is a stop, as tall as the way to it.** Two pictures give the two numbers
that matter: how long people wait on average, and how long the last one waits. When the child's order
is as good as the AI's, a busier day comes: people keep coming on floors 1 and 2, one waits on floor 5,
and the plan goes round. The AI's plan, always the nearest, never gets there. Floor 5 lies beside the
child's plan as a box, as "Wait" does in race 6, and any plan that has it in passes: nobody is forgotten. The
AI's plan still has the better average, and that is the point: an average can hide somebody.

**D9. Three ways to move a box.** With a mouse, drag it. With a finger, hold it for a moment, then
drag, so the page still scrolls. With the keyboard, or with two taps: choose the box, and its free
places show; go through them with the arrow keys or Tab, Enter puts it there, Escape leaves it. Until
the first move a hand shows one box being moved; in races 4 and 5 it only lifts the box and puts it
back, because where to is the question.

**D10. Words are few.** What a race says is a picture and at most a few words, in English and Thai.
The level's story, goal and hints, which every level has, are under "In words", closed, below the
race: for a reader, a teacher, or a screen reader.

**What the AI says** stands beside its name, not above its chart as in the mockup, so that both charts
start at one height and the same moment is at the same height in both.

**D11. Every picture is drawn by us in the page,** as SVG made in `src/lib/learn/race/` from numbers:
no files, no emoji. When the device asks for less motion a run goes straight to its end.

**D12. What a race leaves out.** It is not kept while the child is away: opening the level again starts
it afresh. It has no Watch how to pass, which would show the answer. It cannot be copied into a level
of one's own (ADR 0023), and a made level cannot be a race. "Ask your own AI" gives a text with the
story and what the child thinks, never a plan.

## What was not built

- **A race of one's own**, with boxes a child or a teacher makes. It would need an editor for jobs and
  rules.
- **A race against a friend's plan.** Nothing would have to change in the simulation; the page would
  need a way to hand a plan over.
- **Any AI.** The page connects to nothing, and says that the plan was written beforehand.

## Consequences

- The kinds of a level (`LevelKind`) gain one. Code that asks "does it have blocks?" asks
  `hasProgram(level)` (`src/lib/learn/level.ts`) instead of naming the guide.
- A race's picture on the map is its own scene, not the 3D view: `docs_pictures.py --thumbs-only` takes
  it from the race's page.
- A new race needs its jobs and rules (`races.ts`, `run.ts`), its scene and small pictures, its words in
  both languages, and its numbers in `races.test.ts`.
- `scripts/e2e/learn_races.py` plays all six to their stars: mouse, touch and keyboard, 360 px and a
  computer's width, light and dark, English and Thai.
