# ADR 0033: Projects in Learn, a short set of levels for each tech video

- Status: **Accepted** 2026-12-16, with every recommended option (D1 A, D2 A, D3 A, D4 A, D5 A,
  D6 A for episode 1 and C as the rule, D7 A, D8 A, D9 A). The maintainer, after the mockup:
  "รับตามที่แนะนำ" (accepted as recommended). Being built as roadmap milestone 20, steps 20a to
  20d: ➡️ 20a and 20b built 2026-12-16, together (PR #258, "As built (20a and 20b)", under
  Steps); 20c the same day (PR #259, ADR 0034, "As built"; the video's id goes on the list once
  it is public), and 20d (PR #260: the Docs' Learn page, `scripts/e2e/learn_projects.py`).
  ➡️ Project 2, "Don't hit the car ahead", built 2026-12-19: its robot (PR #301, "As built:
  project 2's robot") and its levels (PR #302, "As built: project 2's levels"); one robot is
  enough since 2026-12-20 (PR #303, "One robot is enough", under its levels). ➡️ Project 3,
  "Where am I?", built 2026-12-20 on the claw robot as it is (PR #304, "As built: project 3's
  levels"). ➡️ Project 4, "Warehouse robots", built 2026-12-21 on the claw robot as it is, one
  robot only (PR #311, "As built: project 4's levels"). ➡️ Project 5, "Robots that talk", built
  2026-12-21/22 on the claw robot as it is, one robot only, robot B on the screen ("As built:
  project 5's levels"). ➡️ Project 6, "The robot vacuum", built 2026-12-23 on the claw robot with a
  touch sensor at its front ("As built: project 6's robot" and "project 6's levels"). ➡️ Project 7,
  "Two minutes", built 2026-12-24 on the claw robot as it is, for episode 6 of the videos' second
  season ("As built: project 7's levels"). Proposed on
  2026-12-16, for the
  maintainer to decide D1 to D9. Written on the maintainer's accepted plan for a second YouTube series, the "tech clips" (2026-12-15: "อ่านแล้ว
  ok เลย", "read it, OK"), whose decision 3 says: "The levels: a Projects place in Learn. Its ADR
  comes next." A static mockup of the recommended options (the Learn map, a project's page and a
  project's level page) was made for the maintainer beside this ADR; it is described under "The
  mockup". The link to the video on YouTube is [ADR 0034](0034-links-to-our-own-videos.md),
  proposed the same day.
- Date: 2026-12-16
- Builds on:
  - [ADR 0022](0022-learn-course.md): the Learn course, its levels as data, their tests, the map
    and its pictures;
  - [ADR 0023](0023-make-your-own-level.md): made levels, `/learn/play`, and its guides' links
    (D16);
  - [ADR 0029](0029-languages.md): every level's words in Thai, held by a test;
  - [ADR 0031](0031-learners-and-keeping-work.md): progress per learner, Start and Carry on, Back
    up everything;
  - [ADR 0024](0024-offline-app.md) and [ADR 0032](0032-cloudflare-pages.md): the offline copy,
    and D5, videos longer than Pages' 25 MiB go on YouTube, on MatPilot's channel.

## Context

The plan (accepted 2026-12-15): a second YouTube series of about 10 minutes an episode. Each
episode explains a real technology, then the viewer programs a small version of it in MatPilot's
3D view, then builds it with LEGO® SPIKE Prime. Season 1 has six episodes: lane keeping; don't
hit the car ahead; where am I; warehouse robots; robots that talk; the robot vacuum. The pilot is
episode 1, **"Staying in the lane"**: a car's lane keeping, made into a colour sensor following a
line's edge, steering by how far off it is, with the gain in a variable.

- The channel is MatPilot's own, @matpilot-edu, set "not made for kids". Its audience is parents,
  teachers, clubs and learners of about 13 and over.
- A 10-minute video is over Pages' 25 MiB limit for one file, so the videos are on YouTube only
  (ADR 0032 D5).
- A project is a short set of levels for each episode, not a one-off: six in season 1.

The plan's row for this ADR: "A Projects place in Learn: a short set of levels per episode,
beside the 18 units. Why: the episode's levels need a home a link can open, in English and Thai,
with tested solutions. Today: course levels live in units (src/lib/learn/units/); a level made
with Make your own level opens only from the browser that keeps it: /learn/play?level= reads that
browser's own list."

**The alternative the plan rejected**, kept rejected here: the episode's levels made with Make
your own level and shipped as `.matpilot-level.json` files opened from a link. It needs a new way
to open a level from a link, and it gives up the course's solution tests and Thai words.

The pilot's levels, from the plan, each with a tested solution, in English and Thai, and with
versions of the mat so that only a real line follower passes. This follows the maintainer's rule
of 2026-12-13: "no obstacle = any route passes; to force a route add obstacles or mat versions".

| Level             | What                                                                                      | What makes only a real follower pass                    |
| ----------------- | ----------------------------------------------------------------------------------------- | ------------------------------------------------------- |
| 1 Wobble along    | follow a straight line to its end with the two-way rule; the line is a little crooked     | the line is in another place on each version of the mat |
| 2 Smooth steering | follow a gentle curve, steering by how far off the robot is                               | versions curve left and right                           |
| 3 The sharp bend  | a tight bend at a set speed, without leaving the line                                     | a time limit; the bend in another place on each version |
| 4 Mind the gap    | a challenge: the line breaks for a short stretch, and the robot carries on across the gap | the gap moves between versions                          |

## What the code does today

➡️ As of 2026-12-16, before step 20a. What 20a changed (`ALL_LEVELS`, `placeOf`, the level pages
and the sitemap over every level) is under "As built (20a and 20b)"; the third course robot,
`'cruise'`, under "As built: project 2's robot".

- **The course is one list of units.** `UNITS` in `src/lib/learn/course.ts` holds the 18 units,
  0 to 17, and `LEVELS` is all their levels in order: 180. `levelById`, `unitOf` (which assumes
  every level is in a unit: `UNITS.find(...)!`), `nextLevel` and `levelNumber` ("4-2") all work
  on that list.
- **One page per level, made at build time.** `src/app/(studio)/learn/[level]/page.tsx` makes a
  page for each of `LEVELS` (`generateStaticParams`, `dynamicParams = false`). Beside it are
  `/learn/make` and `/learn/play`. The sitemap (`src/app/sitemap.ts`) lists `/learn/<id>` for
  each of `LEVELS`.
- **The map** (`src/components/learn/LearnMap.tsx`; ➡️ its top is two pictures and the learners'
  faces since 2026-12-29, [ADR 0031](0031-learners-and-keeping-work.md)): the intro, Who is learning, "N of 180
  levels passed" (`LEVELS.length`), Start or Carry on (`nextToDo` over `LEVELS`, with unit 0's
  levels optional), the progress file and Back up everything. Then one `section.learn-unit-row`
  per unit, its levels as bubbles (`learn-bubble-<id>`, each with its picture and stars), a
  certificate when a unit is done. Then Your levels (made levels, ADR 0023).
- **Progress** (`src/lib/learn/progress.ts`) is kept per learner (ADR 0031) by level id. Any id
  can be kept there: made levels' progress already is.
- **What holds every level to the course's rules** reads `LEVELS` or `UNITS`:
  - `levels.test.ts`: the solution passes on every version of the mat in the level's best number
    of blocks, a blind program fails a version, a fix level's start fails;
  - `texts/texts.test.ts`: the Thai table has every level "and no other", each with the
    fingerprint of the English it was made from;
  - `offered.test.ts`, `steps.test.ts`, `idea.test.ts`, `src/lib/blocks/texts/quotes.test.ts`,
    `src/lib/i18n/words.test.ts` and `own-remix.test.ts`.
- **The README's numbers.** `readme-numbers.test.ts` adds up `UNITS`' levels: every
  "<number> levels" and "<number> units" in the README must be 180 and 18, and so must the
  infographic's. The infographic (`scripts/docs-pictures/readme_pictures.py`) counts the built
  map's `section.learn-unit-row[aria-labelledby^="unit-"]`. The levels' pictures
  (`docs_pictures.py --thumbs-only`) are taken for every `[data-testid^=learn-bubble-]` on
  `/learn`.
- **The robots.** `CourseRobotKind` is `'claw' | 'parking'` (`course-robot.ts`). The claw robot
  has two colour sensors 32 mm apart, on ports C (left) and D (right). `readCourseRobot` gives a
  colour sensor port C when it sits left of the middle (`sensor.yMm > 0`) and D otherwise, so a
  sensor on the middle line would be D.
  ➡️ **Since 2026-12-23 the left one is D and the right one C** ([ADR 0022](0022-learn-course.md)
  D5, amended), in every project's levels too. Below, "sensor C" and "C reflection" are the left
  sensor as the levels were first built: now read D.
- **The blocks the pilot needs exist**, on the Blocks page, with their readers, help cards and
  Thai words. These are "reflection" (`mp_sensor_reflection`), "start moving, steering …"
  (`mp_move_start_steering`, whose steering is an input, so it takes a sum), arithmetic and
  variables. No course level offers the first two yet, and nor does the maker's list
  (`own-blocks.ts`).
- **The simulated colour sensor** averages a spot of 4 mm radius (`SPOT_RADIUS_MM`,
  `src/lib/sim/sensors.ts`, an estimate). So "how far off" reads as a smooth number only within
  about 4 mm of the edge.
- **Make your own version** (`own-remix.ts`) copies only the blocks the maker can offer
  (`blocksOf`), so a project level's "reflection" and "steering" blocks would be dropped from
  the copy.
- **Links to other sites.** A course level's guide may already link to another site: unit 0's
  0-2 links to BrickLink Studio's download page, opened in a new tab (`LevelPlayer.tsx`), and
  `src/lib/links.ts` says such links "need no place in the CSP". Only a **made** level's guide is
  held to MatPilot's own pages (ADR 0023 D16, `own-guide.ts`).

**What this means for the plan:**

- A course-like level needs no change to ADR 0023 to link to a video. ADR 0032 D5 already chose
  "a link opens them there". [ADR 0034](0034-links-to-our-own-videos.md) sets how MatPilot links
  to its own videos everywhere, and proposes the change to ADR 0023 D16 for made levels only.
- The plan's robot, "the course's driving base with one colour sensor at the front middle", is
  not one of the course's robots (D6).

## Decisions

- **D1. Where projects live.** _Recommended: A._
  - **A. A Projects part of the Learn map, after the 18 units and before Your levels, and a page
    for each project.** One row per project, in the same look as a unit's row: its number and
    title, "from the video …", a line on what it is, "0 of 5", its levels as bubbles, its own
    Start or Carry on (D4), and **About this project**. Above the rows, one line says what projects are and that they do not
    count towards the course.
  - B. A page of its own, `/learn/projects`, and only a link to it on the map. The map stays
    shorter, but the levels' pictures and the look need a second page, and a child on the map
    does not see them.
  - C. More units in the course (18, 19 …). They would count towards the course, Start and Carry
    on would go into them, and the README's numbers would change with every video.
  - D. The plan's rejected way: made levels in files, opened from a link (above).
- **D2. A project's address.** _Recommended: A._
  - **A. `/learn/projects/<name>`, for example `/learn/projects/lane-keeping`**, made at build time
    as the level pages are, and `/learn/projects`, the list of projects, for the channel's own
    links. The name is English, after the episode, and never changes once a video's description
    carries it; if it must, its old address goes in `src/lib/moved.ts`, as `/robots` did. The
    project's levels are at `/learn/<id>`, as the course's levels are, so one level page serves
    both. No level may be called `make`, `play` or `projects`: a test holds it.
  - B. The description links straight to the first level, `/learn/lane-1`: no page for the
    project, so nothing says what it is, how to build the robot, or where the video is.
  - C. A place on the map, `/learn#lane-keeping`: the whole map loads first, and the address
    breaks if the map's ids change.
- **D3. Level ids and numbers.** _Recommended: A._
  - **A. Ids by the project, `lane-1` to `lane-5`, shown as "P1-2"**: P for project, then the
    project's number (its episode's place in the series), then the level's place. They are
    unique across the course and the projects (a test) and never renamed, because videos and
    hints name them. A level page's line says "Project 1 · Staying in the lane".
  - B. No number: "2 of 5" and the project's title.
  - C. The course's numbers go on (18-2): it reads as unit 18, which it is not.
- **D4. Stars, Start, counts and certificates.** _Recommended: A._
  - **A. Kept like the course's, counted apart.** A project level's stars and program are kept in
    the learner's progress by its id (ADR 0031): in the progress file and in Back up everything,
    with nothing new. They do not count towards the course. The map's "N of 180", Start and
    Carry on, the units' certificates, the README's numbers and its infographic stay the
    course's. Each project shows its own "2 of 5". Its page has its own Start or Carry on (the
    same rule, `nextToDo`, over its levels), and it gets a certificate of the units' kind,
    "Project 1: Staying in the lane", when every level is passed.
  - B. They count towards the course, as in D1 C.
- **D5. A project level is held to every rule a course level is.** _Recommended: A._
  - **A. All of them**:
    - its solution passes on every version of the mat, in its best number of blocks, with only
      its blocks;
    - a blind program fails a version, so a guess cannot pass (the rule of 2026-12-13); where
      the path is the point, hidden "off the line" zones that the robot must keep off (the
      course's `avoid` goal);
    - level 2 must use the steering worked out from the reading (a `uses` goal on the arithmetic
      block, as unit 6 asks for "change … by");
    - its Thai words, with their fingerprint;
    - its picture;
    - Step by step, the Python view, and On the real robot, which come with the level page.

    In code: a `PROJECTS` list beside `UNITS` (`src/lib/learn/projects.ts`, each project's levels
    in `src/lib/learn/projects/<name>.ts`), and an `ALL_LEVELS` list that the tests above, the
    level page and the sitemap read. `LEVELS` stays the course.

    **Make your own version stays off for project levels** (`canRemix`), as for units 11 and 12,
    until the maker offers their blocks: today the copy would lose them (above).

  - B. The solutions tested, and the Thai words later, so the pilot ships sooner. Then
    `texts.test.ts` has to let project levels lack Thai, and a Thai visitor reads English.
- **D6. The robot.** _Recommended: A for episode 1, and C as the rule._
  - **A. The course's claw robot as it is**, following the line's left edge with colour sensor C.
    Sensor D and the claw are not used. A child who built it for the course has the project's
    robot, and the levels, pictures and tests use the robot already checked: no new model. C is
    16 mm left of the middle: following the line's left edge with it keeps the robot's middle over
    the 20 mm line.
  - B. The plan's: the driving base with **one colour sensor at the front middle**. That is a
    third course robot (`'lane'`), with:
    - a new LDraw model, its build steps, and a build test, as unit 12's parking robot has
      (`parking-build.test.ts`);
    - its balance checked;
    - `readCourseRobot` changed, since a sensor on the middle line is D today.

    What it would bring: a shorter build for a viewer who comes from YouTube without the course,
    and a sensor where a lane camera looks.

  - **C. The rule: each project names one of the course's robots** (`Level.robot`, already there).
    A new kind is added only when a project needs a sensor the course robots lack: episode 2,
    "don't hit the car ahead", needs a distance sensor looking forward, and the parking robot's
    looks back. ➡️ Added 2026-12-19, as the maintainer decided for episode 2: the third course
    robot, `'cruise'` (see "As built: project 2's robot", under Steps).
- **D7. The real robot.** _Recommended: A._
  - **A. Each project ends with a guide level, "… for real"**, as the course's real-robot guides
    do. Build or check the robot (unit 0's steps), lay a line of black tape, run the challenge's
    program through On the real robot, and try other gains. It is the project's last level, so
    the pilot has five.
  - B. No guide: On the real robot, on every level, is enough.
- **D8. What a project's page says.** _Recommended: A._
  - **A. Four short parts, in English and Thai:**
    - **The real thing:** two or three sentences on how a car keeps its lane;
    - **What you will program:** the rule, in words;
    - **What you need:** no robot to start, as the 3D view is enough; to build it, a SPIKE Prime
      set and the course robot, with a link to unit 0's steps;
    - **For parents and teachers:** the video's link ([ADR 0034](0034-links-to-our-own-videos.md)),
      what the project teaches (a loop that corrects itself; the gain), about how long it takes,
      and the units best done first (4 Lines and 6 Variables).

    Then the levels and Start. The words are the project's data, with their Thai and a
    fingerprint, as a level's are.

  - B. One paragraph and the video's link.
- **D9. When a project shows.** _Recommended: A._
  - **A. When its levels are built and pass their tests, before its video is public**, so the
    video's description can carry a page that already exists. The video's link comes when its
    id goes on ADR 0034's list (after the video is public), in the same pull request or a later
    one. Until then, the place for it says "The video is coming", greyed: a control is shown,
    never hidden until it works (the maintainer's rule).
    ➡️ [ADR 0035](0035-supporting-matpilot.md), accepted 2026-12-16, keeps this: a project's own
    levels are free on its video's day, and supporters' extra levels join the project about 4
    weeks later, held to D5's rules.
  - B. Held back until the video is public: the description's link cannot be tried before.

## The mockup

A static mockup of the recommended options, made for the maintainer (not in the repository):

1. **The Learn map** at 1280 pixels: the end of unit 17, then **Projects**, with one line on what
   they are, the row for Project 1, "Staying in the lane", its five levels as bubbles, "1 of 5",
   Carry on and **About this project**. Your levels follows.
2. **The project's page**, `/learn/projects/lane-keeping`: the four parts of D8, the robot, the
   levels, Start, and the box for parents and teachers with the video's link.
3. **A project level's page**, P1-2 Smooth steering: the level page as it is today, with the
   place line "Project 1 · Staying in the lane", the two versions of the mat (curving left and
   right), and under the level's words a small box for parents and teachers with "Watch how the
   real thing works" ([ADR 0034](0034-links-to-our-own-videos.md) D4).
4. **The link's three states:** online; offline, greyed with "Needs the internet"; and before the
   video is public, greyed with "The video is coming".

The levels' pictures and the picture beside the link are drawings, not the levels' 3D views or a
frame of the real video.

## Steps

| Step | What                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | Size   |
| ---- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| 20a  | The place (D1 to D5, D8, D9). `Project` and `PROJECTS`, `ALL_LEVELS`, and a level's place (its unit or its project) instead of `unitOf`'s assumption. The level page's place line and next level, the project pages, the map's part, a project's Start, progress and certificate. The sitemap, the words in `en.ts` and `th.ts`. Tests: ids unique and not `make`, `play` or `projects`; every project level in the tests that read `ALL_LEVELS`; the course's numbers unchanged | medium |
| 20b  | The pilot's levels (D5 to D7): five levels with their solutions, blind programs, Thai words and pictures. First a quick try of level 2 in the simulation: proportional steering on the 4 mm spot, at the levels' speed                                                                                                                                                                                                                                                           | medium |
| 20c  | The video's link, when [ADR 0034](0034-links-to-our-own-videos.md) is accepted and the video is public                                                                                                                                                                                                                                                                                                                                                                           | small  |
| 20d  | The Docs' Learn page and its Thai twin: a section on projects, and its pictures retaken (`docs_pictures.py`). A browser check in `scripts/e2e/` (the map's part, a project's page, a level's place line, Start, the count unchanged)                                                                                                                                                                                                                                             | small  |

### As built (20a and 20b, 2026-12-16)

**20a and 20b came in one pull request.** D9 lists a project once its levels are built and pass
their tests. 20a alone would have had no project to list: either `/learn/projects/<name>` with no
page at all (a static export refuses a dynamic route whose `generateStaticParams` gives nothing),
or a project hidden by code that nothing exercised. So the place and the pilot's levels came in
together, and `projects.test.ts` holds every listed project to having levels.

- **The place** (D1 to D5, D8, D9): `src/lib/learn/projects.ts` (`Project`, `PROJECTS`,
  `ALL_LEVELS`, `RESERVED_LEVEL_IDS`, and a level's place: `placeOf`, `placeNumber` "4-2" or
  "P1-2", `nextInPlace`, `findLevel`); `projects/lane-keeping.ts`; its Thai in
  `texts/th/lane-keeping.json`, the project's words under the project's id beside its levels', with
  a fingerprint (`projectFingerprint`, `useProjectTexts`). The map's Projects part
  (`ProjectRow.tsx`, its row `learn-project-row` with a `project-` label), `/learn/projects` and
  `/learn/projects/lane-keeping` (`ProjectPage.tsx`), the level page's place line ("Project 1 ·
  Staying in the lane"), its top bar's link and the last level's Next going to the project's page,
  the certificate for a unit or a project, the sitemap. A level's bubble (`MapParts.tsx`) is the
  same on the map's units and projects.
- **Counted apart** (D4): the map's count, Start and Carry on read `LEVELS` only, and a project's
  level played last does not turn the course's Start into Carry on; the project has its own
  (`projectNextToDo`).
- **Every rule a course level has** (D5): the tests that read the course's levels now read
  `ALL_LEVELS`: `levels.test.ts`, `texts.test.ts` (and the projects' own words), `offered.test.ts`,
  `steps.test.ts`, `idea.test.ts` (and its pictures), `toolbox-variables.test.ts`,
  `quotes.test.ts`, `words.test.ts`. Make your own version is off for a project's levels
  (`canRemix`, `own-remix.test.ts`). A made guide may link to `/learn/projects`, a project's page
  and its levels (`GUIDE_PAGES`, as this ADR's Consequences say).
- **A `uses` goal can name a block's fields:** `{ block: 'math_arithmetic', fields: { OP:
'MULTIPLY' } }`, the arithmetic block's ×. P1-2 to P1-4 ask for it and for the variable `gain`
  (D5's "the steering worked out from the reading"). Without them, "start moving, steering
  (reflection − 50)", a gain of 1 hidden, passes P1-2 and P1-3 in three blocks fewer than the
  levels teach, and a level's best is the fewest blocks it really takes (the rule of 2026-12-13).
- **How a level ends:** the line runs into a green finish; "repeat until colour sensor C sees
  green" ends the loop, and the program's end stops the robot (its `finally`), so no stop block is
  needed or offered. A hidden zone is where the robot's middle stops. P1-3's time limit: that zone
  starts only 10 mm before the stop, so a robot still on its way at 5 s stops "N mm from the
  finish" and "the run was stopped after 5 seconds" (the course's `ends` goal would have quoted
  unit 14's "until the first one finishes").
- **P1-4's "mat away from the line"**: hidden zones beside each gap, D5's off-the-line zones,
  where a follower that loses the line in the gap turns. They catch the followers that spin round
  and find the line again 10 to 20 s later.
- **The map's picture words**: "how far off" (the arithmetic block) and "reflection" (`idea.ts`).

The pilot's levels (D5 to D7), on 1200 × 900 mm mats with a 20 mm line; the claw robot follows the
line's left edge with colour sensor C (D6 A):

| Level                       | Kind      | Versions of the mat                                                            | Speed, time | Best | Solution                                                       |
| --------------------------- | --------- | ------------------------------------------------------------------------------ | ----------- | ---- | -------------------------------------------------------------- |
| P1-1 Wobble along           | build     | a slightly crooked line ending high, or low                                    | 40 %        | 7    | the two-way rule: if C reflection < 50, left 20, else right 20 |
| P1-2 Smooth steering        | build     | a 60° curve of 300 mm radius, left or right                                    | 40 %        | 8    | gain 0.5, steering (C reflection − 50) × gain                  |
| P1-3 The sharp bend         | fix       | an 80 mm-radius bend early and right, or late and left (lines of equal length) | 50 %, 5 s   | 9    | gain 0.5 given, 1.2 fixes it                                   |
| P1-4 Mind the gap           | challenge | an 80 mm gap before a left bend, or after a right one (130 mm radius)          | 40 %        | 12   | gain 1.2; if C reflection > 90, straight, else as P1-2         |
| P1-5 Keep the lane for real | guide     | (P1-4's first mat)                                                             |             |      | build, tape, P1-4's program on the hub, other gains            |

**The trial in the simulation** (2026-12-16, the step's "quick try"; each program run on every
version of each level's mat; numbers the episode's script can quote, written also in
`lane-keeping.ts`):

- P1-1, the two-way rule: ±10 to ±80 pass, ±5 does not turn enough. The harder it steers, the
  more it wobbles and the longer it takes: 5.0 s at ±10, 5.6 s at ±20, 6.4 s at ±30, 9.0 s at
  ±50, 22.9 s at ±80.
- P1-2, steering by (reflection − 50) × gain: 0.1 and 0.2 run off at the curve, 0.3 on one
  version; 0.5 to 3 pass, in 4.0 to 4.3 s. At 40 % the 4 mm spot gives a smooth follower over a
  wide range.
- P1-3, the sharp bend at 50 % within 5 s: 0.5 runs off at the bend, 0.8 and 0.9 at the late
  bend; 1 to 2 pass in 4.1 to 4.5 s; 2.5 and 3 zig-zag and run out of time. With 1.2, 45 % passes
  in 4.7 s and 60 % in 3.6 s; 40 %, or no speed block, is 15 to 31 mm short at 5 s.
- More speed needs a lower gain, or slowing down (the drive base's acceleration limit makes the
  steering lag): on a straight line a gain of 3 is smooth at 40 % and zig-zags at 50 %; at 60 %,
  1.2 loses the line once and 2 zig-zags; at 70 %, 0.8 loses it; at 80 %, 0.8 and more never
  reach the end. The sharp bend at 60 % passes only with 1.1 or 1.2, and at 70 % with no gain.
- P1-4, the gap: no gain alone passes (0.3 runs off at the bend; 0.5 to 2 lose the line in the
  gap, or zig-zag), nor the two-way rule at ±10 to ±50. Driving straight while C reads more than
  90 crosses it with gains of 1 to 2 (0.8 loses the line after the right bend); with 85 or 95 in
  place of 90, 1.2 to 1.5 pass.

### As built: project 2's robot (2026-12-19)

Episode 2, "Don't hit the car ahead", needs a distance sensor looking forward (D6 C). The
maintainer decided on 2026-12-19, as recommended: **a third course robot, the claw robot with the
distance sensor at its front**, as unit 12's parking robot is the claw robot with the sensor at its
back.

- **The model:** `src/lib/ldraw/fixtures/claw-bot-cruise.ldr`, claw-bot.ldr line for line, then
  one build step of three parts: two pins into the claw motor's left side at its front end, one
  above the other, and the distance sensor on them by the two holes of its right side, looking
  forward, its cable in port F. The claw motor's left face has four free holes there (two rows of
  two), and the sensor's side holes are 40 LDU (16 mm) apart, one above the other, as that face's
  are. The site serves it at `/vendor/learn/claw-bot-cruise.ldr` (`scripts/vendor-assets.mjs`).
- **In code:** `CourseRobotKind` is `'claw' | 'parking' | 'cruise'`, and a project level says
  `robot: 'cruise'` (`course-robot.ts`, `CRUISE_ROBOT_URL`). It is read the right way round
  (`turned: false`): its distance sensor looks where its colour sensors are.
- **The port is F, as the parking sensor's.** `readCourseRobot` gives any distance sensor
  `COURSE_PORTS.distance`, F, and a robot has one distance sensor, at its back or at its front, so
  the blocks that name F (unit 12's, and the toolbox's `newSensorPort`) work on either, and F
  clashes with none of the course's ports (B and A the wheels, E the claw, C and D the colour
  sensors).
- **Where the sensor sits:** its eyes 91.6 mm ahead of the wheels' axle, at the robot's front
  (the claw's fingertips reach as far), 32 mm left of the middle and 84 mm up; the sensor itself
  from 4 mm to 60 mm left of the middle, 72 to 96 mm up. Seen from above the robot's outline is the
  claw robot's (−92 to 91.6 mm along, ±63 mm across), so what the sensor reads is the gap ahead of
  the robot's front.
- **Checked** (`src/lib/ldraw/cruise-build.test.ts`, by the LDraw library's holes as
  `parking-build.test.ts` and `claw-build.test.ts` check theirs): the file is claw-bot.ldr plus
  that step; the sensor is held on two pins, each half in the claw motor and half in the sensor,
  one above the other, so it cannot swing; it touches no other part; nothing of the robot, and
  neither finger anywhere in the claw motor's turn from −60° to 60° (wide open to closed on
  nothing), is inside a cone of 30° each way ahead of its eyes (an estimate on the wide side:
  LEGO publishes no beam width; the fingers are 8 to 16 mm up, the eyes 84 mm); and the robot
  still stands on its wheels and its ball caster. The sensor's 34 g move the robot's weight
  forward, from 20.4 mm behind the axle to 13.8 mm (506 g in all), and a stop tips it forward onto
  the claw's fingers only when slowing faster than about 2.5 m/s², 3.4 times the drive base's own
  733 mm/s² (the claw robot's was 3.8 m/s²).
- **Not checked on a real robot.** The sensor's height (84 mm) sees a box or another claw robot
  (its hub's back is 64 to 96 mm up), but not something lower than about 70 mm. A real `brake()`
  from full speed may stop faster than 2.5 m/s² and tip the robot forward onto its fingers for a
  moment: the reason, on the real robot too, to slow down before stopping.
- ADR 0022's unit 12 (2026-12-05) said the claw robot had "no free place for a sensor in front";
  the claw robot as it is now (its claw rebuilt from the SPIKE Prime set's parts on 2026-12-17)
  has one, above the claw.

### As built: project 2's levels (2026-12-19)

Episode 2, **"Don't hit the car ahead"**, as the maintainer approved its script on 2026-12-19: a
car's radar measures the gap to the car ahead; the faster it goes, the further it needs to stop;
adaptive cruise control slows down to keep the gap; emergency braking. The small version: the
robot's distance sensor sets its speed by the gap, with the gain in a variable, as project 1 set
the steering by how far off the line it was. Project 2 is `adaptive-cruise`
(`/learn/projects/adaptive-cruise`, `src/lib/learn/projects/adaptive-cruise.ts`), its levels
`cruise-1` to `cruise-5`, P2-1 to P2-5, on the cruise robot ("As built: project 2's robot",
above), in English and Thai (`texts/th/adaptive-cruise.json`), with their pictures, held to every
rule a course level is (D5).

**Two goals of the project's own** (`src/lib/learn/level.ts`, checked in `check.ts`, unit tests
in `follow.test.ts`). Without them no goal told a program that drives up and stops at once from one
that slows down, nor a robot that keeps up from one left behind:

- **`stop-gently`** (`{ kind: 'stop-gently', mmS: 60 }`): each time the robot stopped, and when its
  program ended while it moved, it was going no faster than 60 mm/s, the fastest of its frames in
  the 40 ms before (`stopsOf`). The simulated robot's stop, brake and hold stop it at once
  (`src/lib/sim/engine.ts`), and a program's end does too, so a robot that drives on until it is
  close "stops hard" and fails, saying when and from how fast; a speed change by "start moving" is
  limited to the drive base's 733 mm/s², and a drive of so many millimetres slows down to its end,
  so both stop gently. 60 mm/s is about 12 % of the robot's top speed (489 mm/s); "set movement
  speed" never goes below 5 % (24 mm/s, `src/lib/robots/drive-program.ts`), the speed a robot
  creeps up at when it slows by the gap.
- **`keep-gap`** (`{ kind: 'keep-gap', maxMm: 200 }`), a team goal as "the robots never touch" is
  ([ADR 0026](0026-two-robots.md) D6): robot A never touches robot B, and the gap between their
  outlines, robot A's frames set beside robot B's at the same time, is never more than 200 mm
  (`widestGap`, with `gapBetween` in `src/lib/geometry/rect.ts`). It says "Robot A ran into robot B
  at …" or "Robot A fell … behind robot B at …". Made levels cannot have either goal (their maker
  offers neither).

**No change to the simulation.** The other robot was already solid to a robot's distance sensor
(`src/lib/sim/team.ts`), and robot B's changing speed and stops come from its own program reading
the mat: a red stripe, the red light, where it stops for 2 s, and a blue parking space, at other
places on each version of the mat. A version cannot move robot B's start (`Level.partner.start` is
one for every version), and needs not.

| Level                      | Kind      | Versions of the mat                                                                                                   | Time | Best                  | Goals                                                           | Solution                                                                                                                                                                                       |
| -------------------------- | --------- | --------------------------------------------------------------------------------------------------------------------- | ---- | --------------------- | --------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| P2-1 Stop before it        | build     | a parked car (a box 200 × 140 × 120 mm) 758 mm ahead of the robot's front, or 458                                     | 30 s | 4                     | stop 40 to 140 mm behind it; never bump                         | start moving, wait until closer than 100 mm, stop moving                                                                                                                                       |
| P2-2 Slow down smoothly    | build     | the car 1058 mm ahead, or 558                                                                                         | 5 s  | 9                     | stop 40 to 64 mm behind it; never bump; stop-gently; × and gain | set gain 0.5; repeat until closer than 60 mm: set movement speed ((distance − 60) × gain) %, start moving                                                                                      |
| P2-3 Follow the car ahead  | build     | the red light 700 mm along the mat and the parking space 1250, or 950 and 1350; robot A starts at 150, robot B at 450 | 12 s | 15 (11 + robot B's 4) | keep-gap 200 mm; stop-gently; × and gain                        | set gain 0.5; repeat forever: if closer than 60 mm: stop moving, else: set the speed by the gap, start moving                                                                                  |
| P2-4 Lane and gap together | challenge | a line bending left or right (600 mm radius, 45°), robot B following it and parking on blue                           | 12 s | 20 (14 + robot B's 6) | keep-gap; stop-gently; "at the same time", × and gain           | set gain 0.5; at the same time, until the first one finishes: repeat until closer than 60 mm: set the speed by the gap; and repeat forever: start moving, steering ((C reflection − 50) × 1.2) |
| P2-5 Keep the gap for real | guide     | (P2-2's first mat)                                                                                                    |      |                       |                                                                 | the build step, a real box, P2-2's program on the hub, P2-3's robot A program behind a box pulled by hand (2026-12-20, below), other gains                                                     |

Robot B's programs, which the levels give and count: P2-3, move until C sees red, wait 2 s, set
movement speed to 25 %, move until C sees blue (it drives at 40 % to the light, 25 % after it);
P2-4, repeat until C sees blue: start moving, steering ((C reflection − 50) × 1.2), project 1's
follower at 40 %.

- **P2-4 asks for "at the same time"** (a `uses` goal, as P1-2 asks for × and gain): the same two
  jobs in one loop pass every other goal in two blocks fewer, but the episode's beat is "keep the
  lane and the gap at the same time", two jobs as a car's two systems do, and unit 14's block makes
  it so. One place only sets the speed, the other calls "start moving, steering", which drives at
  the speed set, so the two never fight over the motors.
- **Its sensor and the bend.** The distance sensor looks straight ahead from 32 mm left of the
  middle, so on a bend it can look past the car ahead, as a car's radar can, and the robot speeds
  up. A gentle bend (600 mm radius, 45°) keeps robot B in its view most of the way.

**The trial in the simulation** (2026-12-19; each program run on every version of each level's mat;
written also in `adaptive-cruise.ts`; numbers the episode's script can quote). The robot's top
speed is 489 mm/s; the drive base slows at 733 mm/s², so from top speed it needs 163 mm to stop
smoothly:

- **P2-1**, "wait until closer than 100 mm", then stop: the robot's front stops 96 to 99 mm from
  the car, whatever its speed (20 %, 40 % as it starts, 70 %, 100 %: 97, 195, 342 and 489 mm/s),
  and always from that speed: in a car, a hard stop. It takes 3.5 s to the far car, 2.0 s to the
  near one. "closer than 50 mm" passes too (47 to 49 mm); 150 mm stops 8 to 9 mm before the
  place to stop in begins. A drive of a fixed 662 mm fits the first version and runs into the nearer car.
- **P2-2**, speed (distance − 60) × gain until closer than 60 mm, within 5 s: **0.25 to 0.6 pass**,
  the front 59.3 to 59.5 mm from the car, every stop from 24 mm/s. 0.5 (used) takes 3.5 s to the
  far car and 2.5 s to the near one; 0.25, 4.9 s and 3.9 s; 0.3, 4.5 s and 3.4 s; 0.4, 3.9 s and
  2.9 s; 0.6, 2.8 s and 1.8 s. **Too small:** 0.2 is still creeping up when the time is up, 71 mm
  from the car (it would arrive at 5.5 s); 0.1, 162 mm from it. **Too big: it stops hard**, at 0.7
  from 216 mm/s, 0.8 from 271, 1 from 336, 2 from 443. The robot drives at full speed until the gap
  is 60 + 100 ÷ gain mm (260 mm at 0.5, 160 mm at 1), and from 489 mm/s it needs 163 mm to slow
  down: the bigger the gain, the later it starts and the faster it still goes when it must stop.
  P2-1's program (at 60 mm) stops hard from 195 mm/s; a crawl at 10 % is still 82 cm from the car
  at 5 s; "repeat forever" with no stop creeps into the car at 24 mm/s.
- **P2-3**, with robot B: with 0.5 robot A stops gently behind robot B at the red light (2.6 s on
  the first version, 3.9 s on the second) and behind it parked (9.0 s), its widest gap 139 and
  140 mm; robot B parks at 7.9 s. **0.3 to 1.5 pass.** Too small, it falls behind: 0.25 by 22 cm
  on the second version, 0.2 by 21 and 25 cm, 0.15 by 23 and 29 cm. Too big, it stops hard: 2 from
  109 and 113 mm/s, 3 from 203 and 141. "wait until closer than 60 mm", then stop, stops hard from
  195 mm/s behind the red light and is left 61 and 46 cm behind; P2-2's program, which also ends
  at the first stop, is left as far behind; stop-and-go at a fixed 40 % keeps the gap (117 mm) but
  stops hard from 195 mm/s; the speed by the gap with no stop creeps into robot B at 11.5 s.
- **P2-4**, robot B following the line: with 0.5 robot A stops at 6.5 s (bending left) and 6.2 s
  (bending right), its widest gap 138 mm. **0.3 to 1.5 pass** (0.3: 7.4 s and 6.2 s, widest 180
  and 178 mm; 1.5: 5.3 s). 0.2 falls 23 and 22 cm behind; 2 stops hard from 62 and 86 mm/s.
  Project 1's follower alone runs into robot B at 5.7 s; P2-2's program, which does not steer,
  runs into it where the line bends right and stops hard from 489 mm/s where it bends left; a
  follower that steers only left (the blind program) runs into robot B where the line bends right.

**Not tested on a real robot or hub.** On the real robot the gains will differ (the sensor's
readings, its rate, the floor), "stop" brakes in a short distance rather than at once, and a hard
stop from full speed may tip the robot forward onto its claw (it tips at about 2.5 m/s², "As
built: project 2's robot"). P2-5 says so, and `docs/compatibility.md` has the checks (67 to 69).
The video's link stays "The video is coming" until episode 2 is public (ADR 0034).

**One robot is enough (2026-12-20, the maintainer's ask: few people own two SPIKE Prime hubs).**
The levels and the simulation were already so; only the words changed. On the screen robot B is
the car ahead; for real, the car ahead is a light box at least 10 cm tall, pulled slowly by hand.
The project's What you need says one SPIKE Prime set is enough and no second robot is needed
(➡️ corrected 2026-12-23 in projects 2 to 5: one **robot** is enough. The claw robot's second large
motor and second colour sensor are in the SPIKE Prime Expansion Set, not in the set; What you need
says so, and that one colour sensor, the left one, works too);
P2-5's story says the same and asks for a box with a flat, hard side facing the sensor; and P2-5
gained a step after P2-2's box: on P2-3's page, robot A picked, On the real robot hands robot A's
program over to the Blocks page with the cruise robot (the level page's `toRealRobot`: the
program the editor shows, with `teamGenerate('A')`, whose radio is set up only when a program
uses the Messages blocks, which P2-3's does not); pull the box slowly away, held on top or from
its far side, never between it and the robot, then hold it still: does the robot follow, and stop
gently behind it again? A string tied to the box makes the pull steadier. Its goal covers both
runs. `docs/compatibility.md` check 69 says the same.

### As built: project 3's levels (2026-12-20)

Episode 3, **"Where am I?"**, from the season plan accepted on 2026-12-15: GPS fails indoors (a
tunnel, an underground car park); wheels and a gyro count the way; the error grows; a landmark
puts it right. The maintainer asked for it on 2026-12-20 as the next long clip. The small
version is [ADR 0027](0027-navigation.md)'s "Where am I" blocks: the navigator counts the
robot's way, the robots of the mat's versions drift as real ones do (`Trial.drift`), and a black
line whose place the program knows puts the count right. Project 3 is `where-am-i`
(`/learn/projects/where-am-i`, `src/lib/learn/projects/where-am-i.ts`), its levels `tunnel-1` to
`tunnel-5`, P3-1 to P3-5 (`where-1` to `where-7` are unit 17's), in English and Thai
(`texts/th/where-am-i.json`), with their pictures, held to every rule a course level is (D5).

- **One robot, as it is**: the course's claw robot (D6 A), its colour sensors C and D looking
  down, which the navigator watches for lines; the claw is not used. For real: one SPIKE Prime
  set, black tape, and about 1.5 metres of light floor or white card. (Changed 2026-12-26: P3-5
  asked for 2 metres, as long as the screen's tunnel, which few rooms have. It is 1 metre now, with
  the tape at 650 mm, and the child changes two numbers in P3-3's program, 1800 to 800 and 2150 to 1150. The error to measure is half as large.)
- **No new goal and no change to the simulation**: `robot-in`, `no-bump` and P3-1's `uses` (the
  "where I am" block). The tunnels are walls (solid objects, `no-bump`), so the way through them
  is the only way; after them, any way that reaches the place passes.
- **The robots.** The claw robot's drift was never measured, so a level's robot is drawn from the
  typical 10 mm per metre and 2° per 90° (ADR 0027, 17a). With the gyro, which the navigator turns
  on, almost all that is left is the distance: the robot moves (1 + a) times as far as its wheels
  say. The seeds were chosen from the first 400: robot 1, seed 26 (a −0.05 %, nearly exact);
  robot 2, seed 183 (a −2.53 %); robot 3, seed 220 (a +2.78 %). Two or three times the typical
  spread: unlucky robots, not impossible ones (a 56 mm wheel 1.5 mm off).
- **The map's words**: `idea.ts` now names a navigator level's idea, "landmark" for a solution
  with "a line at", "where am I" for one with the other "Where am I" blocks (after "claw"), for
  unit 17's levels too, which said "move and turn" before.

| Level                         | Kind      | Versions of the mat                                                                                                                                         | Time | Best | Goals                              | Solution                                                                                      |
| ----------------------------- | --------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- | ---- | ---- | ---------------------------------- | --------------------------------------------------------------------------------------------- |
| P3-1 Count the way            | build     | a tunnel from x 350 to 1250, the exit from x 1300 to 1480; an exact robot                                                                                   | 30 s | 6    | in the exit; no bump; "where I am" | keep track (given); start moving; wait until where I am: x > 1380; stop moving                |
| P3-2 The error grows          | fix       | a tunnel from x 350 to 2050, a barrier at x 2290, the waiting area from x 1950 to 2200; robots 1 to 3                                                       | 30 s | 6    | in the waiting area; no bump       | the given program counts to x > 2180 (right up to the barrier); counting to x > 2080 passes   |
| P3-3 A landmark puts it right | build     | the same tunnel with a line across it at x 1800, the charging spot 60 mm long at x 2150; robots 1 to 3                                                      | 30 s | 7    | on the spot; no bump               | keep track; a line at x = 1800; start moving; wait until where I am: x > 2150; stop moving    |
| P3-4 Into the car park        | challenge | a tunnel (no line) along y 200 to x 1950, then lines at x 2050 and y 350, a bay 60 mm each way at (2150, 760); robot 1, robot 2 put down 45 mm low, robot 3 | 30 s | 5    | in the bay; no bump                | keep track; a line at x = 2050; a line at y = 350; drive to (2150, 200); drive to (2150, 760) |
| P3-5 Find your way for real   | guide     | (P3-3's mat)                                                                                                                                                |      |      |                                    | tape at 1650 mm and a paper square at 2000 mm; P3-3 on the hub, without and with its line     |

**The trial in the simulation** (2026-12-20; each program run on every version of each level's
mat; written also in `where-am-i.ts`; numbers the episode's script can quote). The robot drives
at the drive base's own speed, about 195 mm/s; "wait until" looks every 10 ms, so a robot stops
about 7 mm past its x:

- **P3-1**: counting to x > 1380, the robot stops at x 1387, in the exit, at 6.5 s.
- **P3-2**, the error grows: the given program counts to x > 2180, about 20 mm before the barrier
  for an exact robot. Robot 1 stops at x 2188; robot 2 at x 2137, **51 mm short of where it
  thinks it is** after about 2 metres; robot 3 runs into the barrier: it would have gone about
  **56 mm past its count**. Leaving room passes: counting to x > 2000 up to x > 2120 stops all
  three in the waiting area (robot 2 at x 1960 to 2074, robot 3 at x 2059 to 2179); x > 2140
  runs robot 3 into the barrier. With 2080 (used): x 2088, 2040 and 2143, robot 3's front 55 mm
  from the barrier, in 10.1 s.
- **P3-3**, a landmark: counting alone to x > 2150, robot 2 stops at x 2103, 17 mm short of the
  charging spot, and robot 3 runs into the barrier. With "a line at x = 1800" each sensor's
  crossing puts the count right, by −1 mm (robot 1), **−42 mm** (robot 2) and **+45 mm** (robot
  3), and the robots stop at x 2158, 2149 and 2167, all on the spot (x 2120 to 2180), in 10.2 to
  10.7 s; counting to 2140 or 2160 passes too. "drive to" is not offered here: after a correction
  that puts the count forward, it first drives the distance it planned, so robot 3 runs into the
  barrier before it turns back.
- **P3-4**, the car park: counting alone, robot 2 put down low stops 35 mm from the bay (x 2100,
  y 701) and robot 3 26 mm from it (x 2206). The line at x alone (the naive program) leaves robot
  2 put down low 29 mm below the bay. With both lines, the corrections are −49 mm (x) and −46 mm
  (y) for robot 2 put down low and +51 mm (x) and +7 mm (y) for robot 3, and all three park, in
  14.5 to 16.3 s. Robot 3, put forward by the line at x, drives past the corner and turns back
  to it, as "drive to" does after such a correction (ADR 0027, 17b).

**Not tested on a real robot.** A real robot's error is its own; P3-5 has the child measure it
over 2 metres, without the line and with it, and `docs/compatibility.md` has the checks (70 to
72), which build on ADR 0027's checks 40 to 42 (the gyro's heading, a line crossed at speed,
"drive to"). The video's link stays "The video is coming" until episode 3 is public (ADR 0034).

### As built: project 4's levels (2026-12-21)

Episode 4, **"Warehouse robots"**, from the season plan: robots fetch a shelf, carry it and bring
it to a packer. The episode's proposal (on the NAS beside its trial,
`tech-clips/ep4-proposal-2026-12-21/`) was approved by the maintainer on 2026-12-21 with every
default ("ทำเลย"): Q1 the ids below; Q2 the carried piece is "shelf B", a shelf made small, said
once; Q3 P4-4 is "The booked aisle"; Q4 no navigator change, the levels keep clear of R1 (below).
Project 4 is `warehouse-robots` (`/learn/projects/warehouse-robots`,
`src/lib/learn/projects/warehouse-robots.ts`), its levels `shelf-1` to `shelf-5`, P4-1 to P4-5, in
English and Thai (`texts/th/warehouse-robots.json`), with their pictures, held to every rule a
course level is (D5).

- **One robot only** (the maintainer's rule of 2026-12-20): the course's claw robot as it is (D6
  A), the claw holding the shelf and colour sensor C reading the floor codes and the card. The other
  robot of P4-4 is an object on the mat, "a parked robot". For real: one SPIKE Prime robot and
  everyday props (tape, boxes, eight 2 × 4 bricks as the shelf, a paper tray and two paper cards);
  What you need says so.
- **No new goal, no change to the simulation, the navigator or the blocks**: `parcel-in`,
  `carried`, `parcel-still`, `avoid`, `no-bump`, `robot-in` and P4-1's `uses` ("drive to").
- **The mat** (2000 × 1200 mm, a faint line every 100 mm, no walls): three racks (solid objects,
  x 800 to 1700) make aisles A, B and C, with a cross-aisle at x 400 to 800 and an end aisle at
  x 1700 to 2000; shelves A, B and C at x 900; shelf B's floor code, a black line across aisle B
  at x 960 (and at x 840 in P4-4); charger 1 under the robot at (1850, 350), facing up, where its
  count is right; the packer's tray at aisle B's far left, in front of the people's area (x 0 to
  100, y 400 to 700, `avoid`). The racks, shelves A and C (`parcel-still`) and the people's area
  force the one way, in at the end aisle and out along aisle B (the maintainer's rule of
  2026-12-13).
- **The robots** are project 3's: robot 1 nearly exact (seed 26), robot 2 counting long (seed 183,
  a −2.53 %), robot 3 counting short (seed 220, a +2.78 %).
- **Changed from the proposal**, after the runs: the small tray is x 170 to 240 (the proposal's
  175 to 245), and P4-4 has it too, so that P4-4 needs both codes' lines: with the proposal's big
  tray, P4-4 passed all six versions without them, and its best would have been 16 blocks of a
  solution that never used P4-3's idea. Its red robot 3 lands at x 178, which the shifted tray
  holds by 8 mm. The card lies at y 400 to 500 (the proposal's trial, y 440 to 530): when the robot
  has turned into aisle B, where "move until the line" would end at once on the card, sensor C is
  29 to 40 mm off it; on the trial's card it was 4 mm off (exact robot) or 1 mm over its edge
  (robot 2). P4-4's best is 18 (the shared blocks after the "if … else", not inside both
  branches).
- **The map's words**: `idea.ts` now looks for "a line at" ("landmark") before the claw, so P4-3
  and P4-4 say "landmark" and P4-1 and P4-2 "claw"; no other level has both blocks, so no other
  level's words change.

| Level                              | Kind      | Versions of the mat                                                                                                                                                 | Time | Best | Goals                                                                                           | Solution                                                                                                                                                                                                                                                               |
| ---------------------------------- | --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---- | ---- | ----------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| P4-1 Bring me shelf B              | build     | the warehouse, the big tray (x 110 to 280, y 470 to 630); an exact robot                                                                                            | 30 s | 6    | shelf B in the tray, carried; shelves A and C still; off the people's area; no bump; "drive to" | keep track (given); drive to (1850, 550), (988, 550); close the claw; drive to (300, 550); open the claw                                                                                                                                                               |
| P4-2 Every robot is a little off   | fix       | the same; robots 1 to 3                                                                                                                                             | 30 s | 7    | as P4-1, without "drive to"                                                                     | the given program is P4-1's; drive to (1850, 550); turn to face 180°; move forward until C sees the line; close; drive to (300, 550); open                                                                                                                             |
| P4-3 The code puts the count right | build     | the small tray (x 170 to 240, y 520 to 580); robots 1 to 3                                                                                                          | 30 s | 8    | as P4-2                                                                                         | P4-2's with "a line at x = 960" under keep track                                                                                                                                                                                                                       |
| P4-4 The booked aisle              | challenge | shelf B only, codes at x 960 and 840, the small tray; a green or red card at (1780 to 1920, 400 to 500) and a parked robot in aisle C or B; exact, robot 2, robot 3 | 60 s | 18   | shelf B in the tray, carried; off the people's area; no bump; on charger 2                      | keep track; lines at x = 960 and 840; drive to (1850, 450); if C sees red: drive to (1850, 950), (600, 950), (600, 550), face 0°, else: drive to (1850, 550), face 180°; move until the line; close; drive to (300, 550); open; move backward 100; drive to (250, 150) |
| P4-5 A warehouse for real          | guide     | (P4-3's mat)                                                                                                                                                        |      |      |                                                                                                 | aisle B of boxes, the code's tape 89 cm left of the start, the shelf 6 cm past it, a paper tray 165 cm left; P4-3 on the hub, with and without its line                                                                                                                |

**The runs in the simulation** (2026-12-21; each program run on every version of each level's
mat, through the generator and MicroPython with the claw robot's LDraw model, as `levels.test.ts`
does; written also in `warehouse-robots.ts`; numbers the episode's script can quote):

- **P4-1**: by the count on an exact robot, the robot stops at x 988 and grips; the shelf lands at
  x 213 in the big tray, at 11.3 s.
- **P4-2**, the same program on the three robots: robot 2 stops at x 1010, **22 mm short of where
  it thinks it is**, the middle of its wheels 110 mm from the shelf at its closest, and the claw
  closes on air until the 30 s are up; robots 1 and 3 pass. Stopping at the code passes all three,
  at 11.1 to 11.2 s, the shelf landing at x 214, 249 and 162.
- **P4-3**, the small tray (x 170 to 240, which the robot drives into towards −x): stopping at the
  code alone, robot 2 drops the shelf at x 249, 9 mm short of the tray, and robot 3 at x 162, 8 mm
  past it (corrected 2026-12-21: "past" and "short" were the wrong way round). With "a line at
  x = 960" the count is put right by **0, +20 and −28 mm** as sensor C stops on the code (the
  Monitor's `@nav fix x 960` lines), and the shelf lands at x 214, 229 and 185, at 11.0 to 11.3 s.
- **P4-4**, six versions (green and red, each exact, robot 2 and robot 3): the solution passes all
  six, in 15.2 to 15.5 s (green) and 24.8 to 25.1 s (red), the shelf landing at x 178 to 229 and the
  robot ending on charger 2 (x 232 to 263, y 145 to 157). The red corrections at x 840 are 0, +28
  and −27 mm. **A guess cannot pass**: always aisle B (`blind`) bumps into the parked robot on
  every red card, at 4.3 to 4.5 s, and always the long way (`naive`) on every green card, at 6.4 to
  6.5 s; each passes the other three. **Both lines are needed**: without them, green robots 2 and 3
  land at x 249 and 162, and red robot 3 at x 150; with the line at x = 960 alone red robot 3
  lands at x 150; with the line at x = 840 alone green robot 3 is put back 26 mm on its way to the
  tray and turns back over the people's area (R1). **Moving backward is needed**: without it the
  open fingers drag the shelf out of the tray as the robot turns to the charger, on five versions
  of six.

**Limits the levels keep clear of** (the proposal's section 5): R1, "drive to" turns back after a
correction found in the middle of a leg (ADR 0027 17b), which swings a carried shelf, so the only
codes are the shelf's own, where the robot stops to pick it up, before the leg to the tray is
planned (in P4-4's green versions the robot crosses the code at x 840 with the shelf after its
correction at x 960, put right by only −4 to +6 mm, too little to turn back); a changed "drive
to" would be an ADR 0027 amendment, a separate decision. The claw grips with about ±10 mm sideways,
so the leg up the end aisle before the pick-up is 200 mm. "move until the line" stops at the first
black line, so no line lies on the way in to the shelf.

**Not tested on a real robot.** `docs/compatibility.md` has the checks (73 to 76): the grab at the
floor code, the code as a landmark, the racks and the people's area, and the card. The video's
link stays "The video is coming" until episode 4 is public (ADR 0034).

### As built: project 5's levels (2026-12-22)

Episode 5, **"Robots that talk"**, from the season plan: cars and robots share where they are and
agree who goes first; two robots send each other messages at a crossing. The episode 4 proposal's
Q7 (its section 7, "Episode 5 with one robot") was accepted by the maintainer on 2026-12-21 with
its default ("ทำเลย"): **option (a)**, robot B only on the screen, and for real one robot that obeys
a red or a green paper card a person slides under its colour sensor, standing in for the other
robot's message. The design, its trial and its numbers are on the NAS
(`tech-clips/ep5-design-2026-12-22/`). Project 5 is `robots-that-talk`
(`/learn/projects/robots-that-talk`, `src/lib/learn/projects/robots-that-talk.ts`), its levels
`crossing-1` to `crossing-5`, P5-1 to P5-5, in English and Thai
(`texts/th/robots-that-talk.json`), with their pictures, held to every rule a course level is (D5).

- **One robot only** (the maintainer's rule of 2026-12-20): the course's claw robot as it is (D6
  A); the claw is not used. Robot B is a `partner` with its program done (ADR 0026, as project 2's
  car ahead), "the bus". For real: one SPIKE Prime robot and two paper cards; What you need says so.
  A scene cannot change during a run, so "wait until C sees green" is a step of the guide, not a
  level.
- **No new goal, block, or change to the simulation**: `robot-in` for both robots, `never-touch`,
  `uses` ("wait until message" in P5-1, "send message" in P5-2), and P5-3's and P5-4's time limit.
  Unit 15 taught the Messages blocks with one order of events per level; here the order changes
  from one version of the mat to another, so a robot must listen to know it.
- **The mat** (1600 × 1200 mm, a faint line every 100 mm, no walls): robot A's road across it at
  y 600, robot B's up it at x 800, crossing at x 700 to 900, y 500 to 700; a solid building,
  150 mm tall, on each corner, so neither robot could see the other; robot A's stop line, a red
  stripe at x 620 ("move forward until C sees red" stops robot A 47 mm from robot B's path). Robot B
  starts at its own stop line, (800, 380), facing up; robot A further back at x 350, or at its stop
  line. The Green house (robot A's) is 450 mm past robot A's "clear", the Blue house (robot B's)
  150 mm past robot B's: a robot A that waits when it need not is home late. No turn block is
  offered, so neither robot can leave its road.
- **Robot B's program**, the same in every level (13 blocks, counted in each level's best, as
  project 2's car ahead is): if C sees yellow (the bus stop, on "Bus at its stop"), send "bus stop"
  and wait 2.5 s; if last message = "crossing", wait until message clear; send "crossing"; move
  420 mm; send "clear"; move 150 mm. Its "bus stop" message is where it is while it waits; it also
  makes "if last message (anything)" fail, which would otherwise pass P5-3 and P5-4 in two blocks
  fewer than the rule.
- **The tie** comes from the radio's delay: a message reaches the other robot 30 ms after it is
  sent (`RADIO_DELAY_MS`, ADR 0026 D5), so two robots that both look at 0 s both hear nothing. The
  robots' rule for a tie, "the bus goes first", is their own agreement: no country's traffic law
  is claimed.

| Level                      | Kind      | Versions of the mat                                                                       | Time | Best | Goals                                          | Solution (robot A)                                                                                                                                     |
| -------------------------- | --------- | ----------------------------------------------------------------------------------------- | ---- | ---- | ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| P5-1 Wait for “clear”      | build     | Bus goes now; Bus at its stop (robot A at its stop line in both)                          | 30 s | 15   | both houses; never touch; "wait until message" | wait until message clear; move 870 mm                                                                                                                  |
| P5-2 Say where you are     | build     | Bus at its stop (robot A at x 350)                                                        | 30 s | 16   | both houses; never touch; "send message"       | send message crossing; move 1116 mm; send message clear                                                                                                |
| P5-3 Whoever says it first | build     | Bus goes now; Bus at its stop (robot A at x 350)                                          | 8 s  | 23   | both houses; never touch                       | move forward until C sees red; if last message = "crossing": wait until message clear; send crossing; move 420 mm; send clear; move 450 mm             |
| P5-4 Both at once          | challenge | Both at once (robot A at its stop line); Bus goes now; Bus at its stop (robot A at x 350) | 8 s  | 24   | both houses; never touch                       | move forward until C sees red; send crossing; wait 0.2 s; if last message = "crossing": wait until message clear; move 420 mm; send clear; move 450 mm |
| P5-5 A crossing for real   | guide     | (P5-1's mat)                                                                              |      |      |                                                | P5-1's robot A program through On the real robot, changed: move forward until C sees red; wait until colour sensor C sees green; move forward 870 mm   |

**The runs in the simulation** (2026-12-21; each program run on every version of each level's
mat, through the generator and MicroPython with the claw robot's LDraw model, as `levels.test.ts`
does; written also in `robots-that-talk.ts`; numbers the episode's script can quote). Both robots
drive at the drive base's own speed, about 195 mm/s:

- **The bus** with no stop says "crossing" at 0 s; its front reaches robot A's road at 0.48 s, its
  back leaves it at 2.08 s, and it says "clear" at 2.42 s; at its stop, all 2.5 s later. Robot A
  from x 350 reaches its stop line at 1.39 s.
- **P5-1**: waiting for "clear" passes both versions, robot A home at 7.2 s and 9.7 s. A guess of
  2.5 s passes the first version and touches the bus at 3.0 s on the second; 3.2 s touches it at
  3.6 s, 4 s at 4.4 s. A long enough guess would pass both, so the level asks for the block (as
  project 2's levels ask for ×).
- **P5-2**: silent, robot A is still in the crossing when the bus pulls out, and they touch at
  3.0 s. Saying "crossing" first and "clear" at the house passes, the bus home at 9.5 s; without
  "clear", the bus waits for ever. No wait block is offered, so robot A cannot simply let the bus
  go first.
- **P5-3**, within 8 s: the rule passes in 7.5 s (the bus first: robot A waits at its line from
  1.39 s to 2.46 s) and 7.3 s (robot A first: it says "crossing" at 1.39 s, the bus hears it at
  2.50 s and waits for robot A's "clear" at 3.81 s). **A guess cannot pass**: P5-2's program
  (`naive`) touches the bus, already going, at 1.6 s; always waiting for "clear" (P5-1's program,
  `blind`) passes the first version and is 21 cm from home at 8 s on the second. Listening without
  saying "crossing" touches at 3.0 s; "clear" only at the house leaves the bus 14 cm from home at
  8 s; "if last message (anything)" waits for the bus at its stop, 26 cm from home.
- **P5-4**, within 8 s: on "Both at once" P5-3's rule (`naive`) has both robots say "crossing" at
  0 s and touch at 0.5 s; it passes the other two. Saying "crossing", waiting 0.2 s and listening
  again passes all three (7.5, 7.5 and 7.5 s; in the tie robot A hears the bus at 0.20 s), and so
  does waiting 0.2 s before listening (11 blocks too). Saying "crossing" and listening at once
  touches at 0.5 s; always waiting for "clear" (`blind`) is 21 cm from home on the bus stop; a
  fixed 2.5 s is late on "Bus goes now" and touches the bus at 4.3 s; "if last message (anything)"
  after saying "crossing" leaves both robots waiting for each other on the bus stop.

**Not tested on a real robot.** `docs/compatibility.md` has the checks (77 to 80): the stop on the
red card, the wait while it is red, the go on the green card slid on top, and the green card's
reading over the red one. Unit 15's messages between two real hubs are still check 16f, waiting
for a second hub (ADR 0026). The video's link stays "The video is coming" until episode 5 is
public (ADR 0034).

### As built: project 6's robot (2026-12-23)

Episode 6, "The robot vacuum", needs a bumper (D6 C). The maintainer accepted the episode's design
on 2026-12-23, as recommended ("ทำเลย"): **a fourth course robot, the claw robot with a touch
sensor at its front**.

- **The model:** `src/lib/ldraw/fixtures/claw-bot-bumper.ldr`, claw-bot.ldr line for line, then one
  build step of three parts: two pins in the claw motor's left side at its front end, one above the
  other, where project 2's distance sensor goes, and the touch sensor on them by the two holes at
  its back, its button forward, its cable in port F. The site serves it at
  `/vendor/learn/claw-bot-bumper.ldr` (`scripts/vendor-assets.mjs`).
- **In code:** `CourseRobotKind` gains `'bumper'`, `robot: 'bumper'` in a level
  (`course-robot.ts`, `BUMPER_ROBOT_URL`), and `COURSE_PORTS.touch` is F, as the distance sensor's
  is: a course robot has one of them at most.
- **Where the button is:** 108 mm ahead of the wheels' axle, 16 mm left of the middle, 84 mm up;
  the robot's outline is the claw robot's, longer by the button. The button is still the robot's
  front when it is pressed all the way in, the claw open or closed. Its travel in that check, 8 mm,
  is an estimate on the wide side: MatPilot has no source for the real one.
- **Checked** (`src/lib/ldraw/bumper-build.test.ts`): claw-bot.ldr plus that step; the sensor held
  on two pins, one above the other, and touching nothing else; the button ahead of the claw's
  fingers in the claw motor's whole turn; and the robot still stands on its wheels and ball caster,
  and stops at the drive base's own rate without tipping.
- **What it cannot feel:** something lower than about 80 mm, or a wall met by a front corner of its
  outline, as in a corner. The levels say so, and use "the robot is stuck" beside it.
- **Not checked on a real robot** (`docs/compatibility.md`, checks 84 to 87).

### As built: project 6's levels (2026-12-23)

**"The robot vacuum"** (`/learn/projects/robot-vacuum`, `src/lib/learn/projects/robot-vacuum.ts`),
levels `vacuum-1` to `vacuum-5`, P6-1 to P6-5, in English and Thai (`texts/th/robot-vacuum.json`),
held to every rule a course level is (D5). The story is chance against a plan, and the answer is
both, as real robots differ in how much of each they use.

- **A new goal, `clean`** ("clean at least 60 of the 81 tiles"), and **a floor of tiles**
  (`Scene.tiles`, `src/lib/learn/tiles.ts`). A tile is clean once the robot's middle has passed
  within 63 mm of the tile's middle, half the robot's width: one simple rule a child can see on the
  screen, not a brush's real reach. A tile whose middle is under an obstacle does not count. Made
  levels cannot have the goal: a level file with it is refused.
- **The dust** (`src/lib/learn/dust-picture.ts`): each tile is grey and fluffy in the 3D view until
  the run's playback has cleaned it, and dusty again when the time goes back, by the check's own
  rule; "Clean: 12 of 81 tiles" under the view counts them. Watch how to pass shows the dust too.
- **Fixed dice.** "random integer" would make a level's run a matter of luck: the same program
  could pass once and fail the next time, and no test could hold its solution. So every Learn
  level's run seeds MicroPython's `random` with the same number (`LEVEL_SEED` in `run-input.ts`,
  `SimInput.randomSeed`): the same program does the same every time, and P6-2's story says so. On
  the Mats page and on the real robot the numbers are new each time.
- **The room** (1100 × 1000 mm, walls all round): 9 × 9 tiles of 100 mm, 81 in all. P6-4's sofa
  (260 × 180 mm, in the middle) covers the middles of six, so 75 count.
- **"Pressed or stuck".** The simulation stops the robot by its outline seen from above, the box
  round the model (126 mm wide, 108 mm ahead of the axle). In a corner that box's two front corners
  touch the walls and the button touches nothing. The real robot is narrower at its front, so there
  its button may meet a wall first, at a slant (checks 84 to 87). P6-2 starts the robot facing a
  corner: a program that waits for the button only stays there, so "the robot is stuck" is wanted
  beside it with "or".

| Level               | Kind      | The mat                                                      | Time  | Best     | Goal           | Solution                                                                                                                  |
| ------------------- | --------- | ------------------------------------------------------------ | ----- | -------- | -------------- | ------------------------------------------------------------------------------------------------------------------------- |
| P6-1 Bump, back off | build     | A cupboard 900, 600 or 1200 mm along, one version each       |       | 4        | stop 40 mm off | start moving forward; wait until touch sensor F is pressed; move backward for 40 mm (it takes over: no "stop moving")     |
| P6-2 By chance      | build     | The room, the robot facing the corner                        | 120 s | 10 (par) | 60 of 81 tiles | forever: start moving; wait until (pressed or stuck); stop; move backward for 40 mm; turn (random integer from 90 to 270) |
| P6-3 Row by row     | build     | The room, the robot in the corner; `bump` a block of its own | 75 s  | 17       | 75 of 81 tiles | repeat 5: bump, turn 90, move 100 mm, turn 90, bump, turn −90, move 100 mm, turn −90 (or 4 times and one more bump, 18)   |
| P6-4 The sofa       | challenge | The room with a sofa; starts with P6-3's program             | 120 s | 21 (par) | 66 of 75 tiles | P6-3's 4 rounds; then forever: bump, turn (random integer from 90 to 270)                                                 |
| P6-5 A real room    | guide     | (the room)                                                   |       |          |                | P6-2's and P6-3's programs on the real robot, a pen drawing where it has been                                             |

**The runs in the simulation** (2026-12-23, seed 6; numbers the episode's script can quote):

- **P6-2, 120 s:** the solution cleans 68 of 81; waiting for the button only, 7. Other turns: 0 to
  360 cleans 70, 90 to 180 75, 100 to 260 69, 45 to 315 71, 1 to 180 68, always 135 69; always 90
  goes round the same few rows, 46, and fails. Eight different seeds give 66 to 76, so the goal,
  60, does not hang on this one.
- **P6-3, 75 s:** the rows clean all 81 in 58 s. A step of 110 or 120 mm cleans 80, of 90 mm 72;
  without the last `bump`, 74, one short. By chance, 50 to 67.
- **P6-4, 120 s:** the rows alone clean 59, done at 47 s; chance alone 65, one short; the rows and
  then chance 70. Over eight seeds chance alone gives 56 to 68 (64 on average, over the goal at two)
  and the rows and then chance 60 to 72 (69 on average, under it at one): the plan with luck after
  it is the better way, and the fixed dice make the level the same for everyone. The rows twice clean 70 and pass too, and so do
  the rows and then always 135, 72: any program that works passes.
- **Shorter ways through, found by a second reader and run on 2026-12-24.** P6-2 with the turn
  first in the loop and the button alone cleans 71 in 6 or 7 blocks, and "the robot is stuck" alone
  69: in the simulation every wall stops the wheels. P6-4 by chance alone passes with other
  numbers: 60 to 300 cleans 74, 90 to 180 69, 45 to 315 68, 100 to 260 67 (0 to 360 53, 120 to 240
  57), in 12 blocks. By the levels rule they all pass, so both levels are open, with a par (ADR
  0022), and P6-2's hint says why to keep the button and "stuck" together: a real robot's wheels
  may spin in place of stopping.
- **Backing off 60 mm** in place of 40 leaves the robot's middle 71 mm from the end tiles' middles,
  outside the 63 mm, and the rows clean only 73.
- A 120 s run takes about 4 to 10 s to work out on the server the tests ran on.

**Not tested on a real robot** (checks 84 to 87). The video's link stays "The video is coming"
until episode 6 is public (ADR 0034).

### As built: project 7's levels (2026-12-24)

The videos have a second season, "gears and mechanisms", and the maintainer accepted its plan on
2026-12-23 ("ทำเลย"): Learn levels for its episode 6 only, "Two minutes"; episodes 1 to 5 are real
builds, which the course's robot does not have. A project's number is its place on the page, not
its video's.

**"Two minutes"** (`/learn/projects/two-minutes`, `src/lib/learn/projects/two-minutes.ts`), levels
`minutes-1` to `minutes-5`, P7-1 to P7-5, in English and Thai (`texts/th/two-minutes.json`), held to
every rule a course level is (D5). The story is several jobs and one clock, as in a robot contest:
the nearest job first is not always the quickest.

- **Nothing new in the simulation, the check or the blocks.** The clock is a level's `seconds`,
  where a run stops; what is not done by then is not done, as a judge sees it. Two helpers joined
  `src/lib/learn/blocks.ts`, `ifDo` ("if … do", no "otherwise") and `timer` ("timer (ms)").
- **A job is a block of your own** (unit 5) that starts by driving to its own place (unit 17's
  "drive to"), so the main program is a list and the jobs may come in any order.
- **The room** (2000 × 1100 mm, no walls, a line every 100 mm) is the episode's table: three plants
  in a row, a lamp in the far corner, a box and a cup to carry to their places. The box and the cup
  are fetched from below: a robot that came from the side drove through them.
- **Two goals so that the idea cannot be skipped** (a second reader's find, 2026-12-24): P7-1 asks
  for the block `lamp` itself, because a drive to the lamp in the program would do, with the block
  left empty; P7-3 asks that the robot reached the card (a hidden place round it), because "lamp,
  home" without looking for it passed all three rooms in 12.6 s.
- **`best` counts the ready-made jobs as they are given** (ADR 0022): `plants` without its middle
  drive also passes the second plant, one block shorter, and earns the three stars too.
- **One obstacle, found by running every order:** the cup's way home passes right beside the box,
  so in the 12 orders with the cup before the box the robot knocks the box away and its claw closes
  on air. The levels rule (any route that works passes) is kept: nothing says so but the run.

| Level                          | Kind      | The room                                                             | Time | Best | Goal                                                 | Solution                                               |
| ------------------------------ | --------- | -------------------------------------------------------------------- | ---- | ---- | ---------------------------------------------------- | ------------------------------------------------------ |
| P7-1 One job, one block        | build     | Plants and lamp; `lamp` is empty                                     |      | 9    | pass the plants and the lamp, with `lamp`            | `lamp`: drive to x 1800 y 800; plants, lamp            |
| P7-2 The nearest job first?    | fix       | Plants, lamp, cup; starts with the nearest first                     | 26 s | 17   | all three                                            | plants, lamp, cup                                      |
| P7-3 Is there time left?       | build     | A red card near, in the middle or far away, one version each; a lamp | 18 s | 14   | the card found; the lamp only if there is time; home | find; if timer (ms) < 6000 do lamp; home               |
| P7-4 Four jobs, one clock      | challenge | Plants, lamp, box, cup                                               | 38 s | 25   | all four, 100 points                                 | plants, box, lamp, cup                                 |
| P7-5 Two minutes on your floor | guide     | (P7-4's room)                                                        |      |      |                                                      | Three orders timed on the real robot, the best 5 times |

**The runs in the simulation** (2026-12-24, every order of the jobs):

- **P7-2, six orders, 26 s:** plants, lamp, cup takes 24.9 s, the only one in time; plants, cup, lamp
  (the nearest first) 27.3 s; the others 28.8 to 38.8 s.
- **P7-4, 24 orders, 38 s:** three are in time: box, cup, plants, lamp 36.5 s; plants, box, lamp, cup
  37.0 s; box, lamp, cup, plants 37.2 s. The nearest first (plants, box, cup, lamp) takes 39.7 s,
  the eight others with the box before the cup 40.4 to 48.3 s, and the 12 with the cup before the
  box lose the box.
- **P7-3, 18 s:** the card is found after 1.6, 3.6 and 7.5 s. Always the lamp takes 19.4 s with the
  card far away, too late, and never the lamp fails with it near; the solution takes 13.1, 14.2 and
  16.4 s. "move until" gives up after 1.5 metres, so the far card is 1450 mm away.

**Not tested on a real robot** (`docs/compatibility.md`, checks 88 and 89). The video's link stays
"The video is coming" until the episode is public (ADR 0034).

### A project's link has a card of its own (2026-12-29)

A video's description and a post carry a project's address (D2). Until 2026-12-29 every page of the
site gave the home page's address as its `og:url`, and
[Facebook treats all links with one `og:url` as one thing](https://developers.facebook.com/docs/sharing/webmasters/getting-started/versioned-link/),
with one title and one picture: a post with a project's link would have shown the home page's card.
Now each page names itself (`src/app/share.ts`). A project's card has its title and a sentence in
English and in Thai, as a page is one file for every language, and a picture of its own from one of
its levels in 3D (`public/share/`, `scripts/docs-pictures/readme_pictures.py --only share`); its
levels' cards have the same picture. `scripts/verify-export.mjs` check 12 holds every page to it.

## A trial without a video: "AI wrote this. Is it right?" (proposed 2026-12-24)

- Status: **Proposed**, built as a trial. The maintainer tried it on 2026-12-24 and had it put on the
  live site as a trial (“ใช้ได้ … เอาขึ้น production ได้เลย”). Whether the kind of level stays, and what
  comes of it, is still open.

**What it tries.** A new kind of level (`judge`, `src/lib/learn/ai-answer.ts`): somebody asked an AI
for a program, and its answer is in the blocks. The child reads the blocks and answers "Is the AI's
program right?" before Run can be pressed. The robot then shows who was right, and a wrong program
is the child's to mend. The rule behind it is the maintainer's: an AI is a helper whose work a
person checks. **No AI is asked and nothing is sent anywhere**: MatPilot wrote the answers
beforehand (`Level.aiAnswer`), and every such level says so.

**Why it is here.** A project keeps the course's counts, certificates and the README's numbers as
they are (D4), and has its own row and address, so it can be taken away again. Two of the projects'
rules do not fit a trial of a kind of level, and `Project.trial` sets them aside for it alone
(`projects.test.ts` holds every other project to them):

- it has no video (D1): its row and page say "A trial of a new kind of level, without a video", and
  no "The video is coming", which would not be true;
- it does not end with a guide for the real robot (D7).

It stands after the video series, as project 8. A trial that stays gets a place of its own; one that
goes frees the number. Until then no video's description may carry its address (D2).

**How a judgement counts:**

| The AI's program | The child says | The page says                             | Then                                     |
| ---------------- | -------------- | ----------------------------------------- | ---------------------------------------- |
| wrong            | No             | "You judged right!", green, success sound | mend it; the mended run passes the level |
| wrong            | Yes            | "The AI was wrong", orange                | mend it; the mended run passes the level |
| right            | Yes            | "You judged right!", green, three stars   | the level is passed                      |
| right            | No             | "The AI was right", orange                | the question is asked again; not a pass  |

**Choices made so that the child reads the program**, each open to change:

- the question is under the blocks, so it is met after them, and the blocks are locked until the
  robot has run the AI's own program;
- every one of its levels has the same kind, goal and first hint, and no Watch how to pass, so nothing but the
  blocks and the mat tells which answer is right; the hints about mending come after the run;
- the reason ("Why") shows only after a pass, and what was said is kept with the learner's progress
  (`LevelProgress.judged`), so a level asks once; Start over asks again.

| Level                         | The AI's answer                                                                   | Right? | Best |
| ----------------------------- | --------------------------------------------------------------------------------- | ------ | ---- |
| P8-1 To the Red house         | drives 800 mm along, the house's place on the mat; the robot starts at 300 mm     | no     | 5    |
| P8-2 The green parcel         | drives away from the house first, to get behind the parcel, round the pond        | yes    | 5    |
| P8-3 Once round the pond      | "repeat 2 times" round four sides, with only two drives in it                     | yes    | 5    |
| P8-4 At the red line          | waits 2 seconds instead of looking: right only where the line is near             | no     | 5    |
| P8-5 Soup for three houses    | serves all three houses, in the order it meets them, not the order they called in | no     | 6    |
| P8-6 One crossing, two robots | backs out of the crossing and says "free", which nobody asked for in the request  | yes    | 5    |
| P8-7 Then into the garage     | opens the claw before it turns, as the rule says; the parcel is still in the claw | no     | 6    |
| P8-8 The flower pot           | drives at full speed into what is in the way, and pushes it along                 | no     | 4    |

**Levels 3 to 8** (added 2026-12-24, on the maintainer's word: one for each episode) have the ideas of the
videos' season 3, "Code you can touch", each in a small problem of its own on the mat: steps played in
order, looking again until it is true, first come first served, one at a time and give it back,
states that are never both true, and the part that gives way. They use only blocks and goals that
were there. Three of the eight answers are right, in no pattern. A wrong one runs to its end and
fails by where things are then, never by an error, so the mat shows why. In P8-5 and P8-8 the program even does
what the request says, and in P8-7 it keeps the rule it was given: what was missing is the rule nobody
said, or a better question, and the reason says so.

**The fewest blocks.** Drives (moves and turns) were searched with the robot's outline, 184 × 126 mm,
2026-12-24: none passes P8-1 or P8-2 with four blocks, P8-3 with four, a repeat of two included
(steps of 20 mm and 3°), P8-5 with five (25 mm and 5°; P8-5 and P8-8 have walls, as a long slant off
the mat would pass), or P8-8 with three (10 mm and 1°). P8-4, P8-6 and P8-7 were run in the
simulation, each way with one block fewer than the best: 74 slants straight to P8-4's house, 132 of
robot A's programs of one or two blocks, and 920 ways to carry, let go and turn in five. None passes.
The reasons are at the top of `src/lib/learn/projects/ai-wrote-this.ts`.

**Not claimed:** P8-5 checks that each house got its soup and that the robot ends at Blue, the last to be
served, not the order of the visits. A far longer program that serves Blue first and comes back to it
at the end would pass too; no goal for an order was made for this one level.

## A second trial: "Race two plans" (2026-12-25)

- Status: **on trial**, as project 9, after project 8, whose number and levels' numbers stay.

Six levels of a new kind (`race`), one for each video of the fourth season: a plan as a picture flow
chart, against a plan written beforehand and shown as the AI's. They have no robot, no mat and no
blocks. The kind has its own record, [ADR 0040](0040-race-levels.md). The project is on trial for the
same two reasons as project 8: no video yet (D1), and no guide for the real robot (D7).

## A third trial: "Too hot! Too cold!" (proposed 2026-12-26)

- Status: **Proposed**, built as project 10, after project 9, whose number and levels' numbers stay.

Five levels about feedback when the answer comes **late**, the idea of a film about setting a shower:
whoever turns the tap again before the water has come turns too far. The project is on trial for two
of project 8's reasons: its film is not public (D1), and it has no guide for the real robot (D7). Its
levels are of kinds that were there (`fix`, `build`, `judge`), so its row and page say "On trial, without
a video yet" instead of "A trial of a new kind of level".

**The delay is the robot's own.** The robot is the needle of a long thermometer on the floor: blue is
cold, one green square is just right, red is too hot. The child's program looks at the colour and puts
a turn into a variable, `pipe`. A "when" stack beside it, which the child can read, takes everything out
of `pipe` and drives it. There is no "wait" in that stack. While the robot drives, the program looks again
at a colour its last turn has not changed yet, so more turns pile up. The simulation has no leaning
robot, no lag setting and no trick for this, and nothing in the engine changed.

| Level                            | Kind  | The new thought                                               | Best |
| -------------------------------- | ----- | ------------------------------------------------------------- | ---- |
| P10-1 Wait for it                | fix   | turning without waiting fills the pipe: wait, then look       | 14   |
| P10-2 Too hot! Too cold!         | fix   | a step bigger than the green jumps over it, to and fro        | 17   |
| P10-3 The long pipe              | build | the wait belongs to the pipe: this one answers after 3.5 s    | 18   |
| P10-4 Big mistake, big turn      | fix   | far away a big step, close by a small one, in 10 s            | 18   |
| P10-5 Tell the AI about the pipe | judge | the AI's program is right, because somebody told it the delay | 17   |

**What was added for it:**

- a goal, `stays`: the robot stands still in a zone for the last 3 seconds (`settledIn`,
  `src/lib/learn/check.ts`). The goals that were there ask where the robot ended or whether it came,
  and a robot that swings over the green can do both. A level made on `/learn/make` cannot have it yet,
  as it cannot have `clean` or `stop-gently`;
- a stack a level gives can be **locked** (`locked`, `src/lib/learn/program.ts`), with Blockly's own
  `deletable`, `movable` and `editable`. Otherwise the shortest way to pass is to change the pipe. On the
  way to the Blocks page the locks come off (`unlocked`). Editing the program as Python makes
  the blocks anew, without the locks. Locked blocks have a dashed edge (`globals.css`), and the pipe
  stands lower than the whole solution, so that the child's program has room to grow;
- a run that misses `stays` says so, and not "The run was stopped after 14 seconds": these programs
  run for ever on purpose. The same goes for the text for the learner's own AI;
- while Run waits for an answer on a judge level, the run's timeline is not shown: P10-5 is the first
  judge level with a "when" stack, and on a low window the words, the timeline and the buttons left the
  3D view 55 pixels;
- a zone's name can be in its top-right corner (`Zone.labelRight`), here so that the robot does not
  stand on "cold".

**The numbers.** Each level has two or three versions, by its mat or by where the robot starts, and
`best` counts the pipe's own blocks (9, or 10). The measured steps and waits that pass and fail, and
the search for shorter programs, are at the top of `src/lib/learn/projects/too-hot-too-cold.ts`. The
search used a model of the pipe, not the simulation, with turns in steps of 10. It found shorter programs while the
levels had two versions; with the versions there now it finds none. P10-4 and P10-5 are pars
(`Level.par`): in P10-4 one step for every colour, too big for the green, can still land in all three
greens by luck (285 does), and P10-5's counted repeat allows a program one block shorter.

**Not claimed.** "Use a wait" is a goal of its own because a very small step without a wait (1 mm at a
time) also settles: that is true of real taps too, and a good answer to talk about. Nothing here was
tried on a real robot.

## How it fits together

    src/lib/learn/projects.ts            Project, PROJECTS in order, ALL_LEVELS, a level's place
    src/lib/learn/projects/<name>.ts     a project's words and levels (lane-keeping.ts, adaptive-cruise.ts, where-am-i.ts, warehouse-robots.ts)
    src/lib/learn/texts/th/<name>.json   its Thai: the project's words and its levels', by id
    src/lib/learn/check.ts               project 2's goals: stop-gently (stopsOf), keep-gap (widestGap)
    src/lib/learn/tiles.ts, dust-picture.ts     project 6's floor of tiles and its dust; the clean goal
    src/lib/ldraw/fixtures/claw-bot-cruise.ldr  project 2's robot, checked by cruise-build.test.ts
    src/lib/ldraw/fixtures/claw-bot-bumper.ldr  project 6's robot, checked by bumper-build.test.ts
    src/app/(studio)/learn/projects/     /learn/projects and /learn/projects/[project]
    src/components/learn/ProjectRow.tsx  a project on the map
    src/components/learn/ProjectPage.tsx a project's page
    public/learn-thumbs/<id>.webp        its levels' pictures, taken as the course's are

## Consequences

- Each video has a page to send viewers to, in English and Thai, whose levels are proved by the
  same tests as the course's.
- The course stays as it is: 180 levels in 18 units, its Start and Carry on, its certificates,
  and the README's numbers. Project levels are not in `LEVELS`, so the README's test and the
  infographic need no change. The README may say "projects" but must not say "<number> levels"
  of them, as its test reads every such phrase as the course's.
- The levels' pictures need no change to the script: it takes every bubble on `/learn`. The
  infographic counts only the units' rows, so a project's row must not use `learn-unit-row` with
  a `unit-` label.
- A made level's guide may link to a project's page and levels once `GUIDE_PAGES` (made from
  `LEVELS` today) lists them too. D16's "one of MatPilot's own pages" covers them, so ADR 0023
  needs no change for that. As with any new page, a page loaded before refuses a file that links
  to one. ➡️ Done in 20a: `GUIDE_PAGES` (`own-guide.ts`) reads `ALL_LEVELS` and `PROJECTS`.
- Each project adds a page, about five levels' pages and their pictures (about 4 KB each today)
  to the site and its offline copy. The videos stay on YouTube (ADR 0032 D5, ADR 0034).
- Every new project is ongoing work: levels, Thai words, pictures and tests. That is what keeps a
  link in a video description working and its levels passable.
- The pilot's levels are tuned to the simulated sensor's spot. The real robot's gain will differ,
  which the "… for real" guide says (D7).
