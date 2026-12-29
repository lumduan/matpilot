/**
 * The calibration helper (ADR 0016, section 3): two short programs measured on the floor
 * correct the wheel diameter and the axle track. A ruler beats a typed guess.
 *
 * 1. **Drive 1000 mm.** The program turns the wheels as far as 1000 mm needs with the wheels it
 *    is told about. If the robot really goes `measured` mm, its wheels are bigger or smaller in
 *    the same proportion: new diameter = diameter × measured / 1000.
 * 2. **Turn ten times.** The program turns the wheels as far as ten turns on the spot need with
 *    the wheels and axle track it is told about. Each wheel's arc is
 *    asked × (track / 2) × (real diameter / told diameter), so the robot turns
 *    asked × (told track / real track) × (real diameter / told diameter); hence
 *    real track = told track × (real diameter / told diameter) × asked / turned. Ten turns make a
 *    small error ten times easier to see.
 *
 * On belts (ADR 0047) both programs are the same, and matter more: the wheel that turns a belt is
 * measured with the belt on it, which is a little too much, and belts slip sideways as they turn, so
 * the robot turns less than its motors count and the axle track found is wider than a ruler's. They
 * never steer by the gyro, which would hide just what is measured here.
 *
 * Pybricks behaviour this relies on, at pybricks-micropython v4.1.3
 * (FW = https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/):
 * - DriveBase(left_motor, right_motor, wheel_diameter, axle_track), sizes in mm:
 *   FW pybricks/robotics/pb_type_drivebase.c#L61-L80; it steers by the motors' encoders, not
 *   the gyro, unless told otherwise (FW pybricks/robotics/pb_type_drivebase.c#L75), so a wrong
 *   axle track shows in the turn;
 * - DriveBase.straight(distance) and turn(angle), waiting until done, a positive turn clockwise,
 *   and the other names the programs use: cited in ./drive-program.ts.
 */
import { say, type Said } from '../learn/said';
import { driveBaseProgram } from './drive-program';
import { LIMITS, type RobotProfile } from './profile';

/** How far the first program drives, mm. */
export const CALIBRATION_DISTANCE_MM = 1000;
/** How many times the second program turns on the spot. */
export const CALIBRATION_TURNS = 10;
/** Fewer turns than this share of what was asked are a mistake in counting, not the robot. */
const FEWEST_TURNS = { wheels: 1 / 2, belts: 1 / 4 };

/** How many turns the robot may have made, for the list to choose from: on belts far fewer. */
export const turnChoices = (belts: boolean): readonly number[] =>
  belts ? [3, 4, 5, 6, 7, 8, 9, 10, 11, 12] : [8, 9, 10, 11, 12];

export type CalibrationKind = 'straight' | 'turn';

/** The wheel numbers a calibration program was made with. */
export interface CalibrationBasis {
  readonly wheelDiameterMm: number;
  readonly trackMm: number;
}

export const basisOf = (robot: RobotProfile): CalibrationBasis => ({
  wheelDiameterMm: robot.wheels.diameterMm,
  trackMm: robot.wheels.trackMm,
});

/**
 * The program for one test, following the hub code rules (CLAUDE.md): a config block, ports
 * named once, and every motor stopped in `finally`.
 */
export function calibrationProgram(
  robot: RobotProfile,
  kind: CalibrationKind,
  basis: CalibrationBasis = basisOf(robot),
): string {
  const kindLines =
    kind === 'straight'
      ? {
          title: `MatPilot calibration: drive ${CALIBRATION_DISTANCE_MM} mm`,
          config: [`DISTANCE_MM = ${CALIBRATION_DISTANCE_MM}`],
          main: ['robot.straight(DISTANCE_MM)'],
        }
      : {
          title: `MatPilot calibration: turn ${CALIBRATION_TURNS} times on the spot`,
          config: [
            `TURN_DEGREES = ${CALIBRATION_TURNS * 360}  # ${CALIBRATION_TURNS} turns, clockwise`,
          ],
          main: ['robot.turn(TURN_DEGREES)'],
        };
  return driveBaseProgram({
    robot,
    ...kindLines,
    wheelDiameterMm: basis.wheelDiameterMm,
    trackMm: basis.trackMm,
    startDelayMs: 1000,
  });
}

