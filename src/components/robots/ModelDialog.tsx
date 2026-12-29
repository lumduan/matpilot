'use client';

import Link from 'next/link';
import { useCallback, useMemo, useState } from 'react';
import { Dialog } from '@/components/Dialog';
import { Icon } from '@/components/Icon';
import { Say } from '@/components/Say';
import { useLdrawBoxes } from '@/hooks/useLdrawBoxes';
import { useLocale, useWords } from '@/hooks/useLocale';
import { useSaid } from '@/hooks/useSaid';
import type { WordKey, Words } from '@/lib/i18n/words';
import { PORTS, type PortName } from '@/lib/blocks/pybricks';
import {
  applyModel,
  modelChanges,
  movingFollowsPorts,
  portsToStart,
  type ModelChoices,
} from '@/lib/ldraw/apply-model';
import { balanceNote, modelBalance, withLoad } from '@/lib/ldraw/balance';
import { sayPhrase } from '@/lib/i18n/phrase';
import { checkMoving, filesFromPacked, type MovingCheck } from '@/lib/ldraw/connections';
import { PART_NAMES } from '@/lib/ldraw/part-names';
import { MAX_MODEL_BYTES, modelFileKind, readLdraw } from '@/lib/ldraw/model';
import { submodelNames, type MovingPart, type PartAxis } from '@/lib/ldraw/moving';
import { courseChoices, courseClawMoving } from '@/lib/learn/course-robot';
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
  type MotorType,
  type RobotModel,
  type RobotProfile,
} from '@/lib/robots/profile';
import type { ResultRow } from '@/lib/robots/hub-ports';
import { robotMotion } from '@/lib/robots/motion';
import { widthWithWheels } from '@/lib/robots/shape';
import { BalanceNote, draftOf, loadOf, type LoadDraft } from './BalanceNote';
import { HubPortsPanel, rowNotes, type HubPortsUse } from './HubPortsPanel';
import { ModelDrawing } from './ModelDrawing';
import { ModelView3d } from './ModelView3d';

const FACING_WORDS: Record<FoundSensor['facing'], WordKey> = {
  down: 'model.looks.down',
  up: 'model.looks.up',
  forward: 'model.looks.forward',
  backward: 'model.looks.backward',
  left: 'model.looks.left',
  right: 'model.looks.right',
};

/** Where a part is, in words: "80 mm ahead, 12 mm to the left". */
function whereWords(words: Words, xMm: number, yMm: number): string {
  const along =
    Math.abs(xMm) < 1
      ? words('model.atWheels')
      : words(xMm > 0 ? 'model.ahead' : 'model.behind', { mm: Math.abs(xMm) });
  const side =
    Math.abs(yMm) < 1
      ? words('model.inMiddle')
      : words(yMm > 0 ? 'model.toLeft' : 'model.toRight', { mm: Math.abs(yMm) });
  return words('model.where', { along, side });
}

/** The front's reasons, by their English (src/lib/ldraw/robot-from-model.ts). */
const FRONT_REASONS: Readonly<Record<string, WordKey>> = {
  'MatPilot could not tell which way is the front.': 'model.reason.unknown',
  'The distance sensor looks this way.': 'model.reason.distance',
  'The colour sensor is on this side.': 'model.reason.colour',
  'The colour sensors are on this side.': 'model.reason.colours',
  'The body is longer on this side of the wheels.': 'model.reason.body',
  'You turned it round.': 'model.reason.turned',
};
/** Words of the language shown for an English name a table knows, else the name as it is. */
const named = (words: Words, table: Readonly<Record<string, WordKey>>, english: string) =>
  table[english] ? words(table[english]!) : english;

/** A row of "What changes", by its English label (src/lib/ldraw/apply-model.ts). */
const CHANGE_LABELS: Readonly<Record<string, WordKey>> = {
  Width: 'model.change.width',
  Length: 'model.change.length',
  Height: 'model.change.height',
  'Axle from the back': 'model.change.axle',
  'Wheel diameter': 'robots.wheelDiameter',
  'Wheel width': 'robots.wheelWidth',
  'Axle track': 'robots.track',
  'Turned-round drive motor': 'model.change.mirrored',
  'Drive motors': 'robots.driveMotors',
  'Other motors': 'robots.otherMotors',
  Sensors: 'robots.sensors',
  Weight: 'model.change.weight',
};

