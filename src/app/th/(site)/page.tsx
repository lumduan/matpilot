import type { Metadata } from 'next';
import HomePage from '@/app/(site)/page';
import { thaiPage } from '@/app/th/thai-page';
import { PROJECT_NAME } from '@/lib/project';

export const metadata: Metadata = thaiPage('/', {
  title: `${PROJECT_NAME}: เขียนโปรแกรมหุ่นยนต์ด้วยบล็อก ลองบนสนาม 3D`,
  description:
    'เขียนโปรแกรมหุ่นยนต์ LEGO® SPIKE Prime ด้วยบล็อก ลองวิ่งบนสนาม 3D และเรียนไปทีละด่าน ใช้ฟรีในเบราว์เซอร์ กับฮับที่ลง Pybricks ยังไม่มีหุ่นก็เล่นได้',
});

export default function ThaiHomePage() {
  return <HomePage />;
}