/** How far the robot turned in all: whole turns, then where it stopped against the start way. */
export function turnedDegrees(
  turns: number,
  stopped: 'exactly' | 'before' | 'past',
  degrees: number,
): number {
  const off = stopped === 'exactly' ? 0 : stopped === 'before' ? -degrees : degrees;
  return turns * 360 + off;
}

export interface CalibrationInput {
  /** How far the robot drove in the first test, mm; `null` if not done. */
  readonly drivenMm: number | null;
  /** How far to the side of the straight line it ended, mm (either side); `null` if not measured. */
  readonly sidewaysMm: number | null;
  /** How far it turned in all in the second test, degrees; `null` if not done. */
  readonly turnedDeg: number | null;
}

export type CalibrationResult =
  | {
      readonly ok: true;
      readonly wheelDiameterMm: number;
      readonly trackMm: number;
      /** For the robot's drift per metre, when the sideways distance was measured. */
      readonly driftPerMetreMm: number | null;
    }
  /** `message` in English, `said` in any language (ADR 0029). */
  | { readonly ok: false; readonly message: string; readonly said: Said };

const failed = (said: Said): CalibrationResult => ({ ok: false, message: say(said), said });

const roundTo = (value: number, places: number) => {
  const factor = 10 ** places;
  return Math.round(value * factor) / factor;
};

/** The corrected wheel diameter and axle track from what was measured; `belts`: a robot on tracks. */
export function calibrate(
  basis: CalibrationBasis,
  input: CalibrationInput,
  belts = false,
): CalibrationResult {
  const { drivenMm, turnedDeg, sidewaysMm } = input;
  if (drivenMm === null && turnedDeg === null) {
    return failed({ key: 'calibrate.runFirst' });
  }
  if (drivenMm !== null && !(drivenMm >= 500 && drivenMm <= 2000)) {
    return failed({ key: 'calibrate.drivenOff', values: { mm: CALIBRATION_DISTANCE_MM } });
  }
  const asked = CALIBRATION_TURNS * 360;
  const fewest = asked * FEWEST_TURNS[belts ? 'belts' : 'wheels'];
  if (turnedDeg !== null && !(turnedDeg >= fewest && turnedDeg <= asked * 1.5)) {
    return failed({ key: 'calibrate.turnedOff', values: { n: CALIBRATION_TURNS } });
  }
  const wheelDiameterMm =
    drivenMm === null
      ? basis.wheelDiameterMm
      : (basis.wheelDiameterMm * drivenMm) / CALIBRATION_DISTANCE_MM;
  const trackMm =
    turnedDeg === null
      ? basis.trackMm
      : ((basis.trackMm * wheelDiameterMm) / basis.wheelDiameterMm) * (asked / turnedDeg);
  const inRange = (value: number, limit: { min: number; max: number }) =>
    value >= limit.min && value <= limit.max;
  if (!inRange(wheelDiameterMm, LIMITS.wheelDiameterMm) || !inRange(trackMm, LIMITS.trackMm)) {
    return failed({ key: 'calibrate.impossible' });
  }
  const drift =
    sidewaysMm === null ? null : Math.min(LIMITS.driftMm.max, roundTo(Math.abs(sidewaysMm), 0));
  return {
    ok: true,
    wheelDiameterMm: roundTo(wheelDiameterMm, 1),
    trackMm: roundTo(trackMm, 1),
    driftPerMetreMm: drift,
  };
}

/** The robot with the corrected numbers; a ruler's own, for its belts, stay as they are. */
export function applyCalibration(
  robot: RobotProfile,
  result: Extract<CalibrationResult, { ok: true }>,
): RobotProfile {
  return {
    ...robot,
    wheels: { ...robot.wheels, diameterMm: result.wheelDiameterMm, trackMm: result.trackMm },
    drift:
      result.driftPerMetreMm === null
        ? robot.drift
        : { ...robot.drift, perMetreMm: result.driftPerMetreMm },
  };
}
