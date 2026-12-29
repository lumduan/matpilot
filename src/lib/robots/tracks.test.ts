import { loadMicroPython } from '@micropython/micropython-webassembly-pyscript';
import { describe, expect, it, vi } from 'vitest';
import { serializeProgramFile, parseProgramFile } from '../blocks/program-file';
import { pathProgram, planPath } from '../mats/path';
import { compilePython } from '../pybricks/compiler';
import { runProgram, type LoadMicroPython } from '../sim/runner';
import { applyCalibration, calibrate, calibrationProgram, turnChoices } from './calibrate';
import { gyroSteering } from './drive-program';
import { MEASURES, VIEW, measureViews, type Dimension, type MeasureSection } from './measures';
import {
  LIMITS,
  beltsMeasured,
  newRobot,
  onTracks,
  onWheels,
  parseRobotFile,
  readRobot,
  robotData,
  robotProblems,
  robotRecord,
  sameRobot,
  serializeRobotFile,
  withBelts,
  type RobotProfile,
} from './profile';
import { RULES_PROFILES, robotChecks } from './rules';
import {
  footprint,
  overallHeight,
  runningGear,
  treadsOf,
  turningRadius,
  wheelBoxes,
} from './shape';
import { wayProgram } from './wrong-way';

const wheeled: RobotProfile = { ...newRobot('Digger'), id: 'r-1' };
const digger: RobotProfile = {
  ...onTracks(wheeled),
  body: { widthMm: 150, lengthMm: 200, heightMm: 110, axleFromBackMm: 95 },
  wheels: { diameterMm: 50, widthMm: 22, trackMm: 120 },
  tracks: { heightMm: 50, apartMm: 120, onFloorMm: 100, gyro: true },
};
/** Measured on the floor: it turned 8 of 10 turns. */
const measured: RobotProfile = {
  ...digger,
  wheels: { ...digger.wheels, diameterMm: 48.5, trackMm: 150 },
};
const load = loadMicroPython as unknown as LoadMicroPython;

/** Where the robot ends on a mat, when it really turns as if its wheels were `trackMm` apart. */
async function endOn(code: string, trackMm: number) {
  const result = await runProgram(load, {
    files: [{ name: 'main.py', code }],
    robot: {
      wheelDiameterMm: 50,
      trackMm,
      left: 'A',
      right: 'B',
      mirrored: 'left',
      motorTopSpeedDegS: 1000,
    },
    start: { xMm: 500, yMm: 500, headingDeg: 0 },
    timeLimitMs: 120_000,
    driveSpeed: null,
    sensors: [],
    mat: { widthMm: 3000, heightMm: 3000, pixels: null, objects: [] },
  });
  expect(result.end).toEqual({ reason: 'finished' });
  return { pose: result.frames.at(-1)!.pose, drive: result.programDrive };
}

describe('choosing tracks (ADR 0047)', () => {
  it('starts from the wheels, and Wheels gives the same robot back', () => {
    const on = onTracks(wheeled);
    // As far as the body allows round the point it turns about, 70 mm from the back.
    expect(on.tracks).toEqual({ heightMm: 56, apartMm: 112, onFloorMm: 84, gyro: true });
    expect({ ...on, tracks: undefined }).toEqual({ ...wheeled, tracks: undefined });
    expect(robotProblems(on)).toEqual([]);
    expect(onTracks(on)).toBe(on);
    expect(onWheels(on)).toEqual(wheeled);
    expect(onWheels(on)).not.toHaveProperty('tracks');
    expect(onWheels(wheeled)).toBe(wheeled);
    // Wheels right at the back: there is no room, but the belts can still be drawn and changed.
    const back = onTracks({ ...wheeled, body: { ...wheeled.body, axleFromBackMm: 0 } });
    expect(back.tracks!.onFloorMm).toBe(56);
    expect(robotProblems(back)).toEqual([]);
  });

  it('tells programs the ruler’s numbers until the belts are measured on the floor', () => {
    expect(beltsMeasured(digger)).toBe(false);
    expect(beltsMeasured(measured)).toBe(true);
    // Another ruler's number: what was measured was for the belts from before.
    const again = withBelts(measured, { apartMm: 128 });
    expect(again.wheels).toEqual({ diameterMm: 50, widthMm: 22, trackMm: 128 });
    expect(again.tracks).toEqual({ ...digger.tracks, apartMm: 128 });
    expect(beltsMeasured(again)).toBe(false);
    expect(withBelts(wheeled, { apartMm: 128 })).toBe(wheeled);
    expect(onWheels(measured).wheels).toEqual({ diameterMm: 50, widthMm: 22, trackMm: 120 });
  });

  it('says what is wrong beside the box it is typed in, in words about belts', () => {
    const wrong = robotProblems({
      ...digger,
      body: { ...digger.body, axleFromBackMm: 300 },
      tracks: { ...digger.tracks!, apartMm: 20, onFloorMm: 4 },
    });
    expect(wrong.map((each) => [each.field, each.said.key])).toEqual([
      ['body.axleFromBackMm', 'tracks.problem.middle'],
      ['wheels.trackMm', 'tracks.problem.overlap'],
      ['tracks.onFloorMm', 'robots.problem.range'],
    ]);
    const short = robotProblems(withBelts(digger, { heightMm: 0 }));
    expect(short.map((each) => each.field)).toEqual(['wheels.diameterMm']);
  });
});

