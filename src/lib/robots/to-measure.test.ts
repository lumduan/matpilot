import { describe, expect, it } from 'vitest';
import { ROBOT_MEASURES } from './measures';
import { onlyFor, readToMeasure, setMeasured, startMeasuring } from './to-measure';

describe('what is still to be measured on a robot', () => {
  it('is everything on a new robot, and one less for each length measured', () => {
    let marks = startMeasuring({}, 'r-1');
    expect(marks).toEqual({ 'r-1': ROBOT_MEASURES });
    marks = setMeasured(marks, 'r-1', ['width', 'track']);
    expect(marks['r-1']).toEqual(['length', 'height', 'axle', 'diameter', 'wheelWidth']);
    // Not right after all: back in its place.
    marks = setMeasured(marks, 'r-1', ['width'], false);
    expect(marks['r-1']).toEqual(['width', 'length', 'height', 'axle', 'diameter', 'wheelWidth']);
    expect(setMeasured(marks, 'r-1', ROBOT_MEASURES)['r-1']).toEqual([]);
  });

  it('is nothing for a robot that was not made on the page, whatever is typed', () => {
    const marks = startMeasuring({}, 'r-1');
    expect(setMeasured(marks, 'r-2', ['width'])).toBe(marks);
    expect(setMeasured(marks, 'r-2', ['width'], false)).toBe(marks);
  });

  it('is the same object while nothing changes, so nothing is written for each key pressed', () => {
    const marks = setMeasured(startMeasuring({}, 'r-1'), 'r-1', ['width']);
    expect(setMeasured(marks, 'r-1', ['width'])).toBe(marks);
  });

  it('goes with the robot', () => {
    const marks = startMeasuring(startMeasuring({}, 'r-1'), 'r-2');
    expect(Object.keys(onlyFor(marks, ['r-2', 'r-3']))).toEqual(['r-2']);
  });

  it('is read back as it was kept, and only what is a mark', () => {
    const marks = setMeasured(startMeasuring({}, 'r-1'), 'r-1', ['height']);
    expect(readToMeasure(JSON.stringify(marks))).toEqual(marks);
    expect(readToMeasure(null)).toEqual({});
    expect(readToMeasure('{')).toEqual({});
    expect(readToMeasure('[1]')).toEqual({});
    expect(readToMeasure('{"r-1":["track","width","nose",3],"r-2":"width"}')).toEqual({
      'r-1': ['width', 'track'],
    });
  });
});
