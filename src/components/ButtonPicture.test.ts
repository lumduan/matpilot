/**
 * The bars' buttons (the maintainer's ask of 2026-12-30): every picture draws something, says
 * nothing of its own (the word beside it is the button's name), and can be seen on its colour.
 */
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { BUTTON_PICTURES, BUTTON_TONES, ButtonPicture, tonedClass } from './ButtonPicture';

const css = readFileSync(join(__dirname, '..', 'app', 'globals.css'), 'utf8');

/** WCAG 2 contrast between two `#rrggbb` colours. */
function contrast(one: string, other: string): number {
  const light = (hex: string) => {
    const [r, g, b] = [1, 3, 5].map((at) => {
      const c = parseInt(hex.slice(at, at + 2), 16) / 255;
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
  };
  const [low, high] = [light(one), light(other)].sort((a, b) => a - b);
  return (high! + 0.05) / (low! + 0.05);
}

describe('a button’s picture', () => {
  it.each(BUTTON_PICTURES)('%s draws something, without words', (name) => {
    const html = renderToStaticMarkup(createElement(ButtonPicture, { name }));
    expect(html).toContain('aria-hidden="true"');
    expect(html).toMatch(/<(path|rect|circle|ellipse|img)\b/);
    expect(html).not.toMatch(/<(text|title)\b/);
  });

  it('Python’s is the Python Software Foundation’s own logo, unchanged, with its ™', () => {
    const file = readFileSync(join(__dirname, '..', '..', 'public', 'python-logo.svg'));
    expect(createHash('sha256').update(file).digest('hex')).toBe(
      'baec8662a1461c2cacc326b54d2727cb2f1ce07ba02d00f5b826d035104f649f',
    );
    const html = renderToStaticMarkup(createElement(ButtonPicture, { name: 'python' }));
    expect(html).toContain('src="/python-logo.svg"');
    expect(/\.python-logo::after \{([^}]*)\}/.exec(css)?.[1]).toContain("content: '™'");
  });

  it.each(BUTTON_TONES)('%s has a colour its picture shows on', (tone) => {
    const rule = new RegExp(`\\.toned-${tone} \\{([^}]*)\\}`).exec(css)?.[1] ?? '';
    const ground = /--tone: (#[0-9a-f]{6});/.exec(rule)?.[1];
    const ink = /--tone-ink: (#[0-9a-f]{6});/.exec(rule)?.[1] ?? '#ffffff';
    expect(ground).toBeDefined();
    expect(contrast(ground!, ink)).toBeGreaterThanOrEqual(3);
    expect(tonedClass(tone)).toBe(`toned toned-${tone}`);
  });
});
