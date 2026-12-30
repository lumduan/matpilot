/**
 * The help pictures of the sensors, the timer, the hub's buttons and tilt, and setting devices up
 * (../draw.ts; the maintainer's ask of 2026-12-14: "ภาพเคลื่อนไหวสื่อได้ดีกว่าตัวหนังสือ").
 *
 * A question (true or false) ends with a tick, as round 1's "sees" and "is closer than" do. A
 * block that gives a value shows it in a rounded box at the bottom right, the block's own shape,
 * changing as the sensor meets something: a colour, a reflection, a distance, newtons, light,
 * degrees or milliseconds. A set-up block plugs its device into its own port on the hub.
 *
 * The numbers are examples for the picture only ("about 95 % on white"), not measured.
 *
 * Browser-only when drawing: it makes DOM nodes.
 */
import {
  HUB,
  COLOURS,
  HEIGHT,
  WIDTH,
  colourOf,
  el,
  ghost,
  hub,
  label,
  play,
  pose,
  robot,
  tick,
} from '../kit';
import type { SceneColour, SceneGroup, SceneSource } from '../types';

const PORT_NAMES = ['A', 'B', 'C', 'D', 'E', 'F'] as const;
type Port = (typeof PORT_NAMES)[number];

const BUTTONS = ['LEFT', 'RIGHT', 'BLUETOOTH'] as const;
type HubButton = (typeof BUTTONS)[number];

/** A device a set-up block makes. */
export type Device = 'motor' | 'colour' | 'distance' | 'touch';

/** A scene of this group: what it shows, with the block's own values. */
export type SensorsScene = { readonly group: 'sensors' } &
  /** The touch sensor's button pushed in (3 newtons or more), then a tick. */
  (
    | { readonly kind: 'pressed' }
    /** The lightest touch on the touch sensor's button, then a tick. */
    | { readonly kind: 'touched' }
    /** The touch sensor pushed harder and harder, its newtons rising. */
    | { readonly kind: 'force' }
    /** The colour sensor over coloured patches, the colour it sees beside. */
    | { readonly kind: 'colour' }
    /** The colour sensor reaches a patch of `colour` (`NONE`: no colour), then a tick. */
    | { readonly kind: 'sees'; readonly colour: SceneColour }
    /** The colour sensor over white, grey and black, its reflection falling. */
    | { readonly kind: 'reflection' }
    /** A lamp getting brighter, the light the colour sensor sees rising. */
    | { readonly kind: 'ambient' }
    /** The robot nearing a wall, the distance falling. */
    | { readonly kind: 'distance' }
    /** The hub tilting front up (pitch) or side up (roll), its degrees rising. */
    | { readonly kind: 'tilt'; readonly axis: 'pitch' | 'roll' }
    /** One of the hub's buttons pressed, then a tick. */
    | { readonly kind: 'button'; readonly button: HubButton }
    /** A stopwatch counting milliseconds. */
    | { readonly kind: 'timer' }
    /** The stopwatch going back to 0. */
    | { readonly kind: 'timerReset' }
    /** The hub's six ports, A to F. */
    | { readonly kind: 'ports' }
    /** A device plugged into its port; a motor then turns its forward way. */
    | {
        readonly kind: 'plug';
        readonly device: Device;
        readonly port: Port;
        readonly clockwise: boolean;
      }
  );

// ---------------------------------------------------------------------------------------------
// Reading a block
// ---------------------------------------------------------------------------------------------

const TYPES = [
  'mp_sensor_pressed',
  'mp_sensor_color',
  'mp_sensor_reflection',
  'mp_sensor_distance',
  'mp_sensor_force',
  'mp_hub_tilt',
  'mp_hub_button',
  'mp_color_sees',
  'mp_color_reflection',
  'mp_color_ambient',
  'mp_ultrasonic_distance',
  'mp_force_pressed',
  'mp_force_touched',
  'mp_force_force',
  'mp_timer',
  'mp_timer_reset',
  'mp_setup',
  'mp_setup_motor',
  'mp_setup_color_sensor',
  'mp_setup_ultrasonic_sensor',
  'mp_setup_force_sensor',
] as const;

const oneOf = <T extends string>(options: readonly T[], value: string | null, fallback: T): T =>
  options.find((option) => option === value) ?? fallback;

/** A set-up block's device, and the port the toolbox would give it if the block had none. */
const SETUP_DEVICES: Readonly<Record<string, readonly [Device, Port]>> = {
  mp_setup_motor: ['motor', 'A'],
  mp_setup_color_sensor: ['colour', 'D'],
  mp_setup_ultrasonic_sensor: ['distance', 'E'],
  mp_setup_force_sensor: ['touch', 'F'],
};

function pick(source: SceneSource): SensorsScene | null {
  const scene = (kind: Exclude<SensorsScene['kind'], 'sees' | 'tilt' | 'button' | 'plug'>) =>
    ({ group: 'sensors', kind }) as SensorsScene;
  switch (source.type) {
    case 'mp_sensor_pressed':
    case 'mp_force_pressed':
      return scene('pressed');
    case 'mp_force_touched':
      return scene('touched');
    case 'mp_sensor_force':
    case 'mp_force_force':
      return scene('force');
    case 'mp_sensor_color':
      return scene('colour');
    case 'mp_color_sees':
      return { group: 'sensors', kind: 'sees', colour: source.field('COLOR') ?? 'RED' };
    case 'mp_sensor_reflection':
    case 'mp_color_reflection':
      return scene('reflection');
    case 'mp_color_ambient':
      return scene('ambient');
    case 'mp_sensor_distance':
    case 'mp_ultrasonic_distance':
      return scene('distance');
    case 'mp_hub_tilt':
      // The block's AXIS is hub.imu.tilt()'s index: 0 pitch, 1 roll (../../pybricks.ts).
      return {
        group: 'sensors',
        kind: 'tilt',
        axis: source.field('AXIS') === '1' ? 'roll' : 'pitch',
      };
    case 'mp_hub_button':
      return {
        group: 'sensors',
        kind: 'button',
        button: oneOf(BUTTONS, source.field('BUTTON'), 'LEFT'),
      };
    case 'mp_timer':
      return scene('timer');
    case 'mp_timer_reset':
      return scene('timerReset');
    case 'mp_setup':
      return scene('ports');
    default: {
      const setup = SETUP_DEVICES[source.type];
      if (!setup) return null;
      const [device, port] = setup;
      return {
        group: 'sensors',
        kind: 'plug',
        device,
        port: oneOf(PORT_NAMES, source.field('PORT'), port),
        clockwise: source.field('DIRECTION') !== 'COUNTERCLOCKWISE',
      };
    }
  }
}

