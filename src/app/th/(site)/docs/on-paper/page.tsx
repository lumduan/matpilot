import type { Metadata } from 'next';
import { thaiPage } from '@/app/th/thai-page';
import OnPaperDocsTh from '@/components/docs/th/on-paper';
import { PROJECT_NAME } from '@/lib/project';

export const metadata: Metadata = thaiPage('/docs/on-paper', {
  title: `เรียนเขียนโปรแกรมบนกระดาษ – คู่มือ – ${PROJECT_NAME}`,
  description:
    'เขียนโปรแกรมหุ่นยนต์โดยไม่ใช้คอมพิวเตอร์: พิมพ์บล็อก พื้นตาราง และหุ่นยนต์กระดาษ ตัดออกมาแล้วเล่นสี่เกม จะมีเด็กสามคนหรือสามสิบคนก็ได้ ใช้ฟรี มีภาษาไทยและภาษาอังกฤษ',
});

export default OnPaperDocsTh;
