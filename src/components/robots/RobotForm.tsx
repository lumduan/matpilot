'use client';

import { Fragment, useId, useState, type CSSProperties, type ReactNode } from 'react';
import { selectWhole } from '@/components/select-whole';
import { useToMeasure } from '@/hooks/useToMeasure';
import { useWords } from '@/hooks/useLocale';
import { useSaid } from '@/hooks/useSaid';
import { PORTS, type PortName } from '@/lib/blocks/pybricks';
import type { WordKey } from '@/lib/i18n/words';
import { MEASURES, type Measure, type RobotMeasure } from '@/lib/robots/measures';
import { autoSpeed } from '@/lib/robots/motion';
import {
  FACINGS,
  MOTOR_TYPES,
  SENSOR_TYPES,
  robotProblems,
  type Facing,
  type SensorType,
  type RobotProfile,
  type RobotSensor,
} from '@/lib/robots/profile';
import { widthWithWheels } from '@/lib/robots/shape';
import { PanelFold, PanelTile, PanelTool } from '../mats/panel-parts';
import {
  PanelLines,
  PanelPicture,
  type PanelPictureName,
  type PictureName,
} from '../mats/panel-pictures';
import { MeasureCard, MeasureCards } from './MeasureCard';
import { MeasureHelp } from './MeasureHelp';
import { NumberField } from './NumberField';
import { WrongWayDialog } from './WrongWayDialog';
import { MOTOR_PICTURES, SENSOR_PICTURES } from './part-pictures';
import { ROBOT_COLOURS } from './robot-colours';
import {
  DriftScene,
  MeasureScene,
  TurnScene,
  WeighScene,
  WheelPortScene,
} from './measure-pictures';

/** The page's tabs, each with its picture and its colour. */
export const ROBOT_TABS = [
  { value: 'body', picture: 'robotCorner', word: 'robots.body', fields: ['body.'] },
  { value: 'wheels', picture: 'wheel', word: 'robots.wheels', fields: ['wheels.'] },
  {
    value: 'motors',
    picture: 'motorLarge',
    word: 'robots.tab.motors',
    fields: ['drive.', 'motors.'],
  },
  { value: 'sensors', picture: 'colour', word: 'robots.sensors', fields: ['sensors.'] },
  {
    value: 'more',
    picture: 'speed',
    word: 'robots.tab.more',
    fields: ['speed.', 'massG', 'drift.'],
  },
] as const satisfies readonly {
  value: string;
  picture: PictureName;
  word: WordKey;
  fields: readonly string[];
}[];
export type RobotTab = (typeof ROBOT_TABS)[number]['value'];

const FACING_PICTURES: Readonly<Record<Facing, PanelPictureName>> = {
  down: 'floor',
  forward: 'up',
  backward: 'down',
  left: 'left',
  right: 'right',
  up: 'sky',
};

/** A picture to press that opens the device's own list, laid unseen over the whole of it. */
function Pick<Value extends string>({
  label,
  value,
  options,
  onChange,
  problem,
  className = '',
  testId,
  children,
}: {
  label: string;
  value: Value;
  options: readonly { readonly value: Value; readonly word: string }[];
  onChange: (value: Value) => void;
  problem?: string | undefined;
  className?: string;
  testId?: string;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <div className={`robot-pick ${className}`.trim()}>
      <div className="robot-pick-face">
        <select
          value={value}
          aria-label={label}
          aria-invalid={problem ? true : undefined}
          aria-describedby={problem ? id : undefined}
          onChange={(event) => onChange(event.target.value as Value)}
          data-testid={testId}
        >
          {options.map((each) => (
            <option key={each.value} value={each.value}>
              {each.word}
            </option>
          ))}
        </select>
        <span className="robot-pick-ring" />
        {children}
      </div>
      {problem && (
        <span className="field-problem" id={id}>
          {problem}
        </span>
      )}
    </div>
  );
}

