'use client';

// from: src/components/docs/PybricksCredit.tsx 7e2ddabef751

import { MATPILOT_SOURCE, PYBRICKS } from '@/lib/links';
import { HeartIcon } from '../icons';

/**
 * ../PybricksCredit.tsx in Thai (ADR 0029): the same facts and the same links, from the same
 * sources (cited there). Pybricks' names (DriveBase, Motor, ColorSensor) stay as they are.
 */
export function PybricksCreditTh({ headingLevel = 2 }: { headingLevel?: 2 | 3 }) {
  const Heading = headingLevel === 2 ? 'h2' : 'h3';
  return (
    <section className="doc-credit" id="pybricks" aria-labelledby="pybricks-title">
      <Heading id="pybricks-title">สร้างบน Pybricks</Heading>
      <p>
        ถ้าไม่มี{' '}
        <a href={PYBRICKS.site} target="_blank" rel="noopener">
          <strong>Pybricks</strong>
        </a>{' '}
        ก็จะไม่มี MatPilot Pybricks เป็นซอฟต์แวร์ฟรีและโอเพนซอร์สสำหรับฮับ LEGO® สร้างโดย Laurens Valk และ
        David Lechner ร่วมกับผู้ช่วยพัฒนาจากทั่วโลก Pybricks ทำส่วนที่ยาก ส่วน MatPilot เพิ่มบล็อก หุ่นยนต์
        และสนามต่อยอดขึ้นไป:
      </p>
      <ul className="doc-credit-list">
        <li>
          <strong>เฟิร์มแวร์ในฮับของคุณ</strong> คือ Pybricks มันรันทุกโปรแกรม และดูแลให้มอเตอร์กับเซนเซอร์ทำงาน
        </li>
        <li>
          <strong>การเชื่อมต่อและการรันโปรแกรม</strong> ใช้โปรโตคอลของ Pybricks แบบเดียวกับที่แอปของ Pybricks
          เองคุยกับฮับ
        </li>
        <li>
          <strong>ทุกบล็อกสร้างโค้ด Python ของ Pybricks</strong>: <code>DriveBase</code>,{' '}
          <code>Motor</code>, <code>ColorSensor</code> และอื่น ๆ เป็นชื่อของ Pybricks
        </li>
        <li>
          <strong>คอมไพเลอร์ของ Pybricks</strong> แปลง Python นั้นเป็นโค้ดที่ฮับรันได้ ในเบราว์เซอร์ของคุณเลย
        </li>
      </ul>
      <p>
        เฟิร์มแวร์และ Python ของ Pybricks ซึ่งเป็นส่วนที่ MatPilot ใช้ ฟรีสำหรับทุกคน และจะฟรีต่อไปได้ก็เพราะผู้สนับสนุน
        ถ้า MatPilot ช่วยทีมของคุณได้ โปรด{' '}
        <a href={PYBRICKS.sponsor} target="_blank" rel="noopener">
          สนับสนุน Pybricks บน GitHub
        </a>{' '}
        หรือ{' '}
        <a href={PYBRICKS.patreon} target="_blank" rel="noopener">
          บน Patreon
        </a>
      </p>
      <p className="doc-actions">
        <a className="button" href={PYBRICKS.site} target="_blank" rel="noopener">
          pybricks.com
        </a>
        <a className="button" href={PYBRICKS.github} target="_blank" rel="noopener">
          Pybricks บน GitHub
        </a>
        <a className="button" href={PYBRICKS.sponsor} target="_blank" rel="noopener">
          <HeartIcon />
          สนับสนุน Pybricks
        </a>
      </p>
      <p className="muted">
        MatPilot ไม่ได้สร้างโดยทีม Pybricks ถ้ามีคำถามเกี่ยวกับ MatPilot โปรดถาม{' '}
        <a href={`${MATPILOT_SOURCE}/issues`} target="_blank" rel="noopener">
          ที่ GitHub ของ MatPilot
        </a>{' '}
        ไม่ใช่ถามทีม Pybricks
      </p>
    </section>
  );
}
