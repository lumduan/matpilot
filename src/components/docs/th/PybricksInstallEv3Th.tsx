'use client';

// from: src/components/docs/PybricksInstallEv3.tsx 5a10d66f94d3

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
 * ../PybricksInstallEv3.tsx in Thai (ADR 0029). Every step and fact is cited there; the
 * installer's and the EV3's own words (menu items, “Updating…”, the device to choose) stay as they
 * show them.
 */
export function PybricksInstallEv3Th() {
  return (
    <section className="doc-section" aria-labelledby="ev3-title">
      <h2 id="ev3-title">LEGO® MINDSTORMS EV3 (เร็ว ๆ นี้)</h2>
      <p>
        MatPilot กำลังเรียนรู้ที่จะเขียนโปรแกรมให้ EV3 ด้วย เริ่มจากผ่านสาย USB ก่อน แล้วจึงผ่าน Bluetooth ตอนนี้เตรียม
        EV3 ไว้ก่อนได้เลย เหมือน SPIKE Prime คือต้องใช้ <strong>Pybricks v4</strong> ซึ่งตัวติดตั้งของ Pybricks
        จะลงให้ในตัวบริกเลย ไม่ต้องใช้การ์ด microSD ทีม Pybricks บอกว่าเฟิร์มแวร์สำหรับ EV3
        ยังใหม่และผ่านการทดสอบน้อยกว่าของ SPIKE Prime
      </p>
      <ol className="doc-steps">
        <li>
          <PowerOffIcon />
          <div>
            <strong>ใช้ ev3dev หรือระบบอื่นจากการ์ด microSD อยู่ใช่ไหม?</strong> ปิด EV3 ด้วยปุ่มย้อนกลับ (back)
            แล้วถอดการ์ดออก เก็บการ์ดไว้: ev3dev ไม่เคยเปลี่ยนเฟิร์มแวร์ของตัวบริก
            และจะเปิดจากการ์ดเฉพาะตอนที่การ์ดเสียบอยู่เท่านั้น
          </div>
        </li>
        <li>
          <ComputerIcon />
          <div>
            <strong>เปิดตัวติดตั้ง</strong> บนคอมพิวเตอร์ที่มี Chrome หรือ Edge ไปที่{' '}
            <a href={PYBRICKS.app} target="_blank" rel="noopener">
              code.pybricks.com
            </a>{' '}
            เปิดเมนูเครื่องมือ (tools) เลือก <strong>Install Pybricks Firmware</strong> แล้วเลือก{' '}
            <strong>MINDSTORMS EV3</strong>
          </div>
        </li>
        <li>
          <HoldButtonIcon />
          <div>
            <strong>ขณะที่ EV3 ปิดอยู่ ให้กดปุ่มขวาค้างไว้</strong> อย่าเพิ่งปล่อย
          </div>
        </li>
        <li>
          <BlinkIcon />
          <div>
            <strong>กดปุ่มตรงกลาง</strong> เพื่อเปิด EV3 เมื่อหน้าจอขึ้นว่า “Updating…” ให้ปล่อยทั้งสองปุ่ม
          </div>
        </li>
        <li>
          <CableIcon />
          <div>
            <strong>เสียบสาย USB</strong> ระหว่าง EV3 กับคอมพิวเตอร์ (บันทึกของ Pybricks
            บอกว่าเสียบสายไว้ตั้งแต่แรกก็ได้)
          </div>
        </li>
        <li>
          <ListIcon />
          <div>
            <strong>เลือกตัวบริก</strong> ในหน้าต่างที่เบราว์เซอร์เปิดขึ้นมา เลือก “LEGO EV3 Firmware Update”
            แล้วกด Connect รอจนตัวติดตั้งบอกว่าเสร็จแล้ว จากนั้น EV3 จะเปิด Pybricks ขึ้นมา
          </div>
        </li>
      </ol>
      <ul className="doc-notes">
        <li>
          บน Linux ตัวติดตั้งจะขอให้ตั้งค่าก่อน (
          <a href={PYBRICKS.linux} target="_blank" rel="noopener">
            Pybricks บน Linux
          </a>
          )
        </li>
        <li>
          หน้าจอของ EV3 บอกได้ว่าใช้เฟิร์มแวร์อะไรอยู่ ปิดเครื่องด้วยปุ่มย้อนกลับ ถ้าเครื่องค้าง
          ให้กดปุ่มย้อนกลับกับปุ่มตรงกลางค้างไว้สองสามวินาทีเพื่อเริ่มใหม่
        </li>
        <li>
          อยากกลับไปใช้เฟิร์มแวร์ของ LEGO ใช่ไหม? ในเมนูเครื่องมือมี{' '}
          <strong>Restore official LEGO firmware</strong> ซึ่งทำแบบเดียวกัน และจะถามว่าเอาเวอร์ชันไหน
          (1.09H, 1.09E หรือ MakeCode) ถ้าจะกลับไปใช้ ev3dev ให้ลงเฟิร์มแวร์ของ LEGO คืนก่อน
          แล้วค่อยเสียบการ์ดกลับเข้าไป
        </li>
        <li>
          ระหว่างที่ MatPilot ยังเขียนโปรแกรมให้ EV3 ไม่ได้ ใช้ Pybricks Code (
          <a href={PYBRICKS.app} target="_blank" rel="noopener">
            code.pybricks.com
          </a>
          ) แทนได้
        </li>
      </ul>
    </section>
  );
}
