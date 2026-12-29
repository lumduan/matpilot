'use client';

import { useState, type ReactNode } from 'react';
import { Dialog } from '@/components/Dialog';
import { Icon } from '@/components/Icon';
import { ConnectButton } from '@/components/hub/ConnectButton';
import { linkSummary, programSummary } from '@/components/hub/status';
import { Say } from '@/components/Say';
import { useHubRunner } from '@/hooks/useHubRunner';
import { useWords } from '@/hooks/useLocale';
import { programActive } from '@/lib/ble/run-guard';
import type { RobotProfile } from '@/lib/robots/profile';
import {
  WAY_DISTANCE_MM,
  WAY_TURN_DEG,
  drivePutRight,
  wayProgram,
  type Turned,
  type Went,
} from '@/lib/robots/wrong-way';

/**
 * "It drives the wrong way?": the robot goes forward and turns right, the child presses the picture
 * of what it really did, twice, and MatPilot says what is the other way round and puts it right
 * (src/lib/robots/wrong-way.ts). Render only while open: its hub connection ends when it closes.
 */
export function WrongWayDialog({
  robot,
  onApply,
  onClose,
}: {
  robot: RobotProfile;
  onApply: (robot: RobotProfile) => void;
  onClose: () => void;
}) {
  const words = useWords();
  const runner = useHubRunner();
  const { connection } = runner;
  const [went, setWent] = useState<Went | null>(null);
  const [turned, setTurned] = useState<Turned | null>(null);
  const [saved, setSaved] = useState(false);

  const ready = connection.link.status === 'ready';
  const running = programActive(connection);
  const status =
    programSummary(connection, runner.compiling, words) ?? linkSummary(connection, words);
  const fixed =
    went && went !== 'round' && turned ? drivePutRight(robot.drive, went, turned) : null;
  const cables = fixed !== null && fixed.left !== robot.drive.left;
  const turnedRound = fixed !== null && fixed.mirrored !== robot.drive.mirrored;

  const choice = (
    pressed: boolean,
    onPress: () => void,
    label: string,
    picture: ReactNode,
    testId: string,
    disabled = false,
  ) => (
    <button
      type="button"
      className="way-choice"
      aria-pressed={pressed}
      disabled={disabled}
      onClick={() => {
        setSaved(false);
        onPress();
      }}
      data-testid={testId}
    >
      {picture}
      <span>{label}</span>
    </button>
  );

  return (
    <Dialog title={words('way.title')} onClose={onClose} testId="wrong-way">
      <div className="calibrate">
        <p className="field-hint">{words('way.intro')}</p>

        <section className="calibrate-step" aria-labelledby="way-run">
          <h3 id="way-run">{words('way.run')}</h3>
          <p>{words('way.runText', { cm: WAY_DISTANCE_MM / 10, deg: WAY_TURN_DEG })}</p>
          <div className="calibrate-hub">
            <ConnectButton
              connection={connection}
              onConnect={runner.connect}
              onConnectUsb={runner.usbAvailable ? runner.connectUsb : undefined}
              onDisconnect={runner.disconnect}
            />
            <span className="field-hint" data-testid="way-status" aria-live="polite">
              {status}
            </span>
          </div>
          {runner.compileError && (
            <p className="notice notice-error">{runner.compileError.message}</p>
          )}
          <div className="button-row">
            <button
              type="button"
              className="button button-primary"
              disabled={!ready || running || runner.compiling}
              aria-disabled={runner.settling || undefined}
              onClick={() => {
                if (!runner.mayStart()) return;
                setWent(null);
                setTurned(null);
                setSaved(false);
                runner.runSource(wayProgram(robot));
              }}
              data-testid="way-run-start"
            >
              <Icon name="play" /> {words('calibrate.run')}
            </button>
            {running && (
              <button type="button" className="button button-stop" onClick={runner.stop}>
                <Icon name="stop" /> {words('calibrate.stop')}
              </button>
            )}
          </div>
          <p className="field-hint">{words('way.seen')}</p>
        </section>

        <section className="calibrate-step" aria-labelledby="way-went">
          <h3 id="way-went">{words('way.went')}</h3>
          <div className="way-choices" role="group" aria-labelledby="way-went">
            {(['forward', 'backward', 'round'] as const).map((each) =>
              choice(
                went === each,
                () => {
                  setWent(each);
                  if (each === 'round') setTurned(null);
                },
                words(`way.went.${each}`),
                <WayPicture way={each} />,
                `way-went-${each}`,
              ),
            )}
          </div>
        </section>

        <section className="calibrate-step" aria-labelledby="way-turned">
          <h3 id="way-turned">{words('way.turned')}</h3>
          <div className="way-choices" role="group" aria-labelledby="way-turned">
            {(['left', 'right'] as const).map((each) =>
              choice(
                turned === each,
                () => setTurned(each),
                words(`way.turned.${each}`),
                <WayPicture way={each} />,
                `way-turned-${each}`,
                went === 'round',
              ),
            )}
          </div>
        </section>

        {/* It stays in view once it has an answer to show, never over the questions before that. */}
        <section
          className={went === 'round' || fixed || saved ? 'model-foot way-foot' : 'way-foot'}
          aria-live="polite"
          data-testid="way-result"
        >
          {saved ? (
            <p className="notice notice-ok" data-testid="way-saved">
              <Say k="way.saved" slots={{ update: <strong>{words('calibrate.update')}</strong> }} />
            </p>
          ) : went === 'round' ? (
            <p className="notice notice-warn">
              <Say
                k="way.round"
                slots={{
                  left: <strong>{robot.drive.left}</strong>,
                  right: <strong>{robot.drive.right}</strong>,
                }}
              />
            </p>
          ) : !fixed ? (
            <p className="field-hint">{words('way.answer')}</p>
          ) : !cables && !turnedRound ? (
            <p className="notice notice-ok">{words('way.fine')}</p>
          ) : (
            <>
              <ul className="calibrate-changes">
                {cables && (
                  <li>
                    <Say
                      k="way.cables"
                      slots={{
                        left: <strong>{fixed.left}</strong>,
                        right: <strong>{fixed.right}</strong>,
                      }}
                    />
                  </li>
                )}
                {turnedRound && (
                  <li>
                    <Say
                      k="way.mirrored"
                      slots={{
                        side: <strong>{words(`way.mirrored.${fixed.mirrored}`)}</strong>,
                      }}
                    />
                  </li>
                )}
              </ul>
              <button
                type="button"
                className="button button-primary"
                onClick={() => {
                  onApply({ ...robot, drive: fixed });
                  setWent(null);
                  setTurned(null);
                  setSaved(true);
                }}
                data-testid="way-apply"
              >
                {words('way.putRight')}
              </button>
            </>
          )}
        </section>
      </div>
    </Dialog>
  );
}

