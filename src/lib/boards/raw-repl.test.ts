import { describe, expect, it } from 'vitest';
import { BoardPort } from './board-port';
import { FakeBoard, type FakeOptions } from './fake-board';
import { RawRepl } from './raw-repl';

const FAST = { greetingMs: 60, tries: 3, quietMs: 5, answerMs: 300, pieceMs: 0, stopMs: 60 };

async function connected(options: FakeOptions = {}) {
  const board = new FakeBoard(options);
  const port = new BoardPort(board, { resetMs: 1 });
  await port.open();
  return { board, port, repl: new RawRepl(port, FAST) };
}

describe('MicroPython’s raw REPL', () => {
  it('stops nothing that is not running, enters, and leaves', async () => {
    const { board, repl } = await connected();
    expect((await repl.enter()).interrupted).toBe(false);
    expect(board.mode).toBe('raw');
    await repl.leave();
    expect(board.mode).toBe('friendly');
    expect(board.softResets).toBe(0);
  });

  it('says when it stopped the board’s own program', async () => {
    const { repl } = await connected({ busy: true });
    expect((await repl.enter()).interrupted).toBe(true);
  });

  it('keeps output and error apart, and gives the output as it comes', async () => {
    const { repl } = await connected({
      engine: async (_source, io) => {
        io.print('one\n');
        await io.sleep(5);
        io.print('สอง\n');
        return 'Traceback (most recent call last):\nValueError: no\n';
      },
    });
    await repl.enter();
    const heard: string[] = [];
    const error = await repl.run('x', { onOutput: (text) => heard.push(text) });
    expect(heard.join('')).toBe('one\nสอง\n');
    expect(error).toContain('ValueError: no');
  });

  it('never sends more than the board has room for, whatever its window', async () => {
    const program = `# ${'x'.repeat(3000)}\nprint('é')`;
    for (const window of [1, 7, 128, 1024]) {
      const { board, repl } = await connected({ window });
      await repl.enter();
      await repl.run(program);
      expect(new TextDecoder().decode(bytes(board.programs[0]!))).toBe(program);
    }
  });

  it('sends the program the older way when there is no raw-paste mode', async () => {
    for (const rawPaste of ['refused', 'old'] as const) {
      const { board, repl } = await connected({ rawPaste });
      await repl.enter();
      const program = `print(1)\n${'#'.repeat(700)}`;
      expect(await repl.run(program)).toBe('');
      expect(board.programs).toEqual([program]);
      expect(board.softResets).toBe(0);
    }
  });

  it('stops a program with Ctrl-C, and runs the next one after it', async () => {
    const { board, repl } = await connected({
      engine: async (_source, io) => {
        for (;;) await io.sleep(1000);
      },
    });
    await repl.enter();
    const run = repl.run('while True: pass');
    expect(await repl.stop()).toBe(true);
    expect(await run).toContain('KeyboardInterrupt');
    const next = repl.run('again');
    await repl.stop();
    await next;
    expect(board.programs).toEqual(['while True: pass', 'again']);
  });

  it('stops the program it was asked to stop, and never the next one', async () => {
    const { board, repl } = await connected({
      engine: (source, io) => io.sleep(source === 'one' ? 100_000 : 150).then(() => ''),
    });
    await repl.enter();
    const one = repl.run('one');
    const stop = repl.stop();
    await one;
    // The next program starts before `stop` has looked again.
    expect(await repl.run('two')).toBe('');
    expect(await stop).toBe(true);
    expect(board.programs).toEqual(['one', 'two']);
  });

  it('waits for the whole program before Ctrl-C, so half of one never runs', async () => {
    const { board, repl } = await connected({
      window: 4,
      engine: (_s, io) => io.sleep(1000).then(() => ''),
    });
    await repl.enter();
    const run = repl.run('a'.repeat(500));
    void repl.stop();
    await run;
    expect(board.programs).toEqual(['a'.repeat(500)]);
  });

  it('sends another Ctrl-C at once when one was printed inside a callback', async () => {
    const { board, repl } = await connected({
      swallowed: 12,
      engine: (_source, io) => io.sleep(100_000).then(() => ''),
    });
    await repl.enter();
    const run = repl.run('callbacks');
    // Twelve waits would be four times the time there is.
    expect(await repl.stop()).toBe(true);
    expect(await run).toContain('KeyboardInterrupt');
    expect(board.interrupts).toBe(13);
  });

  it('never sends another while a program may be tidying up', async () => {
    const { board, port } = await connected({
      engine: async (_source, io) => {
        try {
          for (;;) await io.sleep(1000);
        } finally {
          io.print('KeyboardInterrupt\n');
          await new Promise((resolve) => setTimeout(resolve, 150));
          io.print('tidied up\n');
        }
      },
    });
    const repl = new RawRepl(port, { ...FAST, stopMs: 1000 });
    await repl.enter();
    let printed = '';
    const run = repl.run('slow finally', { onOutput: (text) => (printed += text) });
    expect(await repl.stop()).toBe(true);
    await run;
    expect(printed).toContain('tidied up');
    expect(board.interrupts).toBe(1);
  });

  it('says when a program does not stop', async () => {
    const { repl } = await connected({
      deaf: true,
      engine: (_source, io) => io.sleep(100_000).then(() => ''),
    });
    await repl.enter();
    void repl.run('deaf').catch(() => undefined);
    expect(await repl.stop()).toBe(false);
    expect(repl.running).toBe(true);
  });

  it('empties what is left in the line before the next program', async () => {
    const { board, port, repl } = await connected();
    await repl.enter();
    await port.write(bytes('...'));
    await repl.run('print(1)');
    expect(board.programs).toEqual(['print(1)']);
  });

  it('says a silent board is silent, and shows what another one said', async () => {
    const silent = await connected({ kind: 'other' });
    await expect(silent.repl.enter()).rejects.toMatchObject({ code: 'silent' });
    const other = await connected({ kind: 'other' });
    other.board.send('Hello from another program\r\n');
    await expect(other.repl.enter()).rejects.toMatchObject({
      code: 'garbled',
      seen: 'Hello from another program\n',
    });
  });

  it('does not follow a program that prints the end mark itself', async () => {
    const { repl } = await connected({
      engine: (_source, io) => {
        io.print('a\x04b\x04c');
        return Promise.resolve('');
      },
    });
    await repl.enter();
    await expect(repl.run('x')).rejects.toMatchObject({ code: 'garbled' });
    expect((await repl.enter()).interrupted).toBe(false);
  });

  it('ends at once when the cable is pulled: entering, sending, and running', async () => {
    const entering = await connected({ kind: 'other' });
    const enter = entering.repl.enter();
    entering.board.unplug();
    await expect(enter).rejects.toMatchObject({ code: 'lost' });

    const sending = await connected({ unplugAfter: 500 });
    await sending.repl.enter();
    await expect(sending.repl.run('y'.repeat(2000))).rejects.toMatchObject({ code: 'lost' });

    const running = await connected({ engine: (_s, io) => io.sleep(100_000).then(() => '') });
    await running.repl.enter();
    const run = running.repl.run('z', { onStart: () => running.board.unplug() });
    await expect(run).rejects.toMatchObject({ code: 'lost' });
  });
});

const bytes = (text: string) => Uint8Array.from(text, (char) => char.charCodeAt(0));
