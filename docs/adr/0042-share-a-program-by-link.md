# ADR 0042: Share a program by a link and a QR code

- Status: **Accepted** 2026-12-28, as recommended and built: proposed on 2026-12-26 on a branch of
  its own, and the maintainer said yes to it on the page where every idea of those days was shown.
  Live since
  that day (PR #370, in with #382; released with #400).
  - ➡️ **Amendment 2026-12-29, accepted 2026-12-30:** a Learn level you made in a link, and the device's
    own share sheet (D9 to D16, the section at the end).
  - ➡️ **Proposed 2026-12-31:** a learner's stars in a link, with a shorter writing of its own:
    [ADR 0031](0031-learners-and-keeping-work.md), its amendment of that day (D6 to D14).
  - ➡️ **Amendment 2026-12-31, accepted 2027-01-01:** a program as a picture, with its blocks and its code (D18 to
    D23, the last section).
- Date: 2026-12-26
- Builds on:
  - [ADR 0011](0011-save-load-github.md): the program file, whose format and checks a link uses;
  - [ADR 0016](0016-robots-and-mats.md): the copy of its robot a program keeps;
  - [ADR 0024](0024-offline-app.md): the page works without the internet, and so does Share.

## Context

A child who wants to show a program to a friend, or a teacher who wants a class to start from one,
has two ways today: a file, or a GitHub repository. Both ask a lot. A file has to be found again on
a tablet, and GitHub needs an account and a token.

MatPilot has no server, and gets none ([CLAUDE.md](../../CLAUDE.md), hard constraint 1). But a web
address can hold a program itself: the part after the `#` is never sent to the site's host
([RFC 9110, 7.1](https://www.rfc-editor.org/rfc/rfc9110#section-7.1): "The target URI excludes the
reference's fragment component, if any"). So the link **is** the program. Nothing is uploaded, and nothing is
kept anywhere.

## Decisions for the maintainer

**D1. What the address looks like.**

- a) `/blocks#share=1.<packed>.z`: the version of the packing first, and an end mark;
- b) a page of its own, `/share#…`, that shows the program before it opens;
- c) after a `?`: works, but is sent to the host with every visit.

_Recommended and built: a._ The program is seen where it is used. The version lets a later MatPilot
pack in another way and still open old links; an older page that meets a newer one says "reload". The
`.z` says that the link is whole, and it ends the link in a letter: some programs leave a `_` at the
end out of a link they find in a text
([GitHub Flavored Markdown, extended autolinks](https://github.github.com/gfm/#autolinks-extension-)).

**D2. How it is packed.**

- a) the program file as it is, in base64: far too long (20 moves are 4,210 characters; packed, 176);
- b) the browser's own `CompressionStream`, `deflate` (with a checksum);
- c) the same, `deflate-raw` (no checksum, 6 bytes shorter);
- d) b, after the names every program repeats (`"type":"mp_`, `"inputs":{`, …) are each replaced by
  one character from a fixed table of 32.

_Recommended and built: d._ `deflate` has been in Chrome and Edge since 80, and `deflate-raw` since
103; both are in Safari from 16.4 and Firefox from 113
([MDN browser-compat-data](https://github.com/mdn/browser-compat-data/blob/main/api/DecompressionStream.json)).
The browsers that can connect a hub, Chrome and Edge, all have it. An older Safari or Firefox says
that it is too old, and offers a file. The checksum finds a cut or changed link.

Measured on the 204 Learn solutions, each with the course robot's copy, in characters:

| Packed how                          | Middle one | Longest |
| ----------------------------------- | ---------- | ------- |
| deflate alone, ids already left out | 806        |         |
| **with the table (built)**          | **366**    | **730** |
| with the table, and no robot        | 252        |         |

The table is part of version 1 and may never change (`src/lib/share/words.ts`); a unit test opens a
link made on 2026-12-26 so that nobody changes it by accident. Two things were looked at and left: a
QR code's digits-and-capitals mode (about 12 % fewer squares, a longer link), and shorter ids for
variables and functions (pasting between programs matches them by id).

**D3. What goes in.** _Recommended and built:_

| In the link                                                         | Left out                                                       |
| ------------------------------------------------------------------- | -------------------------------------------------------------- |
| the program's name                                                  | the Python (made again from the blocks)                        |
| every tab with its blocks                                           | who saved it, and when                                         |
| the program's own copy of its robot, with its name, sizes and ports | the notes on the robot (they can name people), its LEGO model  |
|                                                                     | the GitHub repository, tokens, the AI helper's key: never read |
|                                                                     | block ids that nothing else names (20 random letters each)     |

The robot goes in because the same blocks drive another robot another way (ADR 0016). A name typed
into the program's name, its blocks or its robot's name goes along: the Docs say so.

**D4. What is opened is untrusted.** _Recommended and built:_ a link opens by the same path as a file
(`parseProgramFile`, then `upgrade.ts`), so it has the same refusals and limits, and nothing more is
trusted. Before that: at most 3,900 characters packed and 500,000 unpacked. Unpacking goes 256 bytes
at a time and stops at the limit, so a link made to unpack into something huge is dropped soon after it. A
link that is cut, changed, too big or newer is refused in one sentence. ➡️ Since 2027-01-02 a program
in a link has at most 1,500 blocks in all its tabs, with their values, as a made level has, and one in
a file 5,000: the same block again and again packs so well that a short link could hold more than a
page can draw.

**D5. Opening never runs anything, and never replaces work without asking.**

- a) always ask first;
- b) open at once where there is nobody's work (a fresh browser, the starter program untouched, or no
  blocks), and ask when there is a program of one's own.

