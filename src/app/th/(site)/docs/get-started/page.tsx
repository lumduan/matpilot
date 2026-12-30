import type { Metadata } from 'next';
import { thaiPage } from '@/app/th/thai-page';
import GetStartedTh from '@/components/docs/th/get-started';
import { PROJECT_NAME } from '@/lib/project';

export const metadata: Metadata = thaiPage('/docs/get-started', {
  title: `เริ่มต้นใช้งาน และลง Pybricks ให้ฮับ – คู่มือ – ${PROJECT_NAME}`,
  description:
    'ของที่ต้องใช้ การลง Pybricks ให้ฮับ SPIKE Prime การเชื่อมต่อ โปรแกรมแรกของคุณ และการเตรียม LEGO MINDSTORMS EV3',
});

export default GetStartedTh;
