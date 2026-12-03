/**
 * The Xbox controller on the mat (ADR 0022, unit 8): a recording plays back to the program's
 * XboxController from the moment it connects; without one, the program cannot run on the mat.
 */
import { loadMicroPython } from '@micropython/micropython-webassembly-pyscript';
import { describe, expect, it } from 'vitest';
import type { ControllerTape } from '../controller/tape';
import { runProgram, type LoadMicroPython, type SimInput } from './runner';

const load = loadMicroPython as unknown as LoadMicroPython;

const input = (main: string, controller: ControllerTape | null): SimInput => ({
  files: [{ name: 'main.py', code: main }],
  robot: {
    wheelDiameterMm: 56,
    trackMm: 112,
    left: 'A',
    right: 'B',
    mirrored: 'left',
    motorTopSpeedDegS: 1000,
  },
  start: { xMm: 500, yMm: 500, headingDeg: 0 },
  timeLimitMs: 10_000,
  driveSpeed: null,
  sensors: [],
  mat: { widthMm: 1000, heightMm: 1000, pixels: null, objects: [] },
  controller,
});

const READ = `from pybricks.iodevices import XboxController
from pybricks.parameters import Button
from pybricks.tools import wait

xbox = XboxController(timeout=30000)
for step in range(4):
    pressed = xbox.buttons.pressed()
    names = sorted(name for name in ("A", "B", "LB", "MENU") if getattr(Button, name) in pressed)
    print(step, xbox.joystick_left(), xbox.joystick_right(), xbox.triggers(), names)
    xbox.rumble(power=80, duration=150, count=1, delay=150)
    wait(500)
`;

const TAPE: ControllerTape = [
  { atMs: 0, words: 'connects' },
  { atMs: 400, left: [0, 100], buttons: ['A'], words: 'forward, A' },
  { atMs: 900, right: [-50, 25], triggers: [0, 100], buttons: ['LB', 'B'], words: 'more' },
  { atMs: 1400, buttons: ['MENU'], words: 'menu' },
];

describe('the Xbox controller in the simulation', () => {
  it('cannot run without a recording', async () => {
    const result = await runProgram(load, input(READ, null));
    expect(result.end).toEqual({ reason: 'unsupported', what: 'the Xbox controller' });
  });

  it('plays a recording back: sticks, triggers and buttons as Pybricks gives them', async () => {
    const result = await runProgram(load, input(READ, TAPE));
    expect(result.end).toEqual({ reason: 'finished' });
    expect(
      result.events.filter((event) => event.kind === 'print').map((event) => event.text),
    ).toEqual([
      '0 (0, 0) (0, 0) (0, 0) []',
      "1 (0, 100) (0, 0) (0, 0) ['A']",
      "2 (0, 0) (-50, 25) (0, 100) ['B', 'LB']",
      "3 (0, 0) (0, 0) (0, 0) ['MENU']",
    ]);
  });
});