describe('a robot on tracks, kept and shared', () => {
  it('comes back from its file, which an older MatPilot refuses instead of losing the belts', () => {
    const text = serializeRobotFile(measured);
    expect(JSON.parse(text)).toMatchObject({ version: 3, robot: { tracks: measured.tracks } });
    expect(parseRobotFile(text)).toEqual({ ok: true, robot: measured });
    expect(readRobot(robotRecord(measured))).toEqual(measured);
    expect(sameRobot(measured, readRobot(robotData(measured)))).toBe(true);
    expect(sameRobot(digger, wheeled)).toBe(false);
  });

  it('leaves a robot on wheels, its file and its programs as they were', () => {
    const text = serializeRobotFile(wheeled);
    expect(JSON.parse(text)).toMatchObject({ version: 2 });
    expect(text).not.toContain('tracks');
    expect(JSON.stringify(robotData(wheeled))).not.toContain('tracks');
    expect(parseRobotFile(text)).toEqual({ ok: true, robot: wheeled });
    expect(readRobot(robotRecord(wheeled))).not.toHaveProperty('tracks');
  });

  it('is version 4 in a program, and only then', () => {
    const file = {
      name: 'Dig',
      tabs: [{ name: 'main', workspace: {} }],
      savedBy: '',
      savedAt: '',
      python: [],
    };
    const version = (robot: RobotProfile | null) =>
      (JSON.parse(serializeProgramFile({ ...file, robot })) as { version: number }).version;
    expect([null, wheeled, digger].map(version)).toEqual([2, 3, 4]);
    const parsed = parseProgramFile(serializeProgramFile({ ...file, robot: digger }), 'x');
    expect(parsed.ok && parsed.robot).toEqual(digger);
  });

  it('reads belts that are damaged, or beside a LEGO model, as something it can use', () => {
    const data = robotData(digger) as Record<string, unknown>;
    expect(readRobot({ ...data, tracks: { onFloorMm: 'x' } })!.tracks).toEqual({
      heightMm: 50,
      apartMm: 120,
      onFloorMm: 50,
      gyro: true,
    });
    for (const tracks of [null, true, 'belts']) {
      expect(readRobot({ ...data, tracks })).not.toHaveProperty('tracks');
    }
    const model = { fileName: 'a.ldr', text: '0 a\n', turned: false };
    const both = readRobot({ ...data, model });
    expect(both!.model).toEqual(model);
    expect(both).not.toHaveProperty('tracks');
  });
});

