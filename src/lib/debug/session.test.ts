/**
 * The page's half of Debug on the real hub (ADR 0036): the session's states and commands, then the
 * whole path as the Blocks page wires it (useHubRunner): a hub over USB (../usb/fake-serial-hub.ts)
 * that runs a debug copy's protocol, HubConnection (the only module that writes to the hub, one
 * write at a time), the Monitor, which hands the session the @stp lines, and the session's
 * commands going back as WRITE_STDIN.
 */
import { describe, expect, it } from 'vitest';
import { HubConnection } from '../ble/hub-connection';
import { MonitorStore } from '../monitor/store';
import { FakeSerialHub } from '../usb/fake-serial-hub';
import { OutMessage, type SerialLike } from '../usb/serial-link';
import { DebugSession, type DebugCommand } from './session';

const now = (callback: () => void) => callback();

function session() {
  const sent: DebugCommand[] = [];
  const debug = new DebugSession((command) => sent.push(command), now);
  return { debug, sent };
}

describe('the debug session', () => {
  it('answers the copy’s hello with n, so it pauses before its first block', () => {
    const { debug, sent } = session();
    debug.start(3);
    expect(debug.getSnapshot()).toMatchObject({ phase: 'starting', steps: 3, heard: false });
    debug.push('@stp hi 3');
    expect(sent).toEqual(['n']);
    expect(debug.getSnapshot()).toMatchObject({ phase: 'stepping', heard: true });
    debug.push('@stp 0 p ["count",0,"#Cr",45]');
    expect(debug.getSnapshot()).toMatchObject({ phase: 'paused', step: 0, moved: false });
    expect([...debug.getSnapshot().values]).toEqual([
      ['count', 0],
      ['#Cr', 45],
    ]);
  });

  it('does not answer another copy’s hello, nor any line before a debug run', () => {
    const { debug, sent } = session();
    debug.start(3);
    debug.push('@stp hi 9');
    expect(sent).toEqual([]);
    expect(debug.getSnapshot().phase).toBe('starting');
    const idle = session();
    idle.debug.push('@stp hi 3');
    idle.debug.push('@stp 0 r');
    expect(idle.sent).toEqual([]);
    expect(idle.debug.getSnapshot()).toMatchObject({ phase: 'off', step: null });
  });

  it('follows the steps when the hello was lost: the program runs on, and Pause still works', () => {
    const { debug, sent } = session();
    debug.start(3);
    debug.push('@stp 1 r ["a",1]');
    expect(debug.getSnapshot()).toMatchObject({ phase: 'running', step: 1, heard: false });
    debug.next();
    expect(sent).toEqual(['n']);
    debug.push('@stp 2 p');
    expect(debug.getSnapshot()).toMatchObject({ phase: 'paused', step: 2 });
  });

  it('steps with Next, runs on with Continue, and pauses again with Pause', () => {
    const { debug, sent } = session();
    debug.start(4);
    debug.push('@stp hi 4');
    debug.push('@stp 0 p ["count",0,"#Cr",40]');
    // A value seen for the first time is new, not changed.
    expect([...debug.getSnapshot().changed]).toEqual([]);
    debug.next();
    expect(debug.getSnapshot().phase).toBe('stepping');
    // The block ran with the robot moving: the pause before the next one stopped it.
    debug.push('@stp 1 m ["count",1,"side",2]');
    expect(debug.getSnapshot()).toMatchObject({ phase: 'paused', step: 1, moved: true });
    expect([...debug.getSnapshot().changed]).toEqual(['count']);
    debug.continue();
    expect(debug.getSnapshot()).toMatchObject({ phase: 'running', moved: false });
    debug.push('@stp 2 r');
    debug.push('@stp 3 r ["count",2]');
    debug.push('@stp 2 r');
    expect(debug.getSnapshot()).toMatchObject({ phase: 'running', step: 2 });
    expect(debug.getSnapshot().values.get('count')).toBe(2);
    expect([...debug.getSnapshot().changed]).toEqual([]);
    expect(debug.getSnapshot().counts.get(2)).toBe(2);
    // Pause: n, and the program pauses before its next block.
    debug.next();
    expect(debug.getSnapshot().phase).toBe('stepping');
    debug.push('@stp 3 r');
    expect(debug.getSnapshot().phase).toBe('stepping');
    debug.push('@stp 2 p');
    expect(debug.getSnapshot()).toMatchObject({ phase: 'paused', step: 2 });
    expect(sent).toEqual(['n', 'n', 'c', 'n']);
  });

  it('sends nothing that makes no sense in its state, and ignores steps out of the table', () => {
    const { debug, sent } = session();
    debug.next();
    debug.continue();
    debug.start(2);
    // Still starting: nothing to pause or go on from yet.
    debug.next();
    debug.continue();
    expect(sent).toEqual([]);
    debug.push('@stp hi 2');
    debug.continue();
    debug.continue();
    expect(sent).toEqual(['n', 'c']);
    debug.push('@stp 5 r');
    debug.push('@stp 1 x');
    expect(debug.getSnapshot().step).toBeNull();
  });

  it('ends, keeping the last step and values, and closes', () => {
    const { debug } = session();
    debug.start(2);
    debug.push('@stp hi 2');
    debug.push('@stp 1 p ["a",1]');
    debug.end('stopped');
    expect(debug.getSnapshot()).toMatchObject({ phase: 'ended', end: 'stopped', step: 1 });
    expect(debug.live).toBe(false);
    // Lines after the end are not followed.
    debug.push('@stp 0 p');
    expect(debug.getSnapshot().step).toBe(1);
    debug.close();
    expect(debug.getSnapshot().phase).toBe('off');
  });

  it('tells its subscribers at most once a frame', () => {
    const frames: (() => void)[] = [];
    const debug = new DebugSession(
      () => undefined,
      (callback) => frames.push(callback),
    );
    let heard = 0;
    debug.subscribe(() => (heard += 1));
    debug.start(3);
    debug.push('@stp hi 3');
    debug.push('@stp 0 r');
    debug.push('@stp 1 r');
    expect(frames).toHaveLength(1);
    frames.shift()!();
    expect(heard).toBe(1);
    expect(debug.getSnapshot().step).toBe(1);
  });
});

