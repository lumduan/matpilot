import type { Metadata } from 'next';
import { inBoth, shareCard } from '@/app/share';
import { DrawPage } from '@/components/learn/DrawPage';
import { PROJECT_NAME } from '@/lib/project';

const DESCRIPTION =
  'Drive a robot with blocks and it leaves a coloured line: draw a star, a flower or anything you like, and keep the picture.';

export const metadata: Metadata = {
  title: `Draw with the robot – Learn – ${PROJECT_NAME}`,
  description: DESCRIPTION,
  ...shareCard({
    title: inBoth('Draw with the robot', 'วาดรูปด้วยหุ่น'),
    description: inBoth(
      DESCRIPTION,
      'ต่อบล็อกให้หุ่นขับแล้วทิ้งเส้นสีไว้ วาดดาว ดอกไม้ หรืออะไรก็ได้ แล้วเก็บรูปไว้',
      ' ',
    ),
  }),
};

/** Draw with the robot (ADR 0059): a page to play on, with no goal. */
export default function DrawWithTheRobotPage() {
  return <DrawPage />;
}
