/**
 * Pages on other sites that MatPilot links to. These are links a person follows; MatPilot itself
 * never fetches them (CLAUDE.md, hard constraint 3), so they need no place in the CSP.
 *
 * Checked on 2026-11-08 (the BrickLink pages were offline for maintenance that day; their URLs are
 * the ones BrickLink's own help centre links to).
 */

/** Pybricks: the firmware on the hub, its protocol, its compiler and its Python API. */
export const PYBRICKS = {
  site: 'https://pybricks.com',
  /** Pybricks Code; its menu has "Install Pybricks firmware" and "Restore LEGO® firmware" (seen 2026-12-23). */
  app: 'https://code.pybricks.com',
  installGuide: 'https://pybricks.com/learn/getting-started/install-pybricks/',
  whatYouNeed: 'https://pybricks.com/learn/getting-started/what-do-you-need/',
  linux: 'https://pybricks.com/project/pybricks-on-linux/',
  story: 'https://pybricks.com/learn/intro/story-mission/',
  github: 'https://github.com/pybricks',
  firmwareSource: 'https://github.com/pybricks/pybricks-micropython',
  sponsor: 'https://github.com/sponsors/pybricks',
  patreon: 'https://www.patreon.com/pybricks',
} as const;

/** BrickLink Studio, the LEGO Group's free building program, which exports LDraw files. */
export const STUDIO = {
  download: 'https://www.bricklink.com/v3/studio/download.page',
  exportHelp:
    'https://studiohelp.bricklink.com/hc/en-us/articles/6502197862679-Exporting-to-other-formats',
} as const;

/** The LDraw Parts Library: the shapes and sizes of LEGO parts (ADR 0017). */
export const LDRAW = {
  site: 'https://www.ldraw.org',
  /** Its licence summary, served beside the parts (scripts/vendor-assets.mjs). */
  readme: '/vendor/ldraw/CAreadme.txt',
  ccBy4: 'https://creativecommons.org/licenses/by/4.0/',
  ccBy2: 'https://creativecommons.org/licenses/by/2.0/',
} as const;

/** Every third-party licence the site redistributes, served with it (scripts/vendor-assets.mjs). */
export const NOTICE_FILE = '/NOTICE.txt';

/** Other open-source work MatPilot is built with (NOTICE has each licence). */
export const OTHER_CREDITS = [
  {
    name: 'Blockly',
    what: 'the block editor',
    url: 'https://github.com/RaspberryPiFoundation/blockly',
  },
  {
    name: 'CodeMirror and Lezer',
    what: 'the Python editor, and reading Python back into blocks',
    url: 'https://codemirror.net',
  },
  {
    name: 'MicroPython',
    what: 'running a program on a mat, in the browser',
    url: 'https://micropython.org',
  },
  { name: 'three.js', what: 'a LEGO® model in 3D', url: 'https://threejs.org' },
  { name: 'PDF.js', what: 'drawing a mat from its PDF', url: 'https://mozilla.github.io/pdf.js/' },
  { name: 'Rapier', what: 'objects the robot can push on a mat', url: 'https://rapier.rs' },
  {
    name: 'The Anthropic and OpenAI SDKs',
    what: 'the AI helper’s requests',
    url: 'https://github.com/anthropics/anthropic-sdk-typescript',
  },
  { name: 'Next.js and React', what: 'the pages', url: 'https://nextjs.org' },
] as const;

/**
 * For teachers: two children at one computer, the driver and the navigator (ADR 0060). A two-page
 * summary of the research, by the Raspberry Pi Foundation (2023; read on 2026-12-31).
 */
export const PAIR_PROGRAMMING =
  'https://static.raspberrypi.org/files/curriculum/quickreads/3-Pedagogy_Summary_Pair_Programming_V6_2023.pdf';

/** Who serves matpilot.org (ADR 0032), and its privacy policy (opened 2026-12-27). */
export const HOST = {
  name: 'Cloudflare',
  privacy: 'https://www.cloudflare.com/privacypolicy/',
} as const;

/** MatPilot's own source. */
export const MATPILOT_SOURCE = 'https://github.com/lumduan/matpilot';

/**
 * Where the copy for a school is got (ADR 0057): the page of one GitHub release, whose zip is put in
 * anew with each release of MatPilot, so this address never changes.
 */
export const SCHOOL_COPY = `${MATPILOT_SOURCE}/releases/tag/school-copy`;

/** Python's own downloads, for the computer that gives that copy to a room (opened 2026-12-31). */
export const PYTHON_DOWNLOADS = 'https://www.python.org/downloads/';