// ------------------------------------------------------------------------------------------
// The whole path, over USB.

const RUNNING = 1 << 6;
const status = (flags: number) => Uint8Array.of(0, flags, 0, 0, 0, 0, 0);
const stdout = (text: string) => Uint8Array.of(1, ...new TextEncoder().encode(text));
const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

/** Waits (a few hundred event-loop turns at most) until `predicate` holds. */
async function until(predicate: () => boolean): Promise<void> {
  for (let i = 0; i < 500 && !predicate(); i += 1) await tick();
  expect(predicate()).toBe(true);
}

/**
 * A hub running a debug copy of three steps the way ./hub-module.ts does: hello at the start; a
 * pause line for each `n`; on `c` the remaining steps run and the program ends; STOP ends it.
 */
function debugHub() {
  let next = 0;
  let running = false;
  const STEPS = 3;
  return new FakeSerialHub({
    onCommand: (command, hub) => {
      const say = (text: string) => queueMicrotask(() => hub.event(stdout(text)));
      const end = () => {
        running = false;
        queueMicrotask(() => hub.event(status(0)));
      };
      if (command[0] === 0x01) {
        running = true;
        next = 0;
        queueMicrotask(() => hub.event(status(RUNNING)));
        // The program's own print, and the hello, split across two messages.
        say('hello from the program\n@stp h');
        say(`i ${STEPS}\n`);
      } else if (command[0] === 0x00 && running) {
        end();
      } else if (command[0] === 0x06 && running) {
        const letter = String.fromCharCode(command[1]!);
        if (letter === 'n' && next < STEPS) {
          say(`@stp ${next} p ["step",${next}]\n`);
          next += 1;
        } else if (letter === 'c') {
          for (; next < STEPS; next += 1) say(`@stp ${next} r\n`);
          end();
        }
      }
      return 0;
    },
  });
}

async function connectedDebugHub() {
  const hub = debugHub();
  const serial: SerialLike = { requestPort: () => Promise.resolve(hub) };
  const connection = new HubConnection(() => undefined, serial);
  await connection.connectUsb();
  // As useHubRunner wires them.
  const store = new MonitorStore({ schedule: now });
  const debug = new DebugSession((command) => void connection.writeStdin(command), now);
  connection.onOutput((bytes) => store.pushOutput(bytes));
  store.onDebugLine((line) => debug.push(line));
  connection.subscribe((snapshot) => {
    if (debug.live && snapshot.program.phase === 'idle' && !snapshot.flags.userProgramRunning) {
      if (debug.getSnapshot().heard) debug.end('finished');
    }
  });
  return { hub, connection, store, debug };
}

const stdinSent = (hub: FakeSerialHub) =>
  hub.sent
    .filter((m) => m.type === OutMessage.Command && m.payload[1] === 0x06)
    .map((m) => String.fromCharCode(...m.payload.slice(2)));

describe('a debug run over USB, as the Blocks page wires it', () => {
  it('pauses at the first block, steps with Next, runs on with Continue, and ends', async () => {
    const { hub, connection, store, debug } = await connectedDebugHub();
    debug.start(3);
    expect((await connection.run(Uint8Array.of(1, 2, 3))).ok).toBe(true);
    await until(() => debug.getSnapshot().phase === 'paused');
    expect(debug.getSnapshot()).toMatchObject({ step: 0, heard: true });
    expect(debug.getSnapshot().values.get('step')).toBe(0);
    debug.next();
    await until(() => debug.getSnapshot().step === 1 && debug.getSnapshot().phase === 'paused');
    debug.continue();
    await until(() => debug.getSnapshot().phase === 'ended');
    expect(debug.getSnapshot()).toMatchObject({ step: 2, end: 'finished' });
    // One letter of stdin a command, each a WRITE_STDIN of its own: n (hello), n (Next), c.
    expect(stdinSent(hub)).toEqual(['n', 'n', 'c']);
    // The Monitor shows the program's own print, never an @stp line.
    const text = store.getSnapshot().lines.map((line) => line.text);
    expect(text).toContain('hello from the program');
    expect(text.some((line) => line.includes('@stp'))).toBe(false);
  });

  it('stops at once while paused: Stop is STOP, as for any program', async () => {
    const { hub, connection, debug } = await connectedDebugHub();
    debug.start(3);
    await connection.run(Uint8Array.of(1, 2, 3));
    await until(() => debug.getSnapshot().phase === 'paused');
    await connection.stop();
    const commands = hub.sent.filter((m) => m.type === OutMessage.Command).map((m) => m.payload[1]);
    expect(commands.at(-1)).toBe(0x00);
    await until(() => !connection.getSnapshot().flags.userProgramRunning);
    expect(stdinSent(hub)).toEqual(['n']);
  });
});
