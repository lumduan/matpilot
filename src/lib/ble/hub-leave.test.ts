/**
 * Leaving a page, or closing a dialog, that owns a hub (HubConnection.leave()), against a fake hub
 * behind a browser that is as strict as Chrome: a write while another is unanswered is refused
 * ("GATT operation already in progress."), so STOP must wait its turn.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  DEVICE_INFORMATION_SERVICE_UUID,
  FIRMWARE_REVISION_CHAR_UUID,
  PYBRICKS_COMMAND_EVENT_CHAR_UUID,
  PYBRICKS_HUB_CAPABILITIES_CHAR_UUID,
  PYBRICKS_SERVICE_UUID,
  SOFTWARE_REVISION_CHAR_UUID,
} from '../pybricks/uuids';
import { FakeSerialHub } from '../usb/fake-serial-hub';
import type { SerialLike } from '../usb/serial-link';
import {
  HubConnection,
  STOP_BEFORE_LEAVING_TIMEOUT_MS,
  type ControlBluetoothLike,
} from './hub-connection';
import { HubProbe, type BluetoothLike } from './hub-probe';
import { LET_GO_TIMEOUT_MS, hubsLetGo, lettingGo } from './letting-go';

const STOP = 0x00;
const START = 0x01;
const META = 0x03;
const RAM = 0x04;

const text = (value: string) => new DataView(new TextEncoder().encode(value).buffer);
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** u16 max write 20, flags (REPL, multi-mpy v6), u32 max program 1000, 5 slots. */
function capabilities(): DataView {
  const out = new DataView(new ArrayBuffer(11));
  out.setUint16(0, 20, true);
  out.setUint32(2, 0b11, true);
  out.setUint32(6, 1000, true);
  out.setUint8(10, 5);
  return out;
}

class StrictControl extends EventTarget {
  value: DataView | null = null;
  connected = false;
  busy = false;
  /** The first bytes of what the hub received, in order. */
  readonly received: number[] = [];
  refused = 0;
  running = false;
  /** The answer to this command's `skip`+1-th write waits for release(). */
  hold: { command: number; skip: number } | null = null;
  answerMs = 1;
  /** How long after START or STOP the hub reports what runs. */
  reportMs = 1;
  #program = 0;
  #release: (() => void) | null = null;
  readonly startNotifications = () => Promise.resolve(this);
  readonly readValue = () => Promise.reject(new Error('not readable'));

  readonly writeValueWithResponse = async (value: BufferSource): Promise<void> => {
    if (!this.connected || this.busy) {
      this.refused += 1;
      throw Object.assign(new Error('GATT operation already in progress.'), {
        name: 'NetworkError',
      });
    }
    this.busy = true;
    const [command = 0, program = 0] = new Uint8Array(value as ArrayBuffer);
    this.received.push(command);
    if (command === START || command === STOP) {
      this.running = command === START;
      this.#program = program;
      setTimeout(() => this.#report(), this.reportMs);
    }
    if (this.hold?.command === command && this.hold.skip-- === 0) {
      this.hold = null;
      await new Promise<void>((resolve) => {
        this.#release = resolve;
      });
    }
    await sleep(this.answerMs);
    this.busy = false;
  };

  get holding(): boolean {
    return this.#release !== null;
  }

  release(): void {
    this.#release?.();
    this.#release = null;
  }

  #report(): void {
    if (!this.connected) return;
    const status = Uint8Array.of(0, this.running ? 1 << 6 : 0, 0, 0, 0, this.#program, 0);
    this.value = new DataView(status.buffer);
    this.dispatchEvent(new Event('characteristicvaluechanged'));
  }
}

/** A hub, and the browser that has one link to it, whichever page asked. */
class Hub extends EventTarget {
  readonly name = 'Test hub';
  readonly control = new StrictControl();
  readonly gatt = {
    connect: () => {
      this.control.connected = true;
      return Promise.resolve(this.gatt);
    },
    disconnect: () => {
      if (!this.control.connected) return;
      this.control.connected = false;
      this.dispatchEvent(new Event('gattserverdisconnected'));
    },
    getPrimaryService: (service: BluetoothServiceUUID) =>
      Promise.resolve({
        getCharacteristic: (id: BluetoothCharacteristicUUID) =>
          Promise.resolve(this.#services[String(service)]![String(id)]),
      }),
  };
  readonly #services: Record<string, Record<string, unknown>> = {
    [String(DEVICE_INFORMATION_SERVICE_UUID)]: {
      [String(FIRMWARE_REVISION_CHAR_UUID)]: { readValue: () => Promise.resolve(text('4.1.3')) },
      [String(SOFTWARE_REVISION_CHAR_UUID)]: { readValue: () => Promise.resolve(text('1.5.0')) },
    },
    [PYBRICKS_SERVICE_UUID]: {
      [PYBRICKS_HUB_CAPABILITIES_CHAR_UUID]: { readValue: () => Promise.resolve(capabilities()) },
      [PYBRICKS_COMMAND_EVENT_CHAR_UUID]: this.control,
    },
  };

