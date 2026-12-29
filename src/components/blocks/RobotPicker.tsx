'use client';

import Link from 'next/link';
import { Fragment } from 'react';
import { Icon } from '@/components/Icon';
import { Say } from '@/components/Say';
import { useWords } from '@/hooks/useLocale';
import { useRobots } from '@/hooks/useRobots';
import type { ProgramDrive } from '@/lib/blocks/generator';
import type { PortMove, PortsSummary } from '@/lib/blocks/program-robot';
import { robotProblems, sameRobot, type RobotProfile } from '@/lib/robots/profile';

const NONE = '';

/**
 * The ports the program will use, always beside the Robot choice (ADR 0016, amendment of
 * 2026-12-18, decision 1): the wheels' and where they come from, then the sensors and other
 * motors its blocks use. Without a robot the wheels are MatPilot's default, shown as a warning:
 * a robot wired another way drives the wrong way.
 */
function RobotPorts({ summary, onTracks }: { summary: PortsSummary; onTracks: boolean }) {
  const words = useWords();
  const { drive, robotName } = summary;
  const title =
    drive.from === 'default'
      ? words('blocks.ports.defaultTitle', { left: drive.left, right: drive.right })
      : drive.from === 'blocks'
        ? words('blocks.ports.blocksTitle', { left: drive.left, right: drive.right })
        : words('blocks.ports.robotTitle', {
            name: robotName ?? '',
            left: drive.left,
            right: drive.right,
          });
  return (
    <p
      className="robot-ports"
      title={title}
      data-testid="robot-ports"
      data-from={drive.from}
      data-warn={summary.warn}
      data-left={drive.left}
      data-right={drive.right}
    >
      <span className="visually-hidden">{words('blocks.ports.label')}: </span>
      {summary.warn && <Icon name="warning" />}
      <span className="robot-ports-wheels" data-testid="robot-ports-wheels">
        {words(onTracks ? 'tracks.ports' : 'blocks.ports.wheels', {
          left: drive.left,
          right: drive.right,
        })}
      </span>
      <span className="robot-ports-from" data-testid="robot-ports-from">
        {drive.from === 'default'
          ? words('blocks.ports.fromDefault')
          : drive.from === 'blocks'
            ? words('blocks.ports.fromBlocks')
            : words('blocks.ports.fromRobot')}
      </span>
      {summary.devices.map((each) => (
        <span
          key={each.kind}
          className="robot-ports-device"
          data-testid={`robot-ports-${each.kind}`}
          data-ports={each.ports.map((port) => port.port).join('')}
        >
          <Say
            k={`blocks.ports.${each.kind}`}
            slots={{
              ports: each.ports.map((port, index) => (
                <Fragment key={port.port}>
                  {index > 0 && ', '}
                  {port.origin === 'not-on-robot' ? (
                    <span
                      className="robot-ports-off"
                      title={words('blocks.ports.notOnRobot', {
                        name: robotName ?? '',
                        device: words(`blocks.ports.device.${each.kind}`),
                        port: port.port,
                      })}
                      data-testid="robot-ports-off"
                    >
                      {port.port}
                    </span>
                  ) : (
                    port.port
                  )}
                </Fragment>
              )),
            }}
          />
        </span>
      ))}
    </p>
  );
}

/** Another robot was chosen: the blocks on the old robot's ports that can move to the new one's. */
export interface RobotMoveOffer {
  /** The robot the blocks' ports were for. */
  readonly from: string;
  /** The robot now chosen. */
  readonly to: string;
  readonly moves: readonly PortMove[];
  readonly onMove: () => void;
  readonly onDismiss: () => void;
}

/**
 * "Move these blocks to …'s ports?", beside the ports (ADR 0016, amendment of 2026-12-19): offered
 * after another robot is chosen while blocks are on the old robot's ports, never done by itself.
 * Move is one change, which Undo takes back; Not now keeps every port.
 */
function RobotMove({ offer, disabled }: { offer: RobotMoveOffer; disabled: boolean }) {
  const words = useWords();
  const moves = offer.moves.map((move) => `${move.from} → ${move.to}`).join(', ');
  return (
    <span
      className="robot-move"
      role="group"
      aria-label={words('blocks.move.ask', { name: offer.to })}
      title={words('blocks.move.title', { old: offer.from, name: offer.to, moves })}
      data-testid="robot-move"
      data-moves={offer.moves.map((move) => `${move.from}${move.to}`).join(' ')}
    >
      <span className="robot-move-ask">{words('blocks.move.ask', { name: offer.to })}</span>
      <span className="robot-move-list">{moves}</span>
      <button
        type="button"
        className="button button-small"
        disabled={disabled}
        onClick={offer.onMove}
        data-testid="robot-move-yes"
      >
        {words('blocks.move.yes')}
      </button>
      <button
        type="button"
        className="button button-small"
        onClick={offer.onDismiss}
        data-testid="robot-move-dismiss"
      >
        {words('blocks.offer.notNow')}
      </button>
    </span>
  );
}

