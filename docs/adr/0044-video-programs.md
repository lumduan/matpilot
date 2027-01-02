# ADR 0044: The videos' programs, opened with one press

- Status: **Accepted** 2026-12-28, as recommended and built: proposed on 2026-12-26 on a branch of
  its own, and the maintainer said yes to it on the page where every idea of those days was shown.
  Live since
  that day (PR #374, in with #382; released with #400).
  ➡️ [ADR 0051](0051-films-follow-youtube.md), accepted 2026-12-31, changes D3 and D6: an episode is out
  when YouTube says so, with nothing to edit on the day, and Videos is the top bar's last name.
- Date: 2026-12-26
- Builds on:
  - [ADR 0011](0011-save-load-github.md): the program file, its reader and its checks;
  - [ADR 0016](0016-robots-and-mats.md), amendment of 2026-12-18: a program with no robot is offered
    one, and Run asks (D7 narrows this for one kind of program);
  - [ADR 0022](0022-learn-course.md): a level's program handed to the Blocks page;
  - [ADR 0033](0033-projects-in-learn.md): the projects, which are season 1's programs;
  - [ADR 0034](0034-links-to-our-own-videos.md): the one list of our videos, no player, no picture
    from YouTube.

## Context

The series "How It Works, Then Build It" ("ดูของจริง เขียนเอง สร้างเอง") goes out one episode a week.
Every film ends with "now you": a program made of blocks, and a small machine built from the base
set. The film says matpilot.org/blocks. There a child finds an empty page, and has to copy the
blocks from a paused picture.

The step from "I saw it" to "I am trying it" should be one press. The programs exist: each film's
blocks were made in MatPilot.

## Decisions for the maintainer

**D1. Where.**

- a) a page of its own, `/videos`, with a place in it for every episode (`/videos#s4-e1`), so that a
  video's description can lead straight to its own programs;
- b) a part of the Learn map, beside the projects;
- c) a list in the Blocks page's Load dialog.

_Recommended and built: a._ The Learn map is long already and is about levels that can be passed;
these programs have no goal and no stars. The Load dialog is where nobody looks who has just come
from a video.

**D2. What an episode shows.** A picture, the title, the film's one idea in one sentence, Watch, its
programs by plain names, each with **Open in Blocks**, and under them "Build it as in the video" with
what is on each port. The ports are the whole episode's, once, not each program's: an episode has one
bench. The first season's programs are Learn's projects, so those episodes lead to their project
("Play it in Learn") and hold no files.

- The pictures are frames of our own drawings, without words, one for both languages (480 × 270,
  271 KB for all 36), in `public/video-thumbs/`. Nothing comes from YouTube (ADR 0034 D3).
- **Watch** goes only through `src/lib/videos.ts`. Until the video is on that list it is greyed: "The
  video is coming". ADR 0034 D4 puts such a link in a box for parents and teachers. Here people come
  _from_ the video, so the link is on the card, and the sentence of that box ("Opens YouTube in a new
  tab … made for teenagers and grown-ups") is said once at the top. To keep D4 to the letter, the
  links would move to such a box at the foot of each season.

**D3. An episode is shown when it is out.** `src/lib/video-programs/out.ts` is the list of the
episodes that are out; it is empty now. `/videos?show=all` shows the others too, marked "not out
yet". On the day a video goes public: its id on the list of videos (`videos.ts`), then the episode's
on the list of those that are out. A test refuses an episode that is out and has no video. (An
unlisted video may be on the first list and not on the second.)

- The page carries no dates: a date on a page is wrong the first time a week is missed.
- What is not out is not secret: the titles, the pictures and the programs are in the public
  repository, and `?show=all` works for everybody. If the titles must stay unknown until their day,
  an episode's entry and files should be merged only in its own week.

**D4. How a program opens.** Open in Blocks fetches the program's file (`public/video-programs/`,
only then), keeps it in this browser for the Blocks page, and goes there, as Learn does with a
level's. The Blocks page reads it with the ordinary reader of program files; there is no second one.

- Over the starter program or no blocks, it opens at once. So it does over another video's program
  that nobody has changed: a film shows one program after another, and each is one press.
- Over a child's own blocks, over a video's program the child has changed, or while a program runs,
  it does not open. The page asks, as it does for Learn's: **Open it** or **Dismiss**. After Open it,
  Undo brings the child's blocks back.

Learn's hand-over always asks. It could follow the same rule; it is not changed here.

"Whose work is it" (`programContents` in `src/lib/blocks/starter.ts`, and `contents` in the editor's
hook) is taken word for word from the branch of ADR 0042 (a program shared by a link), so the two can
be merged in either order.