// ---------------------------------------------------------------------------------------------
// What several pictures share
// ---------------------------------------------------------------------------------------------

/** A value held from one moment of the loop (0 to 1) until the next value's. */
type Step = readonly [value: string | number, from: number];

/**
 * Keyframes that hold each value of `property` from its moment until the next one's, then change
 * at once. The first step is at 0; the last is held to the end (what a still picture shows).
 */
function stepped(property: string, steps: readonly Step[]): Keyframe[] {
  const frames: Keyframe[] = [];
  steps.forEach(([value, from], index) => {
    const next = steps[index + 1]?.[1];
    frames.push({ [property]: value, offset: from });
    frames.push({ [property]: value, offset: next === undefined ? 1 : next - 0.004 });
  });
  return frames;
}

/** Visible from `from` until `to` (or the end) of the loop, hidden otherwise. */
const shownFrom = (from: number, to = 1): Keyframe[] =>
  stepped('opacity', [
    ...(from > 0 ? [[0, 0] as const] : []),
    [1, from],
    ...(to < 1 ? [[0, to] as const] : []),
  ]);

/** Paints a node in the theme's colours (CSS variables) or a light's colour (`COLOURS`). */
function paint(node: SVGElement, colours: { fill?: string; stroke?: string }): SVGElement {
  if (colours.fill) node.style.setProperty('fill', colours.fill);
  if (colours.stroke) node.style.setProperty('stroke', colours.stroke);
  return node;
}

/** A tick that appears at `at` of the loop and stays. */
function tickAt(svg: SVGSVGElement, x: number, y: number, at: number, duration: number): void {
  const yes = tick(x, y);
  svg.append(yes);
  play(yes, shownFrom(at), duration);
}

/**
 * The value the block gives, in a rounded box at the bottom right (a value block's own shape):
 * each step's value in turn.
 */
function reading(svg: SVGSVGElement, steps: readonly Step[], duration: number, width = 50): void {
  const x = WIDTH - 8 - width;
  const y = HEIGHT - 25;
  svg.append(el('rect', { x, y, width, height: 18, rx: 9, class: 'bh-clock' }));
  steps.forEach(([text, from], index) => {
    const to = steps[index + 1]?.[1] ?? 1;
    const node = el(
      'text',
      { x: x + width / 2, y: y + 13, class: 'bh-question-mark', 'text-anchor': 'middle' },
      String(text),
    );
    svg.append(node);
    play(node, shownFrom(from, to), duration);
  });
}

/** A path drawn from its start to its end between two moments (its length is 1). */
function drawAlong(
  node: SVGPathElement | SVGLineElement,
  from: number,
  to: number,
  duration: number,
) {
  node.setAttribute('pathLength', '1');
  node.setAttribute('stroke-dasharray', '1 1');
  // Drawn in full when still: the dash offset is 0 unless the animation moves it. Hidden until it
  // starts, or a round line cap would show as a dot.
  play(
    node,
    [
      { strokeDashoffset: 1, opacity: 0, offset: 0 },
      { strokeDashoffset: 1, opacity: 0, offset: from - 0.004 },
      { strokeDashoffset: 1, opacity: 1, offset: from },
      { strokeDashoffset: 0, opacity: 1, offset: to },
      { strokeDashoffset: 0, opacity: 1, offset: 1 },
    ],
    duration,
  );
}

// ---------------------------------------------------------------------------------------------
// The colour sensor under the robot: colours, reflection, and "sees"
// ---------------------------------------------------------------------------------------------

/** Where the robot drives over three patches, facing right: its middle's y and the patches' x. */
const ROW_Y = 36;
const PATCH_X = [44, 80, 116] as const;
/** The front sensor is this far ahead of the robot's middle (kit's robot, scaled 1.3). */
const SENSOR_AHEAD = 19.5;
/** When the robot leaves a patch and reaches the next one, as parts of the loop. */
const LEAVE = [0.22, 0.56] as const;
const HOP = 0.12;

/**
 * Three patches in a row and the robot driving over them, stopping on each. Returns the robot's
 * sensor and the moments its sensor leaves a patch and reaches the next.
 */
function overPatches(
  svg: SVGSVGElement,
  patch: (x: number, index: number) => void,
  duration: number,
): { sensor: SVGElement | null; leaves: number[]; reaches: number[] } {
  PATCH_X.forEach((x, index) => patch(x, index));
  const at = (index: number) => pose(PATCH_X[index]! - SENSOR_AHEAD, ROW_Y, 90);
  const body = robot('front');
  svg.append(ghost(PATCH_X[0] - SENSOR_AHEAD, ROW_Y, 90), body);
  play(
    body,
    [
      { transform: at(0), offset: 0 },
      { transform: at(0), offset: LEAVE[0] },
      { transform: at(1), offset: LEAVE[0] + HOP },
      { transform: at(1), offset: LEAVE[1] },
      { transform: at(2), offset: LEAVE[1] + HOP },
      { transform: at(2), offset: 1 },
    ],
    duration,
  );
  // The patches are 22 wide and 36 apart: the sensor is off a patch for the middle of each hop.
  const leaves = LEAVE.map((from) => from + HOP * (11 / 36));
  const reaches = LEAVE.map((from) => from + HOP * (25 / 36));
  const sensor = body.querySelector('.bh-sensor');
  return { sensor: sensor instanceof SVGElement ? sensor : null, leaves, reaches };
}

