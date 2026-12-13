'use client';

import { useState } from 'react';
import { Dialog } from '@/components/Dialog';
import { ConnectButton } from '@/components/hub/ConnectButton';
import { linkSummary, programSummary } from '@/components/hub/status';
import { Say } from '@/components/Say';
import { useHubRunner } from '@/hooks/useHubRunner';
import { useWords } from '@/hooks/useLocale';
import type { PortName } from '@/lib/blocks/pybricks';
import { LINE_NAME_KEYS, type LineReading, type MatLine } from '@/lib/mats/lines';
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
  const words = useWords();
  const name = LINE_NAME_KEYS[line.name] ? words(LINE_NAME_KEYS[line.name]!) : line.name;
  const runner = useHubRunner({ liveDevices: true });
  const { connection, live } = runner;
  const ports = [...downSensors(robot).keys()];
  const [port, setPort] = useState<PortName | null>(ports[0] ?? null);
  const [onLine, setOnLine] = useState<number | null>(null);
  const [onMat, setOnMat] = useState<number | null>(null);

  const ready = connection.link.status === 'ready';
  const status =
    programSummary(connection, runner.compiling, words) ?? linkSummary(connection, words);
  const device = port ? (live.snapshot.reading?.ports[port] ?? null) : null;
  const value = device?.kind === 'color' ? device.reflection : null;
  const reading = !ready
    ? words('lines.connect')
    : !live.enabled
      ? words('lines.liveOff')
      : value === null
        ? port
          ? words('lines.waiting', { port })
          : ''
        : null;

  return (
    <Dialog title={words('lines.measureTitle', { name })} onClose={onClose} testId="measure-line">
      <div className="measure-line">
        <p className="field-hint">{words('lines.measureIntro', { name: robot.name })}</p>
        {ports.length === 0 ? (
          <p className="notice notice-warn">{words('lines.noSensor')}</p>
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
                {words('lines.liveOn')}
              </button>
            )}
            {ports.length > 1 && (
              <label className="field">
                <span className="field-label">{words('robots.sensor')}</span>
                <select
                  className="field-input"
                  value={port ?? ''}
                  onChange={(event) => setPort(event.target.value as PortName)}
                  data-testid="measure-line-port"
                >
                  {ports.map((each) => (
                    <option key={each} value={each}>
                      {words('lines.port', { port: each })}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <p className="measure-line-now" aria-live="polite" data-testid="measure-line-now">
              {reading ?? (
                <Say
                  k="lines.readsNow"
                  slots={{ port: port ?? '', value: <strong>{value} %</strong> }}
                />
              )}
            </p>
            <ol className="measure-line-steps">
              <li>
                {words('lines.overLine', { port: port ?? '' })}{' '}
                <button
                  type="button"
                  className="button button-small"
                  disabled={value === null}
                  onClick={() => setOnLine(value)}
                  data-testid="measure-line-read-line"
                >
                  {words('lines.read')}
                </button>{' '}
                {onLine !== null && <strong>{onLine} %</strong>}
              </li>
              <li>
                {words('lines.overMat')}{' '}
                <button
                  type="button"
                  className="button button-small"
                  disabled={value === null}
                  onClick={() => setOnMat(value)}
                  data-testid="measure-line-read-mat"
                >
                  {words('lines.read')}
                </button>{' '}
                {onMat !== null && <strong>{onMat} %</strong>}
              </li>
            </ol>
            {onLine !== null && onMat !== null && Math.abs(onMat - onLine) < 20 && (
              <p className="notice notice-warn">{words('lines.closeReadings')}</p>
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
                {words('lines.use')}
              </button>
              <button type="button" className="button" onClick={onClose}>
                {words('model.cancel')}
              </button>
            </div>
          </>
        )}
      </div>
    </Dialog>
  );
}
