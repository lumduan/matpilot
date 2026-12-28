// A pretend SPIKE Prime hub on Pybricks v4.1.3 behind the Web Serial API, for the end-to-end
// checks: put into the page before its own scripts (Page.addScriptToEvaluateOnNewDocument), so
// "Connect with USB" connects to it, and every command the page sends is kept in
// `window.__fakeHub.commands`. It is src/lib/usb/fake-serial-hub.ts and the framing of
// src/lib/usb/cobs.ts again in plain JavaScript (the site's build does not carry them); those
// files cite the firmware. No real hub, and nothing leaves the page.
(() => {
  const DELIMITER = 0x02;
  const XOR = 0x03;
  const MAX_DELIMITER = 0x02;
  const CODE_OFFSET = 2;
  const MAX_BLOCK_SIZE = 84;
  const NO_DELIMITER = 0xff;
  const Out = { Subscribe: 1, Command: 2, Read: 3 };
  const In = { Response: 1, Event: 2, ReadReply: 3 };

  function encode(prefix, payload) {
    const out = new Uint8Array(
      payload.length + 1 + Math.floor((payload.length + 1) / MAX_BLOCK_SIZE) + 2,
    );
    let write = 0;
    let code = write++;
    out[code] = NO_DELIMITER;
    let block = 1;
    for (let read = 0; read < payload.length + 1; read += 1) {
      const byte = read === 0 ? prefix & 0xff : payload[read - 1];
      if (byte > MAX_DELIMITER) {
        out[write++] = byte;
        block += 1;
      }
      if (byte <= MAX_DELIMITER || block > MAX_BLOCK_SIZE) {
        if (byte <= MAX_DELIMITER) out[code] = byte * MAX_BLOCK_SIZE + block + CODE_OFFSET;
        code = write++;
        out[code] = NO_DELIMITER;
        block = 1;
      }
    }
    out[code] = block + CODE_OFFSET;
    for (let i = 0; i < write; i += 1) out[i] ^= XOR;
    out[write++] = DELIMITER;
    return out.slice(0, write);
  }

  function unescape(code) {
    if (code === NO_DELIMITER) return { value: null, block: MAX_BLOCK_SIZE + 1 };
    const offset = code - CODE_OFFSET;
    let value = Math.floor(offset / MAX_BLOCK_SIZE);
    let block = offset % MAX_BLOCK_SIZE;
    if (block === 0) {
      block = MAX_BLOCK_SIZE;
      value -= 1;
    }
    return { value, block };
  }

  function decode(frame) {
    let read = 0;
    if (frame.length > 0 && frame[0] === 0x01) read += 1;
    if (read >= frame.length) return null;
    const out = [];
    let { value, block } = unescape(frame[read++] ^ XOR);
    while (read < frame.length) {
      const byte = frame[read++] ^ XOR;
      block -= 1;
      if (block > 0) {
        out.push(byte);
        continue;
      }
      if (value !== null) out.push(value);
      ({ value, block } = unescape(byte));
    }
    if (out.length < 2) return null;
    return { prefix: out[0], payload: Uint8Array.from(out.slice(1)) };
  }

  const text = (value) => new TextEncoder().encode(value);
  // maxWriteSize 512, MULTI_MPY_V6 and REPL, max program 256 KiB, 5 slots.
  const capabilities = new Uint8Array(11);
  const view = new DataView(capabilities.buffer);
  view.setUint16(0, 512, true);
  view.setUint32(2, 0b111, true);
  view.setUint32(6, 256 * 1024, true);
  capabilities[10] = 5;

  const hub = {
    /** Every command, as [command byte, ...its bytes] (src/lib/pybricks/protocol.ts). */
    commands: [],
    /** The slot the hub reports as selected in its status (protocol 1.5+). */
    slot: 0,
    connected: false,
    /** How long the hub takes to end a program after STOP, ms (0: at once). */
    stopMs: 0,
  };
  window.__fakeHub = hub;

  let controller = null;
  let pending = [];
  let subscribed = false;
  let running = false;
  /** A whole program is in the selected slot: its size was set after its data. */
  let stored = false;
  const send = (type, payload) => controller && controller.enqueue(encode(type, payload));
  // A status report: flags (bit 6: a program running), the running program's id, the slot.
  const status = () =>
    subscribed &&
    send(In.Event, Uint8Array.of(0, running ? 1 << 6 : 0, 0, 0, 0, running ? 0 : 0xff, hub.slot));

  function handle(frame) {
    const decoded = decode(frame);
    if (!decoded) return;
    const { prefix, payload } = decoded;
    if (prefix === Out.Subscribe) {
      subscribed = payload[0] === 1;
      status();
    } else if (prefix === Out.Read && payload.length >= 3) {
      const id = payload[1] | (payload[2] << 8);
      const value =
        payload[0] === 1 && id === 0x2a00
          ? text('Fake hub')
          : payload[0] === 1 && id === 0x2a26
            ? text('v4.1.3')
            : payload[0] === 1 && id === 0x2a28
              ? text('1.7.0')
              : payload[0] === 2 && id === 0x0003
                ? capabilities
                : new Uint8Array(0);
      const reply = new Uint8Array(3 + value.length);
      reply.set(payload.slice(0, 3));
      reply.set(value, 3);
      send(In.ReadReply, reply);
    } else if (prefix === Out.Command && payload.length >= 2) {
      const command = Array.from(payload.slice(1));
      hub.commands.push(command);
      send(In.Response, Uint8Array.of(payload[0], 0, 0, 0, 0));
      // WRITE_USER_PROGRAM_META: size 0 clears the slot, a size completes the program.
      if (command[0] === 0x03) stored = command.slice(1, 5).some((byte) => byte !== 0);
      // STOP ends a program; START_USER_PROGRAM of a slot (no id) runs it, the REPL (id 128) too.
      if (command[0] === 0x00 && running) {
        if (hub.stopMs > 0) setTimeout(hub.finish, hub.stopMs);
        else hub.finish();
      } else if (command[0] === 0x01) {
        running = true;
        status();
      }
    }
  }

  /** The running program ends, by itself or after STOP. */
  hub.finish = () => {
    running = false;
    status();
  };
  /** The hub's centre button: starts the program in the selected slot, if it has one. */
  hub.pressCentre = () => {
    if (running || !stored) return false;
    running = true;
    status();
    return true;
  };
  /** The hub's left and right buttons: another slot is selected (from 0). */
  hub.selectSlot = (slot) => {
    hub.slot = slot;
    status();
  };

  const port = {
    readable: null,
    writable: null,
    async open() {
      hub.connected = true;
      this.readable = new ReadableStream({
        start: (c) => {
          controller = c;
        },
      });
      this.writable = new WritableStream({
        write: (chunk) => {
          for (const byte of chunk) {
            if (byte !== DELIMITER) {
              pending.push(byte);
              continue;
            }
            if (pending.length > 0) handle(Uint8Array.from(pending));
            pending = [];
          }
        },
      });
    },
    async setSignals(signals) {
      if (signals.dataTerminalReady === false) subscribed = false;
    },
    async close() {
      hub.connected = false;
      subscribed = false;
      try {
        if (controller) controller.close();
      } catch {
        // Already closed.
      }
    },
    addEventListener() {},
    removeEventListener() {},
    getInfo() {
      return { usbVendorId: 0x0694, usbProductId: 0x0009 };
    },
  };

  Object.defineProperty(Navigator.prototype, 'serial', {
    configurable: true,
    get: () => ({
      requestPort: async () => port,
      getPorts: async () => [],
      addEventListener() {},
      removeEventListener() {},
    }),
  });
})();
