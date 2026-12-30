import { describe, expect, it } from 'vitest';
import { describeTestEnvironment } from './hwtest/environment';
import { problemAddress, problemDetails, problemText } from './problem-report';

const IPAD =
  'Mozilla/5.0 (iPad; CPU OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1';

const details = problemDetails({
  host: 'matpilot.org',
  day: '2026-12-30',
  environment: describeTestEnvironment({ userAgent: IPAD, maxTouchPoints: 5 }),
  width: 820,
  height: 1180,
  touch: true,
  language: 'th',
  offlineCopy: false,
  bluetooth: false,
  usb: false,
});

describe('telling the maintainers about a problem', () => {
  it('writes down what they would ask first', () => {
    expect(details).toBe(
      [
        'Site: matpilot.org on 2026-12-30, shown in th',
        'Offline copy: no',
        'Browser: Safari 17',
        'System: iPadOS',
        'Window: 820 x 1180, touch screen',
        'Bluetooth: no, USB: no',
      ].join('\n'),
    );
  });

  it('opens GitHub’s own page with it, and the questions, filled in', () => {
    const text = problemText(details, {
      did: 'What I did:',
      wanted: 'What I expected:',
      happened: 'สิ่งที่เกิดขึ้น & 100%:',
    });
    const address = new URL(problemAddress(text));
    expect(address.origin + address.pathname).toBe(
      'https://github.com/lumduan/matpilot/issues/new',
    );
    expect(address.searchParams.get('body')).toBe(text);
    expect(text).toContain('Browser: Safari 17');
  });

  it('opens it empty when what was written is too long for an address', () => {
    expect(problemAddress('ก'.repeat(700))).toContain('?body=');
    expect(problemAddress('ก'.repeat(900))).toBe('https://github.com/lumduan/matpilot/issues/new');
  });
});
