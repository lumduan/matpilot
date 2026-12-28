/**
 * The pieces of a program file that nearly every program has, each written as one character in a
 * shared link (ADR 0042, D2). A short program is mostly these pieces, met once each, which
 * compressing alone cannot shorten: with them a typical link is about 40 % shorter, so its QR code
 * has bigger squares and is read from further away.
 *
 * The characters are U+0000 to U+001F: JSON never holds one as it is (`JSON.stringify` writes them
 * as escapes), so nothing in a program can be taken for one.
 *
 * **Never change this table.** Links already sent out are read with it. A better table is a new
 * link version of its own, beside this one (./link.ts). `link.test.ts` keeps a link made on
 * 2026-12-26 that must go on opening.
 */
export const WORDS_1: readonly string[] = [
  // The file, its main tab and its first block.
  '{"format":"matpilot-blocks","version":',
  '"tabs":[{"name":"main","workspace":{"blocks":{"languageVersion":0,"blocks":[{"type":"mp_program","x":',
  ',"deletable":false,"next":{"block":{"type":"',
  // The robot the program is for.
  ',"robot":{"id":"',
  ',"body":{"widthMm":',
  ',"lengthMm":',
  ',"heightMm":',
  ',"axleFromBackMm":',
  '},"wheels":{"diameterMm":56,"widthMm":14,"trackMm":',
  '},"drive":{"left":"',
  '","mirrored":"left","motor":"spike-',
  '"},"motors":[{"port":"',
  '"}],"sensors":[{"type":"color","port":"',
  '","xMm":',
  ',"yMm":',
  ',"facing":"down"},{"type":"color","port":"',
  ',"facing":"',
  '"}],"speed":{"mode":"auto"},"massG":',
  ',"drift":{"perMetreMm":null,"per90Deg":null}},',
  // The blocks.
  'move","fields":{"DIRECTION":"FORWARD","UNIT":"MM"},"inputs":{"AMOUNT":{"shadow":{"type":"math_number","fields":{"NUM":',
  'move_turn","inputs":{"ANGLE":{"shadow":{"type":"mp_turn_angle","fields":{"ANGLE":',
  'controls_repeat_ext","inputs":{"TIMES":{"shadow":{"type":"math_number","fields":{"NUM":',
  'mp_sensor_color_is","fields":{"PORT":"',
  '"},"inputs":{"AMOUNT":{"shadow":{"type":"math_number","fields":{"NUM":',
  'SPEED":{"shadow":{"type":"mp_percent","fields":{"PERCENT":',
  '":{"shadow":{"type":"math_number","fields":{"NUM":',
  '","inputs":{"',
  '"},"inputs":{"',
  '"next":{"block":{"type":"mp_',
  '":{"block":{"type":"',
  'PORT":"',
  '","name":"',
];