/** A port of the hub: its letter in a square, as it is printed beside the hole. */
function PortPick({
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
    <Pick
      label={label}
      value={value}
      options={PORTS.map((port) => ({ value: port, word: words('robots.portN', { port }) }))}
      onChange={onChange}
      problem={problem}
      className="robot-port-pick"
      {...(testId ? { testId } : {})}
    >
      <span className="robot-port-badge" aria-hidden="true">
        {value}
      </span>
      <span className="robot-pick-mark">
        <PanelLines name="down" />
      </span>
    </Pick>
  );
}

/** A title with its picture, over a group of its own colour. */
function Group({
  picture,
  colour,
  title,
  children,
}: {
  picture: PictureName;
  colour: string;
  title: string;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <section className="robot-group" aria-labelledby={id}>
      <h3 id={id}>
        <PanelPicture name={picture} colour={colour} size={32} />
        {title}
      </h3>
      {children}
    </section>
  );
}

/** The robot's fields, by tab; every change is saved at once. */
export function RobotForm({
  robot,
  onChange,
  tab,
  onTab,
  onActive,
  sensorAt,
  onSensor,
}: {
  robot: RobotProfile;
  onChange: (robot: RobotProfile) => void;
  tab: RobotTab;
  onTab: (tab: RobotTab) => void;
  /** The box that is open, whose length the drawing lights up. */
  onActive: (measure: Measure, on: boolean) => void;
  /** Which sensor is open. */
  sensorAt: number;
  onSensor: (index: number) => void;
}) {
  const words = useWords();
  const sayIt = useSaid();
  const panel = useId();
  const info = useId();
  const [help, setHelp] = useState(false);
  const [wrongWay, setWrongWay] = useState(false);
  const [mirrorOpen, setMirrorOpen] = useState(false);
  const { left, setDone } = useToMeasure(robot.id);
  const problems = robotProblems(robot);
  const problem = (field: string) => {
    const found = problems.find((each) => each.field === field);
    return found && sayIt(found.said);
  };
  const set = (next: Partial<RobotProfile>) => onChange({ ...robot, ...next });
  const auto = autoSpeed(robot);
  const req = (value: number | null) => value ?? 0;
  const mm = words('robots.unit.mm');
  const overWheels = widthWithWheels(robot.body.widthMm, robot.wheels);
  const full = robot.motors.length + robot.sensors.length + 2 >= PORTS.length;
  const leftIn = (measures: readonly RobotMeasure[]) =>
    left?.filter((each) => measures.includes(each)).length ?? 0;
  const measuresOf = (each: RobotTab): readonly RobotMeasure[] =>
    each === 'body' || each === 'wheels' ? MEASURES[each] : [];
  /** Where a tab's row begins: with its first length still to measure. */
  const firstLeft = (measures: readonly RobotMeasure[]) => {
    const at = measures.findIndex((each) => left?.includes(each));
    return at < 0 ? null : at;
  };
  const open = ROBOT_TABS.find((each) => each.value === tab)!;
  const next = ROBOT_TABS[ROBOT_TABS.indexOf(open) + 1];

  /** A length of the body or the wheels, with its card's place in the row. */
  const length = (
    measure: RobotMeasure,
    {
      value,
      field,
      word,
      title,
      testId,
      save,
      step,
      hint,
    }: {
      value: number;
      field: string;
      word: WordKey;
      title: WordKey;
      testId: string;
      save: (value: number) => Partial<RobotProfile>;
      step?: number;
      hint?: string | undefined;
    },
    turn: { myTurn: boolean; onTurnOver: () => void },
  ) => (
    <MeasureCard
      key={measure}
      picture={<MeasureScene measure={measure} />}
      title={words(title)}
      testId={`measure-card-${measure}`}
      {...(left && {
        mark: {
          word: words(word),
          done: !left.includes(measure),
          onDone: (done: boolean) => setDone([measure], done),
        },
      })}
      {...turn}
    >
      <NumberField
        label={words(word)}
        unit={mm}
        value={value}
        {...(step ? { step } : {})}
        onChange={(typed) => {
          const change = save(req(typed));
          set(change);
          // A number on its way ("1", "12") is not measured yet.
          if (!robotProblems({ ...robot, ...change }).some((each) => each.field === field)) {
            setDone([measure]);
          }
        }}
        problem={problem(field)}
        {...(hint ? { hint } : {})}
        testId={testId}
        onActive={(on) => onActive(measure, on)}
      />
    </MeasureCard>
  );

  const addSensor = (type: SensorType) => {
    onSensor(robot.sensors.length);
    set({
      sensors: [
        ...robot.sensors,
        {
          type,
          port: freePort(robot),
          xMm: Math.round(robot.body.lengthMm - robot.body.axleFromBackMm - 20),
          yMm: 0,
          facing: type === 'color' ? 'down' : 'forward',
        },
      ],
    });
  };

  const panels: Readonly<Record<RobotTab, () => ReactNode>> = {
    body: () => (
      <MeasureCards
        count={4}
        first={firstLeft(MEASURES.body)}
        cards={(turn) => [
          length(
            'width',
            {
              value: robot.body.widthMm,
              field: 'body.widthMm',
              word: 'robots.card.width',
              title: 'robots.widthHint',
              testId: 'robot-width',
              save: (widthMm) => ({ body: { ...robot.body, widthMm } }),
              hint:
                robot.model && overWheels > robot.body.widthMm
                  ? words('robots.widthModelHint', { mm: overWheels })
                  : undefined,
            },
            turn(0),
          ),
          length(
            'length',
            {
              value: robot.body.lengthMm,
              field: 'body.lengthMm',
              word: 'robots.card.length',
              title: 'robots.length',
              testId: 'robot-length',
              save: (lengthMm) => ({ body: { ...robot.body, lengthMm } }),
            },
            turn(1),
          ),
          length(
            'height',
            {
              value: robot.body.heightMm,
              field: 'body.heightMm',
              word: 'robots.height',
              title: 'robots.help.step.height',
              testId: 'robot-height',
              save: (heightMm) => ({ body: { ...robot.body, heightMm } }),
            },
            turn(2),
          ),
          length(
            'axle',
            {
              value: robot.body.axleFromBackMm,
              field: 'body.axleFromBackMm',
              word: 'robots.card.axle',
              title: 'robots.axleHint',
              testId: 'robot-axle',
              save: (axleFromBackMm) => ({ body: { ...robot.body, axleFromBackMm } }),
            },
            turn(3),
          ),
        ]}
      />
    ),
    wheels: () => (
      <MeasureCards
        count={3}
        first={firstLeft(MEASURES.wheels)}
        cards={(turn) => [
          length(
            'diameter',
            {
              value: robot.wheels.diameterMm,
              field: 'wheels.diameterMm',
              word: 'robots.wheelDiameter',
              title: 'robots.wheelDiameterHint',
              testId: 'robot-wheel',
              step: 0.1,
              save: (diameterMm) => ({ wheels: { ...robot.wheels, diameterMm } }),
            },
            turn(0),
          ),
          length(
            'wheelWidth',
            {
              value: robot.wheels.widthMm,
              field: 'wheels.widthMm',
              word: 'robots.wheelWidth',
              title: 'robots.help.step.width',
              testId: 'robot-wheel-width',
              save: (widthMm) => ({ wheels: { ...robot.wheels, widthMm } }),
            },
            turn(1),
          ),
          length(
            'track',
            {
              value: robot.wheels.trackMm,
              field: 'wheels.trackMm',
              word: 'robots.track',
              title: 'robots.trackHint',
              testId: 'robot-track',
              step: 0.1,
              save: (trackMm) => ({ wheels: { ...robot.wheels, trackMm } }),
            },
            turn(2),
          ),
        ]}
      />
    ),
    motors: () => (
      <>
        <div className="measure-cards" data-cards={2}>
          {(['left', 'right'] as const).map((side) => (
            <WheelPort
              key={side}
              side={side}
              port={robot.drive[side]}
              problem={problem(`drive.${side}`)}
              onChange={(port) => {
                // The other wheel's port: the two change places, so nothing is wrong in between.
                const other = side === 'left' ? 'right' : 'left';
                const swap = port === robot.drive[other] ? robot.drive[side] : robot.drive[other];
                set({ drive: { ...robot.drive, [side]: port, [other]: swap } });
              }}
            />
          ))}
        </div>
        <Group picture="motorLarge" colour={ROBOT_COLOURS.motors} title={words('robots.motorType')}>
          <div
            className="panel-tiles"
            role="group"
            aria-label={words('robots.motorType')}
            data-testid="robot-motor-type"
          >
            {MOTOR_TYPES.map((each) => (
              <PanelTile
                key={each.value}
                picture={MOTOR_PICTURES[each.value]}
                size={60}
                colour={ROBOT_COLOURS.motors}
                word={words(`robots.motorSize.${each.value}`)}
                title={words(`robots.motor.${each.value}`)}
                pressed={robot.drive.motor === each.value}
                onPress={() => set({ drive: { ...robot.drive, motor: each.value } })}
                testId={`robot-motor-type-${each.value}`}
              />
            ))}
          </div>
        </Group>
        <Group picture="claw" colour={ROBOT_COLOURS.parts} title={words('robots.otherMotors')}>
          {robot.motors.map((motor, index) => {
            const change = (now: Partial<typeof motor>) =>
              set({
                motors: robot.motors.map((each, i) => (i === index ? { ...each, ...now } : each)),
              });
            return (
              <div key={index} className="robot-part" data-testid="robot-motor-row">
                <PanelPicture name="motorMedium" colour={ROBOT_COLOURS.parts} size={44} />
                <div className="robot-part-name">
                  <input
                    className="panel-name"
                    value={motor.name}
                    maxLength={40}
                    aria-label={words('robots.name')}
                    onFocus={(event) => selectWhole(event.target)}
                    onChange={(event) => change({ name: event.target.value })}
                    aria-invalid={problem(`motors.${index}.name`) ? true : undefined}
                  />
                  {problem(`motors.${index}.name`) && (
                    <span className="field-problem">{problem(`motors.${index}.name`)}</span>
                  )}
                </div>
                <PortPick
                  label={words('robots.port')}
                  value={motor.port}
                  onChange={(port) => change({ port })}
                  problem={problem(`motors.${index}.port`)}
                />
                <PanelTool
                  picture="bin"
                  label={words('robots.remove')}
                  onPress={() => set({ motors: robot.motors.filter((_, i) => i !== index) })}
                  testId={`robot-motor-remove-${index}`}
                />
              </div>
            );
          })}
          <button
            type="button"
            className="robot-add"
            style={{ '--tone': ROBOT_COLOURS.parts } as CSSProperties}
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
            disabled={full}
            title={full ? words('robots.portsFull') : undefined}
            data-testid="robot-add-motor"
          >
            <PanelLines name="plus" /> {words('robots.addMotor')}
          </button>
        </Group>
        <div className="robot-group">
          <div
            className="robot-action-card"
            style={{ '--tone': ROBOT_COLOURS.motors } as CSSProperties}
          >
            <button
              type="button"
              className="robot-action"
              onClick={() => setWrongWay(true)}
              data-testid="robot-wrong-way"
            >
              <PanelPicture name="wrongWay" colour={ROBOT_COLOURS.motors} size={40} />
              <span className="panel-words">
                <strong>{words('robots.wrongWay')}</strong>
              </span>
              <PanelLines name="right" />
            </button>
          </div>
          <PanelFold
            picture="mirrored"
            colour={ROBOT_COLOURS.facts}
            title={words('robots.mirrored')}
            line={words(`robots.mirrored.${robot.drive.mirrored}`)}
            open={mirrorOpen}
            onToggle={() => setMirrorOpen(!mirrorOpen)}
            testId="robot-mirrored"
          >
            <div
              className="panel-tiles panel-pair"
              role="group"
              aria-label={words('robots.mirrored')}
            >
              {(['left', 'right'] as const).map((side) => (
                <PanelTile
                  key={side}
                  picture={side}
                  colour={ROBOT_COLOURS.motors}
                  word={words(`robots.mirrored.${side}`)}
                  pressed={robot.drive.mirrored === side}
                  onPress={() => set({ drive: { ...robot.drive, mirrored: side } })}
                  testId={`robot-mirrored-${side}`}
                />
              ))}
            </div>
            <p className="panel-line">{words('robots.mirroredHint')}</p>
          </PanelFold>
          {wrongWay && (
            <WrongWayDialog robot={robot} onApply={onChange} onClose={() => setWrongWay(false)} />
          )}
        </div>
      </>
    ),
    sensors: () => (
      <>
        {robot.sensors.map((sensor, index) => (
          <SensorRow
            key={index}
            sensor={sensor}
            open={index === sensorAt}
            onOpen={() => onSensor(index)}
            onChange={(now) =>
              set({
                sensors: robot.sensors.map((each, i) => (i === index ? { ...each, ...now } : each)),
              })
            }
            onRemove={() => {
              onSensor(Math.max(0, sensorAt - Number(index <= sensorAt)));
              set({ sensors: robot.sensors.filter((_, i) => i !== index) });
            }}
            onActive={onActive}
            problem={(field) => problem(`sensors.${index}.${field}`)}
          />
        ))}
        <Group picture="plus" colour={ROBOT_COLOURS.sensors} title={words('robots.addSensor')}>
          <div className="panel-tiles" role="group" aria-label={words('robots.addSensor')}>
            {SENSOR_TYPES.map((each) => (
              <PanelTile
                key={each.value}
                picture={SENSOR_PICTURES[each.value]}
                size={60}
                colour={ROBOT_COLOURS.sensors}
                word={words(`robots.sensorWord.${each.value}`)}
                title={full ? words('robots.portsFull') : words(`robots.sensor.${each.value}`)}
                disabled={full}
                onPress={() => addSensor(each.value)}
                testId={
                  each.value === 'color' ? 'robot-add-sensor' : `robot-add-sensor-${each.value}`
                }
              />
            ))}
          </div>
        </Group>
      </>
    ),
    more: () => (
      <>
        <Group picture="speed" colour={ROBOT_COLOURS.more} title={words('robots.speed')}>
          <div
            className="panel-tiles panel-pair"
            role="group"
            aria-label={words('robots.speedFrom')}
          >
            <PanelTile
              picture="hub"
              colour={ROBOT_COLOURS.more}
              word={words('robots.speedWord.auto')}
              title={words('robots.speedAuto')}
              pressed={robot.speed.mode === 'auto'}
              onPress={() => set({ speed: { mode: 'auto' } })}
              testId="robot-speed-auto"
            />
            <PanelTile
              picture="pencil"
              colour={ROBOT_COLOURS.more}
              word={words('robots.speedWord.set')}
              title={words('robots.speedSet')}
              pressed={robot.speed.mode === 'set'}
              onPress={() =>
                robot.speed.mode === 'auto' &&
                set({
                  speed: {
                    mode: 'set',
                    straightMmS: Math.round(auto.straightMmS),
                    straightAccelerationMmS2: Math.round(auto.straightAccelerationMmS2),
                    turnRateDegS: Math.round(auto.turnRateDegS),
                    turnAccelerationDegS2: Math.round(auto.turnAccelerationDegS2),
                  },
                })
              }
              testId="robot-speed-set"
            />
          </div>
          {robot.speed.mode === 'set' && (
            <div className="robot-fields">
              {SPEEDS.map((each) => (
                <NumberField
                  key={each.field}
                  label={words(each.word)}
                  unit={words(each.unit)}
                  value={robot.speed.mode === 'set' ? robot.speed[each.field] : 0}
                  onChange={(value) =>
                    robot.speed.mode === 'set' &&
                    set({ speed: { ...robot.speed, [each.field]: req(value) } })
                  }
                  problem={problem(`speed.${each.field}`)}
                  {...(each.field === 'straightMmS' ? { testId: 'robot-speed-straight' } : {})}
                />
              ))}
            </div>
          )}
        </Group>
        <MeasureCards
          count={3}
          cards={(turn) => [
            <MeasureCard
              key="mass"
              picture={<WeighScene />}
              testId="measure-card-mass"
              {...turn(0)}
            >
              <NumberField
                label={words('robots.mass')}
                unit={words('robots.unit.g')}
                value={robot.massG}
                optional
                onChange={(massG) => set({ massG })}
                problem={problem('massG')}
                testId="robot-mass"
              />
            </MeasureCard>,
            <MeasureCard
              key="metre"
              picture={<DriftScene />}
              title={words('robots.driftMetreHint', { button: words('robots.floorButton') })}
              testId="measure-card-drift"
              {...turn(1)}
            >
              <NumberField
                label={words('robots.card.driftMetre')}
                unit={mm}
                value={robot.drift.perMetreMm}
                optional
                onChange={(perMetreMm) => set({ drift: { ...robot.drift, perMetreMm } })}
                problem={problem('drift.perMetreMm')}
                testId="robot-drift-metre"
              />
            </MeasureCard>,
            <MeasureCard
              key="turn"
              picture={<TurnScene />}
              testId="measure-card-drift-turn"
              {...turn(2)}
            >
              <NumberField
                label={words('robots.card.drift90')}
                unit={words('robots.unit.deg')}
                value={robot.drift.per90Deg}
                step={0.1}
                optional
                onChange={(per90Deg) => set({ drift: { ...robot.drift, per90Deg } })}
                problem={problem('drift.per90Deg')}
                testId="robot-drift-turn"
              />
            </MeasureCard>,
          ]}
        />
        <Group picture="pencil" colour={ROBOT_COLOURS.facts} title={words('robots.notes')}>
          <textarea
            className="field-input"
            rows={2}
            maxLength={2000}
            aria-label={words('robots.notes')}
            value={robot.notes}
            onChange={(event) => set({ notes: event.target.value })}
            data-testid="robot-notes"
          />
        </Group>
      </>
    ),
  };

  const helps: Readonly<Record<RobotTab, () => ReactNode>> = {
    body: () => (
      <>
        <p>{words('robots.bodyHint')}</p>
        <MeasureHelp topic="body" />
      </>
    ),
    wheels: () => (
      <>
        <p>{words('robots.wheelsHint')}</p>
        <MeasureHelp topic="wheels" />
      </>
    ),
    motors: () => (
      <>
        <p>{words('robots.driveMotorsHint')}</p>
        <p>{words('robots.mirroredHint')}</p>
        <p>{words('robots.otherMotorsHint')}</p>
      </>
    ),
    sensors: () => <p>{words('robots.sensorsHint')}</p>,
    more: () => (
      <>
        <p data-testid="robot-auto-speed">
          {words('robots.autoSpeed', {
            straight: Math.round(auto.straightMmS),
            straightAccel: Math.round(auto.straightAccelerationMmS2),
            turn: Math.round(auto.turnRateDegS),
            turnAccel: Math.round(auto.turnAccelerationDegS2),
          })}
        </p>
        <p>{words('robots.moreHint')}</p>
        <p>
          {words('robots.driftMetre')}:{' '}
          {words('robots.driftMetreHint', { button: words('robots.floorButton') })}
        </p>
      </>
    ),
  };

  const toDo = leftIn(measuresOf(tab));
  return (
    <form
      className="robot-form"
      onSubmit={(event) => event.preventDefault()}
      data-testid="robot-form"
    >
      <div className="robot-tabs" role="group" aria-label={words('robots.show')}>
        {ROBOT_TABS.map((each) => {
          const wrong = problems.some((one) =>
            each.fields.some((field) => one.field.startsWith(field)),
          );
          const count = leftIn(measuresOf(each.value));
          return (
            <button
              key={each.value}
              type="button"
              className="robot-tab"
              style={{ '--tone': ROBOT_COLOURS[each.value] } as CSSProperties}
              aria-pressed={tab === each.value}
              aria-controls={panel}
              onClick={() => {
                setHelp(false);
                onTab(each.value);
              }}
              data-testid={`robot-tab-${each.value}`}
            >
              <span className="robot-tab-picture">
                <PanelPicture name={each.picture} colour={ROBOT_COLOURS[each.value]} size={46} />
                {wrong ? (
                  <span className="robot-tab-mark" data-mark="wrong">
                    !<span className="visually-hidden">{words('robots.tab.wrong')}</span>
                  </span>
                ) : count > 0 ? (
                  <span className="robot-tab-mark" data-mark="left">
                    {count}
                    <span className="visually-hidden">{words('robots.tab.left')}</span>
                  </span>
                ) : (
                  left &&
                  measuresOf(each.value).length > 0 && (
                    <span className="robot-tab-mark" data-mark="done">
                      <PanelLines name="tick" />
                      <span className="visually-hidden">{words('robots.tab.done')}</span>
                    </span>
                  )
                )}
              </span>
              <span className="robot-tab-word">{words(each.word)}</span>
            </button>
          );
        })}
      </div>

      <div
        className="robot-panel"
        id={panel}
        style={{ '--tone': ROBOT_COLOURS[tab] } as CSSProperties}
        data-testid={`robot-panel-${tab}`}
      >
        <div className="robot-panel-head">
          <h2>{words(open.word)}</h2>
          {left && measuresOf(tab).length > 0 && (
            <span className="robot-to-do" data-done={toDo === 0} data-testid="robot-to-do">
              <PanelLines name={toDo === 0 ? 'tick' : 'ruler'} />
              {toDo === 0 ? words('robots.allMeasured') : words('robots.stillLeft', { n: toDo })}
            </span>
          )}
          <button
            type="button"
            className="robot-info"
            aria-expanded={help}
            aria-controls={info}
            aria-label={words('robots.howToMeasureLabel', { what: words(open.word) })}
            title={words('robots.howToMeasure')}
            onClick={() => setHelp(!help)}
            data-testid={`measure-info-${tab}`}
          >
            <span className="info-button" aria-hidden="true">
              i
            </span>
          </button>
        </div>
        <div id={info} hidden={!help} className="robot-measure-help">
          {help && helps[tab]()}
        </div>
        {/* A tab's row of cards is its own: the first to measure begins again on each. */}
        <Fragment key={tab}>{panels[tab]()}</Fragment>
        {next && (
          <button
            type="button"
            className="robot-next"
            style={{ '--tone': ROBOT_COLOURS[next.value] } as CSSProperties}
            onClick={() => {
              setHelp(false);
              onTab(next.value);
            }}
            data-testid="robot-next"
          >
            <span>{words('robots.next')}</span>
            <PanelPicture name={next.picture} colour={ROBOT_COLOURS[next.value]} size={32} />
            <strong>{words(next.word)}</strong>
            <PanelLines name="right" />
          </button>
        )}
      </div>
    </form>
  );
}

