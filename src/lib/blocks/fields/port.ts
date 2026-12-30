/**
 * Port pickers that show the hub: tap the port a device is plugged into. With a hub connected,
 * each port also says what is plugged into it (./hints.ts). With a robot chosen for the program,
 * each port the robot uses says what it is on that robot, "left colour sensor", "claw motor",
 * "left wheel" (ADR 0016, amendment "the port picker names the robot's devices"), in the blocks'
 * language; the value and the Python stay the port's letter. A detailed "set up" block's port is a
 * list (`FieldPortList`) that says the same ("F: left colour sensor"), and shows only the letter.
 *
 * The hub is a picture of the real one (../../hub/picture.ts), its ports where they are on it, with
 * the light matrix on top: A, C, E on the left, B, D, F on the right. Beside a port with one line of
 * words stands a picture of what is on it.
 */
import * as Blockly from 'blockly/core';
import { blockText } from '../language';
import { robotRoles, type PortRole } from '../program-robot';
import { PORTS, type PortName } from '../pybricks';
import { tabActionsOf } from '../tabs';
import { HUB_PICTURE, hubPlaces } from '../../hub/picture';
import type { RobotProfile, SensorType } from '../../robots/profile';
import { button, closePicker, htmlEl, openPicker, svgEl } from './common';
import { getPortHints, type HintKind, type PortHints } from './hints';
import { PART_PICTURES } from './images';

const SIDE: Readonly<Record<PortName, { left: boolean; row: number }>> = {
  A: { left: true, row: 0 },
  B: { left: false, row: 0 },
  C: { left: true, row: 1 },
  D: { left: false, row: 1 },
  E: { left: true, row: 2 },
  F: { left: false, row: 2 },
};

const KIND_LABEL: Readonly<Record<HintKind, string>> = {
  motor: 'motor',
  color: 'colour sensor',
  distance: 'distance sensor',
  force: 'touch sensor',
  other: 'device',
};

interface HubLayout {
  readonly width: number;
  readonly height: number;
  /** Left edge of the hub body. */
  readonly hubX: number;
}

const HUB_TOP = 4;
const HUB_HEIGHT = 228;
const { width: HUB_WIDTH, portY } = hubPlaces(0, HUB_TOP, HUB_HEIGHT);
/** A port's tab covers its letter on the hub and stands half out of it, like the plug in it. */
const TAB_WIDTH = 28;
const TAB_HEIGHT = 31;
const TAB_OUT = 13;
const PICKER_HEIGHT = HUB_TOP * 2 + HUB_HEIGHT;
/** The hub in the middle of a picker `width` wide. */
const hubIn = (width: number): HubLayout => ({
  width,
  height: PICKER_HEIGHT,
  hubX: (width - HUB_WIDTH) / 2,
});

/** Where a port's tab is, and where a cable plugs into it. */
function portGeometry(layout: HubLayout, port: PortName) {
  const { left, row } = SIDE[port];
  const x = left ? layout.hubX - TAB_OUT : layout.hubX + HUB_WIDTH - TAB_WIDTH + TAB_OUT;
  const y = portY(row) - TAB_HEIGHT / 2;
  return { x, y, plugX: left ? x : x + TAB_WIDTH, plugY: y + TAB_HEIGHT / 2, left };
}

function shorten(text: string, max = 15): string {
  return text.length <= max ? text : `${text.slice(0, max - 1)}…`;
}

/** What a sensor is called, by its side among the robot's sensors of its kind. */
const SENSOR_NAMES: Readonly<
  Record<SensorType, Readonly<Record<'left' | 'right' | 'middle' | 'only', string>>>
> = {
  color: {
    left: 'left colour sensor',
    right: 'right colour sensor',
    middle: 'middle colour sensor',
    only: 'colour sensor',
  },
  distance: {
    left: 'left distance sensor',
    right: 'right distance sensor',
    middle: 'middle distance sensor',
    only: 'distance sensor',
  },
  force: {
    left: 'left touch sensor',
    right: 'right touch sensor',
    middle: 'middle touch sensor',
    only: 'touch sensor',
  },
};

