'use client';

import Link from 'next/link';
import { ButtonPicture, tonedClass } from '@/components/ButtonPicture';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { GitHubSettingsDialog } from '@/components/blocks/GitHubSettingsDialog';
import { FileSaveDialog } from '@/components/files/FileSaveDialog';
import { PageGuide } from '@/components/PageGuide';
import { StudioBrand } from '@/components/StudioNav';
import { useGitHub } from '@/hooks/useGitHub';
import { useCourseRobot } from '@/hooks/useLearn';
import { useLocale, useWords } from '@/hooks/useLocale';
import type { WordKey } from '@/lib/i18n/words';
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
  levelProblemsSaid,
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
import { plainNamer, say } from '@/lib/learn/said';
import { footprint } from '@/lib/robots/shape';
import { ROUGH_OUTLINE } from '../SceneDrawing';
import { ShareLevelButton } from '../ShareLevelButton';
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
  const words = useWords();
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
              {words('make.missing')}
            </p>
            <Link href="/learn#your-levels" className="button">
              {words('level.backToAll')}
            </Link>
          </div>
        </>
      )}
    </main>
  );
}

function MakerBar({ children }: { children?: ReactNode }) {
  const words = useWords();
  return (
    <header className="studio-bar maker-bar">
      <StudioBrand current="learn" />
      <div className="studio-actions">
        <Link
          href="/learn#your-levels"
          className="button button-small maker-back"
          title={words('level.allLevels')}
          data-testid="learn-map-link"
        >
          <span aria-hidden="true" className="maker-back-mark">
            ←
          </span>
          <span className="maker-back-word">{words('level.allLevels')}</span>
        </Link>
        <PageGuide id="level-maker" as="bar" />
        {children}
      </div>
      <LanguageMenu />
    </header>
  );
}

type Tab = 'words' | 'mat' | 'goals' | 'blocks';

const TABS: readonly (readonly [Tab, WordKey])[] = [
  ['mat', 'make.tab.mat'],
  ['goals', 'make.tab.goals'],
  ['blocks', 'make.tab.blocks'],
  ['words', 'make.tab.words'],
];

/** How long after the last change the level is kept, ms. */
const KEEP_AFTER_MS = 300;