const SPEEDS = [
  { field: 'straightMmS', word: 'robots.straightSpeed', unit: 'robots.unit.mmS' },
  {
    field: 'straightAccelerationMmS2',
    word: 'robots.straightAccel',
    unit: 'robots.unit.mmS2',
  },
  { field: 'turnRateDegS', word: 'robots.turnRate', unit: 'robots.unit.degS' },
  { field: 'turnAccelerationDegS2', word: 'robots.turnAccel', unit: 'robots.unit.degS2' },
] as const;

/** Which port a wheel's motor is on: the wheel, its cable and the port's letter in one picture. */
function WheelPort({
  side,
  port,
  problem,
  onChange,
}: {
  side: 'left' | 'right';
  port: PortName;
  problem: string | undefined;
  onChange: (port: PortName) => void;
}) {
  const words = useWords();
  const word = words(`robots.${side}Wheel`);
  return (
    <Pick
      label={word}
      value={port}
      options={PORTS.map((each) => ({ value: each, word: words('robots.portN', { port: each }) }))}
      onChange={onChange}
      problem={problem}
      className="measure-card robot-wheel-port"
      testId={`robot-${side}-port`}
    >
      <span className="measure-card-picture">
        <WheelPortScene side={side} port={port} />
      </span>
      <span className="robot-pick-word">
        {word}
        <PanelLines name="down" />
      </span>
    </Pick>
  );
}

