/**
 * For tests: runs a generated program on a simulated mat (MicroPython in Node) and says how it
 * ended, so every block's Python is shown to run through the simulated `pybricks`, not only to
 * compile (ADR 0016, step 7c).
 */
import { loadMicroPython } from '@micropython/micropython-webassembly-pyscript';
import {
  runProgram,
  type LoadMicroPython,
  type SimEnd,
  type SimFile,
  type SimInput,
  type SimResult,
} from './runner';

export async function runOnTestMat(code: string, timeLimitMs = 20_000): Promise<SimEnd> {
  return (await runResultOnTestMat(code, timeLimitMs)).end;
}

/** The whole run: what it printed (`events`), how long it took (`timeMs`) and how it ended. */
export async function runResultOnTestMat(code: string, timeLimitMs = 20_000): Promise<SimResult> {
  return runFilesOnTestMat([{ name: 'main.py', code }], { timeLimitMs });
}

/**
 * Every file of a program (main.py first, as ../blocks/generator.ts makes them), with the test
 * robot; the test may give its own mat, sensors, start and time limit.
 */
export async function runFilesOnTestMat(
  files: readonly SimFile[],
  options: Partial<Pick<SimInput, 'start' | 'sensors' | 'mat' | 'timeLimitMs'>> = {},
): Promise<SimResult> {
  return runProgram(loadMicroPython as unknown as LoadMicroPython, {
    files,
    robot: {
      wheelDiameterMm: 56,
      trackMm: 112,
      left: 'A',
      right: 'B',
      mirrored: 'left',
      motorTopSpeedDegS: 1000,
    },
    start: options.start ?? { xMm: 1000, yMm: 500, headingDeg: 0 },
    timeLimitMs: options.timeLimitMs ?? 20_000,
    driveSpeed: null,
    sensors: options.sensors ?? [],
    mat: options.mat ?? { widthMm: 2362, heightMm: 1143, pixels: null, objects: [] },
  });
}
