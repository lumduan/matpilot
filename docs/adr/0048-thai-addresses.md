# ADR 0048: Thai addresses

- Status: **Accepted** 2026-12-30, as proposed on 2026-12-29 and built (the maintainer's yes on the
  page of the ideas of that night).
- Date: 2026-12-29
- Amends: [ADR 0029](0029-languages.md), D4 ("One address for both languages"), which left separate
  Thai addresses for search engines to "come later, if wanted".
- Builds on:
  - [ADR 0002](0002-static-export-no-server-features.md): a static export, so no server can choose
    a page by the visitor's language;
  - [ADR 0033](0033-projects-in-learn.md): the projects' pages, which the videos link to;
  - [ADR 0024](0024-offline-app.md): the copy of the site on a device.

## Context

The whole site is in Thai since ADR 0029, but only in the browser. Each page is built in English and
its words change when it starts. The built page holds no Thai at all: not in its text, its title or
its description. A parent or a teacher who searches in Thai has nothing to find, and a link sent on
LINE or Facebook shows an English card. The first video comes out on 10 January 2027, in Thai and
English.

### What the search engines say

Read on 2026-12-29, in Google's own documentation:

| Question                                                   | What it says                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| ---------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Is a page that changes its language in the browser enough? | "Google recommends using different URLs for each language version of a page rather than using cookies or browser settings to adjust the content language on the page." ([multi-regional sites][mr]) Of pages that follow the visitor's language, "Google might not crawl, index, or rank all your content for different locales": its crawler's default addresses "appear to be based in the USA" and it sends no `Accept-Language`. ([locale-adaptive pages][la]) |
| Would it run our scripts?                                  | Yes, later, in a queue; but "not all bots can run JavaScript". ([JavaScript SEO][js]) It would still be a visitor from no Thai time zone, so it would see English.                                                                                                                                                                                                                                                                                                 |
| How are the language versions told?                        | `hreflang`, in the page, in HTTP headers or in the sitemap: the three "are equivalent from Google's perspective". "Each language version must list itself as well as all other language versions"; "If two pages don't both point to each other, the tags will be ignored"; the addresses are complete ones. `x-default` is for the languages not listed. ([localized versions][lv])                                                                               |
| How does it know a page's language?                        | From the visible words: "We don't use any code-level language information such as `lang` attributes, or the URL." ([multi-regional sites][mr])                                                                                                                                                                                                                                                                                                                     |
| Are the two versions duplicates?                           | "Localized versions of a page are only considered duplicates if the main content of the page remains untranslated." ([localized versions][lv])                                                                                                                                                                                                                                                                                                                     |
| The canonical address?                                     | "If you're using hreflang elements, make sure to specify a canonical page in the same language": each version names itself. ([canonical addresses][cd])                                                                                                                                                                                                                                                                                                            |
| The title?                                                 | In the language of the page's content; otherwise Google "may choose a different text". ([title links][tl])                                                                                                                                                                                                                                                                                                                                                         |
| Send a visitor on to their language?                       | No: "Avoid automatically redirecting users from one language version of a site to a different language version", and "consider adding hyperlinks to other language versions". ([multi-regional sites][mr])                                                                                                                                                                                                                                                         |

