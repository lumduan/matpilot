# ADR 0055: Today's level

- Status: **Proposed** 2026-12-30, built on a branch of its own to be tried. Nothing of it is on the
  site until the maintainer says yes.
- Date: 2026-12-30
- Builds on:
  - [ADR 0022](0022-learn-course.md): levels as data, their mats and how a run is checked;
  - [ADR 0031](0031-learners-and-keeping-work.md): a learner's progress, and where Carry on goes;
  - [ADR 0024](0024-offline-app.md): the site without the internet.

## Context

The course has 180 levels in order. A child who has finished a unit, or who has ten minutes, has no
small thing to come back for, and two children who are at different places in the course have no
level to talk about together. Making levels by hand for every day is work without an end, and
MatPilot has no server to give them out.

## Decisions

**D1. A new level every day, the same for every child, made in the browser from the date.** Nothing is
asked of a server and nothing is chosen at random. `src/lib/learn/today.ts` turns a date into a level:
the weekday says what it is about, the week says which mat, houses and errand it has.

| Day       | What it is about                      | Fewest blocks | Taught by |
| --------- | ------------------------------------- | ------------- | --------- |
| Monday    | turn, then drive into the right house | 2             | 1-3       |
| Tuesday   | round the flowers                     | 3             | 1-5       |
| Wednesday | a shape or stairs with “repeat”       | 3 or 5        | 2-1       |
| Thursday  | drive until a coloured line           | 3             | 3-1       |
| Friday    | a program with a mistake to mend      | 3             | 1-6       |
| Saturday  | a parcel with the claw                | 5             | 7-1       |
| Sunday    | a card says left or right             | 6             | 3-2       |

**D2. Every level that can come is tested before it comes.** Each weekday has 26 mats, so there are
182 in all, then the same mats with other colours and errands. `today.test.ts` runs every one of
them in the simulation: its solution passes in exactly the number of blocks it calls the fewest, the
robot stays on the mat and drives through no house, no straight way goes past the flowers, Friday's
program fails as it is given, and Sunday's cannot be passed without looking at the card. No two of the
182 are the same level: a Tuesday and a Friday can have the same mat, weeks apart, one to solve and one
to mend.

**D3. It is the course's level page.** Same goal, hints, Watch how to pass, Ask your own AI, stars
and progress. What is new is only where the level comes from, so what is mended there is mended here.

**D4. No pressure.** No count of days in a row, nothing that runs out, and no reminder. Today's level and
the six days before it can be played, so a day away loses nothing. A star is on what was passed.

**D5. A day that has not come is not given.** `/learn/today?day=2027-01-03` opens that day's level;
a day to come, or no day at all, opens today's. The day is the device's own, and a page left open over
midnight keeps the level it has, and offers the new day's beside it.

**D6. Beside the course, not in it.** It does not count in the course's 180 levels, nor in a unit's
certificate, and Carry on still goes on from the course's level played last. A link under the level
names the course's level that teaches the same idea, for a child who has not met it yet.

**D7. A picture for each day.** The map has one card with the day's mat drawn from above, and the six days
before as pictures the size of a stamp, each with its weekday. The mats are drawn by the page
itself (`TodayPicture.tsx`): there is no picture file to make for each day.

**D8. What is kept.** The stars of every day stay in the learner's progress. The program left in a level is
kept for a week, so that a level a day does not fill the browser's room for a child's work.

## What it costs

- Nothing is fetched for it, and it works in the copy for use without the internet.
- The Learn map gets one more row under its two cards. The Learn page's how-to clip shows the map without
  it, and says nothing that becomes wrong.
- After half a year the mats come again in other colours. New ideas are added by a function in
  `today.ts` each; the tests then cover them by themselves.

## Not decided

- Whether a level of the day should have an address in Thai of its own
  ([ADR 0048](0048-thai-addresses.md)): it is shown in Thai at its one address.
- Whether harder days, with ideas of the later units, should come as well.
