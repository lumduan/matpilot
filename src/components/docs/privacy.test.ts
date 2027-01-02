import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { PROVIDERS } from '@/lib/ai/providers';
import { CSP_DIRECTIVES } from '@/lib/csp';

/** Who receives something from the pages, by the address the policy lets them contact. */
const WHO = new Map([
  ['https://api.github.com', 'GitHub'],
  ...PROVIDERS.map((provider) => [provider.origin, provider.name.split(' ')[0]!] as const),
]);

describe('the Privacy page (/docs/privacy)', () => {
  it.each([
    ['English', 'src/app/(site)/docs/privacy/page.tsx'],
    ['Thai', 'src/components/docs/th/privacy.tsx'],
    ['Spanish', 'src/components/docs/es/privacy.tsx'],
  ])('names everyone the site may send something to, in %s', (_, path) => {
    const page = readFileSync(path, 'utf8');
    const connect = CSP_DIRECTIVES.find((directive) => directive.startsWith('connect-src'))!;
    const sites = connect.split(' ').slice(1);
    expect(sites).toContain("'self'");
    for (const site of sites.filter((each) => each !== "'self'")) {
      // A new site fails here: say on the page what goes there and when, and change its date.
      expect(WHO.has(site), `${site} is not on the Privacy page`).toBe(true);
      expect(page).toContain(WHO.get(site));
    }
  });
});