const patchAt = (svg: SVGSVGElement, x: number, fill: string) =>
  svg.append(
    el('rect', { x: x - 11, y: ROW_Y - 26, width: 22, height: 54, rx: 3, fill, class: 'bh-patch' }),
  );

function colours(svg: SVGSVGElement): void {
  const duration = 4400;
  const names = ['RED', 'GREEN', 'BLUE'] as const;
  const { sensor, leaves, reaches } = overPatches(
    svg,
    (x, index) => patchAt(svg, x, colourOf(names[index]!)),
    duration,
  );
  // What the sensor sees: each patch's colour, and no colour between them (the sensor grey, as
  // round 1's, and the swatch empty).
  const seen = (none: string): Step[] => [
    [colourOf(names[0]), 0],
    [none, leaves[0]!],
    [colourOf(names[1]), reaches[0]!],
    [none, leaves[1]!],
    [colourOf(names[2]), reaches[1]!],
  ];
  if (sensor) play(sensor, stepped('fill', seen('var(--muted)')), duration);
  // The value: a swatch in the value's rounded box.
  const width = 44;
  const x = WIDTH - 8 - width;
  const y = HEIGHT - 25;
  svg.append(el('rect', { x, y, width, height: 18, rx: 9, class: 'bh-clock' }));
  const swatch = el('rect', {
    x: x + 10,
    y: y + 4,
    width: width - 20,
    height: 10,
    rx: 2.5,
    class: 'bh-patch',
  });
  svg.append(swatch);
  play(swatch, stepped('fill', seen('var(--surface)')), duration);
}

function reflection(svg: SVGSVGElement): void {
  const duration = 4400;
  const { reaches } = overPatches(
    svg,
    (x, index) => {
      if (index === 2) {
        patchAt(svg, x, COLOURS.BLACK!);
        return;
      }
      patchAt(svg, x, COLOURS.WHITE!);
      // Grey: half black over white, the same grey in the light and the dark theme.
      if (index === 1) {
        svg.append(
          el('rect', {
            x: x - 11,
            y: ROW_Y - 26,
            width: 22,
            height: 54,
            rx: 3,
            fill: COLOURS.BLACK!,
            opacity: 0.5,
          }),
        );
      }
    },
    duration,
  );
  reading(
    svg,
    [
      ['95 %', 0],
      ['50 %', reaches[0]!],
      ['5 %', reaches[1]!],
    ],
    duration,
    44,
  );
}

/** Round 1's "sees" (../draw.ts), for the Advanced block: the robot reaches a patch, a tick. */
function sees(svg: SVGSVGElement, colour: SceneColour): void {
  const duration = 3000;
  const none = colour === 'NONE';
  svg.append(
    el('rect', {
      x: 58,
      y: 10,
      width: 44,
      height: 24,
      rx: 3,
      // No colour: an empty patch, only its outline.
      ...(none ? { class: 'bh-track' } : { fill: colourOf(colour), class: 'bh-patch' }),
    }),
  );
  const body = robot('front');
  svg.append(ghost(80, 74, 0), body);
  play(
    body,
    [
      { transform: pose(80, 74, 0), offset: 0 },
      { transform: pose(80, 74, 0), offset: 0.12 },
      { transform: pose(80, 37, 0), offset: 0.6 },
      { transform: pose(80, 37, 0), offset: 1 },
    ],
    duration,
  );
  const sensor = body.querySelector('.bh-sensor');
  if (sensor instanceof SVGElement && !none) {
    play(
      sensor,
      stepped('fill', [
        ['var(--muted)', 0],
        [colourOf(colour), 0.6],
      ]),
      duration,
    );
  }
  tickAt(svg, 116, 24, 0.64, duration);
}

// ---------------------------------------------------------------------------------------------
// Light, and distance
// ---------------------------------------------------------------------------------------------

/** The colour sensor seen from the front: its square face and its round lens. */
function colourSensor(x: number, y: number, size = 26): SVGGElement {
  const half = size / 2;
  return el(
    'g',
    {},
    el('rect', { x: x - half, y: y - half, width: size, height: size, rx: 5, class: 'bh-hub' }),
    el('circle', { cx: x, cy: y, r: size * 0.27, class: 'bh-wheel' }),
    el('circle', { cx: x, cy: y, r: size * 0.15, class: 'bh-sensor' }),
  );
}

function ambient(svg: SVGSVGElement): void {
  const duration = 4000;
  const cx = 40;
  const cy = 36;
  const brightness: readonly (readonly [number, string, number])[] = [
    // How bright the lamp is, what the sensor says, from when.
    [0.08, '5 %', 0],
    [0.4, '30 %', 0.2],
    [0.7, '60 %', 0.38],
    [1, '90 %', 0.56],
  ];
  const yellow = colourOf('YELLOW');
  // The glow round the bulb, and its rays.
  const halo = paint(el('circle', { cx, cy, r: 24 }), { fill: yellow });
  const rays = el('g', {});
  for (let index = 0; index < 8; index += 1) {
    const angle = (index * Math.PI) / 4;
    const [sin, cos] = [Math.sin(angle), Math.cos(angle)];
    rays.append(
      el('line', {
        x1: (cx + 16 * cos).toFixed(1),
        y1: (cy + 16 * sin).toFixed(1),
        x2: (cx + 22 * cos).toFixed(1),
        y2: (cy + 22 * sin).toFixed(1),
        'stroke-width': 2.4,
        'stroke-linecap': 'round',
      }),
    );
  }
  paint(rays, { stroke: yellow });
  const bulb = el('circle', { cx, cy, r: 11, class: 'bh-clock' });
  const light = paint(el('circle', { cx, cy, r: 9 }), { fill: yellow });
  svg.append(
    halo,
    rays,
    bulb,
    light,
    el('rect', { x: cx - 6, y: cy + 10, width: 12, height: 9, rx: 2, class: 'bh-wheel' }),
  );
  play(
    halo,
    stepped(
      'opacity',
      brightness.map(([level, , from]) => [level * 0.3, from]),
    ),
    duration,
  );
  play(
    rays,
    stepped(
      'opacity',
      brightness.map(([level, , from]) => [level, from]),
    ),
    duration,
  );
  play(
    light,
    stepped(
      'opacity',
      brightness.map(([level, , from]) => [0.15 + level * 0.85, from]),
    ),
    duration,
  );
  // The light reaching the sensor.
  svg.append(
    el('path', { d: 'M74 36 H94 M88 31 l6 5 l-6 5', class: 'bh-arrow' }),
    colourSensor(118, 36),
  );
  reading(
    svg,
    brightness.map(([, said, from]) => [said, from]),
    duration,
    44,
  );
}

