/**
 * For tests: runs a generated program on a simulated mat (MicroPython in Node) and says how it
 * ended, so every block's Python is shown to run through the simulated `pybricks`, not only to
 * compile (ADR 0016, step 7c).
 */
import { loadMicroPython } from '@micropython/micropython-webassembly-pyscript';
import { runProgram, type LoadMicroPython, type SimEnd, type SimResult } from './runner';

export async function runOnTestMat(code: string, timeLimitMs = 20_000): Promise<SimEnd> {
  return (await runResultOnTestMat(code, timeLimitMs)).end;
}

/** The whole run: what it printed (`events`), how long it took (`timeMs`) and how it ended. */
export async function runResultOnTestMat(code: string, timeLimitMs = 20_000): Promise<SimResult> {
  return runProgram(loadMicroPython as unknown as LoadMicroPython, {
    files: [{ name: 'main.py', code }],
    robot: {
      wheelDiameterMm: 56,
      trackMm: 112,
      left: 'A',
      right: 'B',
      mirrored: 'left',
      motorTopSpeedDegS: 1000,
    },
    start: { xMm: 1000, yMm: 500, headingDeg: 0 },
    timeLimitMs,
    driveSpeed: null,
    sensors: [],
    mat: { widthMm: 2362, heightMm: 1143, pixels: null, objects: [] },
  });
}
