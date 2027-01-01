# ADR 0024: MatPilot without the internet, and installed as an app

- Status: **Accepted** 2026-12-06, and built the same day (milestone 6). The maintainer chose it
  from the agent's suggestions for work that needs no robot: "ที่เสนอมาตามนี้ดีมากนะ โดยเฉพาะ
  ใช้งานได้แม้ไม่มีเน็ต (milestone 6) เพราะมันจำเป็นมากตอนไปแข่ง และถ้าทำปุ่มให้ PWA บนเครื่องเด็ก
  หรือครูได้ก็จะดีมาก" ("very good, especially working without the internet, because it is really
  needed at competitions; and a button that installs the app on a child's or a teacher's device
  would be very good"), then "ผมอนุมัติให้เริ่มทำ" ("I approve starting it").
  - The agent chose D1 to D9 below and built them. ~~They are for the maintainer to review.~~
    ➡️ **Confirmed by the maintainer on 2026-12-06** ("ok"), after installing MatPilot on their
    computer.
  - **Amended the same evening with D10**, at the maintainer's request: "ต้องการให้มี check update
    เมื่อต่อ internet และแจ้งเตือนผู้ใช้ว่ามีอัพเดทใหม่ด้วย หรือให้ผู้ใช้ตั้ง auto update ได้" (check for
    updates when the internet is there, tell the user a new version is ready, or let them set
    automatic updates). Asked how automatic it should be, they chose "when MatPilot opens".
  - ➡️ Built in PR #168, and D10 in #171, both 2026-12-06.
  - ➡️ **D9 narrowed 2026-12-21** (delegated by the maintainer): the way back keeps the saved
    lesson clips (D9).
  - ➡️ **Amended 2026-12-22 with D11** (approved by the maintainer, after a security review): the
    service worker trusts nothing it reads back from the saved copy.
- Date: 2026-12-06
- Builds on:
  - [ADR 0002](0002-static-export-no-server-features.md), item 5: "No service worker yet.
    Offline support is a later milestone with its own decision." This is that decision;
  - the hard constraint "No service worker until the offline PWA milestone" in `CLAUDE.md`, which
    this ADR replaces with the rules in D8.

## Context

- At a competition or in a classroom, the internet is often slow or missing. MatPilot needs it
  only to load: it has no server, and it talks to the hub over Bluetooth or a USB cable. Before
  this ADR, a page that was not already open could not be opened without the internet.
- The site is one static export. On 2026-12-06 it was **2,679 files, 32.5 MB** (the LEGO parts'
  library is the biggest part, then pdf.js, Rapier and the pages). That is small enough to keep
  whole on any laptop, Chromebook or tablet.
- A service worker is the only way a web page keeps working without the internet. It needs an
  `https://` address (or `localhost`).
- Found while building it: Cloudflare in front of matpilot.org tells browsers to keep `.js` and
  `.svg` files for 4 hours (`cache-control: max-age=14400`), although the server sends
  `no-cache`. Its own cache asks the server again each time (`cf-cache-status: REVALIDATED`), so
  only the browser's copy can be old. The offline copy does not depend on either: it checks
  every file against its hash (D3). ➡️ **No longer so since 2026-12-16:** the zone now respects
  the files' own headers (ADR 0032, step 5), so browsers get `no-cache` too.

## Decisions

- **D1. The whole site is kept, not only the pages someone has visited.**
  - Every file of the build is listed with its SHA-256 in `out/offline-files.json`
    (`scripts/offline-files.mjs`, after `next build`).
  - A page visited once is not enough at a competition: the Learn levels, the 3D view's parts,
    the compiler and the simulation each load files of their own.
  - Alternative: keep only what was visited. Smaller, but it fails in ways nobody can predict
    beforehand.
  - ➡️ Left out since: `_headers`, which only the host reads ([ADR 0032](0032-cloudflare-pages.md),
    2026-12-15), and the lesson clips in `/lessons/` ([ADR 0030](0030-lesson-videos.md),
    2026-12-18; a clip is kept on the device only on request, its D8). `keepsOffline` in
    `src/lib/offline/files.ts` holds the rule.