/**
 * What a port is on the robot, in the blocks' language: "left wheel", "left colour sensor", or a
 * motor by the name the Robots page gives it ("claw motor"; a name that says motor already, such
 * as "Motor 1", as it is).
 */
export function roleName(role: PortRole): string {
  if (role.kind === 'wheel') return blockText(role.side === 'left' ? 'left wheel' : 'right wheel');
  if (role.kind === 'motor') {
    const name = role.name.trim();
    if (name === '') return blockText('motor');
    return /motor|มอเตอร์/i.test(name) ? name : blockText('{name} motor', { name });
  }
  return blockText(SENSOR_NAMES[role.kind][role.side ?? 'only']);
}

/** A port's name on the robot, and whether that device is the kind the block wants there. */
export interface RobotPortName {
  readonly name: string;
  readonly fits: boolean;
}

/** Whether the robot's device for `role` is the kind of device `want` names. */
const fits = (role: PortRole, want: HintKind | null) =>
  want !== null &&
  (role.kind === 'wheel' || role.kind === 'motor' ? want === 'motor' : role.kind === want);

/** The name of each port the robot uses (`roleName`), by port; none without a robot. */
export function robotPortNames(
  robot: RobotProfile | null,
  want: HintKind | null = null,
): Partial<Record<PortName, RobotPortName>> {
  if (!robot) return {};
  const names: Partial<Record<PortName, RobotPortName>> = {};
  for (const [port, role] of robotRoles(robot)) {
    names[port] = { name: roleName(role), fits: fits(role, want) };
  }
  return names;
}

/** The kind of device on each port the robot uses, by port; none without a robot. */
function robotPortKinds(robot: RobotProfile | null): Partial<Record<PortName, HintKind>> {
  const kinds: Partial<Record<PortName, HintKind>> = {};
  if (robot) {
    for (const [port, role] of robotRoles(robot)) {
      kinds[port] = role.kind === 'wheel' || role.kind === 'motor' ? 'motor' : role.kind;
    }
  }
  return kinds;
}

/** What stands beside a port, by the kind of device on it. */
const KIND_PICTURE: Readonly<
  Record<HintKind, (typeof PART_PICTURES)[keyof typeof PART_PICTURES] | null>
> = {
  motor: PART_PICTURES.motor,
  color: PART_PICTURES.colour,
  distance: PART_PICTURES.distance,
  force: PART_PICTURES.touch,
  other: null,
};
const PICTURE_HEIGHT = 21;

/** The program's robot, for a field's block: none in a Learn level or without an editor. */
function fieldRobot(field: Blockly.Field): RobotProfile | null {
  const workspace = field.getSourceBlock()?.workspace;
  return workspace ? (tabActionsOf(workspace)?.programRobot?.() ?? null) : null;
}

/** The line under a picker that says whose names the ports have. */
function robotSentence(robot: RobotProfile | null): string | null {
  return robot ? blockText('Names from the robot “{name}”.', { name: robot.name }) : null;
}

function hintText(hints: PortHints, port: PortName): string | null {
  const hint = hints[port];
  if (hint === undefined) return null;
  return hint === null ? blockText('empty') : shorten(hint.name);
}

interface HubDrawing {
  readonly tabs: ReadonlyMap<PortName, SVGGElement>;
  /** Re-applies the selection. Elements are updated in place, never replaced, so focus stays. */
  readonly refresh: () => void;
}

