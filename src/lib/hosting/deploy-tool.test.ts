import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/** The program that puts the site on Cloudflare Pages (ADR 0032 D2): it runs with the token. */
const read = (path: string) => readFileSync(path, 'utf8');

describe('the deploy job’s tool', () => {
  it('is installed from a lockfile that has a hash for every package, from one place', () => {
    const { dependencies } = JSON.parse(read('scripts/deploy/package.json')) as {
      dependencies: Record<string, string>;
    };
    const { packages } = JSON.parse(read('scripts/deploy/package-lock.json')) as {
      packages: Record<string, { version: string; resolved?: string; integrity?: string }>;
    };
    expect(dependencies.wrangler).toMatch(/^\d+\.\d+\.\d+$/);
    expect(packages['node_modules/wrangler']!.version).toBe(dependencies.wrangler);
    for (const [name, each] of Object.entries(packages)) {
      if (name === '') continue;
      expect(each.integrity, name).toMatch(/^sha512-/);
      expect(each.resolved, name).toMatch(/^https:\/\/registry\.npmjs\.org\//);
    }
  });

  it('is the only package program of the job, with no secret where it is installed', () => {
    const ci = read('.github/workflows/ci.yml');
    const deploy = ci.slice(ci.indexOf('\n  deploy:'));
    expect(deploy).not.toMatch(/\bnpx\b|\bnpm (?:i|install|exec)\b|pnpm/);
    const install = deploy.split(/\n(?= {6}- name: )/).filter((step) => step.includes('npm ci'));
    expect(install).toHaveLength(1);
    expect(install[0]).toContain('--ignore-scripts');
    expect(install[0]).not.toMatch(/secrets\./);
  });
});
