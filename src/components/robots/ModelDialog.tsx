'use client';

import Link from 'next/link';
import { useCallback, useMemo, useState } from 'react';
import { Dialog } from '@/components/Dialog';
import { useLdrawBoxes } from '@/hooks/useLdrawBoxes';
import { PORTS, type PortName } from '@/lib/blocks/pybricks';
import {
  applyModel,
  defaultChoices,
  modelChanges,
  type ModelChoices,
} from '@/lib/ldraw/apply-model';
import { balanceWords } from '@/lib/ldraw/balance';
import { checkMoving, filesFromPacked, type MovingCheck } from '@/lib/ldraw/connections';
import { MAX_MODEL_BYTES, modelFileKind, readLdraw } from '@/lib/ldraw/model';
import { submodelNames, type MovingPart, type PartAxis } from '@/lib/ldraw/moving';
import { LDRAW, STUDIO } from '@/lib/links';
import { TRADEMARK_DISCLAIMER } from '@/lib/project';
import {
  partTag,
  robotFromModel,
  type FoundSensor,
  type ModelRobot,
} from '@/lib/ldraw/robot-from-model';
import {
  MOVING_RATIO_MAX,
  ROBOT_NAME_MAX_LENGTH,
  robotProblems,
  type RobotModel,
  type RobotProfile,
} from '@/lib/robots/profile';
import { robotMotion } from '@/lib/robots/motion';
import { ModelDrawing } from './ModelDrawing';
import { ModelView3d } from './ModelView3d';

const FACING_WORDS: Record<FoundSensor['facing'], string> = {
  down: 'looking down',
  up: 'looking up',
  forward: 'looking forward',
  backward: 'looking backward',
  left: 'looking left',
  right: 'looking right',
};

/** Where a part is, in words: "80 mm ahead, 12 mm to the left". */
function whereWords(xMm: number, yMm: number): string {
  const along =
    Math.abs(xMm) < 1 ? 'at the wheels' : `${Math.abs(xMm)} mm ${xMm > 0 ? 'ahead' : 'behind'}`;
  const side =
    Math.abs(yMm) < 1
      ? 'in the middle'
      : `${Math.abs(yMm)} mm to the ${yMm > 0 ? 'left' : 'right'}`;
  return `${along}, ${side}`;
}

/**
 * What the axle check found (ADR 0020, 2026-12-01): what would stop a moving part turning as
 * built, or that nothing would.
 */
const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

function MovingCheckNotes({ checks }: { checks: readonly MovingCheck[] }) {
  const unchecked = checks.reduce((sum, check) => sum + check.unchecked, 0);
  const notChecked =
    unchecked > 0
      ? ` ${unchecked === 1 ? 'One of their parts was' : `${unchecked} of their parts were`} not checked: MatPilot has the holes of the SPIKE Prime and Technic parts only.`
      : '';
  const problems = checks.flatMap((check) =>
    check.problems.map((problem) => ({ submodel: check.submodel, problem })),
  );
  if (problems.length === 0) {
    return (
      <p className="field-hint" data-testid="model-moving-check" data-result="ok">
        Checked by the holes in its parts: each moving part turns with its axle, and a motor turns
        it.{notChecked}
      </p>
    );
  }
  return (
    <div className="notice notice-warn" data-testid="model-moving-check" data-result="problems">
      <p>As built, this would not turn as the page shows it:</p>
      <ul>
        {problems.map(({ submodel, problem }) => (
          <li key={`${submodel} ${problem}`}>
            <code>{submodel}</code>: {problem}
          </li>
        ))}
      </ul>
      {notChecked && <p>{notChecked.trim()}</p>}
    </div>
  );
}

function Port({
  label,
  value,
  onChange,
  testId,
}: {
  label: string;
  value: PortName;
  onChange: (port: PortName) => void;
  testId: string;
}) {
  return (
    <label className="model-port">
      <span className="visually-hidden">{label}</span>
      <select
        className="field-input"
        value={value}
        onChange={(event) => onChange(event.target.value as PortName)}
        data-testid={testId}
      >
        {PORTS.map((port) => (
          <option key={port} value={port}>
            Port {port}
          </option>
        ))}
      </select>
    </label>
  );
}

/**
 * Make a robot from a LEGO model (ADR 0017, route A): the child exports the robot from BrickLink
 * Studio (or LeoCAD, LDCad) as LDraw, MatPilot reads its size, wheels, motors and sensors, and the
 * child picks the ports, which a model does not have. Render only while open.
 */