/** Draws the hub with clickable ports into `svg`. */
function drawHub(
  svg: SVGSVGElement,
  layout: HubLayout,
  options: {
    readonly hints: PortHints;
    readonly want: HintKind | null;
    /** What each port is on the program's robot (`robotPortNames`). */
    readonly names: Partial<Record<PortName, RobotPortName>>;
    /** The kind of device the robot has on each port (`robotPortKinds`). */
    readonly kinds: Partial<Record<PortName, HintKind>>;
    readonly label: (port: PortName) => string;
    readonly isSelected: (port: PortName) => boolean;
    readonly onPick: (port: PortName) => void;
  },
): HubDrawing {
  const { hubX } = layout;
  svgEl(
    'image',
    { href: HUB_PICTURE, x: hubX, y: HUB_TOP, width: HUB_WIDTH, height: HUB_HEIGHT },
    svg,
  );

  const tabs = new Map<PortName, SVGGElement>();
  const updates: (() => void)[] = [];
  for (const port of PORTS) {
    const { x, y, left } = portGeometry(layout, port);
    const hint = options.hints[port];
    const matches = options.want !== null && hint?.kind === options.want;
    const group = svgEl(
      'g',
      { class: 'mp-port', role: 'button', tabindex: 0, 'data-port': port },
      svg,
    );
    const tab = svgEl(
      'rect',
      {
        class: 'mp-port-tab',
        x,
        y,
        width: TAB_WIDTH,
        height: TAB_HEIGHT,
        rx: 6,
        'stroke-width': 1.5,
      },
      group,
    );
    const letter = svgEl(
      'text',
      {
        x: x + TAB_WIDTH / 2,
        y: y + TAB_HEIGHT / 2 + 5.5,
        'text-anchor': 'middle',
        'font-size': 16,
        'font-weight': 700,
      },
      group,
    );
    letter.textContent = port;
    const text = hintText(options.hints, port);
    // The robot's name for the port above what the hub sees there, when there are both; one line
    // of words has a picture of the device above it.
    const own = options.names[port];
    const kind = own ? options.kinds[port] : hint?.kind;
    const picture = own && text !== null ? null : kind ? KIND_PICTURE[kind] : null;
    const beside = left ? x - 6 : x + TAB_WIDTH + 6;
    const middle = y + TAB_HEIGHT / 2;
    if (picture) {
      const width = (picture.width * PICTURE_HEIGHT) / picture.height;
      svgEl(
        'image',
        {
          class: 'mp-port-picture',
          'data-port': port,
          href: picture.src,
          x: left ? beside - width : beside,
          y: middle - PICTURE_HEIGHT + 3,
          width,
          height: PICTURE_HEIGHT,
        },
        group,
      );
    }
    if (own) {
      const name = svgEl(
        'text',
        {
          class: 'mp-port-name',
          'data-port': port,
          x: beside,
          y: middle + (picture ? 14 : text === null ? 4 : -3),
          'text-anchor': left ? 'end' : 'start',
          'font-size': 11.5,
          'font-weight': own.fits ? 700 : 400,
          fill: '#fff',
        },
        group,
      );
      name.textContent = shorten(own.name, 20);
    }
    if (text !== null) {
      const caption = svgEl(
        'text',
        {
          class: 'mp-port-caption',
          x: beside,
          y: middle + (picture ? 14 : own ? 11 : 4),
          'text-anchor': left ? 'end' : 'start',
          'font-size': own ? 10.5 : 11.5,
          'font-weight': matches ? 700 : 400,
          fill: '#fff',
          opacity: hint === null || own ? 0.75 : 1,
        },
        group,
      );
      caption.textContent = matches ? `● ${text}` : text;
    }
    // A wide invisible target, so a small finger hits the port.
    svgEl(
      'rect',
      {
        x: left ? x - 8 : x,
        y: y - 3,
        width: TAB_WIDTH + 8,
        height: TAB_HEIGHT + 6,
        fill: 'transparent',
      },
      group,
    );
    const pick = () => options.onPick(port);
    group.addEventListener('click', pick);
    group.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        pick();
      }
    });
    updates.push(() => {
      const selected = options.isSelected(port);
      // Clear on the white hub and on the block's colour alike.
      tab.setAttribute('fill', selected ? '#ffd034' : '#3d4550');
      tab.setAttribute('stroke', selected ? '#15181c' : '#fff');
      letter.setAttribute('fill', selected ? '#15181c' : '#fff');
      group.setAttribute('aria-pressed', String(selected));
      group.setAttribute('aria-label', options.label(port));
    });
    tabs.set(port, group);
  }
  const refresh = () => updates.forEach((update) => update());
  refresh();
  return { tabs, refresh };
}

