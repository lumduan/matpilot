/**
 * The idea each Learn level teaches (ADR 0022), for the words on its picture on the map, worked
 * out from its solution's blocks rather than written by hand, so a new level gets its words too.
 */
import type { Level } from './level';
import type { BlockState } from './program';

/**
 * The idea a level teaches, from the most telling block in its solution: what a child would
 * look for in the picture.
 */
const IDEAS: readonly (readonly [readonly string[], string])[] = [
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
  [['mp_follow_between_until', 'mp_follow_line'], 'follow the line'],
  [['mp_line_up'], 'line up'],
  [['mp_move_speed'], 'speed'],
  [['mp_square_wall'], 'wall'],
  [['controls_whileUntil'], 'repeat until'],
  [['controls_if'], 'if / else'],
  [['mp_move_until', 'mp_sensor_color_is'], 'colour sensor'],
  [['controls_repeat_ext'], 'repeat'],
];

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

/** The idea a level teaches, in two or three words, for its picture on the map. */
export function levelIdea(level: Level): string {
  // An AI's answer to judge (a trial, ADR 0033): the reading is the idea, whatever is in it.
  if (level.kind === 'judge') return 'read the blocks';
  const types = blockTypes([...level.solution, ...(level.solutionDefines ?? level.defines ?? [])]);
  const idea =
    IDEAS.find(([names]) => names.some((name) => types.has(name)))?.[1] ?? 'move and turn';
  // The cruise robot's distance sensor looks forward, not back as unit 12's parking sensor does.
  return idea === 'parking sensor' && level.robot === 'cruise' ? 'distance sensor' : idea;
}