export function ModelDialog({
  robot,
  onApply,
  onClose,
}: {
  robot: RobotProfile;
  onApply: (robot: RobotProfile) => void;
  onClose: () => void;
}) {
  const boxes = useLdrawBoxes();
  const [file, setFile] = useState<{ fileName: string; text: string } | null>(
    robot.model ? { fileName: robot.model.fileName, text: robot.model.text } : null,
  );
  const [turned, setTurned] = useState(robot.model?.turned ?? false);
  const [fileError, setFileError] = useState<string | null>(null);
  const [choices, setChoices] = useState<ModelChoices | null>(null);
  /** The model's moving parts (ADR 0020, 13c), and the angle "try it" turns the motors to. */
  const [moving, setMoving] = useState<readonly MovingPart[]>(robot.model?.moving ?? []);
  const [tryAngle, setTryAngle] = useState(0);

  const result = useMemo(() => {
    if (!file || boxes.status !== 'ready') return null;
    const model = readLdraw(file.text, file.fileName);
    if (!model.ok) return model;
    const found = robotFromModel(model.model, boxes.table, { turned });
    return found.ok
      ? {
          ...found,
          model: model.model,
          submodels: model.model.submodels,
          names: submodelNames(model.model),
        }
      : found;
  }, [file, boxes, turned]);
  const found: ModelRobot | null = result?.ok ? result.robot : null;
  const picked = found ? (choices ?? defaultChoices(found, robot)) : null;
  const names = useMemo(() => (result?.ok ? result.names : []), [result]);
  const kept = useMemo(
    () => moving.filter((part) => names.some((name) => same(name, part.submodel))),
    [moving, names],
  );
  const model: RobotModel | null = file
    ? { ...file, turned, ...(kept.length > 0 ? { moving: kept } : {}) }
    : null;
  // From the list as it is now (two quick changes must not undo each other).
  const setPart = (name: string, change: Partial<MovingPart> | null) =>
    setMoving((current) => {
      const others = current.filter((part) => !same(part.submodel, name));
      if (change === null) return others;
      const was = current.find((part) => same(part.submodel, name));
      return [
        ...others,
        { submodel: name, port: 'E', axis: 'y', ratio: 1, ...was, ...change } as MovingPart,
      ];
    });
  /** The model packed for the 3D view, with every LDraw file it uses: for the axle check. */
  const [packed, setPacked] = useState<{
    readonly file: typeof file;
    readonly text: string;
  } | null>(null);
  const onPacked = useCallback((text: string) => setPacked({ file, text }), [file]);
  const files = useMemo(
    () => (packed && packed.file === file ? filesFromPacked(packed.text) : null),
    [packed, file],
  );
  const checks = useMemo(
    () => (result?.ok && files && kept.length > 0 ? checkMoving(result.model, kept, files) : null),
    [result, files, kept],
  );
  const next = found && picked && model ? applyModel(robot, found, picked, model) : null;
  // Where its weight is and whether it stands, against how fast the robot (as it will be) speeds
  // up and slows down.
  const balance =
    found?.balance && next
      ? balanceWords(found.balance, robotMotion(next).straightAccelerationMmS2)
      : null;
  const problems = next ? robotProblems(next) : [];
  const changes = next ? modelChanges(robot, next) : [];

  const choose = async (picked: File | undefined) => {
    setFileError(null);
    if (!picked) return;
    const head = await picked.slice(0, 4).text();
    const kind = modelFileKind(picked.name, head);
    if (kind === 'studio') {
      setFileError(
        'This is a BrickLink Studio file (.io). In Studio, choose File → Export As → LDraw (.ldr or .mpd), then choose that file here.',
      );
      return;
    }
    if (kind === 'other') {
      setFileError('Choose an LDraw model: a .ldr or .mpd file.');
      return;
    }
    if (picked.size > MAX_MODEL_BYTES) {
      setFileError('This model file is too big (over 1 MB) for MatPilot.');
      return;
    }
    setFile({ fileName: picked.name, text: await picked.text() });
    setTurned(false);
    setChoices(null);
  };

  const setPicked = (change: Partial<ModelChoices>) =>
    picked && setChoices({ ...picked, ...change });
  const otherMotors = found
    ? found.motors
        .map((motor, index) => ({ motor, index }))
        .filter((each) => each.motor.drives === null)
    : [];

  return (
    <Dialog title="Make it from a LEGO® model" onClose={onClose} testId="model-dialog">
      <div className="calibrate model-dialog">
        <p className="field-hint">
          Build your robot in{' '}
          <a href={STUDIO.download} target="_blank" rel="noopener" data-testid="model-studio-link">
            BrickLink Studio
          </a>{' '}
          (free), then choose <strong>File → Export As</strong> and save it as{' '}
          <strong>LDraw (.ldr or .mpd)</strong> (
          <a href={STUDIO.exportHelp} target="_blank" rel="noopener">
            Studio’s help
          </a>
          ). Choose that file here: MatPilot measures the robot, finds its wheels, motors and
          sensors, and you give each motor and sensor its port. LeoCAD and LDCad save LDraw files
          too. <Link href="/docs/robots#lego-model">How it works, with pictures</Link>
        </p>
        <label className="button model-file">
          {file ? 'Choose another model…' : 'Choose a model…'}
          <input
            type="file"
            accept=".ldr,.mpd,.io,.dat"
            className="visually-hidden"
            onChange={(event) => {
              void choose(event.target.files?.[0]);
              event.target.value = '';
            }}
            data-testid="model-file"
          />
        </label>
        {fileError && (
          <p className="notice notice-error" role="alert" data-testid="model-error">
            {fileError}
          </p>
        )}
        {file && boxes.status === 'loading' && (
          <p className="field-hint">Loading the LEGO® parts’ sizes…</p>
        )}
        {file && boxes.status === 'error' && (
          <p className="notice notice-error" role="alert">
            {boxes.message}
          </p>
        )}
        {result && !result.ok && (
          <p className="notice notice-error" role="alert" data-testid="model-error">
            {result.message}
          </p>
        )}

        {found && picked && next && file && (
          <>
            <p className="field-hint" data-testid="model-summary">
              <strong>{file.fileName}</strong>: {found.partCount} parts
              {result?.ok && result.submodels > 0 ? `, in ${result.submodels + 1} models` : ''}
              {found.hub ? `, with a ${found.hub}` : ''}.
            </p>
            {boxes.status === 'ready' && (
              <ModelView3d
                file={file}
                found={found}
                boxes={boxes.table}
                turn={kept.map((part) => ({
                  name: part.submodel,
                  axis: part.axis,
                  angle: tryAngle * part.ratio,
                }))}
                onPacked={onPacked}
              />
            )}
            <ModelDrawing robot={found} warn={balance?.warn ?? false} />
            <div className="model-front">
              <span data-testid="model-front">
                The front is up in the picture from above. {found.front.reason}
              </span>
              <button
                type="button"
                className="button button-small"
                onClick={() => setTurned((value) => !value)}
                data-testid="model-turn"
              >
                Turn the front round
              </button>
            </div>

            <section className="calibrate-step" aria-labelledby="model-found">
              <h3 id="model-found">What MatPilot found</h3>
              <ul className="model-found" data-testid="model-found">
                <li>
                  <strong>Wheels:</strong> {found.wheels.label.toLowerCase()},{' '}
                  {found.wheels.diameterMm} mm across and {found.wheels.widthMm} mm wide,{' '}
                  {found.wheels.trackMm} mm apart (middle to middle).
                </li>
                <li>
                  <strong>Body:</strong> {found.body.widthMm} mm wide, {found.body.lengthMm} mm
                  long, {found.body.heightMm} mm high; the wheels’ axle is{' '}
                  {found.body.axleFromBackMm} mm from the back.
                </li>
                <li data-testid="model-weight">
                  <strong>Weight:</strong> about {Math.round(found.weight.grams)} g, adding up the
                  published weights of {found.weight.listed} parts (
                  {Math.round(found.weight.listedGrams)} g)
                  {found.weight.bySize > 0
                    ? ` and ${Math.round(found.weight.bySizeGrams)} g for ${found.weight.bySize} more, by their size`
                    : ''}
                  {found.weight.unknown > 0
                    ? `; ${found.weight.unknown} parts MatPilot does not know count nothing`
                    : ''}
                  .{' '}
                  {robot.massG === null
                    ? 'The robot takes it as its weight until you weigh it on a kitchen scale and type the real one on the Robots page.'
                    : `The robot keeps its weight, ${robot.massG} g, as typed on the Robots page.`}
                </li>
                {balance && (
                  <li
                    className={balance.warn ? 'model-balance-warn' : undefined}
                    data-testid="model-balance"
                    data-result={balance.warn ? 'warn' : 'ok'}
                  >
                    <strong>{balance.warn ? 'Balance: check it.' : 'Balance:'}</strong>{' '}
                    {balance.text}
                  </li>
                )}
              </ul>
              <h4>Ports</h4>
              <ul className="model-ports">
                {(['left', 'right'] as const).map((side) => {
                  const index = found.motors.findIndex((motor) => motor.drives === side);
                  const motor = found.motors[index];
                  return (
                    <li key={side}>
                      <span className="model-tag-chip">{side === 'left' ? 'L' : 'R'}</span>
                      <span>
                        {side === 'left' ? 'Left' : 'Right'} wheel:{' '}
                        {motor ? motor.label.toLowerCase() : 'no motor found'}
                        {found.drive.mirrored === side && motor
                          ? ' (turned round: it turns the other way to go forward)'
                          : ''}
                      </span>
                      <Port
                        label={`${side} wheel port`}
                        value={picked[side]}
                        onChange={(port) => setPicked({ [side]: port })}
                        testId={`model-port-${side}`}
                      />
                    </li>
                  );
                })}
                {otherMotors.map(({ motor, index }, n) => (
                  <li key={`motor-${index}`}>
                    <span className="model-tag-chip">{partTag(found, 'motors', index)}</span>
                    <span>
                      {motor.label}, {whereWords(motor.xMm, motor.yMm)}, named
                    </span>
                    <input
                      className="field-input model-motor-name"
                      value={picked.motors[n]?.name ?? ''}
                      maxLength={ROBOT_NAME_MAX_LENGTH}
                      aria-label={`Name of ${partTag(found, 'motors', index)}`}
                      onChange={(event) =>
                        setPicked({
                          motors: picked.motors.map((each, k) =>
                            k === n ? { ...each, name: event.target.value } : each,
                          ),
                        })
                      }
                      data-testid={`model-motor-name-${n}`}
                    />
                    <Port
                      label={`${partTag(found, 'motors', index)} port`}
                      value={picked.motors[n]?.port ?? 'F'}
                      onChange={(port) =>
                        setPicked({
                          motors: picked.motors.map((each, k) =>
                            k === n ? { ...each, port } : each,
                          ),
                        })
                      }
                      testId={`model-motor-port-${n}`}
                    />
                  </li>
                ))}
                {found.sensors.map((sensor, index) => (
                  <li key={`sensor-${index}`}>
                    <span className="model-tag-chip">{partTag(found, 'sensors', index)}</span>
                    <span>
                      {sensor.label}, {whereWords(sensor.xMm, sensor.yMm)},{' '}
                      {FACING_WORDS[sensor.facing]}
                    </span>
                    <Port
                      label={`${partTag(found, 'sensors', index)} port`}
                      value={picked.sensors[index] ?? 'F'}
                      onChange={(port) =>
                        setPicked({
                          sensors: picked.sensors.map((each, k) => (k === index ? port : each)),
                        })
                      }
                      testId={`model-sensor-port-${index}`}
                    />
                  </li>
                ))}
              </ul>
              {found.notes.length > 0 && (
                <ul className="notice notice-warn model-notes" data-testid="model-notes">
                  {found.notes.map((note) => (
                    <li key={note}>{note}</li>
                  ))}
                </ul>
              )}
            </section>

            {names.length > 0 && (
              <section className="calibrate-step" aria-labelledby="model-moving">
                <h3 id="model-moving">Moving parts</h3>
                <p className="field-hint">
                  Each submodel of the model is listed here. For one that a motor turns, such as an
                  arm or a claw’s finger, put its origin on the axle in Studio, then choose the
                  motor, the axis it turns about, and the gear ratio: how far it turns for each
                  degree of the motor (−1 for a gear of the same size meshed with the motor’s). With
                  physics on, a run turns it, and a part that presses on something stalls its motor.
                </p>
                <table className="model-changes model-moving" data-testid="model-moving">
                  <thead>
                    <tr>
                      <th>Submodel</th>
                      <th>Moved by</th>
                      <th>Turns about</th>
                      <th>Gear ratio</th>
                    </tr>
                  </thead>
                  <tbody>
                    {names.map((name, index) => {
                      const setting = kept.find((part) => same(part.submodel, name));
                      return (
                        <tr key={name} data-testid="model-moving-row">
                          <td>
                            <code>{name}</code>
                          </td>
                          <td>
                            <select
                              className="field-input"
                              aria-label={`What turns ${name}`}
                              value={setting?.port ?? ''}
                              onChange={(event) =>
                                setPart(
                                  name,
                                  event.target.value === ''
                                    ? null
                                    : { port: event.target.value as PortName },
                                )
                              }
                              data-testid={`model-moving-port-${index}`}
                            >
                              <option value="">Nothing (it does not move)</option>
                              {PORTS.map((port) => (
                                <option key={port} value={port}>
                                  Motor {port}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td>
                            <select
                              className="field-input"
                              aria-label={`The axis ${name} turns about`}
                              disabled={!setting}
                              value={setting?.axis ?? 'y'}
                              onChange={(event) =>
                                setPart(name, { axis: event.target.value as PartAxis })
                              }
                              data-testid={`model-moving-axis-${index}`}
                            >
                              <option value="x">its x axis</option>
                              <option value="y">its y axis (up and down)</option>
                              <option value="z">its z axis</option>
                            </select>
                          </td>
                          <td>
                            <input
                              className="field-input"
                              type="number"
                              step={0.1}
                              aria-label={`The gear ratio of ${name}`}
                              disabled={!setting}
                              value={setting?.ratio ?? 1}
                              onChange={(event) => {
                                const ratio = Number(event.target.value);
                                if (Number.isFinite(ratio) && ratio !== 0) {
                                  setPart(name, {
                                    ratio: Math.max(
                                      -MOVING_RATIO_MAX,
                                      Math.min(MOVING_RATIO_MAX, ratio),
                                    ),
                                  });
                                }
                              }}
                              data-testid={`model-moving-ratio-${index}`}
                            />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                {checks && <MovingCheckNotes checks={checks} />}
                {kept.length > 0 && (
                  <label className="field">
                    <span className="field-label">
                      Try it: turn the motors to {tryAngle}° (nothing is sent to the hub)
                    </span>
                    <input
                      type="range"
                      min={-90}
                      max={90}
                      step={1}
                      value={tryAngle}
                      onChange={(event) => setTryAngle(Number(event.target.value))}
                      data-testid="model-moving-try"
                    />
                  </label>
                )}
              </section>
            )}

            <section className="calibrate-step" aria-labelledby="model-changes">
              <h3 id="model-changes">What changes on “{robot.name}”</h3>
              {changes.length === 0 ? (
                <p>Nothing: the robot already has these numbers.</p>
              ) : (
                <table className="model-changes" data-testid="model-changes">
                  <thead>
                    <tr>
                      <th scope="col" />
                      <th scope="col">Now</th>
                      <th scope="col">From the model</th>
                    </tr>
                  </thead>
                  <tbody>
                    {changes.map((row) => (
                      <tr key={row.label}>
                        <th scope="row">{row.label}</th>
                        <td>{row.now}</td>
                        <td>{row.next}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
              <p className="field-hint">
                Its name, speeds, mass and what you measured on the floor stay. The model is kept
                with the robot and saved in its file. Wheel sizes from a model are the parts’ drawn
                sizes: “Measure on the floor” makes them exact.
              </p>
              {problems.length > 0 && (
                <ul className="notice notice-error" role="alert" data-testid="model-problems">
                  {problems.map((problem) => (
                    <li key={`${problem.field}-${problem.message}`}>{problem.message}</li>
                  ))}
                </ul>
              )}
              <div className="button-row">
                <button
                  type="button"
                  className="button button-primary"
                  disabled={problems.length > 0}
                  onClick={() => {
                    onApply(next);
                    onClose();
                  }}
                  data-testid="model-apply"
                >
                  Use these numbers
                </button>
                <button type="button" className="button" onClick={onClose}>
                  Cancel
                </button>
              </div>
            </section>
            <p className="field-hint model-credit" data-testid="model-credit">
              Part shapes and sizes from the{' '}
              <a href={LDRAW.site} target="_blank" rel="noopener">
                LDraw Parts Library
              </a>{' '}
              ({boxes.status === 'ready' ? boxes.table.release : 'LDraw.org'}), CC BY 4.0 and CC BY
              2.0: see NOTICE and the <Link href="/docs/credits">Credits</Link>. BrickLink Studio is
              the LEGO Group’s free building program; MatPilot is not made by BrickLink.
            </p>
            <p className="field-hint model-credit">{TRADEMARK_DISCLAIMER}</p>
          </>
        )}
      </div>
    </Dialog>
  );
}
