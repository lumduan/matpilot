/** What a child is shown when a program stops: a picture, the reason, the block, one thing to try. */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { whyStopped, type WhyKind } from '@/lib/blocks/why-stopped';
import { say } from '@/lib/learn/said';
import { WhyPicture } from './WhyPicture';
import { WhyStopped, type StoppedAt } from './WhyStopped';

const MESSAGE = 'ZeroDivisionError: divide by zero';
const draw = (at: StoppedAt | null, message = MESSAGE) => {
  const why = whyStopped(message, []);
  return renderToStaticMarkup(
    createElement(WhyStopped, {
      kind: why?.kind ?? null,
      reason: why ? say(why.reason) : `The program stopped with an error: ${message}`,
      tryThis: why?.tryThis ?? null,
      at,
      message,
      file: 'main.py',
      line: 8,
      testId: 'why',
    }),
  );
};
const text = (html: string) =>
  html
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

describe('why a program stopped, as it is shown', () => {
  it('says the reason, the block to press, one thing to try, and Python’s words last', () => {
    const html = draw({ label: 'It stopped here:', words: 'print 10 ÷ 0', onShow: () => {} });
    expect(html).toMatch(/^<div[^>]*role="alert"[^>]*data-kind="zero"[^>]*><svg/);
    expect(html).toContain('<button');
    expect(text(html.replace(/<svg[\s\S]*?<\/svg>/, ''))).toBe(
      'The robot stopped because a block divides by 0. It stopped here: print 10 ÷ 0 10 apples cannot be shared between 0 friends. Divide by another number. main.py, line 8: ZeroDivisionError: divide by zero',
    );
  });

  it('greys a block that is gone, and has nothing to press on a page without blocks', () => {
    const at = { label: 'It stopped here:', words: 'x'.repeat(200) };
    expect(draw({ ...at, onShow: () => {}, gone: true })).toContain('disabled=""');
    const plain = draw(at);
    expect(plain).not.toContain('<button');
    expect(plain).toContain(`${'x'.repeat(69)}…`);
    expect(draw(null)).not.toContain('It stopped here');
  });

  it('says an error it does not know once, in the words there were', () => {
    const html = draw(null, "NameError: name 'y' isn't defined");
    expect(html).toContain('data-kind="other"');
    expect(html.match(/NameError/g)).toHaveLength(1);
  });

  it('has a picture for every kind', () => {
    const kinds: (WhyKind | null)[] = [
      'empty',
      'lost',
      'zero',
      'number',
      'nothing',
      'whole',
      'order',
      'far',
      'letters',
      'long',
      'carry',
      'memory',
      'itself',
      'big',
      'list',
      null,
    ];
    const drawn = kinds.map((kind) => renderToStaticMarkup(createElement(WhyPicture, { kind })));
    for (const svg of drawn) expect(svg).toMatch(/^<svg[^>]*aria-hidden="true"[^>]*>.+<\/svg>$/);
    // A plug out of its port is one picture, whenever it came out.
    expect(new Set(drawn).size).toBe(kinds.length - 1);
  });
});