function distance(svg: SVGSVGElement): void {
  const duration = 3600;
  const y = 36;
  const wall = 142;
  // 0.2 px a millimetre, as round 1's "is closer than": 500 mm away at x 24, 100 mm at x 104.
  const at = (mm: number) => wall - 18 - mm * 0.2;
  const start = 0.1;
  const end = 0.7;
  svg.append(el('rect', { x: wall, y: 6, width: 8, height: 62, rx: 2, class: 'bh-wall' }));
  svg.append(ghost(at(500), y, 90));
  const body = robot();
  svg.append(body);
  const frames: Keyframe[] = [
    { transform: pose(at(500), y, 90), offset: 0 },
    { transform: pose(at(500), y, 90), offset: start },
    { transform: pose(at(100), y, 90), offset: end },
    { transform: pose(at(100), y, 90), offset: 1 },
  ];
  play(body, frames, duration);
  // The sensor's sound going out to the wall, from wherever the robot is.
  const waves = el('g', {});
  for (const radius of [6, 11, 16]) {
    waves.append(
      el('path', {
        d: `M${20 + radius * 0.4} ${-radius} A${radius} ${radius} 0 0 1 ${20 + radius * 0.4} ${radius}`,
        class: 'bh-wave',
      }),
    );
  }
  svg.append(waves);
  play(
    waves,
    frames.map((frame) => ({
      ...frame,
      transform: String(frame.transform).replace(/rotate\([^)]*\)/, ''),
    })),
    duration,
  );
  // The robot moves evenly, so each hundred millimetres takes a quarter of the drive.
  const steps: Step[] = [500, 400, 300, 200, 100].map((mm, index) => [
    `${mm} mm`,
    index === 0 ? 0 : start + ((end - start) * index) / 4,
  ]);
  reading(svg, steps, duration, 60);
}

// ---------------------------------------------------------------------------------------------
// The touch sensor
// ---------------------------------------------------------------------------------------------

/** Where the touch sensor's button face is when out, the sensor seen from the side. */
const BUTTON_X = 70;
const BUTTON_Y = 40;
/** How far the button goes in when pushed all the way. */
const TRAVEL = 8;

/** The touch sensor from the side, on its cable, its button to the right; the button. */
function touchSensor(svg: SVGSVGElement): SVGElement {
  const left = BUTTON_X - 44;
  const button = el('rect', {
    x: BUTTON_X - 14,
    y: BUTTON_Y - 9,
    width: 14,
    height: 18,
    rx: 3,
    class: 'bh-wheel',
  });
  // The button first: pushed in, it goes under the body.
  svg.append(
    el('line', { x1: 8, y1: BUTTON_Y, x2: left, y2: BUTTON_Y, class: 'bh-hand' }),
    button,
    el('rect', { x: left, y: BUTTON_Y - 17, width: 32, height: 34, rx: 5, class: 'bh-motor' }),
    // Two of its pin holes.
    el('circle', { cx: left + 9, cy: BUTTON_Y - 8, r: 2.6, class: 'bh-hub' }),
    el('circle', { cx: left + 9, cy: BUTTON_Y + 8, r: 2.6, class: 'bh-hub' }),
  );
  return button;
}

/**
 * A pointing hand, its finger to the left, its tip at (0, 0): drawn in outline, the curled
 * fingers under the pointing one, and a sleeve.
 */
function finger(): SVGGElement {
  const outline = { fill: 'var(--surface)', stroke: 'var(--text)' };
  const hand = paint(
    el('path', {
      d: 'M5 -5 H25 Q28 -9 34 -9 H45 Q51 -9 51 -3 V14 Q51 21 44 21 H31 Q25 21 25 15 V5 H5 A5 5 0 0 1 5 -5 Z',
      'stroke-width': 1.6,
      'stroke-linejoin': 'round',
    }),
    outline,
  );
  const curled = paint(
    el('path', { d: 'M27 5 H40 M28 13 H40', fill: 'none', 'stroke-width': 1.2 }),
    { stroke: 'var(--text)' },
  );
  const sleeve = el('rect', { x: 50, y: -8, width: 14, height: 28, rx: 2.5, class: 'bh-body' });
  return el('g', {}, sleeve, hand, curled);
}

/** The finger's place: its tip `dx` right of the button's face when out. */
const fingerAt = (dx: number) => `translate(${(BUTTON_X + dx).toFixed(1)}px, ${BUTTON_Y}px)`;
/** The button pushed `depth` in. */
const buttonIn = (depth: number) => `translate(${(-depth).toFixed(1)}px, 0px)`;