/**
 * The robot this program is for (ADR 0016, D4), beside the tabs. The program keeps its own copy
 * of the robot, so a teammate who opens it gets the same robot; when the robot changes on the
 * Robots page, the copy is updated only when asked.
 */
export function RobotPicker({
  robot,
  drive,
  ports,
  move,
  disabled,
  onChoose,
}: {
  /** The program's copy of its robot. */
  robot: RobotProfile | null;
  drive: ProgramDrive | null;
  /** The ports the program will use (src/lib/blocks/program-robot.ts). */
  ports: PortsSummary;
  /** Blocks to move to the robot just chosen, or `null` (ADR 0016, amendment of 2026-12-19). */
  move: RobotMoveOffer | null;
  disabled: boolean;
  onChoose: (robot: RobotProfile | null) => void;
}) {
  const library = useRobots();
  const words = useWords();
  const saved = robot ? library.robots.find((each) => each.id === robot.id) : undefined;
  const changed = robot && saved && !sameRobot(robot, saved) && robotProblems(saved).length === 0;
  // The blocks' own words stay English (ADR 0029, D5 step 3).
  const fromBlocks = [
    drive?.portsFrom === 'blocks' ? '“set movement motors”' : null,
    drive?.wheelsFrom === 'blocks' ? '“set wheel size”' : null,
  ].filter(Boolean);
  const title = robot
    ? `${words(robot.tracks ? 'tracks.robotFor' : 'blocks.robot.for', {
        name: robot.name,
        left: robot.drive.left,
        right: robot.drive.right,
        diameter: robot.wheels.diameterMm,
        track: robot.wheels.trackMm,
      })}${
        fromBlocks.length > 0
          ? ` ${words('blocks.robot.blocksWin', {
              blocks: fromBlocks.join(` ${words('blocks.and')} `),
            })}`
          : ''
      }`
    : words('blocks.robot.choose');
  return (
    <div className="robot-picker" data-testid="robot-picker">
      <label className="robot-picker-label" title={title}>
        <span className="robot-picker-name">{words('blocks.robot.label')}</span>
        <select
          className="robot-picker-select"
          value={robot?.id ?? NONE}
          disabled={disabled}
          onChange={(event) => {
            const id = event.target.value;
            if (id === NONE) onChoose(null);
            else if (id !== robot?.id || !saved) {
              const chosen = library.robots.find((each) => each.id === id);
              if (chosen) onChoose(chosen);
            }
          }}
          data-testid="robot-picker-select"
        >
          <option value={NONE}>{words('blocks.robot.none')}</option>
          {library.robots.map((each) => {
            const broken = robotProblems(each).length > 0;
            return (
              <option key={each.id} value={each.id} disabled={broken}>
                {each.name}
                {broken ? ` ${words('blocks.robot.broken')}` : ''}
              </option>
            );
          })}
          {robot && !saved && (
            <option value={robot.id}>
              {words('blocks.robot.fromProgram', { name: robot.name })}
            </option>
          )}
        </select>
      </label>
      {changed && (
        <button
          type="button"
          className="button button-small"
          disabled={disabled}
          onClick={() => saved && onChoose(saved)}
          title={words('blocks.robot.changed', { name: robot.name })}
          data-testid="robot-picker-update"
        >
          {words('blocks.robot.update')}
        </button>
      )}
      {robot && !saved && (
        <button
          type="button"
          className="button button-small"
          onClick={() => library.save(robot)}
          title={words('blocks.robot.keepTitle')}
          data-testid="robot-picker-keep"
        >
          {words('blocks.robot.keep')}
        </button>
      )}
      {library.robots.length === 0 && !robot && (
        <Link href="/robot" className="robot-picker-link">
          {words('blocks.robot.make')}
        </Link>
      )}
      {robot && fromBlocks.length > 0 && (
        <span className="robot-picker-note" data-testid="robot-picker-note">
          {words('blocks.robot.blocksWinShort')}
        </span>
      )}
      <RobotPorts summary={ports} onTracks={robot?.tracks !== undefined} />
      {move && <RobotMove offer={move} disabled={disabled} />}
    </div>
  );
}
