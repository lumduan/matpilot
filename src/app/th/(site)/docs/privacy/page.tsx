import type { Metadata } from 'next';
import { thaiPage } from '@/app/th/thai-page';
import PrivacyDocsTh from '@/components/docs/th/privacy';
import { PROJECT_NAME } from '@/lib/project';

export const metadata: Metadata = thaiPage('/docs/privacy', {
  title: `ความเป็นส่วนตัว – คู่มือ – ${PROJECT_NAME}`,
  description:
    'สำหรับผู้ปกครองและครู: MatPilot เก็บอะไรไว้ในเบราว์เซอร์ เมื่อไรที่มีอะไรออกจากเครื่อง และลบอย่างไร ไม่มีบัญชีผู้ใช้ ไม่มีโฆษณา ไม่มีการติดตาม',
});

export default PrivacyDocsTh;
