// from: src/app/(site)/docs/credits/page.tsx ac8f927a7ec8

import { LDRAW, MATPILOT_SOURCE, NOTICE_FILE, OTHER_CREDITS, STUDIO } from '@/lib/links';
import { TRADEMARK_DISCLAIMER } from '@/lib/project';
import { PybricksCreditTh } from './PybricksCreditTh';

/** What each open-source project does for MatPilot, in Thai: `what` in src/lib/links.ts. */
const WHAT: Readonly<Record<(typeof OTHER_CREDITS)[number]['name'], string>> = {
  Blockly: 'ตัวแก้ไขบล็อก',
  'CodeMirror and Lezer': 'ตัวแก้ไข Python และการอ่าน Python กลับมาเป็นบล็อก',
  MicroPython: 'การรันโปรแกรมบนสนาม ในเบราว์เซอร์',
  'three.js': 'โมเดล LEGO® แบบ 3D',
  'PDF.js': 'การวาดสนามจากไฟล์ PDF',
  Rapier: 'วัตถุที่หุ่นดันได้บนสนาม',
  'The Anthropic and OpenAI SDKs': 'การส่งคำถามของผู้ช่วย AI',
  'Next.js and React': 'หน้าเว็บ',
};

/**
 * Credits (/docs/credits) in Thai (ADR 0029). The trademark notice is shown in Thai, then in its
 * own English (TRADEMARK_DISCLAIMER in src/lib/project.ts), which stays the notice that counts.
 */
export default function CreditsDocsTh() {
  return (
    <>
      <h1>เครดิต</h1>
      <p className="home-lead">
        MatPilot เป็นโครงการเล็ก ๆ ที่ยืนอยู่บนผลงานของคนมากมายที่แบ่งปันผลงานของตัวเองให้ใช้ฟรี ขอบคุณทุกคน
      </p>

      <PybricksCreditTh />

      <section className="doc-section" aria-labelledby="ldraw-title">
        <h2 id="ldraw-title">LDraw Parts Library</h2>
        <p>
          รูปทรงและขนาดของชิ้นส่วน LEGO® ที่ MatPilot ใช้วัดโมเดลและวาดเป็น 3D มาจาก{' '}
          <a href={LDRAW.site} target="_blank" rel="noopener">
            LDraw Parts Library
          </a>{' '}
          ซึ่งอาสาสมัครหลายคนช่วยกันวาดมาหลายปี: ไฟล์ของชิ้นส่วนแต่ละชิ้นบอกชื่อผู้วาดไว้ คลังนี้เผยแพร่ภายใต้สัญญาอนุญาต
          Creative Commons{' '}
          <a href={LDRAW.ccBy4} target="_blank" rel="noopener">
            CC BY 4.0
          </a>{' '}
          และชิ้นส่วนเก่าบางชิ้นอยู่ภายใต้{' '}
          <a href={LDRAW.ccBy2} target="_blank" rel="noopener">
            CC BY 2.0
          </a>{' '}
          ด้วย MatPilot นำบางส่วนของคลังมาให้บริการโดยไม่แก้ไข พร้อม
          <a href={LDRAW.readme}>ไฟล์สัญญาอนุญาตของคลัง</a> และตารางขนาดของชิ้นส่วนทุกชิ้น ที่คำนวณจากคลังนี้
          ซึ่งเปลี่ยนไปจากต้นฉบับ
        </p>
      </section>

      <section className="doc-section" aria-labelledby="studio-title">
        <h2 id="studio-title">BrickLink Studio</h2>
        <p>
          <a href={STUDIO.download} target="_blank" rel="noopener">
            BrickLink Studio
          </a>{' '}
          เป็นโปรแกรมฟรีของ LEGO Group สำหรับต่อโมเดล LEGO® บนคอมพิวเตอร์ MatPilot อ่านไฟล์ LDraw ที่ Studio
          export ออกมา MatPilot ไม่ได้สร้างโดย BrickLink หรือ LEGO Group
        </p>
      </section>

      <section className="doc-section" aria-labelledby="open-title">
        <h2 id="open-title">ซอฟต์แวร์โอเพนซอร์ส</h2>
        <ul className="doc-notes">
          {OTHER_CREDITS.map((credit) => (
            <li key={credit.name}>
              <a href={credit.url} target="_blank" rel="noopener">
                {credit.name}
              </a>
              : {WHAT[credit.name]}
            </li>
          ))}
        </ul>
        <p>
          สัญญาอนุญาตของแต่ละอย่าง และสิ่งที่ MatPilot ใช้จากแต่ละอย่าง อยู่ใน <a href={NOTICE_FILE}>NOTICE</a>{' '}
          ซึ่งเว็บนี้ให้บริการไว้พร้อมกัน (และ
          <a href={`${MATPILOT_SOURCE}/blob/main/NOTICE`} target="_blank" rel="noopener">
            บน GitHub
          </a>
          ) ตัว MatPilot เองเป็นโอเพนซอร์สภายใต้ MIT License:{' '}
          <a href={MATPILOT_SOURCE} target="_blank" rel="noopener">
            โค้ดของ MatPilot บน GitHub
          </a>
        </p>
      </section>

      <section className="doc-section" aria-labelledby="marks-title">
        <h2 id="marks-title">เครื่องหมายการค้า</h2>
        <p className="muted">
          LEGO® เป็นเครื่องหมายการค้าของกลุ่มบริษัท LEGO Group ซึ่งไม่ได้สนับสนุน อนุญาต หรือรับรองเว็บไซต์นี้ SPIKE,
          MINDSTORMS, Technic และ BrickLink เป็นเครื่องหมายการค้าของ LEGO Group, Xbox
          เป็นเครื่องหมายการค้าของ Microsoft Corporation, WRO เป็นเครื่องหมายการค้าของ World Robot Olympiad
          Association, “Python” และโลโก้ Python เป็นเครื่องหมายการค้าหรือเครื่องหมายการค้าจดทะเบียนของ Python
          Software Foundation ชื่ออื่น ๆ เช่น GitHub, Claude, OpenAI, DeepSeek, Chrome และ Edge
          เป็นของเจ้าของแต่ละราย และใช้เพียงเพื่อบอกว่า MatPilot ใช้งานร่วมกับอะไรได้ MatPilot เป็นโครงการอิสระ
          ไม่ได้เกี่ยวข้อง ไม่ได้รับการสนับสนุน และไม่ได้รับการรับรองจากองค์กรเหล่านี้ หรือจากโครงการ Pybricks
        </p>
        <p className="muted" lang="en">
          {TRADEMARK_DISCLAIMER}
        </p>
      </section>
    </>
  );
}