function pressed(svg: SVGSVGElement): void {
  const duration = 3200;
  const button = touchSensor(svg);
  const hand = finger();
  svg.append(hand);
  play(
    hand,
    [
      { transform: fingerAt(16), offset: 0 },
      { transform: fingerAt(16), offset: 0.15, easing: 'ease-in' },
      { transform: fingerAt(0), offset: 0.3 },
      { transform: fingerAt(-TRAVEL), offset: 0.42 },
      { transform: fingerAt(-TRAVEL), offset: 1 },
    ],
    duration,
  );
  play(
    button,
    [
      { transform: buttonIn(0), offset: 0 },
      { transform: buttonIn(0), offset: 0.3 },
      { transform: buttonIn(TRAVEL), offset: 0.42 },
      { transform: buttonIn(TRAVEL), offset: 1 },
    ],
    duration,
  );
  tickAt(svg, 112, 16, 0.46, duration);
  // Pressed means pushed in with 3 newtons or more: ForceSensor.pressed(force=3), cited in
  // ../../pybricks.ts.
  svg.append(label('≥ 3 N'));
}

function touched(svg: SVGSVGElement): void {
  const duration = 3200;
  touchSensor(svg);
  const hand = finger();
  svg.append(hand);
  // Slowly, and only just touching: the button stays out.
  play(
    hand,
    [
      { transform: fingerAt(20), offset: 0 },
      { transform: fingerAt(20), offset: 0.12, easing: 'ease-out' },
      { transform: fingerAt(0), offset: 0.5 },
      { transform: fingerAt(0), offset: 1 },
    ],
    duration,
  );
  // Little lines round the touch.
  const touch = el('g', {});
  for (const [dx, dy] of [
    [-3, -1],
    [0, -1],
    [3, -1],
    [-3, 1],
    [0, 1],
    [3, 1],
  ] as const) {
    touch.append(
      el('line', {
        x1: BUTTON_X + dx * 0.8,
        y1: BUTTON_Y + dy * 11,
        x2: BUTTON_X + dx * 1.6,
        y2: BUTTON_Y + dy * 16,
        class: 'bh-wave',
      }),
    );
  }
  svg.append(touch);
  play(touch, shownFrom(0.5), duration);
  tickAt(svg, 112, 16, 0.54, duration);
}

function force(svg: SVGSVGElement): void {
  const duration = 4000;
  const button = touchSensor(svg);
  const hand = finger();
  svg.append(hand);
  // Harder and harder: the button goes in a little more each time, and the newtons rise.
  const newtons = [0, 2, 4, 6, 8];
  const moments = [0, 0.24, 0.4, 0.56, 0.72];
  const depth = (index: number) => (TRAVEL * index) / (newtons.length - 1);
  const handFrames: Keyframe[] = [
    { transform: fingerAt(16), offset: 0 },
    { transform: fingerAt(16), offset: 0.06, easing: 'ease-in' },
    { transform: fingerAt(0), offset: 0.18 },
  ];
  const buttonFrames: Keyframe[] = [
    { transform: buttonIn(0), offset: 0 },
    { transform: buttonIn(0), offset: 0.18 },
  ];
  moments.forEach((at, index) => {
    if (index === 0) return;
    handFrames.push(
      { transform: fingerAt(-depth(index - 1)), offset: at - 0.05 },
      { transform: fingerAt(-depth(index)), offset: at },
    );
    buttonFrames.push(
      { transform: buttonIn(depth(index - 1)), offset: at - 0.05 },
      { transform: buttonIn(depth(index)), offset: at },
    );
  });
  handFrames.push({ transform: fingerAt(-TRAVEL), offset: 1 });
  buttonFrames.push({ transform: buttonIn(TRAVEL), offset: 1 });
  play(hand, handFrames, duration);
  play(button, buttonFrames, duration);
  reading(
    svg,
    newtons.map((value, index) => [`${value} N`, moments[index]!]),
    duration,
    40,
  );
}

// ---------------------------------------------------------------------------------------------
// The hub: its buttons, its tilt
// ---------------------------------------------------------------------------------------------

/** The hub's left and right buttons beside the centre one, and the Bluetooth button. */
function hubButtons(
  svg: SVGSVGElement,
): Record<HubButton, { x: number; y: number; node: SVGElement }> {
  hub(svg);
  // Each button drawn round its own middle, so pressing can shrink it in place.
  const at = (x: number, y: number, node: SVGElement) => {
    const holder = el('g', { transform: `translate(${x} ${y})` }, node);
    svg.append(holder);
    return { x, y, node };
  };
  return {
    LEFT: at(
      HUB.left.x,
      HUB.left.y,
      el('path', { d: 'M-5 0 L3 -6 L3 6 Z', class: 'bh-button', 'stroke-linejoin': 'round' }),
    ),
    RIGHT: at(
      HUB.right.x,
      HUB.right.y,
      el('path', { d: 'M5 0 L-3 -6 L-3 6 Z', class: 'bh-button', 'stroke-linejoin': 'round' }),
    ),
    BLUETOOTH: at(
      HUB.bluetooth.x,
      HUB.bluetooth.y,
      el('circle', { cx: 0, cy: 0, r: HUB.bluetooth.r, class: 'bh-button' }),
    ),
  };
}

