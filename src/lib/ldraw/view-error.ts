/**
 * Why a 3D view (./view3d.ts) could not be drawn, as a phrase the page says in the site's language
 * (ADR 0029): the browser cannot draw in 3D at all, or something else went wrong. Apart from
 * ./view3d.ts, so the hooks that catch the error need not load three.js to read it.
 */
import { english, phrase, type Phrase } from '../i18n/phrase';

/** What ./view3d.ts throws when the browser cannot draw in 3D: WebGL is off or not supported. */
export class NoWebGlError extends Error {
  constructor() {
    super('This browser cannot draw in 3D (WebGL is off or not supported).');
    this.name = 'NoWebGlError';
  }
}

/**
 * What ./view3d.ts throws when the device has taken this canvas's graphics away (./graphics-lost.ts):
 * nothing can be drawn on it now, which says nothing about the device: they may come back, or a new
 * canvas may get its own.
 */
export class GraphicsLostError extends Error {
  constructor() {
    super('The device took this view’s graphics away.');
    this.name = 'GraphicsLostError';
  }
}

/**
 * What ./view3d.ts throws when the page has gone on to another view while this one was still being
 * made: the two share a canvas, so the late one must not draw on it. The page shows nothing for it.
 */
export class ViewNotWantedError extends Error {
  constructor() {
    super('This view is no longer wanted.');
    this.name = 'ViewNotWantedError';
  }
}

/**
 * A 3D view that failed: `no-webgl` when the browser cannot draw in 3D, else `failed`. `said` is
 * what the page shows, in the site's language (`sayPhrase`); what another error said (the
 * browser's or three.js's own words) goes in its slot as it is. `message` is `said` in English.
 */
export interface View3dFailure {
  readonly status: 'error';
  readonly why: 'no-webgl' | 'failed';
  readonly said: Phrase;
  readonly message: string;
}

/** The failure a caught error means, for a run on a mat or a LEGO model in the model dialog. */
export function view3dFailure(error: unknown, view: 'run' | 'model'): View3dFailure {
  const noWebGl = error instanceof NoWebGlError;
  const detail = !noWebGl && error instanceof Error ? error.message.trim() : '';
  const said: Phrase =
    view === 'run'
      ? noWebGl
        ? phrase('view3d.noWebGl')
        : detail
          ? phrase('matrun.3d.failedWhy', { message: detail })
          : phrase('matrun.3d.failed')
      : noWebGl
        ? phrase('model.3d.error', { message: phrase('view3d.noWebGl') })
        : detail
          ? phrase('model.3d.error', { message: detail })
          : phrase('model.3d.failed');
  return { status: 'error', why: noWebGl ? 'no-webgl' : 'failed', said, message: english(said) };
}
