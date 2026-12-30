# ADR 0023: Make your own level, and share it

- Status: **Accepted** 2026-12-04. The maintainer asked for the feature: "ผมอยากให้มี ฟีเจอร์
  สร้างบทเรียนเอง และสามารถ เซฟ และ โหลด ได้ ทั้งจาก local และ github เผื่อ จะมีโจทย์ ท้าทายใหม่ๆ
  มาแชร์กัน" ("I would like a feature to make your own lessons, and to save and load them, both
  locally and on GitHub, so that new challenges can be shared"). They were away when they asked.
  The agent chose D1–D10 below, following the course's own rules (ADR 0022).
  - **D1–D10 confirmed by the maintainer on 2026-12-04:** "ใช้ตามที่ทำมาได้เลย" ("use them as
    built").
  - **Amended the same day** with D11–D13 (the section at the end), the maintainer's answers to
    two open questions: re-run a loaded level's proof ("อยาก", yes), and give made levels versions
    of the mat and predict levels ("อยาก", yes).
  - **Amended again later the same day** with D14–D16: controller recordings, blocks of your own
    and guides in made levels ("อยาก", yes; all three, when asked which).
  - ➡️ **Built:** D1–D10 in PR #127, D11–D13 in #128, D14–D16 in #132 (2026-12-04); D17 in #158;
    D18 and D19 with Learn units 14 and 16 (#184, #190, 2026-12-07).
  - ➡️ **Decided 2026-12-21 (delegated by the maintainer):** a level offering the "Where am I"
    blocks is file version 7 (the decision after D19 below).
  - ➡️ **Proposed 2026-12-29:** a made level in a link or a QR code, beside D7's file and GitHub:
    [ADR 0042](0042-share-a-program-by-link.md), D9 to D16. D6, D8 and D11 hold for it as written.
- Date: 2026-12-04
- Builds on:
  - [ADR 0022](0022-learn-course.md), the Learn course: a made level is a level like the course's,
    played on the same page with the same robot, simulation and stars;
  - [ADR 0011](0011-save-load-github.md) and [ADR 0016](0016-robots-and-mats.md): saving and
    loading in the team's GitHub folder, beside programs, robots and mats.

## Context

The course's 83 levels (on 2026-12-04; ➡️ `src/lib/learn/course.ts` has today's) are written in
code (`src/lib/learn/units/`), and each is proved solvable by
a test that runs its solution through the generator and the simulation (ADR 0022). A child, a
parent or a coach cannot add one without a programmer.

The maintainer wants new challenges to be made and passed around: one child makes a problem,
another solves it. "Local" and "GitHub" are the two places MatPilot already saves programs, robots
and mats: a file on this computer, and the team's GitHub folder (ADR 0011).

## Decisions

- **D1. Two new pages, and a part of the map.**
  - `/learn/make?level=<id>` is the level maker.
  - `/learn/play?level=<id>` plays a made level.
  - The map (`/learn`) gets **Your levels**, at its end, after the course. It has ➕ Make a level,
    Load a level…, and a card for each made level, with its picture, stars, Play and Edit.
    _(Since 2026-12-29 Make a level is the second picture at the top too, with a link down to Your
    levels: the end of the map is some 170 turns of a mouse's wheel away.)_
  - The site stays a static export: both pages are built once, and the level they show comes
    from this browser, named in the address.
- **D2. A made level is made of the course's pieces, and is played by the course's page.**
  - The mat: its size, the grid, walls, coloured zones, black lines, parcels and fixed blocks
    (`scene.ts`). A zone can be hidden, as the course's are: a place a goal checks, such as
    "just before the line", that is not drawn on the mat. The maker shows it dashed.
  - The robot's start, the goals, the blocks it offers, a time limit, a story, the goal in a
    sentence, and up to three hints.
  - It is shown on a mat picture drawn from the same shapes. Dragging moves a piece, and every
    number can be typed, in millimetres.
  - It becomes an ordinary `Level` (`own-level.ts`, `ownToLevel`), so the level page, the
    simulation, the checks and the stars are the course's, unchanged.
  - Kinds: **Build it** (no blocks to start with), **Fix the bug** (a starting program with a
    mistake), and **Challenge**.
  - Goals: all the course's kinds. These are stop in a zone, stop wholly inside one, keep off one,
    pass over one, a parcel in a zone, carry a parcel and let it go, never bump into anything, end
    facing a way, and use a kind of block.
    ➡️ Later goals came with D17 and D18. Not a team's goals ("the robots never touch", `keep-gap`;
    a made level has one robot, [ADR 0026](0026-two-robots.md)), nor project 2's `stop-gently`
    ([ADR 0033](0033-projects-in-learn.md)): a file with one is refused (`own-file.ts`).
  - **Not in the first version:**
    - versions of the mat (trials); ➡️ added by D12, the same day;
    - predict levels; ➡️ added by D13, the same day;
    - controller recordings; ➡️ added by D14, the same day;
    - blocks of your own; ➡️ added by D15, the same day;
    - guides. ➡️ added by D16, the same day.

    The file has room for them later (D6).
- **D3. The blocks a level offers are chosen from a fixed list** (`own-blocks.ts`): the course's
  blocks, in groups.
  - The groups are:
    - Drive (move, turn, wait);
    - Repeat (repeat, repeat until);
    - Sensors (move until, colour is, if/else);
    - Lines (follow, line up);
    - Walls (square up);
    - Claw (close, open, go to position, set position to 0);
    - Variables (set, change, the value, compare, a number).

    ➡️ Groups added later: The controller and Blocks of your own (D14, D15), Two things at once
    (D18), When something happens (D19), and "Where am I" (2026-12-09, with Learn unit 17, PR
    #217, [ADR 0027](0027-navigation.md)). `own-blocks.ts` holds the list. ➡️ "Where am I" had
    no file version until 2026-12-21 (the decision after D19 below).

  - A level file names them by id. It never carries a toolbox of its own, so a file from someone
    else cannot put an unknown block in the editor.
  - A level with variables names them (up to three).
  - ➡️ [ADR 0035](0035-supporting-matpilot.md), accepted 2026-12-16, gives supporters extra
    levels as level files, made from this list as it is (its D6 A). Adding the projects' blocks
    to it (its D6 B, a D20 here) is decided when a set first needs them.
- **D4. A level is proved by solving it: ▶ Try it.**
  - The course's rule is that every level has a solution that passes. A made level follows the
    same rule, with its maker as the test.
  - Try it plays the level, with a note at the top. The first program that passes is kept as the
    level's solution, and its number of blocks becomes the level's best (three stars at that many
    or fewer).
  - The proof is for the level as it was tried. A fingerprint of everything that decides whether
    a program passes is kept with it: the mat, the start, the goals, the blocks offered, the
    variables and the time limit. When any of these changes, the level is no longer proved until
    it is tried again. The words, the hints and the starting program can change freely.
  - An unproved level can still be saved, shared and played. It says "Not solved by its maker
    yet", and every pass of it earns three stars.
  - In Try it, a Fix the bug level's starting program is made in the same editor: **Use these
    blocks as the starting program**. So a Fix the bug (or Predict) level can be tried before it
    has one; only its players need it. (Added 2026-12-04 after a review: until then, such a level
    without its program could not be tried, so its program could not be made.)
  - A program with a block the level does not offer (left in the editor from an earlier try)
    neither proves the level nor becomes its starting program; the page says why.
- **D5. Kept in this browser as it is made.**
  - Levels are kept in local storage (`matpilot.learn.own.v1`), up to 50, with nothing to press.
  - Progress in a made level (stars, the program left in it) is kept like the course's, by the
    level's id. It does not count towards the course's units or certificates.
  - ➡️ Since 2026-12-14 ([ADR 0031](0031-learners-and-keeping-work.md)): the made levels are
    shared by every learner on the computer, the progress in them is each learner's, and both are
    in Back up everything.
- **D6. The file: `<name>.matpilot-level.json`** (`own-file.ts`).
  - The format is `matpilot-level`, version 1: the level's data, when it was saved, and nothing
    else.
  - It is checked as it is opened, because a shared file is someone else's data:
    - its size, its text's lengths, the number of pieces and the mat's size have limits;
    - every piece lies on the mat (a parcel or block hanging over an edge is moved on);
    - every goal names its zone or parcel by a proper id;
    - its programs are rebuilt from what the list's blocks can be (`cleanProgram`): each block's
      type, id, place, fields (short texts, numbers, variable ids), only the inputs its block has,
      and only two kinds of extra state, an "if"'s parts (at most 20 "else if") and the motors
      the claw's open block has. Locked, hidden or commented blocks, and anything else, are not
      kept. A block of a type the list does not know makes the file refused.
  - A file that fails is refused with the reason in words. Words from a file are shown as text,
    never as links or HTML.
  - **Not finished is not refused.** A level whose goal names a zone or parcel the mat does not
    have, or whose starting program has a block it no longer offers, opens, but is not played: its
    page lists what to mend, with a link to the maker. The maker can leave a level like this while
    it is being made (a goal added before its zone), and it can be saved so.
  - **The levels kept in this browser** are read with the same check, but more forgivingly: a
    program that cannot be read is left out instead of the level, so a level is never lost
    because of a state the maker allowed. (Added 2026-12-04 after a review found the first
    version dropped such levels, and the next save erased them.)
  - **A proof in a file** is kept only when its solution uses only the level's blocks. It is not
    run again when the file is opened, so a file edited by hand could claim a proof it does not
    have; the cost is stars, not safety. Re-running a loaded level's solution in the simulation
    is possible later. ➡️ **Superseded by D11 the same day:** a loaded proof is now run again
    before it is kept.
  - A file from a newer MatPilot (a higher version) is refused, with a note to reload the page.
- **D7. Save and load: on this computer and on GitHub**, with the dialogs the Robots and Mats
  pages use (`src/components/files/`).
  - **On this computer:** Save downloads the file, and Load opens one.
  - **On GitHub:** the team's folder set up for programs (ADR 0011), beside programs, robots and
    mats, told apart by the ending `.matpilot-level.json`. The same rule applies: a teammate's
    newer version is never replaced without asking.
  - No new origin is used. The page talks to `https://api.github.com` only when Save or Load is
    pressed, as for programs.
- **D8. A loaded level that is already here, or has the id of one that is:**
  - if a level here is the same level (the same fingerprint, words and program), whatever its id,
    that one opens, and takes the loaded one's proof when it is better (proved, or by fewer
    blocks), so loading the same file again never adds a copy;
  - otherwise one with the same id is kept beside it, with its own id, as the Mats page does with
    mats.
- **D9. "Made by" is optional.**
  - It is empty to start with, and shown on the level's page when filled.
  - It travels in the file. Saving a level with a name to a public repository asks first, as
    saving a competition mat does.
  - The course's own pages never ask for a name.
- **D10. Remix.**
  - A level's maker page has **Make a copy**. A level that was loaded can be changed and saved
    under another name, so a shared challenge can be made harder.
  - Every course level with blocks has **✏️ Make your own version of this level**
    (`own-remix.ts`). It copies the level's first mat, its start, its goals, the blocks a made
    level can offer, its words, and a Fix the bug level's program into a new made level, and opens
    it in the maker.
  - Left out: the other versions of the mat, blocks of your own and a controller recording. Guides
    and controller levels have no button. ➡️ **Since D12 and D13 (the same day)** the other
    versions of the mat come along, and a predict level stays a predict level. ➡️ **Since D14-D16
    (later the same day)** controller levels, levels with blocks of your own, and guides can be
    made your own too.
  - ➡️ Not every course level since: unit 11's and 12's have no button (D15 below), nor unit 15's
    with two robots ([ADR 0026](0026-two-robots.md)), nor a project's levels
    ([ADR 0033](0033-projects-in-learn.md) D5). `canRemix` in `own-remix.ts` holds the rule.
  - The copy is not proved: its maker passes it with ▶ Try it.
  - A test makes a copy of every course level with blocks, and checks that the file check accepts
    it and that it can be tried at once.

## Amendment 2026-12-04: proofs checked, versions of the mat, predict levels

The maintainer's answers to the first report's open questions, built on the same day.

- **D11. A loaded level's proof is run again before it is kept** (`own-proof.ts`). This supersedes
  D6's "not run again".
  - When a level file is opened (from this computer or GitHub) and claims a proof, its solution is
    run as the level page runs a program:
    - the Blocks page's generator makes its Python, without an editor on the page;
    - the simulation runs it on every version of the mat with the course robot;
    - the course's checks decide.
  - The proof is kept only when that run passes. Otherwise it is dropped, the level opens
    unproved, and the Load dialog says why:
    - the run failed;
    - or it could not be run here: the robot or the simulation did not load, or the simulation
      gave up on this device after 30 s.
  - A proof that is not for the level in the file (its fingerprint is another state of the level)
    is dropped as the file is read. Otherwise it would come back, never run, if the level were
    changed to that state.
  - A level that is the same as one here (D8) takes the loaded proof only after this check. When
    the check fails and the level here is proved, the notice says that one keeps its own proof.
  - Levels proved in this browser are not run again; their maker passed them here.
  - Its cost is a second or two per version of the mat when a proved level is loaded, and at most
    30 s per version on a slow device. The robot and the simulation load only then.
  - A future change to the simulation could make an old, honest proof fail. The level is then
    unproved and still playable, and a pass in ▶ Try it proves it again.
- **D12. Versions of the mat (trials)**, as the course's sensor levels have.
  - A made level has up to 4 versions of its mat. Each has:
    - its own name ("Blue card");
    - its own pieces;
    - its own robot start;
    - its own goals.
  - The mat's size, grid and walls are the same on every version. Changing them on one changes
    them on all.
  - The blocks, words and time limit are the level's own.
  - In the maker, a row of versions sits above the mat:
    - pick one to show and change it;
    - **+ Another version** copies the version shown;
    - the Mat tab names or deletes it.
  - The level page runs a program on every version and passes it only when every version passes,
    as for the course (✓ and ✗ on each version's button). The proof (D4) is a pass of every
    version, and the fingerprint covers every version.
  - The course's levels with versions also carry a "blind" program, which its tests use to show
    the versions catch a program that does not look. A made level does not: its maker decides how
    different the versions are.
  - **Not finished:** a level whose versions share a name, or a version whose goal names a missing
    zone, is listed in the maker and not played.
- **D13. Predict levels**, as the course's.
  - The kind **Predict**: players are given a program, choose where the robot will stop, and then
    run it to see.
  - The maker sets:
    - the starting program, made in ▶ Try it ("Use these blocks as the starting program");
    - a question (up to 100 letters; "Where will the robot stop?" to start with);
    - 2 to 4 choices from the mat's zones that are drawn;
    - the answer.
  - The answer is also a goal: the robot must stop in it. It is added when the level is played,
    not kept among the goals, so the two cannot disagree:
    - a goal to stop in another of the choices is listed as a problem;
    - a copy of a course predict level leaves the answer out of its goals.
  - The proof is a pass with the level's own starting program, run as it is, with the right
    choice. The maker chooses as a player would.
    - A pass with another program does not prove it; the page says so.
    - The starting program is in a predict level's fingerprint, so keeping another one undoes the
      proof.
    - A loaded predict level's solution must be its starting program (D11).

    So a wrong answer cannot be proved. (Tightened 2026-12-04 after a review: a pass with another
    program, or a starting program kept after the pass, could prove a wrong answer.)

  - A predict level has one version of the mat.
  - When the choice was wrong, the page says where the robot really stopped, from the run, not
    from the answer. This holds for the course's predict levels too.
- **The file (D6)** is version 2 when the level has versions of the mat or a question, and
  version 1 otherwise, so a level without them still opens in a page loaded before this change.
  An older page refuses a version 2 file with "saved by a newer MatPilot", instead of dropping its
  versions. Every version is checked as the first is. A version's mat that is not the first's size
  is refused.
- **Remix (D10):** a course level's other versions of the mat now come along, and a predict level
  stays a predict level, with its question, choices and program.

## Amendment 2026-12-04 (later): recordings, blocks of your own, guides

The maintainer's answer to the second report's question: made levels may have "บันทึกจอย",
"บล็อกของตัวเอง" and "ด่านแนะนำ" too. Asked which, they chose all three.

- **D14. A made level can be driven with the controller, from a recording made by its maker.**
  - The Blocks tab has a group **The controller**: "repeat forever", "drive with the
    controller" (its style is chosen on the block), and "… runs motors" (the claw by A and B).
  - The recording is made in ▶ Try it, with an Xbox controller plugged into the computer, by
    **🎮 Record my own drive** (unit 8's panel). **Use this recording for the level** keeps it as
    the level's recording, played back to every player's program, as the course's driver's
    recordings are.
  - A level that offers the controller blocks and has no recording can be tried, so that one
    can be made, but not played: "Before others can play it" says so.
  - The proof (D4) is a pass with the level's own recording. A pass with another recording
    proves nothing, and the page says so. If the run that passed used the recording that is
    then kept, the level is proved there and then. The recording is in the fingerprint.
  - A player may still record a drive of their own and pass with it, as in the course.
  - The file keeps the recording. Each moment is checked as it is read: its time (in order, up
    to 2 minutes), the sticks (−100 to 100), the triggers (0 to 100), known buttons, and its
    words (up to 80 letters), up to 2000 moments.
  - The recorder keeps within those limits, so a recording always fits (added the same day after
    a review: a busy drive on a 120 Hz screen made more moments, and the level was lost):
    - a moment holds at least 100 ms, so two minutes keep at most about 1200;
    - a moment's words are cut to 80 letters.

    A recording is kept for the level only when the level then passes the file's check. A level
    in this browser whose recording fails the check keeps everything else.

  - Make your own version now works for the course's controller levels too: their recording
    comes along.
- **D15. A made level can have blocks of your own** (unit 5's "define" blocks, without inputs).
  - The Blocks tab has a group **Blocks of your own**. Ticked, it asks for their names (up to
    three; a small letter, then small letters, digits or _, not a word Python keeps). Each name
    gives the toolbox a "call" block, and the editor starts with an empty "define" block for it.
  - What is in a "define" block is part of the starting program: the maker fills it, or leaves it
    for the players to fill, in ▶ Try it, and keeps it with **Use these blocks as the starting
    program**, as any starting program.
  - ➡️ [ADR 0046](0046-names-in-any-language.md) (accepted 2026-12-29) lets these names, and the
    level's variables, be in any language; a level file that has one is version 10.
  - A program's blocks inside "define" count for its stars, as in the course.
  - ➡️ Since 2026-12-04 (second night), the course's unit 11, Blocks with inputs, has blocks of
    your own with inputs, which a made level cannot have: its levels offer no "Make your own
    version" (`canRemix`), since a copy would lose its program and its point. Nor do unit 12's
    (2026-12-05), whose robot has a parking sensor: a made level's robot is the claw robot.
  - The file's programs may hold "define" (without inputs) and "call" blocks for the level's own
    names only, each defined once: a file otherwise is refused, and a solution otherwise proves
    nothing. In this browser such a program is kept and listed as a problem (a name removed
    after its program was kept), and the editor starts with each of the level's names once.
  - The names are in the fingerprint.
  - Make your own version now keeps a unit 5 level's blocks of your own and its program.
- **D16. A made level can be a guide**: steps to do with the real robot, ticked off one by one,
  as unit 0's.
  - The kind **With the real robot**. Its maker writes up to 12 steps, each up to 200 letters,
    and each may link to one of MatPilot's own pages (a Docs page, Blocks, Robots, Mats, Learn,
    or a course level), chosen from a list. A file's link to anything else is refused: words
    from a file are never links to other sites (D6). In this browser, a link to a page MatPilot
    no longer has (a level renamed later) is left out, and the step kept. ➡️ **Changed by
    [ADR 0034](0034-links-to-our-own-videos.md) D5 (2026-12-16):** a step may also link to one of
    MatPilot's own videos on YouTube, from the list in `src/lib/videos.ts`; a file with such a link
    is version 7. Since [ADR 0033](0033-projects-in-learn.md), the list of pages has the projects'
    pages and levels too.
  - A guide has no mat, goals or blocks. The maker shows its steps in place of the mat.
  - A guide needs no proof: it passes when every step is ticked, with three stars.
  - Make your own version now works for the course's guides too. A link to another site or a
    file (BrickLink Studio's download, the robot's model) is left out, with its step's words.
  - ➡️ Changed by [ADR 0034](0034-links-to-our-own-videos.md) D5, accepted 2026-12-16: a step
    may also link to one of MatPilot's own videos on YouTube, chosen from a list in the source.
- **The file (D6)** is version 3 when the level uses any of these, or offers their blocks, so a
  page from before it refuses the file, saying it is from a newer MatPilot, instead of dropping
  what it does not know; otherwise version 1 or 2, as before.

## Amendment 2026-12-05 (night): a competition table's goals and points

The Learn course gained unit 13, Competition tables (ADR 0022): WRO-style jobs on a full-size
table, with a score sheet. The maintainer asked for that unit, not for this amendment; it follows
D2 ("every goal the course has") and D10 (a course level can be remixed), so that a made level
can be a competition table too. ~~To be reviewed by the maintainer.~~ ➡️ **Accepted 2026-12-06
by the maintainer** ("ok").

- **D17. A made level's goals can carry points, and has the three goals unit 13 added.**
  - The goals: the whole parcel inside a zone, a parcel off a zone, and a parcel left where it
    is (within 15 mm).
  - Each goal has **Points** in the Goals tab, 0 to 500. With 0 the goal has none, as before. A
    goal with points says how they count:
    - **A job**: when it is done;
    - **A bonus**: always, when it is done, but it is not a job;
    - **Only after a job (parking)**: when it is done and a job has scored too, as WRO's rules
      give parking.
  - A level with points shows its score after every run, as unit 13's do: "Score: 60 of 100
    points". It still passes only when every goal is done.
  - With versions of the mat, the score is the version with the lowest share of its own points,
    as a made level's versions may have score sheets of different sizes. ➡️ Since a review on
    2026-12-06; before, it was the version with the fewest points, which could say "Full marks!"
    wrongly.
  - A goal of 0 points is no score sheet: a level whose goals are all 0 shows no score. Points
    are whole numbers: 0.4 typed in the maker is 0.
  - Points are not in the proof's fingerprint (D11): they change what a run scores, not whether
    it passes, so changing them leaves the level proved.
  - Make your own version of a unit 13 level keeps its points.
  - **The file (D6)** is version 4 when a goal has points or is one of the three new goals.
    `levelFileVersion` was not raised when PR #156 added the goals, so for one night a file with
    one of them said version 1: a page from before then refuses such a file because it does not
    know the goal, not because the file is newer.

## Amendment 2026-12-07: unit 14's blocks and goals (D18)

Learn unit 14, "Two things at once" ([ADR 0025](0025-tasks.md)), added a block and two goals. By D2
("every goal the course has") and D10 (a course level can be remixed), made levels have them too.
The maintainer asked for unit 14 ("All as recommended"), not for this amendment.

- **D18. "at the same time", the hub's light, and two goals.**
  - The blocks a level may offer gain a group, "Two things at once": "at the same time" (up to
    four places, as on the Blocks page) and the hub's button light (on, off).
  - The goals: **the program ends by itself** (before the time is up), and **the light changes**
    at least a number of times (1 to 100).
  - A level's time limit may be 3 to 180 s (it was 5 to 180), so a made version of 14-2, whose run
    stops at 3 s, keeps its limit.
  - **The file (D6)** is version 5 when the level offers one of these blocks or has one of these
    goals; a page from before refuses it as from a newer MatPilot.

## Amendment 2026-12-07: unit 16's blocks (D19)

Learn unit 16, "When something happens" ([ADR 0025](0025-tasks.md), step 15c), uses the "when"
block and blocks no made level had. By D2 and D10, made levels have them too. The maintainer asked
for the "when" block ("อยากได้ ทำต่อได้เลย"), not for this amendment.

- **D19. "When something happens".** The blocks a level may offer gain a group of that name:
  "when …" (a stack of its own, beside "when the program starts"), "stop the program", "start
  moving" and "stop moving", and "wait until …". A made level's program may then hold "when"
  stacks beside its program.
  - **The file (D6)** is version 6 when the level offers one of these blocks; a page from before
    refuses it as from a newer MatPilot.

**Decided 2026-12-21 (delegated by the maintainer):** a level that offers a "Where am I" block
(`nav-start`, `nav-line`, `nav-drive-to`, `nav-face`, `nav-where`) is written as file version 7,
not a new version 8 — the blocks came to made levels on 2026-12-09 without a version, so such a
file said 1 to 6 and a page of 2026-12-07 to 2026-12-09 (which reads version 6 without them)
refused it as offering an unknown block; every page that reads version 7 (since 2026-12-16)
knows them, so 7 is the lowest version whose pages all open it, files already saved still open
everywhere they did, and version 8 stays ADR 0035 D6 B's. The cost: a page of 2026-12-09 to
2026-12-16 now says such a file is from a newer MatPilot, where it opened it before. To revert:
remove `VERSION_7_BLOCKS` from `src/lib/learn/own-file.ts` and its two tests in `own-file.test.ts`.
➡️ **Version 8 was taken on 2026-12-23** by a level whose starting program or solution names a
colour sensor on C or D: the course robot's left one is on D since then, not C
([ADR 0022](0022-learn-course.md) D5, amended), so a page from before would run it on the other
sensor. A file from before opens, with its programs changed over and its proof kept. ADR 0035 D6 B
takes the next free version when it is built.

## How it fits together

    src/lib/learn/own-level.ts   OwnLevel, limits, new pieces, ownToLevel, fingerprint, problems
    src/lib/learn/own-blocks.ts  the blocks a made level may offer, and the block types they allow
    src/lib/learn/own-file.ts    the .matpilot-level.json file: text, parse, check; its version
    src/lib/learn/own-edit.ts    the maker's mat: choosing, dragging, adding and removing pieces
    src/lib/learn/own-remix.ts   a course level copied into a made level (D10)
    src/lib/learn/own-proof.ts   a loaded level's proof run again in the simulation (D11)
    src/lib/learn/own-names.ts   names for blocks of your own and variables (D15, ADR 0046)
    src/lib/learn/own-guide.ts   a guide's steps, and the pages they may link to (D16)
    src/lib/learn/own-store.ts   the levels kept in this browser (pure helpers)
    src/hooks/useOwnLevels.ts    the store on the page, and files in and out
    src/components/learn/LevelPlayer.tsx     the level page's body, for the course and made levels
    src/components/learn/make/               the maker: the mat editor, the panels
    src/app/(studio)/learn/make, .../play    the two pages

## Consequences

- The level page's body becomes `LevelPlayer`. The course's `LevelPage` wraps it with the unit,
  the level's number and the next level, and a made level's page wraps it with its maker's name
  and Try it's note.
- A test (`own-levels.test.ts`) runs a made level through the generator and the simulation, as
  `levels.test.ts` does for the course. A program that uses every block in the list compiles.
- `src/lib/github/files.ts` gains `LEVEL_FILES`.
- Hardware check 31 (`docs/compatibility.md`): save a made level to a real GitHub repository on
  one computer, and load and play it on another.
