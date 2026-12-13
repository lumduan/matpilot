'use client';

import { useEffect, useRef } from 'react';
import { ControllerDrawing } from '@/components/blocks/ControllerPanel';
import { Icon } from '@/components/Icon';
import { useGamepadRecorder } from '@/hooks/useGamepad';
import { useWords } from '@/hooks/useLocale';
import type { WordKey } from '@/lib/i18n/words';
import { controllerProfile } from '@/lib/controller/layout';
import type { DriveStyle, PreviewPose } from '@/lib/controller/preview';
import type { ControllerTape } from '@/lib/controller/tape';

const STYLE_WORDS: Record<DriveStyle, WordKey> = {
  ONE_STICK: 'tape.styleOne',
  TANK: 'tape.styleTank',
  RACING: 'tape.styleRacing',
};

/**
 * Recording a drive of your own (ADR 0022, unit 8): an Xbox controller plugged into the computer
 * drives a quick preview of the robot on the level's mat; when it is done, Run plays the recording
 * to the program instead of the driver's.
 */
export function RecordPanel({
  picture,
  widthMm,
  heightMm,
  start,
  style,
  own,
  onRecorded,
  onForget,
}: {
  picture: ImageBitmap | null;
  widthMm: number;
  heightMm: number;
  start: PreviewPose;
  style: DriveStyle;
  own: boolean;
  onRecorded: (tape: ControllerTape) => void;
  onForget: () => void;
}) {
  const words = useWords();
  const recorder = useGamepadRecorder(style, start);
  const canvas = useRef<HTMLCanvasElement>(null);
  const { state, pose, hands } = recorder;
  const recorded = state.kind === 'done' ? state.tape : null;

  useEffect(() => {
    if (recorded) onRecorded(recorded);
  }, [recorded, onRecorded]);

  // The mat and the robot, a little triangle pointing the way it faces.
  useEffect(() => {
    const view = canvas.current;
    const context = view?.getContext('2d');
    if (!view || !context) return;
    const scale = view.width / widthMm;
    context.fillStyle = '#fafaf7';
    context.fillRect(0, 0, view.width, view.height);
    if (picture) context.drawImage(picture, 0, 0, view.width, view.height);
    const x = pose.xMm * scale;
    const y = (heightMm - pose.yMm) * scale;
    const a = (-pose.headingDeg * Math.PI) / 180;
    const point = (ahead: number, side: number) =>
      [
        x + (ahead * Math.cos(a) - side * Math.sin(a)) * scale,
        y + (ahead * Math.sin(a) + side * Math.cos(a)) * scale,
      ] as const;
    context.beginPath();
    context.moveTo(...point(110, 0));
    context.lineTo(...point(-90, -60));
    context.lineTo(...point(-90, 60));
    context.closePath();
    context.fillStyle = 'rgba(31, 111, 235, 0.85)';
    context.strokeStyle = '#ffffff';
    context.lineWidth = 2;
    context.fill();
    context.stroke();
  }, [picture, pose, widthMm, heightMm]);

  const busy = state.kind === 'waiting' || state.kind === 'countdown' || state.kind === 'recording';
  const status =
    state.kind === 'waiting'
      ? words('tape.waiting')
      : state.kind === 'countdown'
        ? words('tape.countdown', { n: state.seconds })
        : state.kind === 'recording'
          ? words('tape.recording', { s: (state.ms / 1000).toFixed(1) })
          : state.kind === 'done'
            ? words('tape.done')
            : words('tape.idle', { style: words(STYLE_WORDS[style]) });

  return (
    <section className="learn-record" aria-label={words('tape.panel')} data-testid="learn-record">
      <p className="learn-record-status" role="status" data-testid="learn-record-status">
        {status}
      </p>
      {busy && (
        <div className="learn-record-live">
          <canvas
            ref={canvas}
            width={360}
            height={Math.round((360 * heightMm) / widthMm)}
            className="learn-record-preview"
            aria-label={words('tape.preview')}
          />
          <ControllerDrawing
            profile={controllerProfile(null)}
            values={
              hands && {
                leftX: hands.left[0],
                leftY: hands.left[1],
                rightX: hands.right[0],
                rightY: hands.right[1],
                leftTrigger: hands.triggers[0],
                rightTrigger: hands.triggers[1],
                pressed: hands.buttons,
              }
            }
          />
          <p className="field-hint">{words('tape.previewHint')}</p>
        </div>
      )}
      <div className="learn-record-buttons">
        {busy ? (
          <>
            <button
              type="button"
              className="button button-small button-primary"
              onClick={recorder.finish}
              data-testid="learn-record-stop"
            >
              {words('tape.stop')}
            </button>
            <button type="button" className="button button-small" onClick={recorder.cancel}>
              {words('learn2d.cancel')}
            </button>
          </>
        ) : (
          <button
            type="button"
            className="button button-small"
            onClick={recorder.begin}
            data-testid="learn-record-start"
          >
            <Icon name="controller" /> {words(own ? 'tape.again' : 'tape.record')}
          </button>
        )}
        {own && !busy && (
          <button
            type="button"
            className="button button-small"
            onClick={() => {
              recorder.cancel();
              onForget();
            }}
            data-testid="learn-record-forget"
          >
            {words('tape.useDriver')}
          </button>
        )}
      </div>
    </section>
  );
}
