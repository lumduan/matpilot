# ADR 0052: The colours by name

- Status: **Proposed** 2026-12-30, with the change built on a branch to try.
- Date: 2026-12-30
- Builds on:
  - [ADR 0010](0010-simple-blocks.md): the blocks' pictures, a colour's circle among them;
  - [ADR 0022](0022-learn-course.md) and [ADR 0023](0023-make-your-own-level.md): the levels' mats,
    drawn from shapes for the eye and for the colour sensor alike;
  - [ADR 0029](0029-languages.md): every word in English and Thai.

## Context

A Learn level says "take the parcel to the Green house", and a block asks "colour sensor D sees ●".
Nobody had looked at what a child sees who cannot tell red from green.

**How many children.** About 8 % of men and 0.4 % of women of European ancestry have a red-green
deficiency, and 4 to 6.5 % of Chinese and Japanese men ([Birch 2012][birch]). In a school in Pathum
Thani, 7 of 91 boys aged 8 to 13 had a colour deficiency (7.7 %), and none of the 101 girls
([Eye South East Asia 2012][thai]). Over many countries, 2.6 % of children, boys and girls together
([Jeong 2025][jeong]). Most of them have the mild kind, too little green, which "doesn't usually get
in the way of normal activities" ([National Eye Institute][nei]). It is the complete kinds that lose
a colour: 1 % of men have no red cones that work and 1.5 % no green ones ([Webvision][webvision]),
together about one boy in 40.

### What was measured