/** A value in "What changes" (`56 mm`, `left`, `about 640 g`, `not set`) in the language shown. */
function changeValue(words: Words, value: string): string {
  const mm = /^(-?[\d.]+) mm$/.exec(value);
  if (mm) return words('check.mm', { n: mm[1]! });
  const about = /^about (\d+) g$/.exec(value);
  if (about) return words('model.aboutGrams', { g: about[1]! });
  const grams = /^(\d+) g$/.exec(value);
  if (grams) return words('model.grams', { g: grams[1]! });
  if (value === 'not set') return words('model.notSet');
  if (value === 'left' || value === 'right') return words(`robots.facing.${value}`);
  if (value === 'spike-large' || value === 'spike-medium' || value === 'spike-small') {
    return words(`robots.motor.${value}`);
  }
  return value;
}

/**
 * What the axle check found (ADR 0020, 2026-12-01): what would stop a moving part turning as
 * built, or that nothing would.
 */
const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

function MovingCheckNotes({ checks }: { checks: readonly MovingCheck[] }) {
  const words = useWords();
  const unchecked = checks.reduce((sum, check) => sum + check.unchecked, 0);
  const notChecked =
    unchecked > 0
      ? unchecked === 1
        ? words('model.uncheckedOne')
        : words('model.uncheckedMany', { n: unchecked })
      : '';
  const problems = checks.flatMap((check) =>
    check.problems.map((problem) => ({ submodel: check.submodel, problem })),
  );
  if (problems.length === 0) {
    return (
      <p className="field-hint" data-testid="model-moving-check" data-result="ok">
        {words('model.checkedOk')}
        {notChecked && ` ${notChecked}`}
      </p>
    );
  }
  return (
    <div className="notice notice-warn" data-testid="model-moving-check" data-result="problems">
      <p>{words('model.checkProblems')}</p>
      <ul>
        {problems.map(({ submodel, problem }, index) => (
          <li key={index}>
            <code>{submodel}</code>: {sayPhrase(words, problem)}
          </li>
        ))}
      </ul>
      {notChecked && <p>{notChecked}</p>}
    </div>
  );
}

/** A row of the Ports list as Use these ports left it: "from the hub", "was A", a note. */
function HubMark({ row }: { row: ResultRow | undefined }) {
  const words = useWords();
  if (!row) return null;
  const notes = rowNotes(words, row);
  return (
    <>
      <span className="model-port-hub" data-testid={`model-port-hub-${row.device.tag}`}>
        <Icon name="hub" /> {words('hubPorts.fromHub')}
        {row.was && ` · ${words('hubPorts.was', { port: row.was })}`}
      </span>
      {notes.length > 0 && <small className="model-port-note">{notes.join(' ')}</small>}
    </>
  );
}

/** A row of the Ports list whose port is MatPilot's guess: "a guess", until somebody chooses it. */
function GuessMark({ tag }: { tag: string }) {
  const words = useWords();
  return (
    <span className="model-port-guess" data-testid={`model-port-guess-${tag}`}>
      {words('model.portGuess')}
    </span>
  );
}

