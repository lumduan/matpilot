/**
 * A board on a USB cable through the browser's Web Serial API: choosing the port, opening it,
 * bytes both ways, the two control lines, and a cable pulled at any moment. No MicroPython here
 * (./raw-repl.ts), and nothing is ever written that the caller did not ask to write.
 *
 * THE TWO CONTROL LINES. On most ESP32 boards the USB chip's DTR and RTS lines are wired to the
 * chip's boot pin and reset pin, so that a flashing tool can restart it into its boot loader:
 * https://github.com/espressif/esptool/blob/9873d4ea12a887fdbe9e769b43c5a121401ba3c4/docs/en/advanced-topics/boot-mode-selection.rst#L113-L131
 * - RTS on with DTR off holds the chip in reset; DTR on with RTS off, as the reset ends, starts the
 *   boot loader instead of the board's program; both on, or both off, do nothing (#L130-L131).
 * - Boards with USB in the chip itself have no such wires, but MicroPython sends nothing until DTR
 *   is on, and it starts the boot loader on "DTR off, RTS on" followed at once by "DTR on, RTS off":
 *   https://github.com/micropython/micropython/blob/0fd6c573ea815774668bbb16b8e197c8822368b2/shared/tinyusb/mp_usbd_cdc.c#L180-L206
 * - Opening a port turns both on, by the operating system or by the browser:
 *   https://github.com/chromium/chromium/blob/e124cfb2ff362e147d5f4ce015c9f05034c52aeb/services/device/serial/serial_io_handler_win.cc#L263-L286
 *   They do not change at the very same moment everywhere, which is why opening may restart a
 *   board: MicroPython's own tool has the same note for Windows,
 *   https://github.com/micropython/micropython/blob/0fd6c573ea815774668bbb16b8e197c8822368b2/tools/mpremote/mpremote/transport_serial.py#L70-L90
 *
 * So this file keeps to one order: both lines stay ON while the port is open, DTR is turned on
 * before RTS, and RTS is turned off before DTR. The chip is then never left in reset, nor sent to
 * its boot loader. The other way round is used once, on purpose, by `restart`.
 *
 * Seen on a real board: ESP32 DevKit (classic ESP32 behind a CP210x), MicroPython v1.29.0, from Linux
 * with pyserial and not from Chrome, 2026-12-24, three opens each. After opening, RTS off and then
 * DTR off: no restart in 3 of 3. Both off in one call: none in 3 of 3. DTR off and then RTS off: a
 * restart in 3 of 3. On the same board GPIO 0, the BOOT button's pin, reads 0 as if it were pressed
 * while DTR is on and RTS is off, and 1 when both are on or both are off: one more reason to keep
 * them the same.
 */
import { BoardError, type ByteLink } from './link';

/** The parts of Web Serial's `SerialPort` used here (https://wicg.github.io/serial/). */
export interface BoardPortLike {
  readonly readable: ReadableStream<Uint8Array> | null;
  readonly writable: WritableStream<Uint8Array> | null;
  open(options: { baudRate: number; bufferSize?: number }): Promise<void>;
  close(): Promise<void>;
  /** Missing where the bytes come another way than a USB cable: then the board is never restarted. */
  setSignals?(signals: { dataTerminalReady?: boolean; requestToSend?: boolean }): Promise<void>;
  getInfo?(): { usbVendorId?: number; usbProductId?: number };
  addEventListener?(type: 'disconnect', listener: () => void): void;
  removeEventListener?(type: 'disconnect', listener: () => void): void;
}

export interface BoardSerialLike {
  requestPort(options?: { filters?: { usbVendorId: number }[] }): Promise<BoardPortLike>;
}

/** The USB makers of the chips on ESP32 boards, so the browser's list shows only likely ports. */
export const BOARD_USB_VENDORS: readonly { readonly id: number; readonly name: string }[] = [
  // https://github.com/torvalds/linux/blob/adc218676eef25575469234709c2d87185ca223a/drivers/usb/serial/cp210x.c#L170-L176
  { id: 0x10c4, name: 'Silicon Labs CP210x' },
  // https://github.com/torvalds/linux/blob/adc218676eef25575469234709c2d87185ca223a/drivers/usb/serial/ch341.c#L84-L89
  { id: 0x1a86, name: 'WCH CH340' },
  // https://github.com/torvalds/linux/blob/adc218676eef25575469234709c2d87185ca223a/drivers/usb/serial/ftdi_sio_ids.h
  { id: 0x0403, name: 'FTDI' },
  // https://github.com/torvalds/linux/blob/adc218676eef25575469234709c2d87185ca223a/drivers/usb/serial/pl2303.h
  { id: 0x067b, name: 'Prolific PL2303' },
  // The chip's own USB: https://github.com/espressif/usb-pids/tree/1e66bbc035190fd1a3f560af57859adce9868062
  { id: 0x303a, name: 'Espressif' },
];

