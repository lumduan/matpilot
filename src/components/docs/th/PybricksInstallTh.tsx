'use client';

// from: src/components/docs/PybricksInstall.tsx c68d8c0eac6c

import { TESTED_FIRMWARE_VERSION } from '@/lib/pybricks/baseline';
import { PYBRICKS } from '@/lib/links';
import {
  BlinkIcon,
  CableIcon,
  ComputerIcon,
  HoldButtonIcon,
  ListIcon,
  PowerOffIcon,
} from '../icons';

/**
 * ../PybricksInstall.tsx in Thai (ADR 0029). The steps and their sources are cited there; the
 * installer's own words (its menu items, the device to choose) stay as the installer shows them.
 */
export function PybricksInstallTh({ headingLevel = 2 }: { headingLevel?: 2 | 3 }) {
  const Heading = headingLevel === 2 ? 'h2' : 'h3';
  return (
    <section className="doc-section" id="install-pybricks" aria-labelledby="install-pybricks-title">
      <Heading id="install-pybricks-title">ลง Pybricks ให้ฮับ</Heading>
      <p>
        MatPilot คุยกับฮับที่ใช้ <strong>Pybricks</strong> ซึ่งเป็นเฟิร์มแวร์ฟรีที่ทีม Pybricks สร้างขึ้น
        ลงให้ฮับแค่ครั้งเดียวด้วยสาย USB หลังจากนั้น MatPilot จะเชื่อมต่อผ่าน Bluetooth ตัวติดตั้งของ Pybricks
        เองจะทำให้ทั้งหมด:
      </p>
      <ol className="doc-steps">
        <li>
          <ComputerIcon />
          <div>
            <strong>เปิดตัวติดตั้ง</strong> บนคอมพิวเตอร์ที่มี Chrome หรือ Edge ไปที่{' '}
            <a href={PYBRICKS.app} target="_blank" rel="noopener">
              code.pybricks.com
            </a>{' '}
            เปิดเมนูเครื่องมือ (tools) แล้วเลือก <strong>Install Pybricks Firmware</strong>{' '}
            ตัวติดตั้งจะถามก่อนสองสามข้อ: ฮับ (SPIKE Prime) สัญญาอนุญาต และชื่อที่จะตั้งให้ฮับ
          </div>
        </li>
        <li>
          <PowerOffIcon />
          <div>
            <strong>เตรียมฮับ</strong> ปิดฮับ แล้วถอดสาย USB ออก
          </div>
        </li>
        <li>
          <HoldButtonIcon />
          <div>
            <strong>กดปุ่ม Bluetooth</strong> บนฮับค้างไว้ อย่าเพิ่งปล่อย
          </div>
        </li>
        <li>
          <CableIcon />
          <div>
            <strong>เสียบสาย USB</strong> (micro-USB) ระหว่างฮับกับคอมพิวเตอร์
          </div>
        </li>
        <li>
          <BlinkIcon />
          <div>
            <strong>รอดูไฟ</strong> เมื่อไฟ Bluetooth กะพริบเป็นสีชมพู เขียว น้ำเงิน ให้ปล่อยปุ่ม
          </div>
        </li>
        <li>
          <ListIcon />
          <div>
            <strong>เลือกฮับ</strong> ในหน้าต่างที่เบราว์เซอร์เปิดขึ้นมา เลือก “LEGO Technic Large Hub in DFU
            Mode” แล้วกด Connect รอจนตัวติดตั้งบอกว่าเสร็จแล้ว
          </div>
        </li>
      </ol>
      <p className="doc-actions">
        <a className="button button-primary" href={PYBRICKS.app} target="_blank" rel="noopener">
          เปิดตัวติดตั้ง Pybricks
        </a>
        <a className="button" href={PYBRICKS.installGuide} target="_blank" rel="noopener">
          คู่มือของ Pybricks พร้อมวิดีโอ
        </a>
      </p>
      <ul className="doc-notes">
        <li>
          บน Linux ต้องตั้งค่าก่อน (
          <a href={PYBRICKS.linux} target="_blank" rel="noopener">
            Pybricks บน Linux
          </a>
          ) ส่วนบน Windows ตัวติดตั้งอาจขอให้ติดตั้งไดรเวอร์ USB
        </li>
        <li>
          อยากกลับไปใช้แอปของ LEGO® ใช่ไหม? ในเมนูเครื่องมือเดียวกันมี{' '}
          <strong>Restore official LEGO firmware</strong> ซึ่งทำแบบเดียวกันเลย
        </li>
        <li>
          MatPilot ทดสอบกับ Pybricks v{TESTED_FIRMWARE_VERSION} ตอนเชื่อมต่อ จะแสดงเวอร์ชันที่ฮับของคุณใช้อยู่
          และจะบอกถ้าเป็นเวอร์ชันอื่น
        </li>
      </ul>
    </section>
  );
}