Bing wrote in 2011 that it reads the page's `content-language`, then `<html lang>`, then the title's
([Bing's blog, in Japanese][bing]). So `<html lang>` is worth getting right, though Google does not
use it. A shared link's card has its language in `og:locale`, English when it is not given
([ogp.me][og]).

**Not checked:** Bing's present guidelines (its page gave no text to the reader used), and how
Facebook and LINE use `og:locale`. No search engine has seen these pages yet: how soon Thai searches
find them, and how high, can only be seen after the release.

## Proposal

### D1. Eighteen Thai addresses, under `/th`

| Thai address                                                                                      | Why                                                                                                       |
| ------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| `/th`                                                                                             | What a search for the site, or for programming a robot, should find                                       |
| `/th/learn`                                                                                       | The course: every unit's name and what it teaches, and every level's name                                 |
| `/th/learn/projects`, and each project's page (10)                                                | What the videos link to                                                                                   |
| `/th/docs`, `/th/docs/get-started`, `/th/docs/teaching`, `/th/docs/grown-ups`, `/th/docs/privacy` | What a parent or a teacher asks before a child starts: what it needs, how to teach with it, what it sends |

The list is one file, `src/lib/i18n/addresses.ts`. A page is on it when a grown-up may look for it or
be sent it, and it has words of its own to be found by. Left out:

- **The editors** (Blocks, Robots, Mats, Program): 350 to 1,000 letters of buttons before they start.
  There is nothing to find.
- **The level pages** (over 200): a goal and two hints among a page of buttons, 1,500 to 3,000
  letters. They would add about 13 MB to the 66 MB copy on a device, and a searcher is better served
  by the map or the project than by level 7 of unit 12. All the levels' names are on `/th/learn`.
- **The other Docs** (the manual: Learn, Blocks, Every block, Robots, Mats, Lines and walls,
  Credits): read with the program open, by somebody who is here already.
- **The Videos page:** it asks search engines to leave it until the first video is out
  (`VIDEOS_OUT`). It is the first to add then.

Every page left out shows Thai as it does today. One more page takes one small file in `src/app/th/`
(its Thai title and description, and the page) and one line on the list.

### D2. The same page, built with the Thai words

A Thai address is not a copy: it is the site's own page inside a layout that says "built in Thai"
(`src/components/BuiltIn.tsx`). While the site is built, the page's words, its levels and its Docs
come out in Thai. So the text is one text: a change to a Thai word changes it everywhere.

- `<html lang="th">` is put in after the build (`scripts/words-preload.mjs`): Next.js has one root
  layout here, which cannot know its page. Two root layouts could say it themselves, but going from
  one to the other loads the page again from nothing, and every page of the site would have to move.
- Each has its own title and description, written in Thai for a person searching, and its link card
  in Thai (`og:locale` `th_TH`). The card's picture is the same one.
- It names itself as its canonical address.

### D3. The pairs, told in both places from one list

Each page and its Thai twin carry the same three `hreflang` links (`en`, `th`, and `x-default`, the
English one), and the sitemap lists both with the same three. Google needs only one of the two; both
come from one function (`addressesOf`, `src/app/share.ts`), and `scripts/verify-export.mjs`, check
13, fails the build when a page, its twin and the sitemap do not agree, when a twin is missing, or
when a Thai page is not in Thai (its letters, title, description and `<html lang>`).

### D4. Which language a visitor sees

In this order:

1. the choice made with the language button, as today;
2. **new:** the language of the Thai address the tab was opened at;
3. the device, as today: Thai in Thailand's time zone or with Thai first;
4. English.

| Who                             | Opens                                  | Sees                                                               |
| ------------------------------- | -------------------------------------- | ------------------------------------------------------------------ |
| anybody who has made no choice  | `/th/…`                                | Thai, on any device                                                |
| the same person, going on       | `/blocks`, a level, or it loaded again | Thai, for as long as the tab is open (kept in `sessionStorage`)    |
| the same person, another tab    | `/`                                    | what the device says, as today                                     |
| a reader who once chose English | `/th/…`                                | English, with the words hidden until they are there; no Thai first |
| a Thai device                   | `/`, `/learn` …                        | Thai, at the same address, as today                                |

Nobody is sent to another address for what their device says. An address in English says nothing
about the language, since those are the addresses printed and shared until now, and they serve both.

One case leaves a Thai address by itself: **a reader who chose English and opens a Thai Docs page**
goes on to its English address, with the words hidden until it is there
(`src/components/docs/OwnDocsMain.tsx`, as it is called since Spanish has addresses too, [ADR 0061](0061-spanish.md)). A Docs page in Thai is a text of its own, and to carry the
English one beside it would double the page. It follows a choice the reader made, never a guess, so
a search engine, which has made none, always gets the Thai page.

### D5. The language button and the links

- **On a Thai address, "English" in the language menu is a link** to the page's English address, and
  keeps the choice. The way out works before the page has started and without JavaScript, and a
  search engine can follow it. "ไทย" there, and both languages everywhere else, are the buttons they
  were: the words change in place.
- **On a Thai address, links to pages that have a Thai address go there**
  (`src/components/PageLink.tsx`); the others keep their one address and show Thai (D4). On the
  English addresses every link is as it was. An address printed in a video or in the Docs is never
  changed or taken away.
- A Thai address that somebody makes up, as `/th/blocks`, leads to the page itself, in Thai, through
  the "not found" page (`src/lib/moved.ts`).

### D6. No flash of the other language

The built Thai is on the screen from the first frame. React starts on those very elements once the
Thai words' file is in: it is asked for at once, as for a Thai reader today. The page looks finished
in the meantime, and its links work; its buttons wait, as they do on every page while it starts.
If the file cannot be had, the page starts in English, as the other addresses do.

This makes a Thai address quicker to read than the English one is for a Thai reader, whose words stay
hidden until the Thai is in. The heading in Thai, the middle of three runs, on a computer with the
processor slowed 4 times and no network delay (`thai_addresses.py --first-view`):

| Page           | At its English address | At its Thai address |
| -------------- | ---------------------- | ------------------- |
| home           | 0.49 s                 | 0.13 s              |
| Learn          | 1.15 s                 | 0.16 s              |
| Projects       | 0.63 s                 | 0.14 s              |
| a project      | 0.42 s                 | 0.16 s              |
| Docs, Teaching | 0.84 s                 | 0.17 s              |

## What it costs

Measured on the build before and after (compressed as they are sent):

| Page in English     | Page (HTML)    | Scripts          | In all, with its styles |
| ------------------- | -------------- | ---------------- | ----------------------- |
| home                | 17.2 → 17.7 KB | 333.5 → 334.0 KB | +0.25 %                 |
| Learn               | 20.5 → 20.8 KB | 393.2 → 394.7 KB | +0.41 %                 |
| Projects            | 10.3 → 10.5 KB | 365.8 → 366.7 KB | +0.25 %                 |
| a level             | 8.9 → 8.9 KB   | 480.3 → 481.0 KB | +0.14 %                 |
| Blocks              | 7.7 → 7.9 KB   | 419.4 → 419.8 KB | +0.13 %                 |
| Docs, For grown-ups | 11.1 → 11.3 KB | 288.4 → 288.9 KB | +0.24 %                 |

- **An English page grows by 0.1 to 0.4 %**, up to 1.8 KB: its language links, the longer script in
  its head, and the code of D4 and D5. No Thai words come with it (`src/app/page-imports.test.ts`).
- **A Thai page is as heavy as its twin is for a Thai reader**: 2 to 6 KB more HTML at most, because a Thai
  letter takes three bytes, and the same file of Thai words.
- **The copy on a device** (ADR 0024) grows from 66.3 to 68.3 MB and from 3,539 to 3,620 files.
  The Thai pages are in it, so a bookmark made on one works without the internet too.
- **To keep true:** the Thai titles and descriptions, in 9 small files. The words themselves were there.

## Alternatives

- **`hreflang` alone, on the addresses there are.** It has to name an address for each language, and
  there is only one. `?lang=th` would be an address, but a static host gives the same English file
  for it.
- **One Thai page, `/th`, written for search.** The least code: one page, no change to how the
  others get their words. But it is a sign and not the place. A video's link to its project would
  still show an English card, a search for "how to put Pybricks on a hub" would still find nothing,
  and it would be one more text to keep true. Most of the code here (the built-in language, the
  order in D4, the links) is needed as soon as that page has a button to press. The set in D1 costs eight more short page files.
- **Everything in Thai.** About 250 more pages, 13 MB and more on every device that keeps a copy, for
  pages nobody looks for (D1).
- **The address always decides**, whatever was chosen. Simpler to explain, but a child who chose
  English and follows a Thai link would be put back into Thai, and every link on the site would have
  to know its language, the levels' too.
- **Sending a Thai visitor from `/` to `/th`.** Google asks sites not to, and every link shared until
  now would change under its reader.

## Open questions

1. **Use the Thai addresses in the videos' Thai descriptions?** For example
   `https://matpilot.org/th/learn/projects/adaptive-cruise`. Recommended: yes, in the Thai
   description only; the voice and the pictures keep saying matpilot.org. Once a video's description
   carries one, the address never changes, as the projects' addresses do not (ADR 0033).
2. **Add `/th/videos` on the day the Videos page opens?** Recommended: yes.
3. **A Thai link picture?** The site's card has English words in its picture (`og-image.png`); the
   projects' pictures have none. Recommended: later, with the next change of that picture.
4. **Ask Google to read the sitemap again after the release** (Search Console, the maintainer's
   account), and look after some weeks at which Thai searches found the site. Recommended: yes;
   without it nobody knows whether this earned its keep.

[mr]: https://developers.google.com/search/docs/specialty/international/managing-multi-regional-sites
[la]: https://developers.google.com/search/docs/specialty/international/locale-adaptive-pages
[lv]: https://developers.google.com/search/docs/specialty/international/localized-versions
[js]: https://developers.google.com/search/docs/crawling-indexing/javascript/javascript-seo-basics
[cd]: https://developers.google.com/search/docs/crawling-indexing/consolidate-duplicate-urls
[tl]: https://developers.google.com/search/docs/appearance/title-link
[bing]: https://blogs.bing.com/japan/2011/3/Web-%E3%83%9E%E3%82%B9%E3%82%BF%E3%83%BC-%E3%82%A6%E3%82%A7%E3%83%95%E3%82%B5%E3%82%A4%E3%83%88%E3%81%AE%E5%9B%BD%E3%83%BB%E8%A8%80%E8%AA%9E%E3%82%92Bing%E3%81%AB%E4%BC%9D%E3%81%88%E3%82%8B%E6%96%B9%E6%B3%95/
[og]: https://ogp.me/#optional
