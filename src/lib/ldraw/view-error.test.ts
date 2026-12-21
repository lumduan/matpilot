import { describe, expect, it } from 'vitest';
import { sayPhrase } from '../i18n/phrase';
import { wordsFor } from '../i18n/words';
import { NoWebGlError, view3dFailure } from './view-error';

const thai = (said: Parameters<typeof sayPhrase>[1]) => sayPhrase(wordsFor('th', true), said);

describe('why a 3D view could not be drawn', () => {
  it('says a browser that cannot draw in 3D in the site’s language, the run’s view and the model’s', () => {
    const run = view3dFailure(new NoWebGlError(), 'run');
    expect(run.why).toBe('no-webgl');
    expect(run.message).toBe('This browser cannot draw in 3D (WebGL is off or not supported).');
    expect(thai(run.said)).toBe('เบราว์เซอร์นี้วาดภาพ 3D ไม่ได้ (WebGL ปิดอยู่ หรือไม่รองรับ)');

    const model = view3dFailure(new NoWebGlError(), 'model');
    expect(model.why).toBe('no-webgl');
    expect(model.message).toBe(
      'The 3D view is not available: This browser cannot draw in 3D (WebGL is off or not supported).',
    );
    expect(thai(model.said)).toBe('ดูแบบ 3D ไม่ได้: เบราว์เซอร์นี้วาดภาพ 3D ไม่ได้ (WebGL ปิดอยู่ หรือไม่รองรับ)');
  });

  it('puts what another error said after its own words, which are in the site’s language', () => {
    const run = view3dFailure(new Error('HTTP 404'), 'run');
    expect(run.why).toBe('failed');
    expect(run.message).toBe('The run could not be drawn in 3D: HTTP 404');
    expect(thai(run.said)).toBe('วาดการรันแบบ 3D ไม่ได้: HTTP 404');
    const model = view3dFailure(new Error('HTTP 404'), 'model');
    expect(model.message).toBe('The 3D view is not available: HTTP 404');
    expect(thai(model.said)).toBe('ดูแบบ 3D ไม่ได้: HTTP 404');
  });

  it('has words of its own when the error said nothing', () => {
    expect(view3dFailure('not an Error', 'run').message).toBe('The run could not be drawn in 3D.');
    expect(thai(view3dFailure(new Error(' '), 'run').said)).toBe('วาดการรันแบบ 3D ไม่ได้');
    expect(view3dFailure(undefined, 'model').message).toBe('The model could not be drawn in 3D.');
    expect(thai(view3dFailure(undefined, 'model').said)).toBe('วาดโมเดลแบบ 3D ไม่ได้');
  });

  it('is still an Error, named, where it is logged', () => {
    const error = new NoWebGlError();
    expect(error).toBeInstanceOf(Error);
    expect(error.name).toBe('NoWebGlError');
  });
});
