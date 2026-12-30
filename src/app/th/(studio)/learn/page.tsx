import type { Metadata } from 'next';
import { thaiPage } from '@/app/th/thai-page';
import { LearnMap } from '@/components/learn/LearnMap';
import { PROJECT_NAME } from '@/lib/project';

export const metadata: Metadata = thaiPage('/learn', {
  title: `เรียนเขียนโปรแกรมหุ่นยนต์ ทีละด่าน – ${PROJECT_NAME}`,
  description:
    'หัดเขียนโปรแกรมหุ่นยนต์ LEGO® SPIKE Prime ทีละด่าน: โจทย์สั้น ๆ บนสนาม แก้ด้วยบล็อก แล้วดูหุ่นวิ่งแบบ 3D ไปจนถึงภารกิจแบบ WRO RoboMission',
});

export default function ThaiLearnPage() {
  return <LearnMap />;
}
