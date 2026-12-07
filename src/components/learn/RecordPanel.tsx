'use client';

import { useEffect, useRef } from 'react';
import { ControllerDrawing } from '@/components/blocks/ControllerPanel';
import { Icon } from '@/components/Icon';
import { useGamepadRecorder } from '@/hooks/useGamepad';
import { controllerProfile } from '@/lib/controller/layout';
import type { DriveStyle, PreviewPose } from '@/lib/controller/preview';
import type { ControllerTape } from '@/lib/controller/tape';

const STYLE_WORDS: Record<DriveStyle, string> = {
  ONE_STICK: 'with one stick',
  TANK: 'with two sticks (tank)',
  RACING: 'racing style (RT go, LT back)',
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
      ? 'Plug the Xbox controller into this computer with a cable (or connect it by Bluetooth), then press any button on it.'
      : state.kind === 'countdown'
        ? `Get ready… ${state.seconds}`
        : state.kind === 'recording'
          ? `Recording, ${(state.ms / 1000).toFixed(1)} s (2 minutes at most). Drive! Press Menu (☰) or Stop to finish.`
          : state.kind === 'done'
            ? 'Recorded. Press Run: your program follows your own drive.'
            : `Drive it yourself with the Xbox controller. Your program drives ${STYLE_WORDS[style]}, so the preview does too.`;

  return (
    <section className="learn-record" aria-label="Record your own drive" data-testid="learn-record">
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
            aria-label="A quick preview of where the robot goes"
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
          <p className="field-hint">
            A quick preview: it does not speed up or slow down, or bump into anything. Run shows
            exactly what the robot does.
          </p>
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
              Stop
            </button>
            <button type="button" className="button button-small" onClick={recorder.cancel}>
              Cancel
            </button>
          </>
        ) : (
          <button
            type="button"
            className="button button-small"
            onClick={recorder.begin}
            data-testid="learn-record-start"
          >
            <Icon name="controller" /> {own ? 'Record again' : 'Record my own drive'}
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
            Use the driver’s recording
          </button>
        )}
      </div>
    </section>
  );
}
