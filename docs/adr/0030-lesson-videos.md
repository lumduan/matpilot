# ADR 0030: Lesson clips on the Learn map

- Status: **Accepted** 2026-12-18 (~21:00), as built, by the maintainer ("ทำเลย", "do it", to
  accepting it as built), after trying it on an iPhone and a PC: "ใช้ได้แล้วนะ ดูบน iphone หรือ pc ก็เล่นได้
  ลื่นไม่ติดขัดแล้ว" ("it works now: on the iPhone or the PC it plays smoothly, without stuttering").
  D1 to D11 stand as written below, the ➡️ changes included ("Verified on hardware").
  The history follows: it was **Proposed** 2026-12-18. Two decisions are already the maintainer's and are recorded
  here as decided: where the files live (D1, ADR 0032 D5, 2026-12-15) and where the clips go and
  which voice they speak (D2, the ask of 2026-12-18). Every other choice (D3 to D9) is a
  recommendation, built as recommended so it can be tried on the pull request's preview before
  the maintainer accepts or changes it. ADR 0032 named this ADR "being written on its own branch"
  on 2026-12-15; it is written here instead.
  ➡️ **Changed 2026-12-18, after the maintainer tried the dev site on an iPhone (15:38):** D8 is now
  the maintainer's (clips kept on the device on request, and cleared), D10 and D11 are new
  recommendations (where a clip plays from; never a voice without its picture), and D5 changed the
  same day ("Found on the first preview").
  ➡️ **Changed again 2026-12-18 ~19:00, after the third iPhone try (18:58): D5 is now the
  maintainer's: one file per language, the clip with its voice in it**, on a new release,
  `lessons-2026-12-18b` ("Found on an iPhone, the third time"). D8 and D10 follow it; the first
  release stays as history.
  ➡️ **D12 (captions in a language the clips do not speak) is Proposed 2027-01-02**, built so that it
  can be tried; the maintainer has not decided it yet.
- Date: 2026-12-18
- Builds on:
  - `CLAUDE.md`, hard constraint 3: no runtime requests to third-party origins;
  - [ADR 0022](0022-learn-course.md): the Learn course, its units and its map;
  - [ADR 0024](0024-offline-app.md): the offline copy and its one service worker;
  - [ADR 0029](0029-languages.md): the site in English and Thai;
  - [ADR 0031](0031-learners-and-keeping-work.md): Start and Carry on;
  - [ADR 0032](0032-cloudflare-pages.md) D5: lesson clips served by Pages, not in git, not in the
    offline copy by default;
  - [ADR 0034](0034-links-to-our-own-videos.md): links to MatPilot's own videos on YouTube.

## Context

**The maintainer's ask**, 2026-12-18 (translated): "In each of the units, before the first level,
put the lesson clip you made, for users to watch first; the voice in Thai or English follows the
language the user chose in the UI."

**The clips** are the "Learn with MatPilot" series: one clip for each of the 18 units (0 to 17),
made for MatPilot from 2026-12-12 to 2026-12-17. Each unit has six files, named by the unit's
number and id (`u01-moves`):

| File                                   | What it is                                                     |
| -------------------------------------- | -------------------------------------------------------------- |
| `u01-moves.mp4`                        | the clip: H.264, 1920 × 1080, 30 frames a second, **no sound** |
| `u01-moves.en.m4a`, `u01-moves.th.m4a` | its narration over its music, English and Thai: AAC, 48 kHz    |
| `u01-moves.en.vtt`, `u01-moves.th.vtt` | its captions, English and Thai (WebVTT)                        |
| `u01-moves.jpg`                        | its still, 1280 × 720: the unit's title card in both languages |

**Checked on 2026-12-18** with ffprobe, on copies of the clips' folder:

- every video has one stream, a video stream: the clips are silent;
- every voice is as long as its video, within 0.03 s (the largest difference, u15-team);
- every video and voice is "fast start" (its index before its data), so it plays while it loads;
- the 108 files come to 174.0 MB: the videos 97.3 MB, the voices 37.9 MB and 37.8 MB, the
  captions 0.09 MB and the stills 0.96 MB. The largest file is `u11-inputs.mp4`, 8.8 MB, under
  Pages' 25 MiB. The clips are 1:40 (u12-parking) to 2:39 (u01-moves) long.

