/**
 * The pieces of a made level's file that nearly every level has, each written as one character in a
 * shared link (ADR 0042, amended 2026-12-29), as ./words.ts does for a program: with them the course's
 * levels, made one's own, are links about a quarter shorter.
 *
 * Found by trying: of the pieces of 151 course levels and 60 levels such as a child makes, each time
 * the one that made them all shortest. The longest comes first, since a piece may hold another. The
 * characters are U+0000 to U+001F, which JSON never holds as they are.
 *
 * **Never change this table.** Links already sent out are read with it. A better table is a new
 * link version of its own, beside this one (./part.ts). `level-link.test.ts` keeps a link made on
 * 2026-12-29 that must go on opening.
 */
export const LEVEL_WORDS_1: readonly string[] = [
  '"mp_motor_run_for","fields":{"PORT":"E","DIRECTION":"CLOCKWISE","UNIT":"DEGREES"},"inputs":{"AMOUNT":{"shadow":{"type":"math_number"',
  '{"block":{"type":"mp_motor_run_until_stalled","fields":{"PORT":"E","DIRECTION":"COUNTERCLOCKWISE","STRENGTH":40},"next":',
  ',"fields":{"DIRECTION":"FORWARD","UNIT":"MM"},"inputs":{"AMOUNT":{"shadow":{"type":"math_number","fields":{"NUM":',
  '{"block":{"type":"controls_repeat_ext","inputs":{"TIMES":{"shadow":{"type":"math_number","fields":{"NUM":',
  '{"block":{"type":"mp_move_turn","inputs":{"ANGLE":{"shadow":{"type":"mp_turn_angle","fields":{"ANGLE":',
  ',"kind":"start","colour":"grey","xMm":80,"yMm":370,"widthMm":240,"heightMm":160},{"id":',
  '],"seconds":30,"solution":{"blocks":{"blocks":[{"type":"mp_program","next":',
  ',"scene":{"widthMm":1200,"heightMm":900,"grid":true,"zones":[{"id":',
  '}]},"start":{"xMm":200,"yMm":450,"headingDeg":0},"goals":[{"kind":',
  ',"solution":{"blocks":{"blocks":[{"type":"mp_program"',
  '"shadow":{"type":"math_number","fields":{"NUM":',
  '{"blocks":{"blocks":[{"type":"mp_program',
  '{"format":"matpilot-level","version":',
  ',"sizeMm":32,"heightMm":40,"massG":40',
  ',"headingDeg":0},"goals":[{"kind":',
  '"start","colour":"grey","xMm":',
  ',"colour":"yellow","xMm":',
  '],"blocks":["move","turn',
  ',"colour":"blue","xMm":',
  ',"level":{"title":"',
  '}]},"robotPorts":2}',
  '}]},"start":{"xMm":',
  '"robot-in","zone":',
  '{"block":{"type":',
  ',"heightMm":',
  ',"fields":{',
  ',"colour":',
  '"widthMm":',
  '"label":"',
  '"kind":',
  ',"yMm":',
  ',"xMm":',
];
