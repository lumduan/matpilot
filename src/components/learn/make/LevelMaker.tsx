'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { GitHubSettingsDialog } from '@/components/blocks/GitHubSettingsDialog';
import { FileSaveDialog } from '@/components/files/FileSaveDialog';
import { Icon } from '@/components/Icon';
import { StudioBrand } from '@/components/StudioNav';
import { useGitHub } from '@/hooks/useGitHub';
import { useCourseRobot } from '@/hooks/useLearn';
import { useOwnLevels, type OwnLevelsStore } from '@/hooks/useOwnLevels';
import { LEVEL_FILES } from '@/lib/github/files';
import { cleanLevelName } from '@/lib/learn/own-file';
import { addPiece, type Piece } from '@/lib/learn/own-edit';
import {
  OWN_LIMITS,
  addVersion,
  copyOf,
  fitScene,
  fromVersionView,
  isProved,
  levelProblems,
  makerHref,
  playHref,
  provedBest,
  removeVersion,
  renameVersion,
  versionName,
  versionView,
  versionsOf,
  type OwnLevel,
} from '@/lib/learn/own-level';
import { footprint } from '@/lib/robots/shape';
import { ROUGH_OUTLINE } from '../SceneDrawing';
import { MatEditor } from './MatEditor';
import {
  BlocksPanel,
  GoalsPanel,
  MatPanel,
  StepsPanel,
  VersionFields,
  WordsPanel,
} from './MakerPanels';
import { LanguageMenu } from '@/components/LanguageMenu';

/**
 * The level maker (ADR 0023): the level named in the address, from this browser. A level that is
 * not here says so, with the way back to the map.
 */
export function LevelMaker() {
  const id = useSearchParams().get('level') ?? '';
  const store = useOwnLevels();
  const level = store.loaded ? store.get(id) : null;
  return (
    <main className="learn-maker" data-testid="learn-maker">
      {!store.loaded ? (
        <MakerBar />
      ) : level ? (
        <MakerEditor key={level.id} initial={level} store={store} />
      ) : (
        <>
          <MakerBar />
          <div className="learn-map-body">
            <p className="notice notice-warn" role="alert" data-testid="maker-missing">
              This level is not in this browser. Levels you make are kept in the browser you made
              them in: load its file on the map to bring it here.
            </p>
            <Link href="/learn#your-levels" className="button">
              Back to all levels
            </Link>
          </div>
        </>
      )}
    </main>
  );
}

function MakerBar({ children }: { children?: ReactNode }) {
  return (
    <header className="studio-bar">
      <StudioBrand current="learn" />
      <div className="studio-actions">
        <Link
          href="/learn#your-levels"
          className="button button-small"
          data-testid="learn-map-link"
        >
          All levels
        </Link>
        {children}
      </div>
      <LanguageMenu />
    </header>
  );
}

type Tab = 'words' | 'mat' | 'goals' | 'blocks';

const TABS: readonly (readonly [Tab, string])[] = [
  ['mat', 'Mat'],
  ['goals', 'Goals'],
  ['blocks', 'Blocks'],
  ['words', 'Words'],
];

/** How long after the last change the level is kept, ms. */
const KEEP_AFTER_MS = 300;

