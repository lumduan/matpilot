'use client';

import { useId } from 'react';
import { useColourSensors } from '@/hooks/useColourSensors';
import { useWords } from '@/hooks/useLocale';
import { oneSensorNeeds, type ColourSensors } from '@/lib/learn/real-robot';
import type { LevelCard } from '@/lib/learn/cards';

const CHOICES: readonly ColourSensors[] = [2, 1];

/**
 * How many colour sensors the child's real robot has (src/lib/learn/real-robot.ts; the maintainer's
 * ask of 2026-12-28): the base SPIKE Prime set has one, the robot on the screen two. In unit 0's
 * row on the map and in a level's "Set it up for real", beside the building guide. With one: which
 * to build, and on a level that needs more, what that means for it. `short`: on the map, dots and a
 * number in place of the words.
 */
export function ColourSensorsChoice({
  card = null,
  short = false,
}: {
  card?: LevelCard | null;
  short?: boolean;
}) {
  const words = useWords();
  const name = useId();
  const [count, choose] = useColourSensors();
  const need = oneSensorNeeds(card, count);
  return (
    <fieldset
      className={`learn-sensors${short ? ' learn-sensors-short' : ''}`}
      aria-labelledby={short ? `${name}-title` : undefined}
      data-testid="learn-sensors"
    >
      {short ? (
        // Beside its choices, on the map: Safari keeps a <legend> on the box's top edge, whatever its
        // float says, so there it stood across the border (seen in WebKit, 2026-12-30).
        <span id={`${name}-title`} className="learn-sensors-title">
          {words('learn.sensors.short')}
        </span>
      ) : (
        <legend>{words('learn.sensors.ask')}</legend>
      )}
      {CHOICES.map((each) => (
        <label key={each}>
          <input
            type="radio"
            name={name}
            checked={count === each}
            onChange={() => choose(each)}
            data-testid={`learn-sensors-${each}`}
          />
          {short ? (
            <>
              <span aria-hidden="true" className="learn-sensors-dots">
                {'●'.repeat(each)}
              </span>
              <span aria-hidden="true">{each}</span>
              <span className="visually-hidden">
                {words(each === 1 ? 'learn.sensors.one' : 'learn.sensors.two')}
              </span>
            </>
          ) : (
            words(each === 1 ? 'learn.sensors.one' : 'learn.sensors.two')
          )}
        </label>
      ))}
      {count === 1 && (
        <p className="field-hint" role="status" data-testid="learn-sensors-build">
          {words('learn.sensors.build')}
        </p>
      )}
      {need && (
        <p className="notice" data-testid="learn-sensors-need" data-need={need}>
          {words(need === 'both' ? 'learn.sensors.both' : 'learn.sensors.right')}
        </p>
      )}
    </fieldset>
  );
}
