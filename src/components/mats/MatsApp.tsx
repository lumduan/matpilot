'use client';

import Link from 'next/link';
import { ButtonPicture, tonedClass } from '@/components/ButtonPicture';
import { useRouter } from 'next/navigation';
import { useMemo, useRef, useState } from 'react';
import { GitHubSettingsDialog } from '@/components/blocks/GitHubSettingsDialog';
import { FileLoadDialog } from '@/components/files/FileLoadDialog';
import { FileSaveDialog } from '@/components/files/FileSaveDialog';
import { PageGuide } from '@/components/PageGuide';
import { NumberField } from '@/components/robots/NumberField';
import { Icon } from '@/components/Icon';
import { Say } from '@/components/Say';
import { StudioBrand } from '@/components/StudioNav';
import { StartCard, StartCards } from '@/components/start/StartCards';
import { useGitHub } from '@/hooks/useGitHub';
import { useWords } from '@/hooks/useLocale';
import { useSaid } from '@/hooks/useSaid';
import type { WordKey } from '@/lib/i18n/words';
import { useMatRun } from '@/hooks/useMatRun';
import { useMotorSound } from '@/hooks/useMotorSound';
import { forgetMatPath, useMatPath } from '@/hooks/useMatPath';
import { usePathPlan } from '@/hooks/usePathPlan';
import { useMats, type MatDraft } from '@/hooks/useMats';
import { useSendToBlocks } from '@/hooks/useIncomingBlocks';
import { useStoredState } from '@/hooks/useStoredState';
import { useTryOnScreen } from '@/hooks/useTryOnScreen';
import { MAT_FILES } from '@/lib/github/files';
import { useRobots } from '@/hooks/useRobots';
import {
  AREA_KINDS,
  DEFAULT_MAT_NAME,
  MAT_NAME_MAX_LENGTH,
  MatError,
  SOLID_HEIGHT_MM,
  SOLID_MASS_G,
  SOLID_SHAPES,
  areaSolid,
  cleanMatName,
  newAreaId,
  type AreaKind,
  type AreaSolid,
  type Mat,
  type MatArea,
  type MatPlacement,
} from '@/lib/mats/mat';
import { newLineId, pickLine, withReading, type MatLine } from '@/lib/mats/lines';
import {
  MAX_PATH_ITEMS,
  NEW_ITEMS,
  downSensors,
  pathProgram,
  followItem,
  lineUpItem,
  toLineItem,
  type NewItemKind,
} from '@/lib/mats/path';
import { matPixels } from '@/lib/mats/picture';
import { insertItem, moveItem, removeItem, updateItem } from '@/lib/mats/path-edit';
import {
  areaPolygon,
  matPolygon,
  normalHeading,
  poseInArea,
  poseInMiddle,
  robotInside,
} from '@/lib/mats/pose';
import { robotProblems } from '@/lib/robots/profile';
import { RULES_PROFILES } from '@/lib/robots/rules';
import { HubFaces } from '@/components/HubFace';
import { AddMatDialog } from './AddMatDialog';
import { MatRunPanel, PATH_RUN_NAME, PlaybackBar, RunSummary } from './MatRunPanel';
import { MatLines } from './MatLines';
import { MatRun3d } from './MatRun3d';
import { MatView, type MatTool, type PlanView } from './MatView';
import { navTrace } from '@/lib/sim/nav-trace';
import { MeasureLineDialog } from './MeasureLineDialog';
import { PathBar } from './PathBar';
import { PathPanel } from './PathPanel';
import { LanguageMenu } from '@/components/LanguageMenu';

const TOOLS: readonly {
  readonly value: Exclude<MatTool, 'path'>;
  readonly label: WordKey;
  readonly hint: WordKey;
}[] = [
  { value: 'move', label: 'mats.tool.move', hint: 'mats.tool.moveHint' },
  { value: 'ruler', label: 'mats.tool.ruler', hint: 'mats.tool.rulerHint' },
  { value: 'area', label: 'mats.tool.area', hint: 'mats.tool.areaHint' },
];

/** The side panel's tabs: the mat and its robot, the path, a program's run. */
type SideTab = 'mat' | 'path' | 'run';
const SIDE_TABS: readonly { readonly value: SideTab; readonly label: WordKey }[] = [
  { value: 'mat', label: 'mats.tab.mat' },
  { value: 'path', label: 'mats.tab.path' },
  { value: 'run', label: 'mats.tab.run' },
];
const SIDE_TAB_KEY = 'matpilot.mats.side.v1';
const SIDE_TAB_VALUES = SIDE_TABS.map((each) => each.value);

const round = (value: number) => Math.round(value * 10) / 10;

/**
 * The Mats page (ADR 0016, step 7b): add a mat from a PDF or a picture at real size, mark its
 * areas, and place a robot from the Robots page on it, to see whether it fits and how far things
 * are. Running a program on the mat is the next step (7c).
 */
