import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LEVELS } from './course';
import { levelTrials } from './level';
import { scenePixels } from './scene';
import { nameScale, sceneCanvas, visitedPicture } from './scene-picture';
import { TH_LABELS } from './texts/th';

/** What was written on the canvases, with the size of its letters and the room it had. */
let written: { text: string; size: number; room: number | undefined }[] = [];
/** The pixels put on the canvases, before anything was written. */
let put: Uint8ClampedArray[] = [];
/** The width of a letter, by its size. */
const LETTER = 0.6;

beforeEach(() => {
  written = [];
  put = [];
  const context = () => {
    const state = { font: '' };
    const size = () => Number(/([\d.]+)px/.exec(state.font)?.[1]);
    return new Proxy(state as Record<string, unknown>, {
      get: (target, name) =>
        name === 'fillText'
          ? (text: string, _x: number, _y: number, room?: number) =>
              written.push({ text, size: size(), room })
          : name === 'measureText'
            ? (text: string) => ({ width: text.length * size() * LETTER })
            : name === 'putImageData'
              ? (image: { data: Uint8ClampedArray }) => put.push(image.data)
              : (target[name as string] ?? (() => undefined)),
      set: (target, name, value) => {
        target[name as string] = value;
        return true;
      },
    });
  };
  vi.stubGlobal('document', {
    createElement: () => {
      const made = context();
      return { width: 0, height: 0, getContext: () => made };
    },
  });
  vi.stubGlobal(
    'ImageData',
    class {
      constructor(readonly data: Uint8ClampedArray) {}
    },
  );
});
afterEach(() => vi.unstubAllGlobals());

const scene = (id: string) => levelTrials(LEVELS.find((level) => level.id === id)!)[0]!.scene;

describe('the names on the mat (ADR 0029, proposed 2026-12-29)', () => {
  it('are the English ones in English, at the size they always had', () => {
    sceneCanvas(scene('moves-1'), 2);
    expect(written.map((each) => each.text)).toEqual(['Depot', 'Green house']);
    const before = written;
    written = [];
    sceneCanvas(scene('moves-1'), 2, { names: null });
    expect(written).toEqual(before);
  });

  it('are the Thai ones the goal and the messages say, in Thai', () => {
    sceneCanvas(scene('moves-1'), 2, { names: TH_LABELS });
    expect(written.map((each) => each.text)).toEqual([TH_LABELS['Depot'], 'บ้านสีเขียว']);
  });

  it('are on a flag as it fades too', () => {
    const flags = scene('moves-10');
    const zone = flags.zones.find((each) => /^Flag/i.test(each.label))!;
    visitedPicture(flags, zone, TH_LABELS);
    // A piece of the mat, cut out around the flag: every name is written, the flag's own in view.
    expect(written.map((each) => each.text)).toEqual(
      flags.zones.filter((each) => !each.hidden).map((each) => TH_LABELS[each.label]),
    );
    expect(written.map((each) => each.text)).toContain(TH_LABELS[zone.label]);
  });

  it('stay as typed where the table has none: a made level’s own', () => {
    const own = scene('moves-1');
    const zones = own.zones.map((zone, index) => ({ ...zone, label: `Batcave ${index}` }));
    sceneCanvas({ ...own, zones }, 2, { names: TH_LABELS });
    expect(written.map((each) => each.text)).toEqual(['Batcave 0', 'Batcave 1']);
  });

  it('change nothing a sensor reads: the shapes under them are a run’s own', () => {
    const mat = scene('moves-1');
    sceneCanvas(mat, 1, { names: TH_LABELS });
    expect(put).toHaveLength(1);
    expect(Buffer.from(put[0]!.buffer).equals(Buffer.from(scenePixels(mat).data.buffer))).toBe(
      true,
    );
  });

  it('are written smaller when they are longer than their zone, never below 0.7', () => {
    expect(nameScale(50, 100)).toBe(1);
    expect(nameScale(125, 100)).toBeCloseTo(0.8);
    expect(nameScale(400, 100)).toBe(0.7);
  });
});