_Recommended and built: b,_ with the question the page already asks for a program from Learn (Open it,
Dismiss), and Undo after both. The program is taken out of the address once it is opened, refused or
dismissed, so a reload does not open it again. While the question stands, a reload asks again.

**D6. How long a link and a code may be.** _Recommended and built:_

- **A link: 3,900 characters** and the address. One message takes 5,000 on LINE and 4,096 on WhatsApp
  by their messaging interfaces' documentation, and 2,000 on Discord; the limits of the apps
  themselves were not confirmed. A stack of 1,000 different moves takes 3,207 (➡️ more
  than a link may hold since 2027-01-02: D4, about 740 moves). Longer: "This program
  is too big for a link: save it as a file", with Save one press away.
- **A code: version 25,** 117 squares on a side, 1,273 characters. The standard goes to version 40
  (2,953 characters), but such a code is hard to read from across a room. The Learn solutions with
  their robot are version 13 (69 squares) in the middle and 19 at most, so nearly every child's
  program has a code. Bigger: "This program is too big for a QR code: use the link".
- The smallest version that holds the link is used, then the strongest error correction that still
  fits it.

**Worked out, not tried:** by a common rule of thumb (a code can be read from 10 times its width, for 25
squares on a side), a code 1.5 m wide is read from about 5 m at version 13, and 3 m at version 25.
_Asked of the maintainer:_ put it on the class's screen and walk back.

**D7. The QR code is drawn by our own encoder** (`src/lib/share/qr.ts`, from ISO/IEC 18004), as SVG,
black on white in both themes.

- a) our own: about 430 lines, no dependency;
- b) a package from npm: one more thing to trust and keep.

_Recommended and built: a._ How it was checked:

- the standard's own worked examples (error correction, format and version numbers, capacities);
- a reader written for the unit test reads all 160 kinds of code (40 versions, 4 levels), each full;
- another project's reader, jsQR 1.4.0 (Apache-2.0; used once, not in this repository), read the
  same 160. It first missed one, version 23 at level L, because its own table has a wrong number
  there (74 for the standard's 78); with that number put right, it read all of them;
- jsQR also read the code out of pictures of the dialog itself: in English and Thai, light and dark,
  at 1280 px and 390 px wide, and at 1280 px shrunk to a third (3 pixels a square) and blurred;
- a unit test keeps a fingerprint of those 160 codes, so a change shows.

**D8. Where the button is.** _Recommended and built:_ **Share** beside Save on the Blocks page, always
there, off with its reason while there is only the first block. Its dialog has the code as big as the
window allows, one button (Copy link) and two sentences: what the link holds, and who can see it.

## Later, not built

- **A Learn level you made** ([ADR 0023](0023-make-your-own-level.md)) in a link. The way is the same,
  but a level's file also holds its mat, its goals and its solution, and it must be proved again in
  the simulation before it is kept, so opening one needs its own page and question. Its size is not
  measured. Worth doing if teachers use Share for programs. ➡️ Built and measured on 2026-12-29: the
  amendment at the end, D9 to D15.
- **A project** or several programs in one link: no, a link holds one program.
- The device's own share sheet (`navigator.share`; ➡️ built on 2026-12-29, D16), and printing the
  code (➡️ built on 2026-12-31 as a picture to print, D18).

## Consequences

- **Version 1 is for good:** links that children keep must go on opening. A change to the packing or
  the table is version 2 beside it, not a change to 1.
- A link holds the program as it was. There is no "newest version" behind it, and no way to take a
  link back: the dialog and the Docs say that anybody with it can see the program.
- A chat app sees the link, as it sees any message. The site's host does not. The browser's history
  may keep it until the history is cleared.
- The `#` part is no request: the CSP, the service worker and `verify-export.mjs` stay as they were.
- A new kind of block needs nothing here: `link.test.ts` sends every block of the toolbox through a
  link and compares its blocks and its Python.

## Amendment 2026-12-29: a Learn level you made, and the device's share sheet

- Status: **Accepted** 2026-12-30, as built on `feat/share-a-made-level` (the maintainer's yes on the
  page of that night's ideas).
- Builds on [ADR 0023](0023-make-your-own-level.md): D4 (a level is proved by solving it), D6 (the
  file and its checks), D8 (where a loaded level goes) and D11 (a loaded proof is run again).

A child who makes a level wants a friend to play it. Until now it travelled as a file or through
GitHub, and a child can do neither on a phone. A level can go the way a program goes: the link is the
level.

**D9. What the address looks like.** `/learn/play#level=1.<packed>.z`: the page that plays a made
level, D1's version and end mark, and a name of its own, so that a program's link and a level's are
never taken for each other. _Recommended and built._ The other way, `/learn#level=…`, opens the whole
map first, and the friend came to play one level.

**D10. How it is packed.** As D2, with a table of its own (`src/lib/share/level-words.ts`): a level's
file repeats other names than a program's (`"widthMm":`, `"kind":"goal"`). Version 1 of a level's link
is that table, for good. Left out: the ids of blocks that nothing else names, where the stacks lie,
what the level's kind does not use, everything that is empty, the level's id and its times.

Measured over the 151 course levels that Remix can make one's own, each with the course's solution
(12 are guides and have none), and over 60 levels put together by a script the way a child might (one
to three pieces, a goal or two, words in Thai or English), in characters, the whole address
counted:

| Levels                                | As a file, middle one | Link: shortest | Middle one | Longest | QR code, up to version 25    |
| ------------------------------------- | --------------------- | -------------- | ---------- | ------- | ---------------------------- |
| like a child's (60, made by a script) | 6,847                 | 252            | 476        | 637     | all (57 to 85 squares wide)  |
| the course's, made one's own (151)    | 8,100                 | 514            | 1,008      | 2,029   | 119 (the other 32: the link) |
| driven by a recording of 5 seconds    | 11,734                |                | 1,346      |         | no                           |
| … of 10 seconds                       | 20,506                |                | 1,897      |         | no                           |
| … of 20 seconds                       | 38,255                |                | 2,964      |         | no                           |
| … of 30 seconds or more (at most 120) |                       |                | no link    |         | no: save it as a file        |

- Without the table the middle ones are 883 and 1,317 characters.
- Every course level fits in a link. The longest have three mats and much text (`mission-11`,
  `tables-11`, `mission-4`).
- The recordings are the worst there can be: both sticks moved ten times a second, all the time. A
  drive with the sticks held still for a while is shorter.
- The limits are D6's: 3,900 characters packed, a code up to version 25. Bigger, the dialog says so,
  with Save one press away.

**D11. Is the solution in the link?**

- a) yes, packed with the rest, and the friend's browser runs it (ADR 0023 D11);
- b) no solution: the friend's page says "The maker has not solved this level yet", and there is no
  number of blocks for three stars;
- c) no solution, but a mark that says it was solved, with the number of blocks: nothing can check it,
  so any broken or impossible level can carry the mark;
- d) the solution, locked with a key: the key would be in this repository, which is public.

_Recommended and built: a._ It keeps the promise a level makes, "somebody has done this", and costs
about 60 characters in a child's level and 115 in a course level (the middle ones). The address shows
no block, no name and no number: it is compressed, then written in 64 characters. A child who looks
sees noise. **It is not a secret:** a person who knows how can unpack it, as they can open a level's
file today. The friend's page never shows it, and the friend starts from the level's own starting
blocks. The Docs say that it is there.

**D12. The link never says "solved".** What opens has only the solution, and is called solved when
that solution has passed every version of the mat **in the friend's browser**. A link made by hand,
with a solution that does not pass, opens as "not solved yet", and the page says so before the level
is played.

**D13. What arrives is somebody else's data.** It opens by the same path as a level's file
(`parseLevelFile`, then the proof): the same limits, the block list instead of a toolbox, only
MatPilot's own pages as a guide's links, words shown as words. Before that, D4's limits: 3,900
characters packed, 500,000 unpacked, stopped on the way. A level that is not finished is refused too.
A link that is cut, changed, too big, newer or not a level is refused in one sentence, and nothing is
kept.

