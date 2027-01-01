'use client';

import Image from 'next/image';
import { useState } from 'react';
import { ButtonPicture, tonedClass } from '@/components/ButtonPicture';
import { Icon } from '@/components/Icon';
import { ClipDialog } from '@/components/learn/LessonClip';
import { useLocale } from '@/hooks/useLocale';
import { clock, lessonFiles, PAGE_GUIDES, type PageGuideId } from '@/lib/learn/lessons/lessons';

/**
 * The clip that shows how to use this page (the maintainer's ask of 2026-12-28), in the lesson
 * clips' player (ADR 0030). `bar` is a small button in the page's top bar, the same place on every
 * page; `card` has the clip's still and length, for a page with nothing on it yet; `line` stands
 * beside the button of the part it is about.
 */
export function PageGuide({ id, as }: { id: PageGuideId; as: 'bar' | 'card' | 'line' }) {
  const { words } = useLocale();
  const [open, setOpen] = useState(false);
  const clip = PAGE_GUIDES[id];
  const time = clock(clip.seconds);
  const title = words(`guide.${id}.title`);
  return (
    <>
      {as === 'card' ? (
        <button
          type="button"
          className="install-clip page-guide-card"
          onClick={() => setOpen(true)}
          data-testid={`page-guide-card-${id}`}
        >
          <span className="install-clip-still">
            <Image src={lessonFiles(clip).thumb} width={400} height={250} alt="" />
            <span className="learn-lesson-play" aria-hidden="true">
              <Icon name="play" />
            </span>
          </span>
          <span className="install-clip-words">
            <strong>{title}</strong>
            <span>{words('guide.about', { time })}</span>
          </span>
        </button>
      ) : (
        <button
          type="button"
          className={`button ${as === 'bar' ? 'button-small ' : ''}page-guide ${tonedClass('help')}`}
          onClick={() => setOpen(true)}
          title={`${title} (${time})`}
          data-testid={`page-guide-${id}`}
        >
          <ButtonPicture name="film" />
          <span className="button-text">{words(as === 'bar' ? 'guide.bar' : 'guide.line')}</span>
        </button>
      )}
      {open && <ClipDialog lesson={clip} title={title} onClose={() => setOpen(false)} />}
    </>
  );
}