  /** A page with a connection of its own to this hub. */
  page(): HubConnection {
    const bluetooth = { requestDevice: () => Promise.resolve(this) };
    return new HubConnection(bluetooth as unknown as ControlBluetoothLike);
  }
}

const PROGRAM = new Uint8Array(40);

/** Leaves while a write is unanswered, and lets the hub answer it a moment later. */
async function leaveDuring(command: number, skip = 0) {
  const hub = new Hub();
  const page = hub.page();
  await page.connect();
  hub.control.hold = { command, skip };
  const run = page.run(PROGRAM);
  while (!hub.control.holding) await sleep(1);
  const left = page.leave();
  await sleep(5);
  hub.control.release();
  await Promise.all([run, left]);
  await sleep(10);
  return hub.control;
}

describe('HubConnection.leave()', () => {
  it('stops a program whose START the hub has not answered yet', async () => {
    const control = await leaveDuring(START);
    expect(control.received.slice(-2)).toEqual([START, STOP]);
    expect(control.running).toBe(false);
    expect(control.refused).toBe(0);
    expect(control.connected).toBe(false);
  });

  it('waits for a hub that answers START seconds later, and not for ever', async () => {
    vi.useFakeTimers();
    try {
      for (const answers of [true, false]) {
        const hub = new Hub();
        const page = hub.page();
        const connecting = page.connect();
        await vi.advanceTimersByTimeAsync(50);
        await connecting;
        hub.control.hold = { command: START, skip: 0 };
        const run = page.run(PROGRAM);
        await vi.advanceTimersByTimeAsync(50);
        expect(hub.control.holding).toBe(true);
        const left = page.leave();
        await vi.advanceTimersByTimeAsync(STOP_BEFORE_LEAVING_TIMEOUT_MS - 100);
        expect(hub.control.connected).toBe(true);
        if (answers) hub.control.release();
        await vi.advanceTimersByTimeAsync(100);
        await left;
        expect(hub.control.connected).toBe(false);
        expect(hub.control.running).toBe(!answers);
        hub.control.release();
        await vi.advanceTimersByTimeAsync(50);
        await run;
      }
      // The next page's connection never goes ahead of STOP.
      expect(LET_GO_TIMEOUT_MS).toBeGreaterThan(STOP_BEFORE_LEAVING_TIMEOUT_MS);
    } finally {
      vi.useRealTimers();
    }
  });

  it('ends the live values reader the hub has not reported running yet', async () => {
    const hub = new Hub();
    const page = hub.page();
    await page.connect();
    hub.control.reportMs = 60;
    hub.control.answerMs = 20;
    const reader = page.runInRepl('1\n');
    while (hub.control.received.at(-1) !== START) await sleep(1);
    await page.leave();
    await reader;
    expect(hub.control.received).toEqual([START, STOP]);
    expect(hub.control.running).toBe(false);
  });

  it('starts nothing when left while the program is sent', async () => {
    for (const [command, skip] of [
      [META, 0],
      [RAM, 1],
      [META, 1],
    ] as const) {
      const control = await leaveDuring(command, skip);
      expect(control.received).not.toContain(START);
      expect(control.received.at(-1)).toBe(STOP);
      expect(control.refused).toBe(0);
      expect(control.connected).toBe(false);
    }
  });

  it('waits for the answer to STOP before it cuts the link', async () => {
    const hub = new Hub();
    const page = hub.page();
    await page.connect();
    await page.run(PROGRAM);
    await sleep(5);
    let answered = false;
    hub.addEventListener('gattserverdisconnected', () => {
      answered = !hub.control.busy;
    });
    hub.control.answerMs = 20;
    await page.leave();
    expect(hub.control.running).toBe(false);
    expect(answered).toBe(true);
  });

  it('starts nothing for a press whose program was still being compiled', async () => {
    const hub = new Hub();
    const page = hub.page();
    await page.connect();
    await page.run(PROGRAM);
    await sleep(5);
    hub.control.answerMs = 20;
    const left = page.leave();
    // STOP is on its way; the hub has even said that the program ended.
    await sleep(8);
    expect(hub.control.running).toBe(false);
    expect(page.getSnapshot().link.status).toBe('ready');
    const late = { ok: false, error: { kind: 'not-connected' } };
    expect(await page.run(PROGRAM)).toEqual(late);
    expect(await page.upload(PROGRAM)).toEqual(late);
    expect(await page.runInRepl('1\n')).toEqual(late);
    await left;
    expect(hub.control.received.filter((command) => command === START)).toHaveLength(1);
    expect(hub.control.received.at(-1)).toBe(STOP);
  });

  it('does not take a hub that is picked after the page was left', async () => {
    const hub = new Hub();
    let pick: (device: Hub) => void = () => undefined;
    const page = new HubConnection({
      requestDevice: () => new Promise<Hub>((resolve) => (pick = resolve)),
    } as unknown as ControlBluetoothLike);
    const connecting = page.connect();
    await page.leave();
    pick(hub);
    await connecting;
    expect(hub.control.connected).toBe(false);
    expect(page.getSnapshot().link.status).toBe('idle');
  });

  it('does not open a USB port that is picked after the page was left', async () => {
    const hub = new FakeSerialHub();
    let pick: (port: FakeSerialHub) => void = () => undefined;
    const serial = { requestPort: () => new Promise((resolve) => (pick = resolve)) };
    const page = new HubConnection(() => undefined, serial as unknown as SerialLike);
    const connecting = page.connectUsb();
    await page.leave();
    pick(hub);
    await connecting;
    expect(hub.opened).toBe(false);
    expect(page.getSnapshot().link.status).toBe('idle');
  });

  it('the next page keeps its link while the page before lets the same hub go', async () => {
    const hub = new Hub();
    const page = hub.page();
    await page.connect();
    await page.run(PROGRAM);
    await sleep(5);
    hub.control.answerMs = 30;
    const left = page.leave();
    const next = hub.page();
    await next.connect();
    await left;
    await sleep(40);
    expect(next.getSnapshot().link.status).toBe('ready');
    expect(hub.control.connected).toBe(true);
    expect(hub.control.running).toBe(false);
  });

  it('so does the read-only hub probe of another page', async () => {
    const hub = new Hub();
    const page = hub.page();
    await page.connect();
    await page.run(PROGRAM);
    await sleep(5);
    hub.control.answerMs = 30;
    const left = page.leave();
    const probe = new HubProbe({
      requestDevice: () => Promise.resolve(hub),
    } as unknown as BluetoothLike);
    await probe.connect();
    await left;
    await sleep(40);
    expect(probe.getState().status).toBe('connected');
  });

  it('can connect again afterwards: React runs effects twice in development', async () => {
    const hub = new Hub();
    const page = hub.page();
    await page.leave();
    await page.connect();
    await page.leave();
    await page.connect();
    expect(page.getSnapshot().link.status).toBe('ready');
    expect(await page.run(PROGRAM)).toEqual({ ok: true });
  });
});

describe('hubsLetGo()', () => {
  afterEach(() => vi.useRealTimers());

  it('does not wait for ever for a hub that never lets go, nor reject for one that fails', async () => {
    vi.useFakeTimers();
    lettingGo(new Promise(() => undefined));
    lettingGo(Promise.reject(new Error('gone')));
    let free = false;
    const waiting = hubsLetGo().then(() => {
      free = true;
    });
    await vi.advanceTimersByTimeAsync(LET_GO_TIMEOUT_MS - 1);
    expect(free).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    await waiting;
    expect(free).toBe(true);
  });
});

describe('HubConnection.stopBeforeClosing()', () => {
  it('sends STOP while a program runs, before the link is cut, and asks', async () => {
    const hub = new Hub();
    const page = hub.page();
    await page.connect();
    expect(page.stopBeforeClosing()).toBe(false);
    await page.run(PROGRAM);
    await sleep(10);
    expect(hub.control.running).toBe(true);
    expect(page.stopBeforeClosing()).toBe(true);
    // Out before the browser's question holds the page up: nothing but promises comes before it.
    await Promise.resolve();
    await Promise.resolve();
    expect(hub.control.received.at(-1)).toBe(STOP);
    await sleep(10);
    expect(hub.control.running).toBe(false);
    // "Stay": still connected, nothing asked again, and Run works.
    expect(hub.control.connected).toBe(true);
    expect(page.stopBeforeClosing()).toBe(false);
    await page.run(PROGRAM);
    await sleep(10);
    expect(hub.control.running).toBe(true);
    page.dispose();
  });

  it('starts nothing when the tab closes while the program is sent', async () => {
    const hub = new Hub();
    const page = hub.page();
    await page.connect();
    hub.control.hold = { command: RAM, skip: 0 };
    const run = page.run(PROGRAM);
    while (!hub.control.holding) await sleep(1);
    expect(page.stopBeforeClosing()).toBe(true);
    hub.control.release();
    await run;
    await sleep(10);
    expect(hub.control.received).not.toContain(START);
    expect(hub.control.running).toBe(false);
  });

  it('asks nothing for the live values reader, which moves nothing', async () => {
    const hub = new Hub();
    const page = hub.page();
    await page.connect();
    const reader = page.runInRepl('1\n');
    while (hub.control.received.at(-1) !== START) await sleep(1);
    await sleep(10);
    expect(page.stopBeforeClosing()).toBe(false);
    expect(hub.control.received).not.toContain(STOP);
    await page.leave();
    await reader;
  });
});
