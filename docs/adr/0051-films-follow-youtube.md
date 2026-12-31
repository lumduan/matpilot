# ADR 0051: A film shows on the site when YouTube says it is public

- Status: **Accepted** 2026-12-31, by the maintainer's word for the release that carries it (PR #491),
  the live site built again without being asked each time included. Built as they asked that day: the
  site is to look at YouTube by itself and carry no dates. A first version of 2026-12-30, with a
  calendar in the site and the visitor's clock, was never merged (PR #475).
- Date: 2026-12-31
- Changes:
  - [ADR 0034](0034-links-to-our-own-videos.md) D1: "An id goes on the list … only after the video is
    public or unlisted". A private video that is to become public may be on it too (D1 here);
  - [ADR 0044](0044-video-programs.md) D3: `OUT_EPISODES`, the list edited on the day, is gone (D1
    here); D6: which top bars name the Videos page (D6 here);
  - [ADR 0032](0032-cloudflare-pages.md): a second way a build of `main` starts (D3 here).
- Builds on:
  - `CLAUDE.md`, hard constraints 1 to 3: a static site that asks no other origin anything.

## Context

The series "How It Works, Then Build It" is to come out one film a week. Until now a film showed on
MatPilot only after somebody had changed two lists, opened a pull request and released the site, that
same evening, every week. A page may not ask YouTube (hard constraint 3), and should not: every child's
browser would tell Google that it is here.

A date in the site is a second truth beside YouTube's own, and is wrong the first time a film is moved.
The maintainer does not want one.

## Decisions

**D1. YouTube is asked, and nothing else decides.** An episode is **out** when its video is on the list
(`LISTED_VIDEOS` in `src/lib/videos.ts`) and YouTube says the video is `public` and `processed`. The
only date there is, is the one the maintainer gives the video on YouTube.

- An id may go on the list any day before, while its video is **private**, scheduled or not. **Never
  unlisted**: this repository is public, and "unlisted videos and playlists can be seen and shared by
  anyone with the link" ([YouTube Help][privacy], read 2026-12-30).
- `OUT_EPISODES`, the second list, is gone.

**D2. Not the page asks, but GitHub.** `scripts/videos-public.mjs` asks YouTube's Data API
([`videos.list`][list], `part=status`, up to 50 ids in a question) which of the listed videos are
public. Its thinking and tests are in `src/lib/video-programs/public.ts`.

- **Before each build of `main` and `dev`** (`ci.yml`): the ids go into the build (`VIDEOS_PUBLIC`,
  `next.config.ts`), and the pages link to these videos and no others. The built site says so in a file
  of its own, `/videos-public.json`.
- A build that was told nothing, as on somebody's own computer, links to no video. A pull request's
  build takes what the live site says.

**D3. A timer has the site built again.** `.github/workflows/videos.yml` looks four times an hour. When
YouTube and the live site's own file do not say the same, it starts `ci.yml` on `main`: the same code as
is live, checked and deployed as ever, with the new film in it. It changes nothing in the repository.

- It waits while any build of `main` is on its way, and tries again after an hour when one did not
  help.
- **How late a film shows:** until the next look, and then as long as a build takes, about ten minutes.
  GitHub says a timer "can be delayed during periods of high loads" ([its documentation][schedule]), so
  half an hour is an ordinary wait and an hour a possible one. Whoever comes from YouTube loses
  nothing: a video's description links to pages that are there already.
- A film that is made private or taken away goes from the site in the same way.

**D4. When nobody answers, nothing changes.** No answer is never taken for "no film is out".

- YouTube is asked three times; then a build takes what the live site says; and if that does not answer
  either, a build of `main` stops rather than put a site online without its films.
- Before the timer takes a film off, YouTube has to say so twice, a minute apart.
- Without a key, the timer says so on its page and does nothing. A fault that stays (a key that no
  longer works) is a warning there too, and a failed run, which GitHub sends the maintainer a letter
  about, once or twice a day rather than 96 times.

**D5. The key.** The API takes a key for public data, no sign-in: a repository secret,
`YOUTUBE_API_KEY`, restricted at Google to the YouTube Data API. It is sent in a header, never in an
address, which logs keep, and reaches two steps, neither of them on a pull request. In the wrong hands it
could read what everybody can read, and use up the day's quota: 10,000 units, of which the timer needs
96 ([getting started][quota]: a read "usually costs 1 unit").

**D6. Where "Videos" comes into the top bar.** Measured: a sixth name between Learn and Docs, as ADR
0044 D6 has it, costs the Blocks and Mats pages a whole row of their bar on an ordinary laptop (1280 px
wide, in English), and Learn's on a tablet. It would have happened by itself on the first film's
evening, on the pages with the least room.

- So Videos is the last name, and no other name moves for it. It is in the bar of the home page, Learn,
  the Docs and its own page from 1024 px on, and in every page's menu on a phone.
- The Blocks, Robots and Mats pages keep the bar they have.

## Not taken

- **The visitor's browser asks.** Another origin in the site's policy, and Google told of every visit.
- **A calendar in the site**, and the visitor's clock: the version of 2026-12-30.
- **YouTube's feed or its embedding service, which need no key.** The second also answers for an
  unlisted video, and neither says `public`.
- **A server of our own that asks:** hard constraint 1.
- **"The next film comes on …" on the Videos page.** The maintainer's no of 2026-12-31. The page says
  "The first video is coming soon." until there is one.

## Consequences

- On a film's evening there is nothing to do on the site. The ids of a whole season can go on the list
  in one pull request.
- The live site can change with nobody watching: only to `main` as it is, and only in which films are
  linked.
- **`main` must build at any time.** It is built again on an evening nobody chose.
- GitHub switches a timer off "when no repository activity has occurred in 60 days" ([the same
  page][schedule]). A film would then wait for the next release, or for somebody to press Run workflow.
- The dev site (`dev`) learns of a film with its next push.
- The browser checks hold with whatever is out: "the video is coming" or its link, five pages in the
  top bar or six.

## How it is checked

- `src/lib/video-programs/public.test.ts`: what counts as public, 54 ids, an answer that is none, what
  may pass into the build, when a build is started and when not, what the pages link to, where the key
  goes. `src/components/StudioNav.test.ts`: the top bar with and without Videos.
- `scripts/verify-export.mjs` check 9: a built page links to no video that was not public.
- `scripts/e2e/videos.py`, `learn_projects.py` and `home_cards.py`, on a build with nothing out and on
  one that was told the first film is.

[list]: https://developers.google.com/youtube/v3/docs/videos/list
[quota]: https://developers.google.com/youtube/v3/getting-started
[privacy]: https://support.google.com/youtube/answer/157177
[schedule]: https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule
