// A pretend ESP32 board behind the Web Serial API, for scripts/e2e/esp32_bench.py: put into the page
// before its own scripts, so Connect a board finds it. `window.__board` is its hands: what is on it,
// what its pins read, the cable. It answers as MicroPython's shared/runtime/pyexec.c does and its two
// control lines do what a board's reset circuit does; src/lib/boards/fake-board.ts is the same for the
// unit tests, and src/lib/boards/raw-repl.ts and board-port.ts cite the sources. It runs no Python: it
// knows the page's own programs by their words. Like the real board tried on 2026-12-24 it has no
// light to switch: a pin changes, and nothing lights. No real board, and nothing leaves the page.
(() => {
  const BOOT =
    'ets Jun  8 2016 00:22:57\r\n\r\nrst:0x1 (POWERON_RESET),boot:0x13 (SPI_FAST_FLASH_BOOT)\r\n';
  const GREETING = 'raw REPL; CTRL-B to exit\r\n>';
  const board = {
    /** 'micropython', 'at' (another program: first words, then silence), 'empty' or 'dead'. */
    kind: 'micropython',
    /** Nothing is in the browser's list. */
    hidden: false,
    /** It restarts as the port opens. */
    restartsOnOpen: false,
    /** Ctrl-C does not stop a program. */
    deaf: false,
    /** What pins read. */
    level: 1,
    /** Something outside holds the pin at 0, whatever it is switched to. */
    held: false,
    /** Which pins are on now, and what happened, for the check. */
    on: new Set(),
    log: [],
    filters: [],
    resets: 0,
    softResets: 0,
  };
  window.__board = board;

  let controller = null;
  let mode = 'friendly';
  let line = '';
  let paste = null;
  let dtr = false;
  let rts = false;
  let stop = null;
  let run = 0;

  const send = (text) => {
    if (controller && mode !== 'reset') controller.enqueue(new TextEncoder().encode(text));
  };
  const say = (text) => send(text.replaceAll('\n', '\r\n'));

  function boot() {
    board.resets += 1;
    board.on.clear();
    run += 1;
    mode = 'friendly';
    line = '';
    if (board.kind === 'dead') return;
    send(BOOT);
    if (board.kind === 'at') {
      send(
        'I (31) boot: ESP-IDF 2nd stage bootloader\r\nI (52) boot: Loaded app from partition\r\n',
      );
    } else if (board.kind === 'empty') {
      send('invalid header: 0xffffffff\r\ninvalid header: 0xffffffff\r\n');
    } else {
      send('MicroPython v1.29.0 on 2026-08-24; Generic ESP32 module with ESP32\r\n>>> ');
    }
  }

  function lines(nextDtr, nextRts) {
    board.log.push(`DTR ${nextDtr ? 'on' : 'off'}, RTS ${nextRts ? 'on' : 'off'}`);
    dtr = nextDtr;
    rts = nextRts;
    if (rts && !dtr) {
      mode = 'reset';
      stop?.();
    } else if (mode === 'reset') {
      if (dtr) board.log.push('BOOT LOADER');
      boot();
    }
  }

  /** Runs one of the page's programs. */
  async function start(source) {
    mode = 'running';
    const mine = (run += 1);
    let stopped = false;
    const ended = new Promise((resolve) => {
      stop = () => {
        stopped = true;
        resolve();
      };
    });
    const sleep = (ms) => Promise.race([ended, new Promise((r) => setTimeout(r, ms))]);
    const code = /'([a-z0-9]{8})'/.exec(source.slice(source.lastIndexOf('_mpb(')))?.[1];
    const mark = (words) => say(`\n@mpb ${code} ${words}\n`);
    let error = '';
    if (source.includes('gc.mem_free()')) {
      mark('name micropython');
      mark('version 1.29.0');
      mark('machine Generic ESP32 module with ESP32');
      mark('free 166912');
    } else if (source.includes('def _mpb(code, pins)')) {
      board.on.clear();
      board.log.push('pins off');
      mark(`off ${/, \(([\d, ]*)\)\)\nfinally/.exec(source)[1].split(', ').length - 1} 0`);
    } else {
      const pin = Number(/Pin\((\d+)/.exec(source.slice(source.lastIndexOf('_mpb(')))?.[1] ?? 2);
      const own = source.slice(source.lastIndexOf('_mpb('));
      let used = pin;
      if (own.includes('1 / 0')) {
        board.on.add(pin);
        say('before\n');
        error =
          'Traceback (most recent call last):\n  File "<stdin>", line 180, in <module>\n  File "<stdin>", line 166, in _mpb\n  File "<string>", line 3, in <module>\nZeroDivisionError: divide by zero\n';
      } else if (own.includes('def light(on)')) {
        // On, Off and Blink: the pin changes and is read back, and nothing lights, as on many boards.
        const set = (on) => {
          if (on) board.on.add(pin);
          else board.on.delete(pin);
          mark(`back ${on} ${board.held ? 0 : on}`);
        };
        if (own.includes('time.sleep(0.5)')) {
          for (let on = 1; !stopped; on = 1 - on) {
            set(on);
            await sleep(200);
          }
        } else if (own.includes('light(1)')) {
          set(1);
          while (!stopped) await sleep(500);
        } else {
          set(0);
        }
      } else if (own.includes(' value')) {
        while (!stopped) {
          mark(`value ${board.level}`);
          await sleep(100);
        }
      } else if (own.includes('Hello from')) {
        used = '-';
        say('Hello from Generic ESP32 module with ESP32\n');
        const last = own.includes('range(1, 11)') ? 10 : Infinity;
        for (let count = 1; count <= last && !stopped; count += 1) {
          say(`${count}\n`);
          await sleep(60);
        }
      }
      if (run !== mine || mode !== 'running') return;
      board.on.clear();
      mark(`off ${stopped ? 'stop' : 'end'} ${used} 0`);
    }
    if (run !== mine || mode !== 'running') return;
    stop = null;
    mode = 'raw';
    send('\x04');
    say(error);
    send('\x04>');
  }

  function byte(char) {
    if (board.kind !== 'micropython' || mode === 'reset') return;
    if (mode === 'running') {
      if (char === '\x03' && !board.deaf) stop?.();
    } else if (mode === 'paste') {
      if (char === '\x04') {
        const { source } = paste;
        paste = null;
        send('\x04');
        void start(source);
        return;
      }
      paste.source += char;
      paste.room -= 1;
      if (paste.room === 0) {
        paste.room = 128;
        send('\x01');
      }
    } else if (mode === 'raw') {
      if (char === '\x01' && line === '\x05A') {
        line = '';
        mode = 'paste';
        paste = { source: '', room: 128 };
        controller.enqueue(Uint8Array.of(0x52, 1, 128, 0, 1));
      } else if (char === '\x01') send(GREETING);
      else if (char === '\x02') {
        mode = 'friendly';
        send('\r\n>>> ');
      } else if (char === '\x03') line = '';
      else if (char === '\x04') board.softResets += 1;
      else line += char;
    } else if (char === '\x01') {
      mode = 'raw';
      line = '';
      send(`\r\n${GREETING}`);
    } else if (char === '\r' || char === '\x03') send('\r\n>>> ');
  }

  const listeners = new Set();
  const port = {
    readable: null,
    writable: null,
    async open({ baudRate }) {
      board.log.push(`open ${baudRate}`);
      mode = 'friendly';
      port.readable = new ReadableStream({ start: (c) => (controller = c) });
      port.writable = new WritableStream({
        write: (chunk) => {
          for (const code of chunk) byte(String.fromCharCode(code));
        },
      });
      dtr = true;
      rts = true;
      if (board.restartsOnOpen) boot();
    },
    async close() {
      if (port.readable?.locked || port.writable?.locked) throw new TypeError('locked');
      board.log.push('close');
      controller = null;
      port.readable = null;
      port.writable = null;
    },
    async setSignals({ dataTerminalReady = dtr, requestToSend = rts }) {
      lines(dataTerminalReady, requestToSend);
    },
    getInfo: () => ({ usbVendorId: 0x10c4, usbProductId: 0xea60 }),
    addEventListener: (_type, listener) => listeners.add(listener),
    removeEventListener: (_type, listener) => listeners.delete(listener),
  };
  board.unplug = () => {
    const old = controller;
    controller = null;
    port.readable = null;
    stop?.();
    old?.error(new DOMException('The device has been lost.', 'NetworkError'));
    for (const listener of [...listeners]) listener();
  };

  Object.defineProperty(Navigator.prototype, 'serial', {
    configurable: true,
    get: () => ({
      requestPort: async (options) => {
        board.filters.push(options?.filters?.length ?? 0);
        if (board.hidden) throw new DOMException('No port selected by the user.', 'NotFoundError');
        return port;
      },
    }),
  });
})();
