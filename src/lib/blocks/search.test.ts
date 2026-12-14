import type * as Blockly from 'blockly/core';
import { beforeAll, describe, expect, it } from 'vitest';
import { NO_HINTS } from './fields/hints';
import { loadBlockTexts, setSearchOnlyTexts } from './language';
import { registerBlocks } from './register';
import { wordsAfter } from './from-python/vocabulary';
import {
  matchEntries,
  normalise,
  pythonNamesOf,
  searchFlyout,
  setPythonNames,
  toolboxEntries,
} from './search';
import {
  conditionsFlyout,
  controllerFlyout,
  motorsFlyout,
  movementFlyout,
  sensorsFlyout,
} from './simple-toolbox';
import { inputFlyout, outputFlyout, type ToolboxState } from './toolbox';

const NO_HUB = { hints: NO_HINTS, movement: null };
const NO_DEVICES: ToolboxState = {
  devices: [],
  variableNames: { Motor: [], ColorSensor: [], UltrasonicSensor: [], ForceSensor: [] },
  hasSetupBlock: false,
};
const FLYOUTS: Record<string, () => unknown> = {
  MP_MOVEMENT: () => movementFlyout(NO_HUB),
  MP_MOTORS: () => motorsFlyout(NO_HUB),
  MP_CONDITIONS: () => conditionsFlyout(NO_HUB),
  MP_SENSORS: () => sensorsFlyout(NO_HUB),
  MP_CONTROLLER: () => controllerFlyout(NO_HUB),
  MP_OUTPUT: () => outputFlyout(NO_DEVICES),
  MP_INPUT: () => inputFlyout(NO_DEVICES),
};
/** The toolbox's categories as they open with no hub and no devices set up. */
const workspace = {
  getToolboxCategoryCallback: (name: string) => FLYOUTS[name],
} as unknown as Blockly.WorkspaceSvg;

beforeAll(() => {
  registerBlocks();
  setPythonNames(pythonNamesOf((path) => wordsAfter(path)));
});

const find = (query: string) =>
  matchEntries(query, toolboxEntries(workspace)).map((entry) => [entry.category, entry.item.type]);

