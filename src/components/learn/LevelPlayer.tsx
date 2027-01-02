'use client';

import Link from 'next/link';
import { ButtonPicture, tonedClass } from '@/components/ButtonPicture';
import { useRouter } from 'next/navigation';
import {
  Suspense,
  lazy,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import { BlockCode } from '@/components/blocks/BlockCode';
import { PythonEditPane } from '@/components/blocks/PythonEditPane';
import { FirstPicture, MatRun3d } from '@/components/mats/MatRun3d';
import { RunTimeline } from './RunTimeline';
import type { CameraView, Measured } from '@/lib/ldraw/view3d';
import { BlockWordsButton } from '@/components/BlockWordsButton';
import { BlocksComing } from './BlocksComing';
import { HubFace, isPictureWords } from '@/components/HubFace';
import { Icon, type IconName } from '@/components/Icon';
import { PageGuide } from '@/components/PageGuide';
import { StudioBrand } from '@/components/StudioNav';
import { HistoryButtons } from '@/components/HistoryButtons';
import { ReadAloud } from '@/components/ReadAloud';
import { MotorSoundToggle } from '@/components/SoundMenu';
import { SkipToBlocks } from '@/components/SkipToBlocks';
import { SwapLabel } from '@/components/SwapLabel';
import { WhyStopped } from '@/components/WhyStopped';
import { useAhead } from '@/hooks/useAhead';
import { useBlockLanguage } from '@/hooks/useBlockLanguage';
import { useColourTags } from '@/hooks/useColourTags';
import { useSendFromLearn } from '@/hooks/useIncomingBlocks';
import { useCourseRobot, useLearnProgress, useLevelRun, useMatDownload } from '@/hooks/useLearn';
import { useLevelEditor } from '@/hooks/useLevelEditor';
import { useMotorSound } from '@/hooks/useMotorSound';
import { stopReading } from '@/hooks/useReadAloud';
import { usePythonEditing } from '@/hooks/usePythonEditing';
import { useRunViewSoon } from '@/hooks/useRunView3d';
import { useShowStopped } from '@/hooks/useShowStopped';
import { useStoppedBlock, type StoppedProgram } from '@/hooks/useStoppedBlock';
import {
  hasProgram,
  levelTrials,
  partnerProgressId,
  startWorkspace,
  type Level,
  type Trial,
} from '@/lib/learn/level';
import {
  levelProgress,
  withPlayed,
  withProgram,
  withReason,
  withWatch,
} from '@/lib/learn/progress';
import { findCard } from '@/lib/learn/cards';
import { coachHelps } from '@/lib/learn/coach/scope';
import { programWorkspace, type WorkspaceState } from '@/lib/learn/program';
import { teamGenerate, type TeamRobot } from '@/lib/learn/team';
import { MAIN_TAB_NAME } from '@/lib/blocks/program-file';
import type { GeneratedProgram } from '@/lib/blocks/generator';
import { driveStyleOf } from '@/lib/controller/preview';
import type { ControllerTape } from '@/lib/controller/tape';
import { scoreSaid, timeSaid, visitFades, visitReached } from '@/lib/learn/check';
import { plainNamer, say, type Said } from '@/lib/learn/said';
import { matSheet } from '@/lib/learn/mat-sheet';
import { showUnderGoal } from '@/lib/learn/result-place';
import { errorStops, missedGoals, otherEnds, signReason } from '@/lib/learn/stopped';
import { zoneAt } from '@/lib/learn/scene';
import { cleanCount, cleaningOf } from '@/lib/learn/tiles';
import { asBuilt, colourSensors } from '@/lib/learn/real-robot';
import { fromLearnData } from '@/lib/learn/to-blocks';
import { AskYourOwnAi, type AskHandle } from './AskYourOwnAi';
import { BuildingGuide } from './BuildingGuide';
import { ColourSensorsChoice } from './ColourSensorsChoice';
import { Stars } from './Stars';
import { RecordPanel } from './RecordPanel';
import { NavReport } from '@/components/NavReport';
import { OutputCut } from '@/components/OutputCut';
import { navTrace } from '@/lib/sim/nav-trace';
import { playEffect } from '@/lib/sound/player';
import { StepBar, StepValues, type StepValueRow } from './StepBar';
import { TapeView } from './TapeView';
import { TASKS_BLOCK } from '@/lib/blocks/names';
import { whyStopped } from '@/lib/blocks/why-stopped';
import { hubAt } from '@/lib/sim/hub-lights';
import type { SimResult } from '@/lib/sim/runner';
import {
  inTurn,
  momentAt,
  nextOfBlock,
  ownStep,
  placeOf,
  runCounts,
  runningAt,
  stepAtTime,
  stepsOf,
  valuesAt,
  type RunningBlock,
  type Step,
  type StepReading,
  type Turn,
} from '@/lib/sim/stepping';
import type { SavedBlocks } from '@/lib/blocks/saved-words';
import { LanguageMenu } from '@/components/LanguageMenu';
import { Say } from '@/components/Say';
import { useLocale, useWords } from '@/hooks/useLocale';
import type { WordKey, Words } from '@/lib/i18n/words';
import { sayPhrase } from '@/lib/i18n/phrase';
import { useGuidePageWords } from '@/hooks/useGuidePageWords';
import { useLabelTexts, useLevelTexts } from '@/hooks/useLevelTexts';
import { shownLevel } from '@/lib/learn/texts';
import { videoAt } from '@/lib/videos';
import { GuideVideoLink } from './VideoLink';
import { HelpTile } from './HelpTile';
import { LearningNow } from './LearningNow';
import { PairStrip } from './PairStrip';
import { WatchToPass } from './WatchToPass';
import {
  AiRequest,
  AiWhy,
  AnswerFirst,
  JUDGED,
  JudgeQuestion,
  JudgeResult,
  RUN_ID,
} from './JudgeAnswer';
import { useJudgement } from '@/hooks/useJudgement';
import { useOneColumn } from '@/hooks/useOneColumn';
import { hintsNow, judgedRight, keptJudgement } from '@/lib/learn/ai-answer';
import { bringIntoWindow, showOpened } from '@/lib/learn/in-view';
import { showsHowToPass, watchUnderGoal } from '@/lib/learn/watch';

/**
 * The thinking helper (ADR 0039), loaded only on the levels that have it. On a line that drops it
 * the level goes on without it.
 */
const ThinkingHelper = lazy(() =>
  import('./ThinkingHelper').catch(() => ({ default: () => <></> })),
);

const LESS_MOTION = '(prefers-reduced-motion: reduce)';

/** What a help tile opens in the column, by the tile's test id; the thinking helper sees to its own. */
const WATCH_PANEL = '[data-testid="learn-watch"]';
const HELP_SHOWS: Readonly<Record<string, string>> = {
  'learn-watch-open': WATCH_PANEL,
  'learn-hint-button': '[data-testid="learn-hint"]',
};

/** Whether the device asks for less motion: then a visited flag is faded at once, not over time. */
function useLessMotion(): boolean {
  return useSyncExternalStore(
    (change) => {
      const query = window.matchMedia?.(LESS_MOTION);
      query?.addEventListener('change', change);
      return () => query?.removeEventListener('change', change);
    },
    () => window.matchMedia?.(LESS_MOTION).matches ?? false,
    () => false,
  );
}

export const KIND_WORDS: Record<Level['kind'], WordKey> = {
  build: 'level.kind.build',
  fix: 'level.kind.fix',
  predict: 'level.kind.predict',
  challenge: 'level.kind.challenge',
  guide: 'level.kind.guide',
  judge: 'judge.kind',
  race: 'level.kind.race',
};

/**
 * What the ruler says under the mat. Its length and way are written on the mat, at the line's end;
 * here they are in words, with the names of the places its ends snapped to, in the language shown.
 */
function measureWords(
  measured: Measured | null,
  words: Words,
  name: (label: string) => string,
): string {
  if (!measured) return words('measure.start');
  if (!measured.to || measured.mm === null) {
    return measured.from.label
      ? words('measure.fromThen', { from: name(measured.from.label) })
      : words('measure.then');
  }
  const names = [
    measured.from.label && words('measure.from', { name: name(measured.from.label) }),
    measured.to.label && words('measure.to', { name: name(measured.to.label) }),
  ].filter(Boolean);
  const line = words('measure.line', {
    mm: measured.mm,
    names: names.length > 0 ? ` ${names.join(' ')}` : '',
    angle: measured.angleDeg ?? 0,
  });
  if (measured.turnDeg === null) return line;
  const turn = measured.turnDeg;
  const face =
    Math.abs(turn) < 1
      ? words('measure.straight')
      : words(turn > 0 ? 'measure.turnLeft' : 'measure.turnRight', { deg: Math.abs(turn) });
  return `${line} ${face}`;
}

/** A part of the program in the blocks' words (./RunTimeline.tsx names them the same way). */
function partWords(part: string | null, words: Words): string {
  const place = /^part_(\d+)$/.exec(part ?? '');
  if (place) return words('steps.place', { n: place[1]! });
  const when = /^when_(\d+)$/.exec(part ?? '');
  if (when) return words('steps.when', { n: when[1]! });
  return words('steps.program');
}

/** How a run ended, said at its last step (ADR 0028). */
function endWords({ end, trace }: SimResult, words: Words, sayIt: (said: Said) => string): string {
  const why = end.reason === 'error' ? whyStopped(end.message, trace ?? []) : null;
  if (why) return sayIt(why.reason);
  switch (end.reason) {
    case 'finished':
      return words('steps.ended');
    case 'time':
      return words('steps.timeUp');
    case 'error':
      return words('steps.error', { message: end.message });
    case 'unsupported':
      return words('steps.unsupported', { what: end.what });
    case 'busy':
      return words('steps.stopped');
  }
}

/**
 * The values as a step's block starts (ADR 0028 D3 B), as rows for the step bar: robot `robot`'s
 * own, at the step looked at, which can be the other robot's (18e).
 */
function stepRows(stepping: Stepping, robot: number, words: Words): StepValueRow[] {
  const { result, steps, readings } = stepping.robots[robot]!;
  const turn = stepping.order[stepping.index];
  // The step after the last block is the run's end (`Stepping`).
  const atEnd = turn === undefined;
  const mine = turn?.robot === robot;
  const last = Math.min(ownStep(stepping.order, stepping.index, robot), steps.length - 1);
  const timeMs = atEnd ? result.timeMs : turn.timeMs;
  const moment = momentAt(result.frames, result.events, timeMs);
  const values = valuesAt(steps, readings, last, timeMs);
  const rows: StepValueRow[] = [
    {
      label: words('learn2d.time'),
      value: words('check.seconds', { n: (timeMs / 1000).toFixed(2) }),
    },
  ];
  if (moment.pose) {
    const heading = ((Math.round(moment.pose.headingDeg) % 360) + 360) % 360;
    rows.push({
      label:
        stepping.robots.length > 1
          ? words('learn2d.robotWho', { who: 'AB'[robot]! })
          : words('learn2d.robot'),
      value: words('learn2d.robotAt', {
        x: Math.round(moment.pose.xMm),
        y: Math.round(moment.pose.yMm),
        deg: heading,
      }),
    });
  }
  // One row a motor: the claw's two fingers turn with one motor.
  const ports = new Set<string>();
  (result.physics?.moving ?? []).forEach((part, i) => {
    const angle = moment.parts[i];
    if (angle === undefined || ports.has(part.port)) return;
    ports.add(part.port);
    const name = words(/claw/i.test(part.name) ? 'learn2d.claw' : 'learn2d.motor', {
      port: part.port,
    });
    rows.push({ label: name, value: `${Math.round(angle)}°` });
  });
  // Once the program has ended, the hub shows its own picture and the button is dark.
  const ended = atEnd && result.hub?.endedAt != null;
  const face = result.hub ? (
    <HubFace at={hubAt(result.hub, timeMs, !atEnd)} className="hub-face-row" />
  ) : null;
  if (moment.light) {
    rows.push({
      label: words('learn2d.light'),
      value: ended ? words('learn2d.lightOff') : hubWords(moment.light),
      // One picture shows both; with nothing on the lights, it is here.
      picture: moment.display ? null : face,
    });
  }
  if (moment.display) {
    rows.push({
      label: words('learn2d.display'),
      value: ended ? words('steps.ended') : moment.display,
      picture: face,
      wordsHidden: !ended && face !== null && isPictureWords(moment.display),
    });
  }
  if (moment.sound) rows.push({ label: words('learn2d.sound'), value: moment.sound });
  for (const reading of values.readings) {
    const key = `${reading.port}:${reading.kind}`;
    rows.push({
      label: words('learn2d.port', { port: reading.port, kind: reading.kind }),
      value: hubWords(String(reading.value)),
      changed: mine && values.changed.has(key),
    });
  }
  for (const [name, value] of values.variables) {
    rows.push({
      label: name,
      value: hubWords(String(value)),
      changed: mine && values.changed.has(name),
    });
  }
  return rows;
}

/** A value as the hub names it, in plain words: "Color.GREEN" is green. */
function hubWords(text: string): string {
  const colour =
    /^(?:Color\.)?(BLACK|BLUE|BROWN|CYAN|GRAY|GREEN|MAGENTA|NONE|ORANGE|RED|VIOLET|WHITE|YELLOW)$/.exec(
      text,
    );
  return colour ? colour[1]!.toLowerCase() : text;
}

/** Whether two runs ended at the same time and place: the marked run must be the same run. */
function sameEnd(a: SimResult, b: SimResult): boolean {
  const end = (run: SimResult) => run.frames.at(-1)?.pose;
  const pa = end(a);
  const pb = end(b);
  if (a.timeMs !== b.timeMs || !pa || !pb) return false;
  return (
    Math.abs(pa.xMm - pb.xMm) < 0.01 &&
    Math.abs(pa.yMm - pb.yMm) < 0.01 &&
    Math.abs(pa.headingDeg - pb.headingDeg) < 0.01
  );
}

/** One robot's own steps in a run being stepped through. */
interface RobotSteps {
  /** Its program, to say its blocks while the other robot's are in the editor. */
  readonly program: WorkspaceState;
  readonly steps: readonly Step[];
  readonly readings: readonly StepReading[];
  readonly result: SimResult;
}

/**
 * Step through a run (ADR 0028): its steps, and the one being looked at. One more step than
 * there are blocks run: the last is the run's end, where Next from the last block plays the
 * robot to where it stopped, and how the run ended is said. In a level with two robots Next goes
 * through both robots' steps on their one clock (D5 B, 18e), whichever robot's blocks are shown.
 */
interface Stepping {
  /** The run it was made for (`useLevelRun`'s state), and the version of the mat. */
  readonly forRun: unknown;
  readonly trial: number;
  /** The robot, or robot A and robot B. */
  readonly robots: readonly RobotSteps[];
  readonly order: readonly Turn[];
  readonly cut: boolean;
  readonly index: number;
}

/** The blocks a robot is running at the step looked at, and whether its program has ended by then. */
function runningOf(
  { robots, order, index }: Stepping,
  robot: number,
  type: (blockId: string) => string | null,
): { readonly blocks: readonly RunningBlock[]; readonly ended: boolean } {
  const turn = order[index];
  const { steps, result } = robots[robot]!;
  const own = ownStep(order, index, robot);
  if (!turn || own < 0) return { blocks: [], ended: false };
  // The other robot's step: this one is still at its last block, unless its program is over.
  const mine = turn.robot === robot;
  if (!mine && result.timeMs <= turn.timeMs) return { blocks: [], ended: true };
  const blocks = runningAt(
    steps,
    own,
    result.tasks ?? [],
    result.timeMs,
    (id) => type(id) === TASKS_BLOCK,
  );
  return {
    blocks: mine ? blocks : blocks.map((each) => ({ ...each, current: false })),
    ended: false,
  };
}

/** Replay speeds: slow to see a turn or a grab closely, fast to get to the end. */
const SPEEDS: readonly (readonly [number, string])[] = [
  [0.5, '½×'],
  [1, '1×'],
  [2, '2×'],
];

const CAMERAS: readonly (readonly [CameraView, WordKey, CameraView])[] = [
  ['whole', 'level.camera.whole', 'whole'],
  ['above', 'level.camera.above', 'above'],
  ['follow', 'level.camera.follow', 'follow'],
];

/** A link of a level's page: where it goes, its words, and a picture before them if any. */
export interface PlaceLink {
  readonly href: string;
  readonly label: string;
  readonly icon?: IconName;
}

/** A place link's words, after its picture. */
export function PlaceLabel({ link }: { link: PlaceLink }) {
  return link.icon ? (
    <>
      <Icon name={link.icon} /> {link.label}
    </>
  ) : (
    link.label
  );
}

/** Where a level sits: the course's unit and number, or a made level's maker (ADR 0023). */
export interface LevelPlace {
  /** The line above the title: "Unit 1 · First moves", or "Your level · Made by …". */
  readonly line: string;
  /** The level's number in the course, "1-4"; `null` for a made level. */
  readonly number: string | null;
  /**
   * The level's picture on the map (public/learn-thumbs/), shown where the robot and its mat will be
   * until they are drawn (ADR 0056); a made level has none.
   */
  readonly picture?: string;
  /** Where to go after a pass. */
  readonly next: PlaceLink;
  /** The top bar's link back. */
  readonly back: PlaceLink;
  /** A made level its maker has not solved yet: every pass earns three stars. */
  readonly unproved?: boolean;
  /** Its maker has just solved it here: the blocks three stars take from now on; else `null`. */
  readonly provedNow?: number | null;
}

/** What a page without a goal shows (Draw with the robot, ADR 0059). */
export interface FreeParts {
  /** Where the goal is on a level. */
  readonly brief: ReactNode;
  /** Under the robot, beside the views' buttons. */
  readonly tools: ReactNode;
  /** Once a run is over: what came of it, and what there is to say of it, if anything. */
  readonly done: (result: SimResult, said: readonly string[]) => ReactNode;
}

/**
 * A Learn level (ADR 0022): what to do, the blocks, the robot on its mat in 3D, and the result.
 * The course's levels and made levels (ADR 0023) are played here alike.
 */
export function LevelPlayer({
  level,
  place,
  note,
  onPassed,
  actions,
  footer,
  recordable = false,
  goal,
  free,
}: {
  level: Level;
  place: LevelPlace;
  /** Shown above the story: Try it's note for a made level's maker. */
  note?: ReactNode;
  /** A run passed, with this program, in this many blocks. */
  /** A run passed, with this program, in this many blocks, driven by this recording (or none). */
  onPassed?: (program: WorkspaceState, blocks: number, tape: ControllerTape | null) => void;
  /**
   * More buttons beside Run, given the program as it is now, and the drive recorded here (Record
   * my own drive), if any.
   */
  actions?: (program: WorkspaceState | null, ownTape: ControllerTape | null) => ReactNode;
  /**
   * A drive can be recorded here though the level has no recording yet: its maker trying a made
   * level that reads the controller (ADR 0023 D14).
   */
  recordable?: boolean;
  /**
   * The goal in the language shown, in place of the level's: a made level's goal made from its
   * goals, when its maker wrote none (ADR 0029 step 2d).
   */
  goal?: string;
  /** At the end of what to do: a course level's "make your own version". */
  footer?: ReactNode;
  /** The parts of a page where nothing is asked (`Level.free`), in place of a goal and a verdict. */
  free?: FreeParts;
}) {
  // Most levels use the claw robot; unit 12's has the parking sensor too.
  const words = useWords();
  // The level's own words in the language shown (ADR 0029 step 2); English for a made level.
  const levelTexts = useLevelTexts();
  const shown = shownLevel(level, levelTexts);
  // What a run's check says, in the language shown (ADR 0029 step 2b).
  const { locale } = useLocale();
  const labelTexts = useLabelTexts();
  const pageWords = useGuidePageWords();
  const sayIt = (said: Said) =>
    say(said, {
      locale,
      label: (english) => labelTexts?.[english] ?? english,
      version: shown.version,
    });
  /** The first goal a run missed, or its first note, in the language shown. */
  const failedSaid = (verdict: {
    goals: readonly { ok: boolean; said: Said }[];
    notesSaid: readonly Said[];
  }) => {
    const missed = verdict.goals.find((goal) => !goal.ok)?.said ?? verdict.notesSaid[0];
    return missed ? sayIt(missed) : null;
  };
  const course = useCourseRobot(level.robot ?? 'claw');
  const robot = course.status === 'ready' ? course.robot : null;
  const { progress, loaded, update, pass } = useLearnProgress();
  const mine = levelProgress(progress, level.id);
  const host = useRef<HTMLDivElement>(null);
  // A level with two robots (ADR 0026): whose program the editor shows, robot A's or robot B's.
  // Each robot's program is kept in the progress, robot B's under its own id.
  const [which, setWhich] = useState<TeamRobot>('A');
  const whichRef = useRef<TeamRobot>('A');
  const partner = level.partner ?? null;
  const partnerStart = useMemo(
    () =>
      partner
        ? programWorkspace(partner.program, level.defines ?? [], level.variables ?? [])
        : null,
    [partner, level.defines, level.variables],
  );
  const starts = useMemo(
    () => ({
      [level.id]: startWorkspace(level),
      ...(partnerStart ? { [partnerProgressId(level.id)]: partnerStart } : {}),
    }),
    [level, partnerStart],
  );
  const programOf = (who: TeamRobot): WorkspaceState =>
    who === 'A'
      ? (levelProgress(progress, level.id).program ?? startWorkspace(level))
      : (levelProgress(progress, partnerProgressId(level.id)).program ?? partnerStart!);
  const generate = useMemo(() => (partner ? teamGenerate(which) : undefined), [partner, which]);
  // A guide level has no blocks, so no editor.
  const editor = useLevelEditor(
    host,
    level,
    loaded && level.kind !== 'guide' ? robot : null,
    // A judge level not judged yet shows the AI's program, whatever was kept.
    level.aiAnswer && !keptJudgement(level.aiAnswer, mine.judged) ? null : mine.program,
    (program) =>
      update((was) =>
        withProgram(
          was,
          whichRef.current === 'B' ? partnerProgressId(level.id) : level.id,
          program,
        ),
      ),
    generate,
  );
  // The blocks before the 3D view: reading the robot's model keeps a slow phone busy for seconds,
  // and nothing else happens on the page meanwhile. Once they are there (or cannot come), the view
  // is drawn, and stays.
  const [blocksCame, setBlocksCame] = useState(level.kind === 'guide');
  if (!blocksCame && editor.status !== 'loading') setBlocksCame(true);
  // On a slow line what draws the robot comes after the blocks, and no other page is fetched ahead.
  useRunViewSoon(blocksCame);
  const ahead = useAhead(blocksCame);
  // The Python can be edited, into this level's blocks only (ADR 0022, 2026-12-08).
  const pythonEditing = usePythonEditing(editor);
  const editing = pythonEditing.active;
  const switchTo = (who: TeamRobot) => {
    if (who === whichRef.current || !partner) return;
    // Before the switch: a Start over not kept yet is saved as the robot shown now's.
    editor.dismissChange();
    whichRef.current = who;
    setWhich(who);
    editor.show(programOf(who));
  };
  const run = useLevelRun(level, course);
  // "AI wrote this. Is it right?": the question before the first run (src/lib/learn/ai-answer.ts).
  const judging = useJudgement(level, run, mine.judged, update);
  const { asking } = judging;
  // Where the robot thought it was, when its program keeps track (ADR 0027, D5).
  const navGhost = useMemo(() => (run.shown ? navTrace(run.shown.events) : null), [run.shown]);
  const [hints, setHints] = useState(0);
  const [choice, setChoice] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  /** Where the 3D view looks from. */
  const [camera, setCamera] = useState<CameraView>('whole');
  // Each press of a view button, so pressing the chosen view again puts the camera back.
  const [cameraAsked, setCameraAsked] = useState(0);
  const [showPython, setShowPython] = useState(false);
  /** A recording of the child's own drive (unit 8), in place of the driver's. */
  const [ownTape, setOwnTape] = useState<ControllerTape | null>(null);
  const resetRun = run.reset;
  const recorded = useCallback(
    (tape: ControllerTape) => {
      setOwnTape(tape);
      resetRun();
    },
    [resetRun],
  );
  const forget = useCallback(() => {
    setOwnTape(null);
    resetRun();
  }, [resetRun]);
  const router = useRouter();
  const sendToBlocks = useSendFromLearn();
  const [handOver, setHandOver] = useState<string | null>(null);
  /** The program as it is now, to the Blocks page, which connects to the real robot. */
  const toRealRobot = () => {
    const program = editor.program;
    if (!robot || !program || !editor.state) return;
    const python = program.files.map(({ name, code }) => ({ name, code }));
    // The robot as the child built it: with one colour sensor, the Blocks page marks a block that
    // wants the other (src/lib/learn/real-robot.ts).
    const real = asBuilt(robot, colourSensors());
    const data = fromLearnData(level, editor.state, real, python, new Date().toISOString());
    if (sendToBlocks(data)) router.push('/blocks');
    else setHandOver(words('learn2d.handOver'));
  };
  // --- Step through a run (ADR 0028) ------------------------------------------------------------
  const [steppingState, setStepping] = useState<Stepping | null>(null);
  // Step mode belongs to the run it was made for: a new run or another version of the mat ends it.
  const stepping =
    steppingState && steppingState.forRun === run.state && steppingState.trial === run.shownTrial
      ? steppingState
      : null;
  const [stepProblem, setStepProblem] = useState<string | null>(null);
  const [stepLoading, setStepLoading] = useState(false);
  /** Runs the shown version of the mat again with the program marked for it, and goes to its steps. */
  const enterSteps = async (atTime: number | null) => {
    run.pause();
    setStepProblem(null);
    const state = editor.state;
    if (!robot || !state || run.state.kind !== 'done') return;
    setStepLoading(true);
    try {
      const { generateSaved } = await import('@/lib/blocks/headless');
      // The robot, or robot A and robot B, each with its own program.
      const team: readonly (TeamRobot | null)[] = partner ? ['A', 'B'] : [null];
      const programs = team.map((who) => (who === null || who === which ? state : programOf(who)));
      const made = team.map((who, i) =>
        generateSaved([{ name: MAIN_TAB_NAME, workspace: programs[i] as object }], robot, {
          ...(who ? teamGenerate(who) : {}),
          steps: true,
        }),
      );
      const files = made.map((each) => each.stepped?.files);
      if (files.some((each) => !each)) {
        setStepProblem(words('learn2d.stepsNotMade'));
        return;
      }
      const out = await run.stepRun(files[0]!, ranTape.current, files[1] ?? null);
      if (!out) return;
      const results = out.team ? out.team.robots.map((each) => each.result) : [out.result];
      const shown = [run.shown, ...(partner ? run.partners : [])];
      if (results.some((result, i) => !shown[i] || !sameEnd(result, shown[i]))) {
        setStepProblem(words('learn2d.stepsDiffer'));
        return;
      }
      const robots = results.map((result, i) => ({
        program: programs[i]!,
        steps: stepsOf(result.steps ?? [], made[i]!.stepped!.blocks),
        readings: result.readings ?? [],
        result,
      }));
      const order = inTurn(robots.map((each) => each.steps));
      if (order.length === 0) {
        setStepProblem(words('learn2d.stepsNone'));
        return;
      }
      const index = atTime === null ? 0 : stepAtTime(order, atTime);
      setStepping({
        forRun: run.state,
        trial: run.shownTrial,
        robots,
        order,
        cut: results.some((result) => result.stepsCut),
        index,
      });
      run.seek(order[index]!.timeMs);
    } catch (error) {
      setStepProblem(
        words('learn2d.stepsFailed', {
          message: error instanceof Error ? error.message : String(error),
        }),
      );
    } finally {
      setStepLoading(false);
    }
  };
  /** When the run ended: with two robots, when the last of them did. */
  const stepsEnd = stepping ? Math.max(...stepping.robots.map((each) => each.result.timeMs)) : 0;
  const goToStep = (to: number) => {
    if (!stepping) return;
    const index = Math.max(0, Math.min(stepping.order.length, to));
    const target = stepping.order[index]?.timeMs ?? stepsEnd;
    // Forward one step at a time plays the robot there; anything else jumps.
    if (index === stepping.index + 1) run.playTo(target);
    else run.seek(target);
    setStepping({ ...stepping, index });
  };
  const leaveSteps = () => {
    setStepping(null);
    run.seek(run.end);
  };
  // The blocks running at the step glow, with how many times each has run (D4 B, D5 B): those of
  // the robot whose blocks are shown.
  const shownRobot = partner && which === 'B' ? 1 : 0;
  const stepRobots = stepping?.robots ?? null;
  const stepOwn = stepping ? ownStep(stepping.order, stepping.index, shownRobot) : -1;
  const { showSteps, blockType, onBlockTap, setLocked } = editor;
  useEffect(() => {
    if (!stepRobots) return;
    return () => showSteps(null);
  }, [stepRobots, showSteps]);
  // The colours' names over the mat, when they are switched on (ADR 0052).
  const tags = useColourTags((run.trials[run.shownTrial] ?? run.trials[0]!).scene);
  // The other robot's blocks are not in the editor: what they say, in the language blocks are in.
  const { blockLocale } = useBlockLanguage();
  const [stepBlocks, setStepBlocks] = useState<readonly SavedBlocks[] | null>(null);
  useEffect(() => {
    if (!stepRobots || stepRobots.length < 2) return;
    let current = true;
    void import('@/lib/blocks/saved-words')
      .then(({ savedBlocksIn }) =>
        savedBlocksIn(
          stepRobots.map((each) => each.program as object),
          blockLocale,
          () => current,
        ),
      )
      .then(
        (blocks) => current && setStepBlocks(blocks),
        (error: unknown) => console.error('The other robot’s blocks could not be read.', error),
      );
    return () => {
      current = false;
    };
  }, [stepRobots, blockLocale]);
  // While stepping, the blocks are locked, and while an AI's program is being judged: the run is of
  // the program the child read. Start over and its Undo put new blocks in (`change`), and so does
  // going over to the other robot's program (`which`): locked again.
  const locked = (stepRobots !== null || asking) && editor.status === 'ready';
  const { change } = editor;
  useEffect(() => {
    if (!locked) return;
    setLocked(true);
    return () => setLocked(false);
  }, [locked, change, which, setLocked]);
  useEffect(() => {
    if (!stepping) return;
    const { blocks } = runningOf(stepping, shownRobot, blockType);
    showSteps(blocks, runCounts(stepping.robots[shownRobot]!.steps, stepOwn));
    // `which` and `change`: other blocks are in the editor, with nothing marked on them yet.
  }, [stepping, shownRobot, stepOwn, showSteps, blockType, which, change]);
  // Tapping a block goes to the next time it runs (D4 B); ← and → step.
  useEffect(() => {
    if (!stepping) return;
    const off = onBlockTap((blockId) => {
      const own = nextOfBlock(stepping.robots[shownRobot]!.steps, blockId, stepOwn);
      if (own !== null) goToStep(placeOf(stepping.order, shownRobot, own));
    });
    const keys = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.closest('input, textarea, select, [contenteditable="true"]')) return;
      if (event.key === 'ArrowRight') {
        event.preventDefault();
        goToStep(stepping.index + 1);
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault();
        goToStep(stepping.index - 1);
      }
    };
    window.addEventListener('keydown', keys);
    return () => {
      off();
      window.removeEventListener('keydown', keys);
    };
    // goToStep is made anew each render; the steps and the step are what it depends on.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stepping, shownRobot, stepOwn, onBlockTap, which]);
  /** The step in words: whose block it is, what else runs then, and how the run ended (18e). */
  const stepSays =
    stepping &&
    (() => {
      const turn = stepping.order[stepping.index];
      const whose = (robot: number, text: string) =>
        stepping.robots.length < 2
          ? text
          : words('steps.whose', { who: robot === 0 ? 'A' : 'B', what: text });
      const block = (robot: number, id: string) =>
        (robot === shownRobot ? editor.blockWords(id) : stepBlocks?.[robot]?.get(id)?.words) ??
        words('steps.aBlock');
      const type = (robot: number) => (id: string) =>
        robot === shownRobot ? editor.blockType(id) : (stepBlocks?.[robot]?.get(id)?.type ?? null);
      if (!turn) {
        return {
          words: words('learn2d.end'),
          also: null,
          ending: stepping.robots
            .map(({ result }, robot) => whose(robot, endWords(result, words, sayIt)))
            .join(' '),
        };
      }
      const also = stepping.robots.flatMap((_, robot) => {
        const { blocks, ended } = runningOf(stepping, robot, type(robot));
        if (ended) return [whose(robot, words('steps.itEnded'))];
        return blocks
          .filter((each) => !each.current)
          .map((each) =>
            whose(
              robot,
              // One robot's one program needs no name of its part.
              each.part === null || (robot !== turn.robot && blocks.length === 1)
                ? block(robot, each.blockId)
                : `${partWords(each.part, words)}: ${block(robot, each.blockId)}`,
            ),
          );
      });
      return {
        words: whose(
          turn.robot,
          block(turn.robot, stepping.robots[turn.robot]!.steps[turn.index]!.blockId),
        ),
        also:
          also.length === 0
            ? null
            : words(stepping.robots.length > 1 ? 'steps.meanwhile' : 'steps.also', {
                list: also.join('; '),
              }),
        ending: null,
      };
    })();
  /** The ruler: on or off, and what it measured. */
  const [ruler, setRuler] = useState(false);
  const [measured, setMeasured] = useState<Measured | null>(null);
  /** A guide level's steps ticked off (unit 0). */
  const [ticked, setTicked] = useState<ReadonlySet<number>>(new Set());
  const guide = level.kind === 'guide' ? (level.steps ?? []) : null;
  const guideDone = guide !== null && guide.length > 0 && ticked.size === guide.length;

  /** The recording the last run was driven by, for `onPassed`. */
  const ranTape = useRef<ControllerTape | null>(null);
  /** The program the last run ran, for `onPassed`. */
  const ranWith = useRef<WorkspaceState | null>(null);
  /** The programs the last run ran, both robots' in a team, to find the block one stopped at. */
  const [ran, setRan] = useState<Readonly<Record<TeamRobot, WorkspaceState | null>> | null>(null);
  const passedWith = useRef(onPassed);
  /** Run was pressed and the programs are being made (two robots): Run waits. */
  const [preparing, setPreparing] = useState(false);
  useEffect(() => {
    passedWith.current = onPassed;
  }, [onPassed]);

  const start = async () => {
    stopReading();
    setProblem(null);
    const program = editor.program;
    if (!program || !editor.state) return;
    if (level.prediction && !choice) {
      setProblem(words('learn2d.chooseFirst'));
      return;
    }
    if (asking && !judging.said) return;
    judging.goOn();
    if (program.problems.length > 0) {
      setProblem(program.problems.map((each) => each.message).join(' '));
      return;
    }
    const state = editor.state;
    if (partner && robot) {
      // Both robots' programs, as each robot's hub would run them (ADR 0026). Making them takes a
      // moment, while Run says Running… and waits: a second press starts no second run.
      setPreparing(true);
      const states = {
        A: which === 'A' ? state : programOf('A'),
        B: which === 'B' ? state : programOf('B'),
      };
      let a: GeneratedProgram;
      let b: GeneratedProgram;
      try {
        const { generateSaved } = await import('@/lib/blocks/headless');
        const made = (who: TeamRobot) =>
          generateSaved(
            [{ name: MAIN_TAB_NAME, workspace: states[who] as object }],
            robot,
            teamGenerate(who),
          );
        a = made('A');
        b = made('B');
      } finally {
        setPreparing(false);
      }
      const problems = [
        ...a.problems.map((each) => words('check.robotSays', { who: 'A', said: each.message })),
        ...b.problems.map((each) => words('check.robotSays', { who: 'B', said: each.message })),
      ];
      if (problems.length > 0) {
        setProblem(problems.join(' '));
        return;
      }
      ranWith.current = states.A;
      setRan(states);
      ranTape.current = null;
      await run.run(a.files, states.A, null, { files: b.files, program: states.B });
      return;
    }
    ranWith.current = state;
    setRan({ A: state, B: null });
    ranTape.current = ownTape ?? level.controller ?? null;
    await run.run(program.files, state, ownTape);
  };

  const done = run.state.kind === 'done' ? run.state : null;
  const verdict = done?.verdict ?? null;
  const predicted = level.prediction ? choice === level.prediction.answer : true;
  const passed = Boolean(verdict?.passed && predicted && !asking);
  // A guide passes when every step is ticked.
  useEffect(() => {
    if (guideDone) pass(level.id, 3, 0);
  }, [guideDone, pass, level.id]);
  // Carry on, on the map, goes on from the level last run (ADR 0031, D1).
  const running = run.state.kind === 'running';
  useEffect(() => {
    if (running && !level.free) update((was) => withPlayed(was, level.id));
  }, [running, update, level]);
  // Record a pass when the run has played.
  useEffect(() => {
    if (run.finished && verdict && passed && !level.free) {
      pass(level.id, verdict.stars, verdict.blocks, starts);
      if (ranWith.current) {
        passedWith.current?.(ranWith.current, verdict.blocks, ranTape.current);
      }
    }
  }, [run.finished, verdict, passed, pass, level, starts]);
  // A short sound as the run's verdict shows, once a run: not again when it is watched again.
  const soundedFor = useRef<object | null>(null);
  useEffect(() => {
    if (!done || !run.finished || !verdict || soundedFor.current === done) return;
    if (level.free) return;
    soundedFor.current = done;
    // Judging an AI's answer right is a success too, whatever the robot did.
    const celebrate = judging.outcome ? judgedRight(judging.outcome) : passed;
    playEffect(celebrate ? 'success' : 'fail');
  }, [done, run.finished, verdict, passed, judging.outcome, level]);
  useEffect(() => {
    if (guideDone) playEffect('success');
  }, [guideDone]);
  // Watch how to pass (src/lib/learn/watch.ts, the maintainer's decisions of 2026-12-17): a run
  // that does not pass shows it as its Try again does, and it stays shown on this level (in the
  // learner's progress) until the child puts it away. A run stopped with Stop is not one.
  const watchFor = useRef<object | null>(null);
  useEffect(() => {
    if (!done || !run.finished || !verdict || passed || watchFor.current === done) return;
    watchFor.current = done;
    if (showsHowToPass(level)) update((was) => withWatch(was, level.id, 'open'));
  }, [done, run.finished, verdict, passed, update, level]);
  // In one column a run opens it under Run and what the run was, where the child is looking; its
  // button opens it where the button is, below the blocks. After a run that an error stopped it
  // opens there too: that run's panel names the block to mend, and the blocks come next to it.
  const failedRun = done && run.finished && verdict && !passed ? done : null;
  const [watchPlace, setWatchPlace] = useState<{ run: object | null; underRun: boolean }>({
    run: null,
    underRun: false,
  });
  /** What a help tile was pressed for, or a run opened: the column shows it (below). */
  const [helpShown, setHelpShown] = useState<{ readonly what: string } | null>(null);
  if (failedRun && watchPlace.run !== failedRun) {
    const { runs } = failedRun;
    const byError = runs.some((each) => errorStops(level, runs, each).length > 0);
    setWatchPlace({ run: failedRun, underRun: !byError });
    setHelpShown({ what: WATCH_PANEL });
  }
  const setWatch = useCallback(
    (open: boolean) => {
      setWatchPlace((was) => ({ ...was, underRun: false }));
      update((was) => withWatch(was, level.id, open ? 'open' : 'closed'));
    },
    [update, level.id],
  );
  // Nothing until the learner's progress is read: then the button or the panel, as it was left.
  const watch = loaded ? watchUnderGoal(level, mine.watch) : 'none';
  const watchUnderRun = watchPlace.underRun && watch === 'panel';
  /** The run whose Success or Try again over the robot was closed. */
  const [bannerClosed, setBannerClosed] = useState<object | null>(null);
  // The thinking helper (ADR 0039): it shows a moment of the run, out of Step by step and with the
  // sign over the robot put away, and asks what the child expects in a place of its own by Run.
  const helped = coachHelps(level);
  const [besideRun, setBesideRun] = useState<HTMLElement | null>(null);
  const showMoment = (timeMs: number) => {
    setStepping(null);
    setBannerClosed(run.state);
    run.seek(timeMs);
  };
  const setReason = useCallback(
    (reason: string) => update((was) => withReason(was, level.id, reason)),
    [update, level.id],
  );
  // The robots' motors heard as the run plays (robot B's too, in a level with two robots).
  const soundRuns = useMemo(
    () => (run.shown && done ? [run.shown, ...(partner ? run.partners : [])] : null),
    [run.shown, run.partners, partner, done],
  );
  useMotorSound(soundRuns, run.time, run.moving);
  // The flags the run visits fade as it plays (the check's own rule, src/lib/learn/check.ts), and
  // the first visit to one chimes: only as the run plays on, never when the time jumps or goes
  // back, and once for flags reached together.
  const lessMotion = useLessMotion();
  const oneColumn = useOneColumn();
  /** What the child found with the thinking helper, for the text to take to their own AI. */
  const [told, setTold] = useState<{ readonly run: object; readonly text: string } | null>(null);
  const tellRun = useCallback((text: string) => setTold({ run: run.state, text }), [run.state]);
  const askAi = useRef<AskHandle>(null);
  const { visits, time: runTime, playing: runPlaying } = run;
  const visited = useMemo(
    () => (visits ? visitFades(visits, runTime, runPlaying && !lessMotion) : null),
    [visits, runTime, runPlaying, lessMotion],
  );
  // A floor of tiles (project 6): how many the run has cleaned so far, by the check's own rule.
  const { floor } = run.view3d;
  const cleaning = useMemo(
    () => (floor && run.shown ? cleaningOf(floor, run.shown.frames) : null),
    [floor, run.shown],
  );
  // On a phone the robot is above Run and the blocks: the page goes to it as a run starts and, at
  // its end, to the robot with its Try again, or with the result and its Next under Run
  // (in-view.ts). Once a run: watching it again moves nothing.
  const stageRef = useRef<HTMLElement>(null);
  const broughtFor = useRef<object | null>(null);
  const showRobot = useCallback(
    (under: Element | null = null) => {
      const stage = stageRef.current;
      for (const seen of [stage?.querySelector('.mat-view-3d'), under]) {
        bringIntoWindow(seen, lessMotion, stage);
      }
    },
    [lessMotion],
  );
  useEffect(() => {
    if (running) showRobot();
  }, [running, showRobot]);
  const pythonRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (showPython) showOpened(pythonRef.current, lessMotion);
  }, [showPython, lessMotion]);
  const said = Boolean(judging.outcome) || passed;
  useEffect(() => {
    if (!done || !run.finished || !verdict || broughtFor.current === done) return;
    broughtFor.current = done;
    // After the result has its place on the page.
    requestAnimationFrame(() => {
      showRobot(said ? stageRef.current?.parentElement?.querySelector('.learn-result') : null);
    });
  }, [done, run.finished, verdict, said, showRobot]);
  const chimedTo = useRef(runTime);
  useEffect(() => {
    const from = chimedTo.current;
    chimedTo.current = runTime;
    if (runPlaying && visits && visitReached(visits, from, runTime)) playEffect('flag');
  }, [visits, runTime, runPlaying]);
  const zoneLabel = (zone: string) => {
    const label = level.scene.zones.find((each) => each.id === zone)?.label ?? zone;
    return labelTexts?.[label] ?? label;
  };
  /** Where the robot really stopped, of a predict level's choices: from the run, not the answer. */
  const stoppedIn = (() => {
    const end = done?.runs[0]?.result.frames.at(-1)?.pose;
    if (!level.prediction || !end) return null;
    const choices = level.scene.zones.filter((zone) => level.prediction!.choices.includes(zone.id));
    return zoneAt({ ...level.scene, zones: choices }, end.xMm, end.yMm);
  })();

  // Why a robot's program stopped with an error, and at which block (src/lib/learn/stopped.ts):
  // on the version of the mat shown, or the first where one did.
  const stops = useMemo(() => {
    if (!done) return [];
    const shown = errorStops(level, done.runs, done.runs[run.shownTrial]);
    if (shown.length > 0) return shown;
    return (
      done.runs.map((each) => errorStops(level, done.runs, each)).find((each) => each.length) ?? []
    );
  }, [level, done, run.shownTrial]);
  const stop = stops[0] ?? null;
  const stoppedProgram = useMemo((): StoppedProgram | null => {
    const workspace = stop && ran?.[stop.who ?? 'A'];
    if (!stop || !workspace || !robot) return null;
    return {
      tabs: [{ name: MAIN_TAB_NAME, workspace: workspace as object }],
      robot,
      ...(stop.who ? { options: teamGenerate(stop.who) } : {}),
      trace: stop.trace,
    };
  }, [stop, ran, robot]);
  const stoppedBlock = useStoppedBlock(stoppedProgram);
  /** Brings the block into view, marked, in its robot's program. */
  const showStopped = () => {
    if (!stop || !stoppedBlock) return;
    if (stop.who) switchTo(stop.who);
    editor.showBlock(stoppedBlock.blockId);
    host.current?.scrollIntoView({ block: 'nearest' });
  };
  // As the run's playback ends, the block comes into view among the blocks: once for each run, and
  // never by going over to the other robot's program or by moving the page.
  useShowStopped(done && run.finished && stop && stoppedBlock ? done : null, () => {
    if (!stop || !stoppedBlock) return;
    if (stop.who === null || stop.who === which) editor.showBlock(stoppedBlock.blockId);
  });

  /** The first thing a failed run missed: the hint under Try again. */
  const failReason =
    level.prediction && choice && choice !== level.prediction.answer
      ? `${words('level.chose', { choice: zoneLabel(choice) })} ${stoppedIn ? words('level.stoppedIn', { zone: zoneLabel(stoppedIn.id) }) : words('level.stoppedNone')}`
      : verdict
        ? verdict.endedSaid.length > 0
          ? stop
            ? sayIt(stop.reason)
            : verdict.endedSaid.map(sayIt).join(' ')
          : (failedSaid(verdict) ?? null)
        : null;

  // What the check says of the run, as the page shows it and as Read to me reads it.
  const scoreLine = verdict?.score
    ? scoreSaid(verdict.score, run.trials.length).map(sayIt).join(' ')
    : null;
  const timed = verdict ? timeSaid(level, verdict) : null;
  const timeLine = timed ? sayIt(timed) : null;
  const blocksLine = verdict
    ? words(
        place.provedNow
          ? 'result.proved'
          : place.unproved
            ? 'result.unproved'
            : verdict.stars === 3
              ? level.par
                ? 'result.par'
                : 'result.fewest'
              : 'result.canFewer',
        {
          blocks:
            verdict.blocks === 1
              ? words('result.blocksOne')
              : words('result.blocksMany', { n: verdict.blocks }),
          best: place.provedNow ?? level.best,
        },
      )
    : '';
  const missed: { key: string; line: string; testId?: string }[] = [];
  if (verdict && !passed) {
    if (level.prediction && choice && choice !== level.prediction.answer) {
      const stopped = stoppedIn
        ? words('level.stoppedIn', { zone: zoneLabel(stoppedIn.id) })
        : words('level.stoppedNone');
      missed.push({
        key: 'predicted',
        line: `${words('level.chose', { choice: zoneLabel(choice) })} ${stopped}`,
        testId: 'learn-predict-wrong',
      });
    }
    // An error has its own panel, with its block ("why it stopped"); any other reason stands here,
    // and is read, once for all the versions of the mat it happened on.
    for (const line of otherEnds(verdict.endedSaid, stops, run.trials.length).map(sayIt)) {
      missed.push({ key: line, line, testId: 'learn-ended' });
    }
    for (const goal of missedGoals(verdict.goals, run.trials.length)) {
      const { points } = goal.goal;
      const worth =
        points === undefined
          ? ''
          : ` ${words(points === 1 ? 'result.point' : 'result.points', { n: points })}`;
      missed.push({
        key: goal.message,
        line: `${sayIt(goal.said)}${worth}`,
        testId: 'learn-missed',
      });
    }
    verdict.notesSaid.forEach((note, index) =>
      missed.push({ key: verdict.notes[index]!, line: sayIt(note) }),
    );
  }
  const resultTexts = (
    passed
      ? [
          words('level.success'),
          blocksLine,
          scoreLine,
          timeLine,
          shown.ai && `${words('judge.why')} ${shown.ai.why}`,
        ]
      : [
          words('result.tryAgain'),
          scoreLine,
          // Why it stopped and what to try; the block is marked among the blocks, not read.
          ...stops.flatMap(({ reason, why }) => [sayIt(reason), why ? sayIt(why.tryThis) : null]),
          ...missed.map((each) => each.line),
          words('result.changeAndRun'),
        ]
  ).filter((line): line is string => Boolean(line));

  // Beside the robot, what a run was stands right under the goal, and the left column shows it
  // there from wherever it was scrolled to: as it comes, and as the block is found. The robot, Run
  // and the blocks stay where they are.
  const briefRef = useRef<HTMLElement>(null);
  const goalRef = useRef<HTMLDivElement>(null);
  const resultShown =
    verdict && run.finished && !stepping && !stepLoading && (!asking || judging.outcome)
      ? done
      : null;
  const news = problem ?? (run.state.kind === 'error' ? run.state : resultShown);
  useLayoutEffect(() => {
    const goalShown = goalRef.current;
    const said = goalShown?.nextElementSibling;
    if (!news || oneColumn || !said || !briefRef.current) return;
    showUnderGoal(briefRef.current, goalShown, said);
  }, [oneColumn, news, stoppedBlock]);
  // What a help tile opens stands under all four, and may be below what the column shows: the
  // column goes to it, when the tile is pressed and when a run that did not pass opens the first.
  useLayoutEffect(() => {
    if (!helpShown || oneColumn || !goalRef.current || !briefRef.current) return;
    const all = briefRef.current.querySelectorAll(helpShown.what);
    const opened = all[all.length - 1];
    if (opened) showUnderGoal(briefRef.current, goalRef.current, opened);
  }, [helpShown, watch, hints, oneColumn]);

  /** A judge level: Run waits for the answer. Its other hints wait for the run. */
  const waiting = asking && (judging.said === null || judging.outcome !== null);
  const offeredHints = hintsNow(shown.hints, asking && !run.finished);
  const answerFirst = asking ? words('judge.locked') : undefined;

  // The page's parts that have another place in one column (a phone, a tablet held upright): the
  // same parts, further down the page itself, so the Tab key and a screen reader meet them where
  // the eye does (proposed 2026-12-26). There a level is its goal, the
  // robot, Run and the blocks; everything else comes below the blocks, each with its name on it.
  /** Watch how to pass: the robot passing, never the program (2026-12-17). */
  const watchPart = watch !== 'none' && (
    <WatchToPass
      key={`watch-${level.id}`}
      level={level}
      course={course}
      ready={editor.status === 'ready'}
      open={watch === 'panel'}
      onOpen={setWatch}
      tile={!oneColumn}
      holdStill={run.playing}
      versions={run.trials.length}
      firstVersion={shown.version(0, run.trials[0]!.label)}
    />
  );
  const realMatPart = !guide && !free && (
    <RealMat
      level={level}
      trial={run.trials[run.shownTrial] ?? null}
      name={(label) => shown.version(run.shownTrial, label)}
    />
  );
  const recordPart = (level.controller || recordable) && (
    <RecordPanel
      picture={run.picture}
      widthMm={(run.trials[run.shownTrial] ?? run.trials[0]!).scene.widthMm}
      heightMm={(run.trials[run.shownTrial] ?? run.trials[0]!).scene.heightMm}
      start={level.start}
      style={driveStyleOf(editor.state)}
      own={ownTape !== null}
      onRecorded={recorded}
      onForget={forget}
    />
  );
  /** The driver's recording, played with the run: on a phone right under the robot it drives. */
  const tapePart = (ownTape ?? level.controller) && (
    <TapeView
      tape={(ownTape ?? level.controller)!}
      own={ownTape !== null}
      result={run.state.kind === 'done' ? run.shown : null}
      time={run.time}
    />
  );
  const hintsPart = (
    <>
      {offeredHints.slice(0, hints).map((hint, index) => (
        <div key={hint} className="learn-hint read-aloud-beside" data-testid="learn-hint">
          <p>
            <strong>{words('level.hintN', { n: index + 1 })}</strong> {hint}
          </p>
          <ReadAloud
            id={`hint-${index + 1}`}
            texts={[`${words('level.hintN', { n: index + 1 })} ${hint}`]}
            label={words('read.hint', { n: index + 1 })}
          />
        </div>
      ))}
      {!oneColumn && offeredHints.length > 0 && (
        <HelpTile
          icon="hint"
          word={
            hints === 0
              ? words('level.hint')
              : words('help.hintCount', { n: hints, of: offeredHints.length })
          }
          name={
            hints < offeredHints.length
              ? words('level.hintCount', {
                  which: hints === 0 ? words('level.hint') : words('level.anotherHint'),
                  n: hints + 1,
                  of: offeredHints.length,
                })
              : words('help.hintsShown')
          }
          tone="hint"
          off={hints >= offeredHints.length}
          onPress={() => setHints((count) => Math.min(count + 1, offeredHints.length))}
          testId="learn-hint-button"
        />
      )}
      {oneColumn && hints < offeredHints.length && (
        <button
          type="button"
          className="button button-small"
          onClick={() => setHints((count) => count + 1)}
          data-testid="learn-hint-button"
        >
          {words('level.hintCount', {
            which: hints === 0 ? words('level.hint') : words('level.anotherHint'),
            n: hints + 1,
            of: offeredHints.length,
          })}
        </button>
      )}
    </>
  );
  /** Asks the child, and never gives the answer (ADR 0039). */
  const coachPart = helped && (
    <Suspense
      fallback={
        <button type="button" className="button button-small coach-ask" disabled>
          <Icon name="think" /> {words('coach.ask')}
        </button>
      }
    >
      <ThinkingHelper
        key={level.id}
        level={level}
        course={course}
        run={run}
        editor={editor}
        passed={passed}
        stepping={stepping !== null}
        onMoment={showMoment}
        folded={oneColumn}
        tile={!oneColumn}
        beside={besideRun}
        reason={mine.reason ?? ''}
        onReason={setReason}
        onTold={tellRun}
        onAskAi={() => askAi.current?.open()}
      />
    </Suspense>
  );
  /** A question to copy to an AI app of the learner's own (2026-12-24). */
  const askPart = (
    <AskYourOwnAi
      // Not the panel's own key above: in one column the two are side by side on the page.
      key={`ask-${level.id}`}
      level={level}
      number={place.number}
      goal={goal ?? shown.goal}
      run={run}
      passed={passed}
      predicted={predicted ? null : failReason}
      programOf={(who) => (who === which && editor.state ? editor.state : programOf(who))}
      told={told?.run === run.state ? told.text : null}
      tile={!oneColumn}
      ref={askAi}
    />
  );
  /** Why a run did not start, or broke. */
  const alertsPart = (
    <>
      {problem && (
        <p className="notice notice-warn" role="alert">
          {problem}
        </p>
      )}
      {run.state.kind === 'error' && (
        <p className="notice notice-error" role="alert">
          {typeof run.state.said === 'string' ? run.state.said : sayPhrase(words, run.state.said)}
        </p>
      )}
    </>
  );
  /** Beside the level's story, so the 3D view keeps its room (as Step by step's values). */
  const reportPart = (
    <>
      {run.shown && navGhost && run.finished && !stepping && (
        <NavReport trace={navGhost} frames={run.shown.frames} testId="learn-nav" />
      )}
      {run.finished && <OutputCut results={[run.shown, ...run.partners]} />}
    </>
  );
  /** How the robot is watched. Below the blocks, a press brings the robot back into the window. */
  const camerasPart = (
    <div className="learn-cameras" role="group" aria-label={words('learn2d.cameras')}>
      {CAMERAS.map(([value, label, picture]) => (
        <button
          key={value}
          type="button"
          className={`button button-small ${tonedClass(picture)}`}
          aria-pressed={camera === value}
          onClick={() => {
            setCamera(value);
            setCameraAsked((asked) => asked + 1);
            showRobot();
          }}
          // In a low window the words give way to the picture, and the title says them.
          title={camera === value ? words('learn2d.cameraAgain') : words(label)}
          data-testid={`learn-camera-${value}`}
        >
          <ButtonPicture name={picture} />
          <span className="button-words">{words(label)}</span>
        </button>
      ))}
      <button
        type="button"
        className={`button button-small learn-ruler-button ${tonedClass('ruler')}`}
        aria-pressed={ruler}
        onClick={() => {
          setRuler((on) => !on);
          setMeasured(null);
          // Measuring is easiest from above.
          if (!ruler) setCamera('above');
          showRobot();
        }}
        title={words('level.measure')}
        data-testid="learn-ruler"
      >
        <ButtonPicture name="ruler" />
        <span className="button-words">{words('level.measure')}</span>
      </button>
      {/* Watching the run: in this row, always there and greyed before a run, so nothing
      appears where Run or another button was when a run ends (review item U1). */}
      <div
        className="learn-playback"
        role="group"
        aria-label={words('learn2d.playback')}
        hidden={guide !== null || stepping !== null}
      >
        <button
          type="button"
          className={`button button-small ${tonedClass('play')}`}
          disabled={!done}
          onClick={
            run.playing
              ? run.skip
              : () => {
                  // The sign shows again at the end, even if it was closed.
                  setBannerClosed(null);
                  run.replay();
                  showRobot();
                }
          }
          // In a low window the words give way to the picture, and the title says them.
          title={
            done ? words(run.playing ? 'level.skip' : 'level.again') : words('learn2d.afterRun')
          }
          data-testid={run.playing ? 'learn-skip' : 'learn-again'}
        >
          <SwapLabel
            shown={run.playing ? 1 : 0}
            labels={[
              <>
                <ButtonPicture name="again" />
                <span className="button-words">{words('level.again')}</span>
              </>,
              <>
                <ButtonPicture name="skip" />
                <span className="button-words">{words('level.skip')}</span>
              </>,
            ]}
          />
        </button>
        <button
          type="button"
          className={`button button-small ${tonedClass('steps')}`}
          // Pause opens Step by step where the playback is (ADR 0028).
          onClick={() => {
            void enterSteps(run.playing ? run.time : null);
            showRobot();
          }}
          disabled={!done || stepLoading || editing}
          title={
            stepLoading
              ? words('level.stepsLoading')
              : done
                ? words('learn2d.stepsTitle')
                : words('learn2d.afterRun')
          }
          aria-busy={stepLoading || undefined}
          data-testid={run.playing ? 'learn-pause' : 'learn-step-by-step'}
        >
          <SwapLabel
            shown={run.playing ? 1 : 0}
            labels={[
              <>
                <ButtonPicture name="steps" />
                <span className="button-words">{words('level.steps')}</span>
              </>,
              <>
                <ButtonPicture name="pause" />
                <span className="button-words">{words('level.pause')}</span>
              </>,
            ]}
          />
        </button>
        <div className="learn-speed" role="group" aria-label={words('learn2d.speeds')}>
          {SPEEDS.map(([value, label]) => (
            <button
              key={value}
              type="button"
              className="button button-small"
              aria-pressed={run.speed === value}
              disabled={!done}
              onClick={() => run.setSpeed(value)}
              title={done ? undefined : words('learn2d.afterRun')}
              data-testid={`learn-speed-${value}`}
            >
              {label}
            </button>
          ))}
        </div>
        <MotorSoundToggle className={`button button-small ${tonedClass('sound')}`} />
      </div>
    </div>
  );
  /** Why a program stopped with an error, and at which block. */
  const stopsPart = stops.map((each) => (
    <WhyStopped
      key={each.who ?? 'robot'}
      kind={each.why?.kind ?? null}
      reason={sayIt(each.reason)}
      tryThis={each.why?.tryThis ?? null}
      at={
        each === stop && stoppedBlock
          ? {
              label: each.who ? words('why.hereRobot', { who: each.who }) : words('why.here'),
              words: stoppedBlock.words,
              onShow: showStopped,
              gone:
                (each.who === null || each.who === which) &&
                editor.blockWords(stoppedBlock.blockId) === null,
            }
          : null
      }
      message={each.message}
      file={each.file}
      line={each.line}
      testId="learn-stopped"
    />
  ));
  /** Where nothing is asked: what came of the run, never whether it is right. */
  const freePart = free && run.shown && verdict && run.finished && !stepping && !stepLoading && (
    <>
      {stopsPart}
      {free.done(
        run.shown,
        [...otherEnds(verdict.endedSaid, stops, run.trials.length), ...verdict.notesSaid].map(
          sayIt,
        ),
      )}
    </>
  );
  /** What the run was, and on a pass the way to the next level. On a phone it is under Run: over the
   * robot it pushed the robot and Run down as it came, and pulled them up at the next Run. */
  const resultPart = free ? (
    freePart
  ) : (
    <>
      {shown.ai && judging.outcome && verdict && !stepping && !stepLoading && (
        <JudgeResult
          outcome={judging.outcome}
          goals={verdict.goals.map((each) => ({ ok: each.ok, words: sayIt(each.said) }))}
          stars={verdict.stars}
          ai={shown.ai}
          next={{ href: place.next.href, label: <PlaceLabel link={place.next} /> }}
        />
      )}
      {verdict && run.finished && !stepping && !stepLoading && !asking && !judging.outcome && (
        <div
          className={`learn-result ${passed ? 'learn-result-pass' : 'learn-result-fail'}`}
          data-testid="learn-result"
          data-result={passed ? 'pass' : 'fail'}
          role="status"
        >
          <div className="learn-result-head read-aloud-beside">
            <p className="learn-result-title">
              {passed ? (
                <>
                  {words('level.success')} <Stars count={verdict.stars} label="run" />
                </>
              ) : (
                words('result.tryAgain')
              )}
            </p>
            <ReadAloud id="result" texts={resultTexts} label={words('read.result')} />
          </div>
          {passed ? (
            <>
              <p>{blocksLine}</p>
              {scoreLine && <p data-testid="learn-score">{scoreLine}</p>}
              {timeLine && <p data-testid="learn-time">{timeLine}</p>}
              {shown.ai && <AiWhy ai={shown.ai} />}
              <Link
                href={place.next.href}
                className="button button-primary"
                data-testid="learn-next"
              >
                <PlaceLabel link={place.next} />
              </Link>
            </>
          ) : (
            <>
              {scoreLine && <p data-testid="learn-score">{scoreLine}</p>}
              {stopsPart}
              <ul>
                {missed.map((each) => (
                  <li key={each.key} data-testid={each.testId}>
                    {each.line}
                  </li>
                ))}
              </ul>
              <p className="field-hint">{words('result.changeAndRun')}</p>
            </>
          )}
        </div>
      )}
    </>
  );
  // Two at this computer (ADR 0060): whose turn it is, over the goal; on a phone, over the blocks.
  const pairPart = <PairStrip level={level.id} ready={blocksCame} />;
  /** What is done with the program besides running it: on a phone, one row under the blocks. */
  const programButtons = (
    <>
      <button
        type="button"
        className={`button ${tonedClass('python')}`}
        aria-pressed={showPython}
        onClick={() => setShowPython((was) => !was)}
        title={words('level.python')}
        data-testid="learn-python"
      >
        <ButtonPicture name="python" />
        <span className="button-words">{words('level.python')}</span>
      </button>
      <button
        type="button"
        className={`button ${tonedClass('robot')}`}
        disabled={!robot || !editor.program || editing || asking}
        onClick={toRealRobot}
        title={answerFirst ?? words('learn2d.realRobotTitle')}
        data-testid="learn-real-robot"
      >
        <ButtonPicture name="robot" />
        <span className="button-words">{words('level.realRobot')}</span>
      </button>
      {/* In Thai, the blocks start in English; this shows them in Thai (2026-12-14). */}
      {!oneColumn && <BlockWordsButton />}
      {actions?.(editor.state, ownTape)}
      {/* At the far end, away from Run (review item U1). Its notice offers Undo. */}
      <button
        type="button"
        className={`button learn-start-over ${tonedClass('fresh')}`}
        disabled={editing || asking}
        onClick={() => {
          editor.startOver(partner && which === 'B' ? partnerStart! : undefined);
          judging.askAgain();
          run.reset();
        }}
        title={answerFirst ?? words('learn2d.startOverTitle')}
        data-testid="learn-start-over"
      >
        <ButtonPicture name="fresh" />
        <span className="button-words">{words('level.startOver')}</span>
      </button>
    </>
  );
  const changePart = (
    <>
      {editor.change && (
        <div
          className="notice notice-ok learn-change"
          role="status"
          data-testid="learn-change"
          data-change={editor.change.kind}
        >
          <span>
            {editor.change.kind === 'startOver'
              ? words('learn2d.startedOver')
              : editor.change.message.replace(
                  'Your blocks now match the Python.',
                  words('learn2d.pythonMatched'),
                )}
          </span>
          <button
            type="button"
            className="button button-small"
            onClick={() => {
              // Start over undone before the AI's program was judged again.
              if (asking) {
                run.reset();
                judging.stopAsking();
              }
              editor.undoChange();
            }}
            data-testid="learn-change-undo"
          >
            {words('learn2d.undo')}
          </button>
          <button
            type="button"
            className="button button-small"
            onClick={editor.dismissChange}
            data-testid="learn-change-ok"
          >
            {words('learn2d.ok')}
          </button>
        </div>
      )}
      {handOver && (
        <p className="notice notice-error" role="alert">
          {handOver}
        </p>
      )}
    </>
  );

  return (
    <main className="learn-level" data-testid="learn-level" data-level={level.id}>
      {hasProgram(level) && <SkipToBlocks />}
      <header className="studio-bar">
        <StudioBrand current="learn" heading={false} ahead={ahead} />
        <div className="studio-actions">
          <PageGuide id="learn" as="bar" />
          <Link
            href={place.back.href}
            className="button button-small"
            prefetch={ahead ? null : false}
            data-testid="learn-map-link"
          >
            <PlaceLabel link={place.back} />
          </Link>
        </div>
        <LanguageMenu />
      </header>

      <div
        className={`learn-body${guide ? ' learn-body-guide' : ''}${shown.ai ? ' learn-body-judge' : ''}`}
        data-columns={oneColumn ? 1 : 2}
      >
        <section className="learn-brief" aria-labelledby="learn-title" ref={briefRef}>
          <p className="learn-unit">
            {place.line}
            {!free && (
              <>
                {' '}
                · <span className="learn-kind">{words(KIND_WORDS[level.kind])}</span>
              </>
            )}
          </p>
          <div className="learn-title-row">
            <h1 id="learn-title">
              {place.number && <span className="learn-number">{place.number}</span>} {shown.title}
              {mine.passed && <Stars count={mine.stars} label="best" />}
            </h1>
            <LearningNow />
          </div>
          {(!oneColumn || guide) && pairPart}
          {note}
          {shown.story.trim() && <p className="learn-story">{shown.story}</p>}
          {free ? (
            free.brief
          ) : (
            <div className="learn-goal read-aloud-beside" data-testid="learn-goal" ref={goalRef}>
              <p>
                <strong>{words('level.goal')}</strong> {goal ?? shown.goal}
              </p>
              <ReadAloud
                id="goal"
                texts={[`${words('level.goal')} ${goal ?? shown.goal}`]}
                label={words('read.goal')}
              />
            </div>
          )}
          {/* What a run was, first: what comes after it can wait until it is read. */}
          {!oneColumn && (
            <>
              {alertsPart}
              {resultPart}
              {reportPart}
            </>
          )}
          {shown.ai && <AiRequest ai={shown.ai} />}
          {!oneColumn && recordPart}
          {!oneColumn && tapePart}

          {level.prediction && (
            <fieldset className="learn-predict" data-testid="learn-predict">
              <legend>{shown.question}</legend>
              {level.prediction.choices.map((zone) => (
                <button
                  key={zone}
                  type="button"
                  className="button learn-choice"
                  aria-pressed={choice === zone}
                  onClick={() => setChoice(zone)}
                  data-testid={`learn-choice-${zone}`}
                >
                  {zoneLabel(zone)}
                </button>
              ))}
            </fieldset>
          )}

          {guide && (
            <ol className="learn-steps" data-testid="learn-steps">
              {guide.map((step, index) => (
                <li key={step.text}>
                  <label>
                    <input
                      type="checkbox"
                      checked={ticked.has(index)}
                      onChange={(event) =>
                        setTicked((was) => {
                          const next = new Set(was);
                          if (event.target.checked) next.add(index);
                          else next.delete(index);
                          return next;
                        })
                      }
                      data-testid={`learn-step-${index}`}
                    />
                    <span>{shown.step(index, step.text)}</span>
                  </label>
                  {step.link &&
                    (videoAt(step.link.href) ? (
                      // One of MatPilot's own videos, in a made guide (ADR 0034 D5).
                      <GuideVideoLink video={videoAt(step.link.href)!} />
                    ) : (
                      <a
                        href={step.link.href}
                        className="learn-step-link"
                        {...(step.link.href.startsWith('http') || step.link.href.endsWith('.pdf')
                          ? { target: '_blank', rel: 'noopener' }
                          : {})}
                      >
                        {pageWords(step.link)}
                      </a>
                    ))}
                </li>
              ))}
            </ol>
          )}
          {guideDone && (
            <div
              className="learn-result learn-result-pass"
              data-testid="learn-result"
              data-result="pass"
              role="status"
            >
              <p className="learn-result-title">
                {words('learn2d.allDone')} <Stars count={3} label="guide" />
              </p>
              <Link
                href={place.next.href}
                className="button button-primary"
                data-testid="learn-next"
              >
                <PlaceLabel link={place.next} />
              </Link>
            </div>
          )}

          {!oneColumn && !free && (
            <div
              className="learn-help"
              role="group"
              aria-label={words('help.title')}
              onClick={(event) => {
                const tile = (event.target as Element).closest<HTMLElement>('.help-tile');
                const what = tile && HELP_SHOWS[tile.dataset.testid ?? ''];
                if (what) setHelpShown({ what });
              }}
            >
              <p className="learn-help-title">{words('help.title')}</p>
              {watchPart}
              {hintsPart}
              {coachPart}
              {askPart}
            </div>
          )}
          {stepping && (
            <StepValues
              values={stepRows(stepping, shownRobot, words)}
              className="learn-step-values-side"
              heading
            />
          )}
          {!oneColumn && realMatPart}
          {!oneColumn && footer}
        </section>

        <section className="learn-stage" aria-label={words('learn2d.stage')} ref={stageRef}>
          {run.trials.length > 1 && (
            <div className="learn-trials" role="group" aria-label={words('learn2d.versions')}>
              {run.trials.map((trial, index) => {
                const verdict = run.state.kind === 'done' ? run.state.runs[index]?.verdict : null;
                return (
                  <button
                    key={trial.label}
                    type="button"
                    className="button button-small"
                    aria-pressed={run.shownTrial === index}
                    onClick={() => run.showTrial(index)}
                    data-testid={`learn-trial-${index}`}
                  >
                    {shown.version(index, trial.label)}{' '}
                    {/* The mark's place is kept before a run, so nothing moves when it comes. */}
                    <span className={verdict ? undefined : 'learn-trial-mark-off'}>
                      {verdict ? (verdict.passed ? '✓' : '✗') : '✓'}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
          {course.status === 'error' ? (
            <p className="notice notice-error" role="alert">
              {words('learn.robotFailed', { error: course.message })}
            </p>
          ) : robot && run.shown ? (
            <MatRun3d
              result={run.shown}
              mat={run.mat}
              learn={run.view3d}
              cameraView={camera}
              cameraAsked={cameraAsked}
              onMeasure={ruler ? setMeasured : null}
              {...(partner ? { partners: run.partners } : {})}
              robot={robot}
              picture={run.picture}
              time={run.time}
              visited={visited}
              stepping={stepping !== null && stepping.index < stepping.order.length}
              waiting={!blocksCame}
              tags={tags}
              onDrawn={run.onDrawn}
              {...(place.picture ? { first: place.picture } : {})}
              overlay={
                !free &&
                verdict &&
                done &&
                run.finished &&
                !stepping &&
                !stepLoading &&
                (!asking || judging.outcome) &&
                bannerClosed !== done && (
                  <ResultBanner
                    passed={judging.outcome ? judgedRight(judging.outcome) : passed}
                    stars={passed ? verdict.stars : null}
                    title={judging.outcome ? words(JUDGED[judging.outcome].title) : undefined}
                    hint={
                      judging.outcome
                        ? words(JUDGED[judging.outcome].short)
                        : passed
                          ? place.unproved
                            ? words(
                                place.provedNow ? 'result.bannerProved' : 'result.bannerUnproved',
                              )
                            : verdict.stars === 3
                              ? words(level.par ? 'result.bannerPar' : 'result.bannerFewest')
                              : words('result.bannerFewer', { best: level.best })
                          : signReason(stops, failReason ?? words('result.changeAndRun'))
                    }
                    onClose={() => setBannerClosed(done)}
                  />
                )
              }
            />
          ) : place.picture ? (
            <div className="mat-view mat-view-3d" data-testid="learn-first-picture">
              <FirstPicture src={place.picture} />
              <p className="mat-3d-note">{words('learn2d.loadingRobot')}</p>
            </div>
          ) : (
            <p className="learn-loading">{words('learn2d.loadingRobot')}</p>
          )}
          {cleaning && (
            <p className="learn-clean" data-testid="learn-clean">
              {words('level.cleanTiles', {
                n: cleanCount(cleaning, runTime),
                total: cleaning.tiles.length,
              })}
            </p>
          )}
          {/* Each part of "at the same time", and the program with its "when" blocks (ADR 0025);
              step by step, the run marked for it and its steps (ADR 0028, 18e). Not while Run waits
              for an answer: with those words too, hardly any of the 3D view was left. */}
          {run.shown && !waiting && (
            <RunTimeline
              result={stepping?.robots[shownRobot]!.result ?? run.shown}
              time={run.time}
              steps={stepping?.robots[shownRobot]!.steps ?? null}
            />
          )}

          {free ? (
            <div className="draw-tools">
              {!oneColumn && camerasPart}
              {free.tools}
            </div>
          ) : (
            !oneColumn && camerasPart
          )}
          {ruler && (
            <p className="learn-measure" data-testid="learn-measure" aria-live="polite">
              {measureWords(measured, words, (label) =>
                label === 'the robot’s middle'
                  ? words('measure.robotMiddle')
                  : (labelTexts?.[label] ?? label),
              )}
            </p>
          )}
          {stepping && stepSays && (
            <StepBar
              index={stepping.index}
              total={stepping.order.length + 1}
              timeMs={stepping.order[stepping.index]?.timeMs ?? stepsEnd}
              words={stepSays.words}
              also={stepSays.also}
              ending={stepSays.ending}
              cut={stepping.cut}
              values={stepRows(stepping, shownRobot, words)}
              onGo={goToStep}
              onEnd={() => goToStep(stepping.order.length)}
              onDone={leaveSteps}
              extra={
                <button
                  type="button"
                  className={`button ${tonedClass('python')}`}
                  aria-pressed={showPython}
                  onClick={() => setShowPython((was) => !was)}
                >
                  <ButtonPicture name="python" />
                  {words('level.python')}
                </button>
              }
            />
          )}
          <div className="learn-controls" hidden={guide !== null || stepping !== null}>
            {/* Run, or Stop while a run is being worked out (review item U8), in one place that
                keeps its size: Running… at first, so a double click on Run never stops the run,
                and after Stop Run waits a moment, so a double click on Stop never runs it again. */}
            <button
              id={RUN_ID}
              type="button"
              className={`button learn-run solid ${run.stoppable ? 'button-stop' : 'button-primary button-go'}`}
              disabled={
                run.stoppable
                  ? false
                  : !robot ||
                    !editor.program ||
                    run.state.kind === 'running' ||
                    preparing ||
                    run.settling ||
                    editing ||
                    waiting
              }
              title={
                run.stoppable
                  ? words('learn2d.stopTitle')
                  : editing
                    ? words('learn2d.editingFirst')
                    : waiting
                      ? words('judge.answerFirst')
                      : undefined
              }
              onClick={run.stoppable ? run.stop : () => void start()}
              data-testid="learn-run"
              data-stop={run.stoppable ? 'true' : undefined}
            >
              <SwapLabel
                shown={run.stoppable ? 2 : run.state.kind === 'running' || preparing ? 1 : 0}
                labels={[
                  <>
                    <ButtonPicture name="run" />
                    {words('level.run')}
                  </>,
                  words('level.running'),
                  <>
                    <ButtonPicture name="stop" />
                    {words('blocks.stop')}
                  </>,
                ]}
              />
            </button>
            {/* The robot back where it starts, and the blocks as they are: before, only
                reloading the page did this (the maintainer, 2026-12-08). Always there, so it
                can be found before a run; it works once a run has moved the robot. */}
            <button
              type="button"
              className={`button ${tonedClass('start')}`}
              disabled={run.state.kind !== 'done'}
              onClick={() => {
                judging.goOn();
                run.reset();
              }}
              title={
                run.state.kind === 'done'
                  ? words('learn2d.toStartDone')
                  : words('learn2d.toStartIdle')
              }
              data-testid="learn-robot-to-start"
            >
              <ButtonPicture name="toStart" />
              <span className="button-words">{words('level.toStart')}</span>
            </button>
            {!oneColumn && programButtons}
          </div>
          {waiting && <AnswerFirst />}
          {helped && <div ref={setBesideRun} className="coach-beside" />}
          {oneColumn && alertsPart}
          {run.state.kind === 'stopped' && (
            <p
              className="notice notice-warn learn-stopped"
              role="status"
              data-testid="learn-stopped"
            >
              {words('learn2d.stopped')}
            </p>
          )}
          {!oneColumn && changePart}
          {stepProblem && (
            <p className="notice notice-warn" role="alert" data-testid="learn-step-problem">
              {stepProblem}
            </p>
          )}
        </section>
        {oneColumn && resultPart}
        {oneColumn && watchUnderRun && watchPart}
        {oneColumn && tapePart}
        {oneColumn && !guide && pairPart}

        <section
          className={`learn-blocks${showPython ? ' learn-blocks-python' : ''}${partner ? ' learn-blocks-team' : ''}`}
          aria-label={words('learn2d.program')}
          hidden={guide !== null}
        >
          {partner && (
            <div className="learn-team-switch" role="group" aria-label={words('learn2d.whose')}>
              {(['A', 'B'] as const).map((who) => (
                <button
                  key={who}
                  type="button"
                  className={`button button-small learn-team-${who.toLowerCase()}`}
                  aria-pressed={which === who}
                  // The robot whose step is being looked at, step by step.
                  data-now={'AB'[stepping?.order[stepping.index]?.robot ?? -1] === who || undefined}
                  disabled={editing}
                  onClick={() => switchTo(who)}
                  data-testid={`learn-robot-${who}`}
                >
                  {words('learn2d.robotWho', { who })}
                </button>
              ))}
              <span className="learn-team-note">{words('learn2d.teamNote')}</span>
            </div>
          )}
          <div ref={host} className="learn-workspace" data-testid="learn-workspace" />
          {editor.status === 'ready' && (
            <HistoryButtons
              className="learn-history"
              canUndo={editor.history.canUndo}
              canRedo={editor.history.canRedo}
              onUndo={editor.undo}
              onRedo={editor.redo}
              disabled={editing || run.state.kind === 'running' || stepping !== null || asking}
            />
          )}
          {showPython && (
            <div className="learn-python" ref={pythonRef} data-testid="learn-python-view">
              <div className="learn-python-head">
                <p className="field-hint">
                  {editing
                    ? words('learn2d.pythonEditing')
                    : partner
                      ? words('learn2d.pythonTeam', { who: which })
                      : words('learn2d.pythonMine')}
                </p>
                {editing ? (
                  <div className="button-row">
                    <button
                      type="button"
                      className="button button-small button-primary"
                      onClick={pythonEditing.update}
                      disabled={pythonEditing.updating}
                      data-testid="python-update"
                    >
                      {pythonEditing.updating ? words('learn2d.updating') : words('learn2d.update')}
                    </button>
                    <button
                      type="button"
                      className="button button-small"
                      onClick={pythonEditing.cancel}
                      disabled={pythonEditing.updating}
                      data-testid="python-cancel"
                    >
                      {words('learn2d.cancel')}
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    className="button button-small"
                    onClick={() => {
                      editor.dismissChange();
                      pythonEditing.start();
                    }}
                    disabled={
                      editor.status !== 'ready' ||
                      run.state.kind === 'running' ||
                      stepping !== null ||
                      asking
                    }
                    title={answerFirst ?? words('learn2d.editTitle')}
                    data-testid="python-edit"
                  >
                    <Icon name="pencil" /> {words('learn2d.edit')}
                  </button>
                )}
              </div>
              {editing ? (
                <PythonEditPane
                  host={pythonEditing.host}
                  problems={pythonEditing.problems}
                  checking={pythonEditing.checking}
                  lockedHint={pythonEditing.lockedHint}
                  onReveal={pythonEditing.reveal}
                  help={
                    <Say
                      k="learn2d.pythonHelp"
                      slots={{ update: <strong>{words('learn2d.update')}</strong> }}
                    />
                  }
                />
              ) : (
                <BlockCode
                  link={stepping ? null : editor.link}
                  program={editor.program}
                  file="main.py"
                  code={editor.program?.code ?? ''}
                  errorLine={null}
                  mark={
                    stepping?.order[stepping.index]?.robot === shownRobot
                      ? {
                          line: stepping.robots[shownRobot]!.steps[stepOwn]!.line,
                          at: stepping.index,
                        }
                      : null
                  }
                  label={words('learn2d.pythonLabel')}
                />
              )}
            </div>
          )}

          {editor.status === 'loading' && (
            <div className="learn-loading">
              <BlocksComing />
              <p>{words('learn2d.loadingBlocks')}</p>
            </div>
          )}
          {editor.status === 'failed' && (
            <p className="notice notice-error" role="alert">
              {words('learn2d.blocksFailed')}
            </p>
          )}
        </section>
        {level.aiAnswer && (
          <JudgeQuestion
            answer={level.aiAnswer}
            judging={judging}
            disabled={editor.status !== 'ready' || run.state.kind === 'running' || run.playing}
          />
        )}
        {/* Under the blocks; its conversation, once open, stands under the robot (globals.css). */}
        {oneColumn && coachPart && <div className="learn-coach">{coachPart}</div>}
        {oneColumn && (
          <div className="learn-under" data-testid="learn-under">
            <div className="learn-controls" hidden={guide !== null || stepping !== null}>
              <BlockWordsButton />
              {programButtons}
            </div>
            {changePart}
            {camerasPart}
            {!free && <div className="learn-hints">{hintsPart}</div>}
            {!watchUnderRun && watchPart}
            {reportPart}
            {realMatPart}
            {recordPart}
            {!free && askPart}
            {footer}
          </div>
        )}
      </div>
    </main>
  );
}

/**
 * The level's mat for the real robot (ADR 0022): what to lay out and where, in millimetres from
 * the mat's bottom-left corner, and its picture to print at its real size. For the version of the
 * mat shown.
 */
function RealMat({
  level,
  trial,
  name,
}: {
  level: Level;
  trial: Trial | null;
  /** The version's name in the language shown. */
  name: (label: string) => string;
}) {
  const { locale, words } = useLocale();
  const labelTexts = useLabelTexts();
  const download = useMatDownload();
  const [failed, setFailed] = useState(false);
  const scene = trial?.scene ?? level.scene;
  const start = trial?.start ?? level.start;
  // The mat's things by their names in the language shown (a made level's stay as written).
  const sheet = matSheet(scene, start, {
    ...plainNamer(locale),
    label: (english) => labelTexts?.[english] ?? english,
  });
  const version = trial && levelTrials(level).length > 1 ? ` (${name(trial.label)})` : '';
  const card = findCard(level.id);
  return (
    <details className="learn-real-mat" data-testid="learn-real-mat">
      <summary>
        <Icon name="toolbox" /> {words('level.setUp')}
        {version}
      </summary>
      <p className="field-hint">{words('learn2d.sheet.how')}</p>
      <p>
        <strong>{words('learn2d.sheet.theMat')}</strong>{' '}
        {words('learn2d.sheet.end', { text: sheet.mat })}
      </p>
      <ul>
        {sheet.items.map((item, index) => (
          <li key={index}>
            <strong>{item.what}:</strong>{' '}
            {words('learn2d.sheet.item', { looks: item.looks, place: item.place })}
          </li>
        ))}
      </ul>
      <p>
        <strong>{words('learn2d.sheet.theRobot')}</strong>{' '}
        {words('learn2d.sheet.end', { text: sheet.robot })}
      </p>
      {/* The guide builds the claw robot; the robots with one sensor more have a step it lacks. */}
      {(level.robot ?? 'claw') === 'claw' && <BuildingGuide />}
      {(card?.colour || (level.robot ?? 'claw') === 'claw') && <ColourSensorsChoice card={card} />}
      <button
        type="button"
        className="button button-small"
        onClick={async () =>
          setFailed(
            !(await download(
              scene,
              `matpilot-${level.id}${trial ? `-${trialSlug(trial)}` : ''}.png`,
            )),
          )
        }
        data-testid="learn-mat-download"
      >
        {words('learn2d.sheet.download')}
      </button>
      <p className="field-hint">{words('learn2d.sheet.prints', { size: sheet.size })}</p>
      {failed && (
        <p className="notice notice-error" role="alert">
          {words('learn2d.sheet.failed')}
        </p>
      )}
    </details>
  );
}

const trialSlug = (trial: Trial) =>
  trial.label
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

/**
 * Success or Try again over the robot as a run's playback ends (the maintainer's ask of
 * 2026-12-09): big, in green or orange, with a short hint under it. The verdict's full words stay
 * beside the level's story, where a screen reader hears them.
 */
function ResultBanner({
  passed,
  stars,
  title,
  hint,
  onClose,
}: {
  passed: boolean;
  /** The stars earned, or `null` for none to show. */
  stars: number | null;
  /** In place of Success or Try again: who was right about an AI's answer. */
  title?: string;
  /** `null` when it is all said under the goal. */
  hint: string | null;
  onClose: () => void;
}) {
  const words = useWords();
  const sign = title ?? words(passed ? 'level.success' : 'level.tryAgain');
  return (
    <div
      className={`learn-banner ${passed ? 'learn-banner-pass' : 'learn-banner-fail'}`}
      data-testid="learn-banner"
      data-result={passed ? 'pass' : 'fail'}
    >
      <p className="learn-banner-title" aria-hidden="true">
        {sign} {stars !== null && <Stars count={stars} label="run" />}
      </p>
      {hint !== null && (
        <p className="learn-banner-hint" aria-hidden="true">
          {hint}
        </p>
      )}
      <button
        type="button"
        className="learn-banner-close"
        onClick={onClose}
        title={words('cert.close')}
        data-testid="learn-banner-close"
      >
        <span aria-hidden="true">×</span>
        <span className="visually-hidden">{words('level.closeSign', { sign })}</span>
      </button>
    </div>
  );
}
