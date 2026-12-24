import { describe, expect, it } from 'vitest';
import { BOARD_USB_VENDORS, BoardPort, chooseBoard, type BoardSerialLike } from './board-port';
import { FakeBoard } from './fake-board';

const listen = (port: BoardPort) => {
  let text = '';
  port.onBytes((bytes) => (text += new TextDecoder().decode(bytes)));
  return () => text;
};
const soon = () => new Promise((resolve) => setTimeout(resolve, 5));

describe('choosing a port', () => {
  it('shows the likely ports, or every one when asked', async () => {
    const asked: unknown[] = [];
    const serial: BoardSerialLike = {
      requestPort: (options) => {
        asked.push(options?.filters?.length);
        return Promise.resolve(new FakeBoard());
      },
    };
    await chooseBoard(serial);
    await chooseBoard(serial, true);
    expect(asked).toEqual([BOARD_USB_VENDORS.length, undefined]);
  });

  it('tells a closed list from a browser that says no', async () => {
    const failing = (name: string): BoardSerialLike => ({
      requestPort: () => Promise.reject(new DOMException('', name)),
    });
    await expect(chooseBoard(failing('NotFoundError'))).rejects.toMatchObject({
      code: 'cancelled',
    });
    await expect(chooseBoard(failing('SecurityError'))).rejects.toMatchObject({ code: 'blocked' });
  });
});

describe('the port’s two control lines', () => {
  it('are on while it is open, and never reset the board on the way in or out', async () => {
    const board = new FakeBoard();
    const port = new BoardPort(board);
    await port.open();
    expect(board.signals).toEqual(['DTR on', 'RTS on']);
    await port.close();
    expect(board.signals).toEqual(['DTR on', 'RTS on', 'RTS off', 'DTR off']);
    expect([board.resets, board.bootLoaders, board.closed]).toEqual([0, 0, 1]);
  });

  it('restart it into its own program, never its boot loader', async () => {
    const board = new FakeBoard({ bootText: 'ets Jul 29 2019 12:21:46\r\n' });
    const port = new BoardPort(board, { resetMs: 1 });
    const heard = listen(port);
    await port.open();
    await port.restart();
    await soon();
    expect([board.resets, board.bootLoaders]).toEqual([1, 0]);
    expect(heard()).toContain('ets Jul 29 2019');
  });

  it('never send a board with USB in its chip to the boot loader', async () => {
    const board = new FakeBoard({ nativeUsb: true });
    const port = new BoardPort(board, { resetMs: 1 });
    await port.open();
    await port.restart();
    await port.restart(true);
    await port.restart();
    await port.close();
    expect(board.bootLoaders).toBe(0);
  });

  it('let a board with straight wires start, and leave them off after its restart', async () => {
    const board = new FakeBoard({ straightWires: true, bootText: 'hello\r\n' });
    const port = new BoardPort(board, { resetMs: 1 });
    const heard = listen(port);
    await port.open();
    expect(board.mode).toBe('reset');
    await port.restart(true);
    await soon();
    expect(heard()).toContain('hello');
    await port.restart();
    expect([board.mode, board.bootLoaders]).toEqual(['friendly', 0]);
  });
});

describe('the cable', () => {
  it('goes on after an error the port gets over', async () => {
    const board = new FakeBoard();
    const port = new BoardPort(board);
    const heard = listen(port);
    await port.open();
    board.send('one ');
    await soon();
    board.noise();
    await soon();
    board.send('two');
    await soon();
    expect(heard()).toBe('one two');
    expect(port.noise).toBe(1);
    expect(port.isOpen).toBe(true);
  });

  it('is said to be lost once, when it is pulled', async () => {
    const board = new FakeBoard();
    const port = new BoardPort(board);
    let lost = 0;
    port.onLost(() => (lost += 1));
    await port.open();
    board.unplug();
    await soon();
    expect(lost).toBe(1);
    await expect(port.write(Uint8Array.of(1))).rejects.toMatchObject({ code: 'lost' });
    await port.close();
  });

  it('says when the port does not open', async () => {
    const board = new FakeBoard();
    board.unplug();
    await expect(new BoardPort(board).open()).rejects.toMatchObject({ code: 'cannot-open' });
  });
});
