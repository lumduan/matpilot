'use client';

import { useState } from 'react';
import { Say } from '@/components/Say';
import { useWords } from '@/hooks/useLocale';
import { MEASURES, type Measure } from '@/lib/robots/measures';
import {
  beltsMeasured,
  onTracks,
  onWheels,
  withBelts,
  type RobotProfile,
  type RobotTracks,
} from '@/lib/robots/profile';
import { CalibrateDialog } from './CalibrateDialog';
import { NumberField } from './NumberField';

/** A small robot from the side, on two wheels or on belts. */
function DrivePicture({ on }: { on: 'wheels' | 'tracks' }) {
  return (
    <svg className="way-picture" viewBox="0 0 100 62" aria-hidden="true" focusable="false">
      <line x1="4" y1="56" x2="96" y2="56" className="way-front" />
      <rect x="20" y="10" width="60" height="30" rx="4" className="way-body" />
      {on === 'wheels' ? (
        <>
          <circle cx="36" cy="41" r="15" className="way-wheel" />
          <circle cx="36" cy="41" r="4" className="drive-hub" />
          <circle cx="72" cy="50" r="6" className="way-wheel" />
        </>
      ) : (
        <>
          <rect x="12" y="28" width="76" height="28" rx="14" className="drive-belt" />
          {[26, 50, 74].map((x) => (
            <circle key={x} cx={x} cy="42" r="8" className="way-wheel" />
          ))}
        </>
      )}
    </svg>
  );
}

/**
 * What the robot drives on, as two pictures to press (ADR 0047). A robot made from its LEGO model
 * stands on the model's wheels: Tracks is shown, off, with the reason beside it.
 */
export function DriveChoice({
  robot,
  onChange,
}: {
  robot: RobotProfile;
  onChange: (robot: RobotProfile) => void;
}) {
  const words = useWords();
  const now = robot.tracks ? 'tracks' : 'wheels';
  return (
    <div className="drive-choice">
      <div
        className="way-choices drive-choices"
        role="group"
        aria-label={words('tracks.choose')}
        data-testid="drive-on"
      >
        {(['wheels', 'tracks'] as const).map((on) => {
          const off = on === 'tracks' && robot.model !== null;
          return (
            <button
              key={on}
              type="button"
              className="way-choice"
              aria-pressed={now === on}
              aria-disabled={off || undefined}
              aria-describedby={off ? 'tracks-model-only' : undefined}
              onClick={() => {
                if (!off && now !== on)
                  onChange(on === 'tracks' ? onTracks(robot) : onWheels(robot));
              }}
              data-testid={`drive-on-${on}`}
            >
              <DrivePicture on={on} />
              <span>{words(`tracks.${on}`)}</span>
              {on === 'tracks' && <small>{words('tracks.like')}</small>}
            </button>
          );
        })}
      </div>
      {robot.model && (
        <p className="field-hint" id="tracks-model-only" data-testid="tracks-model-only">
          <Say k="tracks.modelOnly" slots={{ button: <strong>{words('robots.new')}</strong> }} />
        </p>
      )}
    </div>
  );
}

