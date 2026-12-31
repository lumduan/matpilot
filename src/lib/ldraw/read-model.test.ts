import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Group, Material, Mesh, Object3D } from 'three';
import { LDrawLoader } from 'three/addons/loaders/LDrawLoader.js';
import { LDrawConditionalLineMaterial } from 'three/addons/materials/LDrawConditionalLineMaterial.js';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { packModel, readShapeLibrary } from './pack';
import { readPackedModel } from './read-model';
import { DRIVING_BASE_MPD, realBoxTable } from './test-models';

/** Reading a robot takes a second or two. */
vi.setConfig({ testTimeout: 60_000, hookTimeout: 60_000 });

const LDRAW = join(process.cwd(), 'third_party', 'ldraw');
const shapes = readShapeLibrary(JSON.parse(readFileSync(join(LDRAW, 'shapes.json'), 'utf8')))!;
const table = realBoxTable();
const packed = async (text: string) =>
  (
    await packModel(text, 'robot.ldr', shapes, table, (path) =>
      Promise.resolve(readFileSync(join(LDRAW, 'library', path), 'latin1')),
    )
  ).text;
const clawBot = () =>
  readFileSync(join(process.cwd(), 'src/lib/ldraw/fixtures/claw-bot.ldr'), 'utf8');

beforeEach(() => {
  const colours = readFileSync(join(LDRAW, 'LDConfig.ldr'), 'latin1');
  // three.js's FileLoader reports progress with the browser's ProgressEvent, which Node lacks.
  vi.stubGlobal(
    'ProgressEvent',
    class extends Event {
      constructor(type: string, init: Record<string, unknown> = {}) {
        super(type);
        Object.assign(this, init);
      }
    },
  );
  vi.stubGlobal('fetch', () => Promise.resolve(new Response(colours, { status: 200 })));
});
afterEach(() => vi.unstubAllGlobals());

async function newLoader() {
  const loader = new LDrawLoader();
  loader.setConditionalLineMaterial(LDrawConditionalLineMaterial);
  loader.smoothNormals = false;
  await loader.preloadMaterials('http://site/vendor/ldraw/LDConfig.ldr');
  return loader;
}
const asTheLoaderDoes = (loader: LDrawLoader, text: string) =>
  new Promise<Group>((resolve, reject) => loader.parse(text, resolve, reject));

interface Made {
  readonly type: string;
  readonly fileName: string;
}
/** The loader's own caches, as read-model.ts uses them. */
interface Internals {
  partsCache: {
    parseCache: { parse: unknown; getData: unknown };
    parseModel: unknown;
    loadModel: unknown;
    processIntoMesh: (file: Made) => Promise<Group>;
  };
}
const inside = (loader: LDrawLoader) => (loader as unknown as Internals).partsCache;

/** Every part the loader makes from here on. */
function watchMaking(loader: LDrawLoader): string[] {
  const made: string[] = [];
  const cache = inside(loader);
  const make = cache.processIntoMesh.bind(cache);
  cache.processIntoMesh = (file) => {
    if (/Part$/.test(file.type)) made.push(file.fileName.toLowerCase());
    return make(file);
  };
  return made;
}

/** All that is drawn: each thing's names from the model down, its place, its colours and its points. */
function drawing(root: Object3D) {
  root.updateMatrixWorld(true);
  const all: unknown[] = [];
  root.traverse((object) => {
    const path: string[] = [];
    for (let at: Object3D | null = object; at; at = at.parent) path.unshift(at.name);
    const { geometry, material } = object as Partial<Mesh>;
    all.push({
      path: path.join(' > '),
      at: object.matrixWorld.elements.map((value) => Math.round(value * 1e4) / 1e4),
      type: String(object.userData.type ?? ''),
      colours: [material ?? []].flat().map((one) => (one as Material).name),
      groups: geometry?.groups ?? [],
      points: geometry ? hash(geometry.getAttribute('position').array) : 0,
    });
  });
  return all;
}
const hash = (values: ArrayLike<number>) => {
  let sum = 17;
  for (let i = 0; i < values.length; i += 1) {
    sum = (sum * 31 + Math.round(values[i]! * 1000)) % 2 ** 40;
  }
  return `${values.length}:${sum}`;
};

describe('a packed LEGO model read for the 3D view', () => {
  it.each([
    ['the course robot', clawBot],
    ['a robot with submodels', () => DRIVING_BASE_MPD],
  ])('%s is the drawing the loader makes by itself', async (_, model) => {
    const text = await packed(model());
    const own = drawing(await asTheLoaderDoes(await newLoader(), text));
    const read = drawing(await readPackedModel(await newLoader(), text));
    expect(own.length).toBeGreaterThan(20);
    expect(read).toEqual(own);
  });

  it('makes each part once', async () => {
    const text = await packed(clawBot());
    const loader = await newLoader();
    const made = watchMaking(loader);
    await readPackedModel(loader, text);
    expect(made.length).toBeGreaterThan(40);
    expect(made).toHaveLength(new Set(made).size);
  });

  /** How often the page gets a turn when `msPerLook` pass between two looks at the clock. */
  async function turnsOfThePage(msPerLook: number) {
    let clock = 0;
    const now = vi.spyOn(performance, 'now').mockImplementation(() => (clock += msPerLook));
    let turns = 0;
    const Channel = MessageChannel;
    vi.stubGlobal(
      'MessageChannel',
      class {
        constructor() {
          turns += 1;
          return new Channel();
        }
      },
    );
    await readPackedModel(await newLoader(), await packed(clawBot()));
    now.mockRestore();
    return turns;
  }

  it('lets the page have a turn between two parts when they take long', async () => {
    expect(await turnsOfThePage(1000)).toBeGreaterThan(40);
  });

  it('goes on without a stop when they do not', async () => {
    expect(await turnsOfThePage(0)).toBe(0);
  });

  it('knows the insides of the loader it uses', async () => {
    const cache = inside(await newLoader());
    expect(cache.parseCache.parse).toBeTypeOf('function');
    expect(cache.parseCache.getData).toBeTypeOf('function');
    expect(cache.parseModel).toBeTypeOf('function');
    expect(cache.loadModel).toBeTypeOf('function');
    expect(cache.processIntoMesh).toBeTypeOf('function');
  });

  it('leaves a loader with other insides to itself', async () => {
    const group = { name: 'as ever' };
    const other = {
      parse: (_: string, done: (made: unknown) => void) => done(group),
    } as unknown as LDrawLoader;
    expect(await readPackedModel(other, 'text')).toBe(group);
  });
});
