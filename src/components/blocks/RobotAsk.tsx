'use client';

import { Dialog } from '@/components/Dialog';
import { Icon } from '@/components/Icon';
import { useWords } from '@/hooks/useLocale';
import type { PortsSummary } from '@/lib/blocks/program-robot';
import type { RobotProfile } from '@/lib/robots/profile';

/** At most this many robots get a button of their own in the notice; the Robot choice has all. */
const OFFERED = 3;

/**
 * A program with no robot, on a page whose Robots page has robots (ADR 0016, amendment of
 * 2026-12-18, decision 2): the notice above the blocks says so and offers them, the one last
 * opened on the Robots page first.
 */
export function RobotOffer({
  choices,
  ports,
  disabled,
  onChoose,
  onDismiss,
}: {
  /** The robots to offer, the first the one last opened on the Robots page. */
  choices: readonly RobotProfile[];
  ports: PortsSummary;
  disabled: boolean;
  onChoose: (robot: RobotProfile) => void;
  onDismiss: () => void;
}) {
  const words = useWords();
  const first = choices[0];
  if (!first) return null;
  const { drive } = ports;
  return (
    <p className="notice notice-warn notice-actions" role="status" data-testid="robot-offer">
      <span>
        {drive.from === 'default'
          ? words('blocks.offer.noRobot', { left: drive.left, right: drive.right })
          : words('blocks.offer.noRobotBlocks')}{' '}
        {choices.length === 1
          ? words('blocks.offer.useOne', { name: first.name })
          : words('blocks.offer.useWhich')}
      </span>
      {choices.slice(0, OFFERED).map((robot, index) => (
        <button
          key={robot.id}
          type="button"
          className={index === 0 ? 'button button-small button-primary' : 'button button-small'}
          disabled={disabled}
          onClick={() => onChoose(robot)}
          data-testid="robot-offer-use"
          data-robot={robot.id}
        >
          <Icon name="robot" />
          {words('blocks.offer.use', { name: robot.name })}
        </button>
      ))}
      <button
        type="button"
        className="button button-small"
        onClick={onDismiss}
        data-testid="robot-offer-dismiss"
      >
        {words('blocks.offer.notNow')}
      </button>
    </p>
  );
}

/**
 * Run on the hub with no robot, while the Robots page has robots (ADR 0016, amendment of
 * 2026-12-18, decision 3): which robot is this program for? Each robot, No robot (the wheels then
 * stay where `ports` says), or Cancel (also Escape, ×, or a click outside). Nothing goes to the hub
 * until it is answered. Render only while open.
 */
export function RobotQuestion({
  choices,
  ports,
  onRobot,
  onNoRobot,
  onCancel,
}: {
  choices: readonly RobotProfile[];
  ports: PortsSummary;
  onRobot: (robot: RobotProfile) => void;
  onNoRobot: () => void;
  onCancel: () => void;
}) {
  const words = useWords();
  const { drive } = ports;
  return (
    <Dialog title={words('blocks.ask.title')} onClose={onCancel} testId="robot-question">
      <div className="robot-question">
        <p>{words('blocks.ask.text')}</p>
        <ul className="robot-question-list">
          {choices.map((robot, index) => (
            <li key={robot.id}>
              <button
                type="button"
                className={index === 0 ? 'button button-primary' : 'button'}
                onClick={() => onRobot(robot)}
                // The robot last opened on the Robots page: Enter runs the program for it.
                data-autofocus={index === 0 ? true : undefined}
                data-testid="robot-question-robot"
                data-robot={robot.id}
              >
                <Icon name="robot" />
                <span className="robot-question-name">{robot.name}</span>
                <span className="robot-question-ports">
                  {words('blocks.ask.robotPorts', {
                    left: robot.drive.left,
                    right: robot.drive.right,
                  })}
                </span>
              </button>
            </li>
          ))}
          <li>
            <button
              type="button"
              className="button"
              onClick={onNoRobot}
              data-testid="robot-question-none"
            >
              {drive.from === 'blocks'
                ? words('blocks.ask.noneBlocks', { left: drive.left, right: drive.right })
                : words('blocks.ask.none', { left: drive.left, right: drive.right })}
            </button>
          </li>
        </ul>
        <div className="button-row">
          <button
            type="button"
            className="button"
            onClick={onCancel}
            data-testid="robot-question-cancel"
          >
            {words('blocks.cancel')}
          </button>
        </div>
      </div>
    </Dialog>
  );
}