/** The speed of MicroPython's REPL on a UART, and of the ESP32's own first words after a reset
 * (boot-mode-selection.rst#L237). A board with USB in the chip takes any speed. */
export const BOARD_BAUD = 115200;

/** Room for what a program prints while the page is busy (the default is 255 bytes). */
const BUFFER = 16 * 1024;

export interface PortTimings {
  /** How long the reset line is held, ms; esptool's hard reset holds it 100 ms. */
  readonly resetMs: number;
}

/** What the port says about itself. Its USB numbers name a kind of chip, never one board. */
export interface PortInfo {
  readonly vendorId: number | null;
  readonly productId: number | null;
  /** The maker of the USB chip, or null when it is none of the known ones. */
  readonly maker: string | null;
}

const errorName = (error: unknown): string =>
  typeof error === 'object' && error !== null && 'name' in error ? String(error.name) : '';

/** This browser's Web Serial, or null when it has none. */
export const browserSerial = (
  nav: { readonly serial?: BoardSerialLike } | undefined = globalThis.navigator as never,
): BoardSerialLike | null => nav?.serial ?? null;

/** Asks the person to choose a port. `every` shows all of them, not only the likely ones. */
export async function chooseBoard(serial: BoardSerialLike, every = false): Promise<BoardPortLike> {
  try {
    return await serial.requestPort(
      every ? {} : { filters: BOARD_USB_VENDORS.map(({ id }) => ({ usbVendorId: id })) },
    );
  } catch (error) {
    const name = errorName(error);
    if (name === 'NotFoundError' || name === 'AbortError') {
      throw new BoardError('cancelled', 'No port was chosen.');
    }
    throw new BoardError('blocked', 'The browser did not let the page use a port.');
  }
}

export class BoardPort implements ByteLink {
  readonly #port: BoardPortLike;
  readonly #resetMs: number;
  readonly #bytes = new Set<(bytes: Uint8Array) => void>();
  readonly #gone = new Set<() => void>();
  #reader: ReadableStreamDefaultReader<Uint8Array> | null = null;
  #writer: WritableStreamDefaultWriter<Uint8Array> | null = null;
  #reading: Promise<void> = Promise.resolve();
  #open = false;
  #closing = false;
  /** Whether both lines are kept on (`restart` has the exception). */
  #linesOn = true;
  /** Read errors the port got over by itself: a wrong speed, or a poor cable. */
  noise = 0;
  /** False when the port refused to set its lines (some adapters have none). */
  signals = true;

  constructor(port: BoardPortLike, timings: Partial<PortTimings> = {}) {
    this.#port = port;
    this.#resetMs = timings.resetMs ?? 100;
  }

  get info(): PortInfo {
    const { usbVendorId, usbProductId } = this.#port.getInfo?.() ?? {};
    return {
      vendorId: usbVendorId ?? null,
      productId: usbProductId ?? null,
      maker: BOARD_USB_VENDORS.find(({ id }) => id === usbVendorId)?.name ?? null,
    };
  }

  get isOpen(): boolean {
    return this.#open && !this.#closing;
  }

  async open(): Promise<void> {
    try {
      await this.#port.open({ baudRate: BOARD_BAUD, bufferSize: BUFFER });
    } catch (error) {
      const name = errorName(error);
      throw name === 'SecurityError' || name === 'NotAllowedError'
        ? new BoardError('blocked', 'The browser did not let the page open the port.')
        : new BoardError('cannot-open', 'The port did not open.');
    }
    this.#open = true;
    this.#port.addEventListener?.('disconnect', this.#onDisconnect);
    // Both on, DTR first: see the top of this file.
    await this.#set({ dataTerminalReady: true });
    await this.#set({ requestToSend: true });
    this.#writer = this.#port.writable?.getWriter() ?? null;
    this.#writer?.closed.catch(() => undefined);
    this.#reading = this.#read();
  }