function hubButton(svg: SVGSVGElement, which: HubButton): void {
  const duration = 3000;
  const buttons = hubButtons(svg);
  const { x, y, node } = buttons[which];
  const press = 0.3;
  play(
    node,
    [
      { transform: 'scale(1)', fill: 'var(--muted)', offset: 0 },
      { transform: 'scale(1)', fill: 'var(--muted)', offset: press - 0.04 },
      { transform: 'scale(0.75)', fill: 'var(--accent)', offset: press },
      { transform: 'scale(1)', fill: 'var(--accent)', offset: press + 0.1 },
      { transform: 'scale(1)', fill: 'var(--accent)', offset: 1 },
    ],
    duration,
  );
  // A ring round the pressed button, which stays, and one going out from it.
  const ringAt = (size: number) => {
    const ring = el('circle', { cx: 0, cy: 0, r: size, class: 'bh-wave' });
    svg.append(el('g', { transform: `translate(${x} ${y})` }, ring));
    return ring;
  };
  const size = which === 'BLUETOOTH' ? 6 : 9;
  play(
    ringAt(size),
    [
      { transform: 'scale(0.6)', opacity: 0, offset: 0 },
      { transform: 'scale(0.6)', opacity: 0, offset: press },
      { transform: 'scale(1)', opacity: 1, offset: press + 0.08 },
      { transform: 'scale(1)', opacity: 1, offset: 1 },
    ],
    duration,
  );
  play(
    ringAt(size),
    [
      { transform: 'scale(1)', opacity: 0, offset: 0 },
      { transform: 'scale(1)', opacity: 0, offset: press + 0.04 },
      { transform: 'scale(1.1)', opacity: 1, offset: press + 0.08 },
      { transform: 'scale(1.9)', opacity: 0, offset: press + 0.34 },
      { transform: 'scale(1.9)', opacity: 0, offset: 1 },
    ],
    duration,
  );
  // The tick on the side away from the button.
  tickAt(svg, which === 'LEFT' ? 132 : 28, which === 'BLUETOOTH' ? 20 : 48, press + 0.1, duration);
}

/**
 * The course robot from the side (pitch: its front, the nose, to the right) or from behind (roll),
 * drawn from the point it tips over: the back's touch on the floor, or the right wheel's.
 */
function sideways(axis: 'pitch' | 'roll', reach: number): SVGGElement {
  if (axis === 'pitch') {
    return el(
      'g',
      {},
      // Its underside's line, to measure the tilt against the floor.
      el('line', { x1: 0, y1: 0, x2: reach, y2: 0, class: 'bh-track' }),
      el('rect', { x: 0, y: -26, width: 60, height: 17, rx: 4, class: 'bh-body' }),
      el('path', { d: 'M54 -17.5 L46 -22.5 L46 -12.5 Z', class: 'bh-nose' }),
      el('circle', { cx: 44, cy: -7, r: 7, class: 'bh-wheel' }),
      el('circle', { cx: 7, cy: -3.5, r: 3.5, class: 'bh-wheel' }),
    );
  }
  return el(
    'g',
    {},
    el('line', { x1: 0, y1: 0, x2: -reach, y2: 0, class: 'bh-track' }),
    el('rect', { x: -48, y: -32, width: 40, height: 26, rx: 5, class: 'bh-body' }),
    el('rect', { x: -56, y: -20, width: 7, height: 20, rx: 2, class: 'bh-wheel' }),
    el('rect', { x: -7, y: -20, width: 7, height: 20, rx: 2, class: 'bh-wheel' }),
  );
}

function tilt(svg: SVGSVGElement, axis: 'pitch' | 'roll'): void {
  const duration = 3600;
  const floor = 62;
  const pitch = axis === 'pitch';
  // Pitch tips the front up round the back; roll tips the left side up round the right wheel.
  const pivot = pitch ? { x: 34, y: floor } : { x: 104, y: floor };
  const most = 20;
  const sign = pitch ? -1 : 1;
  svg.append(el('line', { x1: 14, y1: floor, x2: WIDTH - 14, y2: floor, class: 'bh-floor' }));
  // The angle, an arc between the floor and the robot's underside, beyond its wheels.
  const radius = pitch ? 58 : 64;
  const toward = pitch ? 1 : -1;
  const end = (most * Math.PI) / 180;
  const arc = el('path', {
    d: `M${pivot.x + toward * radius} ${pivot.y} A${radius} ${radius} 0 0 ${pitch ? 0 : 1} ${(pivot.x + toward * radius * Math.cos(end)).toFixed(1)} ${(pivot.y - radius * Math.sin(end)).toFixed(1)}`,
    class: 'bh-wave',
  });
  svg.append(arc);
  const body = sideways(axis, radius + 8);
  svg.append(body);
  const start = 0.12;
  const stop = 0.62;
  const turned = (degrees: number) =>
    `translate(${pivot.x}px, ${pivot.y}px) rotate(${(sign * degrees).toFixed(1)}deg)`;
  play(
    body,
    [
      { transform: turned(0), offset: 0 },
      { transform: turned(0), offset: start },
      { transform: turned(most), offset: stop },
      { transform: turned(most), offset: 1 },
    ],
    duration,
  );
  drawAlong(arc, start, stop, duration);
  // It tips evenly, so each 5° takes a quarter of the tipping.
  const steps: Step[] = [0, 5, 10, 15, 20].map((degrees, index) => [
    `${degrees}°`,
    index === 0 ? 0 : start + ((stop - start) * index) / 4,
  ]);
  reading(svg, steps, duration, 40);
}

// ---------------------------------------------------------------------------------------------
// The timer
// ---------------------------------------------------------------------------------------------

/** A stopwatch: its face, its top button, and its hand (turned round the middle). */
function stopwatch(svg: SVGSVGElement): {
  hand: SVGElement;
  button: SVGElement;
  cx: number;
  cy: number;
} {
  const cx = 56;
  const cy = 50;
  const button = el('rect', {
    x: cx - 6,
    y: cy - 37,
    width: 12,
    height: 5,
    rx: 1.5,
    class: 'bh-wheel',
  });
  svg.append(
    button,
    el('rect', { x: cx - 2.5, y: cy - 33, width: 5, height: 6, class: 'bh-wheel' }),
    el('circle', { cx, cy, r: 28, class: 'bh-clock' }),
  );
  // The face's marks: four long, eight short.
  for (let index = 0; index < 12; index += 1) {
    const angle = (index * Math.PI) / 6;
    const inner = index % 3 === 0 ? 19 : 22;
    svg.append(
      el('line', {
        x1: (cx + inner * Math.sin(angle)).toFixed(1),
        y1: (cy - inner * Math.cos(angle)).toFixed(1),
        x2: (cx + 24 * Math.sin(angle)).toFixed(1),
        y2: (cy - 24 * Math.cos(angle)).toFixed(1),
        class: 'bh-floor',
        'stroke-width': index % 3 === 0 ? 2 : 1,
      }),
    );
  }
  const holder = el('g', { transform: `translate(${cx} ${cy})` });
  const hand = el('line', { x1: 0, y1: 0, x2: 0, y2: -20, class: 'bh-hand' });
  holder.append(hand);
  svg.append(holder, el('circle', { cx, cy, r: 3, class: 'bh-mark' }));
  return { hand, button, cx, cy };
}