/** What a ruler finds on a robot on tracks: the boxes of its picture (`measures.ts`, 'tracks'). */
export function TracksFields({
  robot,
  tracks,
  onChange,
  problem,
  activeIn,
}: {
  robot: RobotProfile;
  tracks: RobotTracks;
  onChange: (robot: RobotProfile) => void;
  problem: (field: string) => string | undefined;
  activeIn: (measure: Measure) => (on: boolean) => void;
}) {
  const words = useWords();
  const mm = words('robots.unit.mm');
  const marks = MEASURES.tracks;
  return (
    <>
      <NumberField
        label={words('tracks.height')}
        unit={mm}
        value={tracks.heightMm}
        step={0.1}
        onChange={(value) => onChange(withBelts(robot, { heightMm: value ?? 0 }))}
        problem={problem('wheels.diameterMm')}
        hint={words('tracks.heightHint')}
        testId="tracks-height"
        mark={marks.diameter}
        onActive={activeIn('diameter')}
      />
      <NumberField
        label={words('tracks.width')}
        unit={mm}
        value={robot.wheels.widthMm}
        onChange={(value) =>
          onChange({ ...robot, wheels: { ...robot.wheels, widthMm: value ?? 0 } })
        }
        problem={problem('wheels.widthMm')}
        testId="tracks-width"
        mark={marks.wheelWidth}
        onActive={activeIn('wheelWidth')}
      />
      <NumberField
        label={words('tracks.apart')}
        unit={mm}
        value={tracks.apartMm}
        step={0.1}
        onChange={(value) => onChange(withBelts(robot, { apartMm: value ?? 0 }))}
        problem={problem('wheels.trackMm')}
        hint={words('tracks.apartHint')}
        testId="tracks-apart"
        mark={marks.track}
        onActive={activeIn('track')}
      />
      <NumberField
        label={words('tracks.onFloor')}
        unit={mm}
        value={tracks.onFloorMm}
        onChange={(value) => onChange({ ...robot, tracks: { ...tracks, onFloorMm: value ?? 0 } })}
        problem={problem('tracks.onFloorMm')}
        hint={words('tracks.onFloorHint')}
        testId="tracks-on-floor"
        mark={marks.onFloor}
        onActive={activeIn('onFloor')}
      />
      <NumberField
        label={words('tracks.middle')}
        unit={mm}
        value={robot.body.axleFromBackMm}
        onChange={(value) =>
          onChange({ ...robot, body: { ...robot.body, axleFromBackMm: value ?? 0 } })
        }
        problem={problem('body.axleFromBackMm')}
        hint={words('tracks.middleHint')}
        testId="tracks-middle"
        mark={marks.middle}
        onActive={activeIn('middle')}
      />
    </>
  );
}

/** A hand flat on a table, turned: it rubs sideways, as a belt does. */
function HandPicture() {
  return (
    <svg className="tracks-hand" viewBox="0 0 100 86" aria-hidden="true" focusable="false">
      {/* Where the hand was, then the hand, a little turned about the same wrist. */}
      {[0, 24].map((turn) => (
        <g
          key={turn}
          transform={`rotate(${turn - 12} 50 64)`}
          className={turn === 0 ? 'tracks-hand-before' : 'tracks-hand-now'}
        >
          <path d="M37 66 V44 L29 35 a4 4 0 0 1 6 -5 L39 34 V15 a4 4 0 0 1 8 0 V11 a4 4 0 0 1 8 0 V14 a4 4 0 0 1 8 0 V20 a4 4 0 0 1 7 1 V50 Q70 66 58 74 H46 Z" />
          <path d="M47 15 V36 M55 14 V36 M63 20 V38" className="tracks-hand-line" />
        </g>
      ))}
      <path d="M20 26 A44 44 0 0 1 36 8" className="tracks-hand-turn" />
      <path d="M28 7 L38 6.5 L33 15 z" className="tracks-hand-tip" />
    </svg>
  );
}

/** Belts rub as they turn: why, and the button that lets the robot tell its real numbers. */
export function TracksNote({
  robot,
  tracks,
  onChange,
  problems,
}: {
  robot: RobotProfile;
  tracks: RobotTracks;
  onChange: (robot: RobotProfile) => void;
  /** Something in the robot must be mended first. */
  problems: boolean;
}) {
  const words = useWords();
  const [calibrating, setCalibrating] = useState(false);
  const measured = beltsMeasured(robot);
  return (
    <div className="tracks-note" data-testid="tracks-note">
      <HandPicture />
      <div>
        <strong>{words('tracks.noteTitle')}</strong>
        <p>{words('tracks.note')}</p>
        <button
          type="button"
          className="button"
          disabled={problems}
          onClick={() => setCalibrating(true)}
          data-testid="tracks-measure"
        >
          {words('robots.floorButton')}
        </button>
        <p className="field-hint" data-testid="tracks-told" data-measured={measured}>
          {measured
            ? words('tracks.told.floor', {
                wheel: robot.wheels.diameterMm,
                track: robot.wheels.trackMm,
              })
            : words('tracks.told.ruler')}
        </p>
      </div>
      <label className="field-check tracks-gyro">
        <input
          type="checkbox"
          checked={tracks.gyro}
          onChange={(event) =>
            onChange({ ...robot, tracks: { ...tracks, gyro: event.target.checked } })
          }
          data-testid="tracks-gyro"
        />
        <span>
          {words('tracks.gyro')}
          <span className="field-hint">
            <Say
              k="tracks.gyroHint"
              slots={{ button: <strong>{words('robots.wrongWay')}</strong> }}
            />
          </span>
        </span>
      </label>
      {calibrating && (
        <CalibrateDialog robot={robot} onApply={onChange} onClose={() => setCalibrating(false)} />
      )}
    </div>
  );
}
