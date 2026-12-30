#!/usr/bin/env node
// The Learn units' lesson clips (docs/adr/0030-lesson-videos.md): not in git, but assets of a
// GitHub Release, listed with each file's size and SHA-256 in src/lib/learn/lessons/clips.json.
//
//   node scripts/lesson-clips.mjs                     fetch every file on the list into
//                                                     public/lessons/ (gitignored), so `next dev`,
//                                                     a local build, the e2e checks and the preview
//                                                     image have them; a file already there and
//                                                     right is kept, and a clip's file of an
//                                                     earlier list is removed
//   node scripts/lesson-clips.mjs --into out/lessons  the same into the built site: CI's deploy job
//                                                     runs this before it uploads out/ to Pages
//   node scripts/lesson-clips.mjs --from <folder>     copy them from a folder instead (the clips'
//                                                     own copies), still checked against the list
//   node scripts/lesson-clips.mjs --check [--into d]  only check what is there
//   node scripts/lesson-clips.mjs --make-list <folder> --release <tag>
//                                                     write the list from a folder of clips, for a
//                                                     new release (a maintainer's step, ADR 0030)
//
// Every file is checked against its size and SHA-256 before it is kept; a wrong one stops the
// script with exit code 1, and nothing wrong is left in the folder. It imports nothing but Node.js
// itself and reads the list as data, so CI's deploy job can run it from a sparse checkout with no
// packages installed and no secret in its step.

