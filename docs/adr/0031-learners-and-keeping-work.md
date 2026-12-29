# ADR 0031: Where a child starts, learners on one computer, and keeping their work

- Status: **Accepted** 2026-12-14, on the maintainer's ask: the overnight list of UX fixes from
  their project review of 2026-12-14 (items U2 and U3, with F3's learner profiles). The
  decisions below were made by the agent that built them on
  2026-12-15, inside that ask. **The maintainer reviews the look** (the Learn map's "Who is
  learning?", Back up everything and the notice); the decisions stand unless they say otherwise.
  ➡️ Built with this ADR in PR #244 (merged 2026-12-15, 02:17 ICT).
- Date: 2026-12-15
- Builds on:
  - [ADR 0022](0022-learn-course.md): the Learn course, its progress kept in the browser and its
    progress file;
  - [ADR 0023](0023-make-your-own-level.md): made levels, their file, D8 (where a loaded level
    goes) and D11 (a loaded level's proof is run again);
  - [ADR 0016](0016-robots-and-mats.md): robots and mats kept in the browser, and their files;
  - [ADR 0024](0024-offline-app.md): asking the browser to keep the storage for good, until now
    only for the offline copy.

## Context

The maintainer's words, 2026-12-14:

- U2: "ปุ่ม 'เริ่ม' พาเด็กที่ไม่มีหุ่นไปหน้า 'หาชิ้นส่วนในชุด SPIKE Prime' ทั้งที่หน้าแรกบอกว่า 'ไม่ต้องมี
  หุ่นยนต์' และผ่านบทที่ 1 ครบแล้ว ปุ่ม 'เล่นต่อ' ก็ยังพากลับไปที่เดิม" ("Start takes a child with no
  robot to 'Find its parts in your SPIKE Prime set', although the home page says 'no robot
  needed'; and after all of unit 1 is passed, Carry on still goes back there").
- U3: "งานเก็บในเบราว์เซอร์เดียว ถ้าเก็บไม่ได้ก็ไม่บอก และพี่น้องใช้เครื่องเดียวกันจะทับดาวกัน" ("work
  lives in one browser; when it cannot be kept nobody is told; and brothers and sisters on one
  computer overwrite each other's stars").

What the review found in the code:

- Start and Carry on went to the first level not passed in the course's order
  (`progress.ts` `nextToDo`), and unit 0, Build your robot, is first: three guide levels for the
  real robot, with 15 ticks, before a robot moves.
- The Blocks page's program, Learn progress, robots and paths were written with an empty
  `catch`: a full or blocked storage lost the work without a word. Only the level maker said so.
- `navigator.storage.persist()` was asked only by "Keep on this device" (the offline copy), so a
  browser could clear a child's work when its disk ran low, or (Safari) after days unused.
- One browser was one learner: brothers and sisters shared stars and overwrote each other's
  programs in the levels.
- No backup of everything: five kinds of file, saved one by one.

## Decisions

### D1. Start begins at level 1-1; Carry on goes on from the level last played

- Unit 0 stays on the map, first, as an **optional** unit for children with the real robot: its
  frame is dashed, its title says **Optional**, and a line under it says "Got the robot? Build it
  first. No robot? Skip this unit: Start takes you to unit 1, all in 3D." (`Unit.optional`, set on
  unit 0 only; `course.ts` `OPTIONAL_LEVELS`).
- The progress keeps **the level last played** (`Progress.last`): set when Run is pressed in a
  level (`withPlayed`) and when a level is passed (`withPass`). Opening a level does not set it.
- Where Start and Carry on go (`nextToDo`), in this order:
  1. the level last played, when it is not passed yet (the child was in the middle of it);
  2. else the first level after it not yet passed;
  3. else, and when nothing has been played, the first level not passed from the start.
     A level of an optional unit is chosen only when the level last played was in that unit: a
     child building the robot goes on through unit 0 into unit 1, and nobody is sent back to it.
- The button says Start until something is played or passed, then Carry on.
- Progress kept before this has no `last`: it takes rule 3, without unit 0.

### D2. One notice when the browser would not keep the work

- Every place that keeps a child's work tells one watch whether the browser kept it
  (`src/lib/storage/keep.ts`, `keepText`): the Blocks page's program, Learn progress and the
  programs left in the levels, the learners, robots, mats and the Mats page's paths.
- One notice, at the bottom of the Blocks, Robots, Mats and Learn pages (`KeepNotice`, in the
  studio layout), names what was not kept and says what to do: "Press Save, then Save to this
  computer" (where the page can save the work as a file), and "In a private window, open MatPilot
  in a normal window. Otherwise, let this site keep data in the browser's settings."
- It stays until **OK** is pressed, and on that page comes back only for another kind of work, so
  a child is not told again at every change. A later save that is kept takes its kind away.
- Made levels keep the maker's own message ("This browser would not keep the level"), which was
  already there.
- ➡️ Since 2026-12-18 the lesson clips saved for offline use the same watch, notice and asking
  (`clips` in `keep.ts`; [ADR 0030](0030-lesson-videos.md) D8).

### D3. Ask the browser to keep the storage for good, at the first real save

- The first save of the child's work **after they have used the page** (a click or a key:
  `navigator.userActivation.hasBeenActive`, where the browser has it) asks
  `navigator.storage.persist()`, **once a page**. A save made as a page opens does not ask, so
  Firefox, which asks the person, never asks before anything was done. A browser that already
  keeps the storage is not asked again.
- The asking is shared with the offline copy's "Keep on this device"
  (`src/lib/storage/persist.ts` `askToKeep`, used by `src/lib/offline/client.ts`).

### D4. Learners: "Who is learning?" on the Learn map

➡️ How it looks and what a learner holds changed on 2026-12-29: a drawn face and a name, and a menu
("Pictures at the top of the map", below). Whose progress is whose is as decided here.

- A row of buttons, one per learner, the one learning pressed; **Add a learner**, **Rename** and
  **Remove** for the one learning. Remove asks first (the browser's confirm, as the Blocks page's
  Start over does) and deletes that learner's stars and programs from this computer; it is greyed,
  with a tooltip, while there is only one learner. At most 30 learners.
- A learner is a name and an id, nothing else: no account, no password, nothing sent anywhere.
- **Per learner:** the Learn progress (stars, best blocks, the programs left in the levels, robot
  B's too, and the level last played). **Shared** by everyone on the computer: made levels,
  robots, mats and paths, the Blocks page's program, and the settings.
- **Nothing is lost or moved.** The progress kept before learners becomes the first learner's,
  under the same key (`matpilot.learn.progress.v1`), and the certificate's name
  (`matpilot.learn.name.v1`) becomes their name. Other learners' progress is kept beside it
  (`matpilot.learn.progress.v1.<id>`), and the list in `matpilot.learn.learners.v1`. A copy of
  MatPilot from before (an offline copy not yet updated) still shows the first learner's.
- The certificate shows the learner's name, and typing it there renames the learner.
- The progress file names the learner (`"learner"` in the file, and
  `matpilot-learn-progress-<name>.json`). Loading one adds it to the learner shown, as before
  (the better of each level), and says whose progress it went into.
- `src/lib/learn/learners.ts` (pure), `src/hooks/useLearners.ts`,
  `src/components/learn/LearnersPicker.tsx`.

### D5. Back up everything, and Restore

- ➡️ Since 2026-12-29 two small buttons, **Back up** and **Restore**; what they do is unchanged.
- Beside the progress file on the Learn map: **Back up everything** and **Restore from a
  backup**. With more than one learner, Back up asks whose stars go in it: **Only <name>** or
  **Every learner**. The rest of what the computer keeps always goes in.
- **One file** (`matpilot-backup-<date>.json`, or `matpilot-backup-<name>-<date>.json` for one
  learner; format `matpilot-backup`, version 1; ➡️ version 2 since 2026-12-23, as the course robot's
  left colour sensor is on D since then, [ADR 0022](0022-learn-course.md) D5; version 1 still
  opens) holds: each learner's name and progress, the made
  levels, the robots, the mats (with the PDF or picture each was drawn from) and each mat's path.
  Each part keeps **its own file's format** inside it (a made level's, a robot's, a mat's).
- **Restoring checks the file as the other loaders do**: each part is read by its own file's
  reader (`parseLevelFile`, `parseRobotFile`, `parseMatFile`, `readPaths`, `readProgress`); a part
  that does not read is left out and counted; a file from a newer MatPilot is refused; at most
  300 MB. Before anything changes, the page says what the file holds (each learner and their
  levels passed, made levels, robots, mats and paths) and waits for **Restore** or **Cancel**.
- **Restoring adds and never deletes:**
  - a learner with the same name gets the better of each level, keeping the programs left here;
    a learner with no name matches only the same id with no name; when the only learner here is
    new (no name, nothing played), the backup's first learner takes their place, so a new
    computer gets no empty extra learner; the others are added; the learner shown stays shown;
  - made levels are placed as a loaded level is (ADR 0023 D8), their proof run again (D11);
  - robots are placed as a loaded robot is (the same robot is not added twice);
  - a mat whose id is here already is left as it is here; others are added, drawn again from
    their PDF or picture; a mat's path is put back only when that mat has none here.
- The format, its checks and the learners' merge are pure (`src/lib/backup/backup.ts`); reading
  and writing the stores is `src/hooks/backupWork.ts`. Both load only when a button is pressed.

#### Amendment 2026-12-27 (**Proposed**): the programs of the Blocks page and the Program & Monitor page

"Back up everything" did not hold the Blocks page's program: a family that moved to another
computer with the file lost it.

- **Two more parts:** the Blocks page's program (its name, tabs and robot, in the program file's own
  format, read back by `parseProgramFile`), and the Python on the Program & Monitor page, as its
  text. Each goes in only when it is somebody's work: not the untouched starter program, no blocks at
  all, or an example as it comes.
- **Version 3**, only when one of the two is in the file: a page from before would restore it without
  them and say all went well, so it is told to update instead. A backup with neither stays version 2.
  Versions 1 and 2 still open.
- **A program that is there is never replaced unasked.** The backup's goes in where nobody's work is.
  Otherwise the result names it and gives two buttons: **Open it on the Blocks page**, through the
  hand-over a Learn level uses (that page asks, and its Undo brings the old program back), or **Save
  it as a file**. The Python has only the second: its page has no way to open a file.
- **Left out:** the GitHub token and the AI keys, always; the settings; which GitHub file a program,
  robot or mat came from; the AI helper's last questions and answers; the hardware test's results; the
  lesson clips. A drive recorded with a controller is kept only in a made level, which the backup
  already holds. `src/hooks/backupWork.test.ts` lists every key the site keeps in the browser, and
  fails on a new one until it is said whether the backup holds it.
- **D2's notice on the Program & Monitor page too:** that page still wrote its Python with an empty
  `catch`. It now tells the same watch (`python` in `keep.ts`) and shows the same notice, which says
  to copy the Python into a file, as that page has no Save.

## Not done, for later

- One question on a first visit, "Do you have a robot?" (the review's F1), which could also put
  unit 0 or the hub buttons first.
- A reminder to back up after some new passes.
- The Blocks page's program in the backup (it has its own file and Undo after a replace).
  ➡️ Proposed 2026-12-27: D5's amendment above.
- The learner's name on a level's page, so a child sees whose stars they are earning.
- Progress saved to the team's GitHub folder, as programs are (the review's F2).

## On a phone the files are under one line (proposed 2026-12-27)

➡️ SUPERSEDED on 2026-12-29 by "Pictures at the top of the map", below: the buttons are small enough
to stay in sight on a phone, and the note about the Thai words is gone from this page.

On a phone the four buttons and their words stood between a child and the first level, nearly two
screens down. In one column (`ONE_COLUMN`) they are under **Keep my work as a file**, closed until
pressed; with them the count of levels passed, whose words are about the file. The note about the
Thai words is on a phone's first visit only (`useSeenBefore`). A wide window is as it was.

A maintainer's rule is that a control is always seen, never hidden until it works. This line keeps
to its reason: the buttons are not hidden because they cannot work now, and the line that opens
them says what they are for.

## Pictures at the top of the map, and learners with faces (2026-12-29)

The maintainer opened the Learn page and found too many words on it: much of it could be pictures,
or an icon and one small word, as the page has its own How to clip by now. They asked too for
learners to have drawn faces to choose from, which children and grown-ups like. Two mockups were
made; they chose version A, picture cards, on 2026-12-29.

- **Two pictures to press** (`LearnGo.tsx`): the next level's own 3D picture, which Start or Carry on
  opens, with how many levels are passed; and Make a level, a drawing (`MakeLevelPicture.tsx`). When
  every level is passed the big one leads to the projects.
- **A learner is a name and a drawn face** (`src/lib/learn/faces.ts`, `LearnerFace.tsx`): five
  choices, hair, an extra, skin, hair colour and background, kept as those five and never as a
  picture. MatPilot's own drawings; no photo can be used, and nothing is sent anywhere. Twelve ready
  ones, or one of the child's own (`LearnerDialog.tsx`). A learner from before gets a face that
  stays the same for them until they choose. The name may be empty. A backup carries the faces; a
  learner who is here already keeps the face they have here.
- **The one learning has a menu** on their own face: Change face or name, Save stars as a file, Open
  stars from a file, Remove (greyed, with its reason, while there is only one). So D4's rule that a
  control is always seen holds for what is pressed often; what is one learner's own is one press
  away, behind three dots.
- At most eight faces are shown, the one learning always among them; the others are behind "+4".
- **Your levels**, **Back up** and **Restore** are an icon and a word each, in one row with the faces.
- **Each unit says one short line**, `unit.<id>.line` in the word tables (`project.<id>.line` for a
  project on the map); the longer text stays on certificates, in Ask your own AI and on the
  project's page. Ask your own AI is a small button at the end of each unit's title.
- **The words for grown-ups are at the page's end**: what a level is, that projects do not count, where
  the stars are kept, and what a backup holds.

`scripts/e2e/learn_start_keep.py` and `learn_phone.py` check it.

## Kept when the page is left at once (2026-12-29)

The Mats page and the level maker wait a moment before they write a change, so that a drag is one
save and not a hundred. A page left inside that moment lost the change: a tick, a robot moved, a
level's name. Now the first change is written at once, the ones after it at most every 300 ms, and
what is still waiting is written as the page is put away (`pagehide`, `visibilitychange`), in the
same turn, on the database already open: a browser lets nothing more run after that
(`src/lib/storage/save-soon.ts`). `scripts/e2e/kept_on_leaving.py` checks it.

## Consequences

- A child with no robot starts moving a robot on the first press, and Carry on follows them.
- A browser that loses work says so once, with what to do; and is asked to keep the work.
- Brothers and sisters, or a class on one computer, keep their own stars and programs.
- One file carries everything to another computer, or back after a browser was cleared.
- `scripts/e2e/learn_start_keep.py` checks it in a browser.

## The learner's face on the certificate (proposed, 2026-12-30)

- **The certificate shows the drawn face** of the learner whose browser it is, over the name typed on
  it, on the screen and in print. A child chose that face; the paper on the wall is theirs.
- **The map's two cards tick softly** when the mouse comes onto them, as the home page's cards do
  (`useHoverSound`: a mouse only, with the block sounds' switch, never before the page's first press).
- **The certificate is also saved as a picture** (`src/lib/learn/certificate-picture.ts`,
  `useCertificatePicture`): a phone has no printer at hand, and a family passes a picture on. It is
  drawn in the browser from what the certificate shows. A phone or tablet opens its own Share sheet,
  where a person keeps it or chooses whom to send it to; a computer saves it in Downloads. MatPilot
  sends nothing, and the note under the buttons says so.
