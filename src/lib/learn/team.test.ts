import { describe, expect, it } from 'vitest';
import { ROBOT_A_CHANNELS, ROBOT_B_CHANNELS } from '../blocks/messages';
import { TEAM_CHANNELS, teamGenerate } from './team';

describe('a team’s robots', () => {
  it('use the message blocks’ channels, and run with run_task', () => {
    expect(TEAM_CHANNELS.A).toEqual(ROBOT_A_CHANNELS);
    expect(TEAM_CHANNELS.B).toEqual(ROBOT_B_CHANNELS);
    expect(teamGenerate('B')).toEqual({ runTask: true, radio: ROBOT_B_CHANNELS });
  });
});
