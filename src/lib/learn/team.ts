/**
 * A Learn level with two robots (ADR 0026): how each robot's Python is made. Every program of a
 * robot in a team runs with run_task (D4), and each robot sends on its own channel and hears the
 * other's (D3). The channels are ../blocks/messages.ts's ROBOT_A_CHANNELS and ROBOT_B_CHANNELS,
 * kept here so the level page need not load the block editor to know them (team.test.ts checks
 * they are the same).
 */
import type { GenerateOptions } from '../blocks/generator';
import type { RadioChannels } from '../blocks/messages';

export type TeamRobot = 'A' | 'B';

export const TEAM_CHANNELS: Readonly<Record<TeamRobot, RadioChannels>> = {
  A: { broadcast: 1, observe: 2 },
  B: { broadcast: 2, observe: 1 },
};

/** How a team robot's Python is made, beside its robot profile. */
export const teamGenerate = (who: TeamRobot): Omit<GenerateOptions, 'robot'> => ({
  runTask: true,
  radio: TEAM_CHANNELS[who],
});
