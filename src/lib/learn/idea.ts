/**
 * The idea each Learn level teaches (ADR 0022), for the words on its picture on the map, worked
 * out from its solution's blocks rather than written by hand, so a new level gets its words too.
 */
import type { Level } from './level';
import type { BlockState } from './program';
import type { RaceId } from './race/races';

/**
 * The idea a level teaches, from the most telling block in its solution: what a child would
 * look for in the picture.
 */
const IDEAS: readonly (readonly [readonly string[], string])[] = [
  // Project 7 (ADR 0033): a look at the clock before the last job.
  [['mp_timer'], 'timer'],
  // Project 6 (ADR 0033): a random turn after each bump.
  [['math_random_int'], 'chance'],
  // Project 2 (ADR 0033): the speed worked out from the distance sensor's reading.
  [['mp_sensor_distance'], 'speed by the gap'],
  // Projects (ADR 0033): steering by how far off, worked out from the reflection.
  [['math_arithmetic'], 'how far off'],
  [['mp_sensor_reflection'], 'reflection'],
  [['mp_message_send', 'mp_message_wait'], 'messages'],
  [['mp_when'], 'when …'],
  [['mp_at_once'], 'at the same time'],
  [['mp_ctrl_drive', 'mp_ctrl_motor'], 'controller'],
  // Where am I (ADR 0027, unit 17 and projects 3 and 4): a line whose place is known, before the
  // claw, so project 4's levels that carry a shelf and put the count right at its floor code say
  // so; then the claw; then the count.
  [['mp_nav_line'], 'landmark'],
  [['mp_motor_run_until_stalled'], 'claw'],
  [['mp_nav_where', 'mp_nav_drive_to', 'mp_nav_start'], 'where am I'],
  [['variables_set', 'math_change'], 'variable'],
  [['mp_sensor_closer', 'mp_sensor_distance'], 'parking sensor'],
  [['mp_func_input'], 'block input'],
  [['mp_func_define', 'mp_func_call'], 'my block'],
  [['mp_sensor_pressed'], 'touch sensor'],
  [['mp_follow_between_until', 'mp_follow_line'], 'follow the line'],
  [['mp_line_up'], 'line up'],
  [['mp_move_speed'], 'speed'],
  [['mp_square_wall'], 'wall'],
  [['controls_whileUntil'], 'repeat until'],
  [['controls_if'], 'if / else'],
  [['mp_move_until', 'mp_sensor_color_is'], 'colour sensor'],
  [['controls_repeat_ext'], 'repeat'],
];

/** A race's idea (ADR 0040): it has no blocks to work it out from. */
const RACE_IDEAS: Readonly<Record<RaceId, string>> = {
  eggs: 'at the same time',
  bell: 'look or listen',
  tray: 'the slowest one',
  bridge: 'whose turn',
  lift: 'long waits',
  dinner: 'just in time',
};

function blockTypes(blocks: readonly BlockState[]): Set<string> {
  const types = new Set<string>();
  const walk = (block: BlockState | undefined) => {
    for (let at = block; at; at = at.next?.block) {
      types.add(at.type);
      for (const input of Object.values(at.inputs ?? {})) walk(input.block);
    }
  };
  blocks.forEach(walk);
  return types;
}

/**
 * The jobs of a program that only keeps track of where it is and then calls blocks of its own, one
 * after another (project 7's levels): how many calls, or 0 for any other program.
 */
function jobList(blocks: readonly BlockState[]): number {
  let jobs = 0;
  for (const block of blocks) {
    for (let at: BlockState | undefined = block; at; at = at.next?.block) {
      if (at.type === 'mp_func_call') jobs += 1;
      else if (at.type !== 'mp_nav_start') return 0;
    }
  }
  return jobs;
}

/** The idea a level teaches, in two or three words, for its picture on the map. */
export function levelIdea(level: Level): string {
  if (level.race) return RACE_IDEAS[level.race];
  // An AI's answer to judge (a trial, ADR 0033): the reading is the idea, whatever is in it.
  if (level.kind === 'judge') return 'read the blocks';
  // The answer comes late (project 10): the wait is the idea, not the pipe's "when" block.
  if (level.unit === 'too-hot-too-cold') return 'wait, then look';
  // A list of jobs, each a block of your own that starts at its own place: what is in the blocks
  // is not the idea; two jobs show the blocks, three or more their order.
  const jobs = level.unit === 'two-minutes' ? jobList(level.solution) : 0;
  if (jobs > 0) return jobs > 2 ? 'order of jobs' : 'my block';
  const types = blockTypes([...level.solution, ...(level.solutionDefines ?? level.defines ?? [])]);
  const idea =
    IDEAS.find(([names]) => names.some((name) => types.has(name)))?.[1] ?? 'move and turn';
  // The cruise robot's distance sensor looks forward, not back as unit 12's parking sensor does.
  return idea === 'parking sensor' && level.robot === 'cruise' ? 'distance sensor' : idea;
}
