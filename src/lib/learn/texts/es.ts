/**
 * The Learn levels' own words in Spanish (ADR 0061), as ./th.ts has the Thai: one file per unit, by
 * level id, and one per project, with the project's own words under its id beside its levels'.
 * Loaded only when the page shows Spanish (./index.ts, `loadLevelTexts`); ./texts.test.ts holds
 * every level and project to having them.
 */
import type { LabelTexts, LevelTexts, ProjectTexts } from './index';
import driver from './es-driver.json';
import labels from './es-labels.json';
import build from './es/build.json';
import moves from './es/moves.json';
import loops from './es/loops.json';
import sensors from './es/sensors.json';
import lines from './es/lines.json';
import functions from './es/functions.json';
import variables from './es/variables.json';
import claw from './es/claw.json';
import controller from './es/controller.json';
import sure from './es/sure.json';
import mission from './es/mission.json';
import inputs from './es/inputs.json';
import parking from './es/parking.json';
import tables from './es/tables.json';
import together from './es/together.json';
import team from './es/team.json';
import events from './es/events.json';
import where from './es/where.json';
import laneKeeping from './es/lane-keeping.json';
import adaptiveCruise from './es/adaptive-cruise.json';
import whereAmI from './es/where-am-i.json';
import warehouseRobots from './es/warehouse-robots.json';
import robotsThatTalk from './es/robots-that-talk.json';
import robotVacuum from './es/robot-vacuum.json';
import twoMinutes from './es/two-minutes.json';
import aiWroteThis from './es/ai-wrote-this.json';
import twoPlans from './es/two-plans.json';
import tooHotTooCold from './es/too-hot-too-cold.json';

const { 'lane-keeping': laneKeepingProject, ...laneKeepingLevels } = laneKeeping;
const { 'adaptive-cruise': adaptiveCruiseProject, ...adaptiveCruiseLevels } = adaptiveCruise;
const { 'where-am-i': whereAmIProject, ...whereAmILevels } = whereAmI;
const { 'warehouse-robots': warehouseRobotsProject, ...warehouseRobotsLevels } = warehouseRobots;
const { 'robots-that-talk': robotsThatTalkProject, ...robotsThatTalkLevels } = robotsThatTalk;
const { 'robot-vacuum': robotVacuumProject, ...robotVacuumLevels } = robotVacuum;
const { 'two-minutes': twoMinutesProject, ...twoMinutesLevels } = twoMinutes;
const { 'ai-wrote-this': aiWroteThisProject, ...aiWroteThisLevels } = aiWroteThis;
const { 'two-plans': twoPlansProject, ...twoPlansLevels } = twoPlans;
const { 'too-hot-too-cold': tooHotTooColdProject, ...tooHotTooColdLevels } = tooHotTooCold;

/**
 * The things on the mats, by their English names (ADR 0029 step 2b), and what the driver of a unit
 * 8 level's recording does, by its English words.
 */
export const ES_LABELS: LabelTexts = { ...labels, ...driver };

export const ES_LEVELS: LevelTexts = {
  ...build,
  ...moves,
  ...loops,
  ...sensors,
  ...lines,
  ...functions,
  ...variables,
  ...claw,
  ...controller,
  ...sure,
  ...mission,
  ...inputs,
  ...parking,
  ...tables,
  ...together,
  ...team,
  ...events,
  ...where,
  ...laneKeepingLevels,
  ...adaptiveCruiseLevels,
  ...whereAmILevels,
  ...warehouseRobotsLevels,
  ...robotsThatTalkLevels,
  ...robotVacuumLevels,
  ...twoMinutesLevels,
  ...aiWroteThisLevels,
  ...twoPlansLevels,
  ...tooHotTooColdLevels,
};

/** The projects' own words (ADR 0033 D8), by project id. */
export const ES_PROJECTS: ProjectTexts = {
  'lane-keeping': laneKeepingProject,
  'adaptive-cruise': adaptiveCruiseProject,
  'where-am-i': whereAmIProject,
  'warehouse-robots': warehouseRobotsProject,
  'robots-that-talk': robotsThatTalkProject,
  'robot-vacuum': robotVacuumProject,
  'two-minutes': twoMinutesProject,
  'ai-wrote-this': aiWroteThisProject,
  'two-plans': twoPlansProject,
  'too-hot-too-cold': tooHotTooColdProject,
};
