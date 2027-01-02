'use client';

import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState, type ComponentProps } from 'react';
import { ButtonPicture, tonedClass } from '@/components/ButtonPicture';
import { ConnectButton } from '@/components/hub/ConnectButton';
import { SkipToBlocks } from '@/components/SkipToBlocks';
import { DeviceBar } from '@/components/hub/DeviceBar';
import { PageGuide } from '@/components/PageGuide';
import { StudioBrand } from '@/components/StudioNav';
import { MonitorPanel } from '@/components/hub/MonitorPanel';
import { PlotterCard } from '@/components/hub/PlotterCard';
import { linkSummary, programSummary } from '@/components/hub/status';
import { useBlocksEditor } from '@/hooks/useBlocksEditor';
import { leaveTryNote } from '@/hooks/useTryOnScreen';
import { useFollowOtherWindow } from '@/hooks/useFollowOtherWindow';
import { useGitHub } from '@/hooks/useGitHub';
import { useHubRunner } from '@/hooks/useHubRunner';
import { useFromLearn, useIncomingBlocks } from '@/hooks/useIncomingBlocks';
import { programActive } from '@/lib/ble/run-guard';
import { describeSteps, stepsToBlocks } from '@/lib/blocks/incoming';
import { fromLearnFileName } from '@/lib/learn/from-learn';
import { useMounted } from '@/hooks/useMounted';
import { usePythonEditing } from '@/hooks/usePythonEditing';
import { useSharedProgram } from '@/hooks/useShare';
import { saveProgramForEditor } from '@/hooks/useProgramRunner';
import { useStoredState } from '@/hooks/useStoredState';
import { useFromVideo } from '@/hooks/useVideoPrograms';
import { hintsFromKey, hintsKey } from '@/lib/blocks/fields/hints';
import { hardwareWarnings } from '@/lib/blocks/hardware';
import { listMistakeIn } from '@/lib/blocks/list-mistakes';
import { blockOfTrace, hubError, whyStopped } from '@/lib/blocks/why-stopped';
import type { ProgramMeta } from '@/lib/blocks/program-meta';
import {
  asksBeforeRun,
  blockPortMoves,
  portsSummary,
  robotChoices,
  robotPortMoves,
} from '@/lib/blocks/program-robot';
import { sameRobot, type RobotProfile } from '@/lib/robots/profile';
import { useRobots } from '@/hooks/useRobots';
import { copyText } from '@/lib/hwtest/share';
import { WhyStopped } from '@/components/WhyStopped';
import type { GeneratedProgram } from '@/lib/blocks/generator';
import { hubDebugCopy, plainLineOfDebug, type HubDebugCopy } from '@/lib/debug/copy';
import { BlockCode } from './BlockCode';
import { ControllerPanel } from './ControllerPanel';
import { DebugBar } from './DebugBar';
import { GitHubSettingsDialog } from './GitHubSettingsDialog';
import { LoadDialog } from './LoadDialog';
import { PythonEditPane } from './PythonEditPane';
import { BlockWordsButton } from '@/components/BlockWordsButton';
import { RobotOffer, RobotQuestion } from './RobotAsk';
import { RobotPicker } from './RobotPicker';
import { SaveDialog } from './SaveDialog';
import { ShareDialog } from './ShareDialog';
import { TabBar } from './TabBar';
import { HistoryButtons } from '../HistoryButtons';
import { LanguageMenu } from '@/components/LanguageMenu';
import { useLocale, useWords } from '@/hooks/useLocale';
import { useSaid } from '@/hooks/useSaid';
import { useShowStopped } from '@/hooks/useShowStopped';
import type { Said } from '@/lib/learn/said';
import type { AiPanel as AiPanelType } from './AiPanel';
import { sayIn } from './describe';
import { LOCALES } from '@/lib/i18n/locales';
import { wordsFor } from '@/lib/i18n/words';

/**
 * The monitor's "Program started." note, in any language: useHubRunner writes it in the language
 * shown when it happens, and the page may have changed language since. Asked each time, not kept
 * in a table: another language's words come after this module (src/lib/i18n/tables.ts).
 */
const isStartedNote = (text: string): boolean =>
  LOCALES.some((locale) => wordsFor(locale)('hub.note.started') === text);

/** The AI helper's place while it loads. */
function AiLoading() {
  const words = useWords();
  return (
    <aside className="studio-side ai-side" aria-busy="true">
      <p className="muted ai-loading">{words('blocks.aiLoading')}</p>
    </aside>
  );
}

/** In its place when it did not come over the line: the blocks beside it go on. */
function AiMissing({ onClose }: { onClose: () => void }) {
  const words = useWords();
  return (
    <aside className="studio-side ai-side" data-testid="ai-missing">
      <p className="notice notice-error" role="alert">
        {words('blocks.aiFailed')}
      </p>
      <p className="ai-loading">
        <button type="button" className="button button-small" onClick={onClose}>
          {words('ai.close')}
        </button>
      </p>
    </aside>
  );
}

// The AI helper (ADR 0015) loads only when its panel opens.
const AiPanel = dynamic<ComponentProps<typeof AiPanelType>>(
  () =>
    import('./AiPanel').then(
      (module) => module.AiPanel,
      () => AiMissing,
    ),
  { ssr: false, loading: () => <AiLoading /> },
);

/** How long a notice with Undo stays (after opening a program, closing a tab, ...). */
const NOTICE_MS = 12_000;

/** While a debug run goes on without pausing, the blocks' light moves at most this often. */
const DEBUG_LIGHT_MS = 150;

/** Whether two programs' files are the same: the debug copy must be of the program shown. */
const sameFiles = (
  a: readonly { name: string; code: string }[],
  b: readonly { name: string; code: string }[],
) =>
  a.length === b.length &&
  a.every((file, i) => file.name === b[i]!.name && file.code === b[i]!.code);

const VIEWS = ['blocks', 'python'] as const;
const OPEN_CLOSED = ['open', 'closed'] as const;

type DialogName = 'save' | 'load' | 'github' | 'share';

/**
 * Run sends the program and starts it; Upload only sends it (the hub's centre button starts it);
 * Debug sends its debug copy and starts it, paused before the first block (ADR 0036).
 */
/** `screen`: to the Mats page, where it runs in 3D with no hub (Try on screen). */
type SendMode = 'run' | 'upload' | 'debug' | 'screen';

const isMac = () => /Mac|iPhone|iPad/.test(navigator.platform);

/**
 * Client-side root of /blocks: a full-window editor. The block area takes the space; the Python
 * opens beside it or fills the window (Blocks | Python), the Monitor and Plotter open in a drawer
 * at the bottom, and the device bar shows what is plugged in, with live values.
 */
