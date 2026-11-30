'use client';

import { useState } from 'react';
import { Dialog } from '@/components/Dialog';
import { ConnectButton } from '@/components/hub/ConnectButton';
import { linkSummary, programSummary } from '@/components/hub/status';
import { useHubRunner } from '@/hooks/useHubRunner';
import type { PortName } from '@/lib/blocks/pybricks';
import type { LineReading, MatLine } from '@/lib/mats/lines';
import { downSensors } from '@/lib/mats/path';
import type { RobotProfile } from '@/lib/robots/profile';

const today = () => new Date().toISOString().slice(0, 10);

/**
 * "Measure on the real mat" (ADR 0021, section 2): the colour sensor's reflection read with the
 * hub's live values (ADR 0009; the reader only reads, nothing moves), once over the line and once
 * over the mat beside it. The readings are kept with the line, for this robot.
 */
export function MeasureLineDialog({
  line,
  robot,
  onSave,
  onClose,
}: {
  line: MatLine;
  robot: RobotProfile;
  onSave: (reading: LineReading) => void;
  onClose: () => void;
}) {
  const runner = useHubRunner({ liveDevices: true });
  const { connection, live } = runner;
  const ports = [...downSensors(robot).keys()];
  const [port, setPort] = useState<PortName | null>(ports[0] ?? null);
  const [onLine, setOnLine] = useState<number | null>(null);
  const [onMat, setOnMat] = useState<number | null>(null);

  const ready = connection.link.status === 'ready';
  const status = programSummary(connection, runner.compiling) ?? linkSummary(connection);
  const device = port ? (live.snapshot.reading?.ports[port] ?? null) : null;
  const value = device?.kind === 'color' ? device.reflection : null;
  const reading = !ready
    ? 'Connect the hub to read the sensor.'
    : !live.enabled
      ? 'Live values are turned off.'
      : value === null
        ? port
          ? `Waiting for the colour sensor on port ${port}…`
          : ''
        : null;

  return (
    <Dialog
      title={`Measure “${line.name}” on the real mat`}
      onClose={onClose}
      testId="measure-line"
    >
      <div className="measure-line">
        <p className="field-hint">
          Put the robot on the real mat. MatPilot reads its colour sensor through the hub; nothing
          moves. The readings are kept with this line, for the robot “{robot.name}”.
        </p>
        {ports.length === 0 ? (
          <p className="notice notice-warn">
            This robot has no colour sensor looking down. Add one on the Robots page.
          </p>
        ) : (
          <>
            <div className="calibrate-hub">
              <ConnectButton
                connection={connection}
                onConnect={runner.connect}
                onConnectUsb={runner.usbAvailable ? runner.connectUsb : undefined}
                onDisconnect={runner.disconnect}
              />
              <span className="field-hint" aria-live="polite">
                {status}
              </span>
            </div>
            {ready && !live.enabled && (
              <button
                type="button"
                className="button button-small"
                onClick={() => live.setEnabled(true)}
              >
                Turn on live values
              </button>
            )}
            {ports.length > 1 && (
              <label className="field">
                <span className="field-label">Sensor</span>
                <select
                  className="field-input"
                  value={port ?? ''}
                  onChange={(event) => setPort(event.target.value as PortName)}
                  data-testid="measure-line-port"
                >
                  {ports.map((each) => (
                    <option key={each} value={each}>
                      port {each}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <p className="measure-line-now" aria-live="polite" data-testid="measure-line-now">
              {reading ?? (
                <>
                  Sensor {port} reads <strong>{value} %</strong> now.
                </>
              )}
            </p>
            <ol className="measure-line-steps">
              <li>
                Put sensor {port} over the line.{' '}
                <button
                  type="button"
                  className="button button-small"
                  disabled={value === null}
                  onClick={() => setOnLine(value)}
                  data-testid="measure-line-read-line"
                >
                  Read
                </button>{' '}
                {onLine !== null && <strong>{onLine} %</strong>}
              </li>
              <li>
                Put it over the mat beside the line.{' '}
                <button
                  type="button"
                  className="button button-small"
                  disabled={value === null}
                  onClick={() => setOnMat(value)}
                  data-testid="measure-line-read-mat"
                >
                  Read
                </button>{' '}
                {onMat !== null && <strong>{onMat} %</strong>}
              </li>
            </ol>
            {onLine !== null && onMat !== null && Math.abs(onMat - onLine) < 20 && (
              <p className="notice notice-warn">
                The two readings are close: the sensor may not tell this line from the mat. Check
                that the sensor was over the line, then over the mat.
              </p>
            )}
            <div className="button-row">
              <button
                type="button"
                className="button button-primary"
                disabled={onLine === null || onMat === null || !port}
                onClick={() => {
                  if (onLine === null || onMat === null || !port) return;
                  onSave({
                    robotId: robot.id,
                    robotName: robot.name,
                    port,
                    onLine,
                    onMat,
                    date: today(),
                  });
                }}
                data-testid="measure-line-save"
              >
                Use these readings
              </button>
              <button type="button" className="button" onClick={onClose}>
                Cancel
              </button>
            </div>
          </>
        )}
      </div>
    </Dialog>
  );
}
