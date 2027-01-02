# ADR 0058: A page for the teacher of each unit

- Status: **Accepted** 2027-01-01, as built (proposed 2026-12-31). No teacher has tried one yet.
- Date: 2026-12-31
- Builds on:
  - [ADR 0022](0022-learn-course.md): the course, its units and what each level is;
  - [ADR 0029](0029-languages.md): the Docs in English and Thai;
  - [ADR 0048](0048-thai-addresses.md): the pages with a Thai address.

## Context

The Teaching page says how to run a lesson, and shows the course as a plan. It says nothing about one unit.
A teacher, or a parent, who has never programmed has to play the levels first to know what a unit is about,
what children trip over in it and what to ask them. What they have a moment for is one sheet of paper.

## Decisions

**D1. One sheet of A4 for each of the course's 18 units, filled in about ten lines.**
(➡️ In Spanish, whose words are longer, about thirteen: [ADR 0061](0061-spanish.md).) Under the unit's own
little picture, number and name, always in the same order:

| Part                           | What it is                                                             |
| ------------------------------ | ---------------------------------------------------------------------- |
| The idea                       | one sentence, with something every family knows                        |
| Two minutes without a computer | what children do with their bodies, paper or cups that **is** the idea |
| Ask before Run                 | one question                                                           |
| Ask when it went wrong         | one question                                                           |
| Easy to get wrong              | one mistake, with the level it is from                                 |
| Where it is used today         | the technology by its real name, for the grown-up. No company is named |
| Short of time?                 | which levels to leave out                                              |

**D2. Questions, never answers.** A sheet does not say which block to use, and does not give a level's
answer away: finding it is the child's part.

**D3. One page with 18 parts, not 18 pages:** `/docs/teaching/units`, and `/th/docs/teaching/units`. One link
is all a teacher has to keep or send, one press prints the whole course, and the Docs' menu gets one line
instead of 18. Each part has its own address too (`#unit-loops`), which is where the Teaching page's plan
leads. A unit gets no page of its own for a search engine to find; if teachers ever look for one unit by
name, 18 addresses can be added over the same data.

**D4. The easy mistake comes from the course, not from imagination.** Each sheet names the level it is
taken from and where in it (`src/lib/learn/unit-sheets.ts`): the program of a level that is given with a
mistake to mend, the program of a level that passes the first mat without looking and fails on the next
(`blind`), or, for unit 0, the level's own steps. Nobody has counted how often children make them: the
thinking helper's measurements ([ADR 0039](0039-ai-on-the-device.md)) are of mistakes put in by us. So the
sheet says "Easy to get wrong", not "what most children do", and the page says where it comes from.

**D5. Levels, not minutes.** MatPilot sends nothing home, so nobody knows how long a unit takes, and the
page does not guess. A sheet says how many levels there are, how long the lesson clip is, and what to leave
out: first the levels the course marks as Bonus, then the challenges whose number no other level's words
mention.

**D6. The sheets stay true by tests.** The words are in two files side by side
(`src/components/docs/unit-sheets.json`, English, and `th/unit-sheets.json`, Thai), so that both are read
together. The idea's sentence is the one Ask your own AI has already, so there is one of it.
`unit-sheets.test.ts` fails, and says what to do, when a unit has no sheet; when the level a mistake was
taken from is gone, or its program was changed since the sentence was written; when the levels to leave out
are no longer the ones D5 gives; and when a sheet's Thai was not looked at after its English changed. The
numbers of levels and the clips' lengths are not written down anywhere: the page counts them.

**D7. Printed: one sheet for each unit, in black.** Print all gives 18 pages, a unit's own button one, and
the browser's own Print all of them. The rest of the page is left out, nothing needs a coloured background,
and every line is black on white from a dark page too. A4 and Letter both hold a sheet with half of it left
for the teacher's own notes. `scripts/e2e/unit_sheets.py` makes the PDFs, counts their pages and counts the
lines on each. Two of a sheet's lines stand side by side (the questions), and are counted as one.