- **D2. Only on this device, and only when asked.**
  - Nothing extra is downloaded until someone presses **Keep on this device**, or opens
    MatPilot as an installed app, which asks for the copy by itself.
  - Until then the service worker answers nothing: every request goes to the network as before.
    A child on a phone's data plan downloads nothing they did not ask for.
  - Alternative: keep the copy for every visitor. That is 32.5 MB for everyone, asked or not.
- **D3. Every file is checked; a copy is never a mix of two builds.**
  - Each file is downloaded fresh (the browser asks the server again) and checked against its
    hash before it is kept.
  - ➡️ Since 2026-12-15 ([ADR 0032](0032-cloudflare-pages.md)): a redirect within this site is
    followed, because Cloudflare Pages answers a page's own file, `/learn.html`, with a 308 to
    `/learn`, and saving stopped there. A redirect to any other site still fails the download
    (`mode: 'same-origin'`). The page is kept as a fresh response, never as a redirected one.
    `scripts/e2e/offline.py` checks it with `E2E_LIKE_PAGES=1`.
  - A file that does not match means the site changed meanwhile. Saving stops and starts again
    for the new build.
  - A new build copies the files it shares with the old one, by hash, and downloads only the
    others.
  - Saving goes on where it stopped: after lost internet, a closed tab, or the browser ending a
    long task (each run saves for at most 4 minutes; the page asks it to go on).
  - ➡️ Since 2026-12-22 a file is also checked each time it is read back, not only as it is
    downloaded (D11).
- **D4. A new version waits until someone chooses.**
  - When MatPilot changes, a device with the copy saves the new build beside the old one. The
    top bar's button then says **Update**, and the dialog offers **Reload now**.
  - The page never reloads by itself, which could happen in the middle of a match or while a
    program is being sent to the hub. Closing every MatPilot window also switches to the new
    version.
  - Another open tab says that MatPilot was updated, but only on a device whose pages come from
    the copy.
  - A device without the copy gets each new build at once, as before.
- **D5. An Install button.**
  - Where the browser offers to install (Chrome and Edge on computers, Chromebooks and Android),
    the dialog's **Install MatPilot** opens the browser's own question. Our button replaces
    Chrome's small bar on Android.
  - Elsewhere the dialog gives the steps: Safari on an iPhone or iPad (Share, Add to Home
    Screen; a hub needs Chrome or Edge), and Safari on a Mac (File, Add to Dock).
  - Installed, MatPilot opens in its own window. The web app manifest (`public/manifest.webmanifest`)
    gives the name, the start page and the icons. The icons are drawn by `scripts/app-icons.py`
    from `src/app/icon.svg`'s shape.
- **D6. One button in the top bar of every page** (`src/components/offline/OfflineButton.tsx`,
  in `StudioBrand`).
  - It says **Install**, **Saving 45%**, **Offline ready**, **No internet** or **Update**, in that
    spirit; on a phone it shows the picture only, except while saving.
  - Its dialog, **MatPilot on this device**, has the new version first (when there is one), then
    installing, then the copy (its size before saving, progress while saving, and Remove).
    ➡️ Since 2026-12-18 it also has **Lesson clips** (save all, remove all; ADR 0030 D8).
  - Alternative: a separate page. It would be harder to find, and the update has to be seen
    where people are working.
