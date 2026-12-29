# ADR 0042: Share a program by a link and a QR code

- Status: **Accepted** 2026-12-28, as recommended and built: proposed on 2026-12-26 on a branch of
  its own, and the maintainer said yes to it on the page where every idea of those days was shown.
  Live since
  that day (PR #370, in with #382; released with #400).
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
link that is cut, changed, too big or newer is refused in one sentence.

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
  themselves were not confirmed. A stack of 1,000 different moves takes 3,207. Longer: "This program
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
  measured. Worth doing if teachers use Share for programs.
- **A project** or several programs in one link: no, a link holds one program.
- The device's own share sheet (`navigator.share`), and printing the code.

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