function timer(svg: SVGSVGElement): void {
  const duration = 3800;
  const { hand } = stopwatch(svg);
  // A turn of the hand each second: 1000 ms each time it passes the top.
  const counting = 3000 / duration;
  play(
    hand,
    [
      { transform: 'rotate(0deg)', offset: 0 },
      { transform: 'rotate(1080deg)', offset: counting },
      { transform: 'rotate(1080deg)', offset: 1 },
    ],
    duration,
  );
  const steps: Step[] = [0, 500, 1000, 1500, 2000, 2500, 3000].map((ms, index) => [
    `${ms} ms`,
    (index * 500) / duration,
  ]);
  reading(svg, steps, duration, 62);
}

function timerReset(svg: SVGSVGElement): void {
  const duration = 3600;
  const { hand, button, cx, cy } = stopwatch(svg);
  // Where the hand was, faintly.
  const before = el('line', { x1: 0, y1: 0, x2: 0, y2: -20, class: 'bh-hand' });
  before.style.transform = 'rotate(270deg)';
  svg.append(el('g', { transform: `translate(${cx} ${cy})`, class: 'bh-ghost' }, before));
  const press = 0.36;
  play(
    hand,
    [
      { transform: 'rotate(180deg)', offset: 0 },
      { transform: 'rotate(270deg)', offset: press },
      { transform: 'rotate(270deg)', offset: press + 0.04, easing: 'ease-out' },
      { transform: 'rotate(0deg)', offset: press + 0.14 },
      { transform: 'rotate(0deg)', offset: 1 },
    ],
    duration,
  );
  play(
    button,
    [
      { transform: 'translate(0px, 0px)', offset: 0 },
      { transform: 'translate(0px, 0px)', offset: press - 0.04 },
      { transform: 'translate(0px, 3px)', offset: press },
      { transform: 'translate(0px, 3px)', offset: press + 0.06 },
      { transform: 'translate(0px, 0px)', offset: press + 0.1 },
      { transform: 'translate(0px, 0px)', offset: 1 },
    ],
    duration,
  );
  reading(
    svg,
    [
      ['2000 ms', 0],
      ['2500 ms', press / 2],
      ['0 ms', press + 0.08],
    ],
    duration,
    62,
  );
}

// ---------------------------------------------------------------------------------------------
// Setting up: the hub's ports, and a device plugged in
// ---------------------------------------------------------------------------------------------

/** Each port's socket on the hub's edge, where the real one is: A, C, E left. */
const socket = (row: number, left: boolean) => ({
  x: HUB.edges[left ? 0 : 1],
  y: HUB.portY(row),
  left,
});
const SOCKETS: Readonly<Record<Port, { x: number; y: number; left: boolean }>> = {
  A: socket(0, true),
  B: socket(0, false),
  C: socket(1, true),
  D: socket(1, false),
  E: socket(2, true),
  F: socket(2, false),
};

/** The hub with its six ports, each a socket with its letter; returns them to light. */
function hubWithPorts(
  svg: SVGSVGElement,
): Record<Port, { socket: SVGElement; letter: SVGElement }> {
  hub(svg);
  const ports = {} as Record<Port, { socket: SVGElement; letter: SVGElement }>;
  for (const port of PORT_NAMES) {
    const { x, y } = SOCKETS[port];
    const socket = el('rect', {
      x: x - 6,
      y: y - 6.3,
      width: 12,
      height: 12.6,
      rx: 2.5,
      class: 'bh-hub',
    });
    const letter = paint(
      el('text', { x, y: y + 3.5, class: 'bh-label', 'text-anchor': 'middle' }, port),
      { fill: 'var(--muted)' },
    );
    letter.style.fontSize = '10px';
    svg.append(socket, letter);
    ports[port] = { socket, letter };
  }
  return ports;
}

/** Lights a port from a moment of the loop on. */
function lightPort(
  port: { socket: SVGElement; letter: SVGElement },
  from: number,
  duration: number,
): void {
  play(
    port.socket,
    stepped('fill', [
      ['var(--surface)', 0],
      ['var(--accent)', from],
    ]),
    duration,
  );
  play(
    port.letter,
    stepped('fill', [
      ['var(--muted)', 0],
      ['var(--accent-text)', from],
    ]),
    duration,
  );
}

function ports(svg: SVGSVGElement): void {
  const duration = 3600;
  const sockets = hubWithPorts(svg);
  PORT_NAMES.forEach((port, index) => lightPort(sockets[port], 0.1 + index * 0.1, duration));
}

