'use client';

import Image from 'next/image';
import { useState } from 'react';
import { Icon } from '@/components/Icon';
import { ClipDialog } from '@/components/learn/LessonClip';
import { useLocale } from '@/hooks/useLocale';
import { clock, INSTALL_CLIP, lessonFiles } from '@/lib/learn/lessons/lessons';

/**
 * The clip that shows how to put Pybricks on a hub (the maintainer's ask of 2026-12-23): a wide
 * button with its still and its length, which opens the lesson clips' player (ADR 0030). It is in
 * PybricksInstall, so on the home page and in Docs › Get started, above the same steps in words.
 */
export function InstallClip() {
  const { words } = useLocale();
  const [open, setOpen] = useState(false);
  const time = clock(INSTALL_CLIP.seconds);
  return (
    <>
      <button
        type="button"
        className="install-clip"
        onClick={() => setOpen(true)}
        data-testid="install-clip"
      >
        <span className="install-clip-still">
          <Image src={lessonFiles(INSTALL_CLIP).thumb} width={400} height={250} alt="" />
          <span className="learn-lesson-play" aria-hidden="true">
            <Icon name="play" />
          </span>
        </span>
        <span className="install-clip-words">
          <strong>{words('installClip.watch')}</strong>
          <span>{words('installClip.about', { time })}</span>
        </span>
      </button>
      {open && (
        <ClipDialog
          lesson={INSTALL_CLIP}
          title={words('installClip.title')}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}
