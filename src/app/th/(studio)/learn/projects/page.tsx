import type { Metadata } from 'next';
import { thaiPage } from '@/app/th/thai-page';
import { ProjectsPage } from '@/components/learn/ProjectPage';
import { PROJECT_NAME } from '@/lib/project';

export const metadata: Metadata = thaiPage('/learn/projects', {
  title: `โปรเจกต์หุ่นยนต์ – เรียน – ${PROJECT_NAME}`,
  description:
    'โปรเจกต์ที่คู่กับวิดีโอของ MatPilot: เทคโนโลยีจริงหนึ่งอย่าง ไม่กี่ด่านให้เขียนโปรแกรมแบบเล็ก ๆ ของมันใน 3D แล้วลองกับหุ่น LEGO® SPIKE Prime',
});

export default function ThaiLearnProjectsPage() {
  return <ProjectsPage />;
}
