'use client';

import { Icon } from '@/components/Icon';
import { useLearnerName } from '@/hooks/useLearn';
import { levelNumber } from '@/lib/learn/course';
import type { Unit } from '@/lib/learn/level';
import { MAX_NAME_LENGTH, type UnitResult } from '@/lib/learn/progress';
import { PROJECT_NAME } from '@/lib/project';
import { LevelThumb } from './LevelThumb';

/**
 * A certificate for a finished unit (ADR 0022), to print: the child's name (typed here, kept in
 * this browser only), the unit, its stars, the date, and the unit's levels.
 */
export function Certificate({
  unit,
  result,
  onClose,
}: {
  unit: Unit;
  result: UnitResult;
  onClose: () => void;
}) {
  const [name, setName] = useLearnerName();
  const date = new Date().toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
  return (
    <div
      className="learn-certificate-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="certificate-title"
      data-testid="learn-certificate"
    >
      <div className="learn-certificate">
        <p className="learn-certificate-brand">{PROJECT_NAME} · Learn</p>
        <h2 id="certificate-title">
          <Icon name="medal" /> Certificate
        </h2>
        <p>This certificate says that</p>
        <label className="learn-certificate-name">
          <span className="visually-hidden">Your name</span>
          <input
            value={name}
            maxLength={MAX_NAME_LENGTH}
            placeholder="Your name"
            onChange={(event) => setName(event.target.value)}
            data-testid="learn-certificate-name"
          />
        </label>
        <p>
          has finished{' '}
          <strong>
            Unit {unit.number}: {unit.title}
          </strong>
        </p>
        <p className="learn-certificate-about">{unit.about}</p>
        <p className="learn-certificate-stars" data-testid="learn-certificate-stars">
          {'★'.repeat(Math.round((result.stars / result.most) * 5))}
          {'☆'.repeat(5 - Math.round((result.stars / result.most) * 5))} {result.stars} of{' '}
          {result.most} stars, in {result.levels} levels
        </p>
        <ul className="learn-certificate-levels" aria-label="The unit's levels">
          {unit.levels.map((level) => (
            <li key={level.id}>
              <span className="learn-thumb">
                <LevelThumb level={level} />
              </span>
              <span>
                {levelNumber(level)} {level.title}
              </span>
            </li>
          ))}
        </ul>
        <p className="learn-certificate-date">{date}</p>
        <div className="learn-certificate-actions">
          <button
            type="button"
            className="button button-primary"
            onClick={() => window.print()}
            data-testid="learn-certificate-print"
          >
            Print
          </button>
          <button type="button" className="button" onClick={onClose}>
            Close
          </button>
        </div>
        <p className="field-hint learn-certificate-actions">
          The name stays in this browser: it is not sent anywhere.
        </p>
      </div>
    </div>
  );
}