Every colour of the Learn mats and of the blocks' circles, as somebody with each of the three
deficiencies, complete, sees it (`src/lib/colour-vision/vision.ts`): Viénot's method for red-green
and Brettel's for blue-yellow, with the numbers of [libDaltonLens][ldl], as its authors'
[review][review] advises. [Machado's method][machado], which Chromium's developer tools
[use][chromium], gives the same pairs. How far apart two colours then are is [CIEDE2000][de].

**The limit is our own: under 10, two colours look alike; under 15, close.** We found no standard that
gives one for areas of colour. The pairs nearest to it are 8.5 below and 11.3 above. The pairs that
somebody loses (in bold):

| Two colours                                  | Everybody | No red cones | No green cones | No blue cones |
| -------------------------------------------- | --------: | -----------: | -------------: | ------------: |
| Mat: green and red                           |      70.6 |         26.7 |        **8.0** |          56.4 |
| Mat: green and orange                        |      52.2 |      **5.6** |           14.4 |          51.0 |
| Mat: blue and purple                         |      17.6 |      **5.0** |        **6.0** |          32.9 |
| Circle: red and green                        |      68.1 |         21.8 |        **5.5** |          52.2 |
| Circle: green and blue                       |      52.8 |         58.4 |           57.4 |       **6.4** |
| Circle, button light only: orange and green  |      48.7 |      **6.6** |           16.5 |          47.6 |
| Circle, button light only: green and magenta |      76.8 |         41.8 |        **8.5** |          52.7 |
| Circle, button light only: red and magenta   |      16.1 |         27.4 |           12.8 |       **4.3** |

With the mild kinds red and green stay apart: at half strength by Machado's numbers 27 on a mat and
25 on the circles for too little green, 36 and 33 for too little red.

All the numbers of the table, and the levels by name, come from the test:
`docker compose run --rm -e COLOURS_TABLE=1 dev pnpm vitest run src/lib/colour-vision/levels.test.ts`.

**On the mats, little is lost.** 208 levels have a mat. In 22 of them a thing the level asks for by its
colour looks like another thing on that mat, nearly always green and red to somebody without green
cones. In 14 of the 22 the mat itself says the colour in words ("Green house"). In 8 it does not:
`shelf-4`, `crossing-3`, `crossing-4` and `shower-1` to `shower-5`. But the words on a mat are small,
about 4 to 8 pixels high as a level opens at 1280 × 720, and a parcel has none.

**On the blocks, more.** 55 levels give a block whose colour is a circle and nothing else. Its list is
six circles, two of which look the same to somebody without green cones. This is the real gap: they
cannot say which one they have chosen. ("move until … sees" and the detailed blocks already say it in words.) In the level maker
the names of the colours showed only under a mouse.

[WCAG 2.2, 1.4.1][wcag] asks that colour is "not used as the only visual means of conveying
information".

## Decision

1. **D1. One switch, "Colours' names" (ชื่อสี), off by default,** in the light or dark menu at the top
   of every page, under Light and Dark. No bar gets another button, and a grown-up who looks for
   "how the page looks" is there already. It is kept in this browser (`matpilot.colourNames.v1`).
   The Docs name it twice: on their first page, where they explain that menu, and in Teaching, under
   "Before the first meeting".
2. **D2. On, a Learn mat says its colours** in all three views: a small word at each coloured area, and on
   each parcel whose colour says which one it is ("the blue parcel", or parcels of more than one
   colour). The word is always the same size however far the camera is, and goes with a parcel the
   robot pushes or carries. It lies beside another word, not on it, while there is room, and a line
   goes from it to its thing. An area whose own printed name says the colour has it only while that
   name is under 10 pixels high. Grey is not named: no level asks for it.
3. **D3. The blocks' circles say theirs:** the circle and its name, on the block and in its list, in the
   blocks' language. The program, its Python and its saved file are the same.
4. **D4. The level maker's colours have their names under them.** The Mats page writes the chosen
   colour's name already.
5. **D5. For the eye only.** The names lie over the 3D view, as the ruler's do. The picture that the
   colour sensor reads, the simulation and the goals know nothing of them. `colour-tags.test.ts`
   compares that picture and holds the switch to the few modules that may read it.
6. **D6. The colours stay as they are.** The colour sensor, the levels' solutions, the clips and the
   real mats go by them, and a name helps every kind of eye, somebody who sees no colour at all
   included.
7. **D7. A new level is measured by itself.** `src/lib/colour-vision/levels.test.ts` fails when a level
   asks for a thing by a colour that somebody mixes up and the name would not be there.

## What stays as it was

- With the switch off, every page is as it was, but for the switch in its menu and a sentence on two
  pages of the Docs.
- "Watch how to pass" is a small view with no names, and the Mats page's 3D run has none: its mats are
  the children's own pictures.
- The hub's light, in a run's view, is not named: the block that sets it is.

## The question left open

**Should the circles on the blocks always have their names, for everybody?** A child often does not
know that they see colours otherwise, and so never looks for a switch. It would be right by WCAG
1.4.1, and a younger child would learn the word with the colour. It makes those blocks some 45 pixels
wider and changes how they look in the Docs' pictures and the clips, so it is the maintainer's to
decide. Recommended: yes, for the opened list, when the clips are next filmed.

## What was not checked

- No child or grown-up who is colour-blind has tried it. The pictures were looked at through Chrome's
  own simulation, which shows the complete deficiencies.
- The real colours of a printed mat or of LEGO bricks, in a room's light, were not measured.

[birch]: https://pubmed.ncbi.nlm.nih.gov/22472762/
[thai]: https://he01.tci-thaijo.org/index.php/eyesea/article/view/47573
[jeong]: https://pubmed.ncbi.nlm.nih.gov/40769301/
[nei]: https://www.nei.nih.gov/learn-about-eye-health/eye-conditions-and-diseases/color-blindness/types-color-vision-deficiency
[webvision]: https://www.webvision.pitt.edu/book/part-viii-psychophysics-of-vision/color-perception/
[ldl]: https://github.com/DaltonLens/libDaltonLens/blob/master/libDaltonLens.c
[review]: https://daltonlens.org/opensource-cvd-simulation/
[machado]: https://www.inf.ufrgs.br/~oliveira/pubs_files/CVD_Simulation/CVD_Simulation.html
[chromium]: https://raw.githubusercontent.com/chromium/chromium/main/third_party/blink/renderer/core/css/vision_deficiency.cc
[de]: https://hajim.rochester.edu/ece/sites/gsharma/ciede2000/
[wcag]: https://www.w3.org/WAI/WCAG22/Understanding/use-of-color.html
