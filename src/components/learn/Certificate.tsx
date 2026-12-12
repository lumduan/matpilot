'use client';

import { Icon } from '@/components/Icon';
import { useLearnerName } from '@/hooks/useLearn';
import { useLevelTexts } from '@/hooks/useLevelTexts';
import { useLocale, useWords } from '@/hooks/useLocale';
import type { WordKey } from '@/lib/i18n/words';
import { shownLevel } from '@/lib/learn/texts';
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
  const words = useWords();
  const { locale } = useLocale();
  const levelTexts = useLevelTexts();
  // Thai dates read in the Thai way, with the Buddhist year (12 ธันวาคม 2569).
  const date = new Date().toLocaleDateString(locale === 'th' ? 'th-TH' : 'en-GB', {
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
        <p className="learn-certificate-brand">{words('cert.brand', { name: PROJECT_NAME })}</p>
        <h2 id="certificate-title">
          <Icon name="medal" /> {words('cert.title')}
        </h2>
        <p>{words('cert.says')}</p>
        <label className="learn-certificate-name">
          <span className="visually-hidden">{words('cert.name')}</span>
          <input
            value={name}
            maxLength={MAX_NAME_LENGTH}
            placeholder={words('cert.name')}
            onChange={(event) => setName(event.target.value)}
            data-testid="learn-certificate-name"
          />
        </label>
        <p>
          {words('cert.finished')}{' '}
          <strong>
            {words('cert.unit', {
              n: unit.number,
              title: words(`unit.${unit.id}.title` as WordKey),
            })}
          </strong>
        </p>
        <p className="learn-certificate-about">{words(`unit.${unit.id}.about` as WordKey)}</p>
        <p className="learn-certificate-stars" data-testid="learn-certificate-stars">
          {'★'.repeat(Math.round((result.stars / result.most) * 5))}
          {'☆'.repeat(5 - Math.round((result.stars / result.most) * 5))}{' '}
          {words('cert.stars', { stars: result.stars, most: result.most, levels: result.levels })}
        </p>
        <ul className="learn-certificate-levels" aria-label={words('cert.levels')}>
          {unit.levels.map((level) => (
            <li key={level.id}>
              <span className="learn-thumb">
                <LevelThumb level={level} />
              </span>
              <span>
                {levelNumber(level)} {shownLevel(level, levelTexts).title}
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
            {words('cert.print')}
          </button>
          <button type="button" className="button" onClick={onClose}>
            {words('cert.close')}
          </button>
        </div>
        <p className="field-hint learn-certificate-actions">{words('cert.private')}</p>
      </div>
    </div>
  );
}
