'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useState } from 'react';
import { Icon } from '@/components/Icon';
import { useHoverSound } from '@/hooks/useHoverSound';
import { useLocale } from '@/hooks/useLocale';
import { useMakeLevel } from '@/hooks/useMakeLevel';
import { LEVELS, type LevelCard } from '@/lib/learn/cards';
import { MAX_OWN_LEVELS } from '@/lib/learn/own-store';
import { shownTitle, type LevelTexts } from '@/lib/learn/texts';
import { MakeLevelPicture } from './MakeLevelPicture';

/**
 * The top of the Learn map: two picture cards (the maintainer's choice of 2026-12-29, version A of
 * the mockup: a child looks at pictures, not at a page of words). The big one is the next level's
 * own picture, which Start or Carry on opens, with how many levels are passed; the other makes a
 * level at once. Until this browser's progress is read, the big card keeps its room, empty.
 */
export function LearnGo({
  next,
  begun,
  passed,
  loaded,
  levelTexts,
}: {
  /** The level Start or Carry on opens: null until progress is read, and when all are passed. */
  readonly next: LevelCard | null;
  readonly begun: boolean;
  readonly passed: number;
  readonly loaded: boolean;
  readonly levelTexts: LevelTexts | null;
}) {
  const { words } = useLocale();
  const { make, ready, full } = useMakeLevel();
  const [notKept, setNotKept] = useState(false);
  const onPointerEnter = useHoverSound();
  const count = (
    <span className="learn-card-count" data-testid="learn-count">
      <span className="visually-hidden">
        {words('learn.count', { passed, total: LEVELS.length })}
      </span>
      <Icon name="star" />
      <span aria-hidden="true" className="learn-card-meter">
        <span style={{ width: `${(100 * passed) / LEVELS.length}%` }} />
      </span>
      <span aria-hidden="true">
        {passed} / {LEVELS.length}
      </span>
    </span>
  );
  const picture = (id: string) => (
    <Image
      src={`/learn-thumbs/${id}.webp`}
      width={400}
      height={250}
      alt=""
      loading="eager"
      fetchPriority="high"
    />
  );
  return (
    <div className="learn-go">
      {/* The tick is on what stays still: the cards lift under the pointer (useHoverSound). */}
      <div onPointerEnter={onPointerEnter}>
        {!loaded ? (
          <div className="learn-card learn-card-next" aria-hidden="true">
            <span className="learn-card-picture" />
            <span className="learn-card-foot" />
          </div>
        ) : next ? (
          <Link
            href={`/learn/${next.id}`}
            className="learn-card learn-card-next"
            data-testid="learn-continue"
          >
            <span className="learn-card-picture">
              {picture(next.id)}
              <span className="learn-card-play">
                <Icon name="play" />
              </span>
            </span>
            <span className="learn-card-foot">
              <span>
                <strong data-testid="learn-continue-word">
                  {begun ? words('learn.carryOn') : words('learn.start')}
                </strong>{' '}
                <small>
                  {next.number} {shownTitle(next, levelTexts)}
                </small>
              </span>{' '}
              {count}
            </span>
          </Link>
        ) : (
          <a
            href="#learn-projects-title"
            className="learn-card learn-card-next"
            data-testid="learn-all-passed"
          >
            <span className="learn-card-picture">{picture(LEVELS.at(-1)!.id)}</span>
            <span className="learn-card-foot">
              <span>
                <strong>{words('learn.allPassed')}</strong>{' '}
                <small>{words('learn.tryProjects')}</small>
              </span>{' '}
              {count}
            </span>
          </a>
        )}
      </div>
      <div onPointerEnter={onPointerEnter}>
        <button
          type="button"
          className="learn-card learn-card-make"
          onClick={() => setNotKept(!make())}
          disabled={!ready}
          title={full ? words('own.fullHint', { n: MAX_OWN_LEVELS }) : undefined}
          data-testid="learn-make-level"
        >
          <span className="learn-card-picture">
            <MakeLevelPicture />
          </span>
          <span className="learn-card-foot">
            <span>
              <strong>{words('own.make')}</strong> <small>{words('own.makeLine')}</small>
            </span>
          </span>
        </button>
      </div>
      {notKept && (
        <p className="notice notice-error" role="status" data-testid="learn-make-note">
          {words('own.notKeptNew')}
        </p>
      )}
    </div>
  );
}
