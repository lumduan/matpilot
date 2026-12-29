import { describe, expect, it, vi } from 'vitest';
import { canSend, send } from './send';

const LINK = { title: 'Go home', url: 'https://matpilot.org/learn/play#level=1.AAAA.z' };
const failing = (name: string) => ({
  share: () => Promise.reject(Object.assign(new Error('no'), { name })),
});

describe('the device’s own share sheet', () => {
  it('is offered only where the browser has it and takes this link', () => {
    const share = () => Promise.resolve();
    expect(canSend({}, LINK)).toBe(false);
    expect(canSend({ share }, LINK)).toBe(true);
    expect(canSend({ share, canShare: () => false }, LINK)).toBe(false);
    expect(canSend({ share, canShare: ({ url }) => url === LINK.url }, LINK)).toBe(true);
  });

  it('gets the link and its name, and nothing else', async () => {
    const share = vi.fn(() => Promise.resolve());
    expect(await send({ share }, { ...LINK, extra: 'x' } as typeof LINK)).toBe('sent');
    expect(share).toHaveBeenCalledExactlyOnceWith(LINK);
  });

  it('put away, it says nothing; refused, it says so', async () => {
    expect(await send(failing('AbortError'), LINK)).toBe('closed');
    expect(await send(failing('InvalidStateError'), LINK)).toBe('closed');
    expect(await send(failing('NotAllowedError'), LINK)).toBe('refused');
    expect(await send(failing('DataError'), LINK)).toBe('refused');
  });
});