function hintSentence(hints: PortHints, want: HintKind | null): string {
  const known = PORTS.some((port) => hints[port] !== undefined);
  if (!known) return blockText('Connect the hub to see what is plugged into each port.');
  return want
    ? blockText('● marks a port with a {device} plugged in.', {
        device: blockText(KIND_LABEL[want]),
      })
    : blockText('What the hub sees now.');
}

function describePort(
  hints: PortHints,
  port: PortName,
  names: Partial<Record<PortName, RobotPortName>> = {},
): string {
  const hint = hints[port];
  // "Port F: left colour sensor", then what the hub sees there.
  const own = names[port];
  const named = own ? `${port}: ${own.name}` : port;
  if (hint === undefined) return blockText('Port {port}', { port: named });
  return blockText('Port {port}, {hint}', {
    port: named,
    hint: hint === null ? blockText('empty') : hint.name,
  });
}

/** A port's words in a list ("F: left colour sensor"), or its letter without a robot. */
export function portLabel(port: PortName, names: Partial<Record<PortName, RobotPortName>>): string {
  const own = names[port];
  return own ? `${port}: ${own.name}` : port;
}

const PORT_OPTIONS: [string, string][] = PORTS.map((port) => [port, port]);

/** One port, A to F. JSON: `{ type: 'field_mp_port', name, value: 'A', kind: 'motor' }`. */
export class FieldPort extends Blockly.FieldDropdown {
  /** What should be plugged in, to mark matching ports. */
  private readonly want: HintKind | null;

  constructor(value: string = 'A', want: HintKind | null = null) {
    super(PORT_OPTIONS);
    this.want = want;
    this.setValue(value);
  }

  static override fromJson(options: Blockly.FieldDropdownFromJsonConfig & Record<string, unknown>) {
    const want = typeof options.kind === 'string' ? (options.kind as HintKind) : null;
    return new FieldPort(typeof options.value === 'string' ? options.value : 'A', want);
  }

  /** The kind of device the block wants on this port, or `null` when it does not say. */
  deviceKind(): HintKind | null {
    return this.want;
  }

  protected override showEditor_(): void {
    const hints = getPortHints();
    const robot = fieldRobot(this);
    const names = robotPortNames(robot, this.want);
    const root = htmlEl('div', { class: 'mp-picker mp-port-picker' });
    htmlEl('p', { class: 'mp-picker-title' }, root, blockText('Which port is it plugged into?'));
    const layout = hubIn(400);
    const svg = svgEl('svg', {
      viewBox: `0 0 ${layout.width} ${layout.height}`,
      width: layout.width,
      height: layout.height,
    });
    root.appendChild(svg);
    const { tabs } = drawHub(svg, layout, {
      hints,
      want: this.want,
      names,
      kinds: robotPortKinds(robot),
      label: (port) => describePort(hints, port, names),
      isSelected: (port) => port === this.getValue(),
      onPick: (port) => {
        this.setValue(port);
        closePicker(this);
      },
    });
    htmlEl('p', { class: 'mp-picker-note' }, root, hintSentence(hints, this.want));
    const whose = robotSentence(robot);
    if (whose) htmlEl('p', { class: 'mp-picker-note mp-picker-robot' }, root, whose);
    openPicker(this, root);
    tabs.get((this.getValue() as PortName | null) ?? 'A')?.focus();
  }
}

/**
 * A detailed "set up" block's port (./definitions.ts): a list of the ports. With a robot chosen,
 * each says what it is on the robot ("F: left colour sensor"); the block shows only the letter, and
 * its value is the letter. JSON: `{ type: 'field_mp_port_list', name: 'PORT', value: 'A' }`.
 */
