# ADR 0035: Supporting MatPilot

- ➡️ **Amended 2026-12-30 by the maintainer: everything is free, for everyone, at the same time.**
  Nobody gets a part of MatPilot before anyone else, and no part is kept from anyone. This is a
  matter of who MatPilot is for: children with few chances should reach the same technology and
  knowledge as every other child, at a low cost. Income is not what the project needs now. So:
  - **D1 A stands**, without its second half: all of matpilot.org is free for good, and there are
    **no early levels and no extras for supporters**.
  - **D3 to D7, D9 and D11 are set aside**, with steps 21d, 21e and 21f. No supporter level is made.
  - **Steps 21a, 21b and 21c are on hold.** Nobody is asked to support MatPilot. Whoever wants to
    help may; whether there is ever a plain "Support MatPilot" link, giving nothing in return, is
    for the maintainer to decide then.
  - **D2, D12 and D13 stand** for that day: never in Learn, the site never knows who supports,
    and the wording rules.
  - YouTube's adverts stay as decided on 2026-12-25 (below), and matpilot.org has none.
  - **YouTube: the Super Thanks button only, once the channel qualifies, and never channel
    memberships** (the same day). A membership level must give its members at least one perk
    ("each level must have between 1 and 5 perks",
    [YouTube Help](https://support.google.com/youtube/answer/7544492)), which is what this decision
    rules out. The words under a clip say that pressing it
    gives nothing extra and shows nothing sooner, that it is only for grown-ups who feel like saying
    thank you, that no amount is asked for, and that MatPilot carries on without it. Never "donate",
    and never what the money would buy.

  Nothing of the steps was ever built in this repository. What follows is the record of 2026-12-16.

- Status: **Accepted** 2026-12-16, with every recommended option (D1 A to D13 A). The
  maintainer, after the mockup and the note on YouTube's perk rule (D9): "ตามที่แนะนำเลย" ("as
  recommended"). So:
  - D1 A: all of matpilot.org free for good; extras are early levels or things for adults;
  - D2 A: a Docs page, `/docs/support`, linked only from pages for grown-ups, never in Learn;
  - D3 A: extra levels for a project, as level files, through a GitHub Sponsors private
    repository;
  - D4 A: nothing new on a supporter level's page ("Made by MatPilot", from the file);
  - D5 A: one file per level;
  - D6 A now; B (the projects' blocks in the maker) is decided when a set first needs it;
  - D7 A: about 4 weeks early, then the levels join their project;
  - D8 A: GitHub Sponsors tiers, a private repository in a free organisation, `FUNDING.yml`;
  - D9 A: YouTube members get things for adults only, and **level files are not a YouTube
    perk**. This replaces the first-agreed way, giving the files out with the clips through
    YouTube's members' posts, because YouTube's perk guidelines do not allow perks "that may be
    attractive to" children (D9);
  - D10 A: the Support page links only the channel's page; ADR 0034 is unchanged;
  - D11 A: supporter content kept out of this repository, all rights reserved with a plain
    permission, MIT once it joins its project;
  - D12 A: the site never knows who supports;
  - D13 A: the wording rules.

  Being built as roadmap milestone 21: step 21a is the maintainer's, on GitHub, and 21b and 21c
  wait for it, as the site links the Sponsors page only once it exists (Steps). Proposed the same
  day, for the maintainer to decide D1 to D13, on their ask ("ทำได้เลย พร้อมแล้ว", "go ahead,
  ready"), with a clickable mockup of every option (described under "The mockup"). The direction
  is the maintainer's, agreed earlier that day: **every child learns free, always; adults who
  support get extras or get things first.** On the idea of giving out level files with the
  videos: "แนวทางที่เสนอมาดีมาก คือทำเป็นไฟล์แจกในคลิป เพราะ matpilot สนับสนุนอยู่แล้ว" ("the proposed
  way is very good: give out files with the clips, because MatPilot already supports them").
  ➡️ Superseded for YouTube by D9 A, as above: the files are given out with the clips' projects,
  through GitHub Sponsors.

- **Adverts on the videos (the maintainer, 2026-12-25).** matpilot.org stays free with no adverts
  (D1 A). The clips are on YouTube, which may show adverts with them. A clip's description says
  so in one short line that links to the full words, on For grown-ups
  (`/docs/grown-ups#adverts-title`), so that nobody takes YouTube's adverts for MatPilot's.

- Date: 2026-12-16
- Builds on:
  - `CLAUDE.md`, hard constraints 1 to 3: no backend, a static export, no requests to other
    origins;
  - [ADR 0023](0023-make-your-own-level.md): made levels and their `.matpilot-level.json` files,
    opened from "Your levels" and played at `/learn/play`;
  - [ADR 0033](0033-projects-in-learn.md): Projects in Learn, a short set of levels for each tech
    video, free on the day the video is;
  - [ADR 0034](0034-links-to-our-own-videos.md): links to MatPilot's own videos only, from
    `src/lib/videos.ts`, held by `videos.test.ts` and `verify-export.mjs` check 9;
  - [ADR 0029](0029-languages.md): every word in English and Thai;
  - [ADR 0031](0031-learners-and-keeping-work.md): a child's work kept in this browser, and
    nothing else.

## Context

MatPilot is free, MIT-licensed, and runs in the browser with no account. The maintainer is
making a YouTube channel, @matpilot-edu, set "not made for kids", whose audience is parents,
teachers, clubs and learners of about 13 and over: lesson clips now, and after the pilot one long
"tech clip" episode a week, each with a project in Learn (ADR 0033).

The maintainer would like an income to keep developing MatPilot, in the way Ubuntu's paid
services keep Ubuntu free. They asked whether YouTube channel memberships could carry special
lessons for members, and special levels on matpilot.org for members.

**The agreed shape**, which this ADR turns into decisions:

- **No locked members' area on the site.** Checking a membership needs a server and a sign-in,
  which hard constraints 1 and 3 rule out.
- **Supporter levels are level files** (ADR 0023), given to supporters. The site stays free and
  open. Anyone could pass a file on, and that is accepted: people pay to support, as with Blender
  Studio.
- **Early access, optional:** supporters get new levels about 4 weeks early; then they join the
  free Projects place.
- **Members-only videos are for adults who teach or coach** (class guides, competition prep,
  build-alongs, behind the scenes, a monthly Q&A), never made for kids.
- **No "LEGO" in the membership's name, perks or badges**, and the not-affiliated notice stays.
- **Paid files and videos stay out of the public repository**: anything committed is MIT.
- **A "Support MatPilot" link** (GitHub Sponsors now, YouTube memberships later) on pages for
  adults (the README, the Docs, video descriptions), never inside Learn levels. No nagging, no
  pop-ups, nothing that presses a child.

### What the code does today

- **A level file holds exactly one level.** `levelFileText` writes
  `{ format: 'matpilot-level', version, savedAt, level }` (`src/lib/learn/own-file.ts`); there is
  no file for several levels. "Load a level…" on the map's Your levels opens one file at a time,
  from this computer or the team's GitHub folder (`OwnLevels.tsx`, `FileLoadDialog.tsx`), and its
  card's Play opens `/learn/play?level=<id>`, which reads this browser's own list
  (`OwnLevelPage.tsx`).
- **A backup file can hold several made levels** (`src/lib/backup/backup.ts`, ADR 0031), and
  Restore adds them without deleting anything. It is a backup, though: "Restore from a backup".
- **A loaded level's proof is run again** before it is kept (ADR 0023 D11). An unproved level
  says "Its maker has not solved this level yet."
- **A made level's place line** is "Your levels · Made by {name} · {kind}" (`own.title`,
  `own.madeBy`); "Made by" is optional free text that travels in the file (ADR 0023 D9).
- **A made level's words are in one language**, its file's. The course and the projects have
  their Thai in `src/lib/learn/texts/th/`; a made level has none.
- **What a made level can hold** (`own-blocks.ts`): the claw robot only, and the maker's list of
  blocks (drive, repeat, sensors, lines, walls, claw, variables, compare, blocks of your own, at
  the same time, the light, when, where am I, the controller). Not the projects' "reflection" and
  "start moving, steering" blocks or arithmetic (ADR 0033, "What the code does today"), nor the
  parking robot.
- **A sponsor could not load straight from a private repository with MatPilot's GitHub Load.**
  The fine-grained tokens MatPilot asks for "open repositories you own, or that belong to an
  organisation you are a member of, but not repositories you were only invited to" (`github.team`
  in `src/lib/i18n/en.ts`), and GitHub Sponsors invites a sponsor to a repository (D8).
- **Where the site's footer is.** `SiteFooter` (the trademarks and the licence) is on the
  document pages only: home, Docs, Program and the hardware test (`src/app/(site)/layout.tsx`).
  The Learn pages and the editors are `(studio)` pages with no footer.
- **MatPilot already asks for support, for Pybricks.** The home page and Docs › Credits show
  "Built on Pybricks", with "please sponsor Pybricks on GitHub or on Patreon" and a **Support
  Pybricks** button (`PybricksCredit.tsx`, `PYBRICKS.sponsor` in `src/lib/links.ts`).
- **YouTube.** `CHANNEL_URL` (`https://www.youtube.com/@matpilot-edu`) is the one channel address
  allowed by `videos.test.ts` and check 9. Any other YouTube address in `src/` or in the built
  pages fails them.
- **The site says what it is**: "MatPilot is free, runs in your browser, and needs no account"
  (`home.lead`), and "no accounts, no cookies of its own and no analytics" (`footer.about`).

### What was checked outside the code (read 2026-12-16)

**GitHub Sponsors**, from GitHub's own docs:

- [About GitHub Sponsors](https://docs.github.com/en/sponsors/getting-started-with-github-sponsors/about-github-sponsors):
  "GitHub Sponsors does not charge any fees for sponsorships from personal accounts"; "GitHub
  Sponsors charges a fee of up to 6% for sponsorships from organization accounts". Thailand is on
  its list of supported regions, and "you must reside in a supported region to receive funds".
- [Setting up GitHub Sponsors for your personal account](https://docs.github.com/en/sponsors/receiving-sponsorships-through-github-sponsors/setting-up-github-sponsors-for-your-personal-account):
  payouts through a Stripe Connect account or a fiscal host, chosen at sign-up; your "region of
  residence and the region of your bank account must match"; a tax form (W-8BEN outside the US);
  two-factor authentication; GitHub reviews the profile, which "may take a few days". Once a tier
  is published, its price cannot be edited.
- [Managing your sponsorship tiers](https://docs.github.com/en/sponsors/receiving-sponsorships-through-github-sponsors/managing-your-sponsorship-tiers):
  "You can publish up to 10 one-time sponsorship tiers and 10 monthly tiers". A tier can give its
  sponsors a private repository: "the repository must be private and owned by an organization,
  and you must have admin access to the repository". GitHub sends invitations to new sponsors and
  removes access when a sponsorship is cancelled; "Only personal accounts, not organizations, can
  be invited to private repositories associated with a sponsorship tier."
- [Adding outside collaborators](https://docs.github.com/en/organizations/managing-user-access-to-your-organizations-repositories/managing-outside-collaborators/adding-outside-collaborators-to-repositories-in-your-organization):
  "Unless you are on a free plan, adding an outside collaborator to a private repository will use
  one of your paid licenses." So a free organisation can hold the sponsors' repository.
- [Sponsoring an open source contributor](https://docs.github.com/en/sponsors/sponsoring-open-source-contributors/sponsoring-an-open-source-contributor):
  a sponsor chooses "who can see your sponsorship", and whether to receive email updates.
- [Displaying a sponsor button](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/displaying-a-sponsor-button-in-your-repository):
  a `FUNDING.yml` "in your repository's `.github` folder, on the default branch", with a `github`
  key, turned on in Settings › Features › Sponsorships.

**YouTube channel memberships**, from YouTube Help:

- [Requirements](https://support.google.com/youtube/answer/72857): 500 subscribers, 3 public
  uploads in the last 90 days, 3,000 public watch hours on long videos in the last 365 days (or
  3 million Shorts views in the last 90 days), and the creator at least 18. The channel today has
  no subscribers, 30 views and 8 videos (the maintainer, 2026-12-16): memberships are a later
  step.
- [Channel memberships](https://support.google.com/youtube/answer/7636690): the channel must not
  be set as made for kids, nor have a significant number of videos made for kids. **Its "Content
  and perk guidelines" do not allow:**
  - "Downloads of content (including music) available on YouTube";
  - "Perks that are marketed, directed, or targeted, to children, or that may be attractive to,
    or inappropriate for, children";
  - "Perks encouraging children to ask their parents to join your channel membership program".

  A Learn level is made for children to play. This bears on D9.

**The LEGO Group's [Fair Play](https://www.lego.com/en-us/legal/notices-and-policies/fair-play)
policy:** the trademarks "may be used in a non-commercial manner to refer to LEGO products", "as
long as the trademark is not unduly emphasized"; the LEGO logo is never to be used on an
unofficial site; the trademark "should not be incorporated into an Internet address"; and "a
disclaimer will not serve to undo an improper trademark use". Support is a commercial context, so
D13 keeps the name to the least use.

## Decisions

- **D1. What stays free.** _Recommended: A._
  - **A. Everything on matpilot.org, for everyone, for good.** In plain words, for the Support
    page and the README:

    > MatPilot is free for everyone, and it stays free. Every child can use all of it: blocks and
    > Python, the hub, the 3D mat, every Learn level and every project, Make your own level,
    > saving, and the offline copy. There is no account, no advert, and nothing locked.
    > Supporters get some things first, and grown-ups who support get a few things made for
    > grown-ups. Nothing a child plays stays for supporters only.

    Supporters' extras are of two kinds only:
    - **things first**: extra levels, as files, before they join the free Projects place (D3,
      D7);
    - **things for adults**: videos and guides for teachers and coaches (D9), which may stay for
      supporters.

    A project's own levels are free on the day of its video, as ADR 0033 D9 says now. The source
    stays MIT, and every feature is in it.

  - B. Some levels stay for supporters for good (a bonus set). It earns more per level, and a
    child without a supporter at home never gets them.
  - C. Support with no extras at all: thanks and updates only. Simplest, and nothing is ever
    early; fewer people support with nothing to show for it.

- **D2. Where a "Support MatPilot" link appears, and where never.** _Recommended: A._
  - **A. A Docs page, "Support MatPilot" (`/docs/support`), and links to it from pages for
    grown-ups only:**
    - the site's footer, which is on the document pages only (home, Docs, Program, hardware test);
    - the Docs' menu (after For grown-ups) and a line on the For grown-ups page;
    - outside the site: the README, the repository's Sponsor button (`FUNDING.yml`, D8), and the
      videos' descriptions.

    **Never:** anywhere in Learn (the map, a unit, a level, a project's page and its "For parents
    and teachers" box, `/learn/make`, `/learn/play`, certificates); the Blocks, Robots and Mats
    pages; any dialog, notice, pop-up, banner or run result; the offline copy's and install
    prompts. No reminder, no counter, no "please" that comes back.

  - B. A as well as a heart button in the top bar of the document pages. It is seen on every
    visit to the home page and the Docs, by children too.
  - C. A section "Support MatPilot" on the home page, beside "Built on Pybricks". The home page
    already asks for Pybricks; two asks side by side compete, and the home page is where a child
    starts.
  - D. Nothing on the site: the README, `FUNDING.yml` and the descriptions only. No code at all,
    and a teacher who finds MatPilot on its own never learns it can be supported.

  The Support page (A) says, in this order: the promise (D1); what support pays for (the time to
  make a project and its levels each week, the videos, test hardware such as a second hub for
  two robots, and the domain); what supporters get (D3, D7, D9); GitHub Sponsors (D8); YouTube
  memberships, greyed as "later" until the channel has them (D10); "MatPilot is built on
  Pybricks", with the existing **Support Pybricks** link; and that MatPilot never knows who
  supports it (D12).

- **D3. What a supporter level is, and how it reaches supporters.** _Recommended: A._
  - **A. Extra levels for a project, made as level files, given through GitHub Sponsors.**
    - Each episode's project keeps its own levels free on the video's day (ADR 0033 D9). The
      supporters' levels are **extra** ones beside it: a harder version, a variation, a
      challenge.
    - The maintainer makes them with Make your own level (ADR 0023) and proves each (▶ Try it),
      so a supporter's copy is proved when loaded (D11 of ADR 0023) and never says "Its maker has
      not solved this level yet".
    - Each level is two files, one in English and one in Thai, as a level file holds one language.
    - They are put in a **private repository** that a GitHub Sponsors tier opens (D8): a folder
      per project and set, with a short README giving the free date (D7) and the licence (D11).
    - A sponsor downloads the files from GitHub and loads them with **Load a level… › From this
      computer › Choose a file…**. MatPilot's own GitHub Load cannot open a repository the person was only invited
      to ("What the code does today"), and needs no change for this.
  - B. **The project's own levels, early.** They are code in this public repository; a branch, a
    pull request and its Pages preview link are public, so working on them early would need a
    private copy of the repository and its merges. The video's description could not carry a
    free page on the video's day, against ADR 0033 D9.
  - C. **A link to the files in a post** (a file host, or a members-only YouTube post), with no
    repository. Nothing to set up on GitHub, and nothing removes the access when someone stops
    supporting. For YouTube, see D9.

- **D4. How a supporter level opens, and what its page shows.** _Recommended: A._

  It opens as any level file does: Learn › Your levels › Load a level… › From this computer, then
  Play.
  The question is what the level's page says about it.
  - **A. Nothing new.** The place line says "Your levels · Made by MatPilot · Challenge", from the
    file's "Made by" (ADR 0023 D9), as any made level. The story may say it is an extra level of
    a project, in the level's own words. No code.
  - B. **A small, neutral note under the title**: "Early level: free for everyone in the Projects
    place from [free date]", and after that date, "This level is now in the Projects place".
    Never the word "supporter", and no link. The file gains an optional date (file version 8;
    ➡️ taken on 2026-12-23 by ADR 0022 D5's amendment, so the next free one when this is built,
    ADR 0023 D6), and the note its words in English and Thai.
  - C. **"Supporter level"**: "A level for MatPilot's supporters. Free for everyone from …".
    It talks about paying, inside a page a child plays, which D13 rules out.
  - D. **Not even "Made by"**: the file leaves it empty. Then a level that came from MatPilot
    looks like anyone's.

  "Made by MatPilot" in a file proves nothing: anyone can type it. That is accepted; a level is a
  level, and the proof is run again when it is loaded.

- **D5. Several levels.** _Recommended: A._
  - **A. One file per level**, in a folder (or a `.zip` of it), loaded one at a time. No code. A
    set of three levels in two languages is six files; a teacher loads the three in their class's
    language.
  - B. **A new file for a set**, `<name>.matpilot-levels.json`, that Load a level… opens whole,
    each level read and proved as one file is. Small, but a format to keep for good. Worth it
    when sets grow beyond about five levels, or teachers ask.
  - C. **A backup file with only the levels** (ADR 0031). It works today and adds what is not
    here, but it says "Restore from a backup", which is the wrong thing to tell a teacher.

- **D6. What a supporter level can hold.** _Recommended: A now, B when a set needs it._
  - **A. What Make your own level offers today**: the claw robot and the maker's blocks. No code.
    Line following ("follow the line until …"), the claw, variables and "where am I" are there,
    so a set for episode 1 can be "change lanes" or "roadworks", but not steering by how far off.
  - B. **The projects' blocks in the maker** ("reflection", "start moving, steering …", and
    arithmetic): an amendment to ADR 0023 (D20), file version 8, `own-blocks.ts` and its tests.
    It would also let the projects' levels have Make your own version (`canRemix`), which ADR
    0033 D5 turned off for want of these blocks. Decided when a set first needs them.

- **D7. How early.** _Recommended: A._
  - **A. About 4 weeks.** A set is given to supporters with the episode it goes with, and joins
    the free Projects place 4 weeks later, on a date written in its README and in the post that
    announces it.
  - B. 2 weeks. C. 8 weeks. D. Not early at all: supporters get only things for adults (D9).

  **Joining the Projects place** means the levels are written into this repository as levels of
  their project, held to every rule a project level is (ADR 0033 D5: solutions on every version
  of the mat, Thai words with their fingerprint, pictures, tests). From then they are MIT like
  the rest. They are added after the project's guide level, so a project's certificate earned
  before stays earned; whether they count towards it is decided in that pull request.

- **D8. GitHub Sponsors first.** _Recommended: A._
  - **A. The maintainer's personal account, with tiers, and a private repository in a free
    organisation.**
    - Sponsorships from personal accounts cost no fee; an organisation's, up to 6% (above).
      Payouts go through Stripe Connect to a bank account in Thailand (the bank's region must be
      the maintainer's), after GitHub's review of the profile.
    - **Monthly tiers** (amounts are the maintainer's; these are placeholders): "Thank you"
      (updates by email); "Early levels" (the supporters' repository: early level sets and their
      notes for teachers); "Classroom" (the same, and the teachers' guides of D9 as files).
    - **One-time tiers**: a thank-you, with no repository. Whether a one-time tier can carry a
      repository is not said in GitHub's docs; check it when setting up.
    - **The repository**: private, in a free GitHub organisation that the maintainer makes for it
      (GitHub requires an organisation's repository for a tier; a free plan uses no paid seat for
      an outside collaborator). Its README has D11's licence and the not-affiliated notice.
    - An organisation that sponsors (a school) cannot be invited: GitHub invites only personal
      accounts. The maintainer can add a teacher's own account by hand.
    - `.github/FUNDING.yml` with `github: [lumduan]`, so the repository shows **Sponsor**.
  - B. GitHub Sponsors with no extras, only thanks (D1 C).
  - C. Another platform (Patreon, Ko-fi, Buy Me a Coffee): fees, and another company's page for
    the same job.
  - D. A Thai PromptPay QR code on the Support page: no fee and familiar in Thailand, but one-off
    transfers only, no receipts, no way to open a repository, and the maintainer's own account
    on a public page.

- **D9. YouTube channel memberships, later: what members get.** _Recommended: A._
  - **A. Things for adults only.** When the channel qualifies (above), members get videos and
    posts for teachers and coaches: class guides, competition prep, build-alongs, behind the
    scenes, a monthly Q&A. Each is set "not made for kids". **Level files are not a YouTube
    perk**: they stay with GitHub Sponsors (D3). A members-only post may say that an extra set
    exists and when it is free for everyone, without attaching it.

    Why: YouTube's perk guidelines (above) do not allow "Perks that are marketed, directed, or
    targeted, to children, or that may be attractive to, or inappropriate for, children". A Learn
    level is made for children to play, so as a members' perk it could break that rule, and the
    channel's memberships could be paused. Whether a level given to a teacher counts is YouTube's
    judgement, not ours.

  - B. **Level files as a members' perk too**, in members-only posts, as first agreed with the
    maintainer. It reaches people on the channel they already use, at the risk above.
  - C. No memberships at all: GitHub Sponsors only.

  ➡️ **Accepted 2026-12-16: A.** It replaces the first-agreed way (B) on the maintainer's word,
  after the mockup showed both with the guideline quoted.

- **D10. Linking to memberships from the site, and ADR 0034.** _Recommended: A._
  - **A. Only the channel's page, which is already allowed.** The Support page's YouTube part
    links to `CHANNEL_URL` (in a new tab, `rel="noopener noreferrer"`, as ADR 0034 D2), and says
    memberships are joined there. Until the channel has them, the part is greyed, "Later: the
    channel needs 500 subscribers first" (a control is shown greyed, never hidden: the
    maintainer's rule). No change to ADR 0034, `videos.ts` or check 9.
  - B. **A link to the channel's Join page**: ADR 0034 D1 amended to allow a second channel
    address, `CHANNEL_JOIN_URL`, in `videos.ts`, and check 9 to accept it. Small. Its exact
    address is to be read from YouTube when memberships open.
  - C. No YouTube on the Support page.

- **D11. The licence of supporter content.** _Recommended: A._
  - **A. Kept out of this repository; all rights reserved, with a plain permission**, in each
    set's README:

    > © [year] Sarat Sonsuk. These levels are yours to use with your own children, class, club
    > or team, and to share with them. Please do not post them publicly before [free date]: from
    > that day they are free for everyone in MatPilot's Projects place, under the MIT licence.

    Members-only videos keep YouTube's standard licence. Nothing for supporters goes into this
    repository, a branch of it, a pull request or a Pages preview before its free date: they are
    all public.

  - B. **CC BY-NC 4.0 from the start.** Anyone may repost a set at once, so "early" becomes a
    courtesy, and a CC licence cannot be taken back.
  - C. **MIT from the start**, in this repository: there is nothing early.

- **D12. Children's privacy: the site never knows who supports.** _Recommended: A._
  - **A. Nothing about support reaches the site or the browser.**
    - No sign-in, no code to unlock, no token, nothing kept in the browser, nothing fetched to
      see who supports.
    - A supporter's file is an ordinary level file that anyone's MatPilot opens.
    - Every Support link opens a new tab with `rel="noopener noreferrer"` and carries no tracking
      parameter (no `utm_`, no `ref=`).
    - No supporter's name on matpilot.org. The README may thank sponsors by pointing to the
      GitHub Sponsors page, where each sponsor has chosen who sees their sponsorship.
    - The maintainer never asks a supporter for a child's name or details, and "Made by" in a
      supporter file is "MatPilot", never a person.
    - The footer's "no accounts, no cookies of its own and no analytics" stays true, and the
      Support page says that MatPilot does not know who supports it.
  - B. A supporters' wall on the site, from a list in the repository: public for good, and it may
    hold a child's name.

- **D13. How it is worded.** _Recommended: A._
  - **A. These rules, in the Support page, the README, `FUNDING.yml`, the tiers, posts and
    descriptions, in English and Thai:**
    - The words are for grown-ups: "Support MatPilot" (in Thai "สนับสนุน MatPilot"); never
      addressed to a child.
    - Nothing that presses: no "MatPilot needs you", no countdown, no "only N left", no "don't
      miss out", no guilt, no comparison between children who have extras and those who do not.
    - Never "premium", "locked", "unlock", "exclusive" or "Pro" in anything a child can see.
    - **No "LEGO"** in the name of a tier, membership, badge, emoji, perk, file, repository or
      organisation, or in an address (Fair Play, above). Where a product must be named ("for
      LEGO® SPIKE Prime"), it is named once, as an adjective, with ®, and not emphasised. The
      not-affiliated notice (`TRADEMARK_DISCLAIMER`) is on the Support page and in the
      repository's README. No LEGO logo or official LEGO picture in paid content.
    - Pybricks is credited where support is asked for, and Pybricks' name is not used for
      MatPilot's tiers.
    - The membership's name is the maintainer's choice, without LEGO and without a word like
      "Pro"; for example "Crew" or "Pit crew".
  - B. No written rules: decided case by case.

## What changes in the code

Most of these decisions are about what happens outside this repository. With every recommended
option, the code changes are small:

| Decision | With the recommended option                                                                                                                                                                                                                                                                                                    | With another option                                                                                                    |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------- |
| D1       | none (the promise is words on the Support page and in the README)                                                                                                                                                                                                                                                              | B: none in code, but a level kept back for good                                                                        |
| D2       | the Support page in the Docs (`DOC_PAGES`, `docs.page.support` in `en.ts` and `th.ts`, its Thai twin in `src/components/docs/th/`), a link in `SiteFooter` and on For grown-ups, `MATPILOT_SPONSORS` in `src/lib/links.ts`, a README section; check 10 (➡️ now the next free number: see How it is checked) and a test (below) | B: a button in `SiteBar`; C: a section in the home page; D: the README only                                            |
| D3       | none                                                                                                                                                                                                                                                                                                                           | B: none, but a private copy of the repository to keep in step                                                          |
| D4       | none                                                                                                                                                                                                                                                                                                                           | B: an optional date in `OwnLevel`, read by `own-file.ts` (version 8), the note in `OwnLevelPage.tsx`, its words, tests |
| D5       | none                                                                                                                                                                                                                                                                                                                           | B: a set file and Load a level… opening it, with tests                                                                 |
| D6       | none                                                                                                                                                                                                                                                                                                                           | B: `own-blocks.ts`, file version 8, ADR 0023 D20, `canRemix` for projects, tests                                       |
| D7       | none now; at each free date, the set's levels written into its project (ADR 0033 D5)                                                                                                                                                                                                                                           | none                                                                                                                   |
| D8       | `.github/FUNDING.yml`                                                                                                                                                                                                                                                                                                          | none                                                                                                                   |
| D9       | none                                                                                                                                                                                                                                                                                                                           | none                                                                                                                   |
| D10      | none: `CHANNEL_URL` is allowed already                                                                                                                                                                                                                                                                                         | B: `CHANNEL_JOIN_URL` in `videos.ts`, `youTubeLinkProblems` accepting it, `videos.test.ts`, ADR 0034 D1 amended        |
| D11      | none                                                                                                                                                                                                                                                                                                                           | C: the files in the repository                                                                                         |
| D12      | none: nothing is added that could know                                                                                                                                                                                                                                                                                         | B: a list of names in the repository and a page for it                                                                 |
| D13      | none in code; the words of the Support page follow it                                                                                                                                                                                                                                                                          | none                                                                                                                   |

## How it is checked

- **`verify-export.mjs` check 10** (D2): no built page under `learn/` links to the Support page
  or to a support address (`github.com/sponsors/`, `patreon.com`, a YouTube Join page). The
  Pybricks link is on the home page and Docs › Credits only, so it passes today.
  ➡️ **Check 10 was taken on 2026-12-18** by the lesson clips ([ADR 0030](0030-lesson-videos.md):
  no file of `out/` over 25 MiB, and the clips as listed). This check takes the next free number
  when step 21c builds it.
- **A unit test** beside `src/lib/links.ts`, as `src/app/page-imports.test.ts` reads the pages'
  imports: nothing under `src/components/learn/`, `src/app/(studio)/` or the editors imports
  `MATPILOT_SPONSORS`.
- **The Docs' tests**, as for any Docs page: its place in `DOC_PAGES`, its words in both tables
  (`words.test.ts`), and its Thai twin's fingerprint (`th/th.test.ts`).
- **Check 9 and `videos.test.ts`, unchanged**, hold the YouTube link to the channel's page (D10 A).
- **Each supporter set, before it is given out** (outside the repository): every file loaded in
  a fresh browser, in English and in Thai, proved when it opens (no "not solved" note), and
  passed with its solution.
- **At each free date** (D7): the levels' tests in this repository, as any project level's.

## What does not change

- **Hard constraints 1 to 3**, the CSP, `connect-src`, `_headers` and checks 1 to 9 (➡️ and
  ADR 0030's check 10, added since). A link to
  GitHub Sponsors is a link a person follows, not a request (as `src/lib/links.ts` says of its
  links), like the Support Pybricks link today.
- **The offline copy** (ADR 0024): the Support page is a page like the Docs' others.
- **Learn**: no page, level, project or certificate changes for supporters (D2, D4 A).
- **Made levels and their files** (ADR 0023), unless D4 B, D5 B or D6 B is chosen.
- **The footer's privacy words**, which stay true (D12).

## Steps

| Step | What                                                                                                                                                             | Size  | Who                          |
| ---- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----- | ---------------------------- |
| 21a  | GitHub Sponsors: the profile, the review, the tiers, a free organisation and its private repository (D8)                                                         | none  | the maintainer, on GitHub    |
| 21b  | `.github/FUNDING.yml` and a "Support MatPilot" section in the README, after 21a                                                                                  | small | in this repository           |
| 21c  | The Support page in English and Thai, its links (D2), `MATPILOT_SPONSORS`, check 10 (➡️ now the next free number: see How it is checked) and the test, after 21a | small | in this repository           |
| 21d  | The first supporter set, with its README and licence (D3, D5 to D7, D11)                                                                                         | none  | the maintainer, outside      |
| 21e  | At its free date, the set's levels written into its project, with their Thai and tests (D7)                                                                      | small | in this repository, each set |
| 21f  | Later, when the channel qualifies: memberships with perks for adults (D9 A); no code (D10 A)                                                                     | none  | the maintainer               |

21b and 21c wait for 21a: the site and the README link the Sponsors page only once it exists and
GitHub has approved it, so a link never leads to a page that is not there. 21a needs the
maintainer: the Sponsors profile asks for their identity, bank account and tax form.

Options other than the recommended ones add their own small steps (the table above).

## The mockup

A clickable mockup, made for the maintainer (not in the repository), in MatPilot's own look,
light and dark, in English and Thai. Every option above can be switched on to see it:

1. **Where the link sits** (D2 A to D), and the places it never goes.
2. **The Support page** (D1, D8, D9, D10 and D12, each A to its last option).
3. **A supporter level** in its folder (D5), loaded with Load a level… and played at
   `/learn/play` (D4 A to D), with the blocks it can offer (D6) and the free date moving with
   D7's choice.
4. **How a set is given out** (D3, D7, D9, D11): the supporters' repository's README, a public
   video's description, and a members-only post.
5. **How it is worded** (D13 A and B).

The levels, names and amounts in it are examples, and the payment addresses are placeholders.

## Consequences

- Every child keeps all of MatPilot, and every level reaches everyone within a few weeks.
- Supporters pay to keep MatPilot going and get things first; a file passed on is accepted.
- The site changes by one Docs page and a footer link, and gains a check that keeps support out
  of Learn.
- Each set is extra work twice: once as files (in two languages), and again when it joins its
  project with its tests and Thai words. That is the cost of "free for everyone, a little later".
- YouTube memberships wait for the channel to qualify, and carry only things for adults.
- Money, payouts and tax are the maintainer's, on GitHub's and YouTube's terms. This ADR records
  only what MatPilot's code and pages do.

## Not verified

- Whether a one-time GitHub Sponsors tier can carry a private repository (GitHub's docs do not
  say), and when payouts arrive (GitHub Sponsors' additional terms, not read).
- The address of the channel's Join page (D10 B), to be read from YouTube when memberships open.
- Whether YouTube would count a level file given to teachers as a perk "attractive to children"
  (D9): the rule is quoted; the judgement is YouTube's.
- Tax on the income in Thailand: outside this ADR.
