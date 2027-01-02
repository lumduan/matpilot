/**
 * The block editor in the browser: one Blockly workspace per tab (ADR 0013), the generated
 * program and its problems kept up to date, and the program saved on every change (ADR 0008). It
 * also keeps the program's name and GitHub file (ADR 0011), and offers undo and redo.
 *
 * Every tab is its own workspace, so each keeps its own Undo history, scroll and zoom; only the
 * open tab is shown. Changes that touch the program as a whole (opening a file, starting over,
 * closing a tab, moving a function to another tab, deleting a shared variable that other tabs
 * use) are not in a tab's history: the editor keeps the program from before the change, and
 * `undoProgramChange()` puts it back. Ctrl+V and the Paste menu item paste into the open tab,
 * wherever the blocks were copied (./clipboard.ts). A tab's Python can be edited and turned back
 * into its blocks (ADR 0014, ./from-python/tab.ts): that is also a change undone from the notice.
 *
 * The blocks speak the language shown (ADR 0029, step 3; ./language.ts). When it changes, every
 * tab's blocks are made again from the same program, so nothing in the program changes, and each
 * tab keeps its Undo history, scroll and zoom.
 *
 * Browser-only: import it lazily (src/hooks/useBlocksEditor.ts).
 */
import './older-browsers';
import * as Blockly from 'blockly/core';
import { blockKey, linesOfBlock, ownPython, type BlockLines } from './block-lines';
import { createBlockLink, type BlockLink } from './block-link';
import { registerClipboard } from './clipboard';
import { getPortHints, setPortHints, type PortHints } from './fields/hints';
import { addToTab, blockCount, type AddedBlocks } from './add-to-tab';
import { blockLine, blockWords } from './block-words';
import {
  FUNCTION_BLOCKS,
  collectFunctions,
  functionsFlyout,
  syncFunctionBlocks,
} from './functions';
import {
  blockLinesOf,
  failedProgram,
  generateTabs,
  listSetUpDevices,
  type GenerateOptions,
  type GeneratedProgram,
} from './generator';
import { refuse, type ProgramTabState, type Refusal } from './program-file';
import { say, type Said } from '../learn/said';
import { NEW_PROGRAM_META, sameMeta, type ProgramMeta } from './program-meta';
import { sameRobot, type RobotProfile } from '../robots/profile';
import { DEVICE_TYPES, PORTS, type DeviceType, type PortName } from './pybricks';
import { blockPortUses, moveProgramPorts } from './port-fields';
import { ColumnFlyout } from './phone-flyout';
import type { PortMove, PortUse } from './program-robot';
import { blockText, localizeToolbox } from './language';
import { subscribeColourNames } from '../theme/colour-names';
import {
  ENGLISH_BLOCKS,
  applyBlockLanguage,
  ensureRequiredBlocks,
  registerBlocks,
  remakeBlocks,
  type BlockLanguage,
} from './register';
import { installBubbleText } from './bubble-text';
import { installQuickFields } from './quick-fields';
import { installBlockHelp } from './help/card';
import { installTouchHelp } from './help/sheet';
import { installValueDialog } from './value-dialog';
import { registerSearchCategory } from './search';
import { watchBlockSounds } from './sound-events';
import type { BlockCue } from '../sound/block-cues';
import { sleepsUnlessPlayed } from '../sound/sleep';
import {
  deleteSharedVariable as deleteShared,
  syncSharedVariables,
  variablesFlyout,
  watchSharedVariables,
} from './shared';
import { listsFlyout } from './lists';
import {
  conditionsFlyout,
  controllerFlyout,
  motorsFlyout,
  movementFlyout,
  sensorsFlyout,
  wheelPortsOf,
  type SimpleToolboxState,
} from './simple-toolbox';
import { programContents, STARTER_WORKSPACE } from './starter';
import { upgradeWorkspace } from './upgrade';
import {
  MAIN_TAB_ID,
  MAIN_TAB_NAME,
  MAX_TABS,
  checkTabName,
  cleanTabNames,
  linkTab,
  newTabName,
  programTabsOf,
  type ProgramTab,
  type TabNameCheck,
} from './tabs';
import { getThemes } from './theme';
import { hideShutBinScrollbar } from './trash';
import type { PythonEdit, PythonProblem } from './from-python/tab';
import type { StackDrawing } from '../share/picture';

/** The Python-to-blocks converter, loaded the first time someone edits Python (ADR 0014). */
let pythonTools: Promise<typeof import('./from-python/tab')> | null = null;
const loadPythonTools = () => (pythonTools ??= import('./from-python/tab'));
import {
  TOOLBOX,
  inputFlyout,
  outputFlyout,
  setupFlyout,
  type FlyoutItem,
  type ToolboxState,
} from './toolbox';
import { registerPictureCategories } from './toolbox-category';
import { installToolboxSwipe } from './toolbox-swipe';

export { loadBlockLanguage, type BlockLanguage } from './register';

/** Where Blockly's images and cursors are served from (scripts/vendor-assets.mjs). */
export const BLOCKLY_MEDIA_PATH = '/vendor/blockly-media/';

/** A program as the editor saves it: every tab, main first, and the tab that was open. */
export interface SavedProgram {
  readonly tabs: readonly ProgramTabState[];
  /** The open tab's name. */
  readonly active?: string;
}

/** The program before a change to the program as a whole, so it can be put back. */
export interface ProgramSnapshot {
  readonly program: SavedProgram;
  readonly meta: ProgramMeta;
}

export interface EditorTab {
  readonly id: string;
  readonly name: string;
}

