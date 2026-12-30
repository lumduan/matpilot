'use client';

import { ButtonPicture, tonedClass } from '@/components/ButtonPicture';
import { useState } from 'react';
import { GitHubSettingsDialog } from '@/components/blocks/GitHubSettingsDialog';
import { FileLoadDialog } from '@/components/files/FileLoadDialog';
import { FileSaveDialog } from '@/components/files/FileSaveDialog';
import { LanguageMenu } from '@/components/LanguageMenu';
import { PageGuide } from '@/components/PageGuide';
import { selectWhole } from '@/components/select-whole';
import { StudioBrand } from '@/components/StudioNav';
import { StartCard, StartCards } from '@/components/start/StartCards';
import { useGitHub } from '@/hooks/useGitHub';
import { useWords } from '@/hooks/useLocale';
import { useRobots } from '@/hooks/useRobots';
import { useSaid } from '@/hooks/useSaid';
import { startToMeasure } from '@/hooks/useToMeasure';
import { ROBOT_FILES } from '@/lib/github/files';
import type { Measure } from '@/lib/robots/measures';
import {
  DEFAULT_ROBOT_NAME,
  ROBOT_NAME_MAX_LENGTH,
  cleanRobotName,
  newRobot,
  newRobotId,
  robotProblems,
  serializeRobotFile,
} from '@/lib/robots/profile';
import { PanelLines, PanelPicture } from '../mats/panel-pictures';
import { RobotFacts } from './RobotFacts';
import { RobotForm, type RobotTab } from './RobotForm';
import { ROBOT_COLOURS } from './robot-colours';

/**
 * The Robots page (ADR 0016, step 7a): make and keep robot profiles, see each to scale with the
 * numbers that follow from it, and check it against a competition's rules. Every change is kept
 * in this browser at once. What it asks for is behind five coloured pictures (./RobotForm.tsx),
 * with a moving picture of how to measure each length; the drawing beside it lights up the one
 * whose box is open (./RobotFacts.tsx).
 */
