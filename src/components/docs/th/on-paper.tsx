// from: src/app/(site)/docs/on-paper/page.tsx c546b004dc31

import { PaperGames } from '@/components/paper/PaperGames';
import { PaperSets } from '@/components/paper/PaperSets';
import { UNPLUGGED } from '@/lib/links';
import { BlockQuotes } from '../BlockQuotes';
import { DocsNext } from '../DocsNav';

/** MatPilot on paper (/docs/on-paper) in Thai (ADR 0029, ADR 0053). */
export default function OnPaperDocsTh() {
  return (
    <BlockQuotes>
      <h1>เล่น MatPilot บนกระดาษ</h1>
      <p className="home-lead">
        ไม่มีคอมพิวเตอร์ หรือมีเครื่องเดียวทั้งห้องใช่ไหม? พิมพ์ ตัด แล้วเล่นได้เลย การ์ดคือบล็อกของ MatPilot
        และเด็กเป็นคอมพิวเตอร์เอง
      </p>

      <section className="doc-section" aria-labelledby="print-title">
        <h2 id="print-title">พิมพ์แล้วตัด</h2>
        <PaperSets />
        <ul className="doc-notes">
          <li>ใช้กระดาษ A4 หรือ Letter พิมพ์ขาวดำก็ได้ กระดาษหนาจะใช้ได้นานกว่า</li>
          <li>
            <strong>มีเด็กยี่สิบคนใช่ไหม?</strong> พิมพ์เจ็ดชุด ชุดละสามคน ส่วนวิธีเล่นพิมพ์ครั้งเดียวพอ
          </li>
          <li>
            ตัดตามเส้นบางสีเทา <strong>“ทำซ้ำ” มีสองชิ้น:</strong> เลื่อนให้ห่างกันจนการ์ดของคุณใส่ตรงกลางได้พอดี
          </li>
        </ul>
      </section>

      <section className="doc-section" aria-labelledby="games-title">
        <h2 id="games-title">สี่เกม</h2>
        <p>
          เด็กสามคน สามหน้าที่: คนหนึ่งอ่านการ์ด คนหนึ่งเดินหุ่น คนหนึ่งคอยดูว่าผิดตรงไหน ลองครบหนึ่งรอบแล้วสลับกัน{' '}
          <strong>กฎมีข้อเดียว:</strong> หุ่นทำตามการ์ดทุกอย่าง ถึงการ์ดจะผิดก็ตาม
        </p>
        <PaperGames />
      </section>

      <section className="doc-section" aria-labelledby="no-printer-title">
        <h2 id="no-printer-title">ไม่มีเครื่องพิมพ์?</h2>
        <ul className="doc-notes">
          <li>
            <strong>พื้น:</strong> ขีดตารางบนพื้นดินหรือพื้นปูน ด้วยชอล์กหรือกิ่งไม้ หนึ่งช่องคือหนึ่งก้าว
          </li>
          <li>
            <strong>การ์ด:</strong> วาดลูกศรกับเขียนตัวเลขบนกระดาษอะไรก็ได้
          </li>
          <li>
            <strong>หุ่นยนต์:</strong> เด็กหนึ่งคน กล่องเป็นบ้าน กระเป๋าเป็นแปลงดอกไม้
          </li>
        </ul>
      </section>

      <section className="doc-section" aria-labelledby="why-title">
        <h2 id="why-title">ช่วยได้จริงไหม?</h2>
        <p>
          ใน
          <a href={UNPLUGGED.madrid} target="_blank" rel="noopener">
            งานวิจัยเล็ก ๆ ในโรงเรียนสองแห่งที่มาดริด
          </a>{' '}
          เด็กอายุ 10 ถึง 12 ปีเรียนแบบไม่ใช้คอมพิวเตอร์สิบชั่วโมง แล้วทำแบบทดสอบการคิดเชิงคำนวณได้ดีขึ้น
          ส่วนเด็กที่ไม่ได้เรียนแบบนี้ทำได้เท่าเดิม ผู้วิจัยบอกว่าเป็นวิธีเริ่มต้นที่ดี แต่ไม่ใช่ทั้งหมด ทุกเกมจึงมีคู่ของมันบนจอ
        </p>
      </section>
      <DocsNext from="/docs/on-paper" />
    </BlockQuotes>
  );
}
