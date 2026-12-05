/**
 * BrickLink Studio's LDraw exports (ADR 0017): how to tell one, and Studio's names for parts the
 * LDraw library calls something else.
 *
 * Studio names some parts as BrickLink's catalogue does, not as the LDraw library does. Without
 * these names a robot built in Studio comes in with no hub, its wheels missing from the 3D view,
 * and its sensors 20 to 24 mm too far forward. Two public Studio exports of SPIKE Prime robots show
 * the names (looked at on 2026-12-01):
 * - kuboaki/spike_transporter (MIT):
 *   https://github.com/kuboaki/spike_transporter/blob/509b5c9bff0d8bfca931dccd2085c38d8b2aa052/images/spike_transporter.ldr
 * - GalaxyCrew2/PATI:
 *   https://github.com/GalaxyCrew2/PATI/blob/a57e9c03a8e6c5c52efd40f758a1f5882b3f73cd/3D%20Model/LDraw.ldr
 *
 * Each name below says why it is the LDraw part it is mapped to. "LDraw's keywords" means the
 * LDraw part's own `!KEYWORDS BrickLink …` line (LDraw Parts Update 2026-10, the same in 2026-11,
 * the library MatPilot serves since 2026-12-05; studio.test.ts reads it there).
 */
import { knownPart } from './parts';

export interface StudioName {
  /** The LDraw library's name for the same part, placed the same way. */
  readonly ldraw: string;
  /**
   * The LDraw library has this name too, for another part: it is Studio's name only in a file
   * Studio exported.
   */
  readonly clash: boolean;
  readonly why: string;
}

/** By the name as a model places it (lowercase, without `.dat`). */
export const STUDIO_NAMES: ReadonlyMap<string, StudioName> = new Map<string, StudioName>([
  [
    'bb1142c01',
    {
      ldraw: '45601',
      clash: false,
      why:
        'The SPIKE Prime hub. bb1142c01 is its BrickLink number in Pybricks’ table ' +
        '(https://github.com/pybricks/technical-info/blob/e845482cd0e6204ee31dd1186191a82fddf79ca4/assigned-numbers.md#L19); ' +
        'BrickLink now calls it 53444c01, the number in LDraw’s keywords for 45601. Placed as 45601: ' +
        'in PATI its battery (55422c01) is at the hub’s origin, turned the same way, as LDraw’s ' +
        '45601c01 places 45610 on 45601 (lines 274-275); in spike_transporter (line 86 places ' +
        'it) the eight long pins under it (lines 26-33) are at x = ±60 and z = ±60 or ±100 LDU ' +
        'in its frame, 10 LDU under its bottom (y = 0), as 45601 is drawn.',
    },
  ],
  [
    '55422c01',
    {
      ldraw: '45610',
      clash: false,
      why: 'The hub’s battery: LDraw’s keywords for 45610 say BrickLink 55422c01.',
    },
  ],
  [
    '39367pb01',
    {
      ldraw: '39367p01',
      clash: false,
      why: 'The 56 mm wheel: LDraw’s keywords for 39367p01 say BrickLink 39367pb01.',
    },
  ],
  [
    '49295pb01',
    {
      ldraw: '49295p01',
      clash: false,
      why: 'The 88 mm wheel: LDraw’s keywords for 49295p01 say BrickLink 49295pb01.',
    },
  ],
  // LDraw's 37308c01, 37316c01 and 37312c01 are the sensors with a coiled cable drawn, the
  // colour and distance sensors moved 49 and 60 LDU forward to make room for it. Studio's are the
  // sensors alone: in spike_transporter the colour sensor's two long pins (line 112 places it,
  // lines 109-110 the pins) are at x = ±20, z = 20 in its frame, through the holes 37308 has at
  // z = 0, and the distance sensor's pins are at x = 70, y = ±20, z = 0, at 37316's side holes.
  [
    '37308c01',
    {
      ldraw: '37308',
      clash: true,
      why: 'The colour sensor: LDraw’s keywords for 37308 say BrickLink 37308c01.',
    },
  ],
  [
    '37316c01',
    {
      ldraw: '37316',
      clash: true,
      why: 'The distance sensor: LDraw’s keywords for 37316 say BrickLink 37316c01.',
    },
  ],
  [
    '37312c01',
    {
      ldraw: '37312',
      clash: true,
      why: 'The force sensor: LDraw’s keywords for 37312 say BrickLink 37312c01.',
    },
  ],
]);

/**
 * Studio writes `0 CustomBrick` and `0 NumOfBricks: <n>` after each file's name and author, and
 * names the model's first file after its `.io` file (spike_transporter lines 1-6, PATI lines 1-7).
 * No other program is known to write them.
 */
export function isStudioExport(text: string): boolean {
  const head = text.slice(0, 2000).split(/\r?\n/, 12);
  return head.some((line) => /^0\s+(CustomBrick\b|NumOfBricks:)/.test(line.trim()));
}

/**
 * The LDraw library's name for a part a model places: Studio's names translated, the clashing
 * ones only in a file Studio exported.
 */
export function libraryName(name: string, fromStudio: boolean): string {
  const studio = STUDIO_NAMES.get(name);
  if (!studio || (studio.clash && !fromStudio)) return name;
  return studio.ldraw;
}

/** LDraw's colour codes used below (LDConfig.ldr). */
const WHITE = 15;
const YELLOW = 14;
const MEDIUM_AZURE = 322;

/**
 * The colour to draw a placed part in. Studio colours the SPIKE Prime hub and motors as BrickLink
 * does: the hub yellow, its bottom's colour, and the motors medium azure, their back's (both
 * exports above place them so; a white hub or motor gets Studio's "!" for a colour that does not
 * exist). Studio draws their case white (the maintainer's screenshot of Studio 2.26.10,
 * 2026-12-01; BrickLink names the medium motor "with White Top Housing", 54696c01). LDraw's parts
 * draw the placed colour on the case and keep their bottom and back their own colour (45601's
 * u9402 and u9474 are yellow, the motors' backs medium azure), so in a Studio export they are drawn
 * white.
 */
export function drawnColour(name: string, colour: number, fromStudio: boolean): number {
  if (!fromStudio) return colour;
  const known = knownPart(libraryName(name, true))?.part;
  if (known?.kind === 'hub' && known.label === 'SPIKE Prime hub' && colour === YELLOW) return WHITE;
  if (known?.kind === 'motor' && colour === MEDIUM_AZURE) return WHITE;
  return colour;
}
