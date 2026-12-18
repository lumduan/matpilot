/**
 * For tests: block programs made from serialized blocks, in tabs, with every toolbox block, as the
 * marked copy's tests (./steps.test.ts) and the hub's debug copy's tests
 * (../debug/copy.test.ts) need them. Each test disposes what it opened with `disposeOpened()`.
 */
import * as Blockly from 'blockly/core';
import { NO_HINTS } from './fields/hints';
import { FUNCTION_BLOCKS } from './functions';
import { DEVICES, type DeviceType, type PortName } from './pybricks';
import { loadWorkspace } from './register';
import {
  CONTROL_CONTENTS,
  LIGHT_CONTENTS,
  OPERATOR_CONTENTS,
  SOUND_CONTENTS,
  conditionsFlyout,
  controllerFlyout,
  motorsFlyout,
  movementFlyout,
  sensorsFlyout,
} from './simple-toolbox';
import { MAIN_TAB_ID, linkTab, type ProgramTab } from './tabs';
import { WHEN_BLOCK } from './events';
import {
  inputFlyout,
  outputFlyout,
  staticToolboxBlocks,
  type FlyoutItem,
  type ToolboxState,
} from './toolbox';

export type State = Record<string, unknown>;

export const num = (value: number) => ({ shadow: { type: 'math_number', fields: { NUM: value } } });

export function chain(blocks: State[]): State | undefined {
  return blocks.reduceRight<State | undefined>(
    (next, block) => (next ? { ...block, next: { block: next } } : block),
    undefined,
  );
}

export const DEVICE_LIST: { type: DeviceType; id: string; name: string; port: PortName }[] = [
  { type: 'Motor', id: 'd-arm', name: 'arm', port: 'C' },
  { type: 'ColorSensor', id: 'd-eye', name: 'eye', port: 'D' },
  { type: 'UltrasonicSensor', id: 'd-sonar', name: 'sonar', port: 'E' },
  { type: 'ForceSensor', id: 'd-button', name: 'button', port: 'F' },
];

const TOOLBOX_STATE: ToolboxState = {
  devices: DEVICE_LIST.map((device) => ({
    type: device.type,
    variableId: device.id,
    name: device.name,
    port: device.port,
  })),
  variableNames: {
    Motor: ['arm'],
    ColorSensor: ['eye'],
    UltrasonicSensor: ['sonar'],
    ForceSensor: ['button'],
  },
  hasSetupBlock: true,
};

const SETUP: State = {
  type: 'mp_setup',
  x: 400,
  y: 0,
  inputs: {
    DEVICES: {
      block: chain(
        DEVICE_LIST.map((device) => ({
          type: DEVICES[device.type].setupBlock,
          fields: { VAR: { id: device.id }, PORT: device.port },
        })),
      ),
    },
  },
};

const DEVICE_VARIABLES = DEVICE_LIST.map((device) => ({
  name: device.name,
  id: device.id,
  type: device.type,
}));

export interface TabSpec {
  readonly name: string;
  readonly program?: State[];
  readonly blocks?: State[];
  readonly variables?: State[];
  /** Main without the "set up" block and its devices. */
  readonly bare?: boolean;
}

const opened: Blockly.Workspace[] = [];

/** Disposes every workspace `openProgram` made. */
export function disposeOpened(): void {
  for (const workspace of opened.splice(0)) workspace.dispose();
}

/** A program in tabs: main's blocks under “when the program starts”, and the “set up” block. */
export function openProgram(specs: TabSpec[]): ProgramTab[] {
  const program: ProgramTab[] = [];
  for (const [index, spec] of specs.entries()) {
    const workspace = new Blockly.Workspace();
    opened.push(workspace);
    program.push({
      id: index === 0 ? MAIN_TAB_ID : `tab-${spec.name}`,
      name: spec.name,
      workspace,
    });
    linkTab(workspace, () => program, null);
  }
  for (const [index, spec] of specs.entries()) {
    const body = chain(spec.program ?? []);
    const blocks = [
      ...(index === 0
        ? [
            { type: 'mp_program', x: 0, y: 0, ...(body ? { next: { block: body } } : {}) },
            ...(spec.bare ? [] : [SETUP]),
          ]
        : []),
      ...(spec.blocks ?? []),
    ];
    const state = {
      blocks: { languageVersion: 0, blocks },
      variables: [...(spec.bare ? [] : DEVICE_VARIABLES), ...(spec.variables ?? [])],
    };
    if (index === 0) loadWorkspace(program[index]!.workspace, state);
    else Blockly.serialization.workspaces.load(state, program[index]!.workspace);
  }
  return program;
}