- **D7. What still needs the internet.**
  - Saving or loading on GitHub, and the AI helper. The dialog and the Docs say so. ➡️ Since
    2026-12-18 also a lesson clip not saved on the device (ADR 0030 D8); the Docs say so since
    2026-12-21 (PR #308), the dialog the same day (PR #309).
  - The service worker never answers or keeps a request to another origin: those go to the
    network untouched, so a key never reaches the copy.
  - Programs, robots, mats and Learn progress stay where they were (the browser's storage), and
    removing the copy does not touch them.
- **D8. The rules that replace "no service worker", and how they are checked.**
  - The service worker is one file, `src/lib/offline/sw.ts`. It is bundled with Vite (already a
    dependency, through Vitest) into `out/sw.js` with the build's version, so every build whose
    files differ is a new worker.
  - It keeps only this site's own files and answers only this site's own `GET` requests. There
    is no push, no background sync and no analytics. ➡️ Since 2026-12-18 it never answers or
    keeps a lesson clip's request (`/lessons/`, ADR 0030), and check 10 keeps the clips off the
    list.
  - `scripts/verify-export.mjs` check 7: the list holds every file of `out/` with its size and
    hash, and (since D11) the build's security headers; the version is the hash of the list; `sw.js` is built for that version and names no
    other origin; the manifest opens `/` in its own window, with icons that exist at their sizes.
  - Unit tests: `src/lib/offline/*.test.ts` (the server's way of finding a page, saving with its
    checks, pausing and copying between builds, the page's client with fake workers, the
    button's words).
  - A browser test: `scripts/e2e/offline.py` serves a copy of the build itself so it can switch
    the server off (below).
- **D9. How to take it back.**
  - On one device: **Remove the copy** in the dialog.
  - For everyone, if a build of the service worker were ever wrong: publish an `sw.ts` that, on
    `install`, calls `skipWaiting()`, and on `activate` deletes every cache whose name starts
    with `matpilot-` and calls `registration.unregister()`. Browsers fetch `sw.js` past their
    cache (`updateViaCache: 'none'`) on each visit and every 30 minutes while a page is open, so
    it reaches every device the next time it is online.
    ➡️ Narrowed on 2026-12-21 (below): not every `matpilot-` cache.
  - **Decided 2026-12-21 (delegated by the maintainer):** the way back for everyone deletes the
    offline copy's caches only, every cache for which `isCopyCache` holds (`matpilot-files-…`)
    and the worker's setting (`COPY_SETTINGS_CACHE`, `matpilot-offline`), both in
    `src/lib/offline/files.ts`, and keeps `matpilot-lessons`, the lesson clips a person chose to
    save ([ADR 0030](0030-lesson-videos.md) D8) — the worker never fills, reads or answers for
    that cache (it leaves `/lessons/` to the browser), each saved file is checked against the
    list's SHA-256 and size as it is read (a file that does not match is not used), so a wrong
    worker cannot leave it broken, while deleting it would throw away what the person fetched on
    purpose (136.5 MB for every clip in English), which takes the internet to fetch again; the
    clips' own **Remove** and
    **Remove all** still delete them. (➡️ The check of each saved file's bytes as it is read was
    built on 2026-12-22, ADR 0030 D8: until then only its noted hash and its size were compared.)
    "Remove the copy" and a new build's clean-up already
    deleted only `matpilot-files-…`; they now use the same `isCopyCache`, which
    `src/lib/offline/files.test.ts` and `src/lib/learn/lessons/saved.test.ts` hold to that. To
    revert: in the way back, delete every `matpilot-` cache as first written.

- **D10. A notice, a check, and updating by itself when MatPilot opens** (2026-12-06 evening).
  - MatPilot asks for a new version when it opens, when the internet comes back, when the page
    is brought to the front again (at most every 5 minutes), and every 30 minutes while it is
    open.
  - When a new version is saved, a notice appears at the bottom of every page: "A new version of
    MatPilot is ready", with **Reload now** and **Later**. Later hides it until a newer version
    comes; the top bar's button still says Update.
  - The dialog's **New versions**:
    - **Check for a new version**, which answers newest, found, no internet, or failed;
    - the device's choice, kept in this browser: **Ask me first** (the default), or **Update by
      itself the next time MatPilot opens**.
  - With the second choice, a version saved while MatPilot is open still waits. It is switched
    to as MatPilot next opens, before anything is used, with "Updating MatPilot to the new
    version…". So it never reloads in the middle of a match, or while a program is being sent
    (D4).
  - Found while testing it: when the page asked the new version to take over while the page was
    still loading through the old one, Chrome never finished the hand-over, and later requests did
    not free it either. So the page asks 1 s after its load event. If the switch has not happened
    10 s later, the notice asks instead.
  - Also found: the notice was drawn under Blockly's categories on a phone. It now sits above
    them, in the page's body.
  - Alternative offered and not chosen: also updating right away whenever no hub is connected. A
    page could then reload while a child is editing.
  - A device without the copy gets new versions at once, as before, so neither the notice nor
    the choice applies to it.

- **D11. Nothing in the saved copy is taken on trust** (2026-12-22, a security review).
  - Why: Cache Storage belongs to the site, not to the service worker. Any script that ever runs on
    this site can write to it, and what it wrote would be shown for as long as the copy is kept,
    after the page that did it is gone. D3 checked a file only once, as it was downloaded.
  - **The list must be the worker's own.** The version put into `sw.js` is the hash of the list, so
    the worker hashes the saved list, and one that gives another version is not used. The list and
    the version now also hold the build's security headers (`docker/security-headers.conf`,
    [ADR 0032](0032-cloudflare-pages.md)).
  - **A file's bytes are hashed each time the worker answers with it**, and must give the list's
    hash.
  - **The headers are the build's own, never the saved ones**: the type by the file's name, and the
    security headers from the list. So a page from the copy is under the same policy as one from
    the host, and its Web Workers too, which a policy in the page does not reach.
  - **A deploy that changes only a header is a new version**, because the headers are in what the
    version hashes. Before, it did not reach a device with the copy.
  - **Files carried over are hashed again**, both from an older build's copy and when saving goes on
    where it stopped.
  - **What fails goes to the network, never to a white page.** A file that fails is answered as if
    it had never been saved, and saved again beside it (once, until the worker is restarted). With a
    list that fails, every request goes to the network, and the page asks for the copy to be
    finished again. Without the internet, a file that fails is missing, alone; with a list that
    fails there is nothing to answer from until the internet is back.
  - A device that never asked for the copy is answered nothing from it: the worker reads whether the
    copy is wanted, whether it is finished, and its list. Someone who can write all of those still
    cannot give the list this build's version.
  - **The update from an older build, and the way back.** The first worker with D11 finds the old
    build's copy, checks each file it carries over and downloads the rest. The headers are saved
    with each file as well, only so that an older build's worker, should the site ever go back to
    one, answers with them. `scripts/e2e/offline.py` with `E2E_FROM` checks both.
  - What it does not do: a script running on the site can still remove the copy, or ask the worker
    to. That takes MatPilot off a device without the internet; it does not change what a page shows.
  - Cost: 40 to 170 ms more for all the files of a page together ([measured below](#measured-2026-12-22-d11)).
  - Alternative: hash each file once per start of the worker, and trust it after that. A page asks
    for each of its files about once, so it would save little, and a file changed in between would
    be shown.
  - Alternative: sign the list. The key would be in the page or the build, and the version in
    `sw.js`, which the browser fetches past every cache, already says which list is right.
- **D12. The same notice on a page without a copy** (2026-12-31, **Accepted** 2027-01-01).
  - Why: a page loads some of its parts only when a press needs them, such as the Python editor or
    reading a PDF, and the host serves a file of an earlier release no longer (Cloudflare Pages, tried
    that day: 404). So on a page left open over a release, such a press did nothing, or the page said
    "Check that you are online". With the copy a page has its files, and D10's notice.
  - When one of the build's own scripts or stylesheets does not load, the page asks the host for that
    file. Only when the answer is 404 does it show D10's notice, in D10's words: Reload now, or Later,
    which lasts until the next such press. No answer means no internet, and the page's own words stay.
  - Run is such a press too: the simulation's worker loads its files itself, and tells only that it did
    not start. Then the page asks for its own scripts, one of which names the worker's files.
  - A reload keeps what the browser keeps, all blocks, robots, mats and stars. It loses what is on the
    page only: Python being typed in the editor and not yet made into blocks, and the Monitor's lines.
  - Alternative: ask now and then whether there is a new version. Every page of everybody would ask, for
    something that matters only at such a press.

## Measured, 2026-12-06

`scripts/e2e/offline.py` on the build of this change, headless Chromium, the site served on this
machine: **17 of 17 checks passed** (24 of 24 with D10's checks, the same evening).

- The manifest reads without errors, and Chrome reports the site installable.
- **Keep on this device** saved all 2,679 files in 18 s from a server on the same machine. Over
  the internet it depends on the connection: 32.5 MB takes about 26 s at 10 Mbit/s and about
  2 min at 2 Mbit/s.
- With the server switched off:
  - all 13 pages tried opened: home, Blocks, Robots, Mats, Learn, a level, make and play, three
    Docs pages, Program and the hardware test;
  - Learn level 12-1 ran in the simulation, with its 3D view and MicroPython, and passed;
  - a link from Blocks to Robots worked;
  - an unknown address showed the site's 404 page.
- With the browser told it was offline, the button said No internet.
- A new build with one page changed:
  - it was saved beside the old copy, and the button said Update;
  - the page stayed the old build until Reload now, then it was the new one;
  - the old copy was gone afterwards.
- Remove the copy left no saved files.

Live on matpilot.org after the deploy (image `1134a0d80e5c`), with a fresh headless Chromium:
**6 of 6.** The site was installable and the button said Install. **Keep on this device** saved all
2,679 files (32.5 MB) through Cloudflare in 46 s from the maintainer's server. A page then came from
the copy, and **Remove the copy** removed it. The manifest went out as
`application/octet-stream`, because nginx has no type for `.webmanifest`. Chrome installed it all
the same, and `docker/nginx.conf` now gives it `application/manifest+json`.

Not measured here: installing on a real device, and a hub connected from the installed app. Those
are the maintainer's checks in [compatibility.md](../compatibility.md#offline-checks-milestone-6).

## Measured, 2026-12-22 (D11)

Headless Chromium on the maintainer's server (2.1 GHz, busy with other work, at low
priority), both workers answering from their copy with the server off, 15 rounds in turn. The time is
for asking for every file a page uses, all at once:

| Page                | Files | Size   | Worker before | Worker with D11 | Hashing alone |
| ------------------- | ----- | ------ | ------------- | --------------- | ------------- |
| `/learn/claw-2`     | 251   | 5.1 MB | 339 ms        | 507 ms          | 31 ms         |
| `/blocks`           | 40    | 3.2 MB | 93 ms         | 158 ms          | 18 ms         |
| `/robot`            | 32    | 1.9 MB | 67 ms         | 114 ms          | 13 ms         |
| `/docs/every-block` | 34    | 2.6 MB | 82 ms         | 124 ms          | 22 ms         |

- Opening those pages, the load event came between 71 ms earlier and 53 ms later (the middle of 7
  tries each), which is within what this busy machine does by itself.
- Most of the difference is reading a file whole before it is answered, not the hashing.
- Checking the list takes 13 ms, once each time the browser starts the worker.
- Hashing the whole copy (3,199 files, 52 MB), as a new build does once, takes 0.7 s in all.
- The update from the production build of 2026-12-21, which has the worker before D11: found and
  saved in 14 s, then all 13 pages opened with the server off; the same going back to it.
- On this change's preview on Cloudflare Pages, 8 files asked for from the copy had the host's bytes
  and security headers.
- Not measured: a phone.

## Consequences

- MatPilot can be taken to a competition on a laptop with no internet, and installed like an app.
- The site has a service worker. A mistake in it could keep old pages on devices with the copy;
  D3, D4, the checks in D8 and the way back in D9 are there for that.
- `http://matpilot.org` cannot keep a copy or be installed. The dialog there links to the
  `https://` address. Cloudflare's **Always Use HTTPS** (the HSTS guide, 2026-12-06) would send
  everyone to it. ➡️ On since 2026-12-15, with HSTS: `http://matpilot.org` now answers 301 to
  `https://`, so that dialog is reached only on another host serving the build over `http://`.
- Every later change to the site reaches devices with the copy only when they choose Reload now.
  A fix that must reach them sooner has no way to force it; that is the price of D4.
