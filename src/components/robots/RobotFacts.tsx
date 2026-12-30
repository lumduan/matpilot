'use client';

import { useState, type CSSProperties, type ReactNode } from 'react';
import { PageGuide } from '@/components/PageGuide';
import { Say } from '@/components/Say';
import { useToMeasure } from '@/hooks/useToMeasure';
import { useWords } from '@/hooks/useLocale';
import { useSaid } from '@/hooks/useSaid';
import { MEASURES, ROBOT_MEASURES, type Measure } from '@/lib/robots/measures';
import { robotMotion } from '@/lib/robots/motion';
import { robotProblems, type RobotProfile } from '@/lib/robots/profile';
import { RULES_PROFILES, robotChecks } from '@/lib/robots/rules';
import { boxLength, boxWidth, footprint, overallHeight, turningRadius } from '@/lib/robots/shape';
import { PanelFold } from '../mats/panel-parts';
import { PanelLines, PanelPicture, type PanelPictureName } from '../mats/panel-pictures';
import { CalibrateDialog } from './CalibrateDialog';
import { ModelDialog } from './ModelDialog';
import { RobotDrawing } from './RobotDrawing';
import type { RobotTab } from './RobotForm';
import { ROBOT_COLOURS } from './robot-colours';

const round = (value: number, places = 1) => {
  const factor = 10 ** places;
  return Math.round(value * factor) / factor;
};

/** One thing that follows from the robot: a picture, a number, a word. */
function Fact({
  picture,
  word,
  title,
  unit,
  children,
  testId,
}: {
  picture: PanelPictureName;
  word: string;
  title?: string;
  unit: string;
  children: ReactNode;
  testId?: string;
}) {
  return (
    <div className="robot-fact" title={title}>
      <dt>
        <PanelPicture name={picture} colour={ROBOT_COLOURS.facts} size={34} />
        <span>{word}</span>
      </dt>
      <dd data-testid={testId}>
        <strong>{children}</strong> {unit}
      </dd>
    </div>
  );
}

/** A window to open: a picture, a word and one short line. */
function Action({
  picture,
  colour,
  word,
  line,
  lineId,
  disabled = false,
  title,
  onPress,
  testId,
  children,
}: {
  picture: PanelPictureName;
  colour: string;
  word: string;
  line: string;
  lineId?: string;
  disabled?: boolean;
  title?: string;
  onPress: () => void;
  testId: string;
  /** Another button of the same card, under the words. */
  children?: ReactNode;
}) {
  return (
    <div
      className="robot-action-card"
      style={{ '--tone': colour } as CSSProperties}
      data-disabled={disabled || undefined}
    >
      <button
        type="button"
        className="robot-action"
        disabled={disabled}
        title={title}
        onClick={onPress}
        data-testid={testId}
      >
        <PanelPicture name={picture} colour={colour} />
        <span className="panel-words">
          <strong>{word}</strong>
          <span className="panel-line" data-testid={lineId}>
            {line}
          </span>
        </span>
        <PanelLines name="right" />
      </button>
      {children && <div className="robot-action-more">{children}</div>}
    </div>
  );
}

