# ADR 0051: A film shows on its day by itself

- Status: **Proposed** 2026-12-30, built on a branch as recommended.
- Date: 2026-12-30
- Changes, if accepted:
  - [ADR 0034](0034-links-to-our-own-videos.md) D1: "An id goes on the list … only after the video is
    public or unlisted". A private video that YouTube is set to open may be on it too (D3 here);
  - [ADR 0044](0044-video-programs.md) D3: `OUT_EPISODES`, the list edited on the day, and "The page
    carries no dates" (D1, D4 here); D5: "Each has one of the two, never both" (D1 here); D6: when the
    page may be indexed, and which top bars name it (D7, D8 here).
- Builds on:
  - `CLAUDE.md`, hard constraints 1 to 3: a static site that asks no other origin anything;
  - [ADR 0024](0024-offline-app.md): the offline copy;
  - [ADR 0029](0029-languages.md): every word in English and Thai.

## Context

The series "How It Works, Then Build It" comes out one film a week, on Sundays at 21:00 in Thailand,
with a week off between two seasons. Until now a film showed on MatPilot only after somebody had
changed two lists, opened a pull request and released the site, that same evening, every week. A
static site cannot ask YouTube whether a video is public (ADR 0034 D1), and it does not have to: the
day is known long before.

## Decisions

**D1. A calendar, and the visitor's clock.** `src/lib/video-programs/calendar.ts` has the day of every
episode, season by season, and the hour once: the one place a date is written. An episode is **out**
when both are true:

- its video is on the list of videos (`src/lib/videos.ts`);
- its time in the calendar has come, by the clock of the device that shows the page.

Then its card is on the Videos page, its video is linked there and in its Learn project, and with the
first one come "Videos" in the top bar and its line on the home page (ADR 0044 D6). `OUT_EPISODES` is
gone. A video on the list names its episode, and its project too when it has one: its day is found by
the episode.

A film that is not ready has no id on the list, so a day that passes without it shows nothing: the
calendar alone never puts anything on the site.

- Not taken: asking our own server for the time. The date in its answers would be right where a
  device's clock is wrong, but it costs every page a request, and a page from the offline copy has no
  answer. A clock that is wrong by more than some minutes is rare, and D2 and D3 bear it.
- Not taken: a build that starts by itself every Sunday. It would release whatever is on `main` with
  nobody looking.

**D2. No flash, and nothing to reload.** The pages are built before the day, so a built page cannot
know.

- The build writes down which of the calendar's times had passed (`VIDEO_CLOCK` in `next.config.ts`).
  The built page and its scripts both start from that, so React finds what it expects; then the
  device's clock is read. In the days between a film and the next release its card comes as the page
  starts; after that release it is in the built page.
- What depends on the clock and would be wrong for a moment (the next day; "coming soon", once an
  episode is on the list) keeps its room and is not seen until the clock has been read.
- What was out when the site was built stays out on a device whose clock is behind.
- A page left open changes when the time comes: a timer until the next change, an hour at most, and a
  look when the page is seen again after a computer slept.

**D3. Private until its minute, and ten minutes of room.** The id of a film that is not out may be on
the list only when its video is **private on YouTube and scheduled there for the time in the
calendar**.

- YouTube opens it: "You can use scheduled publishing to schedule a private video to go public at a
  specific time" ([YouTube Help, schedule a publish time][schedule], read 2026-12-30).
- Never unlisted: "Unlisted videos and playlists can be seen and shared by anyone with the link"
  ([YouTube Help, privacy settings][privacy]), and this repository is public, so its ids are too. A
  private video "can only be seen by you and whomever you choose" (same page).
- The site shows a film `GRACE_MINUTES`, 10, after its time. YouTube's pages do not say how punctual
  the opening is, and a device's clock may be a little fast.
- `scripts/verify-export.mjs` check 9 now also stops a build whose pages link to a film before its
  time.

What a visitor meets when something goes wrong:

| What happened                                        | What they see                                                                                                       |
| ---------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| The film is not ready, and its id is not on the list | Nothing new. With D4 on, the card says "coming soon", with no day                                                   |
| It was moved to later on YouTube, and not here       | The card and its programs, and a link to YouTube's page for a private video, until it opens or the site is released |
| The device's clock is fast by more than 10 minutes   | The same, until the real time comes                                                                                 |
| The device's clock is behind                         | The film comes later, but not later than the next release                                                           |
| The page is from the offline copy                    | The card and its programs work; Watch says "Needs the internet". The copy's calendar is as old as the copy          |