➡️ **What the site serves since 2026-12-18 ~19:00 (D5, the maintainer's):** each unit's clip in
each language, `u01-moves.en.mp4` and `u01-moves.th.mp4`, made from the files above **without
re-encoding** (the same H.264 picture and AAC sound, put in one file):

    ffmpeg -i u01-moves.mp4 -i u01-moves.en.m4a -map 0:v:0 -map 1:a:0 -c copy -movflags +faststart u01-moves.en.mp4

with the captions and the still as they were: 90 files, 273.7 MB, the release
`lessons-2026-12-18b`. Checked with ffprobe on all 36: one video and one audio stream each, the
two within 0.03 s of each other (the largest difference, u15-team), and fast start (the index, the
`moov` box, before the data). The English clips come to 136.4 MB, the Thai 136.3 MB; a clip in one
language with both captions is 5.9 MB (u12-parking) to 11.2 MB (u11-inputs), under Pages' 25 MiB.
➡️ **Since 2027-01-01 every clip is smaller** ("Smaller files", at the end of the steps): the units' English clips
are 68.1 MB together, 3.2 to 4.5 MB each.
➡️ **Since the night of 2026-12-18 the release is `lessons-2026-12-18c`**: the same files, but
with new Thai clips whose voice says MatPilot and Pybricks right ("The Thai names"). The sizes
stand, and the Thai clips again total 136.3 MB.

**A prototype** (2026-12-13, local branch `feat/lesson-video-prototype`, never pushed) showed one
clip on unit 1 with a sound file per language played beside a silent video. Switching the language
while it played kept the sound within 0.1 s of the picture in Chrome. This ADR's build reuses its
ideas and code on the current site.

**What the site allows.** The pages' policy is `default-src 'self'`, which also stands in for
`media-src`: a video, a sound and a captions track from MatPilot's own origin load with no change
to the CSP. A video, a sound or a picture from another origin would not, and hard constraint 3
rules it out.

## Decisions

### Decided by the maintainer

- **D1. Where the files live** ([ADR 0032](0032-cloudflare-pages.md) D5, 2026-12-15). The clips
  are served by Cloudflare Pages, with the site, each file under 25 MiB. They are **not in git**:
  they are the assets of a GitHub Release, and the deploy job downloads them into `out/` before
  the upload, by a list that carries each file's hash. They are **not in the offline copy** by
  default.
- **D2. Where the clips go, and which voice** (the ask of 2026-12-18). In each unit, before its
  first level, for a child to watch first. The voice is in English or Thai as the site's language
  is (the language button, [ADR 0029](0029-languages.md)).

- **D5. One file per language, the clip with its voice in it** (the maintainer's decision,
  2026-12-18 ~19:00, translated: "use one long clip, one file, rather than pieces; if Cloudflare
  cannot do it, find storage elsewhere"). ➡️ This replaces D5 A as recommended (below, kept as
  history), whose voice beside a silent picture stuttered on an iPhone ("Found on an iPhone, the
  third time").
  - Cloudflare Pages can: the largest file is 11.2 MB, under its 25 MiB, so the clips stay where D1
    puts them, on Pages from a GitHub Release, and no other origin is added.
  - **ONE `<video playsinline>` element** plays the language shown, with its own sound: no
    `<audio>` elements, nothing kept in step (`src/lib/learn/lessons/clip-element.ts`,
    `useLessonPlayer`). Captions stay cues in the language shown (D11).
  - **A change of language** remembers the moment, puts the other language's file in the same
    element and goes on from that moment, playing if it played: **inside the language button's
    press** where its address is known then (the host's, where it streams); else the clip pauses
    where it is while the other file is found (saved, or fetched whole with its progress over the
    clip, D10) and goes on from there. It stays one element because iOS lets a page start sound
    only from a press, and an element once started that way may start again.
  - A device fetches only the language it plays: 6 to 11 MB a clip.
  - The first release, `lessons-2026-12-18` (a silent clip and a voice per language, 108 files),
    stays on GitHub untouched, as history: a commit before this change still deploys from it.

- **D8. Kept on this device on request, and cleared** (the maintainer's ask, 2026-12-18 15:38,
  translated: "users should be able to download clips to keep on the device for offline, or not
  download, as they like; and be able to clear the clips to save space"). ➡️ This replaces D8 A
  as first recommended (below, kept as history), which kept them online only.
  - **Save for offline (its size)** in each clip's player keeps its video and both languages'
    voices and captions (so the language can change without the internet), 9 to 13 MB a clip,
    each file checked against its SHA-256 on the list, in a cache of their own,
    `matpilot-lessons` (`src/lib/learn/lessons/saved.ts`): never the offline copy's caches, which
    keep only the build's listed files and are cleared with it. Then **Saved on this device**, with
    **Remove**; the map's tile has a small **Saved** mark.
    ➡️ **Since 2026-12-18 ~19:00 (D5): one language at a time.** **Save for offline: English
    (7.8 MB)** (unit 1) keeps the language in use: its clip and both captions, 5.9 to 11.2 MB, about half of
    before. Once one is saved, **Also save ไทย (7.8 MB)** offers the other (its clip only: the
    captions are kept already). **Saved on this device: English + ไทย (15.6 MB)** names what is
    kept; **Remove** removes the clip in every language. The tile's mark and the dialog count a
    clip saved in either language.
  - **The top bar's dialog for MatPilot on this device** (the offline copy's, ADR 0024) gains
    **Lesson clips**: how many are saved and their size, **Save all N clips (size)**, its size said
    first, with **Stop**, and **Remove all**, which removes their cache. ➡️ Since ~19:00 **Save all
    N clips in English (136.5 MB)**: the clips not saved in the site's language, in it.
  - Saving asks the browser to keep the site's storage for good (`persist.ts`, through the keep
    watch of [ADR 0031](0031-learners-and-keeping-work.md)); a save the browser would not keep (its
    storage full or turned off) is said by the one notice of work not kept (`keep.ts`, "a lesson
    clip"), and nothing half saved is left.
  - ➡️ **Since 2026-12-22 a saved clip's bytes are hashed each time it is opened** and must be the
    list's. Before, only the hash noted beside each file and its length were compared as it was
    read, so a file changed on the device after it was saved would have played. A changed file is
    not played: it is removed, the clip is no longer called saved in that language, it plays from
    the site when there is internet, and it can be saved again.
  - A saved clip plays from its copy, read from the cache and played from `blob:` addresses (D10),
    with or without the internet. Without the internet a clip not saved says "This clip needs the
    internet: it is not saved on this device." ➡️ Since ~19:00, a clip saved in the other language
    only says so instead, at once: "This clip is saved on this device in English only: its ไทย needs
    the internet."; the saved language's button plays it again.
  - Why the page and not the service worker: the copy is read by the page, so a saved clip plays
    wherever Cache Storage exists, with or without a service worker in control (the first visit,
    development, a browser that never registered it), and Safari is not asked to play video from a
    worker's ranged answers. `sw.ts`'s rules stay as they were: it never answers `/lessons/`.

### Recommended (built so, for the maintainer to accept or change)

➡️ **Accepted as built 2026-12-18 (~21:00)**, every recommendation below as it stands (the
Status; open point 1).

- **D3. The clip on the map: a tile first in the unit's row.** _Recommended: A._
  - **A. A tile the size of a level's, before the first level.** The clip's still, a play sign on
    it, the clip's length, and "Watch the lesson" (ดูคลิปบทเรียน). Its frame is orange, not a
    level's grey, blue or green.
    - **It is not a level:** no number, no stars, and the map's "x of N", the units' certificates,
      the README's counts (`readme-numbers.test.ts`), Start and Carry on never count it. Its test id
      is `learn-lesson-<unit>`, never `learn-bubble-…`, which the scripts count levels by.
    - Its picture is a small copy of the still (400 × 250, as a level's picture, 4 to 9 KB each,
      107 KB for the 18) in git, in `public/lesson-thumbs/`, so the map looks the same without the
      internet. The clip and its full still are not in git.
  - B. A "Lesson clip" button in the unit's heading (the prototype's way): easy to miss, and not
    "before the first level".
  - C. A line of words under the unit's sentence: the same, and no picture.
- **D4. The player: a dialog.** _Recommended: A._
  - **A. A dialog over the map** (the site's `Dialog`, the browser's own modal `<dialog>`), as wide
    as the window allows up to 56 rem, the clip 16 : 9 and its own controls under it: Play or
    Pause, where in the clip (a slider, greyed where the host answers no range requests), the
    time, sound off or on, captions off or on, and full screen. Escape, the × and a click outside
    close it, and the focus goes back to the tile.
    Every control works from the keyboard and has its name in the site's language; the pictures
    are `Icon.tsx`'s, never emoji. At a phone's width the slider has a line of its own above the
    buttons, and nothing scrolls sideways.
  - B. The clip opens inside the map, under the unit's heading (the prototype's way): it pushes the
    unit's levels down, and a child scrolling the map can leave a clip playing out of sight.
  - C. A page of its own per clip: a link a video's description could use, but one more page for a
    child to come back from. Not needed today; possible later without changing A.
- **D5, as first recommended (history: ➡️ superseded 2026-12-18 ~19:00 by D5 above, the
  maintainer's; `follow.ts` is removed). One silent clip, and a sound file per language played
  beside it.** _Recommended: A._
  - **A. As the files are made** (`src/lib/learn/lessons/follow.ts`). Each language's sound is an
    `<audio>` that follows the `<video>`: it starts, stops, jumps and changes speed with it, and
    waits while the picture waits for data. **Every language's sound plays, all but the one heard
    muted**, so a change of language changes only which one is muted: at once, in step, and with
    no jump, which a host without range requests could not make (below, "Found on the first
    preview"). A sound a little off the picture catches up by playing up to 10 % faster or slower;
    one more than 0.25 s off jumps back, where the browser can move it. A device fetches one video
    whatever the language, and both voices (about 2 to 3 MB each).
    ➡️ Changed 2026-12-18, after the first preview: the build first loaded only the heard
    language's sound and moved a new one to the picture's moment, which a host without ranges
    cannot do.
    ➡️ **Changed again 2026-12-18, after the second iPhone try (17:52): one voice plays at a
    time.** iOS lets a page start an element's sound only inside a press and does not like
    several elements playing at once, so only the voice heard plays; a language button pauses the
    old voice and plays the new one at the picture's moment, inside its press. Every voice can be
    moved now (a clip in memory, or a host that answers ranges, D10), which the change of 15:38
    lacked. A voice not yet loaded (iOS loads nothing before play()) is given the picture's moment
    to start at.
  - B. One video per language, with its sound in it: 97 MB more on Pages, and a change of language
    loads another video at the same moment, a visible jump. ➡️ **Chosen by the maintainer
    2026-12-18 ~19:00** (D5 above): 99.6 MB more than the first release, and the jump at a change
    of language is the price of a voice that does not stutter.
  - C. One video with an audio track per language: a page can choose a track only in Safari
    (`HTMLMediaElement.audioTracks` is behind a flag in Chrome, Edge and Firefox).
- **D6. Changing the language in the player.** _Recommended: A._
  - **A. The player has the language buttons, English and ไทย, and they change the site's
    language**, as the top bar's button does. A modal dialog covers the top bar, so without them
    the language could not change while a clip plays. The voice and the captions change at once
    and go on from the same moment, playing if they played; the page's words change too, since it
    is one language. The words beside the buttons say so. ➡️ Since ~19:00 (D5) the other
    language's file goes in the same element at the same moment: inside the press where it streams,
    after its progress where it is fetched whole.
  - B. A voice choice of the player's own, apart from the site's language: two settings that can
    disagree, which D2 does not ask for.
  - C. No buttons: close the clip, change the language, open it again.
- **D7. Starting, sound and captions.** _Recommended: A._
  - **A. It plays as it opens**, since the press on the tile lets a page start sound, **unless the
    device asks for less motion**: then it opens on its still with Play. If a browser still
    refuses the sound (iOS Safari can, when the press and the start are apart), the picture is
    paused too and Play starts both: never a silent clip. ➡️ Since ~19:00 (D5) the sound is in the
    picture's file, so one refused `play()` leaves the clip paused on Play. The captions are on at the start, in the
    site's language, and the captions button turns them off for that clip.
  - B. It always opens paused: one more press for every child.
- **D8, as first recommended (history: ➡️ superseded the same day by D8 above, the maintainer's).**
  _Recommended: A._
  - **A. Not in the offline copy, and the service worker keeps out of their way.** The list of the
    offline copy leaves out `/lessons/` (`keepsOffline`, `src/lib/offline/files.ts`), and the
    service worker never answers or keeps a request there, so the browser asks the host itself:
    a video's range requests and its seeking work as the host answers them. Without the internet
    the tiles still show (their pictures are in the copy), and the player says "The clip could not
    be loaded. Clips need the internet: they are not kept on this device."
  - B. A "Keep for offline" button for each clip, which keeps its video and one language's sound
    and captions (5 to 12 MB a clip) in the copy. It is ADR 0032's open way A for videos; it needs
    the service worker to answer range requests from what it kept. An open point below.
- **D9. How the files get to the site, and a new set of clips.** _Recommended: A._
  - **A. One list, one script, one release a set.**
    - **The list**, `src/lib/learn/lessons/clips.json`: the repository, the release's tag, and every
      file's name, size and SHA-256. `lessons.test.ts` checks that every unit has exactly one clip,
      named `u<number>-<id>`, and that the list holds exactly the files the player loads, each
      under 25 MiB.
    - **The script**, `scripts/lesson-clips.mjs`: it fetches the release's files, checks each
      against the list, and keeps only the right ones. With no option it fills `public/lessons/`
      (gitignored), for `next dev`, a local build, the e2e checks and the preview image on VM 103;
      `--into out/lessons` is CI's; `--from <folder>` copies from a folder instead; `--check`
      checks; `--make-list <folder> --release <tag>` writes the list for a new release. It imports
      only Node.js and reads the list as data.
    - **CI's deploy job** checks out only `.nvmrc`, the script and the list, and runs the script
      into `out/lessons/` after the site was built and checked and before it is uploaded, for
      `dev`, `main` and every pull request's preview. The step has no secret; a wrong or missing
      file stops the deploy. It is the only code of the repository the job runs.
    - **On the site**, the files keep the release's names, in `/lessons/`: `/lessons/u01-moves.mp4`
      (➡️ since `lessons-2026-12-18b`, `/lessons/u01-moves.en.mp4` and `…th.mp4`).
      They are sent with `Cache-Control: no-cache`, as the pages are, so a browser asks again and
      gets a clip that was made again.
    - **A new set of clips is a new release**, `lessons-<date>`, never a change to the files of a
      published one; a pull request changes the list (and the map's pictures and lengths if they
      changed). An older release stays, so an older commit can still be deployed. A clips'
      release is a pre-release, so GitHub never shows it as MatPilot's latest release.
      ➡️ A second set the same day takes a letter: `lessons-2026-12-18b` (D5 as the maintainer's),
      and a third takes the next one, `lessons-2026-12-18c` (the Thai names);
      `lessons.test.ts` allows `lessons-<date>` and one letter after it. The script removes a clip's
      file of an earlier list from the folder it fills, so a local build holds the list and nothing
      else.
    - **The build's check 10** (`scripts/verify-export.mjs`): no file over Pages' 25 MiB, every
      unit's picture for the map there, and any clip in `out/lessons/` on the list with its size
      and hash, never in the offline list. A build without the clips passes: CI adds them after.
  - B. The clips in the build, from `public/` in git: what D1 rules out.
  - C. Names with the file's hash, cached for a year: a new clip gets a new name, and the list
    already has the hash. Worth it if the clips are made again often; they are not.

- **D10. Where a clip plays from.** _Recommended: A._ (2026-12-18, after the iPhone, below)
  - **A. Its saved copy; else the host's addresses where they answer range requests; else its
    files fetched whole** (`src/lib/learn/lessons/source.ts`, `useLessonSource`).
    - Whether the host answers ranges is asked once per origin and remembered for the session
      (`sessionStorage`): a request for the video's first two bytes, `206` or not, stopped as soon
      as its status is known so a host that answers `200` does not send the whole file.
    - Fetched whole, the clip's five files (about 10 MB) come one after another with their
      progress ("Getting the clip… 45%"), each checked against its size and SHA-256 on the list,
      and play from `blob:` addresses, on which every browser can jump. A clip fetched whole that
      is then saved is kept from what was fetched, not fetched again.
      ➡️ Since ~19:00 (D5) the source is found per language: fetched whole, the language's clip
      and both captions (6 to 11 MB), and a change of language fetches the other language's clip,
      its progress shown over the clip, then goes on at the same moment. A language fetched whole
      is kept while the player is open, so changing back fetches nothing. Offline, a language not
      saved fails at once, with no request (D8).
    - matpilot.org answers ranges: there a clip streams as before, starting at once.
    - **The CSP gains `media-src 'self' blob:`**: a `blob:` address is the page's own memory, made
      from this site's own files, so no other origin is added; `verify-export.mjs`'s check 4
      allows exactly `blob:` beside `'self'` in `media-src`. Pictures stay `img-src 'self' data:`:
      a saved clip shows its map picture as its still.
  - B. A service worker that answers the clips' range requests from what it fetched: only where a
    worker is in control, and video from a worker's answers is less sure on iPhones.
  - C. A custom domain for the dev site (`dev.matpilot.org`, ADR 0032 D6), whose zone answers
    ranges: fixes the dev site, not the previews; it is the maintainer's step in the dashboard,
    and still worth doing. ➡️ **Done 2026-12-18** by the maintainer: https://dev.matpilot.org
    serves `dev` and answers ranges (ADR 0032; its `noindex` rule, PR #282).
- **D11. Never a voice without its picture, and a failure that says why.** _Recommended: A._
  - ➡️ **Since 2026-12-18 ~19:00 (D5) trivially true:** the voice is in the picture's file and one
    element plays both. What follows about voices is history; the failure's words and its line
    stay, the line naming the language's clip (`clip th | MediaError 4 … | src blob | …`).
  - **A.** The voices play only while the picture really moves: from its `playing` to its pause,
    its wait for data, its end or an error (`follow.ts`); the voice heard is started inside the
    press (iOS lets a page start sound only there) and waits for the picture.
    - A clip that fails says why: **"This clip needs the internet: it is not saved on this
      device."** only when the browser says it is offline or a fetch failed as a network error;
      anything else **"This clip could not be played on this device."**; both with **Try again**.
      A picture that has not even its length after 20 s counts as failed. ➡️ Since 17:52 the 20 s
      count from a press of Play, not before: iOS loads nothing until then.
    - When the host's addresses fail to play while online, the player tries once more with the
      files fetched whole (D10) before it says so.
    - ➡️ Added 2026-12-18 17:52: under the message, **one technical line says what failed**
      (`diagnose.ts`, "Found on an iPhone, the second time"), also in `console.error`; and a
      voice's or captions' failure no longer stops the picture: it plays on, with a line saying
      which part failed.
  - B. Play the voices from the press and leave them: what the iPhone showed, a voice over a
    still picture, and a message that blamed the internet.

- **D12. A language with captions only.** _Proposed 2027-01-02. Recommended: A._ The site speaks
  Spanish ([ADR 0061](0061-spanish.md)) and the clips do not: a child who reads only Spanish saw an
  English film with English captions.
  - **A. Captions in git, the voice as it is.** The 18 units' clips get Spanish captions, one small
    WebVTT file each, in `public/lesson-captions/` (40 KB together), not in the release. On a page in
    Spanish a clip speaks English and shows the Spanish captions from the start; its dialog says
    "Subtítulos en español. Voz:" before the two language buttons.
    - _In git_, because no native speaker has read them yet: one who does can put a line right with
      an ordinary pull request, and the next build has it. A file of a release cannot be changed so.
    - _The buttons change the voice only_, there. On an English or Thai page they change the whole
      site's language (D5, D2), which is right where the site and the clip speak the same languages;
      from a Spanish page a press would have taken a child's language away. Neither the page nor the
      captions leave Spanish. English and Thai pages are as they were.
    - _Kept on this device (D8)_: a saved clip's files are the release's, as before. The captions are
      the site's own files, so the offline copy ([ADR 0024](0024-offline-app.md)) has all of them,
      checked by their hashes like every file of the site. Without that copy, a page left open still
      has the captions it has shown.
    - _The clips with their words drawn in the picture_ (a page's How to, installing Pybricks) stay
      as they are, and go on saying that they are not in Spanish.
    - The times are the English captions'. They are the Thai ones' too, cue for cue, so the same file
      fits both voices. Where a Spanish line needs more room, a cue is cut in two at a pause of the
      voice. How they are written: [docs/translation/spanish.md](../translation/spanish.md), "The
      clips' captions".
    - _When a clip is made again_, its Spanish captions are old and nobody would see it. So
      `src/lib/learn/lessons/captions-from.json` keeps, for each file, the SHA-256 of the English
      captions it was made from, and `captions.test.ts` compares it with `clips.json`. It fails until
      the Spanish is put right, naming the clip and saying what to do, as the levels' Thai and Spanish
      do when their English changes. Mending a Spanish line changes nothing there.
    - `lessons.ts` holds it: `CAPTIONS_ONLY`, beside `CLIP_LOCALES`. Another language is a word on
      that list, its 18 files and their hashes; `captions.test.ts` fails until they are all there and can be read in
      their time.
  - B. In the next release, with the others. One place for all captions, and nobody but the
    maintainer could mend a line.
  - C. Wait for a Spanish voice. The voice is a film's work; the words are needed for it anyway.

## Found on an iPhone (2026-12-18 15:38)

The maintainer tried the dev site (https://dev.matpilot.pages.dev, which answers no range
requests: "Found on the first preview") in Safari on an iPhone, on 4G, and sent a screenshot:

- **the clip's picture did not play; only the narration played;**
- the player said "โหลดคลิปไม่ได้ คลิปต้องใช้อินเทอร์เน็ต เพราะไม่ได้เก็บไว้ในเครื่องนี้" (the clip could
  not be loaded; clips need the internet) although the phone was online;
- the time stayed at 0:00 / 2:38, with Play shown.

That is what Apple documents (video needs range requests on iOS) and what D10 answers: on a host
without ranges the clip is fetched whole and played from `blob:` addresses. D11 answers the voice
without its picture and the message. **Not yet tried on an iPhone** after the change: the e2e checks
run in Chrome; Playwright's WebKit build was tried too (below, "As built"), which is not iOS Safari.
➡️ Tried again at 17:52 and 18:58 (the next two sections), and, after D5 as the maintainer's, at
~20:50: smooth ("Verified on hardware").

## Found on an iPhone, the second time (2026-12-18 17:52)

The maintainer tried the dev site again after #276, in Safari on an iPhone, on Wi-Fi, and sent a
12-second screen recording. A clip saved on the phone, and the same clip fetched whole after it
was removed, both ended within a second or two in "This clip could not be played on this
device", with Try again; once, the host's stream showed a black picture at 0:00 with Pause before
the whole files were fetched (9 %) and failed again. The files are ordinary H.264 High at 4.0,
1080p30, which iPhones play, and every file's type was set. Nothing on the screen said why.

Changed for it, without a device to try them on (`fix/lesson-clips-ios`):

- **Diagnostics** (D11 as changed, `src/lib/learn/lessons/diagnose.ts`): under the message, one small
  English line a screenshot carries, selected whole with one tap, and the same in
  `console.error`: the part that failed (picture, voice en or th, captions en or th, or the source),
  the `MediaError` code and message, whether its address was the host's or a `blob:` one,
  `readyState` and `networkState`, the last `play()` the browser rejected, where the clip came
  from, whether the host answers ranges, and the browser (`iOS 26.1 Safari`). Up to three lines,
  kept across Try again, newest first.
- **One voice at a time** (D5 as changed again, above).
- **Before Play, nothing is a failure:** iOS loads nothing until `play()`, so the 20-second limit
  counts from a press of Play (or the start as it opens), not from the player's opening.
- **A voice or captions that fail do not stop the picture:** it plays on, with captions, and a
  line under it says which part failed and why. Only the picture's failure stops the clip.
- **Captions as cues:** read as text (from memory, or from the host) and given to the video with
  `addTextTrack` and `VTTCue` (`vtt.ts`), never loaded by `<track>` from a `blob:` address.
- **Blobs in the page's memory:** a saved clip's files are read from Cache Storage into memory
  (`arrayBuffer`) before their `blob:` addresses are made, and a clip fetched whole is one
  in-memory blob per file: WebKit is known to refuse media from file-backed blobs. A file that
  does not match says its bytes and the HTTP status ("u05-functions.mp4: 8000 of 5907300 bytes
  (HTTP 200)").

**The next screenshot** from the iPhone, if it still fails, names the cause. If it shows the
picture failing from a `blob:` address with a `MediaError` (4, format), the last resort below is
the way.

**The last resort, described and not built** (it needs new files): a "Play in the phone's own
player" button needs one file per language with the voice in it, played by a plain
`<video controls playsinline>`. The files we have cannot do it: the picture has no sound, and a
plain player plays one file. Per-language clips would add 135.2 MB per language (270.3 MB for
both) to the release and Pages, the largest 11.1 MB (under 25 MiB); `scripts/lesson-clips.mjs`
and the list would take them as they are, with a new release. ➡️ **Made 2026-12-18 ~19:00** (D5,
the maintainer's): 136.4 MB and 136.3 MB as made, the largest 11.2 MB, played by the site's own
player rather than a second one.

## Found on an iPhone, the third time (2026-12-18 18:58)

The maintainer tried the dev site again after #277 (a screen recording): **the picture now
plays** (0:41 to 0:51 shown, English then Thai captions, the language buttons working), but "the
voice stutters so much it is choppy all the way". A spectrogram of the recording's sound shows
short dropouts about six times a second (every ~160 ms) through all 12 seconds, in both
languages: the corrections that kept the voice element in step with the picture (`follow.ts`'s
jumps and changes of speed) on iOS, not the decoding of the sound.

The maintainer's decision (translated): "use one long clip, one file, rather than pieces; if
Cloudflare cannot do it, find storage elsewhere." Pages can (above), so the clips stay on Pages
from a release. Built the same evening as D5, the maintainer's (`feat/lesson-clips-one-file`):
one file per language, made without re-encoding, the release `lessons-2026-12-18b`, one element,
the follower removed. **Not yet tried on an iPhone** after the change. ➡️ Tried at ~20:50: smooth
("Verified on hardware").

## What does not change

- **The CSP** (`src/lib/csp.ts`), its header (`docker/security-headers.conf`) and `_headers`'s
  rules: the clips are this site's own files. No new origin, no new header rule. ➡️ **Changed
  2026-12-18 by D10:** `media-src 'self' blob:`, for the clips the page holds in memory; still no
  new origin.
- **The offline copy's files**, apart from the 18 small pictures, and the service worker's rules
  for every other request.
- **The course**: its levels, their counts, Start and Carry on, certificates, the README.
- **YouTube** ([ADR 0034](0034-links-to-our-own-videos.md)): the site plays its own copy of the
  clips and links to none on YouTube.

## Found on the first preview (2026-12-18)

- **Pages sends the clips' types itself**, by their extensions, with no `_headers` rule:
  `video/mp4`, `audio/mp4`, `text/vtt; charset=utf-8` and `image/jpeg`, each with the site's
  headers and `Cache-Control: no-cache` (checked with `curl -I` on the pull request's preview).
- **Range requests: only through matpilot.org.** A request for part of a file
  (`Range: bytes=1000-1999`) gets `206` and that part from matpilot.org, which goes through
  Cloudflare's zone (checked on the site's own `vendor/rapier/rapier.js` and the building guide's
  PDF, the clips not being there yet). The project's own `*.pages.dev` addresses, the dev site and
  every pull request's preview, answer the same request with `200` and the whole file.
  - **There, Chrome plays a clip but cannot move it**: its `seekable` stays `[0, 0]` even with the
    whole file loaded, so a jump goes back to the start. The first build's e2e run on the preview
    failed on that: a voice moved to the picture's moment after a change of language started from
    0, and the slider sent the clip back to its start.
  - **So the player was changed** (D5 as changed): every language's voice plays from the start
    beside the picture, a change of language only changes which one is muted, a voice is never
    asked to jump where the browser cannot move it (it catches up by its speed instead), and the
    slider is greyed where the clip cannot move, with a title saying it plays from its start.
    On matpilot.org, where ranges work, the slider works.
  - **Safari on iPhone and iPad** is documented to need range requests for video ("HTTP servers
    hosting media files for iOS must support byte-range requests", Apple's Safari Web Content
    Guide, Configuring Your Server); that has not been tried on a device. So a clip may not play
    at all on an iPhone on the dev site or a preview, and should on matpilot.org. Open point 7.

## Open, for the maintainer

1. **Accept D3 to D9, or change them**, after trying the preview. ➡️ **Accepted as built**, with D10
   and D11 and the maintainer's D5 and D8, on 2026-12-18 (~21:00).
2. **Keeping a clip for offline** (D8 B, ADR 0032's way A): a "Keep for offline" button per clip.
   Recommended later, if a club or a school without good internet asks for it. ➡️ **Asked for by
   the maintainer the same day and built** (D8, the maintainer's): saved by the page, not the
   service worker.
3. **Remembering "captions off"** between clips, in this browser. Today each clip opens with
   captions on.
4. **The clip on the unit's first level too**, as a "Watch the lesson" link beside the level's
   goal, for a child who opens a level straight from a link.
5. **Clips for the Projects** ([ADR 0033](0033-projects-in-learn.md)): their videos are on YouTube
   (over 25 MiB, ADR 0032 D5). A short clip per project could join this list later.
6. **The release is public.** Anyone can download its files from GitHub, as anyone can from the
   site. That is how D1 was chosen; it is said here so it is known.
7. **An iPhone or iPad on the dev site** (above, "Found on the first preview"): try a clip on one.
   ➡️ Tried by the maintainer at 15:38: no picture ("Found on an iPhone"); D10 and D11 answer it,
   to be tried again on the iPhone.
   If it does not play there, it can be tried on matpilot.org once `dev` is merged, or the dev site
   can be given an address of the domain, `dev.matpilot.org`, which ADR 0032 D6 leaves as a later
   step in Cloudflare's dashboard and which goes through the zone that answers ranges.
   ➡️ `dev.matpilot.org` was set up the same day (D10 C, ADR 0032).
   ➡️ Tried again at 17:52 (no picture; the diagnostics line added) and at 18:58: **the picture
   plays since #277**, the voice stuttered, which D5 as the maintainer's (~19:00) answers. To be
   tried once more on the iPhone. ➡️ **Tried at ~20:50 on the dev site: smooth, no stutter**
   ("Verified on hardware"). Left open: the stream path (matpilot.org, which answers ranges) on
   an iPhone, to try once the clips are live there. ➡️ Live there since 2026-12-18 (PR #280); the
   try is not recorded yet.

## Steps

1. This ADR and the build, in one pull request to `dev`. ➡️ **Built 2026-12-18**, PR #274 (as below).
2. The release `lessons-2026-12-18` on `lumduan/matpilot`, not marked as the latest, with the 108
   files. ➡️ **Published 2026-12-18**, as a pre-release: GitHub marked it "Latest" while it was the
   repository's only full release, even when told not to (`make_latest: false`), and a pre-release
   is never "Latest". Its files download as any release's do.
3. The maintainer tries the pull request's preview and the dev site, then accepts or changes D3 to
   D9. ➡️ **Done 2026-12-18 (~21:00):** accepted as built (the Status; PR #279).
4. VM 103's preview image: in its checkout, before `docker compose up --build preview`,
   `docker compose run --rm dev node scripts/lesson-clips.mjs` puts the clips in
   `public/lessons/`, which the build copies into the image (nginx's `location /lessons/` gives
   `.vtt`, `.mp4` and `.jpg` their types; `.m4a` went with D5 as the maintainer's).
5. ➡️ The release `lessons-2026-12-18b` (D5, the maintainer's), a pre-release, not "Latest":
   **published 2026-12-18 ~19:10** with the 90 files: 36 clips with their voices, 36 captions, 18
   stills. `clips.json` points at it; `lessons-2026-12-18` is left as it was.
6. ➡️ The release `lessons-2026-12-18c` ("The Thai names", below), a pre-release, not "Latest":
   **published 2026-12-18 (night)** with the 90 files: the 18 new Thai clips, and the English
   clips, captions and stills of `lessons-2026-12-18b` copied unchanged. `clips.json` pointed at it until 7.;
   `lessons-2026-12-18` and `lessons-2026-12-18b` are left as they were.
7. ➡️ The release `lessons-2026-12-24`, a pre-release, not "Latest": **published 2026-12-24** with the
   90 files, 23 of them new: units 0, 3, 4, 9, 10, 13, 14 and 16 show and say the left colour sensor
   on D and the right one on C, as the course has them since #337, and units 1, 13 and 14 have a
   Thai line said again more clearly. The maintainer watched them and approved them that day. The
   stills and the map's pictures name no port and stay. `clips.json` points at it.

### As built (2026-12-18)

- `src/lib/learn/lessons/`: `lessons.ts` (the clips, their files' addresses, `clock`),
  `follow.ts` (the sound beside the picture; ➡️ removed with D5, "As built, the fourth part"),
  `clips.json` (the release's list), and their tests.
- `src/components/learn/LessonClip.tsx` (the tile and the player), `src/hooks/useLessonPlayer.ts`,
  the tile first in each unit's row in `LearnMap.tsx`; the words in `en.ts` and `th.ts`
  (`lesson.*`); two pictures in `Icon.tsx` (captions, full screen); `Dialog.tsx` puts the focus on
  a control marked `data-autofocus` first (the player's Play).
- `public/lesson-thumbs/<key>.webp`, made from each still:
  `ffmpeg -i u01-moves.jpg -vf "scale=-2:250,crop=400:250" -quality 80 u01-moves.webp`.
- `src/lib/offline/files.ts` (`LESSONS_FOLDER`, `isLessonFile`, `keepsOffline`), `sw.ts` (leaves
  `/lessons/` to the browser), `scripts/verify-export.mjs` check 10, `docker/nginx.conf`
  (`location /lessons/`), `.github/workflows/ci.yml` (the deploy job's step), `.gitignore`
  (`public/lessons/`), and `scripts/docs-pictures/serve.py` (answers range requests and gives the
  clips' types, as a static host does).
- The e2e check `scripts/e2e/learn_lessons.py`, and a case in `scripts/e2e/offline.py`: with the
  copy kept, a clip's range request is answered by the host with 206 and nothing of
  `/lessons/` is in the copy's cache; with the server off the map still shows its tiles and the
  player says it needs the internet.
- Results, 2026-12-18: `learn_lessons.py` 53 of 53 on a local build served with ranges, and 52 of
  52 on the pull request's preview, which printed two notes: no range requests there, and the
  slider greyed for it. `offline.py` 33 of 33 on a local build with the clips. CI green.

### As built, the second part (2026-12-18, after the iPhone)

- `src/lib/learn/lessons/source.ts` (the range probe and its session memory, fetching a clip
  whole with its progress and checks, the source chosen, why a clip failed, its `blob:`
  addresses), `saved.ts` (the saved clips: save, save all, stop, remove, remove all, read back,
  in `matpilot-lessons`), and their tests; `follow.ts` (voices only while the picture moves).
- `src/hooks/useLessonSource.ts` (`useLessonSource`, `useSavedLessons`), `useLessonPlayer.ts`
  (the failure and why, a picture that does not load in 20 s), `LessonClip.tsx` (the waiting
  frame with progress or why and Try again, the player, Save for offline / Saved / Remove, the
  tile's mark), `OfflineDialog.tsx` (Lesson clips), `keep.ts` (`clips`), the words in both tables.
- `src/lib/csp.ts`, `docker/security-headers.conf`, `scripts/verify-export.mjs` (`media-src
'self' blob:`).
- `scripts/docs-pictures/serve.py --no-ranges` answers as `*.pages.dev` does;
  `scripts/e2e/learn_lessons.py` checks the clip fetched whole (blob:, jumps), a picture that
  cannot play (its file replaced through DevTools' Fetch: no voice, "could not be played on this
  device", Try again), and the saved clips (Save, the mark, the dialog's count, offline playing in
  both languages, an unsaved clip needing the internet, Remove, Save all and Stop, Remove all,
  Thai).
- iOS lets a page start an element's sound, or unmute it, only inside a press: every language's
  voice is started inside Play's press, and a language button changes the voice heard inside its
  own press (`player.hear`), before the site's language changes. A voice not heard that fails
  stays silent until it is to be heard.
- Results, 2026-12-18 (PR #276): `learn_lessons.py` 78 of 78 on its preview
  (https://feat-lesson-clips-offline.matpilot.pages.dev, no ranges: the clip fetched whole), 78
  of 78 on a local build served without ranges, 79 of 79 with ranges; `offline.py` 34 of 34; CI
  green.
- **Playwright's WebKit** (1.65.1's Linux build, run in the Playwright image already on VM 103
  because its WebKit needs system libraries the host lacks; a container with no sound and no
  GPU), on the preview: it chose the whole files, as it should there, and loaded each file from a
  `blob:` address under the CSP (`loadedmetadata`), but it could not play the 1920 × 1080 H.264
  picture at all, neither from the host's address nor from a `blob:` one (no frame in 15 s, or
  "Media failed to decode"), so the player said "This clip could not be played on this device",
  with no voice, and Try again failed the same way. That shows the source chosen, the CSP and D11's
  failure path in a WebKit engine; it is not iOS Safari, and says nothing about playback on an
  iPhone, which is still to be tried.

### As built, the third part (2026-12-18, after the second iPhone try)

- `src/lib/learn/lessons/diagnose.ts` (the line, the browser from the user agent) and `vtt.ts`
  (captions into cues), with their tests; `follow.ts` (one voice at a time, every rejected
  `play()` noted); `source.ts` (`captionText`, in-memory blobs, sizes and HTTP status in a
  mismatch); `saved.ts` (saved files read into memory); `useLessonPlayer` (the picture's failure
  with its line, a voice's or captions' line without stopping, the limit counted from Play);
  `useLessonSource` (a source failure's line, with the step: saved copy, range probe, whole fetch);
  `LessonClip.tsx` (the lines, the captions as cues).
- `scripts/e2e/learn_lessons.py`: one voice at a time; the line under a failure ("picture |
  MediaError 4 'PipelineStatus::DEMUXER_ERROR_COULD_NOT_OPEN: …' | src host | … | Chrome 160",
  then "source | ClipError 'u05-functions.mp4: 8000 of 5907300 bytes (HTTP 200)' | source whole
  fetch | …"); a voice whose file is junk leaves the picture playing with a "voice en | MediaError
  4 …" line; the page-errors check leaves out the lines it provokes on purpose and what is logged
  while the network is off.
- Results, 2026-12-18 (PR #277): `learn_lessons.py` 79 of 79 on its preview
  (https://fix-lesson-clips-ios.matpilot.pages.dev), 81 of 81 on a local build with ranges, 79 of
  79 without; `offline.py` 34 of 34.
- Playwright's WebKit on the preview, again (not iOS Safari): with one voice at a time the voice
  no longer failed, and the line named the picture: "picture | MediaError 3 'Media failed to
  decode: Failed to send data for decoding' | src blob | readyState 1 | networkState 1 | source
  whole | ranges no | macOS Safari 27.2". That WebKit decodes no H.264 picture at all, from the
  host's address either, so this is its container, not the clip; it shows the line works in a
  WebKit engine.

### As built, the fourth part (2026-12-18, one file per language, D5 as the maintainer's)

- **The files**: the 36 clips muxed from the first release's own files with `ffmpeg -c copy
-movflags +faststart` at `nice -n 19` and `-threads 8` (the TFEX night session was open), each
  checked with ffprobe (one video and one audio stream, within 0.03 s, `moov` before `mdat`), and
  published with the captions and stills as `lessons-2026-12-18b` (Step 5); `clips.json` is its
  list. `scripts/lesson-clips.mjs` takes the new names (`<key>.en.mp4`, `<key>.th.mp4`) and
  removes a clip's file of an earlier list from the folder it fills.
- `src/lib/learn/lessons/clip-element.ts` (the one element: the first clip, a change of language
  inside the press or after its file is found, the moment kept, `blob:` addresses given back), with
  its tests; `lessons.ts` (a file per language); `source.ts` (a clip's files, size and address per
  language, `canMoveTo`); `saved.ts` (saved per language, Also save, Save all in a language, the
  captions another saved language needs kept when a save fails); `diagnose.ts` (`clip en`,
  `clip th`); **`follow.ts` and its tests removed**.
- `useLessonSource` (the source per language, the clip shown kept while another language is
  found, a language fetched whole kept while the player is open, offline and not saved said at
  once); `useLessonPlayer` (one element through `ClipElement`, the load limit from its `play`);
  `LessonClip.tsx` (no `<audio>`; the other language's progress over the clip; Save for offline:
  English / Also save ไทย / Saved: English + ไทย); `OfflineDialog.tsx` (Save all in the site's
  language); the words in both tables; `docker/nginx.conf` and `serve.py` without `.m4a`.
- `scripts/e2e/learn_lessons.py`: one video element and no audio element, its sound decoded; a
  change of language measured from the press (the element's time at the press against where the
  other file went on: its `seeked`), which must be within 0.3 s; the other language fetched whole
  on a host without ranges, and kept; saving one language, Also save, offline the other language's
  message, Remove, Save all in a language, Remove all; captions that fail leave the clip playing.
- Results, 2026-12-18 (PR #278): `learn_lessons.py` 86 of 86 on its preview
  (https://feat-lesson-clips-one-file.matpilot.pages.dev, no ranges: each language fetched whole),
  87 of 87 on a local build with ranges (streamed, the other language put in inside the press), 86
  of 86 without; every change of language went on within 0.003 s of the moment of the press;
  `offline.py` 34 of 34. **Not yet tried on an iPhone.** ➡️ Tried at ~20:50 (next section).

### Verified on hardware (2026-12-18)

- **The maintainer, ~20:50 ICT**, on https://dev.matpilot.pages.dev at `c1b19f8` (PR #278, one file
  per language), on an **iPhone (Safari; iOS version not stated)** and on a **PC (browser not
  stated)**: the clips play, smoothly, with no stutter (their words: "ใช้ได้แล้วนะ ดูบน iphone หรือ pc
  ก็เล่นได้ลื่นไม่ติดขัดแล้ว"). The dev site answers no ranges, so this is the **whole-file path**
  (D10): each language's file fetched whole, checked, and played from `blob:`.
- `learn_lessons.py` against the dev site after the merge: 86 of 86; each change of language went
  on 0.000 to 0.001 s from the moment of the press.
- **Not yet tried on a device:** the stream path, on matpilot.org (which answers ranges), on an
  iPhone. To try once `dev` is merged into `main`; if it fails there, the player falls back to the
  whole-file path, the one verified here. ➡️ `dev` reached `main` on 2026-12-18 (PR #280); no try
  on matpilot.org is recorded here yet.

### The Thai names (2026-12-18, night)

- **The maintainer's report** (~22:40, translated): "fix the Thai voice: unit 0 at 1:36 says
  Pybricks (พายบริก) as พายบรุก; unit 1 at 0:02 says MatPilot (แมทไพลอท) as มายไพลอท."
- **Why:** the Thai voice was given both names in Latin letters and said them its own way,
  differently each time. Heard back, the Thai title line of the 18 units ("เรียนกับ MatPilot บทที่
  N: …") gave "My Pilot", "Copilot", "Math Pilot", "แม็คไพล็อต" and others. Every unit's closing
  line already said the name in Thai letters ("แมตไพลอต ดอท โอ อาร์ จี") and was heard right.
- **What changed:** only the words the Thai voice reads, in the clips' scripts (kept with the
  clips, not in this repository). The title line of all 18 units now says แมตไพลอต. Pybricks is now
  พายบริกส์ in two lines: unit 0's "จากนั้นลง Pybricks ให้ฮับ…" (1:33) and unit 1's
  "…เป็นโค้ด Pybricks…" (1:37). The captions still write MatPilot and Pybricks in Latin letters.
  The picture and the English clips are unchanged.
  - Before choosing, the spelling แมตไพลอต was tried beside แมทไพลอท, with three takes each. Both
    were heard as "Mat-pilot" in all three. แมตไพลอต was kept because the closing lines use it.
- **How:**
  - **Voicing.** The 20 lines were voiced again through Gemini's Batch API, with the same voice and
    style. Each take was checked twice:
    - by the clips' word-for-word transcript;
    - by a sound-by-sound transcript in Thai script. This check hears the two reported takes as
      the maintainer did ("มาย ไพหลอด", "ไพบุกส์").
  - **Retakes.** By the second check, three title lines came out wrong and were voiced again until
    right: unit 1 ("แม็ก", then "มัด"), unit 17 ("แม็บ") and unit 9 (unclear).
  - **Mixing.** Each unit's Thai track was mixed again, at the clip's length. A mix of unchanged
    lines gives the same file byte for byte, and the English tracks came out identical, so nothing
    else in the Thai tracks changed. Each new line sits inside the place of the line it replaces.
  - **Muxing.** Each Thai track was put with the release's picture by `ffmpeg -c copy -movflags
+faststart`, at `nice -n 19`. ffprobe on all 18: one video and one audio stream each, within
    0.03 s of each other, `moov` before `mdat`.
  - **Release.** `lessons-2026-12-18c` (Step 6). Cost: USD 0.034.
- **Results, 2026-12-18 (PR #285).** `learn_lessons.py` passed 86 of 86 on its preview
  (https://fix-lesson-clips-thai-names.matpilot.pages.dev, no ranges, so each language was fetched
  whole). Every change of language went on within 0.001 s of the press.
  - Two earlier runs broke off without a failed check: another agent's e2e Chrome held the same
    DevTools port, 9378. With `E2E_PORT` set to a free port, the run went through.
- **Not yet heard by the maintainer.**

### The clip about installing Pybricks (2026-12-23)

- **The maintainer's ask** (22:20, translated): the clip that shows how to put Pybricks on a hub
  passes; "put it on the home page right away".
- **Where it is:** in "Put Pybricks on your hub" (`PybricksInstall.tsx`), so on the home page and in
  Docs › Get started, above the same steps in words. A wide button with its still and its length
  opens the player of D4 (`ClipDialog` in `src/components/learn/LessonClip.tsx`).
- **It is no unit's clip** (`INSTALL_CLIP` in `lessons.ts`): the map does not show it, and D8's
  saving does not offer it, because the installer it shows needs the internet anyway.
- **Its captions and labels are in the picture**, in each language's own file, so it has no captions
  files and no captions button (`captionsInPicture`).
- **Its files** are in a release of their own, `install-pybricks-2026-12-23`: an entry of
  `clips.json` may name its release, so one clip can be added or replaced without the others.
  The reviewed files were about 43 MB each; the site's are encoded again under Pages' 25 MiB.
- **To keep right:** its screens show Pybricks' installer as it was on 2026-12-23. When the
  installer changes, the steps in words and the clip change together.

### The clips about using a page (2026-12-29)

- **The maintainer's ask** (2026-12-28, translated): "we should have a teaching clip in every menu, to
  make it easy for children". Five clips, each in English and Thai: Learn, Blocks, Mats, and two for
  Robots (measure your own robot; a robot from a LEGO model made in BrickLink Studio). They were
  watched and passed one by one.
- **Where they are** (the maintainer chose this from pictures, 2026-12-29): a "How to" button in the
  top bar of the Learn, Blocks, Robots and Mats pages and of every level, and, on a Robots or Mats
  page with nothing on it yet, a card with the clip's still (`src/components/PageGuide.tsx`). The clip
  about LEGO models has its button beside "Make from a LEGO model…".
- **They are no unit's clips** (`PAGE_GUIDES` in `lessons.ts`), as the one about installing is not:
  their captions are in the picture, and D8's saving does not offer them.
- **Their files** are in a release of their own, `page-guides-2026-12-29`: 15 files, 1280 × 720, under
  Pages' 25 MiB each. The full-size films stay with the maintainer.
- **A sixth, about making your own level** (the maintainer's choice of the next one, 2026-12-29):
  behind How to on the level maker's page, `/learn/make`. It starts at "Make a level" beside Start,
  the short way the maintainer asked for with it ([ADR 0023](0023-make-your-own-level.md)). Its three
  files are in the same release.
- **To keep right:** they show MatPilot's own pages, so a change to what a clip presses or reads means
  that clip is made again, in a new release.
  - The first time, the same day: the home page became picture cards, so Blocks, Mats and the two for
    Robots were filmed again where they open matpilot.org. Those eight files are in
    `page-guides-2026-12-29b`; a file's own `release` in `clips.json` says where it is.
  - The second time, 2026-12-30: the Learn map as picture cards, the coloured pictures in the menu and
    the toolbox, the cards of an empty Robots or Mats page, and the drawn Save and Load windows
    ([ADR 0011](0011-save-load-github.md)). All six were made again, and the one about your own level
    now teaches sharing by its QR code or link, and to look at a link before opening it
    ([ADR 0042](0042-share-a-program-by-link.md) D17), instead of sending a file. Their files are in
    `page-guides-2026-12-30`.
  - The third time, that evening: the Mats page's panel and the Robots page as pictures, a coloured
    picture on every button and the real parts on the blocks ([ADR 0016](0016-robots-and-mats.md)).
    Mats and the two for Robots first, in `page-guides-2026-12-30b`; Blocks, Learn and the level
    maker's in `page-guides-2026-12-31`, with Python's own logo on the Python buttons.
  - The last time that year, the evening of 2026-12-31: the Mats page's three tools stay in sight, so
    Mats was filmed again there; the others end on the pages as they are. What changed of all six is in
    `page-guides-2026-12-31b`.
  - 2027-01-01: the Robots page shows the real motors, wheels and sensors
    ([ADR 0016](0016-robots-and-mats.md), "the Robots page shows the real parts"), so its two clips and the scenes
    of Blocks and Mats that open it were filmed again, with the same words and timing. Those eight files
    are in `page-guides-2027-01-01b`; Learn, the level maker and the stills stay where they were.
- **Smaller files** (the maintainer's yes, 2027-01-01): a clip costs a family on a small data plan real money, and a
  slow line real time. All 50 clips were made again from the same films at 1280 × 720 with
  `-c:v libx264 -preset slow -tune animation -crf 27 -refs 5 -level:v 3.1`, the sound copied bit for bit: 580 MB
  became 346 MB with the stills and captions, a unit's clip 7.6 MB became 3.8 MB. Every 25th picture was compared with the
  clip it was made from: SSIM 0.978 or more on average (1 is the same), never under 0.955. Three releases hold them,
  `lessons-2027-01-01`, `page-guides-2027-01-01` and `install-pybricks-2027-01-01`, with the stills and captions as they were.
  A new clip is made this small from the start.
- **The units' clips, filmed again** (the maintainer's ask, 2027-01-01): since December they showed a map, buttons
  and blocks the pages no longer had: no picture cards, no coloured pictures on the buttons, the hub and the
  sensors as old signs on the blocks. All 18 were filmed again on the site as released that day, with the words they
  had except where a page's had changed, in the same form (D5). In units 8, 12 and 15 the run is shown twice, the
  second time at half speed (Play again), because it ends before the words about it do. Their files are in
  `lessons-2027-01-01b`, made small from the start.
- **A still for each language** (2026-12-30): a page guide's still shows the site, so a Thai child saw
  an English page before pressing play. Each of these clips has two, `guide-<id>.en.jpg` and
  `guide-<id>.th.jpg` (`Lesson.showsSite`). The units' clips and the one about installing keep one:
  their stills have no words.

## Consequences

- A child sees what a unit teaches before its first level, in their language, in about two
  minutes.
- Pages holds 108 more files (about 3,130 of its 20,000) and 174 MB more. Pages uploads only the
  files it does not have, so a deploy after the first uploads no clip again unless one changed.
  ➡️ Since D5 (~19:00): 90 files and 273.7 MB, uploaded once with the first deploy of the change.
- Every deploy downloads 174 MB from the release onto GitHub's runner, which takes seconds there,
  and the deploy job runs one script of the repository's, with no secret in its step. ➡️ 273.7 MB
  since D5.
- The offline copy grows by the 18 small pictures, 107 KB; the clips need the internet, unless
  kept on the device (D8): 9 to 13 MB each, 173 MB for all 18, until removed. ➡️ Since D5, one
  language at a time: 5.9 to 11.2 MB a clip, 136.5 MB for all 18 in English (136.4 MB in Thai),
  twice that for both.
- The clips are public on GitHub as on the site.