/** A device drawn simply round (0, 0), at most 24 wide; `outward` is -1 on the left, 1 right. */
function device(kind: Device, outward: number): { node: SVGGElement; turning: SVGElement | null } {
  switch (kind) {
    case 'motor': {
      const turning = el(
        'g',
        {},
        el('path', {
          d: 'M-1.6 -6 H1.6 V-1.6 H6 V1.6 H1.6 V6 H-1.6 V1.6 H-6 V-1.6 H-1.6 Z',
          class: 'bh-axle',
        }),
        el('circle', { cx: 0, cy: -8.6, r: 1.8, class: 'bh-mark' }),
      );
      const node = el(
        'g',
        {},
        el('circle', { cx: 0, cy: 0, r: 12, class: 'bh-motor' }),
        el('circle', { cx: 0, cy: 0, r: 8.6, class: 'bh-motor-face' }),
        turning,
      );
      return { node, turning };
    }
    case 'colour': {
      const node = el('g', {});
      node.append(colourSensor(0, 0, 22));
      return { node, turning: null };
    }
    case 'distance':
      return {
        node: el(
          'g',
          {},
          el('rect', { x: -12, y: -8, width: 24, height: 16, rx: 6, class: 'bh-hub' }),
          ...[-5.5, 5.5].flatMap((cx) => [
            el('circle', { cx, cy: 0, r: 4.6, class: 'bh-wheel' }),
            el('circle', { cx, cy: 0, r: 2.2, class: 'bh-sensor' }),
          ]),
        ),
        turning: null,
      };
    case 'touch':
      // From the side, as the touch sensor's own pictures draw it, its button facing away from
      // the hub.
      return {
        node: el(
          'g',
          {},
          el('rect', {
            x: outward < 0 ? -15 : 7,
            y: -6,
            width: 8,
            height: 12,
            rx: 2,
            class: 'bh-wheel',
          }),
          el('rect', { x: -9, y: -10, width: 18, height: 20, rx: 3.5, class: 'bh-motor' }),
          el('circle', { cx: -outward * 4, cy: -4.5, r: 1.8, class: 'bh-hub' }),
          el('circle', { cx: -outward * 4, cy: 4.5, r: 1.8, class: 'bh-hub' }),
        ),
        turning: null,
      };
  }
}

/** A curved arrow round a motor, the way it turns forward. */
function wayArrow(x: number, y: number, clockwise: boolean): SVGPathElement {
  const r = 16;
  const from = clockwise ? -150 : -30;
  const to = clockwise ? -30 : -150;
  const point = (degrees: number) => {
    const angle = (degrees * Math.PI) / 180;
    return [x + r * Math.cos(angle), y + r * Math.sin(angle)] as const;
  };
  const [x1, y1] = point(from);
  const [x2, y2] = point(to);
  // The arrowhead, along the circle at the end.
  const along = clockwise ? 1 : -1;
  const tip = ((to + along * 4) * Math.PI) / 180;
  const back = ((to - along * 16) * Math.PI) / 180;
  const head = [
    [x + (r + 4) * Math.cos(back), y + (r + 4) * Math.sin(back)],
    [x + r * Math.cos(tip), y + r * Math.sin(tip)],
    [x + (r - 4) * Math.cos(back), y + (r - 4) * Math.sin(back)],
  ]
    .map(([px, py]) => `${px!.toFixed(1)} ${py!.toFixed(1)}`)
    .join(' L');
  return el('path', {
    d: `M${x1.toFixed(1)} ${y1.toFixed(1)} A${r} ${r} 0 0 ${clockwise ? 1 : 0} ${x2.toFixed(1)} ${y2.toFixed(1)} M${head}`,
    class: 'bh-arrow',
  });
}

function plug(svg: SVGSVGElement, kind: Device, port: Port, clockwise: boolean): void {
  const duration = 3400;
  const sockets = hubWithPorts(svg);
  const { x, y, left } = SOCKETS[port];
  const outward = left ? -1 : 1;
  const dx = x + outward * 32;
  // The cable from the device into the socket, drawn as it is plugged in (from under the device).
  const cable = el('line', {
    x1: dx - outward * 8,
    y1: y,
    x2: x + outward * 5,
    y2: y,
    class: 'bh-hand',
  });
  svg.append(cable);
  const { node, turning } = device(kind, outward);
  node.setAttribute('transform', `translate(${dx} ${y})`);
  svg.append(node);
  const plugged = 0.4;
  drawAlong(cable, 0.12, plugged, duration);
  lightPort(sockets[port], plugged, duration);
  if (kind === 'motor' && turning) {
    // Then the motor turns its forward way, as the block says.
    const way = clockwise ? 1 : -1;
    play(
      turning,
      [
        { transform: 'rotate(0deg)', offset: 0 },
        { transform: 'rotate(0deg)', offset: plugged + 0.1, easing: 'ease-in-out' },
        { transform: `rotate(${way * 180}deg)`, offset: plugged + 0.4 },
        { transform: `rotate(${way * 180}deg)`, offset: 1 },
      ],
      duration,
    );
    const arrow = wayArrow(dx, y, clockwise);
    // Above the motor, or below it at the top port.
    if (port === 'A' || port === 'B') {
      arrow.setAttribute('transform', `rotate(180 ${dx} ${y})`);
    }
    svg.append(arrow);
    play(arrow, shownFrom(plugged + 0.1), duration);
  }
}

// ---------------------------------------------------------------------------------------------
// The group
// ---------------------------------------------------------------------------------------------

function draw(svg: SVGSVGElement, scene: SensorsScene): void {
  switch (scene.kind) {
    case 'pressed':
      pressed(svg);
      break;
    case 'touched':
      touched(svg);
      break;
    case 'force':
      force(svg);
      break;
    case 'colour':
      colours(svg);
      break;
    case 'sees':
      sees(svg, scene.colour);
      break;
    case 'reflection':
      reflection(svg);
      break;
    case 'ambient':
      ambient(svg);
      break;
    case 'distance':
      distance(svg);
      break;
    case 'tilt':
      tilt(svg, scene.axis);
      break;
    case 'button':
      hubButton(svg, scene.button);
      break;
    case 'timer':
      timer(svg);
      break;
    case 'timerReset':
      timerReset(svg);
      break;
    case 'ports':
      ports(svg);
      break;
    case 'plug':
      plug(svg, scene.device, scene.port, scene.clockwise);
      break;
  }
}

export const SENSORS: SceneGroup<SensorsScene> = {
  name: 'sensors',
  types: TYPES,
  pick,
  draw,
};