/** One sensor: a row, and under the open one its place, its port and which way it looks. */
function SensorRow({
  sensor,
  open,
  onOpen,
  onChange,
  onRemove,
  onActive,
  problem,
}: {
  sensor: RobotSensor;
  open: boolean;
  onOpen: () => void;
  onChange: (change: Partial<RobotSensor>) => void;
  onRemove: () => void;
  onActive: (measure: Measure, on: boolean) => void;
  problem: (field: string) => string | undefined;
}) {
  const words = useWords();
  const body = useId();
  const place = (
    measure: 'ahead' | 'left',
    field: 'xMm' | 'yMm',
    turn: { myTurn: boolean; onTurnOver: () => void },
  ) => (
    <MeasureCard
      key={measure}
      picture={<MeasureScene measure={measure} other={sensor[field] < 0} sensor={sensor.type} />}
      title={words('robots.sensorsHint')}
      testId={`measure-card-${measure}`}
      {...turn}
    >
      <NumberField
        label={words(`robots.${measure}`)}
        unit={words('robots.unit.mm')}
        value={sensor[field]}
        onChange={(value) => onChange({ [field]: value ?? 0 })}
        problem={problem(field)}
        testId={`robot-sensor-${measure}`}
        onActive={(on) => onActive(measure, on)}
      />
    </MeasureCard>
  );
  return (
    <div className="robot-sensor-box" data-open={open} data-testid="robot-sensor-row">
      <div className="robot-part">
        <button
          type="button"
          className="robot-part-open"
          aria-expanded={open}
          aria-controls={body}
          onClick={onOpen}
          data-testid="robot-sensor-open"
        >
          <PanelPicture
            name={SENSOR_PICTURES[sensor.type]}
            colour={ROBOT_COLOURS.sensors}
            size={44}
          />
          <strong>{words(`robots.sensor.${sensor.type}`)}</strong>
        </button>
        <PortPick
          label={words('robots.port')}
          value={sensor.port}
          onChange={(port) => onChange({ port })}
          problem={problem('port')}
          testId="robot-sensor-port"
        />
        <PanelTool
          picture="bin"
          label={words('robots.remove')}
          onPress={onRemove}
          testId="robot-sensor-remove"
        />
      </div>
      <div id={body} hidden={!open} className="robot-sensor-body">
        {open && (
          <MeasureCards
            count={2}
            cards={(turn) => [place('ahead', 'xMm', turn(0)), place('left', 'yMm', turn(1))]}
          />
        )}
        {open && (
          <div className="robot-sensor-picks">
            <Pick
              label={words('robots.sensor')}
              value={sensor.type}
              options={SENSOR_TYPES.map((each) => ({
                value: each.value,
                word: words(`robots.sensor.${each.value}`),
              }))}
              onChange={(type) => onChange({ type, facing: type === 'color' ? 'down' : 'forward' })}
              className="robot-chip-pick"
              testId="robot-sensor-type"
            >
              <PanelPicture
                name={SENSOR_PICTURES[sensor.type]}
                colour={ROBOT_COLOURS.sensors}
                size={34}
              />
              <span className="panel-words">
                <span className="panel-line">{words('robots.sensor')}</span>
                {words(`robots.sensor.${sensor.type}`)}
              </span>
              <span className="robot-pick-mark">
                <PanelLines name="down" />
              </span>
            </Pick>
            <Pick
              label={words('robots.looks')}
              value={sensor.facing}
              options={FACINGS.map((facing) => ({
                value: facing,
                word: words(`robots.facing.${facing}`),
              }))}
              onChange={(facing) => onChange({ facing })}
              className="robot-chip-pick"
              testId="robot-sensor-facing"
            >
              <PanelLines name={FACING_PICTURES[sensor.facing]} />
              <span className="panel-words">
                <span className="panel-line">{words('robots.looks')}</span>
                {words(`robots.facing.${sensor.facing}`)}
              </span>
              <span className="robot-pick-mark">
                <PanelLines name="down" />
              </span>
            </Pick>
          </div>
        )}
      </div>
    </div>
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
