// For scripts/e2e/blocks_debug.py (and the Docs' picture of the debug bar): a SPIKE Prime hub on
// Pybricks v4.1.3 behind a fake Web Bluetooth, put in the page before it loads. It answers the page
// as the firmware does (docs/protocol/pybricks-ble.md: the capabilities, the status report, the
// stdout events) and plays a debug copy's side of ADR 0036 from `window.__fakeHub.script`: hello
// after START, a pause line for each `n`, the steps running on after `c`, STOP ending it. Nothing
// leaves the browser. It is not MatPilot's code: the page talks to it through navigator.bluetooth
// as it would to a hub.
(() => {
  const enc = (text) => new TextEncoder().encode(text);
  const uuid16 = (n) => `0000${n.toString(16).padStart(4, '0')}-0000-1000-8000-00805f9b34fb`;
  const norm = (uuid) => (typeof uuid === 'number' ? uuid16(uuid) : String(uuid).toLowerCase());
  const PYBRICKS = 'c5f50001-8280-46da-89f4-6d8051e4aeef';
  const COMMAND = 'c5f50002-8280-46da-89f4-6d8051e4aeef';
  const CAPABILITIES = 'c5f50003-8280-46da-89f4-6d8051e4aeef';

  const hub = {
    /** Every write the page made, as arrays of bytes. */
    writes: [],
    /** The stdin letters the page sent. */
    stdin: [],
    running: false,
    /** The copy's steps: { n, values?: [name, value, ...], moving?: true }, in the order run. */
    script: [],
    /** How many steps the copy has, as its `@stp hi` says. */
    steps: 0,
    /** Between two steps while it runs on, ms. */
    gap: 400,
    next: 0,
    pausing: true,
    timer: null,
    /** How long the hub takes to answer START, ms; the program runs meanwhile. */
    startAnswerMs: 0,
    /** Writes the browser refused: one at a time, and none once disconnected. */
    refused: 0,
    /** What the program prints first, as its own output. */
    hello: 'Hello from the program',
    /** A program that stops with an error: what it prints (its traceback), after which it ends. */
    crash: null,
  };
  window.__fakeHub = hub;

  class Control extends EventTarget {
    constructor() {
      super();
      this.value = null;
      this.busy = false;
    }
    async readValue() {
      throw new Error('not readable');
    }
    async startNotifications() {
      return this;
    }
    async writeValueWithResponse(data) {
      const bytes = new Uint8Array(
        data instanceof ArrayBuffer
          ? data
          : data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength),
      );
      if (this.busy || !device.gatt.connected) {
        hub.refused += 1;
        const why = this.busy
          ? 'GATT operation already in progress.'
          : 'GATT Server is disconnected.';
        throw Object.assign(new Error(why), { name: 'NetworkError' });
      }
      this.busy = true;
      hub.writes.push([...bytes]);
      await new Promise((resolve) => setTimeout(resolve, 2));
      handle(bytes);
      const starts = bytes[0] === 0x01 && bytes[1] !== 128;
      if (starts && hub.startAnswerMs > 0) {
        await new Promise((resolve) => setTimeout(resolve, hub.startAnswerMs));
      }
      this.busy = false;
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
  const report = (running, id = 0) =>
    control.notify(Uint8Array.of(0, running ? 0x40 : 0, 0, 0, 0, running ? id : 0, 0));
  const status = (running) => {
    hub.running = running;
    report(running);
  };

  // The REPL, enough for the page's live values (docs/protocol/pybricks-ble.md section 8): the
  // prompt, paste mode with its echo, then the reader's @mpv lines until STOP. Port A and B have
  // motors, C a colour sensor seeing white, E a distance sensor.
  const repl = { on: false, pasting: false, timer: null };
  const MPV = '@mpv 48:0,0 48:0,0 61:4,44 - 62:120 - 0,0\n';
  const endRepl = () => {
    clearInterval(repl.timer);
    Object.assign(repl, { on: false, pasting: false, timer: null });
    later(20, () => report(false));
  };
  const replStdin = (bytes) => {
    if (bytes[0] === 0x05) {
      repl.pasting = true;
      later(10, () => say('paste mode; Ctrl-C to cancel, Ctrl-D to finish\r\n=== '));
    } else if (bytes[0] === 0x04 && repl.pasting) {
      repl.pasting = false;
      later(10, () => say('@mpv start 1\n'));
      repl.timer = setInterval(() => say(MPV), 150);
    } else if (repl.pasting) {
      // The echo of the paste, byte for byte.
      const echo = new Uint8Array(bytes);
      later(5, () => control.notify(Uint8Array.of(1, ...echo)));
    }
  };
  const line = (step, flag) => {
    const values = step.values ? ` ${JSON.stringify(step.values)}` : '';
    say(`@stp ${step.n} ${flag}${values}\n`);
  };
  const end = () => {
    clearInterval(hub.timer);
    hub.timer = null;
    say('done\n');
    later(20, () => status(false));
  };
  /** The next step, paused there, or the program's end. */
  const pauseNext = () => {
    const step = hub.script[hub.next];
    if (!step) return end();
    hub.next += 1;
    line(step, step.moving ? 'm' : 'p');
  };
  /** Steps every `gap` ms, running on, until Pause (n) or the end. */
  const runOn = () => {
    clearInterval(hub.timer);
    hub.timer = setInterval(() => {
      if (hub.pausing) {
        clearInterval(hub.timer);
        hub.timer = null;
        pauseNext();
        return;
      }
      const step = hub.script[hub.next];
      if (!step) return end();
      hub.next += 1;
      line(step, 'r');
    }, hub.gap);
  };

  function handle(bytes) {
    const command = bytes[0];
    if (command === 0x01 && bytes[1] === 128) {
      // START the REPL.
      repl.on = true;
      later(20, () => {
        report(true, 128);
        later(20, () => say('MicroPython\r\n>>> '));
      });
    } else if (command === 0x00 && repl.on) {
      endRepl();
    } else if (command === 0x06 && repl.on) {
      replStdin(bytes.slice(1));
    } else if (command === 0x01) {
      // START: the program runs, prints, and says hello.
      hub.next = 0;
      hub.pausing = false;
      later(20, () => {
        status(true);
        later(30, () => {
          if (hub.crash) {
            say(`${hub.crash}\n`);
            later(20, () => status(false));
            return;
          }
          say(`${hub.hello}\n`);
          say(`@stp hi ${hub.steps}\n`);
        });
      });
    } else if (command === 0x00) {
      // STOP: SystemExit, the program's finally, and it ends.
      clearInterval(hub.timer);
      hub.timer = null;
      if (hub.running) later(20, () => status(false));
    } else if (command === 0x06 && hub.running) {
      const letter = String.fromCharCode(bytes[1]);
      hub.stdin.push(letter);
      if (letter === 'n') {
        hub.pausing = true;
        // Paused (or not started yet): the next step at once. Running on: at its next step.
        if (!hub.timer) later(30, pauseNext);
      } else if (letter === 'c') {
        hub.pausing = false;
        if (!hub.timer) runOn();
      }
    }
  }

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
  device.name = 'Debug Hub';
  device.gatt = {
    connected: false,
    async connect() {
      this.connected = true;
      return this;
    },
    disconnect() {
      this.connected = false;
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
  hub.linked = () => device.gatt.connected;
  Object.defineProperty(navigator, 'bluetooth', {
    configurable: true,
    get: () => ({ requestDevice: async () => device, getAvailability: async () => true }),
  });
})();