import { createHash } from 'node:crypto';
import {
  createReadStream,
  existsSync,
  mkdirSync,
  readdirSync,
  renameSync,
  rmSync,
  statSync,
} from 'node:fs';
import { copyFile, readFile, writeFile } from 'node:fs/promises';
import { basename, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const LIST = fileURLToPath(new URL('../src/lib/learn/lessons/clips.json', import.meta.url));
/** Cloudflare Pages' limit for one file (ADR 0032 D5): 25 MiB. */
const MAX_BYTES = 25 * 1024 * 1024;
/**
 * The files a release holds for each unit: its clip in each language with that voice in it (ADR
 * 0030 D5 since 2026-12-18 ~19:00), its captions in each language, and its still.
 */
const KINDS = ['.en.mp4', '.th.mp4', '.en.vtt', '.th.vtt', '.jpg'];
const NAME =
  /^(u\d\d-[a-z]+(\.(en|th)\.(mp4|vtt)|\.jpg)|install-pybricks(\.(en|th)\.mp4|\.jpg)|guide-[a-z-]+\.(en|th)\.(mp4|jpg))$/;
/** Any lesson clip's file, of this list or an earlier one (and a fetch's leftover `.part`). */
const ANY_CLIP = /^(u\d\d-[a-z]+|install-pybricks|guide-[a-z-]+)\./;
const AT_ONCE = 4;
/**
 * How long to wait before each new try, in seconds. GitHub now and then refuses every download of
 * a machine for a minute or two (on 2026-12-28 a preview was not deployed for it: 403 for all 93
 * files, given up after 6 seconds), so the last waits are long.
 */
const WAITS = [2, 5, 20, 60, 90];

function option(name) {
  const index = process.argv.indexOf(name);
  return index === -1 ? undefined : process.argv[index + 1];
}

function sha256(path) {
  return new Promise((resolve, reject) => {
    const hash = createHash('sha256');
    createReadStream(path)
      .on('data', (chunk) => hash.update(chunk))
      .on('error', reject)
      .on('end', () => resolve(hash.digest('hex')));
  });
}

/** Whether a file on disk is the one on the list. */
async function isRight(path, file) {
  return (
    existsSync(path) && statSync(path).size === file.bytes && (await sha256(path)) === file.sha256
  );
}

async function readList() {
  const list = JSON.parse(await readFile(LIST, 'utf8'));
  const problems = [];
  if (!/^[\w.-]+\/[\w.-]+$/.test(list.repository ?? '')) problems.push('no repository');
  if (!/^[\w.-]+$/.test(list.release ?? '')) problems.push('no release tag');
  for (const file of list.files ?? []) {
    if (!NAME.test(file.name)) problems.push(`${file.name}: not a lesson clip's name`);
    if (file.release !== undefined && !/^[\w.-]+$/.test(file.release))
      problems.push(`${file.name}: not a release tag`);
    if (!/^[0-9a-f]{64}$/.test(file.sha256)) problems.push(`${file.name}: no SHA-256`);
    if (!(file.bytes > 0 && file.bytes <= MAX_BYTES))
      problems.push(`${file.name}: ${file.bytes} bytes, not 1 byte to 25 MiB`);
  }
  if (problems.length > 0) throw new Error(`${LIST}: ${problems.join('; ')}`);
  return list;
}

/** Fetches one file of the release into `into`, checked, through a temporary name. */
async function fetchOne(list, file, into, from) {
  const path = join(into, file.name);
  if (await isRight(path, file)) return 'kept';
  const part = `${path}.part`;
  for (let attempt = 0; ; attempt++) {
    try {
      if (from) {
        await copyFile(join(from, file.name), part);
      } else {
        const url = `https://github.com/${list.repository}/releases/download/${encodeURIComponent(file.release ?? list.release)}/${encodeURIComponent(file.name)}`;
        const response = await fetch(url, { redirect: 'follow' });
        if (!response.ok) throw new Error(`${url}: ${response.status} ${response.statusText}`);
        await writeFile(part, Buffer.from(await response.arrayBuffer()));
      }
      if (!(await isRight(part, file))) {
        throw new Error(`${file.name} is not the file on the list (size or SHA-256 differs)`);
      }
      renameSync(part, path);
      return from ? 'copied' : 'fetched';
    } catch (error) {
      rmSync(part, { force: true });
      if (from || attempt >= WAITS.length) throw error;
      await new Promise((resolve) => setTimeout(resolve, 1000 * WAITS[attempt]));
    }
  }
}

async function fetchAll(into, from) {
  const list = await readList();
  mkdirSync(into, { recursive: true });
  const queue = [...list.files];
  const done = { kept: 0, fetched: 0, copied: 0 };
  const failures = [];
  await Promise.all(
    Array.from({ length: AT_ONCE }, async () => {
      for (let file = queue.shift(); file; file = queue.shift()) {
        try {
          done[await fetchOne(list, file, into, from)]++;
        } catch (error) {
          failures.push(error instanceof Error ? error.message : String(error));
          // One file short is enough to stop: waiting as long for each of the others would only
          // use up the job's time.
          if (!from) queue.length = 0;
        }
      }
    }),
  );
  if (failures.length > 0) throw new Error(failures.join('\n'));
  // A clip's file from an earlier list (an earlier release's names) goes, so the folder holds the
  // list and nothing else.
  const listed = new Set(list.files.map((file) => file.name));
  const old = readdirSync(into).filter((name) => ANY_CLIP.test(name) && !listed.has(name));
  for (const name of old) rmSync(join(into, name), { force: true });
  const bytes = list.files.reduce((sum, file) => sum + file.bytes, 0);
  console.log(
    `Lesson clips (${list.release}): ${list.files.length} files, ${(bytes / 1e6).toFixed(1)} MB in ${into}; ` +
      `${done.fetched} fetched, ${done.copied} copied, ${done.kept} already there` +
      (old.length > 0 ? `, ${old.length} from an earlier list removed.` : '.'),
  );
}

async function check(into) {
  const list = await readList();
  const wrong = [];
  for (const file of list.files) {
    if (!(await isRight(join(into, file.name), file))) wrong.push(file.name);
  }
  const listed = new Set(list.files.map((file) => file.name));
  const extra = existsSync(into) ? readdirSync(into).filter((name) => !listed.has(name)) : [];
  if (wrong.length > 0 || extra.length > 0) {
    throw new Error(
      [
        wrong.length > 0 ? `missing or not as listed: ${wrong.join(', ')}` : '',
        extra.length > 0 ? `not on the list: ${extra.join(', ')}` : '',
      ]
        .filter(Boolean)
        .join('\n'),
    );
  }
  console.log(`Lesson clips: all ${list.files.length} files in ${into} are as listed.`);
}

async function makeList(folder, release) {
  if (!release || !/^[\w.-]+$/.test(release)) throw new Error('--release <tag> is needed');
  const previous = JSON.parse(await readFile(LIST, 'utf8').catch(() => '{}'));
  // A clip with a release of its own keeps it: only the units' clips are listed anew.
  const kept = (previous.files ?? []).filter((file) => file.release !== undefined);
  const names = readdirSync(folder)
    .filter((name) => NAME.test(name) && !kept.some((file) => file.name === name))
    .sort();
  const units = new Set(names.map((name) => name.slice(0, name.indexOf('.'))));
  for (const unit of units) {
    for (const kind of KINDS) {
      if (!names.includes(`${unit}${kind}`))
        throw new Error(`${unit}${kind} is missing in ${folder}`);
    }
  }
  const files = [];
  for (const name of names) {
    const bytes = statSync(join(folder, name)).size;
    if (bytes > MAX_BYTES) throw new Error(`${name} is ${bytes} bytes, more than Pages' 25 MiB`);
    files.push({ name, bytes, sha256: await sha256(join(folder, name)) });
  }
  files.push(...kept);
  const list = {
    repository: previous.repository ?? 'lumduan/matpilot',
    release,
    files,
  };
  await writeFile(LIST, `${JSON.stringify(list, null, 2)}\n`);
  console.log(
    `${basename(LIST)}: ${files.length} files of ${units.size} units, release ${release}.`,
  );
}

const into = option('--into') ?? join('public', 'lessons');
try {
  if (process.argv.includes('--make-list')) {
    await makeList(option('--make-list'), option('--release'));
  } else if (process.argv.includes('--check')) {
    await check(into);
  } else {
    await fetchAll(into, option('--from'));
  }
} catch (error) {
  console.error(`Lesson clips: ${error instanceof Error ? error.message : String(error)}`);
  process.exit(1);
}
