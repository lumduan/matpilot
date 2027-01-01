import type { Metadata } from 'next';
import { thaiPage } from '@/app/th/thai-page';
import UnitsDocsTh from '@/components/docs/th/units';
import { PROJECT_NAME } from '@/lib/project';

export const metadata: Metadata = thaiPage('/docs/teaching/units', {
  title: `แผ่นสอนเขียนโปรแกรมหุ่นยนต์ทีละบท – คู่มือ – ${PROJECT_NAME}`,
  description:
    'แผ่นพิมพ์สำหรับครูและผู้ปกครอง บทละหนึ่งแผ่น: กิจกรรมสองนาทีที่ไม่ใช้คอมพิวเตอร์ คำถามที่ควรถามเด็ก และจุดที่พลาดง่าย ใช้ฟรี มีภาษาไทยและภาษาอังกฤษ',
});

export default UnitsDocsTh;
