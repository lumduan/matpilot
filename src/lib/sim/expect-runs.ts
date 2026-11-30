/**
 * For tests: runs a generated program on a simulated mat (MicroPython in Node) and says how it
 * ended, so every block's Python is shown to run through the simulated `pybricks`, not only to
 * compile (ADR 0016, step 7c).
 */
import { loadMicroPython } from '@micropython/micropython-webassembly-pyscript';
import type { Rapier } from '../physics/world';
import {
  runProgram,
  type LoadMicroPython,
  type SimEnd,
  type SimFile,
  type SimInput,
  type SimResult,
} from './runner';

/** The physics engine for a run with objects the robot can push (ADR 0020), as the tests load it. */
export async function loadRapier(): Promise<Rapier> {
  const rapier = await import('@dimforge/rapier3d-deterministic-compat');
  await rapier.init();
  return rapier;
}

export async function runOnTestMat(code: string, timeLimitMs = 20_000): Promise<SimEnd> {
  return (await runResultOnTestMat(code, timeLimitMs)).end;
}

/** The whole run: what it printed (`events`), how long it took (`timeMs`) and how it ended. */
export async function runResultOnTestMat(code: string, timeLimitMs = 20_000): Promise<SimResult> {
  return runFilesOnTestMat([{ name: 'main.py', code }], { timeLimitMs });
}

/**
 * Every file of a program (main.py first, as ../blocks/generator.ts makes them), with the test
 * robot; the test may give its own mat, sensors, start and time limit, and solid objects and
 * stalls (`physics`, ADR 0020: walls and objects stop the robot by its outline, and its motors
 * stall), with the engine for the objects it can push (`loadRapier`).
 */
export async function runFilesOnTestMat(
  files: readonly SimFile[],
  options: Partial<Pick<SimInput, 'start' | 'sensors' | 'mat' | 'timeLimitMs' | 'physics'>> & {
    readonly loadRapier?: () => Promise<Rapier>;
  } = {},
): Promise<SimResult> {
  return runProgram(
    loadMicroPython as unknown as LoadMicroPython,
    {
      files,
      robot: {
        wheelDiameterMm: 56,
        trackMm: 112,
        left: 'A',
        right: 'B',
        mirrored: 'left',
        motorTopSpeedDegS: 1000,
        // 70 mm behind the wheels, 130 mm ahead, 120 mm wide, as ./physics.test.ts's robot.
        outline: { minX: -70, maxX: 130, minY: -60, maxY: 60 },
        heightMm: 100,
      },
      start: options.start ?? { xMm: 1000, yMm: 500, headingDeg: 0 },
      timeLimitMs: options.timeLimitMs ?? 20_000,
      driveSpeed: null,
      sensors: options.sensors ?? [],
      mat: options.mat ?? { widthMm: 2362, heightMm: 1143, pixels: null, objects: [] },
      physics: options.physics ?? null,
    },
    options.loadRapier ? { loadRapier: options.loadRapier } : {},
  );
}
