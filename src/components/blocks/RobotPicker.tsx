'use client';

import Link from 'next/link';
import { useWords } from '@/hooks/useLocale';
import { useRobots } from '@/hooks/useRobots';
import type { DriveSource } from '@/lib/blocks/generator';
import { robotProblems, sameRobot, type RobotProfile } from '@/lib/robots/profile';

const NONE = '';

/**
 * The robot this program is for (ADR 0016, D4), beside the tabs. The program keeps its own copy
 * of the robot, so a teammate who opens it gets the same robot; when the robot changes on the
 * Robots page, the copy is updated only when asked.
 */
export function RobotPicker({
  robot,
  drive,
  disabled,
  onChoose,
}: {
  /** The program's copy of its robot. */
  robot: RobotProfile | null;
  drive: { readonly portsFrom: DriveSource; readonly wheelsFrom: DriveSource } | null;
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
    ? `${words('blocks.robot.for', {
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
    </div>
  );
}
