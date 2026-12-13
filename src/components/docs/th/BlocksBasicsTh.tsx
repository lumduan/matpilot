'use client';

// from: src/components/docs/BlocksBasics.tsx 8850bfb1fc7b

import type { ReactNode } from 'react';
import {
  BlocksIcon,
  CodeIcon,
  PlayIcon,
  PortsIcon,
  SaveIcon,
  StopIcon,
  TabsIcon,
  TapIcon,
  UndoIcon,
} from '../icons';

/** One thing the Blocks page does, with its picture. */
function Item({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <li>
      {icon}
      <div>{children}</div>
    </li>
  );
}

/**
 * ../BlocksBasics.tsx in Thai (ADR 0029). The Blocks page's buttons are named as the page shows
 * them in Thai; its toolbox categories, search box and blocks keep their English names until the
 * blocks are translated (step 3; docs/translation/thai.md).
 */
export function BlocksBasicsTh() {
  return (
    <ul className="doc-steps doc-steps-plain">
      <Item icon={<PlayIcon />}>
        <strong>ต่อบล็อกเข้าด้วยกัน</strong> ใต้ “when the program starts” แล้วกด <strong>Run</strong>
      </Item>
      <Item icon={<TapIcon />}>
        <strong>แตะภาพบนบล็อก</strong> เพื่อเลือกพอร์ต การเลี้ยว ความเร็ว หรือภาพบนไฟของฮับ
      </Item>
      <Item icon={<BlocksIcon />}>
        <strong>หาบล็อกตามสี</strong> ทางซ้าย: Movement, Motors, Light, Sound, Control, Conditions (if,
        else และ switch), Sensors และอื่น ๆ หรือ<strong>พิมพ์ในช่อง Search</strong> ที่ด้านบน: “wait” (หรือ
        “sleep”), “turn”, “colour”
      </Item>
      <Item icon={<CodeIcon />}>
        <strong>Python</strong> แสดงโค้ดที่บล็อกของคุณสร้างขึ้น และแก้โค้ดเองก็ได้
      </Item>
      <Item icon={<TabsIcon />}>
        <strong>สร้างบล็อกของเราเอง</strong> ในหมวด Functions แล้วเก็บไว้ในแท็บ (+) แต่ละแท็บคือไฟล์ Python
        หนึ่งไฟล์ที่ main เรียกใช้
      </Item>
      <Item icon={<UndoIcon />}>
        <strong>เลิกทำ</strong> (↶) ย้อนสิ่งที่เพิ่งเปลี่ยนไป
      </Item>
      <Item icon={<SaveIcon />}>
        <strong>บันทึก</strong> และ <strong>เปิด</strong> เก็บโปรแกรมไว้ในไฟล์ หรือใน repository บน GitHub
        ของทีมคุณ
      </Item>
      <Item icon={<StopIcon />}>
        <strong>หยุด</strong> หยุดโปรแกรม และมอเตอร์ทุกตัวจะหยุดไปด้วย ออกจากหน้านี้หรือยกเลิกการเชื่อมต่อ
        ก็หยุดโปรแกรมเหมือนกัน ถ้าการเชื่อมต่อ Bluetooth หลุด โปรแกรมจะยังทำงานต่อบนฮับ: กดปุ่มตรงกลางของฮับเพื่อหยุด
      </Item>
      <Item icon={<PortsIcon />}>
        <strong>แถบเหนือบล็อก</strong> บอกว่ามีอะไรเสียบอยู่ที่แต่ละพอร์ต ตอนที่ไม่มีโปรแกรมทำงานอยู่
      </Item>
    </ul>
  );
}