export class FieldPortList extends Blockly.FieldDropdown {
  constructor(value: string = 'A') {
    super(function (this: Blockly.FieldDropdown) {
      const names = robotPortNames(fieldRobot(this));
      return PORTS.map((port): [string, string] => [portLabel(port, names), port]);
    });
    this.setValue(value);
  }

  static override fromJson(options: Blockly.FieldDropdownFromJsonConfig & Record<string, unknown>) {
    return new FieldPortList(typeof options.value === 'string' ? options.value : 'A');
  }

  /** The letter alone on the block, whatever the list says. */
  protected override getText_(): string | null {
    return this.getValue();
  }
}

/** Every ordered pair of two different ports: "AB" is left A, right B. */
const PAIR_OPTIONS: [string, string][] = PORTS.flatMap((left) =>
  PORTS.filter((right) => right !== left).map(
    (right) => [`${left} + ${right}`, `${left}${right}`] as [string, string],
  ),
);

export function splitPair(value: string): [PortName, PortName] {
  return [value[0] as PortName, value[1] as PortName];
}

/**
 * The two drive motors: left wheel, then right wheel. JSON:
 * `{ type: 'field_mp_port_pair', name, value: 'AB' }`.
 */
export class FieldPortPair extends Blockly.FieldDropdown {
  constructor(value: string = 'AB') {
    super(PAIR_OPTIONS);
    this.setValue(value);
  }

  static override fromJson(options: Blockly.FieldDropdownFromJsonConfig & Record<string, unknown>) {
    return new FieldPortPair(typeof options.value === 'string' ? options.value : 'AB');
  }

  protected override showEditor_(): void {
    let [left, right] = splitPair(this.getValue() ?? 'AB');
    let active: 'left' | 'right' = 'left';
    const hints = getPortHints();
    const robot = fieldRobot(this);
    const names = robotPortNames(robot, 'motor');
    const root = htmlEl('div', { class: 'mp-picker mp-pair-picker' });
    const title = htmlEl('p', { class: 'mp-picker-title' }, root);
    const layout = hubIn(490);
    const svg = svgEl('svg', {
      viewBox: `0 0 ${layout.width} ${layout.height}`,
      width: layout.width,
      height: layout.height,
    });
    root.appendChild(svg);
    const summary = htmlEl('p', { class: 'mp-picker-readout' }, root);
    const row = htmlEl('div', { class: 'mp-picker-row' }, root);
    button(row, blockText('Swap left and right'), () => {
      [left, right] = [right, left];
      commit();
    });
    button(row, 'Done', () => closePicker(this));
    htmlEl('p', { class: 'mp-picker-note' }, root, hintSentence(hints, 'motor'));
    const whose = robotSentence(robot);
    if (whose) htmlEl('p', { class: 'mp-picker-note mp-picker-robot' }, root, whose);

    const commit = () => {
      this.setValue(`${left}${right}`);
      update();
    };

    // Cables from each wheel to its port, under everything else.
    const cables = [0, 1].map(() =>
      svgEl('path', { fill: 'none', stroke: '#fff', opacity: 0.9 }, svg),
    );
    const wheelUpdates: (() => void)[] = [];
    for (const side of ['left', 'right'] as const) {
      const x = side === 'left' ? 8 : layout.width - 40;
      const group = svgEl('g', { class: 'mp-port', role: 'button', tabindex: 0 }, svg);
      const body = svgEl(
        'rect',
        {
          class: 'mp-port-tab',
          x,
          y: 72,
          width: 32,
          height: 76,
          rx: 12,
          stroke: '#fff',
          'stroke-width': 1.5,
        },
        group,
      );
      const treads = Array.from({ length: 5 }, (_, tread) =>
        svgEl(
          'path',
          { d: `M${x + 7} ${84 + tread * 13}h18`, 'stroke-width': 2, opacity: 0.5 },
          group,
        ),
      );
      const label = svgEl(
        'text',
        {
          x: x + 16,
          y: 64,
          'text-anchor': 'middle',
          'font-size': 12,
          'font-weight': 700,
          fill: '#fff',
        },
        group,
      );
      label.textContent = blockText(side);
      const choose = () => {
        active = side;
        update();
      };
      group.addEventListener('click', choose);
      group.addEventListener('keydown', (event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          choose();
        }
      });
      wheelUpdates.push(() => {
        const on = side === active;
        body.setAttribute('fill', on ? '#fff' : 'rgba(0,0,0,0.45)');
        for (const tread of treads) tread.setAttribute('stroke', on ? '#15181c' : '#fff');
        group.setAttribute('aria-pressed', String(on));
        group.setAttribute(
          'aria-label',
          blockText('{side} wheel, port {port}', {
            side: blockText(side),
            port: side === 'left' ? left : right,
          }),
        );
      });
    }
    const hub = drawHub(svg, layout, {
      hints,
      want: 'motor',
      names,
      kinds: robotPortKinds(robot),
      label: (port) =>
        `${describePort(hints, port, names)}${port === left ? blockText(', left wheel') : ''}${port === right ? blockText(', right wheel') : ''}`,
      isSelected: (port) => port === left || port === right,
      onPick: (port) => {
        if (active === 'left') {
          if (port === right) right = left;
          left = port;
          active = 'right';
        } else {
          if (port === left) left = right;
          right = port;
          active = 'left';
        }
        commit();
      },
    });
    const update = () => {
      title.textContent = blockText(
        active === 'left' ? 'Tap the port of the LEFT wheel' : 'Tap the port of the RIGHT wheel',
      );
      summary.textContent = blockText('left {left} · right {right}', { left, right });
      (['left', 'right'] as const).forEach((side, index) => {
        const port = side === 'left' ? left : right;
        const { plugX, plugY } = portGeometry(layout, port);
        const wheelX = side === 'left' ? 40 : layout.width - 40;
        const middle = (wheelX + plugX) / 2;
        const cable = cables[index];
        cable?.setAttribute(
          'd',
          `M${wheelX} 110 C${middle} 110, ${middle} ${plugY}, ${plugX} ${plugY}`,
        );
        cable?.setAttribute('stroke-width', side === active ? '4' : '2.5');
        cable?.setAttribute('stroke-dasharray', side === active ? '' : '6 4');
      });
      wheelUpdates.forEach((each) => each());
      hub.refresh();
    };
    update();
    openPicker(this, root);
    hub.tabs.get(left)?.focus();
  }
}