function MakerEditor({ initial, store }: { initial: OwnLevel; store: OwnLevelsStore }) {
  const router = useRouter();
  const github = useGitHub();
  const course = useCourseRobot();
  const outline = course.status === 'ready' ? footprint(course.robot) : ROUGH_OUTLINE;
  const [level, setLevel] = useState(initial);
  /** The version of the mat shown (D12): the mat, the robot and the goals are this version's. */
  const [shownVersion, setShownVersion] = useState(0);
  const versions = versionsOf(level);
  const version = Math.min(shownVersion, versions.length - 1);
  const view = versionView(level, version);
  const [selected, setSelected] = useState<Piece | null>(null);
  const [tab, setTab] = useState<Tab>('mat');
  const [dialog, setDialog] = useState<'save' | 'github' | 'delete' | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  /** This browser would not keep the last change (storage full or turned off). */
  const [keptFailed, setKeptFailed] = useState(false);
  const known = course.status === 'ready' ? outline : null;
  /** What stops it being tried; then what else stops others playing it (its starting program). */
  const problems = levelProblems(level, known, true);
  const toPlay = levelProblems(level, known).filter((problem) => !problems.includes(problem));
  const proved = isProved(level);
  /** A guide (D16) has steps in place of a mat, goals and blocks. */
  const guide = level.kind === 'guide';
  const shownTab: Tab = guide ? 'words' : tab;

  // Kept in this browser a moment after each change, and at once on leaving the page.
  const pending = useRef<OwnLevel | null>(null);
  const edited = useRef(false);
  const { save } = store;
  useEffect(() => {
    if (!edited.current) return;
    pending.current = level;
    const timer = setTimeout(() => {
      pending.current = null;
      setKeptFailed(!save(level));
    }, KEEP_AFTER_MS);
    return () => clearTimeout(timer);
  }, [level, save]);
  useEffect(
    () => () => {
      if (pending.current) save(pending.current);
    },
    [save],
  );

  const change = (next: OwnLevel) => {
    edited.current = true;
    // Every piece stays on the mat, whatever was changed (a parcel made bigger near an edge).
    setLevel(fitScene({ ...next, updatedAt: new Date().toISOString() }));
  };
  /** A change made to the version shown (as `view`), put back into its version. */
  const changeView = (next: OwnLevel) => change(fromVersionView(level, version, next));
  const showVersion = (index: number) => {
    setShownVersion(index);
    setSelected(null);
  };
  /** Kept now, before going to another page. */
  const keepNow = () => {
    pending.current = null;
    return save(level);
  };

  const add = (kind: 'zone' | 'road' | 'parcel' | 'obstacle') => {
    const added = addPiece(view, kind);
    changeView(added.level);
    setSelected(added.piece);
    setTab('mat');
  };

  const full = {
    zone: view.scene.zones.length >= OWN_LIMITS.zones,
    road: view.scene.roads.length >= OWN_LIMITS.roads,
    parcel: view.scene.parcels.length >= OWN_LIMITS.parcels,
    obstacle: view.scene.obstacles.length >= OWN_LIMITS.obstacles,
  };
  const canAddVersion = versions.length < OWN_LIMITS.versions && level.kind !== 'predict';

  return (
    <>
      <MakerBar>
        <button
          type="button"
          className="button button-small"
          onClick={() => setDialog('save')}
          data-testid="maker-save"
        >
          Save…
        </button>
        <button
          type="button"
          className="button button-small button-primary"
          disabled={problems.length > 0}
          onClick={() => {
            if (keepNow()) router.push(playHref(level.id, true));
            else
              setNotice('This browser would not keep the level. Allow site data, then try again.');
          }}
          data-testid="maker-try"
        >
          <Icon name="play" /> Try it
        </button>
      </MakerBar>
      <div className="maker-body">
        <section className="maker-stage" aria-label="The mat">
          <div className="maker-title-row">
            <h2>
              <span className="learn-unit">Make a level ·</span> {level.title || 'My level'}
            </h2>
            <p
              className={`maker-proof ${proved || guide ? 'maker-proof-ok' : ''}`}
              data-testid="maker-proof"
            >
              {guide
                ? 'A guide needs no proof: players pass it by ticking every step.'
                : proved
                  ? `✓ Solved by its maker in ${provedBest(level) === 1 ? 'one block' : `${provedBest(level)} blocks`}: three stars at that many or fewer.`
                  : 'Not solved by its maker yet: press ▶ Try it and pass it, to show it can be done.'}
            </p>
          </div>
          {guide && <StepsPanel level={level} onChange={change} />}
          <div className="maker-mat-tools" hidden={guide}>
            <div className="maker-versions" role="group" aria-label="Versions of the mat">
              {versions.length > 1 &&
                versions.map((_, index) => (
                  <button
                    key={index}
                    type="button"
                    className="button button-small"
                    aria-pressed={index === version}
                    onClick={() => showVersion(index)}
                    data-testid={`maker-version-${index}`}
                  >
                    {versionName(level, index)}
                  </button>
                ))}
              <button
                type="button"
                className="button button-small"
                disabled={!canAddVersion}
                title={
                  level.kind === 'predict'
                    ? 'A Predict level has one version of the mat.'
                    : versions.length >= OWN_LIMITS.versions
                      ? `A level has up to ${OWN_LIMITS.versions} versions of the mat.`
                      : undefined
                }
                onClick={() => {
                  const added = addVersion(level, version);
                  change(added.level);
                  showVersion(added.index);
                }}
                data-testid="maker-add-version"
              >
                {versions.length > 1 ? '+ Another version' : '+ Another version of the mat'}
              </button>
            </div>
            {versions.length > 1 && (
              <p className="field-hint" data-testid="maker-versions-hint">
                A program must pass every version. Move a card or a line on one, so a program has to
                look, not guess. The mat’s size, grid and walls are the same on all.
              </p>
            )}
            <div className="maker-add" role="group" aria-label="Add to the mat">
              <button
                type="button"
                className="button button-small"
                disabled={full.zone}
                onClick={() => add('zone')}
                data-testid="maker-add-zone"
              >
                + Zone
              </button>
              <button
                type="button"
                className="button button-small"
                disabled={full.road}
                onClick={() => add('road')}
                data-testid="maker-add-road"
              >
                + Line
              </button>
              <button
                type="button"
                className="button button-small"
                disabled={full.parcel}
                onClick={() => add('parcel')}
                data-testid="maker-add-parcel"
              >
                + Parcel
              </button>
              <button
                type="button"
                className="button button-small"
                disabled={full.obstacle}
                onClick={() => add('obstacle')}
                data-testid="maker-add-block"
              >
                + Block
              </button>
            </div>
            <MatEditor
              level={view}
              outline={outline}
              selected={selected}
              onSelect={(piece) => {
                setSelected(piece);
                if (piece) setTab('mat');
              }}
              onChange={changeView}
            />
            <p className="field-hint">
              Press a piece to choose it, then drag it. The robot’s blue dot turns it. Every number
              can be typed in the Mat tab, in millimetres from the mat’s bottom-left corner.
            </p>
          </div>
        </section>
        <aside className="maker-side" aria-label="The level">
          <div className="maker-tabs" role="tablist">
            {TABS.filter(([value]) => !guide || value === 'words').map(([value, words]) => (
              <button
                key={value}
                type="button"
                role="tab"
                className="maker-tab"
                aria-selected={shownTab === value}
                onClick={() => setTab(value)}
                data-testid={`maker-tab-${value}`}
              >
                {words}
                {value === 'goals' && ` (${view.goals.length})`}
              </button>
            ))}
          </div>
          <div className="maker-tab-body" role="tabpanel">
            {shownTab === 'words' && <WordsPanel level={view} onChange={changeView} />}
            {shownTab === 'mat' && (
              <>
                <VersionFields
                  level={level}
                  index={version}
                  onRename={(label) => change(renameVersion(level, version, label))}
                  onDelete={() => {
                    change(removeVersion(level, version));
                    showVersion(Math.max(0, version - 1));
                  }}
                />
                <MatPanel
                  level={view}
                  selected={selected}
                  onSelect={setSelected}
                  onChange={changeView}
                />
              </>
            )}
            {shownTab === 'goals' && <GoalsPanel level={view} onChange={changeView} />}
            {shownTab === 'blocks' && <BlocksPanel level={view} onChange={changeView} />}
          </div>
          {problems.length > 0 && (
            <div className="notice notice-warn" data-testid="maker-problems">
              <p>Before it can be tried:</p>
              <ul>
                {problems.map((problem) => (
                  <li key={problem}>{problem}</li>
                ))}
              </ul>
            </div>
          )}
          {toPlay.length > 0 && (
            <div className="notice notice-warn" data-testid="maker-to-play">
              <p>Before others can play it:</p>
              <ul>
                {toPlay.map((problem) => (
                  <li key={problem}>{problem}</li>
                ))}
              </ul>
            </div>
          )}
          {keptFailed && (
            <p className="notice notice-error" role="alert" data-testid="maker-not-kept">
              This browser would not keep your last changes: its storage may be full or turned off.
              Save the level to a file now, then delete levels you no longer need.
            </p>
          )}
          {notice && (
            <p className="notice notice-ok" role="status">
              {notice}
            </p>
          )}
          <div className="button-row maker-more">
            <button
              type="button"
              className="button button-small"
              disabled={store.full}
              onClick={() => {
                const copy = copyOf(level, store.newId(), new Date().toISOString());
                keepNow();
                if (store.save(copy)) router.push(makerHref(copy.id));
              }}
              data-testid="maker-copy"
            >
              Make a copy
            </button>
            <button
              type="button"
              className="button button-small"
              onClick={() => setDialog('delete')}
              data-testid="maker-delete"
            >
              Delete…
            </button>
          </div>
          {dialog === 'delete' && (
            <div className="notice notice-warn" role="alert" data-testid="maker-delete-confirm">
              <p>Delete “{level.title}” from this browser? A file or a GitHub copy of it stays.</p>
              <div className="button-row">
                <button
                  type="button"
                  className="button button-small"
                  onClick={() => {
                    pending.current = null;
                    store.remove(level.id);
                    router.push('/learn#your-levels');
                  }}
                  data-testid="maker-delete-yes"
                >
                  Delete it
                </button>
                <button
                  type="button"
                  className="button button-small"
                  onClick={() => setDialog(null)}
                >
                  Keep it
                </button>
              </div>
            </div>
          )}
        </aside>
      </div>
      {dialog === 'save' && (
        <FileSaveDialog
          title="Save this level"
          kind={LEVEL_FILES}
          github={github}
          id={level.id}
          name={level.title}
          maxLength={OWN_LIMITS.title}
          clean={cleanLevelName}
          fallbackName="My level"
          onRename={(title) => title !== level.title && change({ ...level, title })}
          saveToComputer={async (title) => store.exportFile({ ...level, title })}
          fileText={async (title) => store.fileText({ ...level, title })}
          publicWarning={
            level.madeBy.trim()
              ? `Its “Made by” name, ${level.madeBy.trim()}, goes with it: anyone can read it there.`
              : undefined
          }
          onClose={() => setDialog(null)}
          onSetUpGitHub={() => setDialog('github')}
        />
      )}
      {dialog === 'github' && (
        <GitHubSettingsDialog github={github} onClose={() => setDialog('save')} />
      )}
    </>
  );
}
