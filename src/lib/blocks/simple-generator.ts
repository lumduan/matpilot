/**
 * The Python of the simple blocks (./simple-definitions.ts). Devices are named by port
 * (`motor_a`); ./generator.ts creates them, the drive base and the helpers in the Config, Setup
 * and Helpers sections. The Pybricks names used here are cited in ./pybricks.ts.
 */
import type * as Blockly from 'blockly/core';
import { Order, pythonGenerator } from 'blockly/python';
import { MATRIX_SIZE, matrixRows } from './fields/matrix-value';
import {
  INDENT,
  LIGHTS,
  MOTORS,
  ROBOT,
  arg,
  blockProblem,
  helper,
  hubName,
  literal,
  milliseconds,
  motorSpeed,
  motorSpeedAt,
  need,
  needBetween,
  needFollow,
  needImport,
  needLine,
  needLineUp,
  needWall,
  negated,
  portDevice,
  portDeviceAt,
  robotName,
  scaled,
} from './generator-context';
import { motorCount, motorsOf } from './more-motors';
import { STALL_STRENGTH_DEFAULT } from './pybricks';
import { SHADOW } from './simple-definitions';
import { MOVEMENT_SPEED_FUNCTION, movementSpeedHelper } from '../robots/drive-program';
import {
  DEFAULT_LINE,
  LINE_NAMES,
  edgeNumber,
  followBetweenHelper,
  followBetweenUntilHelper,
  followHelper,
  followUntilHelper,
  lineErrorHelper,
  lineUpHelper,
  seesLineHelper,
  setLineHelper,
  steerBetweenHelper,
  steerHelper,
  untilColorHelper,
  untilLineHelper,
  type LineEdge,
} from '../robots/line-program';
import { WALL_NAMES, WALL_SECONDS_DEFAULT, squareOnWallHelper } from '../robots/wall-program';
import { warnOfLetters } from './display-letters';
import { sentenceText } from './language';

/** "set movement speed": shared with a path drawn on the mat (../robots/drive-program.ts). */
const SET_MOVEMENT_SPEED = movementSpeedHelper(ROBOT.robot);

/**
 * Drives in a curve, like a steering wheel. With steering s, the outer wheel keeps the speed and
 * the inner wheel slows to (1 - 2|s|/100) of it: 0 is straight, 50 stops the inner wheel, 100 spins
 * on the spot. The middle of the robot then moves at speed × (100 - |s|) / 100 and turns at
 * (outer - inner) / axle track radians per second.
 */
const DRIVE_WITH_STEERING = `def drive_with_steering(steering):
    # -100 spins left, 0 drives straight, 100 spins right.
    steering = max(-100, min(100, steering))
    speed = ${ROBOT.robot}.settings()[0]
    ${ROBOT.robot}.drive(
        speed * (100 - abs(steering)) / 100,
        speed * steering * 3.6 / (math.pi * ${ROBOT.axleTrack}),
    )`;

/**
 * "motor … run for" with more motors (⊕, ./more-motors.ts) starts every motor with wait=False, so
 * they turn together, then waits here for all of them (ADR 0010, amendment of 2026-11-29;
 * Pybricks names cited in ./pybricks.ts).
 */
const WAIT_FOR_MOTORS = `def ${MOTORS.wait}(*motors):
    # The motors were started together; wait until every one has finished.
    for motor in motors:
        while not motor.done():
            wait(10)`;

/**
 * "light column … row … at …" with a variable, a sum or a number that is no light's (ADR 0010,
 * amendment of 2026-12-26). hub.display.pixel() leaves a light outside the 5 × 5 dark, but it keeps
 * only the last 8 bits of a row or a column and cuts a fraction (./pybricks.ts): a distance of
 * 257 mm as the column would light column 1, and so would 0.5. So the place is rounded and checked
 * here, once for every value.
 */
