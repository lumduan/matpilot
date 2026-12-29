'use client';

import { useId, useState, type ReactNode } from 'react';
import { GitHubSettingsDialog } from '@/components/blocks/GitHubSettingsDialog';
import { FileLoadDialog } from '@/components/files/FileLoadDialog';
import { FileSaveDialog } from '@/components/files/FileSaveDialog';
import { Say } from '@/components/Say';
import { StudioBrand } from '@/components/StudioNav';
import { useGitHub } from '@/hooks/useGitHub';
import { useWords } from '@/hooks/useLocale';
import { useRobots } from '@/hooks/useRobots';
import { useSaid } from '@/hooks/useSaid';
import { ROBOT_FILES } from '@/lib/github/files';
import { PORTS, type PortName } from '@/lib/blocks/pybricks';
import { autoSpeed, robotMotion } from '@/lib/robots/motion';
import {
  DEFAULT_ROBOT_NAME,
  FACINGS,
  MOTOR_TYPES,
  ROBOT_NAME_MAX_LENGTH,
  SENSOR_TYPES,
  cleanRobotName,
  newRobot,
  newRobotId,
  robotProblems,
  serializeRobotFile,
  type Facing,
  type MotorType,
  type RobotProfile,
  type SensorType,
} from '@/lib/robots/profile';
import { MEASURES, type Measure, type MeasureSection } from '@/lib/robots/measures';
import { RULES_PROFILES, robotChecks } from '@/lib/robots/rules';
import {
  boxLength,
  boxWidth,
  footprint,
  overallHeight,
  turningRadius,
  runningGear,
  widthWithWheels,
} from '@/lib/robots/shape';
import { CalibrateDialog } from './CalibrateDialog';
import { MeasureHelp, type MeasureTopic } from './MeasureHelp';
import { ModelDialog } from './ModelDialog';
import { MeasurePicture } from './MeasurePicture';
import { NumberField } from './NumberField';
import { RobotDrawing } from './RobotDrawing';
import { DriveChoice, TracksFields, TracksNote } from './WheelsOrTracks';
import { WrongWayDialog } from './WrongWayDialog';
import { LanguageMenu } from '@/components/LanguageMenu';

const round = (value: number, places = 1) => {
  const factor = 10 ** places;
  return Math.round(value * factor) / factor;
};

/**
 * The Robots page (ADR 0016, step 7a): make and keep robot profiles, see each to scale with the
 * numbers that follow from it, and check it against a competition's rules. Every change is kept
 * in this browser at once.
 */
