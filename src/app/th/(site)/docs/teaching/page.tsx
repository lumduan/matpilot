import type { Metadata } from 'next';
import { thaiPage } from '@/app/th/thai-page';
import TeachingDocsTh from '@/components/docs/th/teaching';
import { PROJECT_NAME } from '@/lib/project';

export const metadata: Metadata = thaiPage('/docs/teaching', {
  title: `สอนเขียนโปรแกรมหุ่นยนต์ – คู่มือ – ${PROJECT_NAME}`,
  description:
    'สำหรับครู ผู้ปกครอง และผู้ดูแลชมรม: เรียนเขียนโปรแกรมหุ่นยนต์หนึ่งครั้งในสี่ขั้น แผนของบทเรียนทั้งหมด และทำอย่างไรเมื่อเด็กติด ใช้ฟรี มีภาษาไทยและภาษาอังกฤษ',
});

export default TeachingDocsTh;
