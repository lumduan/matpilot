import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/**
 * Which runs of .github/workflows/ci.yml put a build on Cloudflare Pages, and as which branch (ADR
 * 0032 D6): the workflow's own two expressions, worked out here as GitHub works them out.
 */
const CI = readFileSync('.github/workflows/ci.yml', 'utf8');
const DEPLOY = CI.slice(CI.indexOf('\n  deploy:'));

interface Run {
  readonly event_name: 'push' | 'pull_request' | 'workflow_dispatch';
  readonly ref: string;
  readonly head_ref: string;
  /** The repository the pull request's branch is in. */
  readonly from?: string;
}

const REPOSITORY = 'lumduan/matpilot';

/** One of the workflow's expressions as JavaScript, which its operators are too. */
function work(expression: string, run: Run): unknown {
  const github = {
    event_name: run.event_name,
    ref: run.ref,
    ref_name: run.ref.replace(/^refs\/(heads|pull)\//, ''),
    head_ref: run.head_ref,
    repository: REPOSITORY,
    event: { pull_request: { head: { repo: { full_name: run.from ?? REPOSITORY } } } },
  };
  return new Function('github', `return (${expression});`)(github);
}

const rule = /\n    if: >-\n((?: {6}.*\n)+)/.exec(DEPLOY)?.[1];
const branch = /\n\s+BRANCH: \$\{\{ (.+?) \}\}\n/.exec(DEPLOY)?.[1];

const push = (name: string): Run => ({
  event_name: 'push',
  ref: `refs/heads/${name}`,
  head_ref: '',
});
const pull = (name: string, from?: string): Run => ({
  event_name: 'pull_request',
  ref: 'refs/pull/7/merge',
  head_ref: name,
  ...(from ? { from } : {}),
});

describe('what is deployed to Cloudflare Pages', () => {
  it('is found in the workflow as this test reads it', () => {
    expect(rule).toBeDefined();
    expect(branch).toBeDefined();
  });

  it('is a push to main or dev, as that branch, and a pull request as its own', () => {
    for (const [run, name] of [
      [push('main'), 'main'],
      [push('dev'), 'dev'],
      [pull('feat/x'), 'feat/x'],
    ] as const) {
      expect(work(rule!, run), name).toBe(true);
      expect(work(branch!, run), name).toBe(name);
    }
  });

  it('is never a pull request as production or the dev site', () => {
    for (const run of [pull('main'), pull('dev'), pull('feat/x', 'somebody/matpilot')])
      expect(work(rule!, run), run.head_ref).toBe(false);
    expect(work(rule!, push('feat/x'))).toBe(false);
  });
});
