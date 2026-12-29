'use client';

import { useState } from 'react';
import { Dialog } from '@/components/Dialog';
import { Icon } from '@/components/Icon';
import { ConnectButton } from '@/components/hub/ConnectButton';
import { linkSummary, programSummary } from '@/components/hub/status';
import { Say } from '@/components/Say';
import { useHubRunner } from '@/hooks/useHubRunner';
import { useWords } from '@/hooks/useLocale';
import { useSaid } from '@/hooks/useSaid';
import { programActive } from '@/lib/ble/run-guard';
import {
  CALIBRATION_DISTANCE_MM,
  CALIBRATION_TURNS,
  applyCalibration,
  basisOf,
  calibrate,
  calibrationProgram,
  turnChoices,
  turnedDegrees,
  type CalibrationKind,
} from '@/lib/robots/calibrate';
import type { RobotProfile } from '@/lib/robots/profile';
import { NumberField } from './NumberField';

type Stopped = 'exactly' | 'before' | 'past';

/**
 * The calibration helper (ADR 0016, section 3): run two short programs on the robot, measure on
 * the floor, and correct the wheel size and the gap between the wheels. Render only while open:
 * its hub connection ends when it closes.
 */
export function CalibrateDialog({
  robot,
  onApply,
  onClose,
}: {
  robot: RobotProfile;
  onApply: (robot: RobotProfile) => void;
  onClose: () => void;
}) {
  const words = useWords();
  const sayIt = useSaid();
  const runner = useHubRunner();
  const { connection } = runner;
  const [driven, setDriven] = useState<number | null>(null);
  const [sideways, setSideways] = useState<number | null>(null);
  const [turns, setTurns] = useState(CALIBRATION_TURNS);
  const [stopped, setStopped] = useState<Stopped>('exactly');
  const [offDeg, setOffDeg] = useState<number | null>(null);
  const [turnMeasured, setTurnMeasured] = useState(false);
  const [saved, setSaved] = useState(false);

  const basis = basisOf(robot);
  const belts = robot.tracks !== undefined;
  const turned = turnMeasured
    ? turnedDegrees(turns, stopped, stopped === 'exactly' ? 0 : (offDeg ?? 0))
    : null;
  const result = calibrate(
    basis,
    { drivenMm: driven, sidewaysMm: sideways, turnedDeg: turned },
    belts,
  );
  const ready = connection.link.status === 'ready';
  const running = programActive(connection);
  const status =
    programSummary(connection, runner.compiling, words) ?? linkSummary(connection, words);

  const runButtons = (kind: CalibrationKind) => (
    <div className="button-row">
      <button
        type="button"
        className="button button-primary"
        disabled={!ready || running || runner.compiling}
        aria-disabled={runner.settling || undefined}
        onClick={() => {
          if (!runner.mayStart()) return;
          setSaved(false);
          runner.runSource(calibrationProgram(robot, kind));
        }}
        data-testid={`calibrate-run-${kind}`}
      >
        <Icon name="play" /> {words('calibrate.run')}
      </button>
      {running && (
        <button type="button" className="button button-stop" onClick={runner.stop}>
          <Icon name="stop" /> {words('calibrate.stop')}
        </button>
      )}
    </div>
  );

  const program = (kind: CalibrationKind) => (
    <details className="calibrate-program">
      <summary>{words('calibrate.program')}</summary>
      <pre data-testid={`calibrate-program-${kind}`}>{calibrationProgram(robot, kind)}</pre>
    </details>
  );

  return (
    <Dialog title={words('calibrate.title')} onClose={onClose} testId="calibrate">
      <div className="calibrate">
        <p className="field-hint">
          <Say
            k={belts ? 'tracks.calibrate.intro' : 'calibrate.intro'}
            slots={{
              basis: (
                <strong data-testid="calibrate-basis">
                  {words(belts ? 'tracks.calibrate.basis' : 'calibrate.basis', {
                    wheel: basis.wheelDiameterMm,
                    track: basis.trackMm,
                  })}
                </strong>
              ),
            }}
          />
        </p>
        <div className="calibrate-hub">
          <ConnectButton
            connection={connection}
            onConnect={runner.connect}
            onConnectUsb={runner.usbAvailable ? runner.connectUsb : undefined}
            onDisconnect={runner.disconnect}
          />
          <span className="field-hint" data-testid="calibrate-status" aria-live="polite">
            {status}
          </span>
        </div>
        {runner.compileError && (
          <p className="notice notice-error">{runner.compileError.message}</p>
        )}

        <section className="calibrate-step" aria-labelledby="calibrate-straight">
          <h3 id="calibrate-straight">
            {words('calibrate.drive', { m: CALIBRATION_DISTANCE_MM / 1000 })}
          </h3>
          <p>{words('calibrate.driveText')}</p>
          {runButtons('straight')}
          {program('straight')}
          <div className="calibrate-fields">
            <NumberField
              label={words('calibrate.drove')}
              unit={words('robots.unit.mm')}
              value={driven}
              optional
              onChange={(value) => {
                setDriven(value);
                setSaved(false);
              }}
              testId="calibrate-driven"
            />
            <NumberField
              label={words('calibrate.side')}
              unit={words('robots.unit.mm')}
              value={sideways}
              optional
              onChange={(value) => {
                setSideways(value);
                setSaved(false);
              }}
              hint={words('calibrate.sideHint')}
              testId="calibrate-sideways"
            />
          </div>
        </section>

        <section className="calibrate-step" aria-labelledby="calibrate-turn">
          <h3 id="calibrate-turn">{words('calibrate.turn', { n: CALIBRATION_TURNS })}</h3>
          <p>
            {words(belts ? 'tracks.calibrate.turnText' : 'calibrate.turnText', {
              n: CALIBRATION_TURNS,
            })}
          </p>
          {runButtons('turn')}
          {program('turn')}
          <div className="calibrate-turn">
            <div className="calibrate-fields">
              <label className="field">
                <span className="field-label">{words('calibrate.turnedAbout')}</span>
                <select
                  className="field-input"
                  value={turnMeasured ? turns : ''}
                  onChange={(event) => {
                    setTurnMeasured(event.target.value !== '');
                    setTurns(Number(event.target.value) || CALIBRATION_TURNS);
                    setSaved(false);
                  }}
                  data-testid="calibrate-turns"
                >
                  <option value="">{words('calibrate.notMeasured')}</option>
                  {turnChoices(belts).map((count) => (
                    <option key={count} value={count}>
                      {words('calibrate.times', { n: count })}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span className="field-label">{words('calibrate.andStopped')}</span>
                <select
                  className="field-input"
                  value={stopped}
                  disabled={!turnMeasured}
                  onChange={(event) => {
                    setStopped(event.target.value as Stopped);
                    setSaved(false);
                  }}
                  data-testid="calibrate-stopped"
                >
                  <option value="exactly">{words('calibrate.exactly')}</option>
                  <option value="before">{words('calibrate.before')}</option>
                  <option value="past">{words('calibrate.past')}</option>
                </select>
              </label>
              {turnMeasured && stopped !== 'exactly' && (
                <NumberField
                  label={words('calibrate.by')}
                  unit={words('robots.unit.deg')}
                  value={offDeg}
                  optional
                  onChange={(value) => {
                    setOffDeg(value === null ? null : Math.min(180, Math.max(0, value)));
                    setSaved(false);
                  }}
                  hint={words('calibrate.byHint')}
                  testId="calibrate-off"
                />
              )}
            </div>
            <TurnDial stopped={turnMeasured ? stopped : 'exactly'} degrees={offDeg ?? 0} />
          </div>
        </section>

        <section className="calibrate-result" aria-live="polite" data-testid="calibrate-result">
          {driven === null && turned === null ? (
            <p className="field-hint">{words('calibrate.runFirst')}</p>
          ) : !result.ok ? (
            <p className="notice notice-warn">{sayIt(result.said)}</p>
          ) : (
            <>
              <ul className="calibrate-changes">
                <li>
                  <Say
                    k={belts ? 'tracks.calibrate.wheels' : 'calibrate.wheels'}
                    slots={{
                      from: basis.wheelDiameterMm,
                      to: <strong>{words('check.mm', { n: result.wheelDiameterMm })}</strong>,
                    }}
                  />
                </li>
                <li>
                  <Say
                    k={belts ? 'tracks.calibrate.between' : 'calibrate.between'}
                    slots={{
                      from: basis.trackMm,
                      to: <strong>{words('check.mm', { n: result.trackMm })}</strong>,
                    }}
                  />
                </li>
                {result.driftPerMetreMm !== null && (
                  <li>
                    <Say
                      k="calibrate.drift"
                      slots={{
                        to: <strong>{words('check.mm', { n: result.driftPerMetreMm })}</strong>,
                      }}
                    />
                  </li>
                )}
              </ul>
              {robot.tracks && result.trackMm > robot.tracks.apartMm && (
                <p className="field-hint" data-testid="calibrate-more">
                  {words('tracks.calibrate.more')}
                </p>
              )}
              <button
                type="button"
                className="button button-primary"
                onClick={() => {
                  onApply(applyCalibration(robot, result));
                  setDriven(null);
                  setSideways(null);
                  setTurnMeasured(false);
                  setStopped('exactly');
                  setOffDeg(null);
                  setSaved(true);
                }}
                data-testid="calibrate-apply"
              >
                {words('calibrate.use')}
              </button>
            </>
          )}
          {saved && (
            <p className="notice notice-ok" data-testid="calibrate-saved">
              <Say
                k="calibrate.saved"
                slots={{
                  mm: CALIBRATION_DISTANCE_MM,
                  update: <strong>{words('calibrate.update')}</strong>,
                }}
              />
            </p>
          )}
        </section>
      </div>
    </Dialog>
  );
}

/** The way it started (dashed) and the way it stopped, seen from above. */
function TurnDial({ stopped, degrees }: { stopped: Stopped; degrees: number }) {
  const words = useWords();
  // Clockwise turns: "past" is further clockwise, "before" short of it.
  const angle = stopped === 'exactly' ? 0 : stopped === 'past' ? degrees : -degrees;
  const at = (a: number, r: number) => {
    const rad = (a * Math.PI) / 180;
    return [50 + Math.sin(rad) * r, 50 - Math.cos(rad) * r] as const;
  };
  const tip = (a: number, r: number) => at(a, r).join(',');
  const [endX, endY] = at(angle, 36);
  return (
    <svg
      className="calibrate-dial"
      viewBox="0 0 100 100"
      role="img"
      aria-label={
        angle === 0
          ? words('calibrate.dialSame')
          : words(angle > 0 ? 'calibrate.dialPast' : 'calibrate.dialBefore', {
              deg: Math.abs(angle),
            })
      }
      data-testid="calibrate-dial"
    >
      <circle cx="50" cy="50" r="44" className="calibrate-dial-ring" />
      <line x1="50" y1="50" x2="50" y2="8" className="calibrate-dial-start" />
      <line x1="50" y1="50" x2={endX} y2={endY} className="calibrate-dial-end" />
      <polygon
        points={`${tip(angle, 44)} ${tip(angle - 9, 32)} ${tip(angle + 9, 32)}`}
        className="calibrate-dial-head"
      />
      <rect
        x="40"
        y="38"
        width="20"
        height="24"
        rx="3"
        transform={`rotate(${angle} 50 50)`}
        className="calibrate-dial-robot"
      />
    </svg>
  );
}