describe('searching the blocks', () => {
  it('reads each block’s words as it shows them', () => {
    const entries = toolboxEntries(workspace);
    expect(entries.find((entry) => entry.item.type === 'mp_wait_seconds')?.text).toBe(
      'wait 1 seconds',
    );
    expect(entries.length).toBeGreaterThan(80);
  });

  it('finds wait by "sleep", "pause" and "delay", Control’s first', () => {
    for (const word of ['sleep', 'pause', 'delay', 'SLEEP ']) {
      expect(find(word)[0], word).toEqual(['Control', 'mp_wait_seconds']);
    }
    expect(find('sleep')).toContainEqual(['Flow', 'mp_wait']);
    // Its own words first: "wait" finds the wait blocks, and the stop-then-wait pair.
    const wait = find('wait');
    expect(wait).toContainEqual(['Control', 'mp_wait_seconds']);
    expect(wait).toContainEqual(['Control', 'mp_wait_until']);
    expect(wait).toContainEqual(['Movement', 'mp_move_stop']);
  });

  it('matches every word, by the start of a word, in either spelling', () => {
    expect(find('color sensor')).toContainEqual(['Sensors', 'mp_sensor_color_is']);
    expect(find('colour')).toEqual(find('color'));
    expect(find('tur')).toContainEqual(['Movement', 'mp_move_turn']);
    expect(find('switch')).toContainEqual(['Conditions', 'mp_switch']);
    expect(find('if else')).toContainEqual(['Control', 'controls_if']);
    expect(find('xyzzy')).toEqual([]);
  });

  it('finds the motor blocks by two motors, and the triggers (asked for on 2026-11-29)', () => {
    for (const words of ['two motors', 'both motors', 'together']) {
      expect(find(words), words).toContainEqual(['Motors', 'mp_motor_run_for']);
      expect(find(words), words).toContainEqual(['Motors', 'mp_motor_start']);
      expect(find(words), words).toContainEqual(['Controller', 'mp_ctrl_motor']);
    }
    for (const words of ['trigger', 'RT', 'LT']) {
      expect(find(words), words).toContainEqual(['Controller', 'mp_ctrl_motor']);
      expect(find(words), words).not.toContainEqual(['Motors', 'mp_ctrl_motor']);
    }
    expect(find('wait_for_motors')).toContainEqual(['Motors', 'mp_motor_run_for']);
  });

  it('finds the blocks that find the robot’s place (ADR 0021)', () => {
    for (const words of ['line', 'black line', 'until', 'find', 'reset']) {
      expect(find(words), words).toContainEqual(['Movement', 'mp_move_until']);
    }
    for (const words of ['line', 'black line', 'calibrate', 'threshold']) {
      expect(find(words), words).toContainEqual(['Movement', 'mp_line_set']);
    }
    expect(find('drive_until_line')).toContainEqual(['Movement', 'mp_move_until']);
    expect(find('drive_until_color')).toContainEqual(['Movement', 'mp_move_until']);
    expect(find('set_line')).toContainEqual(['Movement', 'mp_line_set']);
  });

  it('finds the blocks that follow a line (ADR 0021, 14d)', () => {
    for (const type of ['mp_follow_line', 'mp_follow_line_until']) {
      for (const words of ['follow', 'line follower', 'track', 'edge', 'black line', 'line']) {
        expect(find(words), `${type}: ${words}`).toContainEqual(['Movement', type]);
      }
    }
    expect(find('crossing')).toContainEqual(['Movement', 'mp_follow_line_until']);
    expect(find('follow_line')).toContainEqual(['Movement', 'mp_follow_line']);
    expect(find('follow_line_until')).toContainEqual(['Movement', 'mp_follow_line_until']);
  });

  it('finds the blocks that follow the line between two sensors (ADR 0021, amendment)', () => {
    for (const type of ['mp_follow_between', 'mp_follow_between_until']) {
      for (const words of [
        'follow',
        'line follower',
        'two sensors',
        'between',
        'middle',
        'centre',
        'center',
        'straight',
        'track',
        'line',
      ]) {
        expect(find(words), `${type}: ${words}`).toContainEqual(['Movement', type]);
      }
    }
    for (const words of ['crossing', 'junction']) {
      expect(find(words), words).toContainEqual(['Movement', 'mp_follow_between_until']);
    }
    expect(find('follow_between')).toContainEqual(['Movement', 'mp_follow_between']);
    expect(find('follow_between_until')).toContainEqual(['Movement', 'mp_follow_between_until']);
  });

  it('finds the block that lines up on a line (ADR 0021, 14c)', () => {
    for (const words of [
      'line up',
      'square',
      'align',
      'both sensors',
      'square to the line',
      'line',
    ]) {
      expect(find(words), words).toContainEqual(['Movement', 'mp_line_up']);
    }
    expect(find('line_up')).toContainEqual(['Movement', 'mp_line_up']);
  });

  it('finds the block that squares up on a wall (ADR 0021, 14a)', () => {
    for (const words of ['wall', 'square', 'square up', 'align', 'reset', 'bump', 'back up']) {
      expect(find(words), words).toContainEqual(['Movement', 'mp_square_wall']);
    }
    expect(find('square_on_wall')).toContainEqual(['Movement', 'mp_square_wall']);
  });

  it('finds the motor blocks that turn until something stops them (ADR 0020)', () => {
    for (const words of ['stall', 'until stuck', 'stuck', 'claw', 'grab', 'push', 'strength']) {
      expect(find(words), words).toContainEqual(['Motors', 'mp_motor_run_until_stalled']);
    }
    for (const words of ['stall', 'stalled', 'stuck', 'blocked']) {
      expect(find(words), words).toContainEqual(['Motors', 'mp_motor_stalled']);
    }
    expect(find('run_until_stalled')).toContainEqual(['Motors', 'mp_motor_run_until_stalled']);
  });

  it('finds a block by the Python it makes', () => {
    expect(find('straight')).toContainEqual(['Movement', 'mp_move']);
    expect(find('run_angle')).toContainEqual(['Motors', 'mp_motor_run_for']);
    expect(find('print')).toContainEqual(['Sensors', 'mp_print']);
    expect(find('reflection')).toContainEqual(['Sensors', 'mp_sensor_reflection']);
  });

  it('shows the matches under their categories, or a hint', () => {
    const items = searchFlyout('sleep', toolboxEntries(workspace));
    expect(items[0]).toEqual({ kind: 'label', text: 'Control' });
    expect(items[1]?.type).toBe('mp_wait_seconds');
    expect(searchFlyout('', [])).toEqual([
      { kind: 'label', text: 'Type a word: wait, turn, colour, motor, if…' },
    ]);
    expect(searchFlyout('xyzzy', toolboxEntries(workspace))[0]?.text).toMatch(/No block matches/);
    expect(normalise('Colour-Sensor  Grey!')).toBe('color sensor gray');
  });
});

describe('the search with English blocks on a Thai page (2026-12-14)', () => {
  it('still finds a block by its Thai words and Thai search words, and stops when told', async () => {
    expect(find('เลี้ยว')).toEqual([]);
    setSearchOnlyTexts(await loadBlockTexts('th'));
    try {
      const types = find('เลี้ยว').map(([, type]) => type);
      expect(types).toContain('mp_move_turn');
      expect(find('เคลื่อนที่').map(([, type]) => type)).toContain('mp_move');
      // The blocks themselves, and their categories, still read in English.
      expect(find('เลี้ยว')[0]?.[0]).toMatch(/^[A-Z]/);
    } finally {
      setSearchOnlyTexts(null);
    }
    expect(find('เลี้ยว')).toEqual([]);
  });
});