/** One motor of a motor set, and whether it turns the other way. */
export interface MotorChoice {
  readonly port: PortName;
  readonly reverse: boolean;
}

const MOTOR_SET = /^(?:[A-F][+-])+$/;

/** `"A+B-"`: motor A ↻ and motor B ↺, in port order, each port once. */
export function parseMotorSet(value: string): MotorChoice[] {
  if (!MOTOR_SET.test(value)) return [];
  const choices = new Map<PortName, boolean>();
  for (let index = 0; index < value.length; index += 2) {
    choices.set(value[index] as PortName, value[index + 1] === '-');
  }
  return PORTS.filter((port) => choices.has(port)).map((port) => ({
    port,
    reverse: choices.get(port) ?? false,
  }));
}

export function formatMotorSet(choices: readonly MotorChoice[]): string {
  return choices.map((choice) => `${choice.port}${choice.reverse ? '-' : '+'}`).join('');
}

export function describeMotorSet(value: string): string {
  const choices = parseMotorSet(value);
  return choices.length === 0
    ? blockText('none')
    : choices.map((choice) => `${choice.port} ${choice.reverse ? '↺' : '↻'}`).join('  ');
}

/**
 * One or more motors, each turning ↻ or the other way (↺), picked on the hub: tap a port to add
 * it, again to turn it the other way, a third time to take it off. Two motors that face each
 * other (a robot's wheels, a two-sided lift) need opposite signs to work together. JSON:
 * `{ type: 'field_mp_motor_set', name, value: 'C+' }`.
 */
export class FieldMotorSet extends Blockly.FieldTextInput {
  constructor(value: string = 'C+') {
    super(value);
  }