**D4. Whether visitors are told the next day: one switch, off.** `SHOW_NEXT_DAY` in the calendar. When
it is on, the Videos page begins with a card: the next film's picture, a leaf of a calendar and its
name.

- The day is the visitor's own: the same minute is Sunday evening in Bangkok, Sunday morning in New
  York and Monday in Auckland. The hour stands beside it, "on your clock".
- No year. The next film is some weeks away at most, and a Thai date has another year (2570 for 2027),
  which would only be something to stumble over.
- A day that passes without its film is not shown: the card says "coming soon".

_For the maintainer to decide: on or off._ Recommended: **on, from the first film's release**. A child
who comes on a Wednesday learns when to come back. The cost is a promise: a film that is late is late
in public.

**D5. Moving a day.** Change it in the calendar, and the days after it if they move too; the test
wants them in order. YouTube has its own time for each video, and nothing here can see it. So that the
site never links to a video that is still private:

- **later:** first the calendar and a release, then YouTube;
- **earlier:** first YouTube, then the calendar and a release;
- **not at all:** take the id off the list and release.

**D6. To look at it beforehand.** `/videos?day=2027-01-17` is the page as it will be at the end of that
day, and `?day=2027-01-17T20:59` a minute of it, its clock running on; both show the next day, whatever
D4 says. The page says which day it is showing. Every episode whose time has come is there, also one
whose video is not on the list yet: its Watch is greyed. Like `?show=all`, no page links to it, and it
works for everybody who types it.

**D7. Search engines.** The page's "do not index", and its place in the sitemap, are made at the build,
not on the day. They follow the list of videos: once an episode's id is on it, the page may be found.
Until the first film is out it says that the first video is coming.

**D8. Where "Videos" comes into the top bar.** Measured with a pretended clock on the first film's
evening: a sixth name between Learn and Docs, as ADR 0044 D6 has it, costs the Blocks and Mats pages a
whole row of their bar on an ordinary laptop (1280 px wide, in English), and Learn's on a tablet. It
would have happened that evening by itself, on the pages with the least room.

- So Videos is the last name, and no other name moves for it. It is in the bar of the home page, Learn,
  the Docs and its own page from 1024 px on, and in every page's menu on a phone.
- The Blocks, Robots and Mats pages keep the bar they have.

## Consequences

- On a Sunday there is nothing to do on the site. The work of a film's evening moves to any day before
  it: the ids of a whole season can go on the list in one pull request, once YouTube has their times.
- The calendar is in a public repository, so whoever looks can read it, with D4 off as well. The films'
  titles, pictures and programs have been there since ADR 0044 (its D3 says so).
- Every page's scripts carry the calendar and the list, for the top bar: under half a
  kilobyte now, and about 1.5 KB when all 54 films are on the list (compressed; worked out with made-up
  ids).
- A made level's guide (ADR 0034 D5) is offered a film once it is out. A file that already links to a
  coming one opens, with the link greyed: "The video is coming".
- The site changes with nobody watching, and the checks with it. The browser checks that said "the video
  is coming" or "five pages in the top bar" now hold on both sides of the day; otherwise every pull
  request would have gone red that evening.
- Nothing checks that YouTube's times are the calendar's. A person sets both.

## How it is checked

- `calendar.test.ts`, `day.test.ts`, `list.test.ts`: every episode has a day or "no day yet", real days
  in the series' order; before, at and after a film's time; the week off; after the last; other time
  zones.
- `src/components/videos/VideosPage.test.ts`: the page built at one time and opened at another, with two
  films on the list, and not a word from React about it; left open over a film's time; a computer that
  slept; a clock that is behind.
- `scripts/e2e/videos_days.py`: the built site with a pretended clock, the whole calendar by `?day=`, and
  the real page at four moments with whatever the list holds.

## Not done

- The day beside "The video is coming" on a Learn project's page.
- A reminder (a calendar file, a notification).

[schedule]: https://support.google.com/youtube/answer/1270709
[privacy]: https://support.google.com/youtube/answer/157177