const lightAt = (hub: string) => `def ${LIGHTS.at}(column, row, brightness):
    # Column 1 is on the left, row 1 at the top. Outside 1 to ${MATRIX_SIZE}, nothing lights.
    column = round(column)
    row = round(row)
    if 1 <= column <= ${MATRIX_SIZE} and 1 <= row <= ${MATRIX_SIZE}:
        ${hub}.display.pixel(row - 1, column - 1, brightness)`;

const call = (code: string): [string, Order] => [code, Order.FUNCTION_CALL];

/** A number for a percentage input, 0 if empty. */
const percent = (block: Blockly.Block, input: string) =>
  arg(block, input, '0', Order.MULTIPLICATIVE);

/** The strength of "until it stalls": a whole number from 1 to 100, as its field allows. */
function stallStrength(value: unknown): number {
  const number = Math.round(Number(value));
  return Number.isFinite(number) ? Math.min(100, Math.max(1, number)) : STALL_STRENGTH_DEFAULT;
}

let registered = false;

export function registerSimpleGenerators(): void {
  if (registered) return;
  registered = true;
  const forBlock = pythonGenerator.forBlock;

  // Shadows: their number.
  for (const [type, field] of [
    [SHADOW.turn, 'ANGLE'],
    [SHADOW.steering, 'STEERING'],
    [SHADOW.percent, 'PERCENT'],
    [SHADOW.place, 'PLACE'],
  ] as const) {
    forBlock[type] = (block) => {
      const value = Number(block.getFieldValue(field) ?? 0);
      return [String(value), value < 0 ? Order.UNARY_SIGN : Order.ATOMIC];
    };
  }

  // --- Movement --------------------------------------------------------------
  // "set movement motors" and "set wheel size" become Config (generateProgram).
  forBlock['mp_move_motors'] = () => '';
  forBlock['mp_move_wheels'] = () => '';
  forBlock['mp_move'] = (block) => {
    const robot = robotName(block);
    const backward = block.getFieldValue('DIRECTION') === 'BACKWARD';
    const unit = block.getFieldValue('UNIT') as string;
    if (unit === 'SECONDS') {
      need('pybricks.tools', 'wait');
      const speed = `${backward ? '-' : ''}${robot}.settings()[0]`;
      return `${robot}.drive(${speed}, 0)\nwait(${milliseconds(block, 'AMOUNT')})\n${robot}.brake()\n`;
    }
    const amount = arg(block, 'AMOUNT', '0', Order.MULTIPLICATIVE);
    const signed = backward ? negated(amount) : amount;
    if (unit === 'MM') return `${robot}.straight(${signed})\n`;
    // One wheel rotation drives the wheel's circumference.
    needImport('math');
    return `${robot}.straight(${signed} * math.pi * ${ROBOT.wheelDiameter})\n`;
  };
  forBlock['mp_move_turn'] = (block) => `${robotName(block)}.turn(${arg(block, 'ANGLE', '0')})\n`;
  forBlock['mp_move_start'] = (block) => {
    const robot = robotName(block);
    const backward = block.getFieldValue('DIRECTION') === 'BACKWARD';
    return `${robot}.drive(${backward ? '-' : ''}${robot}.settings()[0], 0)\n`;
  };
  forBlock['mp_move_start_steering'] = (block) => {
    robotName(block);
    needImport('math');
    return `${helper('drive_with_steering', DRIVE_WITH_STEERING)}(${arg(block, 'STEERING', '0')})\n`;
  };
  // "move … until … sees …" and "set the line" (ADR 0021): helpers shared with a path drawn on the
  // mat (../robots/line-program.ts, which cites the Pybricks names they use).
  forBlock['mp_move_until'] = (block) => {
    const robot = robotName(block);
    const sensor = portDevice(block, 'PORT', 'ColorSensor');
    const direction = block.getFieldValue('DIRECTION') === 'BACKWARD' ? '-1' : '1';
    const target = block.getFieldValue('TARGET') as string;
    needLine(true);
    need('pybricks.tools', 'wait');
    // The helper beeps when it gives up.
    const hub = hubName();
    if (target === 'LINE') {
      helper(LINE_NAMES.seesLine, seesLineHelper());
      return `${helper(LINE_NAMES.untilLine, untilLineHelper(robot, hub))}(${sensor}, ${direction})\n`;
    }
    need('pybricks.parameters', 'Color');
    return `${helper(LINE_NAMES.untilColor, untilColorHelper(robot, hub))}(${sensor}, ${direction}, Color.${target})\n`;
  };
  forBlock['mp_line_set'] = (block) => {
    needLine(false);
    const onLine = arg(block, 'ON_LINE', String(DEFAULT_LINE.onLine));
    const onMat = arg(block, 'ON_MAT', String(DEFAULT_LINE.onMat));
    return `${helper(LINE_NAMES.setLine, setLineHelper())}(${onLine}, ${onMat})\n`;
  };
  // "follow the line" (ADR 0021, D8): one sensor on one edge, steered by steer_on_line. The second
  // sensor of "… until … sees the line" looks for a line across the way.
  const followEdge = (block: Blockly.Block) => edgeNumber(block.getFieldValue('EDGE') as LineEdge);
  const steer = (robot: string) => {
    need('pybricks.tools', 'wait');
    helper(LINE_NAMES.steer, steerHelper(robot));
  };
  forBlock['mp_follow_line'] = (block) => {
    const robot = robotName(block);
    const sensor = portDevice(block, 'PORT', 'ColorSensor');
    needFollow(false);
    steer(robot);
    const mm = arg(block, 'MM', '0');
    return `${helper(LINE_NAMES.follow, followHelper(robot))}(${sensor}, ${followEdge(block)}, ${mm})\n`;
  };
  forBlock['mp_follow_line_until'] = (block) => {
    const robot = robotName(block);
    const sensor = portDevice(block, 'PORT', 'ColorSensor');
    const other = portDevice(block, 'STOP_PORT', 'ColorSensor');
    if (other === sensor) {
      blockProblem(
        block,
        'This block needs two colour sensors: choose another port for the one that looks for the crossing line.',
      );
    }
    needFollow(true);
    helper(LINE_NAMES.seesLine, seesLineHelper());
    steer(robot);
    // The helper beeps when it gives up.
    const hub = hubName();
    return `${helper(LINE_NAMES.followUntil, followUntilHelper(robot, hub))}(${sensor}, ${followEdge(block)}, ${other})\n`;
  };
  // "follow the line between …" (ADR 0021, amendment of 2026-11-30): two colour sensors, one on
  // each side of the line, steered by steer_between so both read alike (../robots/line-program.ts,
  // which cites the Pybricks names it uses). "… until both see a crossing line" stops where both
  // see a line together.
  const between = (block: Blockly.Block, search: boolean) => {
    const robot = robotName(block);
    const left = portDevice(block, 'LEFT_PORT', 'ColorSensor');
    const right = portDevice(block, 'RIGHT_PORT', 'ColorSensor');
    if (left === right) {
      blockProblem(
        block,
        'This block needs two colour sensors, one on each side of the line: choose another port for one of them.',
      );
    }
    needBetween(search);
    need('pybricks.tools', 'wait');
    helper(LINE_NAMES.lineError, lineErrorHelper());
    helper(LINE_NAMES.steerBetween, steerBetweenHelper(robot));
    return { robot, left, right };
  };
  forBlock['mp_follow_between'] = (block) => {
    const { robot, left, right } = between(block, false);
    const mm = arg(block, 'MM', '0');
    return `${helper(LINE_NAMES.between, followBetweenHelper(robot))}(${left}, ${right}, ${mm})\n`;
  };
  forBlock['mp_follow_between_until'] = (block) => {
    const { robot, left, right } = between(block, true);
    helper(LINE_NAMES.seesLine, seesLineHelper());
    // The helper beeps when it gives up.
    const hub = hubName();
    return `${helper(LINE_NAMES.betweenUntil, followBetweenUntilHelper(robot, hub))}(${left}, ${right})\n`;
  };
  // "line up on the line" (ADR 0021, 14c): each wheel motor moves to the line's edge under the
  // colour sensor on its own side, then the drive base counts from here (../robots/line-program.ts,
  // which cites the Pybricks names it uses).
  forBlock['mp_line_up'] = (block) => {
    const robot = robotName(block);
    const left = portDevice(block, 'LEFT_PORT', 'ColorSensor');
    const right = portDevice(block, 'RIGHT_PORT', 'ColorSensor');
    if (left === right) {
      blockProblem(
        block,
        'This block needs two colour sensors, one on each side: choose another port for one of them.',
      );
    }
    needLineUp();
    need('pybricks.tools', 'wait');
    // The helper beeps when it gives up.
    const hub = hubName();
    const direction = block.getFieldValue('DIRECTION') === 'BACKWARD' ? '-1' : '1';
    helper(LINE_NAMES.lineError, lineErrorHelper());
    const lineUp = helper(LINE_NAMES.lineUp, lineUpHelper(ROBOT.left, ROBOT.right, robot, hub));
    return `${lineUp}(${left}, ${right}, ${direction})\n`;
  };
  // "square up on the wall" (ADR 0021, D6): both wheel motors push for a time, then the drive base
  // counts from here (../robots/wall-program.ts, which cites the Pybricks names it uses).
  forBlock['mp_square_wall'] = (block) => {
    const robot = robotName(block);
    needWall();
    need('pybricks.tools', 'wait');
    const direction = block.getFieldValue('DIRECTION') === 'FORWARD' ? '1' : '-1';
    const ms = milliseconds(block, 'SECONDS', String(WALL_SECONDS_DEFAULT));
    return `${helper(WALL_NAMES.square, squareOnWallHelper(ROBOT.left, ROBOT.right, robot))}(${direction}, ${ms})\n`;
  };
  forBlock['mp_move_stop'] = (block) => `${robotName(block)}.brake()\n`;
  forBlock['mp_move_stalled'] = (block) => call(`${robotName(block)}.stalled()`);
  forBlock['mp_move_speed'] = (block) => {
    // It only changes the drive base's settings: "at the same time" does not count it as moving
    // the robot (./tasks.ts, ADR 0025 D3).
    robotName(block, 'settings');
    return `${helper(MOVEMENT_SPEED_FUNCTION, SET_MOVEMENT_SPEED)}(${arg(block, 'SPEED', '50')})\n`;
  };

  // --- Motors ----------------------------------------------------------------
  // A block with one motor makes the Python it always made; with more (⊕), one line per motor,
  // in the block's order, so they start together.
  const chosen = (block: Blockly.Block, speeds = true) => {
    const motors = motorsOf(block);
    const twice = motors.find((motor, index) =>
      motors.slice(0, index).some((other) => other.port === motor.port),
    );
    if (twice) {
      blockProblem(
        block,
        sentenceText('Motor {port} is in this block twice. Choose another port for one of them.', {
          port: twice.port,
        }),
      );
    }
    return motors.map((motor) => ({
      ...motor,
      name: portDeviceAt(block, motor.port, 'Motor'),
      // "stop" needs no speed, and must not make the program set one up.
      speed: speeds ? motorSpeedAt(block, motor.port) : '',
    }));
  };
  forBlock['mp_motor_run_for'] = (block) => {
    const unit = block.getFieldValue('UNIT') as string;
    const seconds = unit === 'SECONDS';
    if (motorCount(block) === 1) {
      const motor = portDevice(block, 'PORT', 'Motor');
      const speed = motorSpeed(block, 'PORT');
      const reverse = block.getFieldValue('DIRECTION') === 'COUNTERCLOCKWISE';
      if (seconds) {
        return `${motor}.run_time(${reverse ? '-' : ''}${speed}, ${milliseconds(block, 'AMOUNT')})\n`;
      }
      const amount = arg(block, 'AMOUNT', '0', Order.MULTIPLICATIVE);
      const degrees = unit === 'ROTATIONS' ? scaled(amount, 360) : amount;
      // run_angle turns the other way for a negative angle (./pybricks.ts).
      return `${motor}.run_angle(${speed}, ${reverse ? negated(degrees) : degrees})\n`;
    }
    const motors = chosen(block);
    const amount = arg(block, 'AMOUNT', seconds ? '1' : '0', Order.MULTIPLICATIVE);
    const value = seconds
      ? scaled(amount, 1000)
      : unit === 'ROTATIONS'
        ? scaled(amount, 360)
        : amount;
    // A number is written into each line; anything else is worked out once, so a random number or
    // a sensor gives every motor the same amount.
    const once = literal(value) === null;
    const each = once ? MOTORS.amount : value;
    const lines = once ? [`${MOTORS.amount} = ${value}`] : [];
    for (const motor of motors) {
      lines.push(
        seconds
          ? `${motor.name}.run_time(${motor.reverse ? '-' : ''}${motor.speed}, ${each}, wait=False)`
          : `${motor.name}.run_angle(${motor.speed}, ${motor.reverse ? (once ? `-${each}` : negated(each)) : each}, wait=False)`,
      );
    }
    need('pybricks.tools', 'wait');
    const wait = helper(MOTORS.wait, WAIT_FOR_MOTORS);
    lines.push(`${wait}(${motors.map((motor) => motor.name).join(', ')})`);
    return `${lines.join('\n')}\n`;
  };
  forBlock['mp_motor_start'] = (block) =>
    chosen(block)
      .map((motor) => `${motor.name}.run(${motor.reverse ? '-' : ''}${motor.speed})\n`)
      .join('');
  forBlock['mp_motor_stop_simple'] = (block) =>
    chosen(block, false)
      .map((motor) => `${motor.name}.brake()\n`)
      .join('');
  forBlock['mp_motor_set_speed'] = (block) => {
    const motor = portDevice(block, 'PORT', 'Motor', 'settings');
    const speed = motorSpeed(block, 'PORT');
    return `${speed} = ${motor}.control.limits()[0] * ${percent(block, 'SPEED')} // 100\n`;
  };
  forBlock['mp_motor_position'] = (block) => call(`${portDevice(block, 'PORT', 'Motor')}.angle()`);
  forBlock['mp_motor_reset_position'] = (block) =>
    `${portDevice(block, 'PORT', 'Motor')}.reset_angle(0)\n`;
  // "go to position": run_target() at the motor's speed; it turns whichever way reaches the angle,
  // as its speed's sign is ignored, and holds there (./pybricks.ts).
  forBlock['mp_motor_run_to'] = (block) =>
    `${portDevice(block, 'PORT', 'Motor')}.run_target(${motorSpeed(block, 'PORT')}, ${arg(block, 'ANGLE', '0', Order.NONE)})\n`;
  // "until it stalls" (ADR 0020): run_until_stalled() at the motor's speed, then it holds there;
  // the angle it gives back is not used (./pybricks.ts).
  forBlock['mp_motor_run_until_stalled'] = (block) => {
    const motor = portDevice(block, 'PORT', 'Motor');
    const speed = motorSpeed(block, 'PORT');
    const reverse = block.getFieldValue('DIRECTION') === 'COUNTERCLOCKWISE';
    const strength = stallStrength(block.getFieldValue('STRENGTH'));
    need('pybricks.parameters', 'Stop');
    return `${motor}.run_until_stalled(${reverse ? '-' : ''}${speed}, then=Stop.HOLD, duty_limit=${strength})\n`;
  };
  forBlock['mp_motor_stalled'] = (block) => call(`${portDevice(block, 'PORT', 'Motor')}.stalled()`);

  // --- Light -----------------------------------------------------------------
  const icon = (block: Blockly.Block) => {
    const rows = matrixRows(block.getFieldValue('PICTURE') as string)
      .map((row) => `${INDENT}[${row.join(', ')}],`)
      .join('\n');
    return `${hubName()}.display.icon([\n${rows}\n])\n`;
  };
  forBlock['mp_light_show'] = (block) => icon(block);
  forBlock['mp_light_show_for'] = (block) => {
    need('pybricks.tools', 'wait');
    return `${icon(block)}wait(${milliseconds(block, 'SECONDS')})\n${hubName()}.display.off()\n`;
  };
  forBlock['mp_light_write'] = (block) => {
    warnOfLetters(block);
    const text = arg(block, 'TEXT', "''");
    const asText = /^['"]/.test(text) ? text : `str(${text})`;
    return `${hubName()}.display.text(${asText})\n`;
  };
  forBlock['mp_light_off'] = () => `${hubName()}.display.off()\n`;
  forBlock['mp_light_pixel'] = (block) => {
    const column = arg(block, 'COLUMN', '1');
    const row = arg(block, 'ROW', '1');
    const brightness = arg(block, 'BRIGHTNESS', '100');
    const hub = hubName();
    const isLight = (place: number | null): place is number =>
      place !== null && Number.isInteger(place) && place >= 1 && place <= MATRIX_SIZE;
    const [at, down] = [literal(column), literal(row)];
    // Two plain numbers of a light: the one line this block always made. Python counts from 0.
    if (isLight(at) && isLight(down)) {
      return `${hub}.display.pixel(${down - 1}, ${at - 1}, ${brightness})\n`;
    }
    return `${helper(LIGHTS.at, lightAt(hub))}(${column}, ${row}, ${brightness})\n`;
  };
  forBlock['mp_light_button'] = (block) => {
    need('pybricks.parameters', 'Color');
    return `${hubName()}.light.on(Color.${block.getFieldValue('COLOR') as string})\n`;
  };
  forBlock['mp_light_button_off'] = () => `${hubName()}.light.off()\n`;

  // --- Sound -----------------------------------------------------------------
  forBlock['mp_sound_note'] = (block) =>
    `${hubName()}.speaker.beep(${block.getFieldValue('NOTE') as string}, ${milliseconds(block, 'SECONDS')})\n`;
  forBlock['mp_sound_beep'] = () => `${hubName()}.speaker.beep()\n`;
  forBlock['mp_sound_volume'] = (block) =>
    `${hubName()}.speaker.volume(${arg(block, 'VOLUME', '100')})\n`;

  // --- Control ---------------------------------------------------------------
  forBlock['mp_wait_seconds'] = (block) => {
    need('pybricks.tools', 'wait');
    return `wait(${milliseconds(block, 'SECONDS')})\n`;
  };

  // --- Sensors ---------------------------------------------------------------
  forBlock['mp_sensor_color_is'] = (block) => {
    need('pybricks.parameters', 'Color');
    return [
      `${portDevice(block, 'PORT', 'ColorSensor')}.color() == Color.${block.getFieldValue('COLOR') as string}`,
      Order.RELATIONAL,
    ];
  };
  forBlock['mp_sensor_color'] = (block) =>
    call(`${portDevice(block, 'PORT', 'ColorSensor')}.color()`);
  forBlock['mp_color'] = (block) => {
    need('pybricks.parameters', 'Color');
    return [`Color.${block.getFieldValue('COLOR') as string}`, Order.MEMBER];
  };
  forBlock['mp_sensor_reflection'] = (block) =>
    call(`${portDevice(block, 'PORT', 'ColorSensor')}.reflection()`);
  forBlock['mp_sensor_distance'] = (block) =>
    call(`${portDevice(block, 'PORT', 'UltrasonicSensor')}.distance()`);
  forBlock['mp_sensor_closer'] = (block) => [
    `${portDevice(block, 'PORT', 'UltrasonicSensor')}.distance() < ${arg(block, 'DISTANCE', '100', Order.RELATIONAL)}`,
    Order.RELATIONAL,
  ];
  forBlock['mp_sensor_pressed'] = (block) =>
    call(`${portDevice(block, 'PORT', 'ForceSensor')}.pressed()`);
  forBlock['mp_sensor_force'] = (block) =>
    call(`${portDevice(block, 'PORT', 'ForceSensor')}.force()`);
}