function MakerEditor({ initial, store }: { initial: OwnLevel; store: OwnLevelsStore }) {
  const router = useRouter();
  const { locale, words } = useLocale();
  const namer = plainNamer(locale);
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
  const problems = levelProblemsSaid(level, known, true, locale).map((said) => say(said, namer));
  const toPlay = levelProblemsSaid(level, known, false, locale)
    .map((said) => say(said, namer))
    .filter((problem) => !problems.includes(problem));
  /** "one block", "3 blocks". */
  const blocksWords = (n: number) => (n === 1 ? words('own.oneBlock') : words('own.blocks', { n }));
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
  useEffect(() => {
    // By a link, or by reloading, closing or putting away the tab.
    const leaving = () => {
      if (pending.current) save(pending.current);
      pending.current = null;
    };
    window.addEventListener('pagehide', leaving);
    document.addEventListener('visibilitychange', leaving);
    return () => {
      window.removeEventListener('pagehide', leaving);
      document.removeEventListener('visibilitychange', leaving);
      leaving();
    };
  }, [save]);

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
    const added = addPiece(view, kind, {
      zone: words('make.newZone'),
      parcel: words('make.newParcel'),
      obstacle: words('make.newBlock'),
    });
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
          className={`button button-small ${tonedClass('save')}`}
          onClick={() => setDialog('save')}
          title={words('make.saveTitle')}
          data-testid="maker-save"
        >
          <ButtonPicture name="save" />
          <span className="maker-save-word">{words('make.save')}</span>
        </button>
        <ShareLevelButton
          level={level}
          outline={known}
          className={`button button-small ${tonedClass('share')}`}
          onSave={() => setDialog('save')}
          leaving={keepNow}
          inMaker
        />
        <button
          type="button"
          className="button button-small button-primary button-go solid"
          disabled={problems.length > 0}
          onClick={() => {
            if (keepNow()) router.push(playHref(level.id, true));
            else setNotice(words('own.notKept'));
          }}
          data-testid="maker-try"
        >
          <ButtonPicture name="run" />
          {words('make.try')}
        </button>
      </MakerBar>
      <div className="maker-body">
        <section className="maker-stage" aria-label={words('make.theMat')}>
          <div className="maker-title-row">
            <h2>
              <span className="learn-unit">{words('make.heading')}</span>{' '}
              {level.title || words('make.myLevel')}
            </h2>
            <p
              className={`maker-proof ${proved || guide ? 'maker-proof-ok' : ''}`}
              data-testid="maker-proof"
            >
              {guide
                ? words('make.guideProof')
                : proved
                  ? words('make.proved', { blocks: blocksWords(provedBest(level) ?? 0) })
                  : words('make.unproved')}
            </p>
          </div>
          {guide && <StepsPanel level={level} onChange={change} />}
          <div className="maker-mat-tools" hidden={guide}>
            <div className="maker-versions" role="group" aria-label={words('learn2d.versions')}>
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
                    {versionName(level, index, locale)}
                  </button>
                ))}
              <button
                type="button"
                className="button button-small"
                disabled={!canAddVersion}
                title={
                  level.kind === 'predict'
                    ? words('make.predictOne')
                    : versions.length >= OWN_LIMITS.versions
                      ? words('make.mostVersions', { n: OWN_LIMITS.versions })
                      : undefined
                }
                onClick={() => {
                  const added = addVersion(level, version, (n) => words('own.versionN', { n }));
                  change(added.level);
                  showVersion(added.index);
                }}
                data-testid="maker-add-version"
              >
                {words(versions.length > 1 ? 'make.anotherVersion' : 'make.anotherVersionLong')}
              </button>
            </div>
            {versions.length > 1 && (
              <p className="field-hint" data-testid="maker-versions-hint">
                {words('make.versionsHint')}
              </p>
            )}
            <div className="maker-add" role="group" aria-label={words('make.add')}>
              <button
                type="button"
                className="button button-small"
                disabled={full.zone}
                onClick={() => add('zone')}
                data-testid="maker-add-zone"
              >
                {words('make.addZone')}
              </button>
              <button
                type="button"
                className="button button-small"
                disabled={full.road}
                onClick={() => add('road')}
                data-testid="maker-add-road"
              >
                {words('make.addLine')}
              </button>
              <button
                type="button"
                className="button button-small"
                disabled={full.parcel}
                onClick={() => add('parcel')}
                data-testid="maker-add-parcel"
              >
                {words('make.addParcel')}
              </button>
              <button
                type="button"
                className="button button-small"
                disabled={full.obstacle}
                onClick={() => add('obstacle')}
                data-testid="maker-add-block"
              >
                {words('make.addBlock')}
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
            <p className="field-hint">{words('make.matHint')}</p>
          </div>
        </section>
        <aside className="maker-side" aria-label={words('make.side')}>
          <div className="maker-tabs" role="tablist">
            {TABS.filter(([value]) => !guide || value === 'words').map(([value, name]) => (
              <button
                key={value}
                type="button"
                role="tab"
                className="maker-tab"
                aria-selected={shownTab === value}
                onClick={() => setTab(value)}
                data-testid={`maker-tab-${value}`}
              >
                {words(name)}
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
              <p>{words('make.beforeTry')}</p>
              <ul>
                {problems.map((problem) => (
                  <li key={problem}>{problem}</li>
                ))}
              </ul>
            </div>
          )}
          {toPlay.length > 0 && (
            <div className="notice notice-warn" data-testid="maker-to-play">
              <p>{words('make.beforePlay')}</p>
              <ul>
                {toPlay.map((problem) => (
                  <li key={problem}>{problem}</li>
                ))}
              </ul>
            </div>
          )}
          {keptFailed && (
            <p className="notice notice-error" role="alert" data-testid="maker-not-kept">
              {words('make.notKeptChanges')}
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
              {words('make.copy')}
            </button>
            <button
              type="button"
              className="button button-small"
              onClick={() => setDialog('delete')}
              data-testid="maker-delete"
            >
              {words('make.delete')}
            </button>
          </div>
          {dialog === 'delete' && (
            <div className="notice notice-warn" role="alert" data-testid="maker-delete-confirm">
              <p>{words('make.deleteAsk', { title: level.title })}</p>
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
                  {words('make.deleteYes')}
                </button>
                <button
                  type="button"
                  className="button button-small"
                  onClick={() => setDialog(null)}
                >
                  {words('make.keep')}
                </button>
              </div>
            </div>
          )}
        </aside>
      </div>
      {dialog === 'save' && (
        <FileSaveDialog
          title={words('make.saveTitle')}
          kind={LEVEL_FILES}
          github={github}
          id={level.id}
          name={level.title}
          maxLength={OWN_LIMITS.title}
          clean={cleanLevelName}
          fallbackName={words('make.myLevel')}
          onRename={(title) => title !== level.title && change({ ...level, title })}
          saveToComputer={async (title) => store.exportFile({ ...level, title })}
          fileText={async (title) => store.fileText({ ...level, title })}
          publicWarning={
            level.madeBy.trim() ? words('make.public', { name: level.madeBy.trim() }) : undefined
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