  static override fromJson(
    options: Blockly.FieldTextInputFromJsonConfig & Record<string, unknown>,
  ) {
    return new FieldMotorSet(typeof options.value === 'string' ? options.value : 'C+');
  }

  protected override doClassValidation_(value?: unknown): string | null {
    if (typeof value !== 'string') return null;
    const choices = parseMotorSet(value);
    return choices.length > 0 ? formatMotorSet(choices) : null;
  }

  protected override getText_(): string {
    return describeMotorSet(this.getValue() ?? '');
  }

  override repositionForWindowResize(): boolean {
    return false;
  }

  protected override showEditor_(): void {
    let choices = parseMotorSet(this.getValue() ?? 'C+');
    const hints = getPortHints();
    const robot = fieldRobot(this);
    const names = robotPortNames(robot, 'motor');
    const root = htmlEl('div', { class: 'mp-picker mp-port-picker' });
    htmlEl('p', { class: 'mp-picker-title' }, root, blockText('Tap the motors to run'));
    const layout = hubIn(400);
    const svg = svgEl('svg', {
      viewBox: `0 0 ${layout.width} ${layout.height}`,
      width: layout.width,
      height: layout.height,
    });
    root.appendChild(svg);
    const readout = htmlEl('p', { class: 'mp-picker-readout' }, root);
    htmlEl(
      'p',
      { class: 'mp-picker-note' },
      root,
      blockText(
        'Tap again to turn it the other way (↺), a third time to take it off. Motors that face each other need opposite arrows.',
      ),
    );
    const row = htmlEl('div', { class: 'mp-picker-row' }, root);
    button(row, 'Done', () => closePicker(this));
    htmlEl('p', { class: 'mp-picker-note' }, root, hintSentence(hints, 'motor'));
    const whose = robotSentence(robot);
    if (whose) htmlEl('p', { class: 'mp-picker-note mp-picker-robot' }, root, whose);

    const hub = drawHub(svg, layout, {
      hints,
      want: 'motor',
      names,
      kinds: robotPortKinds(robot),
      label: (port) => {
        const choice = choices.find((each) => each.port === port);
        const state = choice ? blockText(choice.reverse ? ', runs ↺' : ', runs ↻') : '';
        return `${describePort(hints, port, names)}${state}`;
      },
      isSelected: (port) => choices.some((choice) => choice.port === port),
      onPick: (port) => {
        const choice = choices.find((each) => each.port === port);
        if (!choice) choices = [...choices, { port, reverse: false }];
        else if (!choice.reverse) {
          choices = choices.map((each) => (each.port === port ? { port, reverse: true } : each));
        } else if (choices.length > 1) {
          choices = choices.filter((each) => each.port !== port);
        } else {
          // The last motor stays; it turns back to ↻.
          choices = [{ port, reverse: false }];
        }
        this.setValue(formatMotorSet(choices));
        choices = parseMotorSet(this.getValue() ?? '');
        update();
      },
    });
    // ↻ or ↺ on the hub, just inside each chosen port (the captions are outside), drawn after
    // the hub so it stays on top.
    const arrows = new Map(
      PORTS.map((port) => {
        const { x, y, left } = portGeometry(layout, port);
        const arrow = svgEl(
          'text',
          {
            x: left ? x + TAB_WIDTH + 11 : x - 11,
            y: y + TAB_HEIGHT / 2 + 7,
            'text-anchor': 'middle',
            'font-size': 19,
            'font-weight': 700,
            fill: '#15181c',
          },
          svg,
        );
        return [port, arrow] as const;
      }),
    );
    const update = () => {
      hub.refresh();
      for (const [port, arrow] of arrows) {
        const choice = choices.find((each) => each.port === port);
        arrow.textContent = choice ? (choice.reverse ? '↺' : '↻') : '';
      }
      readout.textContent = describeMotorSet(this.getValue() ?? '');
    };
    update();
    openPicker(this, root);
    hub.tabs.get(choices[0]?.port ?? 'C')?.focus({ preventScroll: true });
  }
}