export function RobotsApp() {
  const words = useWords();
  const sayIt = useSaid();
  const library = useRobots();
  const robot = library.open;
  const [notice, setNotice] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const github = useGitHub();
  const [dialog, setDialog] = useState<{
    readonly name: 'save' | 'load' | 'github';
    /** The dialog to go back to when GitHub settings close. */
    readonly back: 'save' | 'load' | null;
  } | null>(null);
  const setUpGitHub = () =>
    setDialog((current) => ({
      name: 'github',
      back: current && current.name !== 'github' ? current.name : null,
    }));
  const closeDialog = () =>
    setDialog((current) =>
      current?.name === 'github' && current.back ? { name: current.back, back: null } : null,
    );

  const create = () => {
    library.save(newRobot(words('robots.newName', { n: library.robots.length + 1 })));
    setNotice(null);
  };
  /** The robot whose LEGO model window is open. */
  const [modelFor, setModelFor] = useState<string | null>(null);
  /** "From a LEGO model" on the empty page: a new robot, and the window that measures the model. */
  const createFromModel = () => {
    const fresh = newRobot(words('robots.newName', { n: library.robots.length + 1 }));
    library.save(fresh);
    setNotice(null);
    setModelFor(fresh.id);
  };
  /** "Try an example" on the empty page: MatPilot's claw robot, fetched from this site. */
  const [gettingExample, setGettingExample] = useState(false);
  const tryExample = async () => {
    setGettingExample(true);
    setNotice(null);
    try {
      await library.addExample();
      setNotice({ kind: 'ok', text: words('robots.exampleAdded') });
    } catch (error) {
      setNotice({
        kind: 'error',
        text: words('robots.exampleFailed', {
          error: error instanceof Error ? error.message : words('robots.unknownError'),
        }),
      });
    } finally {
      setGettingExample(false);
    }
  };

  return (
    <main className="robots-page">
      <header className="studio-bar">
        <StudioBrand current="robots" />
        <div className="studio-actions">
          <button
            type="button"
            className="button button-small button-file"
            onClick={() => setDialog({ name: 'load', back: null })}
            title={words('robots.loadTitle')}
            data-testid="robot-load"
          >
            {words('robots.load')}
          </button>
          <button
            type="button"
            className="button button-small button-file"
            disabled={!robot}
            onClick={() => setDialog({ name: 'save', back: null })}
            title={words('robots.saveTitle')}
            data-testid="robot-save"
          >
            {words('robots.save')}
          </button>
        </div>
        <LanguageMenu />
      </header>

      <div className="robots-body">
        <section className="robots-list" aria-label={words('robots.yours')}>
          <div className="robots-picker">
            {library.robots.length > 0 && (
              <label className="field robots-choice">
                <span className="field-label">{words('robots.robot')}</span>
                <select
                  className="field-input"
                  value={library.openId ?? ''}
                  onChange={(event) => {
                    library.setOpen(event.target.value);
                    setConfirmDelete(false);
                  }}
                  data-testid="robot-choice"
                >
                  {library.robots.map((each) => (
                    <option key={each.id} value={each.id}>
                      {each.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <div className="button-row">
              <button
                type="button"
                className="button button-small button-primary"
                onClick={create}
                data-testid="robot-new"
              >
                {words('robots.new')}
              </button>
              {robot && (
                <>
                  <button
                    type="button"
                    className="button button-small"
                    onClick={() =>
                      library.save({
                        ...robot,
                        id: newRobotId(),
                        name: words('robots.copyName', { name: robot.name }).slice(0, 40),
                      })
                    }
                    data-testid="robot-copy"
                  >
                    {words('robots.copy')}
                  </button>
                  {confirmDelete ? (
                    <span
                      className="robots-confirm"
                      role="group"
                      aria-label={words('robots.deleteAsk')}
                    >
                      {words('robots.deleteName', { name: robot.name })}
                      <button
                        type="button"
                        className="button button-small button-stop"
                        onClick={() => {
                          library.remove(robot.id);
                          setConfirmDelete(false);
                          setNotice({
                            kind: 'ok',
                            text: words('robots.deleted', { name: robot.name }),
                          });
                        }}
                        data-testid="robot-delete-yes"
                      >
                        {words('robots.delete')}
                      </button>
                      <button
                        type="button"
                        className="button button-small"
                        onClick={() => setConfirmDelete(false)}
                      >
                        {words('robots.keep')}
                      </button>
                    </span>
                  ) : (
                    <button
                      type="button"
                      className="button button-small"
                      onClick={() => setConfirmDelete(true)}
                      data-testid="robot-delete"
                    >
                      {words('robots.delete')}
                    </button>
                  )}
                </>
              )}
            </div>
          </div>
          {notice && (
            <p
              className={notice.kind === 'ok' ? 'notice notice-ok' : 'notice notice-error'}
              role={notice.kind === 'ok' ? 'status' : 'alert'}
              data-testid="robot-notice"
            >
              {notice.text}
            </p>
          )}
          {robot ? (
            <RobotForm key={robot.id} robot={robot} onChange={library.save} />
          ) : (
            <div className="robots-empty" data-testid="robots-empty">
              <h2>{words('robots.emptyTitle')}</h2>
              <p>{words('robots.emptyText')}</p>
              <div className="button-row">
                <button type="button" className="button button-primary" onClick={create}>
                  {words('robots.make')}
                </button>
                <button
                  type="button"
                  className="button"
                  onClick={createFromModel}
                  data-testid="robot-from-model"
                >
                  {words('robots.modelMake')}
                </button>
                <button
                  type="button"
                  className="button"
                  onClick={() => void tryExample()}
                  disabled={gettingExample}
                  data-testid="robot-example"
                >
                  {gettingExample ? words('robots.gettingExample') : words('robots.tryExample')}
                </button>
              </div>
              <p className="field-hint">
                <Say
                  k="robots.exampleHint"
                  slots={{ button: <strong>{words('robots.tryExample')}</strong> }}
                />
              </p>
            </div>
          )}
        </section>
        {robot && (
          <RobotFacts
            robot={robot}
            onChange={library.save}
            modelOpen={modelFor === robot.id}
            onModel={(open) => setModelFor(open ? robot.id : null)}
          />
        )}
      </div>
      {dialog?.name === 'save' && robot && (
        <FileSaveDialog
          title={words('robots.saveDialog')}
          kind={ROBOT_FILES}
          github={github}
          id={robot.id}
          name={robot.name}
          maxLength={ROBOT_NAME_MAX_LENGTH}
          clean={cleanRobotName}
          fallbackName={DEFAULT_ROBOT_NAME}
          onRename={(name) => name !== robot.name && library.save({ ...robot, name })}
          saveToComputer={(name) => Promise.resolve(library.exportFile({ ...robot, name }))}
          fileText={(name) => Promise.resolve(serializeRobotFile({ ...robot, name }))}
          onClose={closeDialog}
          onSetUpGitHub={setUpGitHub}
        />
      )}
      {dialog?.name === 'load' && (
        <FileLoadDialog
          title={words('robots.loadDialog')}
          kind={ROBOT_FILES}
          github={github}
          maxBytes={3_000_000}
          open={(text) => {
            const result = library.importFile(text);
            return Promise.resolve(
              result.ok
                ? { ok: true, id: result.robot.id, name: result.robot.name }
                : { ok: false, message: sayIt(result.said) },
            );
          }}
          onOpened={(message) => {
            setDialog(null);
            setConfirmDelete(false);
            setNotice({ kind: 'ok', text: message });
          }}
          onClose={closeDialog}
          onSetUpGitHub={setUpGitHub}
        />
      )}
      {dialog?.name === 'github' && <GitHubSettingsDialog github={github} onClose={closeDialog} />}
    </main>
  );
}

function Section({
  title,
  children,
  hint,
  help,
  picture,
  before,
  after,
}: {
  title: string;
  children: ReactNode;
  hint?: string;
  /** Above the boxes and their picture, and under them. */
  before?: ReactNode;
  after?: ReactNode;
  /** The robot with an arrow for each box. */
  picture?: ReactNode;
  /** How to measure what this section asks for: an "i" opens it. */
  help?: MeasureTopic;
}) {
  const words = useWords();
  const [open, setOpen] = useState(false);
  const panel = useId();
  return (
    <fieldset className="robot-section">
      <legend>
        {title}
        {help && (
          <button
            type="button"
            className="info-button"
            aria-expanded={open}
            aria-controls={panel}
            aria-label={words('robots.howToMeasureLabel', { what: title.toLowerCase() })}
            title={words('robots.howToMeasure')}
            onClick={() => setOpen(!open)}
            data-testid={`measure-info-${help}`}
          >
            i
          </button>
        )}
      </legend>
      {before}
      {hint && <p className="field-hint robot-section-hint">{hint}</p>}
      {help && open && (
        <div id={panel} className="robot-measure-help">
          <MeasureHelp topic={help} />
        </div>
      )}
      {picture ? (
        <div className="robot-measured">
          {picture}
          <div className="robot-fields">{children}</div>
        </div>
      ) : (
        <div className="robot-fields">{children}</div>
      )}
      {after}
    </fieldset>
  );
}

function PortSelect({
  label,
  value,
  onChange,
  problem,
  testId,
}: {
  label: string;
  value: PortName;
  onChange: (port: PortName) => void;
  problem?: string | undefined;
  testId?: string;
}) {
  const words = useWords();
  return (
    <label className="field robot-port">
      <span className="field-label">{label}</span>
      <select
        className="field-input"
        value={value}
        aria-invalid={problem ? true : undefined}
        onChange={(event) => onChange(event.target.value as PortName)}
        data-testid={testId}
      >
        {PORTS.map((port) => (
          <option key={port} value={port}>
            {words('robots.portN', { port })}
          </option>
        ))}
      </select>
      {problem && <span className="field-problem">{problem}</span>}
    </label>
  );
}

/** The robot's fields; every change is saved at once. */
function RobotForm({
  robot,
  onChange,
}: {
  robot: RobotProfile;
  onChange: (robot: RobotProfile) => void;
}) {
  const words = useWords();
  const sayIt = useSaid();
  const problems = robotProblems(robot);
  const problem = (field: string) => {
    const found = problems.find((each) => each.field === field);
    return found && sayIt(found.said);
  };
  const set = (next: Partial<RobotProfile>) => onChange({ ...robot, ...next });
  const auto = autoSpeed(robot);
  const req = (value: number | null) => value ?? 0;
  const mm = words('robots.unit.mm');
  const overWheels = widthWithWheels(robot.body.widthMm, runningGear(robot));
  /** The box being typed in, whose arrow the picture lights up; and which sensor's boxes. */
  const [active, setActive] = useState<Measure | null>(null);
  const [sensorAt, setSensorAt] = useState(0);
  const [wrongWay, setWrongWay] = useState(false);
  const activeIn = (measure: Measure) => (on: boolean) =>
    setActive((now) => (on ? measure : now === measure ? null : now));
  const picture = (section: MeasureSection) => (
    <MeasurePicture
      robot={robot}
      section={section}
      active={active}
      sensorIndex={Math.min(sensorAt, Math.max(0, robot.sensors.length - 1))}
    />
  );

  return (
    <form
      className="robot-form"
      onSubmit={(event) => event.preventDefault()}
      data-testid="robot-form"
    >
      <Section title={words('robots.name')} hint={words('robots.kept')}>
        <label className="field robot-name">
          <span className="field-label">{words('robots.name')}</span>
          <input
            className="field-input"
            value={robot.name}
            maxLength={40}
            onChange={(event) => set({ name: event.target.value })}
            aria-invalid={problem('name') ? true : undefined}
            data-testid="robot-name"
          />
          {problem('name') && <span className="field-problem">{problem('name')}</span>}
        </label>
      </Section>

      <Section
        title={words('robots.body')}
        hint={words('robots.bodyHint')}
        help={robot.tracks ? 'tracksBody' : 'body'}
        picture={picture('body')}
      >
        <NumberField
          label={words('robots.width')}
          unit={mm}
          value={robot.body.widthMm}
          onChange={(value) => set({ body: { ...robot.body, widthMm: req(value) } })}
          problem={problem('body.widthMm')}
          hint={
            robot.model && overWheels > robot.body.widthMm
              ? words('robots.widthModelHint', { mm: overWheels })
              : words(robot.tracks ? 'tracks.bodyWidthHint' : 'robots.widthHint')
          }
          testId="robot-width"
          mark={MEASURES.body.width}
          onActive={activeIn('width')}
        />
        <NumberField
          label={words('robots.length')}
          unit={mm}
          value={robot.body.lengthMm}
          onChange={(value) => set({ body: { ...robot.body, lengthMm: req(value) } })}
          problem={problem('body.lengthMm')}
          testId="robot-length"
          mark={MEASURES.body.length}
          onActive={activeIn('length')}
        />
        <NumberField
          label={words('robots.height')}
          unit={mm}
          value={robot.body.heightMm}
          onChange={(value) => set({ body: { ...robot.body, heightMm: req(value) } })}
          problem={problem('body.heightMm')}
          testId="robot-height"
          mark={MEASURES.body.height}
          onActive={activeIn('height')}
        />
        {/* On belts it is with theirs, below: the point the robot turns around. */}
        {!robot.tracks && (
          <NumberField
            label={words('robots.axle')}
            unit={mm}
            value={robot.body.axleFromBackMm}
            onChange={(value) => set({ body: { ...robot.body, axleFromBackMm: req(value) } })}
            problem={problem('body.axleFromBackMm')}
            hint={words('robots.axleHint')}
            testId="robot-axle"
            mark={MEASURES.body.axle}
            onActive={activeIn('axle')}
          />
        )}
      </Section>

      <Section
        title={words('tracks.section')}
        hint={words(robot.tracks ? 'tracks.hint' : 'robots.wheelsHint')}
        help={robot.tracks ? 'tracks' : 'wheels'}
        before={<DriveChoice robot={robot} onChange={onChange} />}
        picture={picture(robot.tracks ? 'tracks' : 'wheels')}
        after={
          robot.tracks && (
            <TracksNote
              robot={robot}
              tracks={robot.tracks}
              onChange={onChange}
              problems={problems.length > 0}
            />
          )
        }
      >
        {robot.tracks ? (
          <TracksFields
            robot={robot}
            tracks={robot.tracks}
            onChange={onChange}
            problem={problem}
            activeIn={activeIn}
          />
        ) : (
          <>
            <NumberField
              label={words('robots.wheelDiameter')}
              unit={mm}
              value={robot.wheels.diameterMm}
              step={0.1}
              onChange={(value) => set({ wheels: { ...robot.wheels, diameterMm: req(value) } })}
              problem={problem('wheels.diameterMm')}
              hint={words('robots.wheelDiameterHint')}
              testId="robot-wheel"
              mark={MEASURES.wheels.diameter}
              onActive={activeIn('diameter')}
            />
            <NumberField
              label={words('robots.wheelWidth')}
              unit={mm}
              value={robot.wheels.widthMm}
              onChange={(value) => set({ wheels: { ...robot.wheels, widthMm: req(value) } })}
              problem={problem('wheels.widthMm')}
              testId="robot-wheel-width"
              mark={MEASURES.wheels.wheelWidth}
              onActive={activeIn('wheelWidth')}
            />
            <NumberField
              label={words('robots.track')}
              unit={mm}
              value={robot.wheels.trackMm}
              step={0.1}
              onChange={(value) => set({ wheels: { ...robot.wheels, trackMm: req(value) } })}
              problem={problem('wheels.trackMm')}
              hint={words('robots.trackHint')}
              testId="robot-track"
              mark={MEASURES.wheels.track}
              onActive={activeIn('track')}
            />
          </>
        )}
      </Section>

      <Section
        title={words(robot.tracks ? 'tracks.motors' : 'robots.driveMotors')}
        hint={words('robots.driveMotorsHint')}
      >
        <PortSelect
          label={words(robot.tracks ? 'tracks.leftBelt' : 'robots.leftWheel')}
          value={robot.drive.left}
          onChange={(left) => {
            // The other wheel's port: the two change places, so nothing is wrong in between.
            const right = left === robot.drive.right ? robot.drive.left : robot.drive.right;
            set({ drive: { ...robot.drive, left, right } });
          }}
          problem={problem('drive.left')}
          testId="robot-left-port"
        />
        <PortSelect
          label={words(robot.tracks ? 'tracks.rightBelt' : 'robots.rightWheel')}
          value={robot.drive.right}
          onChange={(right) => {
            const left = right === robot.drive.left ? robot.drive.right : robot.drive.left;
            set({ drive: { ...robot.drive, left, right } });
          }}
          problem={problem('drive.right')}
          testId="robot-right-port"
        />
        <label className="field robot-motor-type">
          <span className="field-label">{words('robots.motorType')}</span>
          <select
            className="field-input"
            value={robot.drive.motor}
            onChange={(event) =>
              set({ drive: { ...robot.drive, motor: event.target.value as MotorType } })
            }
            data-testid="robot-motor-type"
          >
            {MOTOR_TYPES.map((each) => (
              <option key={each.value} value={each.value}>
                {words(`robots.motor.${each.value}`)}
              </option>
            ))}
          </select>
        </label>
        <fieldset className="field robot-mirrored">
          <legend className="field-label">{words('robots.mirrored')}</legend>
          {(['left', 'right'] as const).map((side) => (
            <label key={side} className="field-check">
              <input
                type="radio"
                name={`mirrored-${robot.id}`}
                checked={robot.drive.mirrored === side}
                onChange={() => set({ drive: { ...robot.drive, mirrored: side } })}
              />
              <span>{words(`robots.mirrored.${side}`)}</span>
            </label>
          ))}
          <span className="field-hint">{words('robots.mirroredHint')}</span>
        </fieldset>
        <button
          type="button"
          className="button way-open"
          onClick={() => setWrongWay(true)}
          data-testid="robot-wrong-way"
        >
          {words('robots.wrongWay')}
        </button>
        {wrongWay && (
          <WrongWayDialog robot={robot} onApply={onChange} onClose={() => setWrongWay(false)} />
        )}
      </Section>

      <Section title={words('robots.otherMotors')} hint={words('robots.otherMotorsHint')}>
        {robot.motors.map((motor, index) => (
          <div key={index} className="robot-row" data-testid="robot-motor-row">
            <PortSelect
              label={words('robots.port')}
              value={motor.port}
              onChange={(port) =>
                set({
                  motors: robot.motors.map((each, i) => (i === index ? { ...each, port } : each)),
                })
              }
              problem={problem(`motors.${index}.port`)}
            />
            <label className="field">
              <span className="field-label">{words('robots.name')}</span>
              <input
                className="field-input"
                value={motor.name}
                maxLength={40}
                onChange={(event) =>
                  set({
                    motors: robot.motors.map((each, i) =>
                      i === index ? { ...each, name: event.target.value } : each,
                    ),
                  })
                }
                aria-invalid={problem(`motors.${index}.name`) ? true : undefined}
              />
              {problem(`motors.${index}.name`) && (
                <span className="field-problem">{problem(`motors.${index}.name`)}</span>
              )}
            </label>
            <button
              type="button"
              className="button button-small robot-remove"
              onClick={() => set({ motors: robot.motors.filter((_, i) => i !== index) })}
            >
              {words('robots.remove')}
            </button>
          </div>
        ))}
        <button
          type="button"
          className="button button-small"
          onClick={() =>
            set({
              motors: [
                ...robot.motors,
                {
                  port: freePort(robot),
                  name: words('robots.newMotor', { n: robot.motors.length + 1 }),
                },
              ],
            })
          }
          disabled={robot.motors.length + robot.sensors.length + 2 >= PORTS.length}
          data-testid="robot-add-motor"
        >
          {words('robots.addMotor')}
        </button>
      </Section>

      <Section
        title={words('robots.sensors')}
        hint={words(robot.tracks ? 'tracks.sensorsHint' : 'robots.sensorsHint')}
        picture={robot.sensors.length > 0 && picture('sensors')}
      >
        {robot.sensors.map((sensor, index) => {
          const change = (next: Partial<typeof sensor>) =>
            set({
              sensors: robot.sensors.map((each, i) => (i === index ? { ...each, ...next } : each)),
            });
          return (
            <div
              key={index}
              className="robot-row robot-sensor-row"
              data-testid="robot-sensor-row"
              onFocus={() => setSensorAt(index)}
            >
              <label className="field">
                <span className="field-label">{words('robots.sensor')}</span>
                <select
                  className="field-input"
                  value={sensor.type}
                  onChange={(event) => {
                    const type = event.target.value as SensorType;
                    change({ type, facing: type === 'color' ? 'down' : 'forward' });
                  }}
                >
                  {SENSOR_TYPES.map((each) => (
                    <option key={each.value} value={each.value}>
                      {words(`robots.sensor.${each.value}`)}
                    </option>
                  ))}
                </select>
              </label>
              <PortSelect
                label={words('robots.port')}
                value={sensor.port}
                onChange={(port) => change({ port })}
                problem={problem(`sensors.${index}.port`)}
              />
              <NumberField
                label={words('robots.ahead')}
                unit={mm}
                value={sensor.xMm}
                onChange={(value) => change({ xMm: req(value) })}
                problem={problem(`sensors.${index}.xMm`)}
                mark={MEASURES.sensors.ahead}
                onActive={activeIn('ahead')}
              />
              <NumberField
                label={words('robots.left')}
                unit={mm}
                value={sensor.yMm}
                onChange={(value) => change({ yMm: req(value) })}
                problem={problem(`sensors.${index}.yMm`)}
                mark={MEASURES.sensors.left}
                onActive={activeIn('left')}
              />
              <label className="field">
                <span className="field-label">{words('robots.looks')}</span>
                <select
                  className="field-input"
                  value={sensor.facing}
                  onChange={(event) => change({ facing: event.target.value as Facing })}
                >
                  {FACINGS.map((facing) => (
                    <option key={facing} value={facing}>
                      {words(`robots.facing.${facing}`)}
                    </option>
                  ))}
                </select>
              </label>
              <button
                type="button"
                className="button button-small robot-remove"
                onClick={() => set({ sensors: robot.sensors.filter((_, i) => i !== index) })}
              >
                {words('robots.remove')}
              </button>
            </div>
          );
        })}
        <button
          type="button"
          className="button button-small"
          onClick={() =>
            set({
              sensors: [
                ...robot.sensors,
                {
                  type: 'color',
                  port: freePort(robot),
                  xMm: Math.round(robot.body.lengthMm - robot.body.axleFromBackMm - 20),
                  yMm: 0,
                  facing: 'down',
                },
              ],
            })
          }
          disabled={robot.motors.length + robot.sensors.length + 2 >= PORTS.length}
          data-testid="robot-add-sensor"
        >
          {words('robots.addSensor')}
        </button>
      </Section>

      <Section title={words('robots.speed')}>
        <fieldset className="field robot-speed-mode">
          <legend className="visually-hidden">{words('robots.speedFrom')}</legend>
          <label className="field-check">
            <input
              type="radio"
              name={`speed-${robot.id}`}
              checked={robot.speed.mode === 'auto'}
              onChange={() => set({ speed: { mode: 'auto' } })}
              data-testid="robot-speed-auto"
            />
            <span>{words('robots.speedAuto')}</span>
          </label>
          <label className="field-check">
            <input
              type="radio"
              name={`speed-${robot.id}`}
              checked={robot.speed.mode === 'set'}
              onChange={() =>
                set({
                  speed: {
                    mode: 'set',
                    straightMmS: round(auto.straightMmS, 0),
                    straightAccelerationMmS2: round(auto.straightAccelerationMmS2, 0),
                    turnRateDegS: round(auto.turnRateDegS, 0),
                    turnAccelerationDegS2: round(auto.turnAccelerationDegS2, 0),
                  },
                })
              }
              data-testid="robot-speed-set"
            />
            <span>{words('robots.speedSet')}</span>
          </label>
        </fieldset>
        {robot.speed.mode === 'set' ? (
          <>
            <NumberField
              label={words('robots.straightSpeed')}
              unit={words('robots.unit.mmS')}
              value={robot.speed.straightMmS}
              onChange={(value) =>
                robot.speed.mode === 'set' &&
                set({ speed: { ...robot.speed, straightMmS: req(value) } })
              }
              problem={problem('speed.straightMmS')}
              testId="robot-speed-straight"
            />
            <NumberField
              label={words('robots.straightAccel')}
              unit={words('robots.unit.mmS2')}
              value={robot.speed.straightAccelerationMmS2}
              onChange={(value) =>
                robot.speed.mode === 'set' &&
                set({ speed: { ...robot.speed, straightAccelerationMmS2: req(value) } })
              }
              problem={problem('speed.straightAccelerationMmS2')}
            />
            <NumberField
              label={words('robots.turnRate')}
              unit={words('robots.unit.degS')}
              value={robot.speed.turnRateDegS}
              onChange={(value) =>
                robot.speed.mode === 'set' &&
                set({ speed: { ...robot.speed, turnRateDegS: req(value) } })
              }
              problem={problem('speed.turnRateDegS')}
            />
            <NumberField
              label={words('robots.turnAccel')}
              unit={words('robots.unit.degS2')}
              value={robot.speed.turnAccelerationDegS2}
              onChange={(value) =>
                robot.speed.mode === 'set' &&
                set({ speed: { ...robot.speed, turnAccelerationDegS2: req(value) } })
              }
              problem={problem('speed.turnAccelerationDegS2')}
            />
          </>
        ) : (
          <p className="robot-auto-speed" data-testid="robot-auto-speed">
            {words('robots.autoSpeed', {
              straight: round(auto.straightMmS, 0),
              straightAccel: round(auto.straightAccelerationMmS2, 0),
              turn: round(auto.turnRateDegS, 0),
              turnAccel: round(auto.turnAccelerationDegS2, 0),
            })}
          </p>
        )}
      </Section>

      <Section title={words('robots.more')} hint={words('robots.moreHint')}>
        <NumberField
          label={words('robots.mass')}
          unit={words('robots.unit.g')}
          value={robot.massG}
          optional
          onChange={(massG) => set({ massG })}
          problem={problem('massG')}
          testId="robot-mass"
        />
        <NumberField
          label={words('robots.driftMetre')}
          unit={mm}
          value={robot.drift.perMetreMm}
          optional
          onChange={(perMetreMm) => set({ drift: { ...robot.drift, perMetreMm } })}
          problem={problem('drift.perMetreMm')}
          hint={words('robots.driftMetreHint', { button: words('robots.floorButton') })}
        />
        <NumberField
          label={words('robots.drift90')}
          unit={words('robots.unit.deg')}
          value={robot.drift.per90Deg}
          step={0.1}
          optional
          onChange={(per90Deg) => set({ drift: { ...robot.drift, per90Deg } })}
          problem={problem('drift.per90Deg')}
        />
        <label className="field robot-notes">
          <span className="field-label">{words('robots.notes')}</span>
          <textarea
            className="field-input"
            rows={2}
            maxLength={2000}
            value={robot.notes}
            onChange={(event) => set({ notes: event.target.value })}
          />
        </label>
      </Section>
    </form>
  );
}

/** The first port no motor or sensor uses. */
function freePort(robot: RobotProfile): PortName {
  const used = new Set<PortName>([
    robot.drive.left,
    robot.drive.right,
    ...robot.motors.map((motor) => motor.port),
    ...robot.sensors.map((sensor) => sensor.port),
  ]);
  return PORTS.find((port) => !used.has(port)) ?? 'F';
}

/** The drawing, the numbers that follow from the robot, and the rules checks. */
function RobotFacts({
  robot,
  onChange,
  modelOpen,
  onModel,
}: {
  robot: RobotProfile;
  onChange: (robot: RobotProfile) => void;
  /** Whether the window that makes the robot from its LEGO model is open. */
  modelOpen: boolean;
  onModel: (open: boolean) => void;
}) {
  const words = useWords();
  const sayIt = useSaid();
  const [rulesId, setRulesId] = useState<string>(RULES_PROFILES[0]!.id);
  const [calibrating, setCalibrating] = useState(false);
  const [heading, setHeading] = useState(0);
  const rules = RULES_PROFILES.find((each) => each.id === rulesId) ?? null;
  const motion = robotMotion(robot);
  const box = footprint(robot);
  const problems = robotProblems(robot);
  const checks = rules ? robotChecks(robot, rules, heading) : [];
  const speeds = {
    straight: round(motion.straightMmS, 0),
    turn: round(motion.turnRateDegS, 0),
  };
  return (
    <section className="robots-facts" aria-label={words('robots.facts')}>
      <RobotDrawing robot={robot} />
      {problems.length > 0 && (
        <p className="notice notice-warn" data-testid="robot-problems">
          {problems.length === 1
            ? words('robots.problemOne')
            : words('robots.problemMany', { n: problems.length })}
        </p>
      )}
      <dl className="robot-numbers" data-testid="robot-numbers">
        <dt>{words('robots.footprint')}</dt>
        <dd>
          {words('robots.footprintValue', {
            width: round(boxWidth(box)),
            length: round(boxLength(box)),
            height: round(overallHeight(robot)),
          })}
        </dd>
        <dt>{words('robots.roomToTurn')}</dt>
        <dd data-testid="robot-turning">
          {words('robots.roomValue', { r: round(turningRadius(robot)) })}
        </dd>
        <dt>{words('robots.wheelTurn')}</dt>
        <dd>{words('robots.wheelTurnValue', { mm: round(Math.PI * robot.wheels.diameterMm) })}</dd>
        <dt>{words('robots.motorDegree')}</dt>
        <dd>{words('check.mm', { n: round(motion.mmPerMotorDegree, 3) })}</dd>
        <dt>{words('robots.topSpeed')}</dt>
        <dd data-testid="robot-top-speed">
          {words('robots.topSpeedValue', {
            straight: round(motion.topStraightMmS, 0),
            turn: round(motion.topTurnRateDegS, 0),
          })}
        </dd>
        <dt>{words('robots.drivesAt')}</dt>
        <dd>
          {motion.source === 'auto'
            ? words('robots.drivesAuto', speeds)
            : words('robots.drivesSet', speeds)}
        </dd>
      </dl>

      <section className="robot-calibrate" aria-labelledby="robot-model-title">
        <h2 id="robot-model-title">{words('robots.modelTitle')}</h2>
        <p className="muted" data-testid="robot-model-status">
          {robot.model
            ? words('robots.modelMade', { file: robot.model.fileName })
            : words(robot.tracks ? 'tracks.modelNone' : 'robots.modelNone')}
        </p>
        <button
          type="button"
          className="button"
          onClick={() => onModel(true)}
          data-testid="robot-model"
        >
          {robot.model ? words('robots.modelOpen') : words('robots.modelMake')}
        </button>
      </section>
      {modelOpen && <ModelDialog robot={robot} onApply={onChange} onClose={() => onModel(false)} />}

      <section className="robot-calibrate" aria-labelledby="robot-calibrate-title">
        <h2 id="robot-calibrate-title">{words('robots.floorTitle')}</h2>
        <p className="muted">{words(robot.tracks ? 'tracks.floorText' : 'robots.floorText')}</p>
        <button
          type="button"
          className="button"
          disabled={problems.length > 0}
          onClick={() => setCalibrating(true)}
          data-testid="robot-calibrate"
        >
          {words('robots.floorButton')}
        </button>
      </section>
      {calibrating && (
        <CalibrateDialog robot={robot} onApply={onChange} onClose={() => setCalibrating(false)} />
      )}

      <div className="robot-rules">
        <label className="field">
          <span className="field-label">{words('robots.checkAgainst')}</span>
          <select
            className="field-input"
            value={rulesId}
            onChange={(event) => setRulesId(event.target.value)}
            data-testid="robot-rules"
          >
            {RULES_PROFILES.map((each) => (
              <option key={each.id} value={each.id}>
                {each.name}
              </option>
            ))}
            <option value="">{words('robots.noRules')}</option>
          </select>
        </label>
        {rules?.startAreaMm !== null && rules && (
          <label className="field robot-heading">
            <span className="field-label">{words('robots.turnedInStart', { deg: heading })}</span>
            <input
              type="range"
              min={0}
              max={90}
              step={5}
              value={heading}
              onChange={(event) => setHeading(Number(event.target.value))}
              data-testid="robot-heading"
            />
          </label>
        )}
        {rules && (
          <ul className="robot-checks" data-testid="robot-checks">
            {checks.map((check) => (
              <li key={check.id} data-ok={check.ok === null ? 'unknown' : String(check.ok)}>
                <span className="robot-check-mark" aria-hidden="true">
                  {check.ok === null ? '?' : check.ok ? '✓' : '✗'}
                </span>
                <span>
                  <strong>{sayIt(check.label)}</strong>
                  <span className="visually-hidden">
                    {check.ok === null
                      ? words('robots.checkUnknown')
                      : check.ok
                        ? words('robots.checkYes')
                        : words('robots.checkNo')}
                  </span>
                  <br />
                  <span className="muted">{sayIt(check.detail)}</span>
                </span>
              </li>
            ))}
          </ul>
        )}
        {rules && (
          <details className="robot-rule-quotes">
            <summary>{words('robots.whereFrom')}</summary>
            <ul>
              {rules.quotes.map((quote) => (
                <li key={quote.rule}>
                  <Say
                    k="robots.ruleQuote"
                    slots={{
                      rule: quote.rule,
                      page: quote.page,
                      // The rule book's own words, in English in every language.
                      text: <span lang="en">{quote.text}</span>,
                    }}
                  />
                </li>
              ))}
            </ul>
            <p className="muted">{words(rules.note)}</p>
          </details>
        )}
      </div>
    </section>
  );
}