export interface EditorOptions {
  readonly host: HTMLElement;
  readonly dark: boolean;
  /** A saved program, or `null` for the starter program. */
  readonly saved: SavedProgram | null;
  /** The saved program's name and GitHub file. */
  readonly meta: ProgramMeta;
  /**
   * The robot a new program starts with (the starter blocks, at first or after `reset()`): on
   * the Blocks page, the one last opened on the Robots page (ADR 0016, amendment of 2026-12-18,
   * decision 4). None when not given.
   */
  readonly newRobot?: () => RobotProfile | null;
  /**
   * Called after every change with the program, what to save, and every port its blocks name with
   * the kind of device each wants there (in port order: ./port-fields.ts), from which the Blocks
   * page sees which blocks a robot's new ports would move (ADR 0016, amendment of 2026-12-19).
   */
  readonly onChange: (
    program: GeneratedProgram,
    state: SavedProgram,
    ports: readonly PortUse[],
  ) => void;
  /** Called when the program's name or GitHub file changes. */
  readonly onMeta: (meta: ProgramMeta) => void;
  /** Called when the open tab has, or stops having, something to undo or redo. */
  readonly onHistory: (history: EditorHistory) => void;
  /** Called when tabs are added, renamed, closed or opened. */
  readonly onTabs: (tabs: readonly EditorTab[], activeId: string) => void;
  /**
   * Called after a change the user may want to take back with `undoProgramChange()`: what
   * happened, in English, and as a key of the word tables for the language shown (ADR 0029).
   */
  readonly onProgramChange: (message: string, said: Said) => void;
  /**
   * Only these blocks, always open at the side, instead of the categories: a Learn level's
   * blocks (ADR 0022).
   */
  readonly toolbox?: readonly FlyoutItem[];
  /**
   * With `toolbox`: the block types the toolbox's blocks are made of, which its Python may become
   * (ADR 0014, in a Learn level). Python that needs another block is not made into blocks.
   */
  readonly offered?: ReadonlySet<string>;
  /** How big the blocks start: 0.75 when not given. */
  readonly startScale?: number;
  /** The toolbox along the top instead of the side (a narrow screen). */
  readonly toolboxOnTop?: boolean;
  /**
   * How the Python is made, beside the program's robot: a robot in a team of a Learn level
   * (ADR 0026) runs with run_task, on its own radio channels.
   */
  readonly generate?: Omit<GenerateOptions, 'robot'>;
  /** Hears the small sound each change to the blocks makes (./sound-events.ts). */
  readonly onCue?: (cue: BlockCue) => void;
  /** The blocks' language (`loadBlockLanguage`); English when not given. */
  readonly language?: BlockLanguage;
}

export interface EditorHistory {
  readonly canUndo: boolean;
  readonly canRedo: boolean;
}

export type AddTabResult = { readonly ok: true; readonly tab: EditorTab } | Refusal;

export interface EditorHandle {
  /** `true` when the saved program could not be loaded and the starter was used instead. */
  readonly restoredStarter: boolean;
  /**
   * The program as the blocks are now, handed over first (`onChange`) if they were just changed.
   * Blockly tells of a change one drawn frame later, and the Python is made in the next: where a
   * device draws slowly, a quick press of Run came in between and ran the program from before.
   */
  catchUp(): GeneratedProgram | null;
  setDark(dark: boolean): void;
  /**
   * Shows the blocks in another language (ADR 0029): every tab's blocks are made again, the same
   * program, in its words. Field values, the program and its Python do not change.
   */
  setLanguage(language: BlockLanguage): void;
  /** Says what is wrong with the program again: the page's language changed (./language.ts). */
  sayAgain(): void;
  /** Changes how the Python is made (`EditorOptions.generate`), and makes it again. */
  setGenerate(generate: Omit<GenerateOptions, 'robot'>): void;
  /** What the hub says is plugged into each port, for the port pickers and new blocks. */
  setPortHints(hints: PortHints): void;
  /**
   * Moves the blocks' ports in every tab (ADR 0016, amendment of 2026-12-19, "Move these blocks"):
   * each block on a move's `from` port goes to its `to` port, as one change: one Undo in a tab puts
   * that tab's back, and the notice's Undo (`undoProgramChange`) every tab's. `robotName` is for the
   * notice. Returns how many blocks changed.
   */
  moveBlockPorts(moves: readonly PortMove[], robotName: string): number;
  /** Undo and Redo in the open tab. */
  undo(): void;
  redo(): void;
  /** Replaces everything with the starter program, as a new program. */
  reset(): void;
  /**
   * Opens a saved program. Throws, changing nothing, when the blocks cannot be loaded (unknown
   * blocks, or a file from a newer MatPilot).
   */
  open(tabs: readonly ProgramTabState[], meta: ProgramMeta): void;
  /**
   * Shows the program another window of MatPilot has kept since (ADR 0031, D15), and says so; the
   * notice's Undo puts this window's back. The same blocks are left as they are, and only the
   * name, the GitHub file and the robot follow. Throws as `open` does.
   */
  follow(program: SavedProgram, meta: ProgramMeta): void;
  /** Puts back the program from before the last change to the program as a whole. */
  undoProgramChange(): void;
  /** The program now, to save in a file. */
  save(): SavedProgram;
  /** Whether the open tab has no block at all: there is nothing to make a picture of. */
  tabIsEmpty(): boolean;
  /** The open tab's blocks as drawings, for a picture of the program (ADR 0042 D18). */
  drawBlocks(): Promise<readonly StackDrawing[]>;
  /** Changes the name or GitHub file (after saving). */
  setMeta(meta: ProgramMeta): void;
  /** The open program's meta. */
  meta(): ProgramMeta;
  selectTab(id: string): void;
  addTab(): AddTabResult;
  /** Renames a tab other than main; returns the name it got, or why not. */
  renameTab(id: string, text: string): TabNameCheck;
  /** Closes a tab other than main. */
  closeTab(id: string): void;
  /** Opens the block's tab and shows the block. */
  showBlock(tabId: string, blockId: string): void;
  /**
   * Adds a stack of blocks to a tab where it runs (./add-to-tab.ts): main's program, or the
   * tab's last "define" block (a new one when it has none), as one change Undo takes back. In main
   * they take the place of the starter program while nobody has touched it (./starter.ts).
   */
  addToTab(tabId: string, state: Blockly.serialization.blocks.State): AddedBlocks;
  /** The tab's Python to edit, and the parts of it that can change (ADR 0014). */
  pythonEdit(tabId: string): Promise<PythonEdit>;
  /** What in this Python cannot become the tab's blocks; empty when it all can. */
  checkPython(tabId: string, text: string): Promise<readonly PythonProblem[]>;
  /**
   * Replaces the tab's blocks with this Python's, as one change the notice can undo; or returns
   * the problems and changes nothing.
   */
  applyPython(tabId: string, text: string): Promise<readonly PythonProblem[]>;
  /** Locks the blocks of every tab while Python is being edited, and unlocks them. */
  setLocked(locked: boolean): void;
  /**
   * Step through a run (ADR 0028): the blocks running at the step glow, the step's own the
   * brightest, and a block that has run more than once shows how many times ("×3"). `null` takes
   * it all away.
   */
  showSteps(
    running: readonly { readonly blockId: string; readonly current: boolean }[] | null,
    counts?: ReadonlyMap<string, number>,
  ): void;
  /**
   * The program made again with its marked copy (`stepped`, ADR 0028), from which the Blocks page
   * makes the hub's debug copy when Debug is pressed (ADR 0036, src/lib/debug/copy.ts).
   */
  programWithSteps(): GeneratedProgram;
  /** Calls `onTap` with the block tapped (a shadow's own block); the function returned stops it. */
  onBlockTap(onTap: (blockId: string) => void): () => void;
  /** A block's words as it shows them ("move ↑ for 100 mm"), or null when it is not there. */
  blockWords(blockId: string): string | null;
  /** The same without the blocks inside it ("repeat 4 times do"), or null when it is not there. */
  blockLine(blockId: string): string | null;
  /** The colour of a block, `#rrggbb`, or null when it is not there. */
  blockColour(blockId: string): string | null;
  /** A block's type, or null when it is not there. */
  blockType(blockId: string): string | null;
  /** The selected block and its lines of Python, both ways (ADR 0045). */
  readonly link: BlockLink;
  dispose(): void;
}

