/**
 * Which of MatPilot's videos are public, asked of YouTube itself (ADR 0051): the thinking behind
 * scripts/videos-public.mjs, which runs on GitHub, never in a visitor's browser. The built site has
 * the answer written into it, and says it in a file of its own, so that the next look can compare.
 *
 * It imports nothing at run time: the script reads it as it is.
 */
/** The site's own file with the ids that were public when it was built. */
export const PUBLIC_FILE = 'videos-public.json';

/** A YouTube video id (../videos.ts): nothing else may reach the build's environment. */
const ID = /^[A-Za-z0-9_-]{11}$/;

/** How many ids YouTube takes in one question. */
const MOST_IDS = 50;

const VIDEOS_API = 'https://www.googleapis.com/youtube/v3/videos';

/** What is used of `fetch`, so that a test can stand in for it. */
export type Fetch = (
  url: string,
  init?: { readonly headers?: Record<string, string> },
) => Promise<{ readonly ok: boolean; readonly status: number; text(): Promise<string> }>;

/** Of the ids asked for, those in an answer, each once and in the list's order. Nothing else passes. */
const kept = (asked: readonly string[], answered: readonly unknown[]): string[] =>
  asked.filter((id) => ID.test(id) && answered.includes(id));

/**
 * The ids of these that anyone can watch now, by YouTube's Data API (`videos.list`, `part=status`).
 * A private or a scheduled video is not in its answer to a key; an unlisted one is, and does not
 * count: a film is out when it is public. Throws when YouTube does not answer well.
 * https://developers.google.com/youtube/v3/docs/videos/list
 */
export async function publicOnYouTube(
  ids: readonly string[],
  key: string,
  fetcher: Fetch,
): Promise<string[]> {
  const found: unknown[] = [];
  for (let at = 0; at < ids.length; at += MOST_IDS) {
    const some = ids.slice(at, at + MOST_IDS).join(',');
    // The key goes in a header: an address is written into logs.
    const response = await fetcher(`${VIDEOS_API}?part=status&maxResults=50&id=${some}`, {
      headers: { 'x-goog-api-key': key },
    });
    if (!response.ok) throw new Error(`YouTube answered ${response.status}`);
    const { items } = JSON.parse(await response.text()) as {
      items?: { id?: unknown; status?: { privacyStatus?: unknown; uploadStatus?: unknown } }[];
    };
    if (!Array.isArray(items)) throw new Error('YouTube’s answer has no list of videos');
    for (const { id, status } of items) {
      if (status?.privacyStatus === 'public' && status.uploadStatus === 'processed') found.push(id);
    }
  }
  return kept(ids, found);
}

/** The ids a site says were public when it was built; none for a site from before there was such a file. */
export async function publicOnSite(
  ids: readonly string[],
  site: string,
  fetcher: Fetch,
): Promise<string[]> {
  const response = await fetcher(`${site}/${PUBLIC_FILE}`);
  if (response.status === 404) return [];
  if (!response.ok) throw new Error(`the site answered ${response.status}`);
  const said: unknown = JSON.parse(await response.text());
  if (!Array.isArray(said)) throw new Error('the site’s file is not a list');
  return kept(ids, said);
}

/** A run of the checks and the build on `main` (ci.yml), as GitHub's API lists it. */
export interface BuildRun {
  readonly status: string;
  readonly event: string;
  readonly created_at: string;
}

/** What to do about the site, and why, in words for the job's log. */
export interface Step {
  readonly build: boolean;
  readonly why: string;
}

/** After a build it started has ended and the site is still not right: how long until another. */
export const TRY_AGAIN_MS = 60 * 60 * 1000;

/**
 * Whether to have the site built again: only when what YouTube says differs from what the site
 * says, and no build is on its way already. A build that did not help is not started again at once.
 */
export function nextStep(
  youTube: readonly string[],
  site: readonly string[],
  runs: readonly BuildRun[],
  now: number,
): Step {
  const come = youTube.filter((id) => !site.includes(id));
  const gone = site.filter((id) => !youTube.includes(id));
  if (come.length + gone.length === 0) {
    return { build: false, why: `the site and YouTube agree: ${site.length} public` };
  }
  const news = [
    ...come.map((id) => `${id} is public now`),
    ...gone.map((id) => `${id} is no longer public`),
  ].join(', ');
  if (runs.some((run) => run.status !== 'completed')) {
    return { build: false, why: `${news}; a build of the site is on its way` };
  }
  const lastOwn = Math.max(
    0,
    ...runs
      .filter((run) => run.event === 'workflow_dispatch')
      .map((run) => Date.parse(run.created_at)),
  );
  if (now - lastOwn < TRY_AGAIN_MS) {
    return { build: false, why: `${news}; a build has just ended, and another waits an hour` };
  }
  return { build: true, why: news };
}
