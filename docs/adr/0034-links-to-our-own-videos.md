# ADR 0034: Links to MatPilot's own videos on YouTube

- Status: **Accepted** 2026-12-16, with every recommended option (D1 A to D5 A). The maintainer,
  after the mockup: "รับตามที่แนะนำ" (accepted as recommended). Being built with roadmap
  milestone 20 (step 20c): ➡️ steps 1 to 3 built 2026-12-16 (PR #259, "As built", under Steps);
  step 4, the first id, waits for episode 1 to be public (the list is still empty). Proposed the
  same day, for the maintainer to decide D1 to D5. Written on the
  maintainer's accepted plan for the "tech clips" series (2026-12-15), whose decision 4 says:
  "Links to YouTube from MatPilot: yes, MatPilot's own channel only, through a change to ADR 0023
  D16." The code shows that only made levels need that change (below), so this ADR sets the rule
  for every link to our videos, and D5 is the change to ADR 0023 D16. A static mockup of a
  project level's page with the link was made for the maintainer with
  [ADR 0033](0033-projects-in-learn.md) (its "The mockup").
  ➡️ [ADR 0051](0051-films-follow-youtube.md), accepted 2026-12-31, changes D1: a private video may be on
  the list, and the pages link to it once YouTube says it is public.
- Date: 2026-12-16
- Builds on:
  - `CLAUDE.md`, hard constraint 3: no runtime requests to third-party origins;
  - [ADR 0032](0032-cloudflare-pages.md) D5: "Videos over 25 MiB … go on YouTube, MatPilot's
    channel. A link opens them there: no embedded player, so nothing from another origin is
    loaded";
  - [ADR 0023](0023-make-your-own-level.md) D16: a made level's guide links only to MatPilot's
    own pages;
  - [ADR 0033](0033-projects-in-learn.md), proposed and accepted the same day: Projects in Learn,
    whose pages link to their episode;
  - [ADR 0024](0024-offline-app.md): the offline copy and its one service worker;
  - [ADR 0029](0029-languages.md): every word in English and Thai.

## Context

The plan's row for this ADR: "A link from a project to its episode on YouTube. Why: the level
page should say 'watch how the real thing works'. Today: a made level's guide may link only to
MatPilot's own pages (ADR 0023 D16, own-guide.ts). Needs: an ADR 0023 change: MatPilot's own
YouTube links only, opened in a new tab, never embedded, so no request to another origin and no
CSP change."

The videos are MatPilot's own, on its channel, @matpilot-edu. The channel is set "not made for
kids", and its audience is parents, teachers, clubs and learners of about 13 and over. The Learn
course is for children of about 8 to 14.

### What the code does today

- **No YouTube address is anywhere in `src/` today.** ➡️ Since step 1 (2026-12-16), only
  `src/lib/videos.ts` has one; `videos.test.ts` holds it so.
- **Links to other sites are already allowed, as links.** `src/lib/links.ts` lists the pages on
  other sites that MatPilot links to (Pybricks, BrickLink Studio, LDraw, GitHub): "These are links
  a person follows; MatPilot itself never fetches them (CLAUDE.md, hard constraint 3), so they
  need no place in the CSP." The Docs and unit 0's guide open them in a new tab with
  `rel="noopener"` (`src/app/(site)/docs/credits/page.tsx`, `LevelPlayer.tsx`'s guide steps).
- **The policy** (`src/lib/csp.ts`) is `default-src 'self'` with `img-src 'self' data:`, and
  `connect-src` adds only GitHub's API and the AI providers. It has no `frame-src` or
  `child-src`, so a frame falls back to `default-src 'self'`. `default-src` stands in for the
  fetch directives only. Following a link is a navigation, which no directive of this policy
  covers (`form-action 'none'` covers forms).
- **The build's check** (`scripts/verify-export.mjs`, check 2) fails when an exported page loads
  anything from another origin through `script`, `link`, `img`, `iframe`, `source`, `video`,
  `audio`, `embed`, `object`, `track`, `image`, `use` or `base`. Its header says: "Plain links
  (`<a href="https://...">`) are allowed: they are not loaded unless the user clicks."
- **The headers** (`docker/security-headers.conf`, sent by Pages as `out/_headers`) include
  `Referrer-Policy: no-referrer` and `Cross-Origin-Opener-Policy: same-origin`. They are headers,
  not in the pages, so on a static host without `_headers` (ADR 0002: `out/` deploys to any static
  host) a browser's own default would apply.
- **Made levels** (ADR 0023 D16): a guide's step may link only to an address on `GUIDE_PAGES`
  (`src/lib/learn/own-guide.ts`). A file with any other link is refused: "links to a page that is
  not one of MatPilot's" (`own-file.ts`).
- **The offline copy** (ADR 0024): the service worker keeps this site's own files and answers only
  this site's own `GET` requests. It never caches or answers another origin's.

**So, precisely:**

- A plain link to a YouTube video needs **no change to the CSP**, to `verify-export.mjs`'s
  checks 1 to 8, or to `_headers`. It is not a request until the person clicks it, and then it is
  a navigation in a new tab, which the policy does not govern.
- An **embedded player** (`<iframe src="https://www.youtube-nocookie.com/embed/…">`) would be
  blocked by the policy, as frames fall back to `'self'`, and would fail check 2. So would a
  **thumbnail from YouTube** (`https://i.ytimg.com/vi/…`): `img-src` and check 2. "Never
  embedded" and "no pictures from YouTube" are already held by the policy and the build. This ADR
  keeps them so.
- For pages MatPilot writes itself (a project in [ADR 0033](0033-projects-in-learn.md), the
  Docs), a link to a video needs no change to ADR 0023. ADR 0032 D5 already chose links. Only a
  **made** level's guide needs one (D5).

What this ADR adds is "our own channel only", held in code, and how the link is shown to a child.

## Decisions

- **D1. Which videos may be linked.** _Recommended: A._
  - **A. Only MatPilot's own, from one list in the source.**
    - `src/lib/videos.ts` holds `MATPILOT_VIDEOS`: each video's id, the key of its title in
      `en.ts` and `th.ts`, what it is for (a project, or ADR 0030's lesson clips if that ADR
      wants them; ➡️ [ADR 0030](0030-lesson-videos.md), proposed and accepted 2026-12-18,
      plays the site's own copy of each lesson clip and links to none on YouTube), and the date
      it went on the list. Beside it is the channel's own page,
      `https://www.youtube.com/@matpilot-edu`. ➡️ [ADR 0035](0035-supporting-matpilot.md),
      accepted 2026-12-16, links its Support page to this page only (its D10 A), so this ADR
      and check 9 are unchanged: no Join page address is added.
    - One function makes a video's address from an id on the list. Nothing else in `src/` may
      write a YouTube address: a test reads `src/` for `youtube.com`, `youtu.be`,
      `youtube-nocookie.com` and `ytimg.com` outside `videos.ts`, and names any file that does, as
      `src/app/page-imports.test.ts` reads the pages' imports.
    - An id goes on the list in a pull request, and only after the video is public or unlisted:
      a private video's page says it is unavailable.
    - Nothing asks YouTube whether an id is ours: that would be a request to another origin, at
      build time if not at run time, and the build would fail when YouTube does not answer. A
      person checks the list, as the maintainer is the only one who uploads to the channel.
  - B. Any YouTube video, chosen case by case in the code: nothing holds "our own".
  - C. No links: the page names the video in words ("search for MatPilot on YouTube").
- **D2. The address, and how it opens.** _Recommended: A._
  - **A. `https://www.youtube.com/watch?v=<id>`, in a new tab, `rel="noopener noreferrer"`.**
    - No tracking or sharing parameters (no `si=`, no `utm_`): MatPilot tells YouTube nothing
      about who clicked or from which page.
    - `noreferrer` keeps the page's address from YouTube on any host, with or without the
      `Referrer-Policy` header, and it implies `noopener`.
    - The link says it opens a new tab, in words and with an icon (a new SVG in `Icon.tsx`).
  - B. `https://youtu.be/<id>`: shorter, but one more redirect, to the same page.
  - C. The same tab: the child's level and its unsaved run are left behind.
- **D3. Never embedded, and no pictures from YouTube.** _Recommended: A._
  - **A. No player and no YouTube thumbnail, ever. Beside the link, our own picture or none.**
    - The picture is a frame of our own video, made by us as a small `.webp` in
      `public/videos/<id>.webp`, about the size of a level's picture (400 × 250, a few KB). It is
      served with the site and kept in the offline copy.
    - `verify-export.mjs` gains check 9. Every link in the exported pages to `youtube.com` or
      `youtu.be` must be either the channel's page or a watch address of an id on the list, with
      `target="_blank"` and `rel` holding `noopener` and `noreferrer`.
    - The CSP, `connect-src` and checks 1 to 8 stay as they are.
  - B. An embedded player (`youtube-nocookie.com`): it needs `frame-src`, so a new ADR under
    hard constraint 3, and YouTube's player would make requests from MatPilot's page. The plan
    rules it out.
- **D4. Where the link sits, and its words.** _Recommended: A._
  - **A. In a small box headed "For parents and teachers"**, on a project's page and at the foot
    of each project level's words.
    - It says: "Watch how the real thing works", with a play icon; then the video's title and
      "MatPilot's video on YouTube"; and under it, "Opens YouTube in a new tab, outside MatPilot.
      Our YouTube channel is made for teenagers and grown-ups." The Thai is written with
      [docs/translation/thai.md](../translation/thai.md) and read by the maintainer.
    - When the browser says it is offline, the link is greyed, with "Needs the internet". Before
      the video is on the list ([ADR 0033](0033-projects-in-learn.md) D9), it is greyed, with
      "The video is coming". A control is shown greyed, never hidden until it works (the
      maintainer's rule).
    - Why a box for grown-ups: the link leaves MatPilot for a site with its own cookies,
      suggested videos and, at times, advertising, which MatPilot does not control. The channel is
      not made for young children, and the course is. The box says so without stopping an older
      learner.
  - B. A plain link in the level's story, for everyone.
  - C. Only in the Docs' "For grown-ups" page, with the list of videos.
- **D5. Made levels' guides: the change to ADR 0023 D16.** _Recommended: A._
  - **A. A guide's step may also link to one of MatPilot's own videos**, chosen from the same
    list as the pages. `GUIDE_PAGES` gains "Video: <title>" for each video on D1's list, made from
    `MATPILOT_VIDEOS`.
    - A file's link to any other video, or to anything else, is refused, as today. Words from a
      file are never links (ADR 0023 D6).
    - A level file with a video link is **version 7**, so a page from before says it is from a
      newer MatPilot, as ADR 0023 D17 to D19 did.
    - A step's video link opens as D2 and D3 say, and is greyed offline as D4 says.

    A teacher or a club can then make a level of their own around an episode.

  - B. No change: a made level links only to MatPilot's pages. A teacher links to the project's
    page, which has the video. This is enough for the pilot, as the project's levels are not made
    levels ([ADR 0033](0033-projects-in-learn.md)).

## What does not change

- **The CSP** (`src/lib/csp.ts`), its header (`docker/security-headers.conf`, `out/_headers`),
  and `verify-export.mjs`'s checks 1 to 8. Hard constraint 3 stays as written: a link is not a
  request until a person follows it, and MatPilot itself fetches nothing from YouTube.
- **The offline copy** (ADR 0024). The service worker never caches or answers another origin, so
  it never touches YouTube, and the videos are not kept for offline. Our own small pictures (D3)
  are site files and come with the copy. "Keeping a video for offline" stays the open question
  that ADR 0032 left to ADR 0030. ➡️ ADR 0030 (proposed 2026-12-18) keeps it open, as its open
  point 2. ➡️ Built the same day for the lesson clips (ADR 0030 D8, the maintainer's, accepted
  2026-12-18): a clip is kept on the device on request, saved by the page, not the service worker.
  The videos on YouTube are still not kept.
- **The privacy words** in the Docs ("sends your work nowhere except to GitHub … and to the AI
  company an adult chose"): a link sends nothing.

## Steps

| Step | What                                                                                                                                                                                                                      | Size  |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----- |
| 1    | `src/lib/videos.ts` and its tests (D1, D2): the list, the address, ids of 11 letters, digits, `-` or `_`, each once, and no YouTube address elsewhere in `src/`; a pointer to it in `CLAUDE.md` beside `src/lib/links.ts` | small |
| 2    | `VideoLink` (D2 to D4): the box, the icon, offline and "coming" greyed, both languages; `verify-export.mjs` check 9 (D3)                                                                                                  | small |
| 3    | Made levels (D5, if A): `GUIDE_PAGES` with the videos, file version 7, `own-guide.test.ts` and `own-file.test.ts`                                                                                                         | small |
| 4    | The first id, when the pilot's video is public ([ADR 0033](0033-projects-in-learn.md) step 20c)                                                                                                                           | small |

### As built (steps 1 to 3, 2026-12-16)

- **`src/lib/videos.ts`** (D1, D2): `MATPILOT_VIDEOS`, empty, as episode 1 is not public yet;
  `CHANNEL_URL`, the channel's page; `videoHref`, the one function that makes a watch address,
  and only from an id on the list; `videoAt` and `projectVideo`, to find a video from its
  address or its project; `VIDEO_LINK`, `target="_blank"` and `rel="noopener noreferrer"`;
  `videoLinkState`, coming, offline or ready. It imports nothing at run time, so
  `scripts/verify-export.mjs` reads it as it is. `videos.test.ts`: ids of 11 letters, digits,
  `-` or `_`, each once, each with its title's key in `en.ts` and a project; the address only
  from the list, with nothing added; and no YouTube address anywhere else in `src/` (it names
  the files that have one).
- **`VideoLink.tsx`** (D2 to D4): "Watch how the real thing works" with the play icon, the video's
  title (the project's `video` words until the video is listed) and "MatPilot's video on
  YouTube", then "Opens YouTube in a new tab, outside MatPilot. Our YouTube channel is made for
  teenagers and grown-ups." Greyed with "The video is coming" while the project's video is not
  on the list, and with "Needs the internet" while the browser is offline (the offline client's
  `online`); a link, with the new `newTab` icon in `Icon.tsx` and "opens a new tab" for screen
  readers, only when it can be followed. On the project's page it sits in its "For parents and
  teachers" part (ADR 0033 D8); at the foot of each project level's words it is a small box with
  that heading. No picture beside it yet: D3's frame of our own video comes with the video.
- **Check 9** in `verify-export.mjs` (D3), through `youTubeLinkProblems` in `videos.ts`, tested
  with good and bad links; it also failed a page made to link to an unlisted id. The CSP,
  `_headers` and checks 1 to 8 are unchanged.
- **Made levels** (D5): `GUIDE_PAGES` gains "Video: <title>" for each video on the list; a level
  file with a step linking to one is version 7 (`LEVEL_FILE_VERSION` 7), and a link to any other
  video is refused as before. A step's video link opens as D2 says and is greyed offline
  (`GuideVideoLink`). `own-video.test.ts` puts one video on the list to test it, as the real
  list is empty. ADR 0023 D16 points here.

## Consequences

- A viewer moves from the video to MatPilot by the description's link, and back to the video from
  the project's page, without MatPilot loading anything from YouTube.
- Only the maintainer's channel can be linked. A wrong id is caught in review, not by the build:
  the build cannot ask YouTube.
- Each new video is one line in the list and one title in `en.ts` and `th.ts`.
- Opening YouTube is the person's own step, in a new tab, under YouTube's terms and cookies,
  which the box for parents and teachers says.