const STEP_NOW = 'mp-step-now';
const STEP_OTHER = 'mp-step-other';
const STEP_COUNT = 'mp-step-count';
const SVG_NS = 'http://www.w3.org/2000/svg';

/**
 * The longest line of a block's warning bubble, in characters. Blockly's bubble draws each line of
 * the text as it is, never wrapping it, so a long note (such as "at the same time"'s, ADR 0025 D3)
 * would run past the edge of a Learn level's blocks: it is wrapped as Blockly wraps a tooltip.
 * 40 keeps an English note inside a phone's blocks (390 px wide, 2026-12-21); at 60 it was cut
 * off on both sides there.
 */
const WARNING_LINE = 40;

interface Tab {
  readonly id: string;
  name: string;
  readonly element: HTMLDivElement;
  readonly workspace: Blockly.WorkspaceSvg;
}

/** The main tab's workspace: devices are set up there, for every tab. */
const mainWorkspace = (workspace: Blockly.Workspace) =>
  programTabsOf(workspace)[0]?.workspace ?? workspace;

/**
 * What the dynamic categories need, with the program's robot: a sensor block the child adds takes
 * its port from it (ADR 0016, amendment of 2026-12-19). Only the toolbox's flyouts (and the search
 * box and the touch sheet, which show their blocks) read it; blocks that are opened, pasted,
 * undone, read back from Python or handed over keep their own ports.
 */
function toolboxState(workspace: Blockly.Workspace, robot: RobotProfile | null): ToolboxState {
  const main = mainWorkspace(workspace);
  const variableNames = Object.fromEntries(
    DEVICE_TYPES.map((type) => [
      type,
      main
        .getVariableMap()
        .getVariablesOfType(type)
        .map((variable) => variable.getName()),
    ]),
  ) as Record<DeviceType, string[]>;
  return {
    devices: listSetUpDevices(main),
    variableNames,
    hasSetupBlock: main.getBlocksByType('mp_setup', false).length > 0,
    robot,
  };
}

function simpleToolboxState(
  workspace: Blockly.Workspace,
  robot: RobotProfile | null,
): SimpleToolboxState {
  // Movement settings may be in any tab; they apply to the whole program.
  const blocks = programTabsOf(workspace).flatMap((tab) =>
    tab.workspace.getAllBlocks(false).filter((block) => block.isEnabled()),
  );
  return { hints: getPortHints(), movement: wheelPortsOf(blocks, robot), robot };
}

/** In other tabs, devices are set up in main; the Setup category says so. */
function tabSetupFlyout(workspace: Blockly.Workspace, robot: RobotProfile | null): FlyoutItem[] {
  return programTabsOf(workspace)[0]?.workspace === workspace
    ? setupFlyout(toolboxState(workspace, robot))
    : [
        {
          kind: 'label',
          text: blockText('Devices are set up in the main tab. Blocks in every tab can use them.'),
        },
      ];
}

/**
 * The detailed blocks name devices by Blockly variables, which belong to one workspace. Each tab
 * gets the main tab's device variables, with the same ids and names, so its blocks can name them.
 * Not recorded for Undo.
 */
function syncDeviceVariables(tabs: readonly Tab[]): void {
  const [main, ...others] = tabs;
  if (!main || others.length === 0) return;
  const devices = DEVICE_TYPES.flatMap((type) =>
    main.workspace.getVariableMap().getVariablesOfType(type),
  );
  if (devices.length === 0) return;
  const wasEnabled = Blockly.Events.isEnabled();
  if (wasEnabled) Blockly.Events.disable();
  try {
    for (const tab of others) {
      const map = tab.workspace.getVariableMap();
      for (const device of devices) {
        const existing = map.getVariableById(device.getId());
        try {
          if (!existing) map.createVariable(device.getName(), device.getType(), device.getId());
          else if (existing.getName() !== device.getName()) {
            map.renameVariable(existing, device.getName());
          }
        } catch {
          // The tab has another variable with this name; its blocks show a problem instead.
        }
      }
    }
  } finally {
    if (wasEnabled) Blockly.Events.enable();
  }
}

const STARTER_PROGRAM: SavedProgram = {
  tabs: [{ name: MAIN_TAB_NAME, workspace: STARTER_WORKSPACE }],
};

/** Loads every tab into scratch workspaces first, so a broken file changes nothing. */
function checkLoads(tabs: readonly ProgramTabState[]): void {
  const scratch = tabs.map((tab, index) => ({
    id: index === 0 ? MAIN_TAB_ID : `check-${index}`,
    name: tab.name,
    workspace: new Blockly.Workspace(),
  }));
  const wasEnabled = Blockly.Events.isEnabled();
  if (wasEnabled) Blockly.Events.disable();
  try {
    for (const tab of scratch) linkTab(tab.workspace, () => scratch);
    for (const [index, tab] of tabs.entries()) {
      Blockly.serialization.workspaces.load(
        upgradeWorkspace(tab.workspace),
        scratch[index]!.workspace,
      );
    }
  } finally {
    if (wasEnabled) Blockly.Events.enable();
    for (const tab of scratch) tab.workspace.dispose();
  }
}