**D14. The page asks first, once.** The friend sees the mat, the name, who made it and the goal, and
two buttons: **Play it** and Not now. Until Play is pressed nothing is kept and nothing is run.
Pressed, the solution is run, the level goes into Your levels (ADR 0023 D8: the same level is not kept
twice), and it opens. Nothing is ever replaced: a level from a link gets an id of its own, so it
cannot take the place of one that is here. The level is taken out of the address once it is played,
put away or refused; until then a reload asks again. A changed level is a new link, and opens as
another level beside the old one.

**D15. Where the button is.** **Share** beside Save… in the maker, and beside Change it on the level's
card on the Learn page. It is always there, and grey until its maker has solved the level: sending a
friend something nobody has solved is no fun. Grey, it can still be pressed: it says what is left to
do, with a button that goes there. The dialog is the program's own
(`src/components/LinkDialog.tsx`), now shared by both.

- _Asked of the maintainer:_ may a level that is not solved be shared as well, marked "not solved
  yet"? Recommended: no. Save… still makes a file of it.

**D16. Send: the device's own share sheet**, for programs and levels. On a phone a child knows that
list of apps, not "copy, change app, paste". **Send to a friend** is there when the browser has the
Web Share API and does not say that it cannot send the link; Copy link and the code stay. On a touch screen Send
comes first, with a mouse Copy link does.

- It is handed the link and the name of the level or program, and nothing else. It opens only when the
  button is pressed. This is no request by the page: the device passes the link to the app that the
  person chooses.