export const inIf = (block: State): State => ({
  type: 'controls_if',
  inputs: {
    IF0: { block: { type: 'logic_boolean', fields: { BOOL: 'TRUE' } } },
    DO0: { block },
  },
});

/** Statement blocks from a flyout; value blocks are printed (as ./from-python/tab.test.ts). */
export function asStatements(items: readonly FlyoutItem[]): State[] {
  const out: State[] = [];
  for (const item of items) {
    if (item.kind !== 'block') continue;
    const { kind: _kind, ...state } = item;
    void _kind;
    const type = String(state.type);
    if (
      ['mp_setup', 'mp_program', WHEN_BLOCK, FUNCTION_BLOCKS.define, FUNCTION_BLOCKS.call].includes(
        type,
      ) ||
      type.startsWith('mp_setup_')
    ) {
      continue;
    }
    const block = Blockly.Blocks[type] as { init?: () => void } | undefined;
    if (!block) continue;
    const probe = new Blockly.Workspace();
    const made = probe.newBlock(type);
    const output = made.outputConnection !== null;
    const last = !output && made.nextConnection === null;
    probe.dispose();
    if (output) out.push({ type: 'mp_print', inputs: { VALUE: { block: state } } });
    else if (type === 'controls_flow_statements') {
      out.push({ type: 'controls_repeat_ext', inputs: { TIMES: num(2), DO: { block: state } } });
    } else if (last) out.push(inIf(state));
    else out.push(state);
  }
  return out;
}

const NO_HUB = { hints: NO_HINTS, movement: null };

/** The toolbox's blocks, a group for each category. */
export const toolboxGroups = (): FlyoutItem[][] => [
  outputFlyout(TOOLBOX_STATE),
  inputFlyout(TOOLBOX_STATE),
  movementFlyout(NO_HUB),
  motorsFlyout(NO_HUB),
  sensorsFlyout(NO_HUB),
  conditionsFlyout(NO_HUB),
  controllerFlyout(NO_HUB),
  [...LIGHT_CONTENTS],
  [...SOUND_CONTENTS],
  [...CONTROL_CONTENTS],
  [...OPERATOR_CONTENTS],
  staticToolboxBlocks(),
];

/** The blocks that run as statements: every block with a previous or next connection that runs. */
export function statementBlocks(
  program: ProgramTab[],
): { tabId: string; id: string; type: string }[] {
  return program.flatMap((tab) =>
    tab.workspace
      .getAllBlocks(false)
      .filter(
        (block) =>
          !block.isShadow() &&
          block.isEnabled() &&
          block.outputConnection === null &&
          block.type !== 'mp_setup' &&
          !block.type.startsWith('mp_setup_') &&
          // Only blocks that run: under a hat (a loose stack does not run).
          ['mp_program', WHEN_BLOCK, FUNCTION_BLOCKS.define].includes(block.getRootBlock().type),
      )
      .map((block) => ({ tabId: tab.id, id: block.id, type: block.type })),
  );
}

/** A “when …” block with these blocks under it. */
export const whenHat = (condition: State | null, blocks: State[], y = 600): State => {
  const next = chain(blocks);
  return {
    type: WHEN_BLOCK,
    x: 0,
    y,
    ...(condition ? { inputs: { CONDITION: { block: condition } } } : {}),
    ...(next ? { next: { block: next } } : {}),
  };
};

export const HUB_LEFT: State = { type: 'mp_hub_button', fields: { BUTTON: 'LEFT' } };