export function MatsApp() {
  const words = useWords();
  const sayIt = useSaid();
  /** A thrown error's words, in the language shown when it is a mat's own (MatError). */
  const errorText = (reason: unknown) =>
    reason instanceof MatError
      ? sayIt(reason.said)
      : reason instanceof Error
        ? reason.message
        : String(reason);
  const router = useRouter();
  const mats = useMats();
  const library = useRobots();
  const [draft, setDraft] = useState<MatDraft | null>(null);
  const [notice, setNotice] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);
  const [tool, setTool] = useState<Exclude<MatTool, 'path'>>('move');
  const [sideTab, setSideTab] = useStoredState<SideTab>(SIDE_TAB_KEY, 'mat', SIDE_TAB_VALUES);
  const [selectedArea, setSelectedArea] = useState<string | null>(null);
  const [dragging, setDragging] = useState<MatPlacement | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const addInput = useRef<HTMLInputElement>(null);
  const github = useGitHub();
  const [dialog, setDialog] = useState<{
    readonly name: 'save' | 'load' | 'github';
    readonly back: 'save' | 'load' | null;
  } | null>(null);
  const setUpGitHub = () =>
    setDialog((current) => ({
      name: 'github',
      back: current && current.name !== 'github' ? current.name : null,
    }));
  const closeDialog = () =>
    setDialog((current) =>
      current?.name === 'github' && current.back ? { name: current.back, back: null } : null,
    );

  const mat = mats.open;
  const usable = library.robots.filter((robot) => robotProblems(robot).length === 0);
  const robot = mat?.placement?.robotId
    ? (usable.find((each) => each.id === mat.placement!.robotId) ?? null)
    : null;
  const placement = dragging ?? mat?.placement ?? null;
  const rulesForRun = RULES_PROFILES.find((each) => each.id === mat?.rulesId) ?? null;
  const run = useMatRun(mat, robot, robot ? placement : null, rulesForRun, mats.picture);
  // The robot's motors heard as the run plays (src/lib/sound/).
  const soundRuns = useMemo(
    () => (run.state.kind === 'done' ? [run.state.result] : null),
    [run.state],
  );
  useMotorSound(soundRuns, run.time, run.playing);
  /** The run shown in 3D (ADR 0020, step 13b), while a run is there to show. */
  const [view3d, setView3d] = useState(false);
  const show3d = view3d && run.state.kind === 'done' && robot !== null;
  // Where the robot thought it was, when its program keeps track (ADR 0027, D5).
  const doneResult = run.state.kind === 'done' ? run.state.result : null;
  const navGhost = useMemo(() => (doneResult ? navTrace(doneResult.events) : null), [doneResult]);
  // While a run is shown, the robot stands where the run has it.
  const shown =
    run.pose && run.state.kind === 'done' ? { robotId: robot?.id ?? null, ...run.pose } : placement;
  const rules = RULES_PROFILES.find((each) => each.id === mat?.rulesId) ?? null;
  const start = mat?.areas.find((area) => area.kind === 'start') ?? null;
  // The Path tab's moves on this mat, from where the robot stands.
  const path = useMatPath(mat?.id ?? null);
  const [clickBackward, setClickBackward] = useState(false);
  const [sendFailed, setSendFailed] = useState(false);
  const sendToBlocks = useSendToBlocks();
  // Lines on the mat (ADR 0021): picking one, measuring it, and what "To a line" sees.
  const [picking, setPicking] = useState(false);
  const [pickMessage, setPickMessage] = useState<string | null>(null);
  const [measuring, setMeasuring] = useState<MatLine | null>(null);
  const sensorPorts = robot ? [...downSensors(robot).keys()] : [];
  const needPixels =
    picking ||
    path.items.some(
      (item) =>
        item.kind === 'toLine' ||
        item.kind === 'follow' ||
        item.kind === 'followBetween' ||
        item.kind === 'lineUp',
    );
  const widthMm = mat?.widthMm ?? 0;
  const heightMm = mat?.heightMm ?? 0;
  const pixels = useMemo(
    () => (needPixels && mats.picture ? matPixels(mats.picture, widthMm, heightMm) : null),
    [needPixels, mats.picture, widthMm, heightMm],
  );
  const toLineWhy = !robot
    ? null
    : sensorPorts.length === 0
      ? words('mats.why.toLine')
      : !mats.picture
        ? words('mats.why.picture')
        : null;
  const lineUpWhy =
    toLineWhy ?? (robot && sensorPorts.length < 2 ? words('mats.why.lineUp') : null);
  const newItem = (kind: NewItemKind) =>
    kind === 'toLine'
      ? toLineItem(robot)
      : kind === 'follow'
        ? followItem(robot)
        : kind === 'lineUp'
          ? lineUpItem(robot)
          : NEW_ITEMS[kind];
  const wallWhy = mat && !mat.walls ? words('mats.why.wall') : null;
  const { plan, spread, spreadFresh } = usePathPlan({
    robot,
    mat,
    placement,
    items: path.draft.items,
    pixels,
    showSpread: sideTab === 'path',
  });
  const editPath = (next: Parameters<typeof path.change>[0]) => {
    path.change(next);
    setSendFailed(false);
  };
  const selectedIndex = path.draft.items.findIndex((each) => each.id === path.draft.selected);
  const current = selectedIndex === -1 ? null : path.draft.items[selectedIndex]!;
  /** Where the robot is before move `index`. */
  const poseBefore = (index: number) =>
    index > 0 ? plan?.items[index - 1]?.pose : (placement ?? undefined);
  const planView: PlanView | null =
    plan && robot && sideTab === 'path'
      ? {
          segments: plan.segments,
          marks: path.draft.items.flatMap((each, index): PlanView['marks'][number][] => {
            const mark = {
              id: each.id,
              label: String(index + 1),
              selected: each.id === path.draft.selected,
            };
            const pose = plan.items[index]!.pose;
            switch (each.item.kind) {
              case 'point':
                return [{ ...mark, kind: 'point', xMm: each.item.xMm, yMm: each.item.yMm }];
              case 'straight':
              case 'toLine':
              case 'follow':
              case 'wall':
              case 'lineUp':
              case 'followBetween':
                return [{ ...mark, kind: 'end', xMm: pose.xMm, yMm: pose.yMm }];
              case 'turn': {
                const degrees = each.item.degrees;
                const label = `${degrees < 0 ? '↺' : '↻'} ${Math.abs(degrees)}°`;
                return [{ ...mark, kind: 'badge', label, xMm: pose.xMm, yMm: pose.yMm }];
              }
              case 'wait':
                return [
                  {
                    ...mark,
                    kind: 'badge',
                    label: words('path.waitS', { n: each.item.seconds }),
                    xMm: pose.xMm,
                    yMm: pose.yMm,
                  },
                ];
              case 'speed':
                return [
                  {
                    ...mark,
                    kind: 'badge',
                    label: words('path.speedBadge', { n: each.item.percent }),
                    xMm: pose.xMm,
                    yMm: pose.yMm,
                  },
                ];
            }
          }),
          ghost:
            path.draft.items.length > 0
              ? {
                  robotId: robot.id,
                  ...(selectedIndex === -1 ? plan.end : plan.items[selectedIndex]!.pose),
                }
              : null,
          editor: (() => {
            const before = poseBefore(selectedIndex);
            if (!current || !before) return null;
            const from = { robotId: robot.id, ...before };
            if (current.item.kind === 'turn') {
              return { kind: 'turn', from, degrees: current.item.degrees };
            }
            if (current.item.kind === 'straight') {
              return { kind: 'straight', from, mm: current.item.mm };
            }
            return null;
          })(),
        }
      : null;
  const pathRun =
    run.source.kind === 'file' && run.source.name === PATH_RUN_NAME && run.state.kind !== 'idle';

  const change = (next: Partial<Mat>) => mat && mats.update({ ...mat, ...next });
  const place = (next: MatPlacement, done: boolean) => {
    if (done) {
      setDragging(null);
      change({ placement: next });
    } else setDragging(next);
  };
  const chooseRobot = (id: string) => {
    if (!mat) return;
    const chosen = usable.find((each) => each.id === id);
    if (!chosen) {
      change({ placement: null });
      return;
    }
    const pose = start
      ? poseInArea(chosen, start, mat.placement?.headingDeg ?? 0)
      : poseInMiddle(chosen, mat);
    change({ placement: { ...pose, robotId: chosen.id } });
  };
  /** The robot a new mat gets: the one open on the Robots page, or the first one. */
  const onIt = usable.find((each) => each.id === library.openId) ?? usable[0] ?? null;
  /**
   * "Try an example" on the empty page: Harbour Town, fetched from this site, with the robot open
   * on the Robots page (or the first one) in its garage.
   */
  const tryExample = async (robotId: string | null = library.openId) => {
    setNotice(null);
    const standing = usable.find((each) => each.id === robotId) ?? onIt;
    try {
      const added = await mats.addExample(standing);
      setNotice({
        kind: 'ok',
        text: words('mats.exampleAdded', {
          width: Math.round(added.widthMm),
          height: Math.round(added.heightMm),
          robot: standing
            ? words('mats.exampleRobot', { name: standing.name })
            : words('mats.exampleNoRobot'),
        }),
      });
    } catch (reason) {
      setNotice({
        kind: 'error',
        text: words('mats.exampleFailed', { error: errorText(reason) }),
      });
    }
  };
  /**
   * Try on screen, pressed on the Blocks page: the example mat when there is none, the program's
   * robot on it, then the run in 3D.
   */
  const example = useRef<'no' | 'coming' | 'tried'>('no');
  const fromBlocks = useTryOnScreen((note) => {
    if (mats.status === 'loading' || mats.busy || example.current === 'coming') return 'wait';
    if (!mat) {
      // It could not be fetched: the page has said why.
      if (mats.status !== 'ready' || example.current === 'tried') return 'done';
      example.current = 'coming';
      queueMicrotask(() => {
        void tryExample(note.robotId ?? library.openId).finally(() => {
          example.current = 'tried';
        });
      });
      return 'wait';
    }
    const wanted =
      usable.find((each) => each.id === note.robotId) ??
      robot ??
      usable.find((each) => each.id === library.openId) ??
      usable[0];
    if (wanted && robot?.id !== wanted.id) {
      queueMicrotask(() => chooseRobot(wanted.id));
      return 'wait';
    }
    if (wanted && !run.blocked && !mats.picture) return 'wait';
    queueMicrotask(() => {
      setSideTab('run');
      if (!wanted || run.blocked) return;
      setView3d(true);
      void run.run();
    });
    return 'done';
  });
  const addArea = (rect: Omit<MatArea, 'id' | 'name' | 'kind'>) => {
    if (!mat) return;
    const kind: AreaKind = mat.areas.some((area) => area.kind === 'start') ? 'target' : 'start';
    const count = mat.areas.filter((area) => area.kind === kind).length + 1;
    const area: MatArea = {
      id: newAreaId(),
      name: kind === 'start' ? words('mats.area.start') : words('mats.area.target', { n: count }),
      kind,
      ...rect,
    };
    // The robot stands in its start area as soon as there is one, unless a path starts from where
    // the robot stands now: then it moves only when "Put it in the start area" is pressed.
    const standsIn =
      kind === 'start' && robot && placement && path.draft.items.length === 0
        ? { placement: poseInArea(robot, area, placement.headingDeg) }
        : {};
    change({ areas: [...mat.areas, area], ...standsIn });
    setSelectedArea(area.id);
    // One rectangle a press, as in a drawing program: the next drag moves the robot or the mat.
    setTool('move');
  };
  const setArea = (id: string, next: Partial<MatArea>) =>
    mat &&
    change({ areas: mat.areas.map((area) => (area.id === id ? { ...area, ...next } : area)) });

  return (
    <main className="mats-page">
      <header className="studio-bar">
        <StudioBrand current="mats" />
        <div className="studio-actions">
          <PageGuide id="mats" as="bar" />
          <button
            type="button"
            className={`button button-small ${tonedClass('files')}`}
            onClick={() => addInput.current?.click()}
            disabled={mats.status !== 'ready' || mats.busy}
            data-testid="mat-add"
          >
            <ButtonPicture name="addMat" />
            {words('mats.add')}
          </button>
          <button
            type="button"
            className={`button button-small button-file ${tonedClass('files')}`}
            onClick={() => setDialog({ name: 'load', back: null })}
            disabled={mats.status !== 'ready' || mats.busy}
            title={words('mats.loadTitle')}
            data-testid="mat-load"
          >
            <ButtonPicture name="load" />
            <span className="button-text">{words('robots.load')}</span>
          </button>
          <button
            type="button"
            className={`button button-small button-file ${tonedClass('files')}`}
            disabled={!mat || mats.busy}
            onClick={() => setDialog({ name: 'save', back: null })}
            title={words('mats.saveTitle')}
            data-testid="mat-save"
          >
            <ButtonPicture name="save" />
            <span className="button-text">{words('robots.save')}</span>
          </button>
          <input
            ref={addInput}
            type="file"
            accept="application/pdf,.pdf,image/png,image/jpeg,image/webp"
            hidden
            onChange={async (event) => {
              const file = event.target.files?.[0];
              event.target.value = '';
              if (!file) return;
              setNotice(null);
              try {
                setDraft(await mats.inspect(file));
              } catch (reason) {
                setNotice({ kind: 'error', text: errorText(reason) });
              }
            }}
            data-testid="mat-add-input"
          />
        </div>
        <LanguageMenu />
      </header>

      <div className="mats-body">
        <div className="mats-stage">
          {mats.status === 'error' && (
            <p className="notice notice-error mats-message">{mats.error}</p>
          )}
          {mats.status === 'ready' && !mat && (
            <div className="mats-empty" data-testid="mats-empty">
              <h2>{words('mats.emptyTitle')}</h2>
              <StartCards>
                <StartCard
                  picture="sheet"
                  word={words('mats.add')}
                  line={words('mats.addLine')}
                  onPress={() => addInput.current?.click()}
                  testId="mat-add-card"
                />
                <StartCard
                  picture="town"
                  word={words('robots.tryExample')}
                  line={words('mats.exampleLine')}
                  onPress={() => void tryExample()}
                  disabled={mats.busy}
                  testId="mat-example"
                />
              </StartCards>
              <PageGuide id="mats" as="card" />
            </div>
          )}
          {mats.busy && (
            <p className="notice notice-ok mats-message" role="status" data-testid="mats-busy">
              {words('mats.busy')}
            </p>
          )}
          {mat && sideTab === 'path' && (
            <PathBar
              ready={Boolean(robot && placement)}
              clickBackward={clickBackward}
              canUndo={path.canUndo}
              canClear={path.draft.items.length > 0}
              full={path.draft.items.length >= MAX_PATH_ITEMS}
              current={current}
              number={selectedIndex + 1}
              sensorPorts={sensorPorts}
              toLineWhy={toLineWhy}
              wallWhy={wallWhy}
              lineUpWhy={lineUpWhy}
              onClickBackward={setClickBackward}
              onAdd={(kind) => editPath((draft) => insertItem(draft, newItem(kind)))}
              onUndo={() => {
                path.undo();
                setSendFailed(false);
              }}
              onClear={() => editPath(() => ({ items: [], selected: null }))}
              onChange={(item) =>
                current && editPath((draft) => updateItem(draft, current.id, item))
              }
              onSlide={(item, done) => {
                if (!current) return;
                path.drag((draft) => updateItem(draft, current.id, item), done);
                setSendFailed(false);
              }}
            />
          )}
          {mat && show3d && robot && run.state.kind === 'done' && (
            <MatRun3d
              result={run.state.result}
              mat={mat}
              robot={robot}
              picture={mats.picture}
              time={run.time}
            />
          )}
          {mat && !show3d && (
            <MatView
              mat={mat}
              picture={mats.picture}
              robot={robot}
              placement={robot ? shown : null}
              path={run.state.kind === 'done' ? run.state.result.frames : null}
              ghost={run.state.kind === 'done' ? navGhost : null}
              playhead={run.time}
              overlay={
                run.state.kind === 'done' ? (
                  <HubFaces runs={[run.state.result]} time={run.time} />
                ) : null
              }
              pushable={
                run.state.kind === 'done' ? (run.state.result.physics?.pushable ?? null) : null
              }
              locked={run.state.kind === 'done' || run.state.kind === 'running'}
              plan={run.state.kind === 'done' ? null : planView}
              planSpread={
                run.state.kind !== 'done' && spreadFresh && plan && spread
                  ? (() => {
                      const index = selectedIndex === -1 ? plan.items.length - 1 : selectedIndex;
                      const move = spread.moves[index];
                      const at = plan.items[index]?.pose;
                      return move && at
                        ? { center: at, radiusMm: move.radiusMm, ends: move.ends }
                        : null;
                    })()
                  : null
              }
              onPathPoint={
                robot && placement
                  ? (point) =>
                      editPath((draft) =>
                        insertItem(draft, {
                          kind: 'point',
                          xMm: round(point.x),
                          yMm: round(point.y),
                          backward: clickBackward,
                        }),
                      )
                  : undefined
              }
              onPlanMark={(id) => path.select(id)}
              onPlanDrag={(id, at, done) => {
                const point = path.draft.items.find((listed) => listed.id === id)?.item;
                if (point?.kind !== 'point') return;
                path.drag(
                  (draft) => updateItem(draft, id, { ...point, xMm: at.x, yMm: at.y }),
                  done,
                );
                setSendFailed(false);
              }}
              onPlanEdit={(value, done) => {
                if (!current) return;
                const item =
                  current.item.kind === 'turn'
                    ? { kind: 'turn' as const, degrees: value }
                    : { kind: 'straight' as const, mm: value };
                path.drag((draft) => updateItem(draft, current.id, item), done);
                setSendFailed(false);
              }}
              spread={run.showSpread ? run.spread : null}
              tool={sideTab === 'path' ? 'path' : picking && sideTab === 'mat' ? 'pick' : tool}
              onPick={(point) => {
                if (!mat || !pixels) return;
                const picked = pickLine(pixels, point);
                if (!picked.ok) {
                  setPickMessage(sayIt(picked.said));
                  return;
                }
                const id = newLineId();
                change({ lines: [...mat.lines, { id, ...picked.line }], lineId: id });
                setPicking(false);
                setPickMessage(null);
              }}
              selectedArea={selectedArea}
              onPlace={place}
              onArea={addArea}
              onSelectArea={setSelectedArea}
            />
          )}
          {mat && <PlaybackBar run={run} view3d={view3d} onView3d={setView3d} />}
        </div>

        <aside className="mats-side" aria-label={words('mats.side')}>
          {fromBlocks && (
            <p className="notice notice-ok notice-actions" role="status" data-testid="from-blocks">
              <span>{words('mats.fromBlocks')}</span>
              <button
                type="button"
                className="button button-small button-primary"
                onClick={() => router.push('/blocks')}
                data-testid="back-to-blocks"
              >
                <Icon name="back" /> {words('mats.backToBlocks')}
              </button>
            </p>
          )}
          {notice && (
            <p
              className={notice.kind === 'ok' ? 'notice notice-ok' : 'notice notice-error'}
              role={notice.kind === 'ok' ? 'status' : 'alert'}
              data-testid="mat-notice"
            >
              {notice.text}
            </p>
          )}
          {mat && (
            <>
              <div className="mats-tabs segmented" role="group" aria-label={words('mats.show')}>
                {SIDE_TABS.map((each) => (
                  <button
                    key={each.value}
                    type="button"
                    className="segmented-option"
                    aria-pressed={sideTab === each.value}
                    onClick={() => setSideTab(each.value)}
                    data-testid={`mats-tab-${each.value}`}
                  >
                    {words(each.label)}
                  </button>
                ))}
              </div>
              {sideTab === 'mat' && (
                <>
                  {/* The tools first: Area was below the window's edge on a small screen. */}
                  <section className="mats-section" aria-label={words('mats.tools')}>
                    <div className="segmented" role="group" aria-label={words('mats.tool')}>
                      {TOOLS.map((each) => (
                        <button
                          key={each.value}
                          type="button"
                          className="segmented-option"
                          aria-pressed={tool === each.value}
                          onClick={() => setTool(each.value)}
                          data-testid={`mat-tool-${each.value}`}
                        >
                          {words(each.label)}
                        </button>
                      ))}
                    </div>
                    <p className="field-hint">
                      {words(TOOLS.find((each) => each.value === tool)!.hint)}
                    </p>
                    {rules?.startAreaMm && !start && (
                      <p className="field-hint">
                        {words('mats.startAreaHint', { rules: rules.name, mm: rules.startAreaMm })}
                      </p>
                    )}
                  </section>
                  <section className="mats-section">
                    <label className="field">
                      <span className="field-label">{words('mats.mat')}</span>
                      <select
                        className="field-input"
                        value={mat.id}
                        onChange={(event) => {
                          mats.setOpen(event.target.value);
                          setSelectedArea(null);
                          setConfirmDelete(false);
                        }}
                        data-testid="mat-choice"
                      >
                        {mats.mats.map((each) => (
                          <option key={each.id} value={each.id}>
                            {each.name}
                          </option>
                        ))}
                      </select>
                    </label>
                    <p className="mats-size" data-testid="mat-size">
                      {words('mats.size', {
                        width: round(mat.widthMm),
                        height: round(mat.heightMm),
                      })}
                      <span className="muted">
                        {' '}
                        {mat.source.sizeFrom === 'trim'
                          ? words('mats.sizeTrim')
                          : mat.source.sizeFrom === 'page'
                            ? words('mats.sizePage')
                            : words('mats.sizeTyped')}
                      </span>
                    </p>
                    <label className="field">
                      <span className="field-label">{words('robots.name')}</span>
                      <input
                        className="field-input"
                        value={mat.name}
                        maxLength={60}
                        onFocus={(event) => event.target.select()}
                        onChange={(event) => change({ name: event.target.value })}
                      />
                    </label>
                    <label className="field">
                      <span className="field-label">{words('mats.rules')}</span>
                      <select
                        className="field-input"
                        value={mat.rulesId ?? ''}
                        onChange={(event) => change({ rulesId: event.target.value || null })}
                        data-testid="mat-rules"
                      >
                        <option value="">{words('robots.noRules')}</option>
                        {RULES_PROFILES.map((each) => (
                          <option key={each.id} value={each.id}>
                            {each.name}
                          </option>
                        ))}
                      </select>
                    </label>
                    {confirmDelete ? (
                      <p className="mats-confirm">
                        {words('mats.deleteAsk', { name: mat.name })}{' '}
                        <button
                          type="button"
                          className="button button-small button-stop"
                          onClick={() =>
                            void mats.remove(mat.id).then(() => {
                              forgetMatPath(mat.id);
                              setConfirmDelete(false);
                              setNotice({
                                kind: 'ok',
                                text: words('mats.deleted', { name: mat.name }),
                              });
                            })
                          }
                          data-testid="mat-delete-yes"
                        >
                          {words('robots.delete')}
                        </button>{' '}
                        <button
                          type="button"
                          className="button button-small"
                          onClick={() => setConfirmDelete(false)}
                        >
                          {words('robots.keep')}
                        </button>
                      </p>
                    ) : (
                      <button
                        type="button"
                        className="button button-small"
                        onClick={() => setConfirmDelete(true)}
                        data-testid="mat-delete"
                      >
                        {words('mats.delete')}
                      </button>
                    )}
                  </section>

                  <section className="mats-section" aria-label={words('mats.robotOnMat')}>
                    <label className="field">
                      <span className="field-label">{words('robots.robot')}</span>
                      <select
                        className="field-input"
                        value={robot?.id ?? ''}
                        onChange={(event) => chooseRobot(event.target.value)}
                        data-testid="mat-robot-choice"
                      >
                        <option value="">{words('mats.noRobot')}</option>
                        {usable.map((each) => (
                          <option key={each.id} value={each.id}>
                            {each.name}
                          </option>
                        ))}
                      </select>
                    </label>
                    {usable.length === 0 && (
                      <p className="field-hint">
                        <Say
                          k="mats.makeRobot"
                          slots={{ link: <Link href="/robot">{words('nav.robots')}</Link> }}
                        />
                      </p>
                    )}
                    {robot && placement && (
                      <>
                        <div className="mats-pose">
                          <NumberField
                            label="x"
                            unit={words('robots.unit.mm')}
                            value={placement.xMm}
                            onChange={(value) =>
                              value !== null && place({ ...placement, xMm: value }, true)
                            }
                            testId="mat-pose-x"
                          />
                          <NumberField
                            label="y"
                            unit={words('robots.unit.mm')}
                            value={placement.yMm}
                            onChange={(value) =>
                              value !== null && place({ ...placement, yMm: value }, true)
                            }
                            testId="mat-pose-y"
                          />
                          <NumberField
                            label={words('mats.facing')}
                            unit={words('robots.unit.deg')}
                            value={placement.headingDeg}
                            onChange={(value) =>
                              value !== null &&
                              place({ ...placement, headingDeg: normalHeading(value) }, true)
                            }
                            hint={words('mats.facingHint')}
                            testId="mat-pose-heading"
                          />
                        </div>
                        {start && (
                          <button
                            type="button"
                            className="button button-small"
                            onClick={() =>
                              place(poseInArea(robot, start, placement.headingDeg), true)
                            }
                            data-testid="mat-snap"
                          >
                            {words('mats.snap')}
                          </button>
                        )}
                        <ul className="robot-checks" data-testid="mat-checks">
                          {[
                            {
                              id: 'mat',
                              ok: robotInside(robot, placement, matPolygon(mat)),
                              label: words('mats.check.onMat'),
                            },
                            ...(start
                              ? [
                                  {
                                    id: 'start',
                                    ok: robotInside(robot, placement, areaPolygon(start)),
                                    label: words('mats.check.inside', {
                                      name: start.name || words('mats.check.startArea'),
                                    }),
                                  },
                                ]
                              : []),
                          ].map((check) => (
                            <li key={check.id} data-ok={String(check.ok)}>
                              <span className="robot-check-mark" aria-hidden="true">
                                {check.ok ? '✓' : '✗'}
                              </span>
                              <span>
                                {check.label}
                                <span className="visually-hidden">
                                  {check.ok ? words('robots.checkYes') : words('robots.checkNo')}
                                </span>
                              </span>
                            </li>
                          ))}
                        </ul>
                      </>
                    )}
                  </section>

                  {mat.areas.length > 0 && (
                    <section className="mats-section" aria-label={words('mats.areas')}>
                      <h2 className="mats-heading">{words('mats.areas')}</h2>
                      <ul className="mats-areas" data-testid="mat-areas">
                        {mat.areas.map((area) => (
                          <li key={area.id} data-selected={area.id === selectedArea}>
                            <input
                              className="field-input"
                              value={area.name}
                              maxLength={40}
                              aria-label={words('mats.areaName')}
                              onChange={(event) => setArea(area.id, { name: event.target.value })}
                              onFocus={(event) => {
                                event.target.select();
                                setSelectedArea(area.id);
                              }}
                            />
                            <select
                              className="field-input"
                              value={area.kind}
                              aria-label={words('mats.areaKind')}
                              onChange={(event) =>
                                setArea(area.id, { kind: event.target.value as AreaKind })
                              }
                            >
                              {AREA_KINDS.map((each) => (
                                <option key={each.value} value={each.value}>
                                  {words(`mats.kind.${each.value}`)}
                                </option>
                              ))}
                            </select>
                            <span className="muted mats-area-size">
                              {words('mats.areaSize', {
                                width: Math.round(area.widthMm),
                                height: Math.round(area.heightMm),
                                x: Math.round(area.xMm),
                                y: Math.round(area.yMm),
                              })}
                            </span>
                            <button
                              type="button"
                              className="button button-small"
                              onClick={() =>
                                change({ areas: mat.areas.filter((each) => each.id !== area.id) })
                              }
                            >
                              {words('robots.remove')}
                            </button>
                            {area.kind === 'object' && (
                              <SolidFields
                                solid={areaSolid(area)}
                                onChange={(next) =>
                                  setArea(area.id, { solid: { ...areaSolid(area), ...next } })
                                }
                              />
                            )}
                          </li>
                        ))}
                      </ul>
                    </section>
                  )}
                  <MatLines
                    mat={mat}
                    robot={robot}
                    picking={picking}
                    pickMessage={pickMessage}
                    canPick={Boolean(mats.picture)}
                    onPick={(next) => {
                      setPicking(next);
                      setPickMessage(null);
                    }}
                    onChoose={(id) => change({ lineId: id })}
                    onRemove={(id) =>
                      change({
                        lines: mat.lines.filter((each) => each.id !== id),
                        lineId: mat.lineId === id ? null : mat.lineId,
                      })
                    }
                    onMeasure={setMeasuring}
                  />
                  <section className="mats-section" aria-label={words('mats.walls')}>
                    <label className="field-check">
                      <input
                        type="checkbox"
                        checked={mat.walls}
                        onChange={(event) => change({ walls: event.target.checked })}
                        data-testid="mat-walls"
                      />{' '}
                      <strong>{words('mats.wallsRound')}</strong>
                    </label>
                    <p className="field-hint">
                      <Say
                        k="mats.wallsText"
                        slots={{ wall: <strong>{words('path.bar.wall')}</strong> }}
                      />
                    </p>
                  </section>
                </>
              )}
              {sideTab === 'path' && (
                <PathPanel
                  plan={plan}
                  draft={path.draft}
                  ready={Boolean(robot && placement)}
                  clickBackward={clickBackward}
                  canUndo={path.canUndo}
                  sendFailed={sendFailed}
                  running={run.state.kind === 'running'}
                  settling={run.settling}
                  onStop={run.stop}
                  onClickBackward={setClickBackward}
                  onSelect={path.select}
                  onAdd={(kind) => editPath((draft) => insertItem(draft, newItem(kind)))}
                  onChange={(id, item) => editPath((draft) => updateItem(draft, id, item))}
                  onMove={(id, by) => editPath((draft) => moveItem(draft, id, by))}
                  onRemove={(id) => editPath((draft) => removeItem(draft, id))}
                  onUndo={() => {
                    path.undo();
                    setSendFailed(false);
                  }}
                  onClear={() => editPath(() => ({ items: [], selected: null }))}
                  onRun={() =>
                    robot &&
                    plan &&
                    void run.run({
                      kind: 'file',
                      name: PATH_RUN_NAME,
                      files: [{ name: 'main.py', code: pathProgram(robot, plan.steps) }],
                    })
                  }
                  onSend={() => {
                    if (!plan) return;
                    // One press: the Blocks page opens and offers them there.
                    if (sendToBlocks(words('mats.pathOn', { name: mat.name }), plan.steps))
                      router.push('/blocks');
                    else setSendFailed(true);
                  }}
                  onShowMat={() => setSideTab('mat')}
                  sensorPorts={sensorPorts}
                  toLineWhy={toLineWhy}
                  wallWhy={wallWhy}
                  lineUpWhy={lineUpWhy}
                  spread={spreadFresh ? spread : null}
                  driftKnown={
                    robot !== null &&
                    (robot.drift.perMetreMm !== null || robot.drift.per90Deg !== null)
                  }
                >
                  {pathRun && <RunSummary run={run} />}
                </PathPanel>
              )}
              {sideTab === 'run' && <MatRunPanel run={run} tried={fromBlocks} />}
            </>
          )}
        </aside>
      </div>
      {measuring && mat && robot && (
        <MeasureLineDialog
          line={measuring}
          robot={robot}
          onSave={(reading) => {
            change({
              lines: mat.lines.map((each) =>
                each.id === measuring.id ? withReading(each, reading) : each,
              ),
            });
            setMeasuring(null);
          }}
          onClose={() => setMeasuring(null)}
        />
      )}
      {dialog?.name === 'save' && mat && (
        <FileSaveDialog
          title={words('mats.saveDialog')}
          kind={MAT_FILES}
          github={github}
          id={mat.id}
          name={mat.name}
          maxLength={MAT_NAME_MAX_LENGTH}
          clean={cleanMatName}
          fallbackName={DEFAULT_MAT_NAME}
          onRename={(name) => name !== mat.name && mats.update({ ...mat, name })}
          saveToComputer={(name) => mats.exportFile({ ...mat, name })}
          fileText={(name) => mats.fileText({ ...mat, name })}
          publicWarning={words('mats.publicWarning')}
          onClose={closeDialog}
          onSetUpGitHub={setUpGitHub}
        />
      )}
      {dialog?.name === 'load' && (
        <FileLoadDialog
          title={words('mats.loadDialog')}
          kind={MAT_FILES}
          github={github}
          maxBytes={150_000_000}
          open={async (text) => {
            try {
              const loaded = await mats.importFile(text);
              setSelectedArea(null);
              return { ok: true, id: loaded.id, name: loaded.name };
            } catch (reason) {
              return { ok: false, message: errorText(reason) };
            }
          }}
          onOpened={(message) => {
            setDialog(null);
            setNotice({ kind: 'ok', text: message });
          }}
          onClose={closeDialog}
          onSetUpGitHub={setUpGitHub}
        />
      )}
      {dialog?.name === 'github' && <GitHubSettingsDialog github={github} onClose={closeDialog} />}
      {draft && (
        <AddMatDialog
          draft={draft}
          mats={mats}
          robot={onIt}
          onClose={() => {
            if (draft.kind === 'pdf') draft.pdf.close();
            setDraft(null);
          }}
          onAdded={(message) => {
            setDraft(null);
            setNotice({ kind: 'ok', text: message });
          }}
        />
      )}
    </main>
  );
}

