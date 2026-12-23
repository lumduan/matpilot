'use client';

// from: src/components/docs/PybricksInstall.tsx ffae33de0ae6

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
import { InstallClip } from '../InstallClip';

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
      <InstallClip />
      <ol className="doc-steps">
        <li>
          <ComputerIcon />
          <div>
            <strong>เปิดตัวติดตั้ง</strong> บนคอมพิวเตอร์ที่มี Chrome หรือ Edge ไปที่{' '}
            <a href={PYBRICKS.app} target="_blank" rel="noopener">
              code.pybricks.com
            </a>{' '}
            แล้วปิดกล่องแนะนำหน้าเว็บ ในเมนูทางซ้าย ใต้คำว่า Firmware เลือก{' '}
            <strong>Install Pybricks firmware</strong> ถ้าไม่เห็นเมนู ให้กดรูปฟันเฟือง
          </div>
        </li>
        <li>
          <ListIcon />
          <div>
            <strong>ตอบคำถามของตัวติดตั้ง</strong> เลือกรูปฮับของคุณ (SPIKE Prime คือตัวใหญ่สีเหลือง ฝาสีขาว)
            ยอมรับสัญญาอนุญาต แล้วตั้งชื่อให้ฮับ
          </div>
        </li>
        <li>
          <CableIcon />
          <div>
            <strong>เสียบสายฮับ</strong> เปิดฮับ แล้วเสียบสาย USB (micro-USB) เข้าคอมพิวเตอร์และฮับ
          </div>
        </li>
        <li>
          <ListIcon />
          <div>
            <strong>ลง Pybricks</strong> ใต้ Quick update กด <strong>Check for hubs</strong>{' '}
            เลือกฮับในรายการของเบราว์เซอร์แล้วกด Connect จากนั้นกด Install
            ห้ามดึงสายออกจนกว่าตัวติดตั้งจะบอกว่าเสร็จแล้ว
          </div>
        </li>
      </ol>
      <p>
        <strong>ตัวติดตั้งหาฮับไม่เจอ?</strong> กด <strong>Update manually</strong> ในหน้าเดียวกัน
        แล้วทำแบบนี้แทน:
      </p>
      <ol className="doc-steps">
        <li>
          <PowerOffIcon />
          <div>
            <strong>เตรียมฮับ</strong> ถอดสาย USB ออก แล้วปิดฮับ โดยกดปุ่มกลมใหญ่ค้างไว้จนไฟดับ
          </div>
        </li>
        <li>
          <HoldButtonIcon />
          <div>
            <strong>กดปุ่ม Bluetooth</strong> ปุ่มเล็กตรงมุมค้างไว้ อย่าเพิ่งปล่อย
          </div>
        </li>
        <li>
          <CableIcon />
          <div>
            <strong>เสียบสาย USB</strong> ด้วยมืออีกข้าง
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
            <strong>เลือกฮับ</strong> กด Install ในรายการของเบราว์เซอร์ เลือก “LEGO Technic Large Hub in
            DFU Mode” แล้วกด Connect รอจนตัวติดตั้งบอกว่าเสร็จแล้ว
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
        <li>เสียบสายแล้วไม่มีอะไรเกิดขึ้น? สายชาร์จมือถือบางเส้นชาร์จได้อย่างเดียว ลองเปลี่ยนสาย</li>
        <li>
          บน Windows ครั้งแรกรายการของเบราว์เซอร์อาจว่างเปล่า แปลว่าคอมพิวเตอร์ต้องลงไดรเวอร์ USB ก่อน{' '}
          <strong>Show instructions</strong> ในตัวติดตั้งบอกวิธีทีละขั้น ให้ทำกับผู้ใหญ่ ส่วนบน Linux ต้องตั้งค่าก่อน (
          <a href={PYBRICKS.linux} target="_blank" rel="noopener">
            Pybricks บน Linux
          </a>
          )
        </li>
        <li>
          เมื่อฮับมี Pybricks แล้ว ไฟ Bluetooth ดวงเล็กจะกะพริบสีน้ำเงินสองทีแล้วหยุดพัก ระหว่างรอคอมพิวเตอร์
          ถ้าไม่มีสีน้ำเงินเลย แปลว่า Bluetooth ปิดอยู่ ให้กดปุ่ม Bluetooth หนึ่งครั้ง
        </li>
        <li>
          อยากกลับไปใช้แอปของ LEGO® ใช่ไหม? ในเมนูของตัวติดตั้งมี <strong>Restore LEGO® firmware</strong>{' '}
          อยู่ถัดลงมาหนึ่งบรรทัด
        </li>
        <li>
          MatPilot ทดสอบกับ Pybricks v{TESTED_FIRMWARE_VERSION} ตอนเชื่อมต่อ จะแสดงรุ่นที่ฮับของคุณใช้อยู่
          และจะบอกถ้าเป็นรุ่นอื่น
        </li>
      </ul>
    </section>
  );
}