export function BlocksApp() {
  const router = useRouter();
  const runner = useHubRunner({ liveDevices: true });
  const host = useRef<HTMLDivElement>(null);
  // What is plugged into each port, for the port pickers; changes only when a device does.
  const portKey = hintsKey(runner.live.snapshot.reading);
  const portHints = useMemo(() => hintsFromKey(portKey), [portKey]);
  const { locale, words } = useLocale();
  const sayIt = useSaid();
  // A change to the program as a whole, with Undo: opened, started over, tab closed, moved. It is
  // kept as words, so it is said in the language shown (ADR 0029).
  const [notice, setNotice] = useState<Said | null>(null);
  const onProgramChange = useCallback((_: string, said: Said) => setNotice(said), []);
  const editor = useBlocksEditor(host, portHints, onProgramChange);
  const incoming = useIncomingBlocks();
  const fromLearn = useFromLearn();
  // A program that came with the page's address (ADR 0042).
  const shared = useSharedProgram();
  // Editing a tab's Python and turning it back into blocks (ADR 0014).
  const pythonEditing = usePythonEditing(editor);
  const editing = pythonEditing.active;
  const github = useGitHub();
  const [dialog, setDialog] = useState<{
    readonly name: DialogName;
    /** The dialog to go back to when GitHub settings close. */
    readonly back: DialogName | null;
  } | null>(null);
  // The Python file shown; it follows the open tab until another file is chosen.
  const [chosenFile, setChosenFile] = useState<{
    readonly name: string;
    readonly tab: string;
  } | null>(null);
  const [copied, setCopied] = useState<'idle' | 'ok' | 'failed'>('idle');
  const [view, setView] = useStoredState('matpilot.blocks.view.v1', 'blocks', VIEWS);
  const [pythonPanel, setPythonPanel] = useStoredState(
    'matpilot.blocks.python-panel.v1',
    'closed',
    OPEN_CLOSED,
  );
  const [monitorPane, setMonitorPane] = useStoredState(
    'matpilot.blocks.monitor.v1',
    'closed',
    OPEN_CLOSED,
  );
  const [plotterPane, setPlotterPane] = useStoredState(
    'matpilot.blocks.plotter.v1',
    'closed',
    OPEN_CLOSED,
  );
  const [controllerPane, setControllerPane] = useStoredState(
    'matpilot.blocks.controller.v1',
    'closed',
    OPEN_CLOSED,
  );
  const [aiPane, setAiPane] = useStoredState('matpilot.blocks.ai.v1', 'closed', OPEN_CLOSED);
  // A line the AI helper pointed at, marked in the Python ("at" tells two presses apart).
  const [markedLine, setMarkedLine] = useState<{
    readonly file: string;
    readonly line: number;
    readonly at: number;
  } | null>(null);
  // Debug on the real hub (ADR 0036): the copy sent and the program it is of, and whether Debug
  // could not make one.
  const [debugCopy, setDebugCopy] = useState<{
    readonly copy: HubDebugCopy;
    readonly of: readonly { readonly name: string; readonly code: string }[];
  } | null>(null);
  const [debugProblem, setDebugProblem] = useState(false);
  const { connection, monitor } = runner;
  // The program's robot (ADR 0016, D4, as amended on 2026-12-18): the ports it will use, shown
  // beside the Robot choice; without a robot, the robots to offer, and the question before Run.
  const robotLibrary = useRobots();
  const robotOffers = useMemo(
    () => robotChoices(robotLibrary.robots, robotLibrary.openId),
    [robotLibrary.robots, robotLibrary.openId],
  );
  const programPorts = useMemo(
    () =>
      portsSummary(
        editor.meta.robot,
        editor.program?.drive ?? null,
        editor.program?.hardware ?? [],
      ),
    [editor.meta.robot, editor.program],
  );
  /** The program (its meta, as it was) whose offer of a robot was put away with Not now. */
  const [offerHiddenFor, setOfferHiddenFor] = useState<ProgramMeta | null>(null);
  /** The program (its meta) that Run was told to send with no robot: not asked again for it. */
  const [noRobotFor, setNoRobotFor] = useState<ProgramMeta | null>(null);
  /** Run or Upload pressed with no robot: which one waits for the question's answer. */
  const [askingRobot, setAskingRobot] = useState<SendMode | null>(null);
  /**
   * Another robot chosen for this program (ADR 0016, amendment of 2026-12-19, "Move these
   * blocks"): the robot its blocks' ports were for, the one chosen, and the program's meta then;
   * cleared by Move, Not now, or a choice from No robot.
   */
  const [robotChange, setRobotChange] = useState<{
    readonly from: RobotProfile;
    readonly to: RobotProfile;
    readonly meta: ProgramMeta;
  } | null>(null);
  /** The blocks' ports that can move to the chosen robot's, by what each is for. */
  const robotMoves = useMemo(
    () =>
      robotChange && robotChange.meta === editor.meta
        ? blockPortMoves(robotPortMoves(robotChange.from, robotChange.to), editor.blockPorts)
        : [],
    [robotChange, editor.meta, editor.blockPorts],
  );
  /**
   * Chooses the program's robot. Its blocks keep their ports; after a robot is changed for
   * another, the ports line offers to move the blocks on the old robot's ports (never from No
   * robot, whose ports are no robot's devices).
   */
  const chooseRobot = (robot: RobotProfile | null) => {
    // While an offer is shown, the blocks are still on the first robot's ports.
    const from =
      robotChange && robotChange.meta === editor.meta && robotMoves.length > 0
        ? robotChange.from
        : editor.meta.robot;
    const next = { ...editor.meta, robot };
    editor.setMeta(next);
    setRobotChange(
      from && robot && !sameRobot(from, robot) ? { from, to: robot, meta: next } : null,
    );
  };
  /** Run or Upload waits for the Python made for the robot just chosen in the question. */
  const pendingRun = useRef<{
    readonly robotId: string;
    readonly program: GeneratedProgram | null;
    readonly mode: SendMode;
  } | null>(null);

  // What arrived while a pane was closed, for the badges on its toggle.
  const [seenLineId, setSeenLineId] = useState(0);
  const [seenPlotTime, setSeenPlotTime] = useState(0);
  const latestLineId = monitor.lines.at(-1)?.id ?? 0;
  const latestPlotTime = Math.max(0, ...monitor.series.map((s) => s.times.at(-1) ?? 0));
  const unread = monitor.lines.filter(
    (line) => line.id > seenLineId && (line.kind === 'out' || line.kind === 'error'),
  );
  const unreadErrors = unread.some((line) => line.kind === 'error');
  const newPlot = latestPlotTime > seenPlotTime;

  const ready = connection.link.status === 'ready';
  const running = programActive(connection);
  // MatPilot open in a second window: the newest program is the one shown (ADR 0031, D15).
  useFollowOtherWindow(editor.followNewest, editor.status === 'ready' && !running && !editing);
  // A program of a video (ADR 0044): opened as it comes, or offered over the child's own blocks.
  const videoOpened = useCallback((said: Said, noRobot: ProgramMeta | null) => {
    setNotice(said);
    // Built as in the video, not on a robot: none is offered, and Run does not ask (ADR 0044 D7).
    if (noRobot) {
      setOfferHiddenFor(noRobot);
      setNoRobotFor(noRobot);
    }
  }, []);
  const fromVideo = useFromVideo(editor, running || editing, videoOpened);
  const { debug, debugClose } = runner;
  const debugLive =
    debug.phase === 'starting' ||
    debug.phase === 'running' ||
    debug.phase === 'stepping' ||
    debug.phase === 'paused';
  const files = editor.program?.files ?? [];
  // The bar shows the debug run until Close, a Run (which ends the session), or a change to the
  // blocks once it has ended: its steps belong to the program it ran (as in ADR 0028).
  const debugShown =
    debugCopy !== null &&
    debug.phase !== 'off' &&
    (debug.phase !== 'ended' || sameFiles(debugCopy.of, files));
  const problems = editor.program?.problems ?? [];
  const loose = editor.program?.loose ?? [];
  // Things to know that do not stop the program, such as one motor in two places at once.
  const warnings = editor.program?.warnings ?? [];
  // A path from the Mats page goes into the tab the child has open (asked for on 2026-11-08).
  const activeTabName = editor.tabs.find((tab) => tab.id === editor.activeTab)?.name ?? 'main';
  const portWarnings = useMemo(
    () => hardwareWarnings(editor.program?.hardware ?? [], portHints),
    [editor.program, portHints],
  );
  // Why the last run stopped with an error, and at which block (src/lib/blocks/why-stopped.ts):
  // from what the hub printed since the program started, and the program as it was sent. It is
  // said until the next run, or until the blocks change: the child is putting it right.
  const [sent, setSent] = useState<{
    readonly program: GeneratedProgram;
    /** Debug's copy (ADR 0036), when that was sent: the hub's lines are the copy's. */
    readonly copy: HubDebugCopy | null;
    /** The Monitor's last line as it was sent: an error from before then is another program's. */
    readonly after: number;
  } | null>(null);
  const monitorLines = runner.monitor.lines;
  const stopped = useMemo(() => {
    const start = monitorLines.findLastIndex(
      (line) => line.kind === 'info' && isStartedNote(line.text),
    );
    if (start < 0 || (sent && monitorLines[start]!.id <= sent.after)) return null;
    const copy = sent?.copy;
    const files = sent?.program.files ?? [];
    const since = monitorLines.slice(start + 1);
    // A list block that cannot do what it is told prints its own sentence and stops the program,
    // with no traceback (ADR 0041, D4): on the hub, no block can be named for it.
    const list = listMistakeIn(
      since.filter((line) => line.kind === 'out').map((line) => line.text),
    );
    const error =
      hubError(
        since.map((line) => line.text),
        files,
        copy ? (file, line) => plainLineOfDebug(copy, file, line) : undefined,
      ) ?? (list === null ? null : { message: list, trace: [] });
    if (!error) return null;
    const why = whyStopped(error.message, error.trace, files);
    const at = why?.port
      ? sent?.program.hardware.find((use) => use.port === why.port && use.blockId !== null)
      : sent && blockOfTrace(sent.program, error.trace);
    return {
      ...error,
      why,
      block: at?.blockId ? { tabId: at.tabId, blockId: at.blockId } : null,
      /** Which run it was, by the note of its start. */
      run: monitorLines[start]!.id,
    };
  }, [monitorLines, sent]);
  const lastLine = monitorLines.at(-1)?.id ?? -1;
  /** The notes under the blocks, one line on a phone: the one that matters most names it. */
  const [notesOpen, setNotesOpen] = useState(false);
  const noteCount = problems.length + portWarnings.length + loose.length + warnings.length;
  const notesTitle = words(
    problems.length > 0
      ? 'blocks.fixBefore'
      : portWarnings.length > 0
        ? 'blocks.fixPorts'
        : loose.length > 0
          ? 'blocks.notRunning'
          : 'blocks.goodToKnow',
  ).replace(/:$/, '');
  const stoppedShown = stopped !== null && (!sent || sameFiles(sent.program.files, files));
  // The error a debug run ended with, said at its last block (ADR 0036).
  const debugError =
    debug.phase !== 'ended' || !stopped
      ? null
      : stopped.why
        ? sayIt(stopped.why.reason)
        : words('debug.ended.error', { message: stopped.message });
  const showStopped = () => {
    if (stopped?.block) editor.showBlock(stopped.block.tabId, stopped.block.blockId);
  };
  useShowStopped(stoppedShown && stopped.block ? stopped.run : null, showStopped);
  const tabName = (id: string) => editor.tabs.find((tab) => tab.id === id)?.name ?? '';
  /** The block the last run stopped at, to show again with a press. */
  const stoppedAt = (() => {
    const block = stopped?.block;
    const text = block ? editor.blockWords(block.blockId) : null;
    if (!block || text === null) return null;
    return {
      label:
        stopped.why?.kind === 'empty'
          ? words('why.needs')
          : editor.tabs.length > 1
            ? words('why.hereTab', { tab: tabName(block.tabId) })
            : words('why.here'),
      words: text,
      onShow: showStopped,
    };
  })();
  const showRobotOffer =
    editor.status === 'ready' &&
    editor.meta.robot === null &&
    robotOffers.length > 0 &&
    offerHiddenFor !== editor.meta;
  const mainTabId = editor.tabs[0]?.id ?? 'main';
  const activeFile = files.find((file) => file.tabId === editor.activeTab)?.name;
  const shownName =
    chosenFile && chosenFile.tab === editor.activeTab ? chosenFile.name : (activeFile ?? 'main.py');
  const shownFile = files.find((file) => file.name === shownName) ?? files[0];
  const code = shownFile?.code ?? '';
  // The Python beside its blocks (ADR 0045); a debug run marks lines of its own. A line of a file
  // of another tab opens that tab, and the file stays the one shown.
  const blockCode = {
    link: debugShown ? null : editor.link,
    program: editor.program,
    file: shownFile?.name ?? '',
    onBlock: (tab: string) => setChosenFile({ name: shownFile?.name ?? '', tab }),
  };
  const severalFiles = files.length > 1;
  const errorLine =
    runner.compileError && (runner.compileError.file ?? 'main.py') === shownFile?.name
      ? runner.compileError.line
      : null;
  // A debug run's block, paused or ended, marks its line in the Python (ADR 0036); else the AI's.
  const debugBlock =
    debugShown && debug.step !== null && debug.phase !== 'running'
      ? debugCopy?.copy.blocks[debug.step]
      : undefined;
  const debugAt = [...debug.counts.values()].reduce((sum, count) => sum + count, 0);
  const mark =
    debugBlock && debugBlock.file === shownFile?.name
      ? { file: debugBlock.file, line: debugBlock.line, at: debugAt }
      : markedLine && markedLine.file === shownFile?.name
        ? markedLine
        : null;
  const aiOpen = aiPane === 'open';
  const showLine = (line: number) => {
    if (view === 'blocks') setPythonPanel('open');
    setChosenFile(null);
    setMarkedLine({ file: activeFile ?? 'main.py', line, at: Date.now() });
  };
  const problemTabs = new Set(problems.map((problem) => problem.tabId));
  const monitorOpen = monitorPane === 'open';
  const plotterOpen = plotterPane === 'open';
  // The controller view is offered while the program uses the controller, or has reported it.
  const controllerOffered =
    (editor.program?.usesController ?? false) || monitor.controller.status !== 'idle';
  const controllerOpen = controllerOffered && controllerPane === 'open';
  const paneCount = [monitorOpen, plotterOpen, controllerOpen].filter(Boolean).length;
  const pythonOpen = view === 'blocks' && pythonPanel === 'open';
  const editorReady = editor.status === 'ready';
  // Shortcut names in tooltips; the server render cannot know the platform.
  const mac = useMounted() && isMac();
  const mod = mac ? '⌘' : 'Ctrl+';

  const openDialog = (name: DialogName) => setDialog({ name, back: null });
  const openGitHubSettings = () =>
    setDialog((current) => ({ name: 'github', back: current?.name ?? null }));
  const closeDialog = () =>
    setDialog((current) =>
      current?.name === 'github' && current.back ? { name: current.back, back: null } : null,
    );

  // A notice with Undo folds away by itself.
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), NOTICE_MS);
    return () => clearTimeout(timer);
  }, [notice]);

  // Ctrl+S (⌘S) saves and Ctrl+O (⌘O) loads, as in other editors. Blockly already handles
  // Ctrl+Z / Ctrl+Shift+Z when the blocks have focus.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey) return;
      const key = event.key.toLowerCase();
      if (key !== 's' && key !== 'o') return;
      event.preventDefault();
      if (!editorReady || document.querySelector('dialog[open]')) return;
      if (key === 's') setDialog({ name: 'save', back: null });
      else if (!running && !editing) setDialog({ name: 'load', back: null });
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [editorReady, running, editing]);

  // Debug on the real hub (ADR 0036). The debug copy is made from the blocks as Debug is pressed,
  // and must be the program shown: the same plain files.
  const startDebug = () => {
    setDebugProblem(false);
    const made = editor.programWithSteps();
    const copy =
      made && editor.program && sameFiles(made.files, editor.program.files)
        ? hubDebugCopy(made)
        : null;
    if (!copy) {
      setDebugProblem(true);
      return;
    }
    if (editor.program?.usesController) setControllerPane('open');
    setDebugCopy({ copy, of: editor.program?.files ?? [] });
    if (made) setSent({ program: made, copy, after: lastLine });
    runner.debugRun(copy);
  };
  const closeDebug = useCallback(() => {
    debugClose();
    setDebugCopy(null);
  }, [debugClose]);
  // A step's block in words (the blocks' own language), with its tab when there are several.
  const debugBlockText = (step: number): string => {
    const block = debugCopy?.copy.blocks[step];
    if (!block) return '';
    const text = editor.blockWords(block.blockId) ?? '';
    return editor.tabs.length > 1
      ? words('debug.inTab', { tab: tabName(block.tabId), block: text })
      : text;
  };

  // The blocks stay as they are while the hub runs their debug copy.
  const { setLocked: lockBlocks, showSteps } = editor;
  const lockedForDebug = useRef(false);
  useEffect(() => {
    if (debugLive === lockedForDebug.current) return;
    lockedForDebug.current = debugLive;
    lockBlocks(debugLive);
  }, [debugLive, lockBlocks]);

  // The block the hub is at lights up (ADR 0028's light): amber, in view, while paused or once
  // ended; sky blue, where it is, while it runs on, at most every DEBUG_LIGHT_MS.
  const lastLight = useRef(0);
  const shownCopy = debugShown ? (debugCopy?.copy ?? null) : null;
  useEffect(() => {
    if (!shownCopy) {
      showSteps(null);
      return;
    }
    const counts = new Map<string, number>();
    for (const [n, count] of debug.counts) {
      const block = shownCopy.blocks[n];
      if (block) counts.set(block.blockId, (counts.get(block.blockId) ?? 0) + count);
    }
    const block = debug.step === null ? null : shownCopy.blocks[debug.step];
    const light = () => {
      lastLight.current = Date.now();
      showSteps(
        block ? [{ blockId: block.blockId, current: debug.phase !== 'running' }] : [],
        counts,
      );
    };
    if (debug.phase !== 'running') {
      light();
      return;
    }
    const timer = setTimeout(light, Math.max(0, lastLight.current + DEBUG_LIGHT_MS - Date.now()));
    return () => clearTimeout(timer);
  }, [shownCopy, debug.step, debug.phase, debug.counts, showSteps]);

  // A shared program opens by itself only where it takes nobody's work away: over the starter
  // program or none. Over a child's own it is offered, as Learn's is, and waits for the answer.
  // Which of the two is settled once, as it arrives: pressing Start over later opens nothing.
  const { offered: sharedOffer, done: sharedDone, refuse: refuseShared } = shared;
  const [askShared, setAskShared] = useState<typeof sharedOffer>(null);
  const settledShared = useRef<typeof sharedOffer>(null);
  const { openFile, contents } = editor;
  const openShared = useCallback(
    (offer: NonNullable<typeof sharedOffer>) => {
      const result = openFile(offer.text, '', null);
      if (result.ok) {
        sharedDone();
        setNotice({ key: 'files.opened', values: { name: result.file.name } });
      } else {
        refuseShared(
          result.said.key === 'files.damaged' ? { key: 'share.notOpened' } : result.said,
        );
      }
    },
    [openFile, sharedDone, refuseShared],
  );
  useEffect(() => {
    if (!sharedOffer || !editorReady || settledShared.current === sharedOffer) return;
    settledShared.current = sharedOffer;
    const asks = contents === 'own' || running || editing;
    queueMicrotask(() => (asks ? setAskShared(sharedOffer) : openShared(sharedOffer)));
  }, [sharedOffer, editorReady, contents, running, editing, openShared]);

  const toggleMonitor = () => {
    if (monitorOpen) setSeenLineId(latestLineId);
    setMonitorPane(monitorOpen ? 'closed' : 'open');
  };
  const togglePlotter = () => {
    if (plotterOpen) setSeenPlotTime(latestPlotTime);
    setPlotterPane(plotterOpen ? 'closed' : 'open');
  };

  const copy = () => {
    void copyText(code).then((ok) => setCopied(ok ? 'ok' : 'failed'));
  };

  const openInPythonEditor = () => {
    if (severalFiles) return;
    if (!window.confirm(words('blocks.openInProgramConfirm'))) return;
    if (saveProgramForEditor(code)) router.push('/program');
  };

  // The hub's own summary (src/components/hub/status.ts) comes first, as it is.
  let statusText = programSummary(connection, runner.compiling, words);
  if (!statusText && editing) {
    statusText = words('blocks.status.editing', { file: pythonEditing.fileName });
  }
  if (!statusText) {
    if (editor.status === 'loading') statusText = words('blocks.status.loading');
    else if (problems.length > 0) statusText = words('blocks.status.problems');
    else if (portWarnings.length > 0) statusText = words('blocks.status.ports');
    else if (runner.uploaded) statusText = words('blocks.status.uploaded');
    else if (ready) statusText = words('blocks.status.ready');
    else statusText = words('blocks.status.connect');
  }

  const runBlocked =
    !ready ||
    runner.compiling ||
    !editor.program ||
    problems.length > 0 ||
    portWarnings.length > 0 ||
    editing;
  /** What the hub lacks does not matter on the screen; a program with problems runs nowhere. */
  const screenBlocked = !editor.program || problems.length > 0 || editing || running;
  const blockedFor = (mode: SendMode) => (mode === 'screen' ? screenBlocked : runBlocked);
  const sendProgram = (program: GeneratedProgram, mode: SendMode) => {
    if (mode === 'screen') {
      // The Mats page reads the program the blocks last made (src/lib/sim/handoff.ts).
      // Without its note (a browser that keeps nothing) that page opens, and Run is there.
      leaveTryNote(editor.meta.robot?.id ?? null);
      router.push('/mats');
      return;
    }
    if (mode === 'debug') {
      // The debug copy is made from the blocks as they are, and checked to be `program` (ADR 0036).
      startDebug();
      return;
    }
    // With its marked copy, which finds the block should the program stop with an error.
    const made = editor.programWithSteps();
    const stepped = made && sameFiles(made.files, program.files) ? made : program;
    setSent({ program: stepped, copy: null, after: lastLine });
    if (mode === 'upload') {
      // Sent without starting it: the hub's centre button starts it (2026-12-18).
      runner.uploadFiles(program.files);
      return;
    }
    // Show the controller live while a controller program runs.
    if (program.usesController) setControllerPane('open');
    runner.runFiles(program.files);
  };
  // Run or Upload with no robot while the Robots page has one: ask first which robot the program
  // is for (decision 3 of 2026-12-18). Nothing goes to the hub until it is answered.
  const send = (mode: SendMode) => {
    if (!editor.program) return;
    if (asksBeforeRun(editor.meta.robot, robotLibrary.robots) && noRobotFor !== editor.meta) {
      setAskingRobot(mode);
      return;
    }
    sendProgram(editor.program, mode);
  };
  // With no robot on the Robots page, the screen has nothing to drive: MatPilot's claw robot is
  // added there first, and the question asks whether the program is for it.
  const [gettingRobot, setGettingRobot] = useState(false);
  const tryOnScreen = async () => {
    if (editor.meta.robot === null && robotOffers.length === 0) {
      setGettingRobot(true);
      try {
        await robotLibrary.addExample();
      } catch {
        // The Mats page then says it has no robot to put on the mat.
      } finally {
        setGettingRobot(false);
      }
      setAskingRobot('screen');
      return;
    }
    send('screen');
  };
  // A robot chosen in the question: send once the blocks have made the Python for it, if it can
  // still be sent (its ports may clash with a block's; the page then says so instead).
  useEffect(() => {
    const pending = pendingRun.current;
    if (!pending || !editor.program || editor.program === pending.program) return;
    if (editor.meta.robot?.id !== pending.robotId) return;
    pendingRun.current = null;
    if (blockedFor(pending.mode)) return;
    // Debug's copy is made from the blocks as they are now, after this render (ADR 0036).
    if (pending.mode === 'debug') queueMicrotask(startDebug);
    else sendProgram(editor.program, pending.mode);
  });

  const { link } = connection;
  const linkNotice =
    link.status === 'requesting' ||
    link.status === 'no-device-selected' ||
    link.status === 'error' ||
    (link.status === 'disconnected' && link.reason === 'lost')
      ? linkSummary(connection, words)
      : null;
  const lostWhileRunning =
    link.status === 'disconnected' && link.reason === 'lost' && link.programWasRunning;

  const pythonTools = editing ? (
    <div className="button-row">
      <button
        type="button"
        className="button button-small button-primary"
        onClick={pythonEditing.update}
        disabled={pythonEditing.updating}
        data-testid="python-update"
      >
        {pythonEditing.updating ? words('blocks.updating') : words('blocks.updateBlocks')}
      </button>
      <button
        type="button"
        className="button button-small"
        onClick={pythonEditing.cancel}
        disabled={pythonEditing.updating}
        data-testid="python-cancel"
      >
        {words('blocks.cancel')}
      </button>
    </div>
  ) : (
    <div className="button-row">
      <button
        type="button"
        className={`button button-small ${tonedClass('edit')}`}
        onClick={pythonEditing.start}
        disabled={!editorReady || running}
        title={words('blocks.editTitle')}
        data-testid="python-edit"
      >
        <ButtonPicture name="edit" />
        {words('blocks.edit')}
      </button>
      <button
        type="button"
        className={`button button-small ${tonedClass('copy')}`}
        onClick={copy}
        disabled={code === ''}
        title={
          severalFiles
            ? words('blocks.copyFile', { name: shownFile?.name ?? words('blocks.thisFile') })
            : words('blocks.copyPython')
        }
      >
        <ButtonPicture name="copy" />
        {copied === 'ok' ? words('blocks.copied') : words('blocks.copy')}
      </button>
      <button
        type="button"
        className={`button button-small ${tonedClass('program')}`}
        onClick={openInPythonEditor}
        disabled={code === '' || severalFiles}
        title={
          severalFiles ? words('blocks.programPageOneFile') : words('blocks.openInProgramTitle')
        }
      >
        <ButtonPicture name="program" />
        {words('blocks.openInProgram')}
      </button>
    </div>
  );

  // The files the blocks make: one per tab with functions, and setup.py (ADR 0013).
  const pythonFiles = (
    <>
      {severalFiles && (
        <div className="python-files" role="tablist" aria-label={words('code.files')}>
          {files.map((file) => (
            <button
              key={file.name}
              type="button"
              role="tab"
              className="python-file"
              aria-selected={file.name === shownFile?.name}
              onClick={() => setChosenFile({ name: file.name, tab: editor.activeTab })}
              data-testid={`python-file-${file.name}`}
            >
              {file.name}
            </button>
          ))}
        </div>
      )}
      {editor.activeTab !== mainTabId && !activeFile && (
        <p className="python-note">
          {words('tabs.noFunctions', { tab: tabName(editor.activeTab) })}
        </p>
      )}
    </>
  );

  return (
    <main className="studio" data-view={view}>
      {view === 'blocks' && editorReady && <SkipToBlocks />}
      <header className="studio-bar">
        <StudioBrand current="blocks">
          <Link
            href="/docs/blocks"
            target="_blank"
            className="icon-button"
            title={words('blocks.helpTitle')}
            data-testid="blocks-help"
          >
            <HelpIcon />
            <span className="visually-hidden">{words('blocks.help')}</span>
          </Link>
        </StudioBrand>

        {/* On the first row, which has room for it: the second is full of the program's buttons. */}
        <PageGuide id="blocks" as="bar" />
        <div className="segmented" role="group" aria-label={words('blocks.view')}>
          {VIEWS.map((option) => (
            <button
              key={option}
              type="button"
              className={`segmented-option segmented-${option}`}
              aria-pressed={view === option}
              onClick={() => setView(option)}
              disabled={editing}
              data-testid={`view-${option}`}
            >
              <ButtonPicture name={option} />
              {option === 'blocks' ? words('nav.blocks') : 'Python'}
            </button>
          ))}
        </div>

        <div className="studio-actions">
          <button
            type="button"
            className={`button button-small button-file ${tonedClass('load')}`}
            onClick={() => openDialog('load')}
            disabled={!editorReady || running || editing}
            title={words('files.loadTitle', { key: `${mod}O` })}
            data-testid="load"
          >
            <ButtonPicture name="load" />
            <span className="button-text">{words('files.load')}</span>
          </button>
          <button
            type="button"
            className={`button button-small button-file ${tonedClass('save')}`}
            onClick={() => openDialog('save')}
            disabled={!editorReady}
            title={words('files.saveTitle', { key: `${mod}S` })}
            data-testid="save"
          >
            <ButtonPicture name="save" />
            <span className="button-text">{words('files.save')}</span>
          </button>
          {/* A link and a QR code that hold the program (ADR 0042). */}
          <button
            type="button"
            className={`button button-small button-file ${tonedClass('share')}`}
            onClick={() => openDialog('share')}
            disabled={!editorReady || contents === 'empty'}
            title={
              editorReady && contents === 'empty'
                ? words('share.nothing')
                : words('share.buttonTitle')
            }
            data-testid="share"
          >
            <ButtonPicture name="share" />
            <span className="button-text">{words('share.button')}</span>
          </button>
          <button
            type="button"
            className={`button button-small button-file ${tonedClass('fresh')}`}
            onClick={() => {
              if (window.confirm(words('blocks.startOverConfirm'))) {
                editor.reset();
                setNotice({ key: 'blocks.startedOver' });
              }
            }}
            disabled={!editorReady || running || editing}
            title={words('blocks.startOverTitle')}
            data-testid="start-over"
          >
            <ButtonPicture name="fresh" />
            <span className="button-text">{words('level.startOver')}</span>
          </button>
          {running ? (
            <button
              type="button"
              className="button button-stop button-run solid"
              onClick={runner.stop}
            >
              <ButtonPicture name="stop" />
              {words('blocks.stop')}
            </button>
          ) : (
            <button
              type="button"
              className="button button-primary button-run solid"
              onClick={() => runner.mayStart() && send('run')}
              disabled={runBlocked}
              aria-disabled={runner.settling || undefined}
              data-testid="run"
            >
              <ButtonPicture name="run" />
              {words('level.run')}
            </button>
          )}
          {/* The same blocks in 3D on the Mats page: a program is tried before a hub is found. */}
          <button
            type="button"
            className={`button button-small button-file button-screen ${tonedClass('screen')}`}
            onClick={() => void tryOnScreen()}
            disabled={screenBlocked || gettingRobot}
            title={words('blocks.tryScreenTitle')}
            data-testid="try-on-screen"
          >
            <ButtonPicture name="screen" />
            <span className="button-text">{words('blocks.tryScreen')}</span>
          </button>
          {/* Upload only (the maintainer's ask of 2026-12-18): sent, not started. */}
          <button
            type="button"
            className={`button button-small button-file button-upload ${tonedClass('upload')}`}
            onClick={() => send('upload')}
            disabled={runBlocked || running}
            title={words('blocks.uploadTitle')}
            data-testid="upload"
          >
            <ButtonPicture name="upload" />
            <span className="button-text">{words('blocks.upload')}</span>
          </button>
          {/* Debug on the real hub (ADR 0036): beside Run and Upload, offered when Run is. */}
          <button
            type="button"
            className={`button button-run button-debug ${tonedClass('debug')}`}
            onClick={() => runner.mayStart() && send('debug')}
            disabled={running || runBlocked}
            aria-disabled={runner.settling || undefined}
            title={words('debug.buttonTitle')}
            data-testid="debug"
          >
            <ButtonPicture name="debug" />
            <span className="button-text">{words('debug.button')}</span>
          </button>
          <ConnectButton
            connection={connection}
            onConnect={runner.connect}
            onConnectUsb={runner.usbAvailable ? runner.connectUsb : undefined}
            onDisconnect={runner.disconnect}
          />
        </div>
        <LanguageMenu />
      </header>

      <noscript>
        <p className="notice notice-error">This page needs JavaScript to be enabled.</p>
      </noscript>

      {(linkNotice ||
        debugProblem ||
        connection.flags.batteryLow ||
        editor.status === 'failed' ||
        editor.restoredStarter ||
        notice ||
        showRobotOffer ||
        fromVideo.asking ||
        runner.uploaded ||
        (incoming.incoming && editor.status === 'ready') ||
        (fromLearn.handed && editor.status === 'ready') ||
        (sharedOffer && askShared === sharedOffer) ||
        shared.refused ||
        copied === 'failed') && (
        <div className="studio-notices">
          {runner.uploaded && (
            <p
              className="notice notice-ok notice-actions"
              role="status"
              data-testid="uploaded-notice"
              data-slot={runner.uploaded.slot ?? ''}
            >
              <span>
                {runner.uploaded.slot === null
                  ? words('blocks.uploadedNoSlot')
                  : runner.uploaded.slots
                    ? words('blocks.uploadedOf', {
                        slot: runner.uploaded.slot + 1,
                        slots: runner.uploaded.slots,
                      })
                    : words('blocks.uploaded', { slot: runner.uploaded.slot + 1 })}
              </span>
              <button
                type="button"
                className="icon-button"
                onClick={runner.dismissUploaded}
                title={words('blocks.hide')}
              >
                <CloseIcon />
                <span className="visually-hidden">{words('blocks.hide')}</span>
              </button>
            </p>
          )}
          {showRobotOffer && (
            <RobotOffer
              choices={robotOffers}
              ports={programPorts}
              disabled={running || editing}
              onChoose={chooseRobot}
              onDismiss={() => setOfferHiddenFor(editor.meta)}
            />
          )}
          {fromVideo.asking && (
            <p className="notice notice-ok notice-actions" role="status" data-testid="from-video">
              <span>{words('blocks.fromVideo', { name: fromVideo.asking.name })}</span>
              <button
                type="button"
                className="button button-small"
                onClick={fromVideo.open}
                disabled={running || editing}
                data-testid="from-video-open"
              >
                {words('blocks.openIt')}
              </button>
              <button
                type="button"
                className="button button-small"
                onClick={fromVideo.dismiss}
                data-testid="from-video-dismiss"
              >
                {words('blocks.dismiss')}
              </button>
            </p>
          )}
          {fromLearn.handed && editor.status === 'ready' && (
            <p className="notice notice-ok notice-actions" role="status" data-testid="from-learn">
              <span>
                {words(
                  fromLearn.handed.from === 'backup' ? 'blocks.fromBackup' : 'blocks.fromLearn',
                  { name: fromLearn.handed.name },
                )}
              </span>
              <button
                type="button"
                className="button button-small"
                onClick={() => {
                  const handed = fromLearn.handed;
                  if (!handed) return;
                  const result = editor.openFile(handed.text, fromLearnFileName(handed), null);
                  fromLearn.clear();
                  setNotice(
                    result.ok
                      ? {
                          key:
                            handed.from === 'backup'
                              ? 'blocks.openedFromBackup'
                              : 'blocks.openedFromLearn',
                          values: { name: result.file.name },
                        }
                      : result.said,
                  );
                }}
                data-testid="from-learn-open"
              >
                {words('blocks.openIt')}
              </button>
              <button
                type="button"
                className="button button-small"
                onClick={fromLearn.clear}
                data-testid="from-learn-dismiss"
              >
                {words('blocks.dismiss')}
              </button>
            </p>
          )}
          {sharedOffer && askShared === sharedOffer && (
            <p className="notice notice-ok notice-actions" role="status" data-testid="share-offer">
              <span>{words('share.offer', { name: sharedOffer.name })}</span>
              <span className="share-answer">
                <button
                  type="button"
                  className="button button-small"
                  onClick={() => openShared(sharedOffer)}
                  disabled={running || editing}
                  data-testid="share-open"
                >
                  {words('blocks.openIt')}
                </button>
                <button
                  type="button"
                  className="button button-small"
                  onClick={sharedDone}
                  data-testid="share-dismiss"
                >
                  {words('blocks.dismiss')}
                </button>
              </span>
            </p>
          )}
          {shared.refused && (
            <p
              className="notice notice-warn notice-actions"
              role="alert"
              data-testid="share-problem"
            >
              <span>{sayIn(locale, shared.refused)}</span>
              <button
                type="button"
                className="icon-button"
                onClick={shared.dismiss}
                title={words('blocks.hide')}
              >
                <CloseIcon />
                <span className="visually-hidden">{words('blocks.hide')}</span>
              </button>
            </p>
          )}
          {incoming.incoming && editor.status === 'ready' && (
            <p
              className="notice notice-ok notice-actions"
              role="status"
              data-testid="incoming-blocks"
            >
              <span>
                {words('blocks.fromMats', {
                  name: incoming.incoming.name,
                  blocks:
                    incoming.incoming.steps.length === 1
                      ? words('blocks.count.one')
                      : words('blocks.count.many', { n: incoming.incoming.steps.length }),
                  steps: describeSteps(incoming.incoming.steps, words),
                })}
              </span>
              <button
                type="button"
                className="button button-small"
                onClick={() => {
                  const state = incoming.incoming && stepsToBlocks(incoming.incoming.steps);
                  if (state) editor.addToTab(editor.activeTab, state);
                  incoming.clear();
                }}
                data-testid="incoming-add"
              >
                {/* The example is one tab, main: with it untouched, the path takes its place. */}
                {editor.contents === 'starter'
                  ? words('blocks.addInstead')
                  : words('blocks.addAtEnd', { tab: activeTabName })}
              </button>
              <button
                type="button"
                className="button button-small"
                onClick={incoming.clear}
                data-testid="incoming-dismiss"
              >
                {words('blocks.dismiss')}
              </button>
            </p>
          )}
          {notice && (
            <p
              className="notice notice-ok notice-actions"
              role="status"
              data-testid="opened-notice"
            >
              <span>{sayIn(locale, notice)}</span>
              <button
                type="button"
                className="button button-small"
                onClick={() => {
                  editor.undoProgramChange();
                  setNotice(null);
                }}
                data-testid="notice-undo"
              >
                {words('blocks.undo')}
              </button>
              <button
                type="button"
                className="icon-button"
                onClick={() => setNotice(null)}
                title={words('blocks.hide')}
              >
                <CloseIcon />
                <span className="visually-hidden">{words('blocks.hide')}</span>
              </button>
            </p>
          )}
          {linkNotice && (
            <p
              className={
                link.status === 'error' || lostWhileRunning
                  ? 'notice notice-error'
                  : 'notice notice-warn'
              }
              role={link.status === 'error' || lostWhileRunning ? 'alert' : 'status'}
            >
              {linkNotice}
              {lostWhileRunning && ` ${words('blocks.stillRunning')}`}
            </p>
          )}
          {debugProblem && (
            <p className="notice notice-warn" role="status" data-testid="debug-problem">
              {words('debug.cantMake')}
            </p>
          )}
          {connection.flags.batteryLow && (
            <p className="notice notice-warn" role="status">
              <strong>{words('blocks.batteryLow')}</strong> {words('blocks.batteryLowText')}
            </p>
          )}
          {editor.status === 'failed' && (
            <p className="notice notice-error" role="alert">
              {words('blocks.editorFailed')}
            </p>
          )}
          {editor.restoredStarter && (
            <p className="notice notice-warn" role="status">
              {words('blocks.restoredStarter')}
            </p>
          )}
          {copied === 'failed' && (
            <p className="notice notice-warn" role="status">
              {words('blocks.copyFailed')}
            </p>
          )}
        </div>
      )}

      <DeviceBar live={runner.live} />

      {debugShown && debugCopy && (
        <DebugBar
          debug={debug}
          copy={debugCopy.copy}
          sending={
            runner.compiling ||
            connection.program.phase === 'uploading' ||
            connection.program.phase === 'starting'
          }
          error={debugError}
          blockText={debugBlockText}
          onNext={runner.debugNext}
          onContinue={runner.debugContinue}
          onStop={runner.stop}
          onClose={closeDebug}
        />
      )}

      <div className="studio-body" data-python-panel={pythonOpen ? 'open' : 'closed'}>
        <div className="studio-canvas">
          <TabBar
            tabs={editor.tabs}
            active={editor.activeTab}
            problemTabs={problemTabs}
            disabled={!editorReady || running || editing}
            // While a tab's Python is edited, the other tabs wait (Update blocks or Cancel first).
            onSelect={editing ? () => undefined : editor.selectTab}
            onAdd={editor.addTab}
            onRename={editor.renameTab}
            onClose={editor.closeTab}
            trailing={
              <>
                {/* In Thai, the blocks start in English; this shows them in Thai (2026-12-14). */}
                <BlockWordsButton />
                <RobotPicker
                  robot={editor.meta.robot}
                  drive={editor.program?.drive ?? null}
                  ports={programPorts}
                  move={
                    robotChange && robotMoves.length > 0
                      ? {
                          from: robotChange.from.name,
                          to: robotChange.to.name,
                          moves: robotMoves,
                          onMove: () => {
                            editor.moveBlockPorts(robotMoves, robotChange.to.name);
                            setRobotChange(null);
                          },
                          onDismiss: () => setRobotChange(null),
                        }
                      : null
                  }
                  disabled={!editorReady || running || editing}
                  onChoose={chooseRobot}
                />
              </>
            }
          />
          <div className="blocks-area" data-low={paneCount > 0 ? '' : undefined}>
            <div
              className="blocks-workspace"
              ref={host}
              data-testid="blocks-workspace"
              data-status={editor.status}
              inert={view === 'python'}
            />
            {view === 'blocks' && editorReady && !editing && (
              <HistoryButtons
                canUndo={editor.history.canUndo}
                canRedo={editor.history.canRedo}
                onUndo={editor.undo}
                onRedo={editor.redo}
              />
            )}
          </div>
          {view === 'python' && (
            <section className="studio-python-full" aria-labelledby="python-full-heading">
              <div className="studio-panel-header">
                <h2 id="python-full-heading">{words('code.fromYourBlocks')}</h2>
                {pythonTools}
              </div>
              {editing ? (
                <PythonEditPane
                  host={pythonEditing.host}
                  problems={pythonEditing.problems}
                  checking={pythonEditing.checking}
                  lockedHint={pythonEditing.lockedHint}
                  onReveal={pythonEditing.reveal}
                />
              ) : (
                <>
                  {pythonFiles}
                  <BlockCode
                    {...blockCode}
                    code={code}
                    errorLine={errorLine}
                    mark={mark}
                    label={shownFile ? words('code.file', { name: shownFile.name }) : undefined}
                  />
                </>
              )}
            </section>
          )}
        </div>
        {pythonOpen && (
          <aside className="studio-side" aria-labelledby="python-side-heading">
            <div className="studio-panel-header">
              <h2 id="python-side-heading">Python</h2>
              <button
                type="button"
                className="icon-button"
                onClick={() => setPythonPanel('closed')}
                disabled={editing}
                title={words('code.closePanel')}
              >
                <CloseIcon />
                <span className="visually-hidden">{words('code.closePanel')}</span>
              </button>
              {pythonTools}
            </div>
            {editing ? (
              <PythonEditPane
                host={pythonEditing.host}
                problems={pythonEditing.problems}
                checking={pythonEditing.checking}
                lockedHint={pythonEditing.lockedHint}
                onReveal={pythonEditing.reveal}
              />
            ) : (
              <>
                {pythonFiles}
                <BlockCode
                  {...blockCode}
                  code={code}
                  errorLine={errorLine}
                  mark={mark}
                  label={shownFile ? words('code.file', { name: shownFile.name }) : undefined}
                />
              </>
            )}
          </aside>
        )}
        {aiOpen && (
          <AiPanel
            files={files}
            names={editor.program?.names}
            openFile={activeFile ?? 'main.py'}
            tab={tabName(editor.activeTab) || 'main'}
            onShowLine={showLine}
            onClose={() => setAiPane('closed')}
          />
        )}
      </div>

      {paneCount > 0 && (
        <div className="studio-drawer" data-panes={paneCount}>
          {monitorOpen && (
            <MonitorPanel
              variant="pane"
              lines={monitor.lines}
              partial={monitor.partial}
              dropped={monitor.dropped}
              canSend={ready && running && !debugLive}
              onSend={runner.sendInput}
              onClear={runner.clearText}
              exportText={runner.exportText}
            />
          )}
          {plotterOpen && (
            <PlotterCard
              variant="pane"
              series={monitor.series}
              paused={monitor.plotPaused}
              onPausedChange={runner.setPlotPaused}
              onClear={runner.clearPlot}
            />
          )}
          {controllerOpen && (
            <ControllerPanel
              controller={monitor.controller}
              profileId={editor.program?.controller ?? null}
              controls={editor.program?.controls ?? []}
            />
          )}
        </div>
      )}

      {(problems.length > 0 ||
        runner.compileError ||
        loose.length > 0 ||
        warnings.length > 0 ||
        portWarnings.length > 0 ||
        stoppedShown) && (
        <div className="studio-problems" data-open={notesOpen || undefined}>
          {/* On a phone they would leave no room for the blocks: one line, opened with a press. */}
          {noteCount > 0 && (
            <button
              type="button"
              className="studio-notes-fold"
              aria-expanded={notesOpen}
              onClick={() => setNotesOpen((was) => !was)}
              data-testid="notes-fold"
            >
              <span>{notesTitle}</span>
              <span className="studio-notes-count">{noteCount}</span>
              <span className="studio-notes-caret" aria-hidden="true" />
            </button>
          )}
          {problems.length > 0 && (
            <div className="notice notice-warn" data-testid="block-problems">
              <strong>{words('blocks.fixBefore')}</strong>
              <ul>
                {problems.map((problem, index) => {
                  const where = editor.tabs.length > 1 ? `${tabName(problem.tabId)}: ` : '';
                  const blockId = problem.blockId;
                  return (
                    <li key={`${blockId ?? 'program'}-${index}`}>
                      {blockId ? (
                        <button
                          type="button"
                          className="problem-link"
                          onClick={() => editor.showBlock(problem.tabId, blockId)}
                          title={words('blocks.showBlock')}
                        >
                          {where}
                          {problem.message}
                        </button>
                      ) : (
                        <>
                          {where}
                          {problem.message}
                        </>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
          {portWarnings.length > 0 && (
            <div className="notice notice-warn" data-testid="port-warnings">
              <strong>{words('blocks.fixPorts')}</strong>
              <ul>
                {portWarnings.map((warning) => (
                  <li key={warning.message}>
                    {warning.blockId ? (
                      <button
                        type="button"
                        className="problem-link"
                        onClick={() => editor.showBlock(warning.tabId, warning.blockId!)}
                        title={words('blocks.showBlock')}
                      >
                        {warning.message}
                      </button>
                    ) : (
                      warning.message
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {/* A port that is empty now is said above, with its block, before the next run. */}
          {stoppedShown && !(stopped.why?.kind === 'empty' && portWarnings.length > 0) && (
            <WhyStopped
              kind={stopped.why?.kind ?? null}
              reason={
                stopped.why
                  ? sayIt(stopped.why.reason)
                  : words('check.error', { message: stopped.message })
              }
              tryThis={stopped.why?.tryThis ?? null}
              at={stoppedAt}
              message={stopped.message}
              file={stopped.trace.at(-1)?.file ?? null}
              line={stopped.trace.at(-1)?.line ?? null}
              testId="why-stopped"
            />
          )}
          {warnings.length > 0 && (
            <div className="notice" data-testid="block-warnings">
              <strong>{words('blocks.goodToKnow')}</strong>
              <ul>
                {warnings.map((note, index) => (
                  <li key={`${note.blockId ?? 'program'}-${index}`}>
                    <button
                      type="button"
                      className="problem-link"
                      onClick={() => note.blockId && editor.showBlock(note.tabId, note.blockId)}
                      title={words('blocks.showBlock')}
                    >
                      {editor.tabs.length > 1 ? `${tabName(note.tabId)}: ` : ''}
                      {note.message}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {loose.length > 0 && (
            <div className="notice" data-testid="loose-blocks">
              <strong>{words('blocks.notRunning')}</strong>
              <ul>
                {loose.map((note) => (
                  <li key={note.blockId ?? note.message}>
                    <button
                      type="button"
                      className="problem-link"
                      onClick={() => note.blockId && editor.showBlock(note.tabId, note.blockId)}
                      title={words('blocks.showBlock')}
                    >
                      {editor.tabs.length > 1 ? `${tabName(note.tabId)}: ` : ''}
                      {note.message}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {runner.compileError && (
            <p className="notice notice-error" role="alert" data-testid="compile-error">
              {runner.compileError.file && `${runner.compileError.file}: `}
              <strong>{runner.compileError.message}</strong>
              {runner.compileError.line !== null &&
                ` ${words('blocks.nearLine', { line: runner.compileError.line })}`}
            </p>
          )}
        </div>
      )}

      {dialog?.name === 'save' && (
        <SaveDialog
          editor={editor}
          github={github}
          onClose={closeDialog}
          onSetUpGitHub={openGitHubSettings}
        />
      )}
      {dialog?.name === 'share' && (
        <ShareDialog editor={editor} onClose={closeDialog} onSave={() => openDialog('save')} />
      )}
      {dialog?.name === 'load' && (
        <LoadDialog
          editor={editor}
          github={github}
          onClose={closeDialog}
          onOpened={(message) => {
            setDialog(null);
            setNotice(message);
          }}
          onSetUpGitHub={openGitHubSettings}
        />
      )}
      {dialog?.name === 'github' && <GitHubSettingsDialog github={github} onClose={closeDialog} />}
      {askingRobot && (
        <RobotQuestion
          choices={robotOffers}
          ports={programPorts}
          onRobot={(robot) => {
            setAskingRobot(null);
            pendingRun.current = { robotId: robot.id, program: editor.program, mode: askingRobot };
            chooseRobot(robot);
          }}
          onNoRobot={() => {
            setAskingRobot(null);
            setNoRobotFor(editor.meta);
            if (editor.program && !blockedFor(askingRobot))
              sendProgram(editor.program, askingRobot);
          }}
          onCancel={() => setAskingRobot(null)}
        />
      )}

      <footer className="studio-status">
        <p className="studio-status-text" data-testid="program-status" aria-live="polite">
          {statusText}
        </p>
        <div className="studio-toggles" role="group" aria-label={words('blocks.panels')}>
          {view === 'blocks' && (
            <button
              type="button"
              className="toggle-button"
              aria-pressed={pythonOpen}
              onClick={() => setPythonPanel(pythonOpen ? 'closed' : 'open')}
              disabled={editing}
              data-testid="toggle-python"
            >
              Python
            </button>
          )}
          <button
            type="button"
            className="toggle-button"
            aria-pressed={monitorOpen}
            onClick={toggleMonitor}
            data-testid="toggle-monitor"
          >
            {words('blocks.monitor')}
            {!monitorOpen && unread.length > 0 && (
              <span className={unreadErrors ? 'badge-count badge-count-error' : 'badge-count'}>
                {unread.length > 99 ? '99+' : unread.length}
                <span className="visually-hidden"> {words('blocks.newLines')}</span>
              </span>
            )}
          </button>
          <button
            type="button"
            className="toggle-button"
            aria-pressed={plotterOpen}
            onClick={togglePlotter}
            data-testid="toggle-plotter"
          >
            {words('blocks.plotter')}
            {!plotterOpen && newPlot && (
              <span className="badge-dot">
                <span className="visually-hidden"> {words('blocks.newValues')}</span>
              </span>
            )}
          </button>
          <button
            type="button"
            className="toggle-button"
            aria-pressed={aiOpen}
            onClick={() => setAiPane(aiOpen ? 'closed' : 'open')}
            data-testid="toggle-ai"
          >
            {words('ai.helper')}
          </button>
          {controllerOffered && (
            <button
              type="button"
              className="toggle-button"
              aria-pressed={controllerOpen}
              onClick={() => setControllerPane(controllerOpen ? 'closed' : 'open')}
              data-testid="toggle-controller"
            >
              {words('blocks.controller')}
              {!controllerOpen && monitor.controller.status === 'connected' && (
                <span className="badge-dot">
                  <span className="visually-hidden"> {words('blocks.connected')}</span>
                </span>
              )}
            </button>
          )}
        </div>
      </footer>
    </main>
  );
}

/** A question mark in a circle: help. */
function HelpIcon() {
  return (
    <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" focusable="false">
      <circle cx="8" cy="8" r="6.5" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <path
        d="M6.2 6.3a1.9 1.9 0 0 1 3.7.6c0 1.3-1.9 1.6-1.9 2.8"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <circle cx="8" cy="11.6" r="0.9" fill="currentColor" />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" focusable="false">
      <path
        d="M4 4l8 8M12 4l-8 8"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}
