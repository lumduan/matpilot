/**
 * Runs a program on a mat in a Web Worker (./sim.worker.ts) and gives the timeline (ADR 0016,
 * step 7c). A program that keeps the computer busy without waiting (a loop with nothing in it) is
 * stopped after `timeoutMs` of real time.
 */
import type { SimInput, SimResult } from './runner';
import type { TeamMember, TeamResult } from './team';

export async function runOnMat(input: SimInput, timeoutMs = 30_000): Promise<SimResult> {
  const worker = new Worker(new URL('./sim.worker.ts', import.meta.url), { type: 'module' });
  try {
    return await new Promise<SimResult>((resolve, reject) => {
      const timer = setTimeout(() => {
        resolve({
          frames: [{ t: 0, pose: input.start }],
          events: [],
          end: { reason: 'busy' },
          timeMs: 0,
          sensorsMissing: [],
          programDrive: null,
          wallContacts: [],
          physics: null,
        });
      }, timeoutMs);
      worker.addEventListener(
        'message',
        (event: MessageEvent<{ ok: boolean; result?: SimResult; message?: string }>) => {
          clearTimeout(timer);
          if (event.data.ok && event.data.result) resolve(event.data.result);
          else reject(new Error(event.data.message ?? 'The program could not be run.'));
        },
      );
      worker.addEventListener('error', (event) => {
        clearTimeout(timer);
        reject(new Error(event.message || 'The program could not be run.'));
      });
      worker.postMessage({ input, base: new URL('/', location.href).href });
    });
  } finally {
    worker.terminate();
  }
}

/**
 * Runs two or more robots on one mat, each with its own program (ADR 0026), in a Web Worker as
 * `runOnMat` does. Rejects when it takes longer than `timeoutMs` (the computer was too busy).
 */
export async function runTeamOnMat(
  members: readonly TeamMember[],
  timeoutMs = 60_000,
): Promise<TeamResult> {
  const worker = new Worker(new URL('./sim.worker.ts', import.meta.url), { type: 'module' });
  try {
    return await new Promise<TeamResult>((resolve, reject) => {
      const timer = setTimeout(
        () => reject(new Error('The computer was too busy to run both robots. Press Run again.')),
        timeoutMs,
      );
      worker.addEventListener(
        'message',
        (event: MessageEvent<{ ok: boolean; result?: TeamResult; message?: string }>) => {
          clearTimeout(timer);
          if (event.data.ok && event.data.result) resolve(event.data.result);
          else reject(new Error(event.data.message ?? 'The programs could not be run.'));
        },
      );
      worker.addEventListener('error', (event) => {
        clearTimeout(timer);
        reject(new Error(event.message || 'The programs could not be run.'));
      });
      worker.postMessage({ team: members, base: new URL('/', location.href).href });
    });
  } finally {
    worker.terminate();
  }
}
