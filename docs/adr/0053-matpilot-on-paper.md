# ADR 0053: MatPilot on paper

- Status: **Proposed** 2026-12-30, built on a branch of its own for the maintainer's try. Nobody has
  printed the sheets yet (see "Still to try on real paper").
- Date: 2026-12-30
- Builds on:
  - [ADR 0010](0010-simple-blocks.md): the simple blocks, whose words and pictures the cards have;
  - [ADR 0022](0022-learn-course.md): the Learn levels, five of which are the games' twins;
  - [ADR 0029](0029-languages.md) and [ADR 0048](0048-thai-addresses.md): the page in English and Thai.

## Context

MatPilot is for children everywhere, also where one computer serves twenty of them, or there is none,
or no electricity. Teaching the ideas of programming without a computer is a known kind of lesson,
called "unplugged". What we read about it:

- A small controlled study in two state schools in Madrid
  ([Brackmann and others, 2018][madrid]): 72 pupils of 10 to 12 years, whole classes drawn at random.
  Those with ten hours of unplugged lessons over five weeks did 20.7 % better in a test of
  computational thinking afterwards (p < 0.001); the others 0.5 % (p = 0.27). The authors had places
  without devices, internet or power in mind, and call such lessons a good introduction, not a
  complete solution. It is one short study in one city.
- The research on whether it works is mixed, says a [talk of 2019 by Waite and others][waves]; what
  seems to help is going from a thing one can hold to the idea and back again.
- The Raspberry Pi Foundation's [teaching principles][principles] say the same: explore an idea
  "in unplugged and familiar contexts", then bring it back to the original concept.

So paper is a way to begin, and the way back to the screen has to be part of it. The games, words and
drawings here are MatPilot's own; nothing was taken from other people's activities.

## Decisions

**D1. One page in the Docs, `/docs/on-paper`,** after Teaching, with a picture card on the Teaching page.
It has an address in Thai, and is in the copy for use without the internet, so sheets can be printed
where there is a printer and no network.

**D2. The cards are the blocks.** The same words (a test compares them with the blocks', in English and
Thai), the same pictures and the same colours, and a bump that fits the next card's notch. The one
difference is "squares" where the block says millimetres. They follow the site's own choice of the
blocks' language, "Translate into Thai", so there is nothing new to choose.

**D3. A set is four sheets for three children:** two of cards (32 cards, each 26 mm high), a floor of
five by four squares, and the things to put on it with a robot that folds and stands. Two more sheets
explain the games and are printed once. The children have three jobs: read the cards, move the robot,
watch for mistakes.

**D4. Black and white is enough.** Lines on white with a light tint, no filled areas but the small
pictures. Nothing is told by colour alone: a movement card has a whole edge, control a broken one,
sound a dotted one; blue has lines lying down, green slanting ones, and both their name.

**D5. "repeat" is two pieces** that slide apart, so it holds one card or four without a stretchy block.

**D6. Four games, each in three pictures** and a line under each: be the robot (10 minutes), find the
mistake (10), the fewest cards (20), blue or green (15). Tests lay every program with the cards of one
set and try all shorter programs: without "repeat" none has fewer cards than the answer given, and the
answers with "repeat" are the shortest there are. In game 2 exactly one card is wrong.

**D7. Every game has a twin on the screen,** a Learn level with the same puzzle. A test makes the paper
program into blocks, a square into that level's millimetres, runs it in the simulation, and the level
is passed.

| Game             | Learn level | Fewest cards               |
| ---------------- | ----------- | -------------------------- |
| Be the robot     | 1-3         | 3                          |
| Find the mistake | 1-6         | 3                          |
| The fewest cards | 1-5         | 6, or 5 with "repeat"      |
| The same, flags  | 2-1         | 3 (8 cards without repeat) |
| Blue or green?   | 3-2         | 5, without "repeat"        |

**D8. The browser prints; there is no PDF and no new package.** The sheets are drawings in the page (SVG),
sharp at any size, 186 by 255 mm: they fit A4 and US Letter with 10 mm round them, so there is no paper
size to choose. While the page is open, printing prints the sheets and nothing else. A browser inside
another app (LINE, Facebook) cannot print; there the button is off and the page says where to open it.

## Not chosen

- **A PDF for each language:** a file to make again at every change of a block's words, and larger.
- **A choice of games, cards or paper sizes:** more to understand before the first game.
- **Cards for every block:** the few that the games need are two sheets; more is more cutting.
- **A game with paper weights or magnets:** things that a room without a computer may not have either.

## Still to try on real paper

- That an ordinary printer does not cut the edge of a sheet, at "100 %" and at "fit to page".
- That children can cut the notch, and that the cards lie together after cutting by hand.
- That the robot stands, on ordinary 80 g paper and on thicker paper.
- That blue and green are told apart on a black and white print from an older printer.
- The games' minutes, which are guesses, with three children.

[madrid]: https://periodicos.univali.br/index.php/IJCThink/article/view/12415
[waves]: https://www.raspberrypi.org/app/uploads/2020/06/Unplugged-computing-and-semantic-waves.pdf
[principles]: https://www.raspberrypi.org/teach/pedagogy
