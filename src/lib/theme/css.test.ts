import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/**
 * The style sheet's dark rules follow the light or dark choice (src/lib/theme/): each is written
 * twice, under `:root[data-theme='dark']` and, inside `@media (prefers-color-scheme: dark)`, under
 * `:root:not([data-theme='light'])`. These tests keep the two copies the same, and fail on a dark
 * rule that would ignore the choice.
 */

const CHOSEN = ":root[data-theme='dark']";
const DEVICE = ":root:not([data-theme='light'])";
const DEVICE_DARK = '(prefers-color-scheme: dark)';

interface Rule {
  /** The selector, one space between its parts. */
  readonly selector: string;
  /** The declarations, one space between them. */
  readonly body: string;
  /** The condition of the `@media` it is in, or null at the top. */
  readonly media: string | null;
}

/** The style rules of a style sheet, at the top and inside `@media`; `@keyframes` left out. */
function rulesOf(css: string, media: string | null = null): Rule[] {
  const found: Rule[] = [];
  let at = 0;
  while (at < css.length) {
    const open = css.indexOf('{', at);
    if (open < 0) break;
    let depth = 1;
    let close = open + 1;
    for (; close < css.length && depth > 0; close += 1) {
      if (css[close] === '{') depth += 1;
      else if (css[close] === '}') depth -= 1;
    }
    const prelude = css.slice(at, open).replace(/\s+/g, ' ').trim();
    const body = css.slice(open + 1, close - 1);
    if (prelude.startsWith('@media ')) {
      found.push(...rulesOf(body, prelude.slice('@media '.length)));
    } else if (!prelude.startsWith('@')) {
      found.push({ selector: prelude, body: body.replace(/\s+/g, ' ').trim(), media });
    }
    at = close;
  }
  return found;
}

const css = readFileSync('src/app/globals.css', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const rules = rulesOf(css);

/** A rule's selectors, each without `prefix` and the space after it; null if one lacks it. */
function under(prefix: string, selector: string): string[] | null {
  const parts = selector.split(',').map((part) => part.trim());
  if (!parts.every((part) => part === prefix || part.startsWith(`${prefix} `))) return null;
  return parts.map((part) => part.slice(prefix.length).trim());
}

describe('the dark rules of the style sheet', () => {
  const chosen = rules.filter((rule) => rule.media === null && rule.selector.startsWith(CHOSEN));
  const device = rules.filter((rule) => rule.media === DEVICE_DARK);

  it('are there, both ways', () => {
    expect(chosen.length).toBeGreaterThanOrEqual(4);
    expect(device.length).toBe(chosen.length);
  });

  it('hold, on a dark device, only where the choice is not light', () => {
    for (const rule of device) {
      expect(under(DEVICE, rule.selector), rule.selector).not.toBeNull();
    }
  });

  it('say the same when chosen as when the device is dark', () => {
    const key = (prefix: string, rule: Rule) =>
      `${under(prefix, rule.selector)?.join(', ')} {${rule.body}}`;
    const fromChoice = chosen.map((rule) => key(CHOSEN, rule)).sort();
    const fromDevice = device.map((rule) => key(DEVICE, rule)).sort();
    expect(fromDevice).toEqual(fromChoice);
  });

  it('are the only rules that ask the device for its theme', () => {
    const others = rules.filter(
      (rule) =>
        rule.media !== null &&
        rule.media !== DEVICE_DARK &&
        /prefers-color-scheme/.test(rule.media),
    );
    expect(others).toEqual([]);
  });

  it('keep form controls and scroll bars in the theme shown', () => {
    const body = (selector: string, media: string | null = null) =>
      rules.find((rule) => rule.selector === selector && rule.media === media)?.body ?? '';
    expect(body(':root')).toContain('color-scheme: light dark;');
    expect(body(":root[data-theme='light']")).toContain('color-scheme: light;');
    expect(body(CHOSEN)).toContain('color-scheme: dark;');
    expect(body(DEVICE, DEVICE_DARK)).toContain('color-scheme: dark;');
  });
});

/** package.json's `browserslist`: Chrome 98, Firefox 114 and Safari 15.4 are the oldest. */
describe('the units of the style sheet', () => {
  it('are ones that the oldest browsers have', () => {
    // lh: Chrome 109, Firefox 120, Safari 16.4. svh, lvh, and the units of a container: Chrome 108, 105.
    const newer = rules.filter((rule) =>
      /\d(r?lh|[sl]v[hw]|cq(w|h|i|b|min|max))\b/.test(rule.body),
    );
    expect(newer.map(({ selector }) => selector)).toEqual([]);
  });

  it('have vh before each dvh, for Chrome 98 to 107', () => {
    const alone = rules.flatMap(({ selector, body }) => {
      const said = body.split(';').map((declaration) => declaration.trim());
      return said
        .filter((each) => /\ddvh\b/.test(each))
        .filter((each) => !said.slice(0, said.indexOf(each)).includes(each.replaceAll('dvh', 'vh')))
        .map((each) => `${selector} { ${each} }`);
    });
    expect(alone).toEqual([]);
  });
});
