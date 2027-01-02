# ADR 0032: Serve matpilot.org from Cloudflare Pages

- Status: **Accepted** 2026-12-15. The maintainer chose this way on 2026-12-15 (way B of their
  project review's H2), read it before anything changed, and accepted it ("อ่านแล้ว ok", "read
  it, OK") the same day. The questions under "Open, for the maintainer" stay open for ADR 0030.
  ➡️ [ADR 0030](0030-lesson-videos.md), proposed and accepted 2026-12-18, keeps them open (its D8 B and open
  point 2).
  ➡️ Its open point 2 was then built the same day for the lesson clips: a clip is kept on the
  device on request, by the page, not the service worker (ADR 0030 D8, the maintainer's). For the
  long videos on YouTube the question stays open.
  ➡️ **Switched 2026-12-15, 21:30 ICT:** matpilot.org is served by Pages (D4 step 2). The move was
  finished on 2026-12-22, when the tunnel's hostname was deleted (D4 step 4).
  ➡️ **Amended 2026-12-17, D6:** a dev site, https://dev.matpilot.pages.dev, comes before
  production; the maintainer chose it ("เอาแบบนี้", "this way"), and no dev site by IP.
- Date: 2026-12-15
- Builds on:
  - [ADR 0002](0002-static-export-no-server-features.md): the site is a static export that must
    deploy to any static host unchanged;
  - [ADR 0005](0005-containerised-toolchain.md): the toolchain in Docker, and CI;
  - [ADR 0024](0024-offline-app.md): the offline copy, which keeps the site's files by their
    hashes;
  - [ADR 0030](0030-lesson-videos.md) (lesson clips on the Learn map; ➡️ written, proposed and
    accepted 2026-12-18, not on a branch of its own as first planned): the lesson clips on the site;
  - the security review of 2026-12 ([security-review-2026-12.md](../security-review-2026-12.md)):
    the CSP sent as a header, which also holds the Web Workers.

## Context

**Today** (2026-12-15, before the switch; ➡️ since 21:30 that day Pages serves matpilot.org, D4).
matpilot.org is the `preview` service of `compose.yaml`: nginx in a container on the
maintainer's home server (VM 103), reached through Cloudflare. The project review of 2026-12-14
(item H2) found:

- `restart: 'no'`: after any restart of VM 103 or of Docker (the planned driver and kernel windows
  included), the site stays down until someone starts it. A power cut or a home internet outage
  takes it down too.
- A deploy builds the image on the server, lint and tests included, for 10 to 13 minutes, and
  replaces the one tag `matpilot-preview:local`, so going back means building an older commit
  again.
- Every request for a page goes to the home server (`cf-cache-status: DYNAMIC`).

**The site is already a static folder.** `out/`, as deployed on 2026-12-15 (image
`d06b157f5ce6`), holds 3,021 files, 48.7 MB in all; the largest is `vendor/rapier/rapier.js`,
4.4 MB. nginx adds only headers and the path rule:

- the security headers (`docker/security-headers.conf`, kept equal to `src/lib/csp.ts` by
  `src/lib/csp.test.ts`): the CSP, which as a header also holds the Web Workers, nosniff,
  `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy` and `Cross-Origin-Opener-Policy`;
- `Cache-Control: no-cache` on pages, and `public, max-age=31536000, immutable` on
  `/_next/static/`;
- `application/manifest+json` for `/manifest.webmanifest`;
- `try_files $uri $uri.html $uri/ =404`, with `404.html`.

**The maintainer's words**, 2026-12-15, on way B: "ย้ายเว็บไปไว้ที่ Cloudflare Pages แล้วจะไม่ขึ้นกับ
เครื่องที่บ้าน // ผมเห็นด้วยกับข้อนี้เต็มที่เพราะเป็นประโยชน์กับผู้ใช้งานด้วย" ("move the site to
Cloudflare Pages so it does not depend on the machine at home: I fully agree, because it helps the
users too"). On the questions put to them: go with B; a preview link for every pull request,
"ต้องการ" ("wanted"); lesson videos served by Pages, not kept in git, not in the offline copy by
default, and long videos on YouTube.

**Cloudflare Pages' limits**, read on 2026-12-15 from
[Pages limits](https://developers.cloudflare.com/pages/platform/limits/) (Free plan):

| Limit                  | Free plan                                                         | MatPilot today |
| ---------------------- | ----------------------------------------------------------------- | -------------- |
| Files per site         | 20,000                                                            | 3,021 (15%)    |
| Size of one file       | 25 MiB                                                            | 4.4 MB at most |
| Size of the whole site | none stated                                                       | 48.7 MB        |
| Bandwidth, requests    | none stated for static files                                      |                |
| `_headers` rules       | 100, each line up to 2,000 characters                             | about 5 needed |
| Builds by Cloudflare   | 500 a month, 20 minutes each                                      | not used (D2)  |
| Deployments kept       | the 100 most recent and the one in production; older ones 30 days |                |

Cloudflare's Workers with static assets would serve the same folder the same way
([its comparison with Pages](https://developers.cloudflare.com/workers/static-assets/migration-guides/migrate-from-pages/));
Pages is chosen because it takes a folder as it is, with a preview link per branch and a rollback
button. Moving to Workers later would change only the deploy step.

## Decision

### D1. The host: Cloudflare Pages, static files only

One Pages project, `matpilot`, its production branch `main`, its custom domain matpilot.org.

- **Files only.** No Pages Functions: they are a server, which hard constraint 1 rules out.
- **No Web Analytics** on the project: constraint 3, nothing sent to anyone. The CSP would block
  Cloudflare's beacon anyway, as it did on 2026-11-10.
- **No build by Cloudflare.** The folder CI has built and checked is uploaded as it is (D2).
- HSTS and Always Use HTTPS stay where the maintainer set them on 2026-12-15, at Cloudflare's
  zone. Pages is HTTPS only.

### D2. Deploying: CI uploads what it has checked

A deploy job joins `.github/workflows/ci.yml`. After the existing job's lint, typecheck, test,
build and `verify-export`, it uploads `out/` with `wrangler pages deploy`
([Direct Upload with CI](https://developers.cloudflare.com/pages/how-to/use-direct-upload-with-continuous-integration/)).
➡️ As built (step 4): Cloudflare's CLI, `wrangler`, at a pinned version run by `npx`, in a job of
its own that runs none of the repository's code. The other actions stay pinned by commit. It
creates the Pages project on its first run. ➡️ Since 2027-01-02 it is installed from a lockfile of its
own (`scripts/deploy/`), which pins every package it brings by its hash, in a step that has no secret
and runs none of their install scripts.

- **A merge to `main` goes live**, about a minute or two after CI is green. Nothing is built on
  VM 103. ➡️ Since D6 (2026-12-17), changes reach `main` only from `dev`, on the maintainer's OK.
- **Every pull request from a branch of this repository gets a preview link** of its own, posted
  on the pull request, to try a change on a phone before it is merged. Pull requests from forks
  get no secrets and so no preview.
- **Nothing deploys when a check fails.**
- **Going back takes seconds:** in Cloudflare's dashboard, the project's Deployments, an earlier
  one, Rollback.
- **The maintainer's part, once:**
  1. an API token with only Account › Cloudflare Pages › Edit;
  2. the token and the account ID as the repository's secrets `CLOUDFLARE_API_TOKEN` and
     `CLOUDFLARE_ACCOUNT_ID`.

  The token never goes in a chat, a log or the repository.

A preview link is another origin (`<name>.matpilot.pages.dev`): its stars, programs and offline
copy are its own. That is what a test copy should be.

### D3. The headers, from the same source

The build writes `out/_headers` from `src/lib/csp.ts`, as `docker/security-headers.conf` is kept
today. ➡️ As built (step 2): from `docker/security-headers.conf` itself, which
`src/lib/csp.test.ts` already keeps equal to `csp.ts`, so a header changes in one file only
(`src/lib/hosting/headers.ts`, `scripts/pages-headers.mjs`). It carries:

- every header nginx sends;
- `no-cache` on pages and `immutable` on `/_next/static/*`;
- the manifest's type. ➡️ Not set: Cloudflare's documentation does not say a `_headers` rule may
  set `Content-Type`, and Pages is expected to send the right type itself. The e2e checks on the
  first preview look at it.
- ➡️ Since 2026-12-23, `Content-Type: text/plain; charset=utf-8` on the LDraw part files and
  colours (`/vendor/ldraw/library/*`, `/vendor/ldraw/LDConfig.ldr`; `LDRAW_TEXT_PATHS` in
  `headers.ts`). Pages does not know `.dat` and `.ldr` and sent them as
  `application/octet-stream`, which Cloudflare does not compress. Its documentation now says that
  "headers defined in the `_headers` file override what Cloudflare ordinarily sends", and on the
  pull request's preview `45601.dat` came as text, 534 bytes for its 1,506. Every other
  header is as before, `nosniff` among them; nginx sends the same type.

The file is left out of the offline copy, since Pages never serves it. A unit test keeps `_headers` equal to the policy, and `scripts/verify-export.mjs` refuses a build
without it. Pages serves `/learn` from `learn.html` as nginx's `try_files` does, and `404.html`
for a page that is not there. The e2e checks run against the preview link before the switch (D4).

### D4. Switching over without losing anything

1. Deploy to `matpilot.pages.dev`, and run the e2e checks against it: `language.py`,
   `learn_start_keep.py`, `learn_run_controls.py`, `offline.py`, `block_help_place.py` and the
   rest. ➡️ Done 2026-12-15 (production deployment of `55c735c`, 3,020 files). The headers matched
   matpilot.org's, CSP included, and the routes answered as nginx's do, with one difference: Pages
   answers a page's own file, `/learn.html`, with a 308 to `/learn` (201 of the offline list's
   files). The service worker's saving refused redirects, so Keep on this device would never have
   finished. It now follows a redirect within the site ([ADR 0024](0024-offline-app.md) D3), and
   `offline.py` runs with `E2E_LIKE_PAGES=1` to check it.
2. The maintainer adds matpilot.org as the project's custom domain in Cloudflare's dashboard. It
   takes the place of the record that sends the site to VM 103.
   ➡️ **Done 2026-12-15.** The maintainer added the domain at about 21:30 ICT (Asia/Bangkok, UTC+7).
   Pages answered for it at once, while the dashboard still said Verifying: VM 103's last request
   through the tunnel came at 21:30:22, and from 21:31 `/learn.html` answered with Pages' 308.
   The maintainer then changed the apex record from the tunnel to `CNAME matpilot.pages.dev`,
   proxied, and the domain became Active. The zone's Email Routing records (MX, SPF, DKIM) were
   left as they were. The old record is kept with the maintainer, as the way back.
3. The site's origin stays `https://matpilot.org`. A child's stars, programs, robots and mats
   stay in their browser, untouched. A device with the offline copy finds the same files by the
   same hashes, so nothing is fetched again. ➡️ **Corrected 2026-12-15: not the same hashes.**
   Next.js gives every build a new build id, and VM 103's checkout had the LDraw library's `.dat`
   files with CRLF line ends (git keeps them with LF, and `git status` is clean), so only 605 of
   the 3,018 files are byte for byte the same. A device with the offline copy therefore finds a
   new version once, as after any deploy, and saves it. Nothing a child made is touched.
4. VM 103's `preview` keeps running for a week as the way back (point the record at it again):
   ➡️ until 2026-12-22.
   After that it is the test copy on the home network only (192.168.1.13:3301), or it stops.
   Review item H2's way A (a restart policy and a health check) then matters only for that copy.
   ➡️ **Done 2026-12-22, 14:36 ICT, by the maintainer in the dashboard:** the tunnel no longer has
   the `matpilot.org` hostname, nor a second one that also led to VM 103's copy, whose DNS record
   went with it. Checked from the home server afterwards: the tunnel's other hostnames are
   unchanged, the second name no longer resolves, and matpilot.org answers with the build Pages
   deployed, not VM 103's. VM 103's `preview` stays, as the maintainer chose the same day, on the
   home network only (http://192.168.1.13:3301): the test copy, and the one the lesson clips are
   recorded from. **The way back to VM 103 is over**; a bad deploy is taken back by Pages' own
   rollback, or a revert merged to `main`. The list as it was written, kept as history:

   ~~Waiting for the maintainer's dashboard step~~ (written 2026-12-21; nothing was changed by
   an agent). On or after 2026-12-22:
   1. Cloudflare Zero Trust › Networks › Tunnels › the tunnel to VM 103 › Public hostnames:
      delete the `matpilot.org` hostname. Keep the tunnel, and `cloudflared` on the Proxmox host,
      if they carry any other hostname.
   2. DNS needs no change: the apex is `CNAME matpilot.pages.dev` since 2026-12-15, and the Email
      Routing rows (MX, SPF, DKIM) stay as they are.
   3. The way back in the NAS note `cloudflare/ROLLBACK.md` stops working at step 1; mark it so.
      From then on the way back from a bad deploy is Pages' own rollback (a deployment's
      "Rollback to this deployment"), or a revert merged to `main`.
   4. VM 103's `preview` (`matpilot-preview-1`, http://192.168.1.13:3301): keep it as the home
      network's test copy, or stop it (`docker compose stop preview` in `~/docker/matpilot`).
      It is also the copy the lesson clips are recorded from (D6), so stop it only if that is
      done elsewhere.
   5. Tell an agent which was done, to record it here and in step 6.

### D5. Videos (the maintainer's choices, 2026-12-15)

- **Lesson clips are served by Pages, with the site.** Each file must be under 25 MiB. Today's
  clips are 6 to 8 MB per language for about 2.5 minutes, so 18 units in two languages come to
  about 250 MB.
- **Not in git.** They are kept as assets of a GitHub Release. The deploy job downloads them into
  `out/` before the upload, by a list that carries each file's hash.
- **Not in the offline copy by default.** Otherwise keeping MatPilot on a device would mean
  250 MB more. How a clip is kept for offline is ADR 0030's to decide.
  ➡️ [ADR 0030](0030-lesson-videos.md) (accepted 2026-12-18) builds this as written: the list is
  `src/lib/learn/lessons/clips.json`, the release `lessons-2026-12-18`, the script
  `scripts/lesson-clips.mjs`. Measured, the 18 clips with both voices come to 174 MB, not 250 MB:
  the video is silent and shared by the two languages. Its D8 keeps them out of the offline copy
  for now; a "Keep for offline" button per clip is its open point 2.
  ➡️ Since 2026-12-18 ~19:00 one file per language, the clip with its voice in it (ADR 0030 D5,
  the maintainer's, after an iPhone stuttered on the separate voice): the release
  `lessons-2026-12-18b`, 90 files, 273.7 MB, the largest 11.2 MB, still on Pages; its D8 keeps a
  clip on the device on request, one language at a time.
  ➡️ Since that night, `lessons-2026-12-18c`: the same files with the Thai voice saying MatPilot
  and Pybricks right (ADR 0030, "The Thai names").
  ➡️ Since 2026-12-28 the deploy job keeps a copy of the clips in the workflow's cache (dev and main
  write it, pull requests only read it) and waits up to three minutes when GitHub refuses the
  downloads: that day it refused all 93 files to one machine, and a preview was not deployed. Every
  file is still checked against the list, wherever it came from.
- **Videos over 25 MiB** (the maintainer plans clips of about 10 minutes on technology that fits
  the lessons, such as how a self-driving car works) **go on YouTube**, MatPilot's channel. A
  link opens them there: no embedded player, so nothing from another origin is loaded.

### D6. A dev site before production (the maintainer's choice, 2026-12-17)

The maintainer asked why the site has no dev copy apart from production: until now a merge to
`main` went live at once, so they met a change only after it was on matpilot.org. They chose a dev
site on Cloudflare Pages ("เอาแบบนี้", "this way") over one served by IP from VM 103 ("ไม่ต้องแล้ว",
"not needed").

- **A branch `dev`.** Work is merged into `dev`, not `main`: a pull request's base is `dev`. A push
  to `dev` deploys, as a push to `main` does, to Pages' branch address for it,
  **https://dev.matpilot.pages.dev** (`.github/workflows/ci.yml`, job `deploy`).
- **The maintainer tries it there**, on a phone or a computer, with a real hub.
- **On their OK, `dev` is merged into `main`** by a pull request from `dev` (a merge commit), and
  `main` goes live on matpilot.org as before. Nothing reaches `main` without that OK.
- **Pull requests still get their own preview links**, to try one change by itself.
- **Not by IP.** A plain-HTTP address such as VM 103's `http://192.168.1.13:3301` is not a secure
  context, so Web Bluetooth, Web Serial (the hub by USB) and the service worker (the offline copy,
  installing the app) do not work there; it is also reachable only at home. The dev site has
  HTTPS and works anywhere.
  VM 103's `preview` stays as D4 says (the way back until 2026-12-22), and as the site the lesson
  clips are recorded from.
- `dev` is another origin, like a preview: its stars, programs and offline copy are its own.
- ➡️ **2026-12-18: the dev site also has the address https://dev.matpilot.org**, set up by the
  maintainer in Cloudflare's dashboard (Workers & Pages › matpilot › Custom domains, then the zone's
  CNAME `dev` pointed at `dev.matpilot.pages.dev`, proxied), as Cloudflare documents for a branch
  alias (developers.cloudflare.com/pages/how-to/custom-branch-aliases). Checked the same evening:
  it serves `dev`'s build (the same offline-copy version as dev.matpilot.pages.dev), with the
  security headers, and, going through the zone, it answers range requests (206), which
  *.pages.dev does not: lesson clips stream there as on matpilot.org (ADR 0030, open point 7).
  Pages sends `X-Robots-Tag: noindex` on *.pages.dev by itself but not on a custom domain, so
  `_headers` adds it for dev.matpilot.org only (`src/lib/hosting/headers.ts`, `DEV_SITE_HOST`).
- The Pages project's production branch stays `main`. `dev.matpilot.org` could point at the dev site
  later; that is a step in Cloudflare's dashboard, the maintainer's. ➡️ **Done 2026-12-18** (the
  point above; its `noindex` rule, PR #282).

## Open, for the maintainer

**Keeping a YouTube video for offline, "like the YouTube app".** The maintainer asked for a
button to download a video from YouTube and keep it on the device. MatPilot cannot do that:

- YouTube's terms forbid downloading its content except where YouTube itself offers it
  ([YouTube Terms of Service](https://www.youtube.com/t/terms), Permissions and Restrictions,
  item 1). The YouTube app's offline videos are YouTube's own feature, inside its own app.
- YouTube serves the video files only to its own players. A page on another site cannot fetch
  them.
- It would also be a request to another origin, which hard constraint 3 rules out.

The videos are MatPilot's own, though, so the same result is possible from our own copy. These ways
are suggested for ADR 0030:

- **A, recommended:** YouTube for watching online and sharing. Beside each video, a "Keep for
  offline" button saves MatPilot's own copy, made in parts under 25 MiB and served by Pages. The
  parts are chapters of a few minutes, played one after another. The service worker keeps them,
  as it keeps the site. No new origin and no change to the CSP.
- **B:** the whole file in Cloudflare R2 on `media.matpilot.org`. R2 storage is free up to 10 GB
  a month, and no one pays for viewers' downloads
  ([R2 pricing](https://developers.cloudflare.com/r2/pricing/)). It is another origin, so it needs
  a change to the CSP and an ADR of its own.

➡️ [ADR 0030](0030-lesson-videos.md) (accepted 2026-12-18) is about the lesson clips, which are
under 25 MiB and served by Pages; it takes neither way for them yet (its D8), and keeps way A as its
open point 2. ➡️ Changed the same day: its D8, the maintainer's, keeps a whole clip on the device
on request, saved by the page in a cache of its own, not by the service worker (its open point 2,
built). The long videos on YouTube are still open.

**Linking a made level to a video.** The maintainer's plan is to link a technology clip to special
Learn levels made with Make your own level, then to building the car with SPIKE Prime and
uploading its program to the hub. A made level's guide links only to MatPilot's own pages today
(`src/lib/learn/own-guide.ts`, [ADR 0023](0023-make-your-own-level.md) D16). A link to MatPilot's
YouTube channel would need a change there, and so would a clip kept on the site. ➡️ Accepted
2026-12-16: the levels as Projects in Learn rather than made levels
([ADR 0033](0033-projects-in-learn.md)), and links to MatPilot's own videos, with the change to
D16 for made levels ([ADR 0034](0034-links-to-our-own-videos.md)).

## Consequences

- matpilot.org no longer depends on VM 103, its Docker, the home internet or its power. The
  review's H2 is closed by the switch.
- Pages load faster away from home: Cloudflare keeps every file near the visitor and compresses
  it, which also eases review items P1/P8 (264 LDraw files per level). ➡️ Not so for those files:
  until 2026-12-23 they still went out uncompressed, one by one. Since then they are sent as text
  (D3), and a Learn level reads its robot from one file ([ADR 0022](0022-learn-course.md) D5).
- A merge goes live a minute or two after CI. A mistake is taken back in seconds. Every pull
  request can be tried on a phone first. ➡️ Since D6 (2026-12-17) a merge to `dev` goes to the
  dev site, and `main` goes live only on the maintainer's OK.
- MatPilot depends on Cloudflare a little more: it already gives the domain, its TLS and HSTS, and
  now it serves the files too. The folder still deploys to any static host (ADR 0002), so leaving
  stays possible.
- A Cloudflare token is kept in GitHub's secrets, limited to deploying Pages.
- The CSP header moves from nginx's file to `_headers`, kept equal to `csp.ts` by a test as before.
  ➡️ As built (D3): `_headers` is made from nginx's file, which stays the one source.
- The hard constraints do not change: a static export, no server, no requests to other origins.

## Steps

1. This ADR is read, and accepted or changed, by the maintainer. ➡️ **Accepted 2026-12-15**
   (PR #249).
2. `out/_headers` from `csp.ts`, with its test and `verify-export`'s check. ➡️ **Built
   2026-12-15** (check 8).
3. The maintainer makes the token and the two secrets. ➡️ **Done 2026-12-15:** a token that can
   only edit Pages, which expires on 2027-12-15 (deploys stop then, unless it is renewed).
4. The deploy job: production from `main`, a preview link for each pull request. The e2e checks
   run against a preview. ➡️ **The job is built 2026-12-15.** It deploys nothing until step 3,
   and says so on each run. ➡️ **Deploying since 2026-12-15** (step 3 done).
5. The switch (D4), and the e2e checks on matpilot.org. ➡️ **Done 2026-12-15:**
   on matpilot.org, `language.py` 35 of 35, `learn_start_keep.py` 62 of 62, `learn_run_controls.py` 69 of 69 and `block_help_place.py`
   80 of 80. Keep on this device on the real address saved all 3,020 files in 55 s, and with the
   network off `/learn`, a level, `/blocks`, the Docs and the site's 404 page opened from the copy.
   (`offline.py` needs a server it can switch off, so it ran with `E2E_LIKE_PAGES=1` before the
   switch, D4 step 1.) The headers are those of `matpilot.pages.dev`, plus the zone's HSTS. As
   before the switch, the zone's Browser Cache TTL (4 hours) turns `no-cache` into
   `max-age=14400` for the file types Cloudflare caches by default (`.js`, `.txt`, pictures):
   after a deploy such a file can be up to 4 hours old in a browser. The service worker is
   registered with `updateViaCache: 'none'` and the offline save fetches with `cache: 'no-cache'`,
   so neither is held back. Making the zone respect the files' own headers is a dashboard setting,
   the maintainer's. ➡️ **Done 2026-12-16:** the maintainer set the zone's Browser Cache TTL to
   "Respect Existing Headers". `/sw.js`, the pages and the pictures now answer `no-cache` in the
   browser too, and the hashed `/_next/static/` files keep `max-age=31536000, immutable`. The same
   morning they also made `www.matpilot.org` answer with a 301 to `matpilot.org`, keeping the path
   and the query, through a proxied `www` record and a Redirect Rule. They also published a DMARC
   record that rejects mail claiming to come from the domain
   (`v=DMARC1; p=reject; sp=reject; adkim=s; aspf=s`), because the site sends no mail. All three
   were checked from the home server at 11:36.
6. A week later: the home server's copy becomes the test copy only. `CLAUDE.md`, the README,
   `docs/architecture.md` and the roadmap say where the site lives and how it deploys.
   ➡️ Not yet done as a step on 2026-12-21 (the week ends 2026-12-22).
   ➡️ Checked 2026-12-21: the documents' half is done (the README's "Where the site lives",
   `docs/architecture.md`'s opening, the roadmap's opening and `CLAUDE.md`'s `src/lib/hosting/`
   all say Pages, `main` to matpilot.org and `dev` to the dev site). ~~The home server's half is
   waiting for the maintainer's dashboard step.~~
   ➡️ **Done 2026-12-22:** the home server's half too (D4 step 4).
7. D6, the dev site (2026-12-17):
   - CI deploys a push to `dev` to https://dev.matpilot.pages.dev;
   - the branch `dev` is made from `main`;
   - work's pull requests target `dev`;
   - `dev` goes into `main` on the maintainer's OK.
   - `CLAUDE.md` says so.

   ➡️ **Built 2026-12-17** (PR #268: `.github/workflows/ci.yml`, `CLAUDE.md`, `CONTRIBUTING.md`);
   `dev` has gone into `main` by release pull requests since (the first, PR #271, 2026-12-18).