export function RobotsApp() {
  const words = useWords();
  const sayIt = useSaid();
  const library = useRobots();
  const robot = library.open;
  const [notice, setNotice] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const github = useGitHub();
  const [dialog, setDialog] = useState<{
    readonly name: 'save' | 'load' | 'github';
    /** The dialog to go back to when GitHub settings close. */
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

  /** What is open: the tab, the box whose length the drawing lights up, and which sensor. */
  const [tab, setTab] = useState<RobotTab>('body');
  const [active, setActive] = useState<Measure | null>(null);
  const [sensor, setSensor] = useState(0);
  const sensorAt = Math.min(sensor, Math.max(0, (robot?.sensors.length ?? 0) - 1));

  /** A new robot, with everything on it still to be measured. */
  const add = () => {
    const fresh = newRobot(words('robots.newName', { n: library.robots.length + 1 }));
    library.save(fresh);
    startToMeasure(fresh.id);
    setTab('body');
    setNotice(null);
    return fresh;
  };
  /** The robot whose LEGO model window is open. */
  const [modelFor, setModelFor] = useState<string | null>(null);
  /** "From a LEGO model" on the empty page: a new robot, and the window that measures the model. */
  const createFromModel = () => {
    setModelFor(add().id);
  };
  /** "Try an example" on the empty page: MatPilot's claw robot, fetched from this site. */
  const [gettingExample, setGettingExample] = useState(false);
  const tryExample = async () => {
    setGettingExample(true);
    setNotice(null);
    try {
      await library.addExample();
      setNotice({ kind: 'ok', text: words('robots.exampleAdded') });
    } catch (error) {
      setNotice({
        kind: 'error',
        text: words('robots.exampleFailed', {
          error: error instanceof Error ? error.message : words('robots.unknownError'),
        }),
      });
    } finally {
      setGettingExample(false);
    }
  };

  const nameProblem = robot && robotProblems(robot).find((each) => each.field === 'name');
  return (
    <main className="robots-page">
      <header className="studio-bar">
        <StudioBrand current="robots" />
        <div className="studio-actions">
          <PageGuide id="robots" as="bar" />
          <button
            type="button"
            className={`button button-small button-file ${tonedClass('load')}`}
            onClick={() => setDialog({ name: 'load', back: null })}
            title={words('robots.loadTitle')}
            data-testid="robot-load"
          >
            <ButtonPicture name="load" />
            <span className="button-text">{words('robots.load')}</span>
          </button>
          <button
            type="button"
            className={`button button-small button-file ${tonedClass('save')}`}
            disabled={!robot}
            onClick={() => setDialog({ name: 'save', back: null })}
            title={words('robots.saveTitle')}
            data-testid="robot-save"
          >
            <ButtonPicture name="save" />
            <span className="button-text">{words('robots.save')}</span>
          </button>
        </div>
        <LanguageMenu />
      </header>

      <div className={robot ? 'robots-body' : 'robots-body robots-body-empty'}>
        <section className="robots-list" aria-label={words('robots.yours')}>
          {robot && (
            <div className="robot-head">
              <PanelPicture name="robot" colour={ROBOT_COLOURS.robot} size={52} />
              <div className="robot-name">
                <input
                  className="panel-name"
                  value={robot.name}
                  maxLength={40}
                  aria-label={words('robots.name')}
                  title={words('robots.kept')}
                  // One press selects the name that is there, as a number's box does: typing
                  // replaces it.
                  onFocus={(event) => selectWhole(event.target)}
                  onChange={(event) => library.save({ ...robot, name: event.target.value })}
                  aria-invalid={nameProblem ? true : undefined}
                  data-testid="robot-name"
                />
                {nameProblem && <span className="field-problem">{sayIt(nameProblem.said)}</span>}
              </div>
              <div className="robot-pick">
                <div className="robot-pick-face robot-choose">
                  <select
                    value={library.openId ?? ''}
                    aria-label={words('robots.choose')}
                    title={words('robots.choose')}
                    onChange={(event) => {
                      library.setOpen(event.target.value);
                      setSensor(0);
                      setConfirmDelete(false);
                    }}
                    data-testid="robot-choice"
                  >
                    {library.robots.map((each) => (
                      <option key={each.id} value={each.id}>
                        {each.name}
                      </option>
                    ))}
                  </select>
                  <span className="robot-pick-ring" />
                  <PanelLines name="down" />
                </div>
              </div>
              <div className="robot-tools">
                {confirmDelete ? (
                  <span
                    className="robots-confirm"
                    role="group"
                    aria-label={words('robots.deleteAsk')}
                  >
                    {words('robots.deleteName', { name: robot.name })}
                    <button
                      type="button"
                      className="button button-stop"
                      onClick={() => {
                        library.remove(robot.id);
                        setConfirmDelete(false);
                        setNotice({
                          kind: 'ok',
                          text: words('robots.deleted', { name: robot.name }),
                        });
                      }}
                      data-testid="robot-delete-yes"
                    >
                      {words('robots.delete')}
                    </button>
                    <button
                      type="button"
                      className="button"
                      onClick={() => setConfirmDelete(false)}
                    >
                      {words('robots.keep')}
                    </button>
                  </span>
                ) : (
                  <>
                    <button
                      type="button"
                      className="robot-tool"
                      onClick={add}
                      data-testid="robot-new"
                    >
                      <PanelPicture name="plus" colour={ROBOT_COLOURS.robot} size={28} />
                      {words('robots.new')}
                    </button>
                    <button
                      type="button"
                      className="robot-tool"
                      onClick={() =>
                        library.save({
                          ...robot,
                          id: newRobotId(),
                          name: words('robots.copyName', { name: robot.name }).slice(0, 40),
                        })
                      }
                      data-testid="robot-copy"
                    >
                      <PanelPicture name="copy" colour={ROBOT_COLOURS.copy} size={28} />
                      {words('robots.copy')}
                    </button>
                    <button
                      type="button"
                      className="robot-tool"
                      onClick={() => setConfirmDelete(true)}
                      data-testid="robot-delete"
                    >
                      <PanelPicture name="bin" colour={ROBOT_COLOURS.delete} size={28} />
                      {words('robots.delete')}
                    </button>
                  </>
                )}
              </div>
            </div>
          )}
          {notice && (
            <p
              className={notice.kind === 'ok' ? 'notice notice-ok' : 'notice notice-error'}
              role={notice.kind === 'ok' ? 'status' : 'alert'}
              data-testid="robot-notice"
            >
              {notice.text}
            </p>
          )}
          {robot ? (
            <>
              <RobotForm
                key={robot.id}
                robot={robot}
                onChange={library.save}
                tab={tab}
                onTab={setTab}
                onActive={(measure, on) =>
                  setActive((now) => (on ? measure : now === measure ? null : now))
                }
                sensorAt={sensorAt}
                onSensor={setSensor}
              />
              <p className="robots-kept">{words('robots.kept')}</p>
            </>
          ) : (
            <div className="robots-empty" data-testid="robots-empty">
              <h2>{words('robots.emptyTitle')}</h2>
              <StartCards>
                <StartCard
                  picture="measure"
                  word={words('robots.make')}
                  line={words('robots.makeLine')}
                  onPress={add}
                  testId="robot-make"
                />
                <StartCard
                  picture="model"
                  word={words('robots.modelMake')}
                  line={words('robots.modelMakeLine')}
                  onPress={createFromModel}
                  testId="robot-from-model"
                />
                <StartCard
                  picture="claw"
                  word={
                    gettingExample ? words('robots.gettingExample') : words('robots.tryExample')
                  }
                  line={words('robots.exampleLine')}
                  onPress={() => void tryExample()}
                  disabled={gettingExample}
                  testId="robot-example"
                />
              </StartCards>
              <div className="page-guides">
                <PageGuide id="robots" as="card" />
                <PageGuide id="robots-model" as="card" />
              </div>
            </div>
          )}
        </section>
        {robot && (
          <RobotFacts
            robot={robot}
            onChange={library.save}
            tab={tab}
            active={active}
            sensorAt={sensorAt}
            modelOpen={modelFor === robot.id}
            onModel={(open) => setModelFor(open ? robot.id : null)}
          />
        )}
      </div>
      {dialog?.name === 'save' && robot && (
        <FileSaveDialog
          title={words('robots.saveDialog')}
          kind={ROBOT_FILES}
          github={github}
          id={robot.id}
          name={robot.name}
          maxLength={ROBOT_NAME_MAX_LENGTH}
          clean={cleanRobotName}
          fallbackName={DEFAULT_ROBOT_NAME}
          onRename={(name) => name !== robot.name && library.save({ ...robot, name })}
          saveToComputer={(name) => Promise.resolve(library.exportFile({ ...robot, name }))}
          fileText={(name) => Promise.resolve(serializeRobotFile({ ...robot, name }))}
          onClose={closeDialog}
          onSetUpGitHub={setUpGitHub}
        />
      )}
      {dialog?.name === 'load' && (
        <FileLoadDialog
          title={words('robots.loadDialog')}
          kind={ROBOT_FILES}
          github={github}
          maxBytes={3_000_000}
          open={(text) => {
            const result = library.importFile(text);
            return Promise.resolve(
              result.ok
                ? { ok: true, id: result.robot.id, name: result.robot.name }
                : { ok: false, message: sayIt(result.said) },
            );
          }}
          onOpened={(message) => {
            setDialog(null);
            setConfirmDelete(false);
            setNotice({ kind: 'ok', text: message });
          }}
          onClose={closeDialog}
          onSetUpGitHub={setUpGitHub}
        />
      )}
      {dialog?.name === 'github' && <GitHubSettingsDialog github={github} onClose={closeDialog} />}
    </main>
  );
}
