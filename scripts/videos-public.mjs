// Which of MatPilot's videos are public on YouTube (docs/adr/0051-films-follow-youtube.md). It runs
// on GitHub and in the build, never in a visitor's browser. The thinking is in
// src/lib/video-programs/public.ts, with its tests.
//
//   node scripts/videos-public.mjs             Before a build (.github/workflows/ci.yml): prints
//                                              VIDEOS_PUBLIC=<id>,<id> for the build's environment.
//   node scripts/videos-public.mjs --look      About every ten minutes (.github/workflows/videos.yml):
//                                              when YouTube and the live site differ, has the site
//                                              built again.
//   node scripts/videos-public.mjs --into out  After a build (pnpm build): writes what the site says
//                                              of itself, out/videos-public.json.
//
// YOUTUBE_API_KEY is a key for public data only (a GitHub secret). Without it, as on a pull request,
// a build takes the live site's own answer.
import { appendFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  PUBLIC_FILE,
  nextStep,
  publicOnSite,
  publicOnYouTube,
} from '../src/lib/video-programs/public.ts';
import { LISTED_VIDEOS, MATPILOT_VIDEOS } from '../src/lib/videos.ts';

/** The live site by its host's own name, which has no rule of the domain's in front of it. */
const SITE = 'https://matpilot.pages.dev';
const KEY = process.env.YOUTUBE_API_KEY ?? '';
const IDS = LISTED_VIDEOS.map((video) => video.id);
const say = (text) => console.error(`videos: ${text}`);
const wait = (seconds) => new Promise((done) => setTimeout(done, seconds * 1000));
const fetcher = (url, init) =>
  fetch(url, { ...init, cache: 'no-store', signal: AbortSignal.timeout(20_000) });

/** Asked three times before it is believed that nobody answers. */
async function asked(what) {
  for (let turn = 1; ; turn += 1) {
    try {
      return await what();
    } catch (error) {
      say(error instanceof Error ? error.message : String(error));
      if (turn === 3) throw error;
      await wait(5 * turn);
    }
  }
}
const youTube = () => asked(() => publicOnYouTube(IDS, KEY, fetcher));
const site = () => asked(() => publicOnSite(IDS, SITE, fetcher));

async function forTheBuild() {
  if (IDS.length === 0) return [];
  if (KEY) {
    try {
      return await youTube();
    } catch {
      say('YouTube does not answer: taking what the live site says');
    }
  }
  try {
    return await site();
  } catch (error) {
    // A release must never take the films off the site because a line was down.
    if (process.env.GITHUB_REF === 'refs/heads/main') throw error;
    say('the live site does not answer either: built with no video');
    return [];
  }
}

async function gitHub(path, body) {
  const response = await fetch(
    `https://api.github.com/repos/${process.env.GITHUB_REPOSITORY}${path}`,
    {
      method: body ? 'POST' : 'GET',
      headers: {
        accept: 'application/vnd.github+json',
        authorization: `Bearer ${process.env.GITHUB_TOKEN}`,
      },
      body: body && JSON.stringify(body),
    },
  );
  if (!response.ok) throw new Error(`GitHub answered ${response.status} to ${path}`);
  return body ? null : response.json();
}

/** Has the workflow's second job wait and then start the next look, whatever becomes of this one. */
async function sayAgain() {
  if (!process.env.GITHUB_OUTPUT) return;
  try {
    const { workflow_runs: waiting } = await gitHub(
      '/actions/workflows/videos.yml/runs?status=waiting&per_page=5',
    );
    if (waiting.length > 0) return say('the next look is waiting its turn already');
  } catch (error) {
    // Then the workflow's own rule keeps the waiting looks to one.
    say(error instanceof Error ? error.message : String(error));
  }
  const looked = Math.floor(Date.now() / 1000);
  appendFileSync(process.env.GITHUB_OUTPUT, `again=yes\nlooked=${looked}\n`);
}

async function look() {
  if (IDS.length === 0) return say('no video is on the list yet');
  if (!KEY) {
    // Said on the run's page, not a failure: that would be a letter to the maintainer at every look.
    console.log(
      '::warning::Videos are on the list, and the repository has no secret YOUTUBE_API_KEY.',
    );
    return;
  }
  await sayAgain();
  const live = await site();
  let now = await youTube();
  if (live.some((id) => !now.includes(id))) {
    // Taking a film off again is believed only when YouTube says so twice.
    await wait(60);
    const again = await youTube();
    now = IDS.filter((id) => now.includes(id) || again.includes(id));
  }
  const { workflow_runs: runs } = await gitHub(
    '/actions/workflows/ci.yml/runs?branch=main&per_page=20',
  );
  const step = nextStep(now, live, runs, Date.now());
  say(step.why);
  if (!step.build) return;
  await gitHub('/actions/workflows/ci.yml/dispatches', { ref: 'main' });
  say('the site is being built again');
}

const [mode, folder] = process.argv.slice(2);
if (mode === '--into' && folder) {
  const ids = MATPILOT_VIDEOS.map((video) => video.id);
  writeFileSync(join(folder, PUBLIC_FILE), `${JSON.stringify(ids)}\n`);
} else if (mode === '--look') {
  try {
    await look();
  } catch (error) {
    // The next look is in ten minutes. GitHub writes a letter for a run that fails: so a fault that
    // stays, such as a key that no longer works, fails it in one short part of the day only.
    console.log(`::warning::Not looked: ${error instanceof Error ? error.message : error}.`);
    const now = new Date();
    if (now.getUTCHours() === 1 && now.getUTCMinutes() < 12) process.exitCode = 1;
  }
} else if (mode === undefined) {
  console.log(`VIDEOS_PUBLIC=${(await forTheBuild()).join(',')}`);
} else {
  throw new Error('usage: videos-public.mjs [--look | --into <folder>]');
}