export function createEditor(options: EditorOptions): EditorHandle {
  let language = options.language ?? ENGLISH_BLOCKS;
  applyBlockLanguage(language);
  // The blocks' language on the blocks, for the page's styles (Thai's weight in a warning's
  // bubble, src/app/globals.css) and for screen readers: English blocks on a Thai page are English.
  options.host.lang = language.locale;
  registerBlocks();
  // Room between the lines of a warning's bubble, for Thai (./bubble-text.ts, 2026-12-21).
  installBubbleText();
  installQuickFields();
  // A block's help card in place of Blockly's tooltip (./help/card.ts, 2026-12-14).
  installBlockHelp();
  // On a touch screen: a tap on a toolbox block, and the block menu (./help/sheet.ts, 2026-12-15).
  installTouchHelp();
  // A finger that lands on a toolbox block moves the toolbox along (./toolbox-swipe.ts, 2027-01-02).
  installToolboxSwipe();
  // The window that asks for a value on a phone or a tablet (./value-dialog.ts, 2026-12-26).
  installValueDialog();
  registerSearchCategory();
  registerPictureCategories();
  registerClipboard();
  const themes = getThemes();
  let dark = options.dark;
  let tabs: Tab[] = [];
  let programTabs: ProgramTab[] = [];
  let active: Tab | null = null;
  let previous: ProgramSnapshot | null = null;
  /** The program as `follow` last showed it, to see whether anything was changed here since. */
  let followed: string | null = null;
  const programChange = (said: Said) => options.onProgramChange(say(said), said);
  /** The blocks showSteps marked, to unmark (ADR 0028). */
  let stepped: Blockly.BlockSvg[] = [];
  const markedBlocks = new Map<string, Tab>();
  // Tab ids stay the same while the page is open; they are not saved.
  let lastTabNumber = 1;
  const nextTabId = () => `tab-${(lastTabNumber += 1)}`;

  const listTabs = () => {
    programTabs = tabs.map((tab) => ({ id: tab.id, name: tab.name, workspace: tab.workspace }));
  };
  const reportTabs = () =>
    options.onTabs(
      tabs.map((tab) => ({ id: tab.id, name: tab.name })),
      active?.id ?? MAIN_TAB_ID,
    );

  let meta = options.meta;
  const applyMeta = (next: ProgramMeta) => {
    if (sameMeta(meta, next)) return;
    const robotChanged = !sameRobot(meta.robot, next.robot);
    meta = next;
    options.onMeta(next);
    // The robot sets the drive base, so the Python changes with it (ADR 0016, D4).
    if (robotChanged) schedule();
  };

  let history: EditorHistory = { canUndo: false, canRedo: false };
  const reportHistory = () => {
    const workspace = active?.workspace;
    const next = {
      canUndo: (workspace?.getUndoStack().length ?? 0) > 0,
      canRedo: (workspace?.getRedoStack().length ?? 0) > 0,
    };
    if (next.canUndo === history.canUndo && next.canRedo === history.canRedo) return;
    history = next;
    options.onHistory(next);
  };

  const save = (): SavedProgram => ({
    tabs: tabs.map((tab) => ({
      name: tab.name,
      workspace: Blockly.serialization.workspaces.save(tab.workspace),
    })),
    active: active?.name ?? MAIN_TAB_NAME,
  });

  /** Every port the blocks of every tab name, with the kind each wants there, in port order. */
  const usedPorts = (): PortUse[] => {
    const used = new Map<string, PortUse>();
    for (const tab of tabs) {
      for (const block of tab.workspace.getAllBlocks(false)) {
        for (const use of blockPortUses(block)) used.set(`${use.port}${use.kind}`, use);
      }
    }
    return [...used.values()].sort(
      (a, b) => PORTS.indexOf(a.port) - PORTS.indexOf(b.port) || a.kind.localeCompare(b.kind),
    );
  };

  let generateOptions: Omit<GenerateOptions, 'robot'> = options.generate ?? {};
  const readOptions = options.offered ? { offered: options.offered } : {};
  /** The program of the blocks as they are now; one that cannot be made says so (it cannot run). */
  const generate = (): GeneratedProgram => {
    try {
      syncDeviceVariables(tabs);
      syncSharedVariables(programTabs);
      syncFunctionBlocks(programTabs);
    } catch (error) {
      return failedProgram(error, programTabs, meta.robot);
    }
    return generateTabs(programTabs, { ...generateOptions, robot: meta.robot });
  };
  /** The program the page has, and which lines of it each block made: worked out when first asked
   * for, once for each program (ADR 0045). */
  let current: GeneratedProgram | null = null;
  let lines: BlockLines | null | undefined;
  const blockLines = (): BlockLines | null => {
    if (lines === undefined) {
      const made = { ...generateOptions, robot: meta.robot };
      lines = current && blockLinesOf(programTabs, made, current);
    }
    return lines;
  };
  const link = createBlockLink({
    host: options.host,
    tabs: () => tabs,
    selectTab: (id) => selectTab(id),
    lines: blockLines,
  });
  /** The blocks as `onChange` last had them. */
  let told: SavedProgram | null = null;
  const update = () => {
    const program = generate();
    current = program;
    lines = undefined;
    const byBlock = new Map<string, { tab: Tab; messages: string[] }>();
    // Problems stop the program running; warnings only say something (ADR 0025, D3).
    for (const problem of [...program.problems, ...program.warnings]) {
      const tab = tabs.find((each) => each.id === problem.tabId);
      if (!problem.blockId || !tab) continue;
      const entry = byBlock.get(problem.blockId) ?? { tab, messages: [] };
      entry.messages.push(problem.message);
      byBlock.set(problem.blockId, entry);
    }
    for (const [id, tab] of markedBlocks) {
      if (!byBlock.has(id)) tab.workspace.getBlockById(id)?.setWarningText(null);
    }
    markedBlocks.clear();
    for (const [id, { tab, messages }] of byBlock) {
      tab.workspace
        .getBlockById(id)
        ?.setWarningText(Blockly.utils.string.wrap(messages.join('\n'), WARNING_LINE));
      markedBlocks.set(id, tab);
    }
    link.refresh();
    told = save();
    options.onChange(program, told, usedPorts());
  };

  // Regenerate once per frame at most, after real changes (not clicks, scrolls, or selection).
  let frame = 0;
  const schedule = () => {
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      update();
    });
  };

  /**
   * Which blocks are loose, and so have no Python: Blockly's own rule (`disableOrphans`, a listener
   * of every tab), which it goes by one frame after a block is put in the program or taken out.
   */
  const settleLoose = () => {
    for (const { workspace } of tabs) {
      for (const top of workspace.getTopBlocks(false)) {
        const loose = top.outputConnection || top.previousConnection;
        // In the program, parents first: a block is loose no more once the one above it is not.
        const settling = loose
          ? [top]
          : top.getDescendants(false).filter((each) => each.hasDisabledReason('ORPHANED_BLOCK'));
        for (const block of settling) {
          Blockly.Events.disableOrphans(new Blockly.Events.BlockMove(block));
        }
      }
    }
  };

  const show = (tab: Tab, visible: boolean) => {
    tab.element.dataset.active = String(visible);
    tab.element.inert = !visible;
    if (visible) Blockly.svgResize(tab.workspace);
  };

  const hidePopups = () => {
    active?.workspace.hideChaff();
    Blockly.WidgetDiv.hide();
    Blockly.DropDownDiv.hideWithoutAnimation();
  };

  const selectTab = (id: string) => {
    const next = tabs.find((tab) => tab.id === id);
    if (!next || next === active) return;
    hidePopups();
    if (active) show(active, false);
    active = next;
    show(next, true);
    reportTabs();
    reportHistory();
    schedule();
  };

  const actions = {
    /**
     * The program's robot, from which ⊕ on a motor block takes the next motor (ADR 0016,
     * amendment "new motor blocks take the robot's ports"); none in a Learn level, whose blocks
     * are left as they are (amendment of 2026-12-19, decision 6).
     */
    programRobot: () => (options.toolbox ? null : meta.robot),
    /** A block's own lines, for its help card; a value block's, as they are in its statement. */
    blockPython: (block: Blockly.Block) => {
      const tab = tabs.find((each) => each.workspace === block.workspace);
      const made = tab && blockLines();
      if (!made) return null;
      if (block.outputConnection) {
        return made.values.get(blockKey({ tabId: tab.id, blockId: block.id })) ?? null;
      }
      const own = linesOfBlock(made, tab.id, [block.id]);
      return own && ownPython(made, own);
    },
    moveToTab(block: Blockly.Block, tabId: string) {
      const from = tabs.find((tab) => tab.workspace === block.workspace);
      const to = tabs.find((tab) => tab.id === tabId);
      if (!from || !to || from === to) return;
      previous = { program: save(), meta };
      hidePopups();
      const name =
        block.type === FUNCTION_BLOCKS.define ? (block.getFieldValue('NAME') as string) : '';
      // Variables go along with their names; ids stay, so every call still finds the function.
      const state = Blockly.serialization.blocks.save(block, {
        addCoordinates: false,
        doFullSerialization: true,
        saveIds: true,
      });
      if (!state) return;
      const bottom = Math.max(
        0,
        ...to.workspace.getTopBlocks(false).map((top) => top.getBoundingRectangle().bottom),
      );
      Blockly.Events.disable();
      try {
        block.dispose(false);
        Blockly.serialization.blocks.append(
          { ...state, x: 24, y: bottom + 48 } as Blockly.serialization.blocks.State,
          to.workspace,
        );
      } finally {
        Blockly.Events.enable();
      }
      // Each tab's history may name the block in its old place.
      from.workspace.clearUndo();
      to.workspace.clearUndo();
      selectTab(to.id);
      to.workspace.centerOnBlock(state.id ?? null);
      reportHistory();
      schedule();
      programChange(
        name
          ? { key: 'tabs.moved', values: { name, tab: to.name } }
          : { key: 'tabs.movedBlocks', values: { tab: to.name } },
      );
    },
    deleteSharedVariable(id: string) {
      const variable = tabs
        .map((tab) => tab.workspace.getVariableMap().getVariableById(id))
        .find((each) => each !== null);
      if (!variable) return;
      previous = { program: save(), meta };
      hidePopups();
      const blocks = deleteShared(programTabs, id);
      // Each tab's history may name the variable or the blocks that used it.
      for (const tab of tabs) tab.workspace.clearUndo();
      reportHistory();
      schedule();
      programChange({
        key: 'blocks.deletedShared',
        values: { name: variable.getName(), blocks: { said: blockCount(blocks) } },
      });
    },
  };

  /** The toolbox (a Learn level's blocks, or the categories) in the blocks' language. */
  const toolboxDefinition = () =>
    localizeToolbox(
      options.toolbox ? { kind: 'flyoutToolbox', contents: options.toolbox } : TOOLBOX,
    ) as unknown as Blockly.utils.toolbox.ToolboxDefinition;

  /** Makes every tab's blocks and toolbox again: their words changed, the program did not. */
  const blocksAgain = () => {
    hidePopups();
    for (const tab of tabs) {
      const wasReadOnly = tab.workspace.isReadOnly();
      tab.workspace.setIsReadOnly(false);
      remakeBlocks(tab.workspace);
      tab.workspace.setIsReadOnly(wasReadOnly);
      tab.workspace.updateToolbox(toolboxDefinition());
    }
    // The steps' marks were on the old blocks (ADR 0028); the page shows them again.
    stepped = [];
    update();
  };
  // The colours' names on the blocks' circles, switched on or off (./colour-names.ts).
  const stopColourNames = subscribeColourNames(blocksAgain);

  const createTab = (id: string, name: string): Tab => {
    const element = document.createElement('div');
    element.className = 'blocks-tab';
    element.dataset.tab = id;
    options.host.append(element);
    const workspace = Blockly.inject(element, {
      toolbox: toolboxDefinition(),
      theme: dark ? themes.dark : themes.light,
      ...(options.toolboxOnTop ? { horizontalLayout: true, toolboxPosition: 'start' } : {}),
      // A Learn level's few blocks stay in one row: its row is always open, over the program.
      ...(options.toolboxOnTop && !options.toolbox
        ? { plugins: { flyoutsHorizontalToolbox: ColumnFlyout } }
        : {}),
      renderer: 'zelos',
      media: BLOCKLY_MEDIA_PATH,
      sounds: false,
      trashcan: true,
      zoom: {
        controls: true,
        wheel: false,
        startScale: options.startScale ?? 0.75,
        maxScale: 2,
        minScale: 0.4,
      },
      move: { scrollbars: true, drag: true, wheel: true },
      grid: { spacing: 24, length: 2, colour: 'rgba(128, 128, 128, 0.25)', snap: false },
    });
    hideShutBinScrollbar(workspace);
    // Its own sounds are off (`sounds`), yet it makes a sound engine for itself and each flyout.
    for (const each of Blockly.common.getAllWorkspaces()) {
      const engine = each instanceof Blockly.WorkspaceSvg && each.getAudioManager()['context'];
      if (engine) sleepsUnlessPlayed(engine);
    }
    for (const [category, build] of [
      ['MP_OUTPUT', outputFlyout],
      ['MP_INPUT', inputFlyout],
    ] as const) {
      workspace.registerToolboxCategoryCallback(
        category,
        (ws) =>
          build(toolboxState(ws, meta.robot)) as unknown as Blockly.utils.toolbox.FlyoutDefinition,
      );
    }
    // The program's robot as it is when the category opens (`meta` changes with it).
    workspace.registerToolboxCategoryCallback(
      'MP_SETUP',
      (ws) => tabSetupFlyout(ws, meta.robot) as unknown as Blockly.utils.toolbox.FlyoutDefinition,
    );
    for (const [category, build] of [
      ['MP_MOVEMENT', movementFlyout],
      ['MP_MOTORS', motorsFlyout],
      ['MP_CONDITIONS', conditionsFlyout],
      ['MP_SENSORS', sensorsFlyout],
      ['MP_CONTROLLER', controllerFlyout],
    ] as const) {
      workspace.registerToolboxCategoryCallback(
        category,
        (ws) =>
          build(
            simpleToolboxState(ws, meta.robot),
          ) as unknown as Blockly.utils.toolbox.FlyoutDefinition,
      );
    }
    workspace.registerToolboxCategoryCallback(
      'MP_FUNCTIONS',
      (ws) => functionsFlyout(ws) as unknown as Blockly.utils.toolbox.FlyoutDefinition,
    );
    workspace.registerToolboxCategoryCallback(
      'MP_LISTS',
      (ws) => listsFlyout(ws) as unknown as Blockly.utils.toolbox.FlyoutDefinition,
    );
    workspace.registerToolboxCategoryCallback(
      'MP_VARIABLES',
      (ws) => variablesFlyout(ws) as unknown as Blockly.utils.toolbox.FlyoutDefinition,
    );
    linkTab(workspace, () => programTabs, actions);
    watchSharedVariables(workspace);
    workspace.addChangeListener(Blockly.Events.disableOrphans);
    if (options.onCue) watchBlockSounds(workspace, options.onCue);
    link.watch(workspace);
    workspace.addChangeListener((event) => {
      if (!event.isUiEvent) schedule();
    });
    workspace.addChangeListener(() => {
      if (workspace === active?.workspace) reportHistory();
    });
    const tab: Tab = { id, name, element, workspace };
    show(tab, false);
    return tab;
  };

  const disposeTabs = () => {
    hidePopups();
    for (const tab of tabs) {
      tab.workspace.dispose();
      tab.element.remove();
    }
    tabs = [];
    programTabs = [];
    active = null;
    markedBlocks.clear();
  };

  /** Builds every tab from a saved program; throws if a tab cannot be loaded. */
  const build = (program: SavedProgram) => {
    disposeTabs();
    const states = cleanTabNames(program.tabs.length > 0 ? program.tabs : STARTER_PROGRAM.tabs);
    tabs = states.map((state, index) =>
      createTab(index === 0 ? MAIN_TAB_ID : nextTabId(), state.name),
    );
    listTabs();
    Blockly.Events.disable();
    try {
      for (const [index, state] of states.entries()) {
        Blockly.serialization.workspaces.load(
          upgradeWorkspace(state.workspace),
          tabs[index]!.workspace,
        );
      }
      ensureRequiredBlocks(tabs[0]!.workspace);
    } finally {
      Blockly.Events.enable();
    }
    // A fixed toolbox (a Learn level's) was drawn before the program's variables were loaded, so
    // its variable blocks would name a variable Blockly made up ("set i to"): draw it again now.
    if (options.toolbox) {
      for (const tab of tabs) tab.workspace.updateToolbox(toolboxDefinition());
    }
    syncDeviceVariables(tabs);
    syncSharedVariables(programTabs);
    syncFunctionBlocks(programTabs);
    active = tabs.find((tab) => tab.name === program.active) ?? tabs[0]!;
    show(active, true);
    reportTabs();
    reportHistory();
  };

  let restoredStarter = false;
  try {
    build(options.saved ?? STARTER_PROGRAM);
  } catch (error) {
    console.warn('The saved blocks could not be loaded.', error);
    build(STARTER_PROGRAM);
    restoredStarter = options.saved !== null;
  }
  const newProgramMeta = (): ProgramMeta => ({
    ...NEW_PROGRAM_META,
    robot: options.newRobot?.() ?? null,
  });
  if (restoredStarter || options.saved === null) applyMeta(newProgramMeta());

  /** Replaces the whole program; the old one can be put back. */
  const replace = (program: SavedProgram, next: ProgramMeta) => {
    checkLoads(program.tabs);
    previous = { program: save(), meta };
    build(program);
    applyMeta(next);
    schedule();
  };

  const observer = new ResizeObserver(() => {
    for (const tab of tabs) Blockly.svgResize(tab.workspace);
  });
  observer.observe(options.host);
  update();

  return {
    restoredStarter,
    catchUp() {
      settleLoose();
      // A frame on its way: another robot changes the Python and leaves the blocks as they were.
      if (frame || JSON.stringify(save()) !== JSON.stringify(told)) {
        cancelAnimationFrame(frame);
        frame = 0;
        update();
      }
      return current;
    },
    setDark(next) {
      // The theme store tells of every change of choice, which may leave the theme as it was.
      if (next === dark) return;
      dark = next;
      for (const tab of tabs) tab.workspace.setTheme(next ? themes.dark : themes.light);
    },
    setLanguage(next) {
      if (next === language) return;
      language = next;
      hidePopups();
      applyBlockLanguage(next);
      options.host.lang = next.locale;
      blocksAgain();
    },
    sayAgain() {
      update();
    },
    setGenerate(next) {
      generateOptions = next;
      update();
    },
    setPortHints(hints) {
      setPortHints(hints);
    },
    moveBlockPorts(moves, robotName) {
      const move = new Map<PortName, PortName>(moves.map((each) => [each.from, each.to]));
      if (move.size === 0) return 0;
      const before: ProgramSnapshot = { program: save(), meta };
      hidePopups();
      // One group of events: one Undo in a tab takes back all of that tab's ports.
      const blocks = moveProgramPorts(
        tabs.map((tab) => tab.workspace),
        move,
      );
      if (blocks === 0) return 0;
      // The notice's Undo puts every tab's ports back at once.
      previous = before;
      setTimeout(reportHistory, 0);
      schedule();
      programChange({
        key: 'blocks.portsMoved',
        values: { name: robotName, blocks: { said: blockCount(blocks) } },
      });
      return blocks;
    },
    undo() {
      const workspace = active?.workspace;
      if (!workspace) return;
      workspace.hideChaff();
      workspace.undo(false);
      // Undo itself records nothing, and its events may all be filtered away.
      setTimeout(reportHistory, 0);
    },
    redo() {
      const workspace = active?.workspace;
      if (!workspace) return;
      workspace.hideChaff();
      workspace.undo(true);
      setTimeout(reportHistory, 0);
    },
    reset() {
      // A new program, for the robot a new program starts with (ADR 0016, amendment of
      // 2026-12-18, decision 4; until then Start over kept the old program's robot).
      replace(STARTER_PROGRAM, newProgramMeta());
    },
    open(next, nextMeta) {
      replace({ tabs: next }, nextMeta);
    },
    follow(next, nextMeta) {
      const shown = () => JSON.stringify([save().tabs, meta]);
      const untouched = followed === shown();
      if (JSON.stringify(next.tabs) === JSON.stringify(save().tabs)) {
        applyMeta(nextMeta);
        if (untouched) followed = shown();
        return;
      }
      const mine = untouched ? previous : null;
      replace(next, nextMeta);
      // Followed again with nothing changed here between: Undo still gives this window's own back,
      // not the other window's program of a moment ago.
      previous = mine ?? previous;
      followed = shown();
      programChange({ key: 'blocks.openTwice' });
    },
    undoProgramChange() {
      if (!previous) return;
      const back = previous;
      previous = null;
      build(back.program);
      applyMeta(back.meta);
      schedule();
    },
    save,
    tabIsEmpty: () => !active || active.workspace.getTopBlocks(false).length === 0,
    async drawBlocks() {
      const { drawBlocks } = await import('./picture');
      const tab = active;
      if (!tab) return [];
      return drawBlocks(
        Blockly.serialization.workspaces.save(tab.workspace),
        options.host,
        themes.light,
        BLOCKLY_MEDIA_PATH,
        // In the tab's place among the others, so its blocks find the functions they call.
        (workspace) =>
          linkTab(
            workspace,
            () => programTabs.map((each) => (each.id === tab.id ? { ...each, workspace } : each)),
            actions,
          ),
      );
    },
    setMeta: applyMeta,
    meta: () => meta,
    selectTab,
    addTab() {
      if (tabs.length >= MAX_TABS) return refuse({ key: 'tabs.tooMany', values: { n: MAX_TABS } });
      const taken = [
        ...tabs.map((tab) => tab.name),
        ...[...collectFunctions(programTabs).values()].map((info) => info.name),
      ];
      const tab = createTab(nextTabId(), newTabName(taken));
      tabs.push(tab);
      listTabs();
      syncDeviceVariables(tabs);
      syncSharedVariables(programTabs);
      selectTab(tab.id);
      return { ok: true, tab: { id: tab.id, name: tab.name } };
    },
    renameTab(id, text) {
      const tab = tabs.find((each) => each.id === id);
      if (!tab || tab.id === MAIN_TAB_ID) return refuse({ key: 'tabs.mainKeeps' });
      const taken = [
        ...tabs.filter((each) => each !== tab).map((each) => each.name),
        ...[...collectFunctions(programTabs).values()].map((info) => info.name),
      ];
      const check = checkTabName(text, taken);
      if (check.ok && check.name !== tab.name) {
        tab.name = check.name;
        listTabs();
        reportTabs();
        schedule();
      }
      return check;
    },
    closeTab(id) {
      const tab = tabs.find((each) => each.id === id);
      if (!tab || tab.id === MAIN_TAB_ID) return;
      const blocks = tab.workspace.getAllBlocks(false).length;
      previous = { program: save(), meta };
      const index = tabs.indexOf(tab);
      if (tab === active) selectTab((tabs[index - 1] ?? tabs[0]!).id);
      tab.workspace.dispose();
      tab.element.remove();
      tabs = tabs.filter((each) => each !== tab);
      for (const [blockId, owner] of markedBlocks) if (owner === tab) markedBlocks.delete(blockId);
      listTabs();
      reportTabs();
      schedule();
      if (blocks > 0) {
        programChange({
          key: 'tabs.closed',
          values: { tab: tab.name, blocks: { said: blockCount(blocks) } },
        });
      }
    },
    addToTab(tabId, state) {
      const tab = tabs.find((each) => each.id === tabId) ?? tabs[0];
      if (!tab) {
        const said: Said = { key: 'blocks.stillLoading' };
        return { blocks: 0, attached: false, shownId: '', message: say(said), said };
      }
      // The notice's Undo puts the program back as it was (undoProgramChange).
      previous = { program: save(), meta };
      selectTab(tab.id);
      const { workspace } = tab;
      const bottom = Math.max(
        0,
        ...workspace.getTopBlocks(false).map((top) => top.getBoundingRectangle().bottom),
      );
      const added = addToTab(
        workspace,
        { name: tab.name, isMain: tab.id === MAIN_TAB_ID },
        state,
        bottom,
        programContents(previous.program.tabs) === 'starter',
      );
      workspace.centerOnBlock(added.shownId);
      reportHistory();
      schedule();
      options.onProgramChange(added.message, added.said);
      return added;
    },
    showBlock(tabId, blockId) {
      selectTab(tabId);
      const block = active?.workspace.getBlockById(blockId) as Blockly.BlockSvg | null;
      if (!block || !active) return;
      active.workspace.centerOnBlock(blockId);
      Blockly.common.setSelected(block);
    },
    async pythonEdit(tabId) {
      const { pythonForEditing } = await loadPythonTools();
      // The Python as it is shown: a robot in a team's runs with run_task (ADR 0026).
      return pythonForEditing(programTabs, tabId, { ...generateOptions, robot: meta.robot });
    },
    async checkPython(tabId, text) {
      const { readTabPython } = await loadPythonTools();
      return readTabPython(programTabs, tabId, text, readOptions).problems;
    },
    async applyPython(tabId, text) {
      const { readTabPython } = await loadPythonTools();
      const tab = tabs.find((each) => each.id === tabId);
      if (!tab) return [{ from: 0, to: 0, message: blockText('This tab is gone.') }];
      const read = readTabPython(programTabs, tabId, text, readOptions);
      if (read.problems.length > 0 || !read.state) return read.problems;
      previous = { program: save(), meta };
      hidePopups();
      const wasReadOnly = tab.workspace.isReadOnly();
      tab.workspace.setIsReadOnly(false);
      Blockly.Events.disable();
      try {
        Blockly.serialization.workspaces.load(read.state, tab.workspace);
        // New functions go below the other blocks.
        const unplaced = new Set(read.unplaced);
        let bottom = Math.max(
          0,
          ...tab.workspace
            .getTopBlocks(false)
            .filter((block) => !unplaced.has(block.id))
            .map((block) => block.getBoundingRectangle().bottom),
        );
        for (const id of read.unplaced) {
          const block = tab.workspace.getBlockById(id);
          if (!block) continue;
          block.moveTo(new Blockly.utils.Coordinate(24, bottom + 48));
          bottom = block.getBoundingRectangle().bottom;
        }
      } finally {
        Blockly.Events.enable();
        tab.workspace.setIsReadOnly(wasReadOnly);
      }
      tab.workspace.clearUndo();
      reportHistory();
      schedule();
      const dropped = read.droppedDisabled;
      programChange({
        key:
          dropped === 0
            ? 'code.updated'
            : dropped === 1
              ? 'code.updatedDroppedOne'
              : 'code.updatedDroppedMany',
        values: { tab: tab.name, n: dropped },
      });
      return [];
    },
    setLocked(locked) {
      hidePopups();
      for (const tab of tabs) tab.workspace.setIsReadOnly(locked);
    },
    showSteps(running, counts) {
      for (const block of stepped) {
        block.removeClass(STEP_NOW);
        block.removeClass(STEP_OTHER);
        block.getSvgRoot().querySelector(`:scope > .${STEP_COUNT}`)?.remove();
      }
      stepped = [];
      if (!running) return;
      const find = (id: string) => {
        for (const tab of tabs) {
          const block = tab.workspace.getBlockById(id) as Blockly.BlockSvg | null;
          if (block) return { tab, block };
        }
        return null;
      };
      for (const { blockId, current } of running) {
        const found = find(blockId);
        if (!found) continue;
        found.block.addClass(current ? STEP_NOW : STEP_OTHER);
        stepped.push(found.block);
        if (current) {
          if (active !== found.tab) selectTab(found.tab.id);
          // Into view only when it is not: the blocks do not jump about at every step.
          const box = found.block.getBoundingRectangleWithoutChildren();
          const view = found.tab.workspace.getMetricsManager().getViewMetrics(true);
          const inside =
            box.left >= view.left &&
            box.top >= view.top &&
            box.right <= view.left + view.width &&
            box.bottom <= view.top + view.height;
          if (!inside) found.tab.workspace.centerOnBlock(blockId);
        }
      }
      for (const [blockId, count] of counts ?? []) {
        if (count < 2) continue;
        const found = find(blockId);
        if (!found) continue;
        // On the block's own drawing, so it moves and zooms with it.
        const badge = document.createElementNS(SVG_NS, 'g');
        badge.setAttribute('class', STEP_COUNT);
        badge.setAttribute('transform', `translate(${found.block.width - 14} -9)`);
        const words = `×${count}`;
        const pill = document.createElementNS(SVG_NS, 'rect');
        const width = 12 + 7 * words.length;
        pill.setAttribute('x', String(-width / 2));
        pill.setAttribute('y', '-9');
        pill.setAttribute('width', String(width));
        pill.setAttribute('height', '18');
        pill.setAttribute('rx', '9');
        const text = document.createElementNS(SVG_NS, 'text');
        text.setAttribute('text-anchor', 'middle');
        text.setAttribute('y', '4');
        text.textContent = words;
        badge.append(pill, text);
        found.block.getSvgRoot().appendChild(badge);
        if (!stepped.includes(found.block)) stepped.push(found.block);
      }
    },
    programWithSteps() {
      return generateTabs(programTabs, { ...generateOptions, robot: meta.robot, steps: true });
    },
    onBlockTap(onTap) {
      // A tap is a press and a let-go in about the same place: a drag scrolls the blocks. The
      // block is the one pressed: Blockly captures the pointer, so the let-go is not on it.
      let down: { x: number; y: number; id: string | null } | null = null;
      const press = (event: PointerEvent) => {
        const element = (event.target as Element | null)?.closest('[data-id]');
        down = { x: event.clientX, y: event.clientY, id: element?.getAttribute('data-id') ?? null };
      };
      const release = (event: PointerEvent) => {
        const from = down;
        down = null;
        if (!from || Math.hypot(event.clientX - from.x, event.clientY - from.y) > 6) return;
        const id = from.id;
        if (!id) return;
        for (const tab of tabs) {
          let block = tab.workspace.getBlockById(id);
          while (block?.isShadow()) block = block.getParent();
          if (block) {
            onTap(block.id);
            return;
          }
        }
      };
      options.host.addEventListener('pointerdown', press, true);
      options.host.addEventListener('pointerup', release, true);
      return () => {
        options.host.removeEventListener('pointerdown', press, true);
        options.host.removeEventListener('pointerup', release, true);
      };
    },
    blockType(blockId) {
      for (const tab of tabs) {
        const block = tab.workspace.getBlockById(blockId);
        if (block) return block.type;
      }
      return null;
    },
    blockWords(blockId) {
      for (const tab of tabs) {
        const block = tab.workspace.getBlockById(blockId);
        if (block) return blockWords(block);
      }
      return null;
    },
    blockLine(blockId) {
      for (const tab of tabs) {
        const block = tab.workspace.getBlockById(blockId);
        if (block) return blockLine(block);
      }
      return null;
    },
    blockColour(blockId) {
      for (const tab of tabs) {
        const block = tab.workspace.getBlockById(blockId);
        if (block) return block.getColour();
      }
      return null;
    },
    link,
    dispose() {
      stopColourNames();
      link.dispose();
      setPortHints({});
      cancelAnimationFrame(frame);
      observer.disconnect();
      disposeTabs();
      options.host.removeAttribute('lang');
    },
  };
}
