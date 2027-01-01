// @vitest-environment jsdom
import { Group } from 'three';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ViewNotWantedError } from './view-error';
import { createModelView, createRunView } from './view3d';

/** What the pretended graphics chip was asked for: `render`, `dispose`, … */
const asked = vi.hoisted((): string[] => []);

vi.mock('three', async (original) => ({
  ...(await original<typeof import('three')>()),
  WebGLRenderer: class {
    shadowMap = {};
    setPixelRatio() {}
    setSize() {
      asked.push('setSize');
    }
    render() {
      asked.push('render');
    }
    dispose() {
      asked.push('dispose');
    }
    forceContextLoss() {
      asked.push('forceContextLoss');
    }
  },
}));
vi.mock('three/addons/loaders/LDrawLoader.js', () => ({
  LDrawLoader: class {
    setConditionalLineMaterial() {}
    preloadMaterials = () => Promise.resolve();
  },
}));
vi.mock('./read-model', () => ({
  pageTurn: () => Promise.resolve(),
  readPackedModel: () => Promise.resolve(new Group()),
}));

/** A canvas the page shows. */
function onThePage(): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  document.body.append(canvas);
  return canvas;
}

/** A model read while the page went on to another one, which is on the same canvas by then. */
describe('a view the page no longer wants once its model is read', () => {
  beforeEach(() => {
    asked.length = 0;
    // The mat's picture and its grid are painted before the robots are read.
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
  });

  it('leaves the tags of a LEGO model alone, and the canvas', async () => {
    const labels = document.createElement('div');
    labels.append('the tags of the model that came first');
    const made = createModelView(onThePage(), labels, '', '', () => false);
    await expect(made).rejects.toBeInstanceOf(ViewNotWantedError);
    expect(labels.textContent).toBe('the tags of the model that came first');
    expect(asked).toEqual(['dispose']);
  });

  it('does not draw an older robot over a run', async () => {
    const made = createRunView(onThePage(), {
      mat: { widthMm: 1200, heightMm: 800, walls: false, picture: null },
      robot: {
        model: null,
        outline: { minX: -60, maxX: 90, minY: -60, maxY: 60 },
        heightMm: 90,
        wheels: { diameterMm: 56, widthMm: 14, trackMm: 112 },
      },
      solids: [],
      pushable: [],
      ldconfigUrl: '',
      focus: { xMm: 100, yMm: 100 },
      wanted: () => false,
    });
    await expect(made).rejects.toBeInstanceOf(ViewNotWantedError);
    expect(asked).toEqual(['dispose']);
  });

  it('gives the graphics back at once when the page has put its canvas away', async () => {
    const canvas = document.createElement('canvas');
    const made = createModelView(canvas, document.createElement('div'), '', '', () => false);
    await expect(made).rejects.toBeInstanceOf(ViewNotWantedError);
    expect(asked).toEqual(['dispose', 'forceContextLoss']);
  });
});
