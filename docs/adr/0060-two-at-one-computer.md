# ADR 0060: Two children at one computer

- Status: **Accepted** 2027-01-01, as built (proposed 2026-12-31). Two real children are still to try it.
- Date: 2026-12-31
- Builds on:
  - [ADR 0031](0031-learners-and-keeping-work.md): learners on one computer, each with their own
    progress, and how two progresses are joined without losing anything;
  - [ADR 0022](0022-learn-course.md): the course and its level page;
  - [ADR 0055](0055-todays-level.md): today's level, whose programs are kept for a week.

## Context

A school's room often has one computer for two children. MatPilot has faces for each learner, but one
of them is learning at a time: the friend who thought along has no star for it, or one of them does the
level a second time without thinking. The Docs already say to teachers "one says, one presses, and
change over at each level", and nothing on the page helped with it.

Programmers work so as well and call it pair programming: the _driver_ has the keyboard and the mouse,
the _navigator_ looks ahead, finds mistakes and says what to do. The Raspberry Pi Foundation's
[two-page summary for teachers](https://static.raspberrypi.org/files/curriculum/quickreads/3-Pedagogy_Summary_Pair_Programming_V6_2023.pdf)
(2023, read on 2026-12-31) advises to swap the roles often, about every 5 to 10 minutes, and not to
let one of the two do it all. It also says that most of the studies so far were with university
students.

## Decisions

**D1. "Two of us", in the menu on one's own face.** The Learn map's button of the one learning opens
the menu it had; its first line is a picture of two faces and "Two of us". It asks "Who is with you?" in
faces: the other learners here, and a new one. Where nobody else is, the new one is made at once.
"Just me" stands in the same place while two are here. No new button is on the map. The menu, a line
longer, now opens wholly in the window: on a phone its end was below it, and a second learner's menu
stood out at its side.

**D2. The page stays the first child's.** The map, its stars, Carry on, today's row, certificates, the
programs opened, the stars taken to another device and the learner's file are those of the child whose
face was pressed. The friend has a page of their own, one press away, with what they passed, and their
certificate is printed there. Two progresses mixed on one map would be nobody's.

**D3. A level passed gives both its stars, each their own best.** The friend's progress is joined with the
pass by the rule for stars that come from another device (`mergeProgress`): the better result
stays, and nothing is lost or lowered. Today's level counts for both as well. A run that does not pass, a
guess, and Watch how to pass are kept for the first child only.

**D4. The program goes to the friend only where they had none** in that level. Then they can open it
later and go on from it; a program of their own is never replaced. A level only opened once has the
program it starts with kept, and that counts as none: it is compared with the level's start block by
block, by Blockly, and one changed number makes it their own (`start-program.ts`).

**D5. On a level the two faces show who presses and who tells.** One strip with two places, each with a
drawing: a hand on a mouse (a finger, where there is no mouse) and a speech bubble. The first child
presses first. When another level is opened after a pass, the faces change places, with the small
sound the site has; without the movement where the device asks for less motion. A press on the strip
changes them over at any time. It is on every level's page, a guide, a race and a level somebody
made as well. There is no clock, no count of who did more, and nothing stops a child who does not
change.

**D6. It lasts for the browser's tab, and ends after an hour in which nobody uses the page.** It also ends
when another learner's face is chosen, or the friend is removed. The tab alone is not enough: a school's
computers often stay on, tab and all, and a friend forgotten there would collect the stars of the next
class. A lesson is shorter than an hour of nobody, and saying it again takes three presses. It is
never in a backup: each child's stars are, and those are what lasts.

**D7. With one learner nothing is different.** No line, no space and no question appears on any page, only
one more line in the menu once it is open.

**D8. When the browser has no room left,** the friend gets the stars without the program. Where even that
does not fit, the notice that says what could not be kept names the friend's stars, and they are tried
again at the next pass.

## What it costs

- A strip 56 px high on a level's page while two are here: over the goal on a computer, over the blocks
  on a phone. The blocks' own height on a computer is as it was.
- A star says that two children passed a level together, not that each could do it alone. The Docs
  say so to teachers, and how to see it: let one child play a level alone. The page does not mark
  such a star, since a mark would tell a child that it is worth less.

## Looked at and not taken

- **Changing over by a clock.** The advice is 5 to 10 minutes, about a level or two here. A clock would
  take a child's hands off the mouse in the middle of a thought.
- **Two progresses on one map, or a learner called "Ploy and Ton".** A pair changes every lesson, and the
  stars would belong to nobody who comes alone.
- **Three or more.** Two roles have two places. A third child can be the partner at the next level.
- **Asking at every visit how many are here.** One more question for every child who is alone.

## Not known yet

No two children have tried it: whether they see what the strip is for, and whether they change over, is
to be watched.