  onBytes(listener: (bytes: Uint8Array) => void): () => void {
    this.#bytes.add(listener);
    return () => this.#bytes.delete(listener);
  }

  onLost(listener: () => void): () => void {
    this.#gone.add(listener);
    return () => this.#gone.delete(listener);
  }

  async write(bytes: Uint8Array): Promise<void> {
    if (!this.isOpen || !this.#writer) throw new BoardError('lost', 'The port is closed.');
    try {
      await this.#writer.write(bytes);
    } catch {
      this.#lose();
      throw new BoardError('lost', 'The board is no longer connected.');
    }
  }

  /**
   * Restarts the board as its EN button does: the reset line on for a moment, the boot line off, so
   * that it starts its own program and not the boot loader. The order is esptool's hard reset,
   * https://github.com/espressif/esp-pylib/blob/4b86ae79993b955d4fdc6a5394fbb313061b1831/esp_pylib/serial_reset.py
   * and there is a pause with both lines off before they come on again, DTR first: on a board with
   * USB in the chip, going straight from "RTS on, DTR off" to "DTR on, RTS off" is MicroPython's sign
   * to start the boot loader. Such a board may not restart at all this way; the caller finds out by
   * listening.
   *
   * `stayOff` leaves both lines off from then on. A board whose lines are wired straight to the
   * chip, with no transistors between, is held in reset while they are on:
   * https://github.com/espressif/esp-idf/blob/90072eb93770b5edeea9fe97456a240fc71645fd/docs/en/get-started/establish-serial-connection.rst#L382
   */
  async restart(stayOff = false): Promise<void> {
    if (stayOff) this.#linesOn = false;
    await this.#set({ requestToSend: true });
    await this.#set({ dataTerminalReady: false });
    await this.#wait(this.#resetMs);
    await this.#set({ requestToSend: false });
    await this.#wait(this.#resetMs);
    if (!this.#linesOn) return;
    await this.#set({ dataTerminalReady: true });
    await this.#set({ requestToSend: true });
  }

  /** Closes the port, the lines first (RTS, then DTR). Never throws: the board may be gone. */
  async close(): Promise<void> {
    if (!this.#open || this.#closing) return;
    this.#closing = true;
    this.#port.removeEventListener?.('disconnect', this.#onDisconnect);
    if (this.#linesOn) {
      await this.#set({ requestToSend: false });
      await this.#set({ dataTerminalReady: false });
    }
    await this.#letGo();
    this.#open = false;
  }

  #wait(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  async #set(signals: { dataTerminalReady?: boolean; requestToSend?: boolean }): Promise<void> {
    if (!this.#open) return;
    try {
      if (!this.#port.setSignals) throw new Error('This port has no control lines.');
      await this.#port.setSignals(signals);
    } catch {
      this.signals = false;
    }
  }

  /**
   * Reads until the port ends. An error that is not the end (a byte at another speed, a full buffer)
   * gives a new stream to read, as the specification says:
   * https://github.com/WICG/serial/blob/418b5afa699646664f1548161cf6deab43adb0db/index.bs#L618-L645
   */
  async #read(): Promise<void> {
    while (this.#port.readable && !this.#closing) {
      const reader = this.#port.readable.getReader();
      this.#reader = reader;
      try {
        for (;;) {
          const { value, done } = await reader.read();
          if (done) break;
          for (const listener of [...this.#bytes]) listener(value);
        }
        break;
      } catch {
        this.noise += 1;
      } finally {
        this.#reader = null;
        reader.releaseLock();
      }
    }
    this.#lose();
  }

  readonly #onDisconnect = () => this.#lose();

  /** The board went away by itself: said once, then the port is let go. */
  #lose(): void {
    if (this.#closing || !this.#open) return;
    this.#closing = true;
    this.#port.removeEventListener?.('disconnect', this.#onDisconnect);
    void this.#letGo().then(() => {
      this.#open = false;
    });
    for (const listener of [...this.#gone]) listener();
  }

  async #letGo(): Promise<void> {
    try {
      await this.#reader?.cancel();
    } catch {
      // The stream ended with the cable.
    }
    await this.#reading;
    try {
      this.#writer?.releaseLock();
    } catch {
      // Nothing was held.
    }
    this.#writer = null;
    try {
      await this.#port.close();
    } catch {
      // Closed already.
    }
  }
}