/** The robot from above: where it started (dashed), and what it did. */
function WayPicture({ way }: { way: Went | Turned }) {
  const at = {
    forward: [48, 30],
    backward: [48, 58],
    round: [48, 44],
    left: [48, 48],
    right: [48, 48],
  }[way] as [number, number];
  const start = { forward: 64, backward: 24, round: null, left: null, right: null }[way];
  const angle = { forward: 0, backward: 0, round: 0, left: -50, right: 50 }[way];
  return (
    <svg className="way-picture" viewBox="0 0 96 88" aria-hidden="true" focusable="false">
      {start !== null && <RobotAbove x={48} y={start} angle={0} ghost />}
      {(way === 'left' || way === 'right') && <RobotAbove x={48} y={48} angle={0} ghost />}
      <RobotAbove x={at[0]} y={at[1]} angle={angle} />
      {way === 'forward' && <path className="way-arrow" d="M78 66V22m-7 8 7-9 7 9" />}
      {way === 'backward' && <path className="way-arrow" d="M78 22v44m-7-8 7 9 7-9" />}
      {way === 'right' && <path className="way-arrow" d="M30 14a40 40 0 0 1 46 12m1-12v13H64" />}
      {way === 'left' && <path className="way-arrow" d="M66 14a40 40 0 0 0-46 12m-1-12v13h13" />}
      {way === 'round' && <path className="way-arrow" d="M48 8a36 36 0 1 1-35 28m-8 8 8-9 9 8" />}
    </svg>
  );
}

function RobotAbove({
  x,
  y,
  angle,
  ghost = false,
}: {
  x: number;
  y: number;
  angle: number;
  ghost?: boolean;
}) {
  return (
    <g
      className={ghost ? 'way-robot way-ghost' : 'way-robot'}
      transform={`translate(${x} ${y}) rotate(${angle})`}
    >
      <rect className="way-body" x={-11} y={-15} width={22} height={28} rx={3} />
      <rect className="way-wheel" x={-14} y={-5} width={4} height={12} rx={1.5} />
      <rect className="way-wheel" x={10} y={-5} width={4} height={12} rx={1.5} />
      <path className="way-front" d="M0-12l-5 7H5z" />
    </g>
  );
}
