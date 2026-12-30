import type { Group } from 'three';
import type { LDrawLoader } from 'three/addons/loaders/LDrawLoader.js';

/**
 * Reads a packed LEGO model with three.js's LDrawLoader, each part made once and the page left to
 * breathe between them.
 *
 * The loader keeps a part it has made, but asks for all of a model's parts at once, so none is kept
 * yet when the next copy of it is asked for: of the course's claw robot it made the friction pin 39
 * times and threw 38 away (149 parts made for 59 different ones, measured 2026-12-31 on three.js
 * 0.187). It also did all of it in one go, 4.9 s in which a phone answered no press. Here the parts are
 * made one after another before the model is put together, which then finds each one made.
 *
 * It reads the loader's own caches, which its types leave out (`read-model.test.ts` names them): a loader
 * without them reads the model as it always did.
 */
export async function readPackedModel(loader: LDrawLoader, packed: string): Promise<Group> {
  const parts = (loader as unknown as { partsCache?: Partial<PartsCache> }).partsCache;
  if (parts && canMakeAhead(parts)) {
    const parse = parts.parseCache.parse.bind(parts.parseCache);
    const breathe = breather();
    parts.parseModel = async (text) => {
      const model = parse(text);
      for (const name of partsOf(model, parts.parseCache)) {
        await breathe();
        // A part that fails is left out by the loader when it puts the model together, and said there.
        await parts.loadModel(name).catch(() => null);
      }
      await breathe();
      return parts.processIntoMesh(model);
    };
  }
  return new Promise((resolve, reject) => loader.parse(packed, resolve, reject));
}

/** A file as the loader has read it. */
interface ReadFile {
  readonly type: string;
  readonly subobjects: readonly { readonly fileName: string }[];
}

interface ParseCache {
  parse(text: string): ReadFile;
  /** The file, or `null` when it is not read (yet). */
  getData(fileName: string, clone: boolean): ReadFile | null | undefined;
}

interface PartsCache {
  readonly parseCache: ParseCache;
  parseModel(text: string): Promise<Group>;
  loadModel(fileName: string): Promise<Group>;
  processIntoMesh(file: ReadFile): Promise<Group>;
}

function canMakeAhead(parts: Partial<PartsCache>): parts is PartsCache {
  return (
    typeof parts.loadModel === 'function' &&
    typeof parts.processIntoMesh === 'function' &&
    typeof parts.parseCache?.parse === 'function' &&
    typeof parts.parseCache.getData === 'function'
  );
}

/** What the loader keeps once made: LDraw's parts, not a model's submodels nor its shortcuts. */
const isKept = (type: string): boolean => type === 'Part' || type === 'Unofficial_Part';

/** The different parts of a model, its submodels' too, in the order they come. */
function partsOf(model: ReadFile, cache: ParseCache): string[] {
  const names: string[] = [];
  const seen = new Set<string>();
  const look = (file: ReadFile) => {
    for (const { fileName } of file.subobjects) {
      const key = fileName.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      const inside = cache.getData(fileName, false);
      if (!inside?.subobjects) continue;
      if (isKept(inside.type)) names.push(fileName);
      else look(inside);
    }
  };
  look(model);
  return names;
}

/** How long the page may be kept busy before it gets a turn, in ms: a press is answered within it. */
const BUSY_MS = 24;

/** Gives the page a turn when it has been busy for a while. */
function breather(): () => Promise<void> {
  let since = performance.now();
  return async () => {
    if (performance.now() - since < BUSY_MS) return;
    await pageTurn();
    since = performance.now();
  };
}

/** Lets the page answer what waits for it, a press first. Not a timer: those crawl in a hidden tab. */
export function pageTurn(): Promise<void> {
  return new Promise((resolve) => {
    const { port1, port2 } = new MessageChannel();
    port1.onmessage = () => {
      port1.close();
      resolve();
    };
    port2.postMessage(null);
  });
}
