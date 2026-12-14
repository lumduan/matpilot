/**
 * Every block's help picture on one page (src/lib/blocks/help/), for looking at them side by side
 * while drawing them: each block of "Every block", made as the toolbox makes it, with its card's
 * title and its moving picture, or "no picture". `?theme=dark` shows the dark colours, and
 * `?only=<group or type>` one group's (the scene groups' names, ./scenes/) or one block's.
 *
 * Built by ./build.mjs; not part of the site.
 */
import * as Blockly from 'blockly/core';
import { NO_HINTS } from '../../src/lib/blocks/fields/hints';
import { ownWords, sceneSourceOf } from '../../src/lib/blocks/help/card';
import { drawScene } from '../../src/lib/blocks/help/draw';
import { sceneOf } from '../../src/lib/blocks/help/scene';
import { SCENE_GROUPS } from '../../src/lib/blocks/help/scenes';
import { referenceEntries } from '../../src/lib/blocks/reference';
import { registerBlocks } from '../../src/lib/blocks/register';
import {
  conditionsFlyout,
  controllerFlyout,
  motorsFlyout,
  movementFlyout,
  sensorsFlyout,
} from '../../src/lib/blocks/simple-toolbox';
import {
  inputFlyout,
  outputFlyout,
  setupFlyout,
  staticToolboxBlocks,
  type FlyoutItem,
  type ToolboxState,
} from '../../src/lib/blocks/toolbox';

const STATE: ToolboxState = {
  devices: [
    { type: 'Motor', variableId: 'g-motor', name: 'motor', port: 'C' },
    { type: 'ColorSensor', variableId: 'g-colour', name: 'colour sensor', port: 'D' },
    { type: 'UltrasonicSensor', variableId: 'g-distance', name: 'distance sensor', port: 'E' },
    { type: 'ForceSensor', variableId: 'g-touch', name: 'touch sensor', port: 'F' },
  ],
  variableNames: {
    Motor: ['motor'],
    ColorSensor: ['colour sensor'],
    UltrasonicSensor: ['distance sensor'],
    ForceSensor: ['touch sensor'],
  },
  hasSetupBlock: true,
};

const params = new URLSearchParams(location.search);
if (params.get('theme') === 'dark') document.documentElement.dataset.theme = 'dark';
const only = params.get('only');

registerBlocks();
const workspace = new Blockly.Workspace();
const variables = workspace.getVariableMap();
variables.createVariable('motor', 'Motor', 'g-motor');
variables.createVariable('colour sensor', 'ColorSensor', 'g-colour');
variables.createVariable('distance sensor', 'UltrasonicSensor', 'g-distance');
variables.createVariable('touch sensor', 'ForceSensor', 'g-touch');
variables.createVariable('count', '', 'g-count');

const noHub = { hints: NO_HINTS, movement: null };
const items: FlyoutItem[] = [
  movementFlyout(noHub),
  motorsFlyout(noHub),
  conditionsFlyout(noHub),
  sensorsFlyout(noHub),
  controllerFlyout(noHub),
  setupFlyout({ ...STATE, devices: [], hasSetupBlock: false }),
  outputFlyout(STATE),
  inputFlyout(STATE),
  staticToolboxBlocks(),
]
  .flat()
  .filter((item) => item.kind === 'block');

/** Each block type as the toolbox first makes it. */
const made = new Map<string, Blockly.Block>();
for (const item of items) {
  if (made.has(String(item.type))) continue;
  const { kind: _kind, ...state } = item;
  void _kind;
  try {
    made.set(
      String(item.type),
      Blockly.serialization.blocks.append(
        state as unknown as Blockly.serialization.blocks.State,
        workspace,
      ),
    );
  } catch {
    // A block the toolbox makes only with what this page lacks: made bare below.
  }
}

const groupOf = (type: string) =>
  SCENE_GROUPS.find((group) => group.types.includes(type))?.name ?? 'first';

const grid = document.getElementById('grid')!;
let drawn = 0;
let missing = 0;
for (const type of new Set(referenceEntries().map(({ block }) => block.type))) {
  const group = groupOf(type);
  if (only && only !== group && only !== type) continue;
  let block = made.get(type);
  if (!block) {
    try {
      block = workspace.newBlock(type);
    } catch {
      continue;
    }
  }
  const card = document.createElement('figure');
  card.className = 'gallery-card';
  card.dataset.type = type;
  const scene = sceneOf(sceneSourceOf(block));
  if (scene) {
    card.append(drawScene(scene));
    drawn += 1;
  } else {
    const none = document.createElement('div');
    none.className = 'gallery-none';
    none.textContent = 'no picture';
    card.append(none);
    missing += 1;
  }
  const caption = document.createElement('figcaption');
  caption.textContent = `${ownWords(block)}  ·  ${type}  ·  ${group}`;
  card.append(caption);
  grid.append(card);
}
document.getElementById('count')!.textContent = `${drawn} with a picture, ${missing} without`;
document.body.dataset.ready = 'true';
