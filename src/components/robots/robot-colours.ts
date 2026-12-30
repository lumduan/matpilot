/**
 * The Robots page's colours (the maintainer's asks of 2026-12-30: different groups of buttons have
 * different colours, and a picture says what it is before its word does). The tabs, then what is
 * beside the drawing. robot-colours.test.ts keeps what is drawn on each at 3:1 or more.
 */
export const ROBOT_COLOURS = {
  robot: '#d9541a',
  copy: '#b45309',
  delete: '#c0342b',
  body: '#d9541a',
  wheels: '#1f6fd0',
  motors: '#c2255c',
  parts: '#a21caf',
  sensors: '#0b8a86',
  more: '#f5b301',
  model: '#8b3ddb',
  floor: '#1a7f52',
  rules: '#8a6d00',
  facts: '#4a5a6d',
} as const satisfies Record<string, string>;
