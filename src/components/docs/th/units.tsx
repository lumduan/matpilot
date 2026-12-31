// from: src/app/(site)/docs/teaching/units/page.tsx b91a9d50db5a

import { DocsNext } from '../DocsNav';
import { UnitSheets } from '../UnitSheets';
import SHEETS from './unit-sheets.json';

/**
 * Unit by unit (/docs/teaching/units) in Thai (ADR 0029). The sheets' words are in
 * ./unit-sheets.json, each with the fingerprint of the English it says again.
 */
export default function UnitsDocsTh() {
  return (
    <>
      <h1>ทีละบท</h1>
      <p className="home-lead">
        บทละหนึ่งแผ่น: บทนี้ว่าด้วยอะไร กิจกรรมสองนาทีที่ไม่ใช้คอมพิวเตอร์ คำถามที่ควรถาม และจุดที่พลาดง่าย
        พิมพ์เฉพาะบทที่จะสอนครั้งหน้าก็ได้
      </p>
      <UnitSheets texts={SHEETS} />
      <section className="doc-section" aria-labelledby="sheets-title">
        <h2 id="sheets-title">เกี่ยวกับแผ่นเหล่านี้</h2>
        <ul className="doc-notes">
          <li>
            <strong>มีแต่คำถาม ไม่มีคำตอบ</strong> ให้เด็กหาคำตอบเอง ถ้าติดจริง ๆ ในแต่ละด่านมีคำใบ้อยู่แล้ว
          </li>
          <li>
            <strong>จุดที่พลาดง่าย</strong> มาจากตัวด่านเอง: เป็นข้อผิดพลาดที่ด่านซึ่งบอกเลขไว้ข้าง ๆ ตั้งใจให้เห็น
            ยังไม่มีใครนับว่าเด็กพลาดกันบ่อยแค่ไหน
          </li>
          <li>
            <strong>บอกเป็นจำนวนด่าน ไม่บอกเป็นนาที</strong> เด็กแต่ละคนใช้เวลาไม่เท่ากัน แต่ละแผ่นจึงบอกว่ามีกี่ด่าน
            และด่านไหนเก็บไว้ก่อนได้
          </li>
        </ul>
      </section>
      <DocsNext from="/docs/teaching/units" />
    </>
  );
}