describe('its shape', () => {
  it('is the ruler’s, whatever was measured on the floor', () => {
    expect(runningGear(measured)).toEqual({
      diameterMm: 50,
      widthMm: 22,
      trackMm: 120,
      onFloorMm: 100,
    });
    // From end to end: what lies on the floor and half a wheel at each end.
    expect(wheelBoxes(measured).left).toEqual({ minX: -75, maxX: 75, minY: 49, maxY: 71 });
    expect(footprint(measured)).toEqual(footprint(digger));
    expect(turningRadius(measured)).toBe(turningRadius(digger));
    expect(overallHeight({ ...measured, body: { ...measured.body, heightMm: 30 } })).toBe(50);
    const checks = (robot: RobotProfile) => robotChecks(robot, RULES_PROFILES[0]!, 0);
    expect(checks(measured)).toEqual(checks(digger));
  });

  it('leaves wheels as they were', () => {
    expect(runningGear(wheeled)).toEqual({ ...wheeled.wheels, onFloorMm: 0 });
    expect(wheelBoxes(wheeled).right).toEqual({ minX: -28, maxX: 28, minY: -63, maxY: -49 });
  });

  it('has lines across its belts, evenly and inside them', () => {
    const belt = wheelBoxes(digger).left;
    const lines = treadsOf(belt);
    expect(lines.length).toBeGreaterThan(8);
    const gaps = [belt.minX, ...lines, belt.maxX].slice(1).map((x, i) => {
      const before = [belt.minX, ...lines][i]!;
      return x - before;
    });
    for (const gap of gaps) expect(gap).toBeCloseTo(gaps[0]!, 6);
  });
});

describe('its measuring pictures', () => {
  const all = (robot: RobotProfile, section: MeasureSection) =>
    measureViews(robot, section, 0).flatMap((view) => view.dimensions);
  const long = ({ from, to }: Dimension) => Math.hypot(to.x - from.x, to.y - from.y);

  it('have an arrow for every box, as long as it is', () => {
    const arrows = all(digger, 'tracks');
    expect(Object.fromEntries(arrows.map((each) => [each.id, each.mark]))).toEqual(MEASURES.tracks);
    const by = Object.fromEntries(arrows.map((each) => [each.id, long(each)]));
    const scale = by.track! / 120;
    expect(by.diameter! / scale).toBeCloseTo(50);
    expect(by.wheelWidth! / scale).toBeCloseTo(22);
    expect(by.onFloor! / scale).toBeCloseTo(100);
    expect(by.middle! / scale).toBeCloseTo(95);
    // The body's picture does not ask for an axle that is not there.
    expect(all(digger, 'body').map((each) => each.id)).toEqual(['width', 'length', 'height']);
  });

  it('show a belt round two wheels, standing on the floor', () => {
    const side = measureViews(digger, 'tracks', 0).find((view) => view.belt)!;
    expect(side.wheel).toHaveLength(2);
    const [back, front] = side.wheel;
    expect(back!.y + back!.r).toBeCloseTo(side.ground!);
    expect(side.belt!.x).toBeCloseTo(back!.x - back!.r);
    expect(side.belt!.x + side.belt!.width).toBeCloseTo(front!.x + front!.r);
    expect(measureViews(digger, 'tracks', 0)[0]!.treads.length).toBeGreaterThan(0);
    for (const view of measureViews(wheeled, 'wheels', 0)) {
      expect(view.belt).toBeNull();
      expect(view.treads).toEqual([]);
    }
  });

  it('stay in the picture, also when the belts stand out past the body', () => {
    const odd: RobotProfile[] = [
      digger,
      { ...digger, tracks: { ...digger.tracks!, onFloorMm: 300 } },
      { ...digger, tracks: { ...digger.tracks!, onFloorMm: 1e9 } },
      { ...digger, tracks: { ...digger.tracks!, onFloorMm: 0, heightMm: NaN, apartMm: 1 } },
      { ...digger, body: { widthMm: 20, lengthMm: 40, heightMm: 20, axleFromBackMm: 20 } },
      { ...digger, body: { widthMm: 20, lengthMm: 400, heightMm: 20, axleFromBackMm: 390 } },
      { ...digger, tracks: { ...digger.tracks!, heightMm: 300, onFloorMm: 10 } },
    ];
    for (const [index, each] of odd.entries()) {
      for (const section of ['body', 'tracks'] as const) {
        for (const { id, from, to, badge } of all(each, section)) {
          for (const point of [from, to, badge]) {
            expect(point.x, `${index} ${id}`).toBeGreaterThanOrEqual(0);
            expect(point.x, `${index} ${id}`).toBeLessThanOrEqual(VIEW.width);
            expect(point.y, `${index} ${id}`).toBeGreaterThanOrEqual(0);
            expect(point.y, `${index} ${id}`).toBeLessThanOrEqual(VIEW.height);
          }
        }
      }
    }
  });
});

