/**
 * Closing off the simulation's Web Worker before a program runs (./sim.worker.ts; a security
 * review, 2026-12-22). MicroPython's WebAssembly port lets Python reach the worker's JavaScript,
 * so Python that is not the blocks' own could use whatever the worker can: this site's storage,
 * and requests in this site's name. A run needs neither once MicroPython and the physics engine are
 * loaded, so everything the worker's global scope offers goes away then, except the names in
 * {@link KEPT}: the language itself, and what those two engines still use.
 *
 * What is kept is listed, not what is taken, so a browser's new way to store or send something is
 * closed off too. The browser puts most of these on the prototypes of the worker's scope
 * (`WorkerGlobalScope.prototype.caches`, `fetch`, `indexedDB`), so every object on its prototype
 * chain is cleared, not only the scope itself. Each run has its own worker, which ends with it, so
 * nothing is ever put back.
 */

const names = (text: string): string[] => text.trim().split(/\s+/);

/** The language's own names, but `eval` and `Function`, which make code of a text. */
const LANGUAGE = names(`
  globalThis undefined NaN Infinity isNaN isFinite parseInt parseFloat
  Object Boolean Symbol Number BigInt Math Date String RegExp JSON Intl Promise Proxy Reflect
  Array Map Set WeakMap WeakSet WeakRef FinalizationRegistry Iterator ArrayBuffer DataView
  Int8Array Uint8Array Uint8ClampedArray Int16Array Uint16Array Int32Array Uint32Array
  Float32Array Float64Array BigInt64Array BigUint64Array
  Error AggregateError EvalError RangeError ReferenceError SyntaxError TypeError URIError
  encodeURI encodeURIComponent decodeURI decodeURIComponent
`);

/** What the two engines use: WebAssembly, text, random numbers, a clock, a developer's messages. */
const ENGINES = names('WebAssembly TextDecoder TextEncoder crypto performance console');

/** MicroPython's own tables, which it keeps on the global scope (./team.ts, `PROXY_OBJECTS`). */
const MICROPYTHON = names(`
  Module proxy_js_ref proxy_js_ref_next proxy_js_ref_map proxy_js_map proxy_js_existing
  pyProxyFinalizationRegistry
`);

/** The names a run still needs. Everything else goes away, whatever it is. */
const KEPT: ReadonlySet<string> = new Set([...LANGUAGE, ...ENGINES, ...MICROPYTHON]);

/**
 * The ways out of a worker known today: this site's storage; requests, and code from elsewhere;
 * other pages and workers of this site, and the page itself, whose answer is the worker's to give.
 * All of them are gone because {@link KEPT} does not name them; this list is what must be gone
 * for the program to run at all, and what the tests look for.
 */
export const WAYS_OUT: readonly string[] = names(`
  caches indexedDB cookieStore navigator webkitRequestFileSystem webkitRequestFileSystemSync
  webkitResolveLocalFileSystemURL webkitResolveLocalFileSystemSyncURL
  fetch fetchLater XMLHttpRequest WebSocket WebSocketStream EventSource WebTransport
  RTCPeerConnection FontFace fonts Request importScripts Worker SharedWorker
  eval Function setTimeout setInterval
  BroadcastChannel MessageChannel postMessage Notification close
`);

/** Clears the scope, and every object it inherits from; throws if a way out is still there. */
export function lockDown(scope: object = globalThis): void {
  for (
    let at: object | null = scope;
    at !== null && at !== Object.prototype;
    at = Object.getPrototypeOf(at) as object | null
  ) {
    for (const name of Object.getOwnPropertyNames(at)) {
      if (KEPT.has(name)) continue;
      // What cannot be deleted (a script's own `var`) can still be emptied.
      if (!Reflect.deleteProperty(at, name)) {
        Reflect.defineProperty(at, name, { value: undefined });
      }
    }
  }
  // A function's constructor makes code of a text too: `(() => {}).constructor` is `Function`.
  for (const each of FUNCTION_KINDS) {
    Reflect.defineProperty(Object.getPrototypeOf(each) as object, 'constructor', {
      value: undefined,
    });
  }
  const left = WAYS_OUT.filter((name) => (scope as Record<string, unknown>)[name] !== undefined);
  if (left.length > 0) {
    throw new Error(`The simulation could not be closed off: ${left.join(', ')}`);
  }
}

/** One function of each kind: each kind has its own constructor. */
const FUNCTION_KINDS: readonly object[] = [
  () => undefined,
  async () => undefined,
  function* () {
    yield undefined;
  },
  async function* () {
    yield undefined;
  },
];
