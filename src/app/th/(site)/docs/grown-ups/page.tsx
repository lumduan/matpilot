import type { Metadata } from 'next';
import { thaiPage } from '@/app/th/thai-page';
import GrownUpsDocsTh from '@/components/docs/th/grown-ups';
import { PROJECT_NAME } from '@/lib/project';

export const metadata: Metadata = thaiPage('/docs/grown-ups', {
  title: `สำหรับผู้ใหญ่ – คู่มือ – ${PROJECT_NAME}`,
  description:
    'สำหรับผู้ใหญ่ที่ช่วยดูแล: MatPilot ส่งอะไรไปที่ไหน การบันทึกงานของทีมบน GitHub ผู้ช่วย AI และคีย์ของมัน การใช้ MatPilot โดยไม่มีอินเทอร์เน็ต และการตรวจคอมพิวเตอร์',
});

export default GrownUpsDocsTh;
