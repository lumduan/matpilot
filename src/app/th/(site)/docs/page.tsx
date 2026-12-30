import type { Metadata } from 'next';
import { thaiPage } from '@/app/th/thai-page';
import DocsHomeTh from '@/components/docs/th/start';
import { PROJECT_NAME } from '@/lib/project';

export const metadata: Metadata = thaiPage('/docs', {
  title: `คู่มือ ${PROJECT_NAME}`,
  description: 'วิธีใช้ MatPilot พร้อมภาพ: บล็อก หุ่นยนต์ สนาม และการเตรียมฮับ',
});

export default DocsHomeTh;
