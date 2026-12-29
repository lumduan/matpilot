import Image from 'next/image';
import { useWords } from '@/hooks/useLocale';
import { COURSE_GUIDE_PAGES, COURSE_GUIDE_URL } from '@/lib/learn/course-robot';

/**
 * The claw robot's building guide (scripts/build-guides/README.md), one press away for a child with
 * the real set: the robot as the guide's last page draws it, and the PDF in a tab of its own. It is
 * in unit 0's row on the map, and in "Set it up for real" on the levels of that robot. It opens
 * without the internet too: the offline copy keeps every file of the site (ADR 0024). `short`: on
 * the map, a small button.
 */
export function BuildingGuide({ short = false }: { readonly short?: boolean }) {
  const words = useWords();
  const size = words('learn.guide.size', { n: COURSE_GUIDE_PAGES });
  return (
    <a
      className={`learn-guide${short ? ' learn-guide-short' : ''}`}
      title={short ? size : undefined}
      href={COURSE_GUIDE_URL}
      target="_blank"
      rel="noopener"
      data-testid="learn-building-guide"
    >
      <Image src="/learn-thumbs/building-guide.webp" width={288} height={216} alt="" />
      <span>
        <strong>{words('learn.guide.title')}</strong>{' '}
        <small className={short ? 'visually-hidden' : undefined}>{size}</small>
      </span>
    </a>
  );
}