/**
 * What a solid object is, for a run with physics (ADR 0020, step 13a): its shape, its height, its
 * weight from a kitchen scale (D6), and whether it is fixed.
 */
function SolidFields({
  solid,
  onChange,
}: {
  solid: AreaSolid;
  onChange: (next: Partial<AreaSolid>) => void;
}) {
  const words = useWords();
  const clamp = (value: number, range: { readonly min: number; readonly max: number }) =>
    Math.min(range.max, Math.max(range.min, value));
  return (
    <div className="mats-area-solid" data-testid="mat-area-solid">
      <label className="field">
        <span className="field-label">{words('mats.shape')}</span>
        <select
          className="field-input"
          value={solid.shape}
          onChange={(event) => onChange({ shape: event.target.value as AreaSolid['shape'] })}
          data-testid="mat-area-shape"
        >
          {SOLID_SHAPES.map((each) => (
            <option key={each.value} value={each.value}>
              {words(`mats.shape.${each.value}`)}
            </option>
          ))}
        </select>
      </label>
      {solid.shape !== 'ball' && (
        <NumberField
          label={words('robots.height')}
          unit={words('robots.unit.mm')}
          value={solid.heightMm}
          onChange={(value) =>
            value !== null && onChange({ heightMm: clamp(value, SOLID_HEIGHT_MM) })
          }
          testId="mat-area-height"
        />
      )}
      <NumberField
        label={words('model.change.weight')}
        unit={words('robots.unit.g')}
        optional
        value={solid.massG}
        onChange={(value) =>
          onChange({ massG: value === null ? null : clamp(Math.round(value), SOLID_MASS_G) })
        }
        hint={words('mats.weightHint')}
        testId="mat-area-mass"
      />
      <label className="field-check">
        <input
          type="checkbox"
          checked={solid.fixed}
          onChange={(event) => onChange({ fixed: event.target.checked })}
          data-testid="mat-area-fixed"
        />
        <span>{words('mats.fixed')}</span>
      </label>
      <p className="field-hint" data-testid="mat-area-solid-note">
        {solid.fixed || solid.massG === null
          ? words('mats.solidStops')
          : words('mats.solidPushed', { g: solid.massG })}
        {solid.shape !== 'box' && ` ${words('mats.solidRound')}`}
      </p>
    </div>
  );
}