/** The drawing, the numbers that follow from the robot, and the rules checks. */
export function RobotFacts({
  robot,
  onChange,
  tab,
  active,
  sensorAt,
  modelOpen,
  onModel,
}: {
  robot: RobotProfile;
  onChange: (robot: RobotProfile) => void;
  /** What the drawing shows the lengths of. */
  tab: RobotTab;
  active: Measure | null;
  sensorAt: number;
  /** Whether the window that makes the robot from its LEGO model is open. */
  modelOpen: boolean;
  onModel: (open: boolean) => void;
}) {
  const words = useWords();
  const sayIt = useSaid();
  const [rulesId, setRulesId] = useState<string>(RULES_PROFILES[0]!.id);
  const [calibrating, setCalibrating] = useState(false);
  const [more, setMore] = useState(false);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [heading, setHeading] = useState(0);
  const { left, setDone } = useToMeasure(robot.id);
  const rules = RULES_PROFILES.find((each) => each.id === rulesId) ?? null;
  const motion = robotMotion(robot);
  const box = footprint(robot);
  const problems = robotProblems(robot);
  const checks = rules ? robotChecks(robot, rules, heading) : [];
  const kept = checks.filter((check) => check.ok === true).length;
  const broken = checks.filter((check) => check.ok === false).length;
  const speeds = {
    straight: round(motion.straightMmS, 0),
    turn: round(motion.turnRateDegS, 0),
  };
  const mm = words('robots.unit.mm');
  return (
    <section className="robots-facts" aria-label={words('robots.facts')}>
      <RobotDrawing
        robot={robot}
        section={tab === 'motors' || tab === 'more' ? null : tab}
        active={active}
        sensorIndex={sensorAt}
        left={left ?? []}
        ports={tab === 'motors'}
      />
      {problems.length > 0 && (
        <p className="notice notice-warn" data-testid="robot-problems">
          {problems.length === 1
            ? words('robots.problemOne')
            : words('robots.problemMany', { n: problems.length })}
        </p>
      )}
      <div className="robot-numbers">
        <dl className="robot-fact-tiles" data-testid="robot-numbers">
          <Fact
            picture="size"
            word={words('robots.fact.size')}
            unit={mm}
            title={words('robots.footprint')}
          >
            {round(boxWidth(box))} × {round(boxLength(box))}
          </Fact>
          <Fact
            picture="turnRoom"
            word={words('robots.fact.turnRoom')}
            title={words('robots.roomToTurn')}
            unit={mm}
            testId="robot-turning"
          >
            ⌀ {round(2 * turningRadius(robot), 0)}
          </Fact>
          <Fact picture="oneTurn" word={words('robots.wheelTurn')} unit={mm}>
            {round(Math.PI * robot.wheels.diameterMm)}
          </Fact>
          <Fact
            picture="speed"
            word={words('robots.topSpeed')}
            unit={words('robots.unit.mmS')}
            testId="robot-top-speed"
          >
            {round(motion.topStraightMmS, 0)}
          </Fact>
        </dl>
        <PanelFold
          picture="more"
          colour={ROBOT_COLOURS.facts}
          title={words('robots.moreNumbers')}
          open={more}
          onToggle={() => setMore(!more)}
          testId="robot-more-numbers"
        >
          <dl className="robot-fact-lines">
            <dt>{words('robots.footprint')}</dt>
            <dd>
              {words('robots.footprintValue', {
                width: round(boxWidth(box)),
                length: round(boxLength(box)),
                height: round(overallHeight(robot)),
              })}
            </dd>
            <dt>{words('robots.roomToTurn')}</dt>
            <dd>{words('robots.roomValue', { r: round(turningRadius(robot)) })}</dd>
            <dt>{words('robots.motorDegree')}</dt>
            <dd>{words('check.mm', { n: round(motion.mmPerMotorDegree, 3) })}</dd>
            <dt>{words('robots.topSpeed')}</dt>
            <dd>
              {words('robots.topSpeedValue', {
                straight: round(motion.topStraightMmS, 0),
                turn: round(motion.topTurnRateDegS, 0),
              })}
            </dd>
            <dt>{words('robots.drivesAt')}</dt>
            <dd>
              {motion.source === 'auto'
                ? words('robots.drivesAuto', speeds)
                : words('robots.drivesSet', speeds)}
            </dd>
          </dl>
        </PanelFold>
      </div>

      <Action
        picture="model"
        colour={ROBOT_COLOURS.model}
        word={robot.model ? words('robots.modelOpen') : words('robots.modelMake')}
        line={
          robot.model
            ? words('robots.modelFrom', { file: robot.model.fileName })
            : words('robots.modelMakeLine')
        }
        lineId="robot-model-status"
        title={
          robot.model
            ? words('robots.modelMade', { file: robot.model.fileName })
            : words('robots.modelNone')
        }
        onPress={() => onModel(true)}
        testId="robot-model"
      >
        <PageGuide id="robots-model" as="line" />
      </Action>
      {modelOpen && (
        <ModelDialog
          robot={robot}
          onApply={(next) => {
            onChange(next);
            setDone(ROBOT_MEASURES);
          }}
          onClose={() => onModel(false)}
        />
      )}
      <Action
        picture="floorTest"
        colour={ROBOT_COLOURS.floor}
        word={words('robots.floorButton')}
        line={words('robots.floorLine')}
        title={problems.length > 0 ? words('robots.problemOne') : words('robots.floorText')}
        disabled={problems.length > 0}
        onPress={() => setCalibrating(true)}
        testId="robot-calibrate"
      />
      {calibrating && (
        <CalibrateDialog
          robot={robot}
          onApply={(next) => {
            onChange(next);
            setDone(MEASURES.wheels);
          }}
          onClose={() => setCalibrating(false)}
        />
      )}

      <div className="robot-rules">
        <PanelFold
          picture="cup"
          colour={ROBOT_COLOURS.rules}
          title={words('robots.rulesTitle')}
          line={
            rules ? (
              <span className="robot-rules-count" data-broken={broken > 0}>
                {rules.name}&nbsp;·{' '}
                <span>{words('robots.rulesCount', { n: kept, all: checks.length })}</span>
              </span>
            ) : (
              words('robots.noRules')
            )
          }
          open={rulesOpen}
          onToggle={() => setRulesOpen(!rulesOpen)}
          testId="robot-rules-open"
        >
          <label className="field">
            <span className="field-label">{words('robots.checkAgainst')}</span>
            <select
              className="field-input"
              value={rulesId}
              onChange={(event) => setRulesId(event.target.value)}
              data-testid="robot-rules"
            >
              {RULES_PROFILES.map((each) => (
                <option key={each.id} value={each.id}>
                  {each.name}
                </option>
              ))}
              <option value="">{words('robots.noRules')}</option>
            </select>
          </label>
          {rules?.startAreaMm !== null && rules && (
            <label className="field robot-heading">
              <span className="field-label">{words('robots.turnedInStart', { deg: heading })}</span>
              <input
                type="range"
                min={0}
                max={90}
                step={5}
                value={heading}
                onChange={(event) => setHeading(Number(event.target.value))}
                data-testid="robot-heading"
              />
            </label>
          )}
          {rules && (
            <ul className="robot-checks" data-testid="robot-checks">
              {checks.map((check) => (
                <li key={check.id} data-ok={check.ok === null ? 'unknown' : String(check.ok)}>
                  <span className="robot-check-mark" aria-hidden="true">
                    {check.ok === null ? '?' : check.ok ? '✓' : '✗'}
                  </span>
                  <span>
                    <strong>{sayIt(check.label)}</strong>
                    <span className="visually-hidden">
                      {check.ok === null
                        ? words('robots.checkUnknown')
                        : check.ok
                          ? words('robots.checkYes')
                          : words('robots.checkNo')}
                    </span>
                    <br />
                    <span className="muted">{sayIt(check.detail)}</span>
                  </span>
                </li>
              ))}
            </ul>
          )}
          {rules && (
            <details className="robot-rule-quotes">
              <summary>{words('robots.whereFrom')}</summary>
              <ul>
                {rules.quotes.map((quote) => (
                  <li key={quote.rule}>
                    <Say
                      k="robots.ruleQuote"
                      slots={{
                        rule: quote.rule,
                        page: quote.page,
                        // The rule book's own words, in English in every language.
                        text: <span lang="en">{quote.text}</span>,
                      }}
                    />
                  </li>
                ))}
              </ul>
              <p className="muted">{words(rules.note)}</p>
            </details>
          )}
        </PanelFold>
      </div>
    </section>
  );
}