/** The class of a Ports row with a mark from the hub. */
function markClass(row: ResultRow | undefined): string | undefined {
  if (!row) return undefined;
  return row.how === 'missing' || row.otherSize ? 'hub-marked hub-warn' : 'hub-marked';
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
  const words = useWords();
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
            {words('robots.portN', { port })}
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
  const words = useWords();
  const { locale } = useLocale();
  const sayIt = useSaid();
  const boxes = useLdrawBoxes();
  const [file, setFile] = useState<{ fileName: string; text: string } | null>(
    robot.model ? { fileName: robot.model.fileName, text: robot.model.text } : null,
  );
  const [turned, setTurned] = useState(robot.model?.turned ?? false);
  const [fileError, setFileError] = useState<string | null>(null);
  const [choices, setChoices] = useState<ModelChoices | null>(null);
  /**
   * The model's moving parts (ADR 0020, 13c) as the child set them in this dialog; `null` until
   * they change one: the robot's own, or for MatPilot's claw robot its claw (below).
   */
  const [moving, setMoving] = useState<readonly MovingPart[] | null>(null);
  /** The angle "try it" turns the motors to. */
  const [tryAngle, setTryAngle] = useState(0);
  /** What the robot carries, for the balance (ADR 0020, 2026-12-18), as typed. */
  const [loadDraft, setLoadDraft] = useState<LoadDraft>(draftOf(robot.model?.load));
  /**
   * Fill in from the hub (ADR 0037): the panel's start (the ports when it opened, `null` while it
   * is closed), what Use these ports filled in (by tag), and the drive motors' type the child chose
   * from the hub's ("Use … motors for the speeds"). Nothing is saved until Use these numbers.
   */
  const [hubStart, setHubStart] = useState<ModelChoices | null>(null);
  const [hubRows, setHubRows] = useState<{
    readonly rows: readonly ResultRow[];
    readonly partial: boolean;
  } | null>(null);
  const [driveMotor, setDriveMotor] = useState<MotorType | null>(null);
  /** The rows whose port the child chose here, by tag: no guess any more. */
  const [chosen, setChosen] = useState<ReadonlySet<string>>(new Set());
  const load = loadOf(loadDraft);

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
  const overWheels = found ? widthWithWheels(found.body.widthMm, found.wheels) : 0;
  // MatPilot's own claw robot starts with the ports of its building guide and of every level.
  // Any other model's ports are the robot's own, or guesses, which the list says.
  const { start, guessed } = useMemo(() => {
    if (!result?.ok) return { start: null, guessed: null };
    const course = courseChoices(result.model, result.robot, robot);
    if (course) return { start: course, guessed: null };
    const { choices: first, guessed } = portsToStart(result.robot, robot);
    return { start: first, guessed };
  }, [result, robot]);
  const picked = choices ?? start;
  const names = useMemo(() => (result?.ok ? result.names : []), [result]);
  // MatPilot's own claw robot (claw-bot.ldr) starts with its claw's fingers filled in, turned by
  // the motor that is not a wheel, on the port the child gives it (the maintainer's decision of
  // 2026-12-18: they started at "Nothing", so the claw did not move in a run on the mat).
  const courseMoving = useMemo(() => {
    if (!result?.ok) return null;
    const port = (choices ?? start)?.motors[0]?.port;
    return courseClawMoving(result.model, result.robot, port);
  }, [result, choices, start]);
  const clawPort = courseMoving?.[0]?.port;
  const savedMoving = robot.model?.moving;
  const { kept, filled } = useMemo(() => {
    const here = (list: readonly MovingPart[]) =>
      list.filter((part) => names.some((name) => same(name, part.submodel)));
    if (moving !== null) return { kept: here(moving), filled: false };
    const own = here(savedMoving ?? []);
    if (own.length > 0 || !courseMoving) return { kept: own, filled: false };
    return { kept: courseMoving, filled: true };
  }, [moving, savedMoving, courseMoving, names]);
  const model: RobotModel | null = file
    ? { ...file, turned, ...(kept.length > 0 ? { moving: kept } : {}), ...(load ? { load } : {}) }
    : null;
  // From the list as it is now (two quick changes must not undo each other); the first change
  // starts from the list shown.
  const setPart = (name: string, change: Partial<MovingPart> | null) =>
    setMoving((current) => {
      const list = current ?? kept;
      const others = list.filter((part) => !same(part.submodel, name));
      if (change === null) return others;
      const was = list.find((part) => same(part.submodel, name));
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
  const applied = found && picked && model ? applyModel(robot, found, picked, model) : null;
  const next =
    applied && driveMotor
      ? { ...applied, drive: { ...applied.drive, motor: driveMotor } }
      : applied;
  const hubRow = (tag: string) => hubRows?.rows.find((row) => row.device.tag === tag);
  // Where its weight is (with what it carries) and whether it stands, against how fast the robot
  // (as it will be) speeds up, slows down and turns.
  const balanceNow =
    found?.balanceInput && load ? modelBalance(withLoad(found.balanceInput, load)) : found?.balance;
  const balance =
    balanceNow && next ? balanceNote(balanceNow, robotMotion(next), { locale, load }) : null;
  const problems = next ? robotProblems(next) : [];
  const changes = next ? modelChanges(robot, next) : [];

  const choose = async (picked: File | undefined) => {
    setFileError(null);
    if (!picked) return;
    let head: string;
    try {
      head = await picked.slice(0, 4).text();
    } catch {
      setFileError(words('learn.unreadable'));
      return;
    }
    const kind = modelFileKind(picked.name, head);
    if (kind === 'studio') {
      setFileError(words('model.studioFile'));
      return;
    }
    if (kind === 'other') {
      setFileError(words('model.notLdraw'));
      return;
    }
    if (picked.size > MAX_MODEL_BYTES) {
      setFileError(words('model.tooBig'));
      return;
    }
    let text: string;
    try {
      text = await picked.text();
    } catch {
      setFileError(words('learn.unreadable'));
      return;
    }
    setFile({ fileName: picked.name, text });
    setTurned(false);
    setChoices(null);
    setHubStart(null);
    setHubRows(null);
    setDriveMotor(null);
    setChosen(new Set());
  };

  /**
   * New ports for the lists. A moving part on a motor whose port changed moves with it (ADR 0037
   * D7; MatPilot's claw robot's filled-in claw follows Motor 1 by itself). `tag`: the row the
   * child changed by hand, which is no longer "from the hub".
   */
  const applyPorts = (nextChoices: ModelChoices, tag?: string) => {
    if (!picked) return;
    if (!filled) {
      const followed = movingFollowsPorts(kept, picked, nextChoices);
      if (followed !== kept) setMoving(followed);
    }
    setChoices(nextChoices);
    if (tag) {
      setChosen((tags) => new Set([...tags, tag]));
      setHubRows((marks) =>
        marks ? { ...marks, rows: marks.rows.filter((row) => row.device.tag !== tag) } : marks,
      );
    }
  };
  const setPicked = (change: Partial<ModelChoices>, tag?: string) =>
    picked && applyPorts({ ...picked, ...change }, tag);
  const fromHub = (use: HubPortsUse) => {
    applyPorts(use.choices);
    setHubRows({ rows: use.rows, partial: use.partial });
    if (!use.partial) setDriveMotor(use.driveMotor);
    setHubStart(null);
  };
  const otherMotors = found
    ? found.motors
        .map((motor, index) => ({ motor, index }))
        .filter((each) => each.motor.drives === null)
    : [];

  /** Whether a row's port is still only a guess: nobody chose it, and the hub did not say. */
  const isGuess = (tag: string, guess: boolean | undefined) =>
    guess === true && !chosen.has(tag) && !hubRow(tag);
  const anyGuess =
    found !== null &&
    guessed !== null &&
    (isGuess('L', guessed.wheels) ||
      isGuess('R', guessed.wheels) ||
      otherMotors.some(({ index }, n) =>
        isGuess(partTag(found, 'motors', index), guessed.motors[n]),
      ) ||
      found.sensors.some((_, index) =>
        isGuess(partTag(found, 'sensors', index), guessed.sensors[index]),
      ));

  return (
    <Dialog title={words('model.title')} onClose={onClose} testId="model-dialog">
      <div className="calibrate model-dialog">
        <p className="field-hint">
          <Say
            k="model.intro"
            slots={{
              studio: (
                <a
                  href={STUDIO.download}
                  target="_blank"
                  rel="noopener"
                  data-testid="model-studio-link"
                >
                  BrickLink Studio
                </a>
              ),
              export: <strong>File → Export As</strong>,
              ldraw: <strong>LDraw (.ldr or .mpd)</strong>,
              help: (
                <a href={STUDIO.exportHelp} target="_blank" rel="noopener">
                  {words('model.studioHelp')}
                </a>
              ),
              how: <Link href="/docs/robots#lego-model">{words('model.how')}</Link>,
            }}
          />
        </p>
        <label className="button model-file">
          {file ? words('model.chooseAnother') : words('model.choose')}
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
          <p className="field-hint">{words('model.loadingSizes')}</p>
        )}
        {file && boxes.status === 'error' && (
          <p className="notice notice-error" role="alert">
            {sayPhrase(words, boxes.said)}
          </p>
        )}
        {/* One file is spoken of at a time: the newest, when it could not be read. */}
        {!fileError && result && !result.ok && (
          <p className="notice notice-error" role="alert" data-testid="model-error">
            {sayPhrase(words, result.said)}
          </p>
        )}

        {found && picked && next && file && (
          <>
            <p className="field-hint" data-testid="model-summary">
              <strong>{file.fileName}</strong>:{' '}
              {words('model.summary', {
                n: found.partCount,
                models:
                  result?.ok && result.submodels > 0
                    ? words('model.inModels', { n: result.submodels + 1 })
                    : '',
                hub: found.hub
                  ? words('model.withHub', { hub: named(words, PART_NAMES, found.hub) })
                  : '',
              })}
            </p>
            {/* What MatPilot is not sure of, first: under the ports nobody saw it. */}
            {found.notes.length > 0 && (
              <ul className="notice notice-warn model-notes" data-testid="model-notes">
                {found.notes.map((note, index) => (
                  <li key={index}>{sayPhrase(words, note)}</li>
                ))}
              </ul>
            )}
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
            <ModelDrawing
              robot={found}
              balance={balanceNow ?? null}
              load={load}
              warn={balance?.warn ?? false}
            />
            <div className="model-front">
              <span data-testid="model-front">
                {words('model.front')} {named(words, FRONT_REASONS, found.front.reason)}
              </span>
              <button
                type="button"
                className="button button-small"
                onClick={() => setTurned((value) => !value)}
                data-testid="model-turn"
              >
                {words('model.turnFront')}
              </button>
            </div>

            <section className="calibrate-step" aria-labelledby="model-found">
              <h3 id="model-found">{words('model.found')}</h3>
              <ul className="model-found" data-testid="model-found">
                <li>
                  <strong>{words('model.wheels')}</strong>{' '}
                  {words('model.wheelsText', {
                    label: named(words, PART_NAMES, found.wheels.label).toLowerCase(),
                    d: found.wheels.diameterMm,
                    w: found.wheels.widthMm,
                    t: found.wheels.trackMm,
                  })}
                </li>
                <li>
                  <strong>{words('model.body')}</strong>{' '}
                  {words(
                    overWheels > found.body.widthMm ? 'model.bodyWheelsText' : 'model.bodyText',
                    {
                      w: found.body.widthMm,
                      over: overWheels,
                      l: found.body.lengthMm,
                      h: found.body.heightMm,
                      a: found.body.axleFromBackMm,
                    },
                  )}
                </li>
                <li data-testid="model-weight">
                  <strong>{words('model.weight')}</strong>{' '}
                  {words('model.weightText', {
                    g: Math.round(found.weight.grams),
                    listed: found.weight.listed,
                    listedGrams: Math.round(found.weight.listedGrams),
                    bySize:
                      found.weight.bySize > 0
                        ? words('model.weightBySize', {
                            g: Math.round(found.weight.bySizeGrams),
                            n: found.weight.bySize,
                          })
                        : '',
                    unknown:
                      found.weight.unknown > 0
                        ? words('model.weightUnknown', { n: found.weight.unknown })
                        : '',
                  })}{' '}
                  {robot.massG === null
                    ? words('model.weightTaken')
                    : words('model.weightKept', { g: robot.massG })}
                </li>
                {balance && <BalanceNote note={balance} draft={loadDraft} onDraft={setLoadDraft} />}
              </ul>
              <div className="model-ports-head">
                <h4>{words('model.ports')}</h4>
                {!hubStart && (
                  <button
                    type="button"
                    className="button button-small"
                    onClick={() => setHubStart(picked)}
                    data-testid="model-hub-ports"
                  >
                    <Icon name="hub" /> {words('hubPorts.fill')}
                  </button>
                )}
              </div>
              {hubStart ? (
                <HubPortsPanel
                  key={`${file.fileName} ${turned}`}
                  found={found}
                  start={hubStart}
                  onUse={fromHub}
                  onCancel={() => setHubStart(null)}
                />
              ) : (
                <>
                  <p className="field-hint">{words('hubPorts.fillHint')}</p>
                  {anyGuess && (
                    <p className="notice notice-warn" data-testid="model-ports-guessed">
                      {words('model.portsGuessed')}
                    </p>
                  )}
                  <ul className="model-ports">
                    {(['left', 'right'] as const).map((side) => {
                      const index = found.motors.findIndex((motor) => motor.drives === side);
                      const motor = found.motors[index];
                      const tag = side === 'left' ? 'L' : 'R';
                      return (
                        <li key={side} className={markClass(hubRow(tag))}>
                          <span className="model-tag-chip">{side === 'left' ? 'L' : 'R'}</span>
                          <span>
                            {words(side === 'left' ? 'model.leftWheel' : 'model.rightWheel', {
                              motor: motor
                                ? named(words, PART_NAMES, motor.label).toLowerCase()
                                : words('model.noMotor'),
                              turned:
                                found.drive.mirrored === side && motor
                                  ? words('model.turnedRound')
                                  : '',
                            })}
                          </span>
                          <Port
                            label={words(side === 'left' ? 'model.leftPort' : 'model.rightPort')}
                            value={picked[side]}
                            onChange={(port) => setPicked({ [side]: port }, tag)}
                            testId={`model-port-${side}`}
                          />
                          <HubMark row={hubRow(tag)} />
                          {isGuess(tag, guessed?.wheels) && <GuessMark tag={tag} />}
                          {driveMotor && (
                            <small
                              className="model-port-note"
                              data-testid={`model-drive-motor-${side}`}
                            >
                              {words('hubPorts.sizeUsed', {
                                kind: words(`robots.motor.${driveMotor}`),
                              })}
                            </small>
                          )}
                        </li>
                      );
                    })}
                    {otherMotors.map(({ motor, index }, n) => (
                      <li
                        key={`motor-${index}`}
                        className={markClass(hubRow(partTag(found, 'motors', index)))}
                      >
                        <span className="model-tag-chip">{partTag(found, 'motors', index)}</span>
                        <span>
                          {words('model.motorNamed', {
                            label: named(words, PART_NAMES, motor.label),
                            where: whereWords(words, motor.xMm, motor.yMm),
                          })}
                        </span>
                        <input
                          className="field-input model-motor-name"
                          value={picked.motors[n]?.name ?? ''}
                          onFocus={(event) => event.target.select()}
                          maxLength={ROBOT_NAME_MAX_LENGTH}
                          aria-label={words('model.nameOf', {
                            tag: partTag(found, 'motors', index),
                          })}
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
                          label={words('model.portOf', { tag: partTag(found, 'motors', index) })}
                          value={picked.motors[n]?.port ?? 'F'}
                          onChange={(port) =>
                            setPicked(
                              {
                                motors: picked.motors.map((each, k) =>
                                  k === n ? { ...each, port } : each,
                                ),
                              },
                              partTag(found, 'motors', index),
                            )
                          }
                          testId={`model-motor-port-${n}`}
                        />
                        <HubMark row={hubRow(partTag(found, 'motors', index))} />
                        {isGuess(partTag(found, 'motors', index), guessed?.motors[n]) && (
                          <GuessMark tag={partTag(found, 'motors', index)} />
                        )}
                      </li>
                    ))}
                    {found.sensors.map((sensor, index) => (
                      <li
                        key={`sensor-${index}`}
                        className={markClass(hubRow(partTag(found, 'sensors', index)))}
                      >
                        <span className="model-tag-chip">{partTag(found, 'sensors', index)}</span>
                        <span>
                          {words('model.sensorAt', {
                            label: named(words, PART_NAMES, sensor.label),
                            where: whereWords(words, sensor.xMm, sensor.yMm),
                            facing: words(FACING_WORDS[sensor.facing]),
                          })}
                        </span>
                        <Port
                          label={words('model.portOf', { tag: partTag(found, 'sensors', index) })}
                          value={picked.sensors[index] ?? 'F'}
                          onChange={(port) =>
                            setPicked(
                              {
                                sensors: picked.sensors.map((each, k) =>
                                  k === index ? port : each,
                                ),
                              },
                              partTag(found, 'sensors', index),
                            )
                          }
                          testId={`model-sensor-port-${index}`}
                        />
                        <HubMark row={hubRow(partTag(found, 'sensors', index))} />
                        {isGuess(partTag(found, 'sensors', index), guessed?.sensors[index]) && (
                          <GuessMark tag={partTag(found, 'sensors', index)} />
                        )}
                      </li>
                    ))}
                  </ul>
                  {hubRows && (
                    <p className="notice" data-testid="model-hub-note">
                      {words(hubRows.partial ? 'hubPorts.pickedNote' : 'hubPorts.usedNote')}
                    </p>
                  )}
                </>
              )}
            </section>

            {names.length > 0 && (
              <section className="calibrate-step" aria-labelledby="model-moving">
                <h3 id="model-moving">{words('model.moving')}</h3>
                <p className="field-hint">{words('model.movingText')}</p>
                {filled && clawPort && (
                  <p className="field-hint" data-testid="model-moving-filled">
                    {words('model.courseMoving', { port: clawPort })}
                  </p>
                )}
                <table className="model-changes model-moving" data-testid="model-moving">
                  <thead>
                    <tr>
                      <th>{words('model.submodel')}</th>
                      <th>{words('model.movedBy')}</th>
                      <th>{words('model.turnsAbout')}</th>
                      <th>{words('model.gearRatio')}</th>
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
                              aria-label={words('model.whatTurns', { name })}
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
                              <option value="">{words('model.nothing')}</option>
                              {PORTS.map((port) => (
                                <option key={port} value={port}>
                                  {words('model.motorN', { port })}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td>
                            <select
                              className="field-input"
                              aria-label={words('model.axisOf', { name })}
                              disabled={!setting}
                              value={setting?.axis ?? 'y'}
                              onChange={(event) =>
                                setPart(name, { axis: event.target.value as PartAxis })
                              }
                              data-testid={`model-moving-axis-${index}`}
                            >
                              <option value="x">{words('model.axisX')}</option>
                              <option value="y">{words('model.axisY')}</option>
                              <option value="z">{words('model.axisZ')}</option>
                            </select>
                          </td>
                          <td>
                            <input
                              className="field-input"
                              type="number"
                              step={0.1}
                              aria-label={words('model.ratioOf', { name })}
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
                    <span className="field-label">{words('model.tryIt', { deg: tryAngle })}</span>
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
              <h3 id="model-changes">{words('model.changes', { name: robot.name })}</h3>
              {changes.length === 0 ? (
                <p>{words('model.noChanges')}</p>
              ) : (
                <table className="model-changes" data-testid="model-changes">
                  <thead>
                    <tr>
                      <td />
                      <th scope="col">{words('model.now')}</th>
                      <th scope="col">{words('model.fromModel')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {changes.map((row) => (
                      <tr key={row.label}>
                        <th scope="row">
                          {CHANGE_LABELS[row.label] ? words(CHANGE_LABELS[row.label]!) : row.label}
                        </th>
                        <td>{changeValue(words, row.now)}</td>
                        <td>{changeValue(words, row.next)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
              <p className="field-hint">{words('model.stays')}</p>
            </section>
            <p className="field-hint model-credit" data-testid="model-credit">
              <Say
                k="model.credit"
                slots={{
                  library: (
                    <a href={LDRAW.site} target="_blank" rel="noopener">
                      LDraw Parts Library
                    </a>
                  ),
                  release: boxes.status === 'ready' ? boxes.table.release : 'LDraw.org',
                  credits: <Link href="/docs/credits">{words('model.credits')}</Link>,
                }}
              />
            </p>
            <p className="field-hint model-credit">{TRADEMARK_DISCLAIMER}</p>
            {/* In view all the way down the dialog: it is long, and this is what it is for. What
                keeps the button grey is said here too: the port it is about may be far away. */}
            <div className="button-row model-foot">
              {problems.length > 0 && (
                <ul className="notice notice-error" role="alert" data-testid="model-problems">
                  {problems.map((problem) => (
                    <li key={`${problem.field}-${problem.message}`}>{sayIt(problem.said)}</li>
                  ))}
                </ul>
              )}
              <button
                type="button"
                className="button button-primary"
                disabled={problems.length > 0 || hubStart !== null}
                title={hubStart !== null ? words('hubPorts.finishFirst') : undefined}
                onClick={() => {
                  onApply(next);
                  onClose();
                }}
                data-testid="model-apply"
              >
                {words('calibrate.use')}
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