describe('measured on the floor', () => {
  it('may turn far less than it was asked: the axle track found is wider than the ruler’s', () => {
    const basis = { wheelDiameterMm: 50, trackMm: 120 };
    const counted = { drivenMm: 1000, sidewaysMm: null, turnedDeg: 4 * 360 };
    expect(calibrate(basis, counted)).toMatchObject({ ok: false });
    expect(calibrate(basis, counted, true)).toMatchObject({ ok: true, trackMm: 300 });
    expect(calibrate(basis, { ...counted, turnedDeg: 2 * 360 }, true)).toMatchObject({ ok: false });
    expect(turnChoices(true)).toContain(4);
    expect(turnChoices(false)).toEqual([8, 9, 10, 11, 12]);
    const next = applyCalibration(digger, {
      ok: true,
      wheelDiameterMm: 48.5,
      trackMm: 150,
      driftPerMetreMm: null,
    });
    expect(next.wheels).toEqual(measured.wheels);
    expect(next.tracks).toEqual(digger.tracks);
    expect(LIMITS.trackMm.max).toBeGreaterThanOrEqual(300);
  });

  it('never by the gyro, which would hide what is measured, nor when it drives the wrong way', () => {
    for (const code of [
      calibrationProgram(digger, 'straight'),
      calibrationProgram(digger, 'turn'),
      wayProgram(digger),
    ]) {
      expect(code).not.toContain('use_gyro');
    }
    expect(calibrationProgram(digger, 'turn')).toBe(
      calibrationProgram({ ...onWheels(digger), name: digger.name }, 'turn'),
    );
  });
});

describe('a path’s program', () => {
  const steps = planPath({ xMm: 500, yMm: 500, headingDeg: 0 }, [
    { kind: 'straight', mm: 200 },
    { kind: 'turn', degrees: 90 },
    { kind: 'straight', mm: 200 },
  ]).steps;

  it('steers by the gyro only on tracks, in one line of Setup', async () => {
    const line = '\nrobot.use_gyro(True)  # belts slip as they turn, so the gyro steers';
    const code = pathProgram(digger, steps);
    expect(code).toContain(
      `robot = DriveBase(left, right, WHEEL_DIAMETER_MM, AXLE_TRACK_MM)${line}`,
    );
    expect(code.replace(line, '')).toBe(pathProgram(onWheels(digger), steps));
    expect(pathProgram({ ...digger, tracks: { ...digger.tracks!, gyro: false } }, steps)).toBe(
      pathProgram(onWheels(digger), steps),
    );
    expect([wheeled, null, undefined].map((robot) => gyroSteering(robot, 'robot'))).toEqual([
      [],
      [],
      [],
    ]);
    vi.stubGlobal('fetch', undefined);
    try {
      expect((await compilePython(code)).ok).toBe(true);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('turns as far as it is asked by the gyro, when its belts turn it less', async () => {
    const turned = (degrees: number) => ((degrees % 360) + 360) % 360;
    const byGyro = await endOn(pathProgram(digger, steps), 150);
    const byMotors = await endOn(pathProgram(onWheels(digger), steps), 150);
    const asked = await endOn(pathProgram(onWheels(digger), steps), 120);
    expect(Math.abs(turned(byGyro.pose.headingDeg) - turned(asked.pose.headingDeg))).toBeLessThan(
      2,
    );
    expect(Math.abs(turned(byMotors.pose.headingDeg) - turned(asked.pose.headingDeg))).toBeCloseTo(
      18,
      0,
    );
    expect(byGyro.drive).toMatchObject({ trackMm: 120, gyro: true });
    expect(byMotors.drive).not.toHaveProperty('gyro');
  });
});
