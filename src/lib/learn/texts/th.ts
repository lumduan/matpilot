/**
 * The Learn levels' own words in Thai (ADR 0029, D5 step 2), one file per unit, by level id, and
 * one per project (ADR 0033), with the project's own words under its id beside its levels'.
 * Loaded only when the page shows Thai (./index.ts, `loadLevelTexts`); ./texts.test.ts holds every
 * level to having them, with as many hints, versions and steps as the level, and every project.
 */
import type { LabelTexts, LevelTexts, ProjectTexts } from './index';
import driver from './th-driver.json';
import labels from './th-labels.json';
import build from './th/build.json';
import moves from './th/moves.json';
import loops from './th/loops.json';
import sensors from './th/sensors.json';
import lines from './th/lines.json';
import functions from './th/functions.json';
import variables from './th/variables.json';
import claw from './th/claw.json';
import controller from './th/controller.json';
import sure from './th/sure.json';
import mission from './th/mission.json';
import inputs from './th/inputs.json';
import parking from './th/parking.json';
import tables from './th/tables.json';
import together from './th/together.json';
import team from './th/team.json';
import events from './th/events.json';
import where from './th/where.json';
import laneKeeping from './th/lane-keeping.json';
import adaptiveCruise from './th/adaptive-cruise.json';
import whereAmI from './th/where-am-i.json';
import warehouseRobots from './th/warehouse-robots.json';
import robotsThatTalk from './th/robots-that-talk.json';
import robotVacuum from './th/robot-vacuum.json';
import twoMinutes from './th/two-minutes.json';
import aiWroteThis from './th/ai-wrote-this.json';
import twoPlans from './th/two-plans.json';
import tooHotTooCold from './th/too-hot-too-cold.json';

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
export const TH_LABELS: LabelTexts = { ...labels, ...driver };

export const TH_LEVELS: LevelTexts = {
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
export const TH_PROJECTS: ProjectTexts = {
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