**D8. Nothing on the Learn map for now.** The way in is the Teaching page's plan, the Docs' first page and
their menu. The map belongs to the children. If a link is wanted there, the place for it is the box for
grown-ups at the end of the map: "Teaching this? One sheet for each unit, to print."

**D9. The projects have no sheet yet.** They have a video each, which does part of the same work.

## Where the technology lines come from

Read on 2026-12-31. None of them says who was first, or when.

| Unit | On the sheet                       | Source                                                                                                                                       |
| ---- | ---------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| 0    | embedded system, washing machine   | [Embedded system](https://en.wikipedia.org/wiki/Embedded_system)                                                                             |
| 1    | G-code                             | [Marlin, G0–G1](https://marlinfw.org/docs/gcode/G000-G001.html), [G-code](https://en.wikipedia.org/wiki/G-code)                              |
| 2    | stepper; off-by-one error          | [Stepper](https://en.wikipedia.org/wiki/Stepper), [Off-by-one error](https://en.wikipedia.org/wiki/Off-by-one_error)                         |
| 3    | optical sorting                    | [Optical sorting](https://en.wikipedia.org/wiki/Optical_sorting)                                                                             |
| 4    | AGV                                | [Automated guided vehicle](https://en.wikipedia.org/wiki/Automated_guided_vehicle)                                                           |
| 5    | API                                | [MDN, Introduction to web APIs](https://developer.mozilla.org/en-US/docs/Learn_web_development/Extensions/Client-side_APIs/Introduction)     |
| 6    | pedometer                          | [Android, motion sensors: the step counter](https://developer.android.com/develop/sensors-and-location/sensors/sensors_motion)               |
| 7    | pick and place                     | [Pick-and-place machine](https://en.wikipedia.org/wiki/Pick-and-place_machine)                                                               |
| 8    | ROV                                | [NOAA Ocean Exploration, What is an ROV?](https://oceanexplorer.noaa.gov/facts/rov.html)                                                     |
| 9    | homing                             | [Marlin, G28](https://marlinfw.org/docs/gcode/G028.html), [Homing](<https://en.wikipedia.org/wiki/Homing_(mechanical)>)                      |
| 10   | unit test, integration test        | [Unit testing](https://en.wikipedia.org/wiki/Unit_testing)                                                                                   |
| 11   | parametric design                  | [Parametric design](https://en.wikipedia.org/wiki/Parametric_design)                                                                         |
| 12   | ultrasonic parking sensor          | [Parking sensor](https://en.wikipedia.org/wiki/Parking_sensor)                                                                               |
| 13   | activity planning for a Mars rover | [NASA, A day in the life of a T-doc](https://science.nasa.gov/blog/a-day-in-the-life-of-a-t-doc/)                                            |
| 14   | multitasking                       | [Computer multitasking](https://en.wikipedia.org/wiki/Computer_multitasking)                                                                 |
| 15   | railway token; deadlock            | [Token](<https://en.wikipedia.org/wiki/Token_(railway_signalling)>), [Deadlock](<https://en.wikipedia.org/wiki/Deadlock_(computer_science)>) |
| 16   | event handler                      | [MDN, Introduction to events](https://developer.mozilla.org/en-US/docs/Learn_web_development/Core/Scripting/Events)                          |
| 17   | dead reckoning                     | [Dead reckoning](https://en.wikipedia.org/wiki/Dead_reckoning)                                                                               |

## What is not known yet

- No teacher has used a sheet. The first ones who do will say which line helps and which does not.
- The two minutes have not been tried with children. Each was held against its unit's idea on paper only.
- The browser check prints through Chrome. A print from an iPad or a phone, and on real paper, is still to
  be looked at.

## What was decided against

- **A PDF to download.** It would be a file to make again in both languages after every change to a level,
  and the browser makes the same one from the page.
- **Minutes for each unit.** A guess on a printed sheet is believed.
- **The sheet on the Learn map's rows.** The map was made to be pictures for children, with few words.
