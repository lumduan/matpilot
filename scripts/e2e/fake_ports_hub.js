// For scripts/e2e/robots_hub_ports.py (and the Docs' picture of Fill in from the hub…): a SPIKE
// Prime hub on Pybricks v4.1.3 behind a fake Web Bluetooth, put in the page before it loads. Its
// REPL answers the live values reader (docs/protocol/pybricks-ble.md section 8, ADR 0009) with
// `@mpv` lines made from `window.__fakeHub.ports`, which the check changes as a child's hands
// would: a wheel turned, a hand under a sensor. It also plays the hub's own program started from
// its button, and a lost link. Nothing leaves the browser. It is not MatPilot's code: the page
// talks to it through navigator.bluetooth as it would to a hub.
(() => {
  const enc = (text) => new TextEncoder().encode(text);
  const uuid16 = (n) => `0000${n.toString(16).padStart(4, '0')}-0000-1000-8000-00805f9b34fb`;
  const norm = (uuid) => (typeof uuid === 'number' ? uuid16(uuid) : String(uuid).toLowerCase());
  const PYBRICKS = 'c5f50001-8280-46da-89f4-6d8051e4aeef';
  const COMMAND = 'c5f50002-8280-46da-89f4-6d8051e4aeef';
  const CAPABILITIES = 'c5f50003-8280-46da-89f4-6d8051e4aeef';
  const PORTS = ['A', 'B', 'C', 'D', 'E', 'F'];

  const hub = {
    /** Every write the page made, as arrays of bytes. */
    writes: [],
    /**
     * What is plugged into each port: null, or { id, v } (a motor's angle, a colour sensor's
     * reflection, a distance in mm or null, a touch sensor 1 when pressed; `id` 64 is a light
     * matrix, which the reader names but does not read). The maintainer's claw robot as wired on
     * 2026-12-18: left wheel B, right wheel A, claw D, colour sensors F (left) and E (right).
     */
    ports: {
      A: { id: 49, v: 120 },
      B: { id: 49, v: 300 },
      C: null,
      D: { id: 48, v: 10 },
      E: { id: 61, v: 2 },
      F: { id: 61, v: 3 },
    },
    /** A program started from the hub's button runs (not the REPL). */
    programRunning: false,
    /** The REPL's reader prints its lines. */
    reading: false,
    /** How many times the REPL was started. */
    replStarts: 0,
    /** Program slots written to: must stay empty (ADR 0009). */
    slotWrites: 0,
    /** STOPs the page sent while the hub's own program ran: the panel never sends one. */
    programStops: 0,
  };
  window.__fakeHub = hub;

  class Control extends EventTarget {
    constructor() {
      super();
      this.value = null;
    }
    async readValue() {
      throw new Error('not readable');
    }
    async startNotifications() {
      // The hub answers a subscriber with its status.
      setTimeout(() => report(), 10);
      return this;
    }
    async writeValueWithResponse(data) {
      const bytes = new Uint8Array(
        data instanceof ArrayBuffer
          ? data
          : data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength),
      );
      hub.writes.push([...bytes]);
      await new Promise((resolve) => setTimeout(resolve, 2));
      handle(bytes);
    }
    notify(bytes) {
      this.value = new DataView(bytes.buffer);
      this.dispatchEvent(new Event('characteristicvaluechanged'));
    }
  }
  const control = new Control();

  const later = (ms, fn) => setTimeout(fn, ms);
  const say = (text) => control.notify(Uint8Array.of(1, ...enc(text)));
  /** The status report: the running flag (bit 6) and the running program's id (128: the REPL). */
  const report = () => {
    const running = repl.on || hub.programRunning;
    const id = repl.on ? 128 : 0;
    control.notify(Uint8Array.of(0, running ? 0x40 : 0, 0, 0, 0, running ? id : 0, 0));
  };

  const token = (device) => {
    if (!device) return '-';
    // The reader prints whole numbers (%d).
    const { id } = device;
    const v = device.v === null ? null : Math.round(device.v);
    if (id === 61) return `${id}:5,${v}`;
    if (id === 62) return `${id}:${v === null ? 2000 : v}`;
    if (id === 63) return `${id}:${v ? 50 : 0},${v ? 1 : 0}`;
    if (id === 64) return `${id}:`;
    return `${id}:${v},0`;
  };
  const line = () => `@mpv ${PORTS.map((port) => token(hub.ports[port])).join(' ')} 0,0\n`;

  // The REPL, enough for the live values reader: the prompt, paste mode with its echo, then the
  // reader's @mpv lines every 150 ms until STOP.
  const repl = { on: false, pasting: false, timer: null };
  const endRepl = () => {
    clearInterval(repl.timer);
    Object.assign(repl, { on: false, pasting: false, timer: null });
    hub.reading = false;
    later(20, report);
  };
  const replStdin = (bytes) => {
    if (bytes[0] === 0x05) {
      repl.pasting = true;
      later(10, () => say('paste mode; Ctrl-C to cancel, Ctrl-D to finish\r\n=== '));
    } else if (bytes[0] === 0x04 && repl.pasting) {
      repl.pasting = false;
      later(10, () => say('@mpv start 1\n'));
      hub.reading = true;
      repl.timer = setInterval(() => say(line()), 150);
    } else if (repl.pasting) {
      const echo = new Uint8Array(bytes);
      later(5, () => control.notify(Uint8Array.of(1, ...echo)));
    }
  };

  function handle(bytes) {
    const command = bytes[0];
    if (command === 0x01 && bytes[1] === 128) {
      if (hub.programRunning) return;
      repl.on = true;
      hub.replStarts += 1;
      later(20, () => {
        report();
        later(20, () => say('MicroPython\r\n>>> '));
      });
    } else if (command === 0x00) {
      // STOP: the REPL's reader, or the hub's own program.
      if (hub.programRunning) hub.programStops += 1;
      if (repl.on) endRepl();
      else if (hub.programRunning) {
        hub.programRunning = false;
        later(20, report);
      }
    } else if (command === 0x06 && repl.on) {
      replStdin(bytes.slice(1));
    } else if (command === 0x03 || command === 0x04) {
      // WRITE_USER_PROGRAM_META, WRITE_USER_RAM: a program slot.
      hub.slotWrites += 1;
    }
  }

  /** The hub's centre button: it stops the REPL's reader, or starts the program in the slot. */
  hub.pressCentre = () => {
    if (repl.on) {
      // The stop button ends the reader without "end timeout" (it was not the page).
      endRepl();
    } else if (hub.programRunning) {
      hub.programRunning = false;
      report();
    } else {
      hub.programRunning = true;
      report();
    }
  };
  /** A child's hands: a motor turned or a sensor's reading changed. */
  hub.set = (port, v) => {
    hub.ports[port] = { ...hub.ports[port], v };
  };
  hub.turn = (port, by) => hub.set(port, hub.ports[port].v + by);
  /** Bluetooth off on the computer: the link is lost, and the reader stops after its 4 s. */
  hub.drop = () => {
    clearInterval(repl.timer);
    Object.assign(repl, { on: false, pasting: false, timer: null });
    hub.reading = false;
    device.gatt.connected = false;
    device.dispatchEvent(new Event('gattserverdisconnected'));
  };

  const read = (bytes) => ({ readValue: async () => new DataView(bytes.buffer) });
  const capabilities = new Uint8Array(11);
  const view = new DataView(capabilities.buffer);
  view.setUint16(0, 512, true);
  // The REPL (bit 0) and the multi-file .mpy v6 format (bit 1).
  view.setUint32(2, 0b11, true);
  view.setUint32(6, 256 * 1024, true);
  capabilities[10] = 5;
  const services = {
    [uuid16(0x180a)]: {
      [uuid16(0x2a26)]: read(enc('4.1.3')),
      [uuid16(0x2a28)]: read(enc('1.7.0')),
    },
    [PYBRICKS]: { [CAPABILITIES]: read(capabilities), [COMMAND]: control },
  };
  const notFound = () => Object.assign(new Error('not found'), { name: 'NotFoundError' });
  const device = new EventTarget();
  device.name = 'Pybricks Hub';
  device.gatt = {
    connected: false,
    async connect() {
      this.connected = true;
      return this;
    },
    disconnect() {
      this.connected = false;
      clearInterval(repl.timer);
      Object.assign(repl, { on: false, pasting: false, timer: null });
      hub.reading = false;
    },
    async getPrimaryService(uuid) {
      const characteristics = services[norm(uuid)];
      if (!characteristics) throw notFound();
      return {
        getCharacteristic: async (id) => {
          const found = characteristics[norm(id)];
          if (!found) throw notFound();
          return found;
        },
      };
    },
  };
  Object.defineProperty(navigator, 'bluetooth', {
    configurable: true,
    get: () => ({ requestDevice: async () => device, getAvailability: async () => true }),
  });
})();
