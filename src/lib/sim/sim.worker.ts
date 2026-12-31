/**
 * Runs a program on a mat away from the page (ADR 0016, step 7c), so a program that never waits
 * cannot freeze it: the page ends this worker when it takes too long (./run.ts). MicroPython is
 * served from this site (scripts/vendor-assets.mjs) and loaded here, not bundled; so is the
 * physics engine (ADR 0020, step 13a), and only when the mat has an object the robot can push.
 *
 * What goes wrong until both are loaded is told apart (`loading`): it is the line, not the program.
 * Once both are loaded, and before any of the program runs, the worker is closed off (./lockdown.ts):
 * the program's Python cannot reach this site's storage or the network.
 */
import type { Rapier } from '../physics/world';
import { lockDown } from './lockdown';
import { runProgram, type LoadMicroPython, type SimInput } from './runner';
import { runTeam, type TeamMember } from './team';

interface Request {
  /** One robot's run, or, with `team`, two or more robots on one mat (ADR 0026). */
  readonly input?: SimInput;
  readonly team?: readonly TeamMember[];
  /** The site's address, ending in /. */
  readonly base: string;
}

/** The worker's way to answer, kept from before it is closed off: only this file has it. */
const answer = postMessage.bind(globalThis) as (message: object) => void;

addEventListener('message', (event: MessageEvent<Request>) => {
  void (async () => {
    const { input, team, base } = event.data;
    let loading = true;
    try {
      const url = `${base}vendor/micropython/micropython.js`;
      const micropython = (await import(
        /* webpackIgnore: true */ /* turbopackIgnore: true */ url
      )) as {
        loadMicroPython: LoadMicroPython;
      };
      const loadRapier = async () => {
        const rapier = (await import(
          /* webpackIgnore: true */ /* turbopackIgnore: true */ `${base}vendor/rapier/rapier.js`
        )) as Rapier;
        await rapier.init();
        return rapier;
      };
      const options = {
        wasmUrl: `${base}vendor/micropython/micropython.wasm`,
        loadRapier,
        beforeStart: () => {
          loading = false;
          lockDown();
        },
      };
      if (team) {
        const result = await runTeam(micropython.loadMicroPython, team, options);
        answer({ ok: true, result });
        return;
      }
      if (!input) throw new Error('Nothing to run.');
      const result = await runProgram(micropython.loadMicroPython, input, options);
      answer({ ok: true, result });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      answer({ ok: false, message, loading });
    }
  })();
});
