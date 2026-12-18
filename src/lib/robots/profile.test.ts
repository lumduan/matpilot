import { describe, expect, it } from 'vitest';
import {
  newRobot,
  parseRobotFile,
  readRobot,
  robotData,
  robotFileName,
  robotProblems,
  sameRobot,
  serializeRobotFile,
  type RobotProfile,
} from './profile';

const rover = (): RobotProfile => ({ ...newRobot('Rover'), id: 'r-1' });

describe('a robot profile', () => {
  it('starts as the drive base the blocks assume without one', () => {
    const robot = newRobot();
    expect(robot.drive).toMatchObject({ left: 'A', right: 'B', mirrored: 'left' });
    expect(robot.wheels).toMatchObject({ diameterMm: 56, trackMm: 112 });
    expect(robot.speed).toEqual({ mode: 'auto' });
    expect(robotProblems(robot)).toEqual([]);
  });

  it('round-trips through its file', () => {
    const robot: RobotProfile = {
      ...rover(),
      motors: [{ port: 'C', name: 'arm' }],
      sensors: [{ type: 'color', port: 'E', xMm: 40, yMm: 0, facing: 'down' }],
      speed: {
        mode: 'set',
        straightMmS: 250,
        straightAccelerationMmS2: 600,
        turnRateDegS: 120,
        turnAccelerationDegS2: 500,
      },
      massG: 820,
      drift: { perMetreMm: 12, per90Deg: null },
    };
    const text = serializeRobotFile(robot);
    expect(JSON.parse(text)).toMatchObject({ format: 'matpilot-robot', version: 2 });
    expect(parseRobotFile(text)).toEqual({ ok: true, robot });
    expect(sameRobot(robot, readRobot(robotData(robot)))).toBe(true);
  });

  it('keeps what its LEGO model carries with the model, out of a program’s copy', () => {
    const robot: RobotProfile = {
      ...rover(),
      model: {
        fileName: 'claw-bot.ldr',
        text: '0 claw\n',
        turned: false,
        load: { grams: 40, aheadMm: 78, upMm: 30, leftMm: 0 },
      },
    };
    const text = serializeRobotFile(robot);
    // A note only (ADR 0020, 2026-12-18): the file stays version 2.
    expect(JSON.parse(text)).toMatchObject({
      version: 2,
      robot: { model: { load: { grams: 40, aheadMm: 78, upMm: 30, leftMm: 0 } } },
    });
    expect(parseRobotFile(text)).toEqual({ ok: true, robot });
    expect(robotData(robot)).not.toHaveProperty('model');
    expect(sameRobot(robot, { ...robot, model: { ...robot.model!, load: undefined } })).toBe(true);
    // A load out of its limits, or with a value missing, is left out; the model stays.
    const bad = JSON.parse(text) as { robot: { model: { load: Record<string, unknown> } } };
    bad.robot.model.load = { grams: 40, aheadMm: 78 };
    const read = parseRobotFile(JSON.stringify(bad));
    expect(read.ok && read.robot.model).toEqual({
      fileName: 'claw-bot.ldr',
      text: '0 claw\n',
      turned: false,
    });
  });

  it('explains files it cannot open', () => {
    expect(parseRobotFile('nope')).toMatchObject({ ok: false, message: /not JSON/ });
    expect(parseRobotFile('{"format":"matpilot-blocks"}')).toMatchObject({ ok: false });
    expect(parseRobotFile('{"format":"matpilot-robot","version":2,"robot":{}}')).toMatchObject({
      ok: false,
      message: /newer MatPilot/,
    });
    expect(
      parseRobotFile('{"format":"matpilot-robot","version":1,"robot":{"name":"x"}}'),
    ).toMatchObject({
      ok: false,
      message: /damaged/,
    });
  });

  it('keeps unknown values out and unsafe characters out of the name', () => {
    const robot = readRobot({
      ...robotData(rover()),
      name: '  a/b:c  ',
      drive: { left: 'Z', right: 'B', mirrored: 'up', motor: 'v8' },
      sensors: [{ type: 'camera', port: 'C', xMm: 'x', facing: 'sideways' }],
    })!;
    expect(robot.name).toBe('a b c');
    expect(robot.drive).toEqual({ left: 'A', right: 'B', mirrored: 'left', motor: 'spike-medium' });
    expect(robot.sensors).toEqual([{ type: 'color', port: 'C', xMm: 0, yMm: 0, facing: 'down' }]);
    expect(robotFileName('Rover 1')).toBe('Rover 1.matpilot-robot.json');
  });

  it('says what is wrong, field by field', () => {
    const base = rover();
    const robot: RobotProfile = {
      ...base,
      body: { ...base.body, axleFromBackMm: 300 },
      wheels: { ...base.wheels, diameterMm: 5, trackMm: 10, widthMm: 14 },
      drive: { ...base.drive, right: 'A' },
      motors: [{ port: 'A', name: '' }],
    };
    expect(robotProblems(robot).map((problem) => problem.field)).toEqual([
      'body.axleFromBackMm',
      'wheels.diameterMm',
      'wheels.trackMm',
      'drive.right',
      'motors.0.port',
      'motors.0.name',
    ]);
    // Wheels that overlap, with sizes in range.
    const overlapping: RobotProfile = {
      ...base,
      wheels: { ...base.wheels, trackMm: 30, widthMm: 40 },
    };
    expect(robotProblems(overlapping)).toEqual([
      {
        field: 'wheels.trackMm',
        message: expect.stringContaining('overlap') as string,
        said: { key: 'robots.problem.overlap' },
      },
    ]);
  });
});