**D5. An episode's video on the list of videos.** The list had only projects' videos
(`project: 'lane-keeping'`). A video may now have an episode instead (`episode: 's4-e1'`), for the
films no project has. Each has one of the two, never both.

**D6. Where the other pages lead here.**

- a) nowhere until an episode is out; then "Videos" beside Learn in the top bar, one line on the home
  page, the address in the sitemap, and Videos among the pages a made level's guide may link to;
  until then the page also asks not to be indexed;
- b) a link from the first day, to a page that says "coming";
- c) no link in the top bar, only from the home page and the videos' descriptions: the bar keeps its
  five names.

_Recommended and built: a._ All of it follows from the list of D3, with nothing to remember on the
day. If the top bar is felt to be full, c is the one to take.

**D7. No robot for a bench.** 63 of the 70 programs only turn motors that are not wheels: a drum, a
tray, an arm. Such a program has no robot. To a child who has one, the Blocks page would then say
(ADR 0016): "This program has no robot, so its wheels are on MatPilot's default ports, left A and
right B. Use “Rover”?", and Run would ask which robot the program is for. Either answer gives the
same Python, so nothing goes wrong; but it is two questions about wheels that are not there.

- a) for a video's program with no robot the answer is known: offer none, and do not ask before Run.
  The seven programs that drive have the film's robot in the file, and the page uses that one;
- b) leave it as it is;
- c) offer and ask only when a program drives, for every program, not only the videos'.

_Recommended and built: a_, because it changes nothing else. A test holds what it rests on: every
program on the list that drives has its robot, and only a bench has none. c is the better rule, and
it is ADR 0016's to change; the ports line above the blocks has the same trouble ("Wheels: left A,
right B" for a program with no wheels).

**D8. Programs only.** Never a model file or a building guide of any robot; what to build is in the
video. A test holds it: no program carries its robot's model.

## The programs

70 programs of 30 episodes (seasons 2 to 6). Each is the file the film's own blocks were made with;
only its name was changed, from a working name to a plain English one. They are kept exactly as the
Blocks page's Save writes them, and `src/lib/video-programs/list.test.ts` holds each one to that: it
opens with the site's reader, its Python made again from its blocks is the Python in the file, it has
no problems and no loose blocks, it compiles with the real compiler, and its name and its ports are
the list's. When a change to the generator changes their Python, the test fails; after a look at the
change, `vitest run -u src/lib/video-programs` writes the files again.

**No bench has been built and no program has run on a hub.** The numbers in them (degrees, seconds,
strengths) come from calculations and the simulation. After an episode's bench day its programs may
change: the file here must change with them, before the episode is out.

**No stack may lie over another.** A program whose stacks cover each other looks broken when it
opens. `scripts/e2e/videos.py` opens every program and measures the blocks' boxes as drawn, in English
and in Thai blocks: two stacks are at least 5 units apart. Only a browser can measure this, so it is not
a unit test: run it when a program is added or changed.

## Consequences

- Every season costs about 14 small files and 6 pictures. Seasons 2 to 6 are 1.0 MB of programs
  (137 KB as sent, compressed) and 0.3 MB of pictures. They are in the offline copy like every other
  file of the site (now 59.3 MB), so a program opens without the internet.
- A film's program has two homes, the film's own folder and this one. The one here is what children
  open, so a change to a film's program is done when it is changed here.
- The words are English in `list.ts` and Thai in `th.json`, by the English sentence: when the English
  changes, the test names what lacks its Thai.

## Not done

- Season 7, whose films are not made.
- The programs' names inside the file are English in both languages, as every saved program's name.
- A way straight from an episode to the simulation on a mat: these are benches, not robots on mats.
- With many seasons out, a row of seasons at the top of the page. With one or two it is only one more
  thing to press.

## Amendment 2027-01-02 (proposed): a season's trailer

Season 1's trailer comes out a week before its first episode, and the page had no place for it: it
would have gone on saying that the first video is coming.

- A season may have a trailer: a card before its episodes, with a picture of all of them, what the
  season asks, and Watch. On the list of videos it is `trailer: 1`, neither a project's nor an
  episode's (D5), and like them it shows by itself once YouTube says that it is public (ADR 0051).
- Something to watch is enough for D6: with the trailer come the page's link in the top bar, its line on
  the home page, and the page is indexed. Under a trailer alone stands that the same stories are there to play,
  with the way to the projects. No day is named.
- The trailer stays when the episodes are out: it is the shortest answer to what a season is about.
