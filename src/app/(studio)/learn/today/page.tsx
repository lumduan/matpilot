import type { Metadata } from 'next';
import { Suspense } from 'react';
import { inBoth, shareCard } from '@/app/share';
import { TodayPage } from '@/components/learn/TodayPage';
import { PROJECT_NAME } from '@/lib/project';

const DESCRIPTION =
  'A new small robot problem every day, the same for every child: solve it with blocks and watch the robot do it in 3D.';

export const metadata: Metadata = {
  title: `Today’s level – Learn – ${PROJECT_NAME}`,
  description: DESCRIPTION,
  ...shareCard({
    title: inBoth('Today’s level', 'ด่านวันนี้'),
    description: inBoth(
      DESCRIPTION,
      'โจทย์หุ่นยนต์เล็ก ๆ ข้อใหม่ทุกวัน เด็กทุกคนได้ข้อเดียวกัน ต่อบล็อกแก้โจทย์แล้วดูหุ่นทำใน 3 มิติ',
      ' ',
    ),
  }),
};

/** Today's level (ADR 0055): made in the browser from the date, or from the day in the address. */
export default function TodayLevelPage() {
  return (
    <Suspense fallback={null}>
      <TodayPage />
    </Suspense>
  );
}
