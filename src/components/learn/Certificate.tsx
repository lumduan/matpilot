'use client';

import { useEffect } from 'react';
import { Icon } from '@/components/Icon';
import { useLearnerName } from '@/hooks/useLearn';
import { useLevelTexts } from '@/hooks/useLevelTexts';
import { useLocale, useWords } from '@/hooks/useLocale';
import { shownLevel } from '@/lib/learn/texts';
import type { Level } from '@/lib/learn/level';
import { placeNumber } from '@/lib/learn/projects';
import { MAX_NAME_LENGTH, type UnitResult } from '@/lib/learn/progress';
import { PROJECT_NAME } from '@/lib/project';
import { LevelThumb } from './LevelThumb';

/** What a certificate is for: a unit of the course, or a project (ADR 0033 D4), in the words shown. */
export interface CertificateOf {
  /** "Unit 4: Lines", "Project 1: Staying in the lane". */
  readonly title: string;
  /** What it teaches, in a sentence. */
  readonly about: string;
  readonly levels: readonly Level[];
  /** The levels' list's name: "The unit's levels". */
  readonly levelsLabel: string;
}

/**
 * A certificate for a finished unit (ADR 0022) or project (ADR 0033 D4), to print: the child's
 * name (typed here, kept in this browser only), the unit or project, its stars, the date, and its
 * levels.
 */
export function Certificate({
  of,
  result,
  onClose,
}: {
  of: CertificateOf;
  result: UnitResult;
  onClose: () => void;
}) {
  const [name, setName] = useLearnerName();
  const words = useWords();
  const { locale } = useLocale();
  const levelTexts = useLevelTexts();
  // While it is open, Print prints it alone (globals.css).
  useEffect(() => {
    document.body.classList.add('certificate-shown');
    return () => document.body.classList.remove('certificate-shown');
  }, []);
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
          {words('cert.finished')} <strong>{of.title}</strong>
        </p>
        <p className="learn-certificate-about">{of.about}</p>
        <p className="learn-certificate-stars" data-testid="learn-certificate-stars">
          {'★'.repeat(Math.round((result.stars / result.most) * 5))}
          {'☆'.repeat(5 - Math.round((result.stars / result.most) * 5))}{' '}
          {words('cert.stars', { stars: result.stars, most: result.most, levels: result.levels })}
        </p>
        <ul className="learn-certificate-levels" aria-label={of.levelsLabel}>
          {of.levels.map((level) => (
            <li key={level.id}>
              <span className="learn-thumb">
                <LevelThumb level={level} />
              </span>
              <span>
                {placeNumber(level)} {shownLevel(level, levelTexts).title}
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
