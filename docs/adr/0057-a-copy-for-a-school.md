# ADR 0057: A copy for a school

- **Status:** Accepted 2027-01-01, as built (proposed 2026-12-31). D6 to D8 proposed 2027-01-02, in the
  amendment at the end
- **Date:** 2026-12-31

## Context

A school room has thirty old computers and no internet, or one slow line. MatPilot can keep a copy on
each device ([ADR 0024](0024-offline-app.md)), but every one of them must first be online for some
30 MB, and somebody has to do it thirty times. One computer could hold MatPilot and give it to the
others over the room's own Wi-Fi or cable.

The others then open `http://192.168.x.y:8000`. That is not a
[secure context](https://www.w3.org/TR/secure-contexts/#is-origin-trustworthy), so browsers take away the
service worker, Web Bluetooth, Web Serial, the clipboard, `crypto.subtle` and more. The same site at
`http://localhost`, on the computer that gives it, is one, and has everything.

**Measured first** (2026-12-31, headless Chromium on Linux, the built site at the machine's own
address, `isSecureContext` false; a walk through the pages, and the repository's own browser checks run at
that address):

| At `http://192.168.x.y`                                                                                                          | Before this ADR                                                                      |
| -------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| Learn map, levels, runs, 3D, Watch how to pass, the thinking helper, Ask your own AI, learners, stars by a code, the certificate | work                                                                                 |
| Blocks, Try on screen, Robots, Mats with the example PDF mat, Docs and their search, Back up and Restore, the level maker        | work                                                                                 |
| Lesson clips                                                                                                                     | play; Save for offline is off                                                        |
| Share: the link, the QR code, Copy link                                                                                          | work, but nothing said that only the room can open the link                          |
| Copy Python on the Blocks page                                                                                                   | refused: “This browser would not copy automatically”                                 |
| Connect hub, Bluetooth and USB                                                                                                   | cannot work, and **the browser was blamed**: “Use Chrome or Edge”, said in Chrome    |
| Install, Keep on this device                                                                                                     | cannot work, and offered `https://192.168.x.y`, where nobody answers                 |
| The AI helper's key, the GitHub token                                                                                            | could be typed, though anybody on the network could change the page that asks for it |

With `serve.py` and the new words, a level passed, a lesson clip played, a link and Python were copied and a
program ran on the example mat in Safari's engine (WebKit on Linux) and in Firefox too. No iPad was used.

A device's first level costs the room's network 1.7 MB, the map and the level 2.0 MB, a level opened again
0.02 MB: thirty devices at once are 60 MB.

## Decisions

- **D1. The pages tell the truth about the address** (`src/lib/compat/address.ts`). What cannot work there says
  so in one sentence, names the address as the reason, and says where it does work. Copy Python copies
  the older way, as Copy link did. A link says who can open it. Above the box for a key or a token stands: do
  not type it here. At `https://` nothing looks different.
- **D2. The copy is one zip** (`scripts/school/make_copy.py`): the built site unchanged, `serve.py`,
  `README.txt` in English and Thai, and the licences. 29 MB, 72 MB unpacked. With the lesson clips it would be
  about 200 MB in one language and 370 MB in both, so they are left out unless asked for, and the player says that
  the clip is not in this copy (never at the site's own address, where a missing clip is a fault).
- **D3. `serve.py` gives it to the room.** One file, Python 3.7 or newer, its standard library only.
  - It says what it will do and waits for Enter before it listens to the network, then shows the address in
    large digits. `--only-here` keeps it to the computer itself.
  - It reads and never writes, but for one small file beside it with the last address. It lists the
    site's files as it starts and looks every request up in that list, so no request becomes a path on the
    disk. Links, hidden files and the host's `_headers` are not in the list.
  - It answers as the site's host does: addresses without `.html`, the 404 page, the security headers, how
    long a file is kept, parts of a video; and it packs text (gzip). Python's own `http.server` command does
    none of that, follows links out of its folder, and on Windows takes file types from the registry
    ([docs](https://docs.python.org/3/library/mimetypes.html)), where a wrong one stops every script.
  - Asked for a level's 34 files by thirty clients at once, it took 1.3 s on the development server.
- **D4. The site stays without a backend.** Hard constraint 1 is about MatPilot: no page may need a server to
  think for it. `serve.py` is a static host like nginx or Cloudflare Pages, [ADR 0002](0002-static-export-no-server-features.md)'s
  “any static host”: it hands out files, takes nothing in, and no page knows that it is there.
- **D5. The work stays under its address.** A browser keeps a child's work per address, so when the computer
  gets another one tomorrow, the children start empty. `serve.py` takes the last number again, and never
  another by itself: a second window says that MatPilot is already running, and at which address, and stops.
  When the address has changed it says so loudly, and how to have the old one again; the readme and the Docs say to reserve it in the router, or to use
  Back up and Restore.

## Security of plain http in a room

Anybody on the same network can read what goes over it and, with some skill, change it. What goes over
it is the public site; a child's work stays in the browser, and nothing is sent. A changed page could ask for
something, so: no keys or passwords there (D1), and only on a network one trusts. The school's computer
gives away the site's files and nothing else, to whoever is on that network, for as long as the window is
open. The copy is as safe as the place it was got from.

## Other ways, and why not

| Way                                                                                                                               | Why it is not the answer here                                                                                                                                                                                                                                                                                                                       |
| --------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Every computer keeps its own copy (ADR 0024)                                                                                      | The best where it can be done: all of it works, robots included. It needs each device online once. The Docs name it first.                                                                                                                                                                                                                          |
| The stick goes round, and `serve.py --only-here` runs on every computer                                                           | Works, robots included, and after Keep on this device the stick is not needed again. But every computer needs Python. For a few computers.                                                                                                                                                                                                          |
| The pages opened from the stick, as `file://`                                                                                     | Tried: no styles, no scripts, 22 files not found, and Learn leads to `file:///learn`. The site's addresses start at its root.                                                                                                                                                                                                                       |
| A real certificate, so the room has `https://`                                                                                    | It needs a name on the internet that points into the room, and its private key in every copy, where it is private no more. A certificate of one's own has to be trusted by hand on every device.                                                                                                                                                    |
| Telling Chrome to trust the address                                                                                               | Tried: with `--unsafely-treat-insecure-origin-as-secure` the copy can even be kept on the device. Schools that manage their computers can set it as a [policy](https://learn.microsoft.com/en-us/deployEdge/microsoft-edge-policies/overridesecurityrestrictionsoninsecureorigin). Not something to ask of a teacher, thirty times, with that name. |
| A PowerShell script, which every Windows has                                                                                      | Windows [does not run one that came from the internet](https://learn.microsoft.com/en-us/powershell/module/microsoft.powershell.core/about/about_execution_policies) unsigned, and it would be a second server to keep right.                                                                                                                       |
| Our own program file (`.exe`)                                                                                                     | Windows [warns of one it does not know](https://learn.microsoft.com/en-us/windows/security/operating-system-security/virus-and-threat-protection/microsoft-defender-smartscreen/); it must be built, signed and renewed for each system.                                                                                                            |
| Python's own [embeddable package](https://docs.python.org/3/using/windows.html) in a zip for Windows, with a file to double-click | ➡️ **Built as proposed in D7 below.** As this was written: **the likeliest next step**, not built: some 11 MB more and nothing to install. It makes MatPilot hand out somebody's program, so its licence, its updates and Windows' warnings have to be looked at, on a real Windows.                                                                |

## A Windows computer without Python, honestly

➡️ D7 below proposes a copy that needs none; this part stays true of the plain zip.

Windows has none. The teacher installs it once, with internet, from the Microsoft Store or python.org
([how](https://docs.python.org/3/using/windows.html)), and starts `serve.py` from a terminal; the firewall may ask
once. A computer still on Windows 7 needs Python 3.8, the page says. Where installing is not allowed, this
way ends, and each computer keeping its own copy is what is left. **None of it has been tried on a real Windows or
Mac.**

## Left out

- The lesson clips (D2), the AI helper and GitHub (they need the internet), robots on the other devices.
- Updating: a newer copy is a newer zip. At the same address the work stays.
- Finding the computer by a name (`matpilot.local`): not every device looks for such names.

## Open, for the maintainer

1. **Where the zip is given away.** Cloudflare Pages takes [no file over 25 MiB](https://developers.cloudflare.com/pages/platform/limits/), so
   a GitHub release of its own, as the lesson clips have. ➡️ **Decided 2027-01-01:** one release,
   [`school-copy`](https://github.com/lumduan/matpilot/releases/tag/school-copy), whose zip is put in anew
   after each release of MatPilot (`scripts/school/README.md` says how), so the link in the Docs
   (`SCHOOL_COPY` in `src/lib/links.ts`) never changes.
2. **The address as a QR code.** ➡️ Proposed as built, D6 below. A page of its own, `/room`, could show the address it was opened at in large
   letters with its code (`src/lib/share/qr.ts`), for the projector; `serve.py` would name it. No page that is in a clip
   changes.
3. **The zip for Windows with Python in it** (the table's last row). ➡️ Proposed as built, D7 below.

**Tests:** `scripts/school/test_serve.py` (what `serve.py` gives, and what it does not),
`src/lib/offline/school.test.ts` (its file types are the site's), `scripts/e2e/school_copy.py` (the zip made, unpacked,
started, and walked through at the address it prints), and the unit tests of the sentences.

## Amendment: the big screen, and Windows with nothing to install (proposed 2027-01-02)

The copy asked two hard things of a teacher: read `http://192.168.1.23:8000` aloud to thirty children, and
install Python first.

- **D6. `/room`, the page for the big screen** (`src/components/room/`). The address the page was opened at, one
  line as wide as the screen, and its QR code; a picture and a word for each way, and for the Wi-Fi where the
  address is a room's. Nothing else.
  - The page reads its own address, so it is right on a school's copy, at https://matpilot.org and on a
    preview alike, and asks nobody. `https://` is left out of what is typed, because the site's host sends
    `http://matpilot.org` on to it (301, seen 2027-01-02); a room's `http://` is shown, smaller.
  - Opened as `localhost`, the address is of no use to anybody else. It then shows neither address nor code,
    and says where the right one is: in `serve.py`'s window. The page cannot find it out by itself.
  - `serve.py` prints `…/room` before the plain address, and opens it in this computer's browser when it runs in
    a window with a screen (both ends a terminal, no SSH; on Linux a display). `--no-browser` leaves that out.
    With `--only-here` it opens MatPilot itself.
  - So the teacher's computer stands at the room's address too, where no robot can be connected and the work is kept
    apart from `localhost`'s. In a room the page's last line, small, says where a robot can:
    `http://localhost` with the same number, at the computer that gives MatPilot. The page cannot know which device it
    is on, so the line is true on each.
  - The Docs for grown-ups link to it. It is not in the top menu nor the sitemap, and search engines are asked to
    leave it out.
- **D7. A second zip, for Windows, with Python in it** (`make_copy.py --windows`, `matpilot-school-windows.zip`).
  Unpack, double-click `Start-MatPilot`, press Enter. The same `site/` and the same `serve.py`, and beside
  them, in `python/`, python.org's own embeddable package, byte for byte.
  - **Which one:** 3.15.3 for 32-bit Windows, 12 MB
    ([release](https://www.python.org/downloads/release/python-3153/)). It runs on 64-bit Windows too, and is
    [Tier 1](https://peps.python.org/pep-0011/) like the other. Python 3.15 needs
    [Windows 10 or newer](https://docs.python.org/3/using/windows.html), and gets
    [fixes until 2028-10, security fixes until 2031-10](https://devguide.python.org/versions/).
  - **How it gets in:** version and SHA-256 stand in `make_copy.py`. CI downloads it from python.org, keeps it in
    its cache, and stops when a byte differs. It does so in a job of its own, “The school's copy on Windows”, which
    a merge needs and a deploy does not: python.org being away for an hour keeps nothing off matpilot.org. Nothing of it is in this repository. `make_copy.py` also stops when
    the package lacks a module that `serve.py` imports.
  - **Its licence** (`LICENSE.txt` in the package, PSF License 2) allows handing it on with its notices. For the
    Windows build it adds: alter no notice of Microsoft's files, use none of Microsoft's trademarks in a
    program's name, give it for Microsoft's systems only. So the folder goes in unchanged, licence included.
  - **Windows asks, and the readme says what to press.** SmartScreen
    [warns of a file few people have run](https://learn.microsoft.com/en-us/windows/apps/package-and-deploy/smartscreen-reputation)
    (“Windows protected your PC”: More info, Run anyway); only a signature with a reputation would
    change that. Smart App Control, where a computer has it on,
    [may refuse](https://learn.microsoft.com/en-us/windows/apps/develop/smart-app-control/overview) with no way past. The firewall asks
    once, and for somebody who is no administrator
    [it blocks whatever is pressed](https://learn.microsoft.com/en-us/windows/security/operating-system-security/network-security/windows-firewall/rules).
    Windows 11 takes a new network for a public one, where
    [this computer is hidden](https://support.microsoft.com/en-us/windows/experience/connectivity-networking/essential-network-settings-and-tasks-in-windows)
    from the others. Where a school's own rules forbid it, each computer keeping its own copy is what is left.
  - **Tried on a hosted Windows, by a program** (Windows Server 2025, CI's job “The school's copy on Windows”,
    `scripts/school/try_windows.py`): unpacked into a folder with spaces and Thai letters, started by the file that is
    double-clicked, it waits for Enter, gives the site at the computer's own address with the right file types, opens
    `/room` in the browser, and says so when it runs already or was not unpacked.
  - 🔴 **Not tried: what a person sees on a school's Windows 10 or 11.** SmartScreen's and the firewall's questions, an
    account that is no administrator, Smart App Control, and another device that opens the address.
- **D8. A picture of a program has no code at such an address.** A picture goes home or onto a wall, and there the code
  of `http://192.168.1.23:8000` opens nothing. The Share window says that it is left out, and why.

The readme in both zips is in Spanish too.

**What keeping a Python costs:** when python.org has a security release that touches what `serve.py` uses (`http.server`,
`socket`), two lines in `make_copy.py` move and both zips on the release are put in anew. Somebody has to look;
once with each release of MatPilot is enough for a server that only answers a room.

**`serve.py` under load and with odd requests** (2027-01-02): a file is opened before the answer's head is sent, and a 503
says when there are too many open files (a `200` with no body came before); a connection without a request is closed after
5 s, not 60, while a slow device still has a minute for each piece of a file; on a Mac or a Linux it takes more open files
than the 256 or 1024 a program is given.

**Tests:** `scripts/e2e/room_page.py` (the page at a room's address, at matpilot.org and at localhost; the code read from the
screen), `test_serve.py` (`/room` comes first, the browser opened or not, both zips made with a stand-in for the
package), `address.test.ts`, `blocks_picture.py`.
