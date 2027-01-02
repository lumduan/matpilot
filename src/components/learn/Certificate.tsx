'use client';

import { useEffect, useRef } from 'react';
import { Icon } from '@/components/Icon';
import { useCertificatePicture } from '@/hooks/useCertificatePicture';
import { useLearnerName } from '@/hooks/useLearn';
import { useLearners } from '@/hooks/useLearners';
import { useLevelTexts } from '@/hooks/useLevelTexts';
import { useLocale, useWords } from '@/hooks/useLocale';
import { DATE_LOCALES } from '@/lib/i18n/locales';
import { shownTitle } from '@/lib/learn/texts';
import type { LevelCard } from '@/lib/learn/cards';
import { faceOf } from '@/lib/learn/learners';
import {
  MAX_NAME_LENGTH,
  certificateLevels,
  certificateResult,
  type Progress,
} from '@/lib/learn/progress';
import { PROJECT_NAME } from '@/lib/project';
import { LearnerFace } from './LearnerFace';
import { LevelThumb } from './LevelThumb';

/** What a certificate is for: a unit of the course, or a project (ADR 0033 D4), in the words shown. */
export interface CertificateOf {
  /** "Unit 4: Lines", "Project 1: Staying in the lane". */
  readonly title: string;
  /** What it teaches, in a sentence. */
  readonly about: string;
  readonly levels: readonly LevelCard[];
  /** The levels' list's name: "The unit's levels". */
  readonly levelsLabel: string;
}

/**
 * A certificate for a finished unit (ADR 0022) or project (ADR 0033 D4), to print: the child's
 * drawn face and name (typed here, kept in this browser only), the unit or project, its stars, the
 * date, and its levels. Also saved as a picture, to keep on a phone or to send to a grandparent.
 */
export function Certificate({
  of,
  progress,
  onClose,
}: {
  of: CertificateOf;
  progress: Progress;
  onClose: () => void;
}) {
  const [name, setName] = useLearnerName();
  const { current } = useLearners();
  const words = useWords();
  const { locale } = useLocale();
  const levelTexts = useLevelTexts();
  const paper = useRef<HTMLDivElement>(null);
  const picture = useCertificatePicture(paper);
  // While it is open, Print prints it alone (globals.css).
  useEffect(() => {
    document.body.classList.add('certificate-shown');
    return () => document.body.classList.remove('certificate-shown');
  }, []);
  // Thai dates read in the Thai way, with the Buddhist year (12 ธันวาคม 2569).
  const date = new Date().toLocaleDateString(DATE_LOCALES[locale], {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
  const levels = certificateLevels(progress, of.levels);
  const result = certificateResult(progress, of.levels);
  const five = Math.round((result.stars / result.most) * 5);
  const stars = `${'★'.repeat(five)}${'☆'.repeat(5 - five)} ${words('cert.stars', { stars: result.stars, most: result.most, levels: result.levels })}`;
  const savePicture = () =>
    void picture.save(
      `matpilot-certificate-${levels[0]?.number?.split('-')[0] ?? 'learn'}.png`,
      {
        brand: words('cert.brand', { name: PROJECT_NAME }),
        title: words('cert.title'),
        says: words('cert.says'),
        name: name.trim(),
        finished: words('cert.finished'),
        what: of.title,
        about: of.about,
        stars,
        date,
        site: 'matpilot.org',
      },
      levels.map((level) => ({
        id: level.id,
        label: `${level.number} ${shownTitle(level, levelTexts)}`,
      })),
    );
  return (
    <div
      className="learn-certificate-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="certificate-title"
      data-testid="learn-certificate"
    >
      <div className="learn-certificate" ref={paper}>
        <p className="learn-certificate-brand">{words('cert.brand', { name: PROJECT_NAME })}</p>
        <h2 id="certificate-title">
          <Icon name="medal" /> {words('cert.title')}
        </h2>
        <p>{words('cert.says')}</p>
        <LearnerFace face={faceOf(current)} />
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
          {stars}
        </p>
        <ul className="learn-certificate-levels" aria-label={of.levelsLabel}>
          {levels.map((level) => (
            <li key={level.id}>
              <span className="learn-thumb">
                <LevelThumb level={level} />
              </span>
              <span>
                {level.number} {shownTitle(level, levelTexts)}
              </span>
            </li>
          ))}
        </ul>
        <p className="learn-certificate-date">{date}</p>
        <div className="learn-certificate-actions">
          <button
            type="button"
            className="button button-primary"
            onClick={savePicture}
            disabled={picture.state === 'making'}
            data-testid="learn-certificate-picture"
          >
            <Icon name="backup" /> {words('cert.picture')}
          </button>
          <button
            type="button"
            className="button"
            onClick={() => window.print()}
            data-testid="learn-certificate-print"
          >
            {words('cert.print')}
          </button>
          <button type="button" className="button" onClick={onClose}>
            {words('cert.close')}
          </button>
        </div>
        <p className="learn-certificate-actions learn-certificate-said" role="status">
          {picture.state === 'saved' && words('cert.pictureSaved')}
          {picture.state === 'failed' && words('cert.pictureFailed')}
        </p>
        <p className="field-hint learn-certificate-actions">{words('cert.private')}</p>
      </div>
    </div>
  );
}