- By [MDN's browser-compat-data](https://github.com/mdn/browser-compat-data/blob/main/api/Navigator.json)
  it is in Chrome on Android from 61, Safari from 12.1, and on computers in Chrome from 128 (ChromeOS
  and Windows from 89) and Edge from 93; not in Firefox on computers, nor in an Android app's own web
  view. There the button is left out, since it could never work.
- Put away without choosing, it says nothing (the API's `AbortError`); refused, it says to copy the
  link ([W3C, Web Share API](https://www.w3.org/TR/web-share/)).

**D17. Look before you open** (the maintainer's ask of 2026-12-30). A computer without a camera uses
the link, and a child who learns to press every link without looking learns something dangerous. So
the dialog says, under the link, how this one starts (`https://matpilot.org/`, up to and with the
first slash after the site's name, the part that says whose page it is), taken from the link itself;
the Docs say what to do when the start is different, and that opening a program or a level never asks
for a password; and the how-to clip teaches it. _What this cannot do:_ words on a page do not prove
that the page is real, since a false copy can show the same ones. It is a habit to learn, not a lock.

**Tried on a phone, 2026-12-30:** the maintainer read the code of a made level (583 characters, version
16, from a picture on a screen) with a phone's camera, on the dev site, and it worked. Which phone it
was is not noted.

**Not tried:** real chat apps. Two things to look at there: that LINE, Messenger and Facebook keep the
part after the `#` when a person taps the link; and that an app's own browser, which keeps its levels
apart from the phone's browser, does not confuse a child.

## Amendment 2026-12-31: a program as a picture

Status: **Accepted** 2027-01-01, as built. Still to do: print one and read it with a phone.

A link and a code say nothing about what they open. A child who is proud of a program wants it seen:
on the wall, in a notebook, in the family's chat. A teacher wants a worksheet with a program on it.

**D18. Save as a picture**, the last thing in the Blocks page's Share window: one PNG with the
program's name, its blocks, the QR code of its link and `matpilot.org`. Who holds a phone's camera on
the paper has the program. It is made on the device, and nothing is sent. What makes it loads when
the button is pressed. A made level's window and a learner's stars have no such button.

- On a computer the file goes to Downloads. With a finger as the pointer it goes to the device's share
  sheet, where "save the picture" is one of the choices; that is how the certificate does it, and
  both now use the same code (`src/hooks/keepPicture.ts`). The page says "saved" only when a file was
  saved (ADR 0049).

**D19. What is on it.**

- **The open tab**, and a row of tabs under the name when there are others, the open one filled. _The
  other way:_ every tab on one picture. The setup and the functions of a big program would then make
  the blocks a child wants to show small. Each tab can be opened and saved by itself; the code holds
  them all.
- **All its stacks**: first those that run, from top to bottom as they lie on the page, then the loose
  ones, in grey. Blockly's own pattern for a loose block, pale with yellow lines, leaves white letters
  that cannot be read on paper.
- **The program's whole name**, smaller or in two lines when it is long. The site
  keeps 60 letters of a program's name (`cleanProgramName`), so a longer one was shortened before.
- **The blocks as they are**, in the language they are shown in, a collapsed block collapsed. Always on
  white, in the light theme's colours.
- **Nothing of the page**: no selection, no warning sign, no step's glow, not the zoom. So the blocks
  are not copied from the page: they are made again from the saved tab in a workspace nobody sees, then
  drawn (`src/lib/blocks/picture.ts`). The page's own workspace is not touched.

**D20. How it is drawn.** An SVG shown as a picture reads nothing from outside itself: no style sheet,
no file. So each block's shapes and words are written down with the styles they have on the page, and
the pictures on them (a motor, a sensor, an arrow) are drawn on the canvas after it, each from this
site's own file. Letters are the device's own, as on the page, so Thai marks stand where they stand
there. Only shapes and words from a fixed list are written, and a text goes in escaped: a program from
somebody else's link cannot put anything else in the picture.

**D21. How big, and what happens to a long program** (`src/lib/share/picture.ts`). The sheet is what a
printer can fill of A4, 190 × 277 mm at 12 points a millimetre, upright or lying, cut to what is on it.
The blocks are as big as fits, from letters of 5.6 mm down.

- A stack stays in one piece while its letters are 3.2 mm or more: about 25 blocks. A longer one is
  **cut between two blocks and goes on in the next column**, with the same number at both ends. The cut
  goes round a "repeat" where that costs little. _The other ways:_ one long ribbon, which nobody can
  print; several files, which a phone's share sheet and a chat put in any order.
- **Too small for paper**: under 1.2 mm for a small letter without a tail, the least the EU asks of the
  words on a packet of food
  ([Regulation 1169/2011, article 13(2)](https://www.legislation.gov.uk/eur/2011/1169/article/13)).
  By the layout's own sums that is from 50 blocks under a big code to 90 under a small one, in one stack. The
  picture is made all the same, since a screen can zoom in, and the page says that its words are small
  on A4. Such a picture gets 16 points a millimetre.
- **Too big for any picture**: over 200 very wide blocks, over 450 usual ones. The page says so.
- **The canvas.** The biggest picture is 3,040 × 4,432, 13.5 million pixels. An iPhone's browser gives
  no memory to a canvas over a limit, says so only in its console and draws nothing: 4,096 × 4,096 in
  [Safari 17's branch](https://github.com/WebKit/WebKit/blob/safari-7618-branch/Source/WebCore/html/CanvasBase.cpp),
  8,192 × 8,192
  [today](https://github.com/WebKit/WebKit/blob/1929e08d619160be44bd7a7f154477dec454569d/Source/WebCore/html/CanvasBase.cpp).
  The page also looks at one pixel before it saves: a canvas with nothing on it is an error in words,
  never a blank picture.

**D22. The code** is the window's own, so it holds the same link. Its squares are 0.83 mm on A4 (10
points, on whole pixels) or more: up to 1.17 mm, or a code of 8 cm, where that costs the blocks next to
nothing; round it are the four white
squares the standard wants ([DENSO WAVE](https://www.qrcode.com/en/howto/code.html)). DENSO WAVE gives
no distance for a size and says to print it
[as large as possible](https://www.qrcode.com/en/howto/cell.html). 0.83 mm is worked out: a phone's
picture is about 1,920 points wide, and from half a metre it sees some 64 cm, so a square is about two
and a half of them. The biggest code there is (version 25) is then 10 cm wide. A program too big for a
code is a picture without one, and a line on it says so; one too big for a link still gets its picture.

**D23. Looking first is taught here too** (D17): under the code stand an eye and how the link starts,
`https://matpilot.org/`, taken from the link itself. A camera shows the address before it opens it, and
the paper says what it should be.

**Tried, 2026-12-31:** the codes of 17 finished pictures read by a program (jsQR) and compared with
their links letter for letter, in English and Thai, light and dark, from Chromium and from Safari's
engine (WebKit 27.2): all the same. Made smaller, as a chat app does, to 2,048 pixels and saved as a
JPEG, all 17 were still read; at 1,280 pixels, 16. `scripts/e2e/blocks_picture.py` compares the code's
squares with the window's on every pull request.

**Not tried:** paper. Nobody has printed one and held a phone to it, nor saved one on a real iPhone or
iPad, nor sent one through a real chat app. jsQR often failed on pictures made as small as a camera sees
them from half a metre (two or three points a square). A phone's own reader may do better, or the
phone has to come closer.

**Known:** a block's comment is on the picture as its sign only, not its words.

_Asked of the maintainer:_

- The open tab only, or every tab? Recommended: the open tab.
- The same button for a made level (its mat instead of blocks)? Recommended: later, if this one is
  used; its window has been filmed as it is.
