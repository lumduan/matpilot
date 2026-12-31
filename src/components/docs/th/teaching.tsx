// from: src/app/(site)/docs/teaching/page.tsx 0aa4c6c34b12

import { PageLink as Link } from '@/components/PageLink';
import { DocsNext } from '../DocsNav';
import { CoursePlan, MeetingPicture } from '../Teaching';

/**
 * Teaching (/docs/teaching) in Thai (ADR 0029). The Learn page's buttons are named as the page shows
 * them in Thai (docs/translation/thai.md).
 */
export default function TeachingDocsTh() {
  return (
    <>
      <h1>สอนด้วย MatPilot</h1>
      <p className="home-lead">
        สำหรับห้องเรียน ชมรม หรือโต๊ะกินข้าวที่บ้าน คุณไม่ต้องเขียนโปรแกรมเป็นมาก่อน: เล่นแต่ละบทก่อนเด็ก ๆ
        แค่นี้คุณก็นำอยู่หนึ่งก้าวแล้ว
      </p>

      <section className="doc-section" aria-labelledby="meeting-title">
        <h2 id="meeting-title">เรียนหนึ่งครั้ง ในสี่ขั้น</h2>
        <MeetingPicture
          watch={{ word: 'ดู', text: 'คลิปบทเรียนของบทนั้น ดูพร้อมกัน ประมาณสองนาที' }}
          tryIt={{
            word: 'ลอง',
            text: 'เล่นด่าน เด็กสองคนต่อหนึ่งจอ: คนหนึ่งบอก อีกคนกด แล้วสลับกันทุกด่าน',
          }}
          drive={{ word: 'วิ่ง', text: 'เอาโปรแกรมเดียวกันไปรันบนหุ่นจริง บนพื้น' }}
          tell={{
            word: 'เล่า',
            text: 'แต่ละคู่เล่าหนึ่งเรื่องที่ตอนแรกไม่ได้ผล และเปลี่ยนอะไรจึงได้',
          }}
        />
        <p>
          หนึ่งบทมีด่านสั้น ๆ ประมาณสิบด่าน จะเรียนจบในครั้งเดียวหรือแบ่งหลายครั้งก็ได้: ไม่มีด่านไหนล็อก และปุ่ม{' '}
          <strong>เล่นต่อ</strong> พากลับไปที่เดิม ไม่มีหุ่น หรือมีหุ่นตัวเดียวแต่เด็กหลายคนใช่ไหม? ทุกด่านรันบนจอได้ด้วย
          ส่วนหุ่นให้เวียนกันใช้ทีละคู่
        </p>
      </section>

      <section className="doc-section" aria-labelledby="plan-title">
        <h2 id="plan-title">แผนของทั้งหลักสูตร</h2>
        <p>กดที่ชื่อบทเพื่อเปิดแผ่นของบทนั้น พิมพ์ออกมาได้: มีกิจกรรมสองนาทีที่ไม่ใช้คอมพิวเตอร์ และคำถามที่ควรถาม</p>
        <CoursePlan
          stretches={[
            {
              title: 'วิ่ง',
              learns: 'เรียงคำสั่งให้เป็นลำดับ และบอกให้ทำอีกรอบ แทนการต่อบล็อกเดิมสองครั้ง',
              robot: 'หุ่นก้ามคีบ หรือหุ่นสองล้อตัวไหนก็ได้',
            },
            {
              title: 'มองแล้วตัดสินใจ',
              learns: 'หุ่นมองเห็นสี เลือกว่าจะทำอะไร และวิ่งตามถนน',
              robot:
                'เซนเซอร์สี 2 ตัวที่มองลงพื้น มีตัวเดียวใช่ไหม? เลือกได้ที่ “หุ่นจริงของฉันมี” ข้างบทที่ 0 ในหน้าเรียน แล้วด่านจะบอกว่าต้องเปลี่ยนอะไร',
            },
            {
              title: 'จัดให้เป็นระเบียบ',
              learns: 'ตั้งชื่อให้งาน ตั้งชื่อให้ตัวเลข แล้วเรียกใช้ซ้ำได้',
              robot: 'หุ่นตัวเดิม',
            },
            {
              title: 'ทำงานให้จบทั้งงาน',
              learns: 'ไปหยิบ ขน และส่งของ และทำให้สำเร็จทุกครั้ง',
              robot: 'ก้ามคีบ',
            },
            {
              title: 'เลือกต่อได้ตามใจ',
              learns: 'แต่ละบทเป็นเรื่องใหม่หนึ่งเรื่อง เลือกบทที่เด็กอยากรู้',
              robot:
                'บทที่ 8: จอย Xbox บทที่ 12: เซนเซอร์วัดระยะที่ด้านหลัง บทที่ 15: หุ่น 2 ตัว บนจอมีให้ครบสองตัวแล้ว',
            },
          ]}
        />
        <p>
          อยากต่อหุ่นก่อนใช่ไหม? <Link href="/docs/teaching/units#unit-build">บทที่ 0</Link> มีคู่มือการต่อหุ่นให้
          เด็กโตอาจชอบ
          <Link href="/learn/projects">โปรเจกต์</Link>: เรื่องละไม่กี่ด่าน ว่าของจริงทำงานอย่างไร เช่น
          รถที่วิ่งอยู่ในเลน
        </p>
      </section>

      <section className="doc-section" aria-labelledby="before-title">
        <h2 id="before-title">ก่อนเรียนครั้งแรก</h2>
        <ol className="doc-numbered">
          <li>
            ในคอมพิวเตอร์ทุกเครื่อง <Link href="/#check-title">ตรวจเบราว์เซอร์และฮับ</Link>
          </li>
          <li>
            ลง Pybricks ในฮับทุกตัว: หน้า<Link href="/docs/get-started">เริ่มต้นใช้งาน</Link>บอกวิธีไว้
          </li>
          <li>
            อินเทอร์เน็ตในห้องไม่ดีใช่ไหม? กด <strong>เก็บไว้ในเครื่องนี้</strong> มาจากที่บ้าน: ดู{' '}
            <Link href="/docs/grown-ups#offline-title">ใช้โดยไม่มีอินเทอร์เน็ต</Link> ถ้ามีหลายเครื่อง
            ให้เครื่องเดียวแจก MatPilot ให้ทุกเครื่องได้: ดู{' '}
            <Link href="/docs/grown-ups#room-title">ชุดเดียวใช้ได้ทั้งห้อง</Link>
          </li>
          <li>
            ถ้าเด็กใช้คอมพิวเตอร์ร่วมกัน: กดปุ่มกลม <strong>+</strong> ในหน้าเรียนให้ทุกคน เด็กเลือกหน้าเอง
            และใช้ชื่อเล่นก็ได้
          </li>
          <li>
            มีเด็กที่แยกสีแดงกับสีเขียวไม่ออกไหม? ในปุ่มกลมสว่างหรือมืดด้านบนของหน้า มี <strong>ชื่อสี</strong> ให้เปิด:
            เขียนชื่อสีไว้บนสนามและบล็อก
          </li>
          <li>เล่นด่าน 1-1 ถึง 1-3 ด้วยตัวเองก่อน</li>
        </ol>
      </section>

      <section className="doc-section" aria-labelledby="stuck-title">
        <h2 id="stuck-title">เมื่อเด็กติด</h2>
        <p>ลองตามลำดับนี้ และอย่าจับเมาส์แทนเด็ก</p>
        <ol className="doc-numbered">
          <li>
            <strong>ถามสองข้อ:</strong> อยากให้หุ่นทำอะไร? แล้วหุ่นทำอะไร?
          </li>
          <li>
            <strong>ทีละขั้น</strong> หลังรัน: หุ่นจะทำทีละบล็อก และบล็อกที่กำลังทำจะสว่างขึ้น ถามเด็กว่าเริ่มผิดที่บล็อกไหน
          </li>
          <li>
            <strong>คำใบ้</strong> หนึ่งในสี่รูปเล็กใต้ <strong>ติดตรงไหน</strong>: ทีละข้อ
            ข้อสุดท้ายเกือบบอกคำตอบแล้ว
          </li>
          <li>
            <strong>ดูวิธี</strong> รูปแรกในสี่รูป: หุ่นทำให้ดู โดยไม่แสดงบล็อก
          </li>
          <li>ข้ามไปเล่นด่านถัดไปก่อน พรุ่งนี้จะง่ายขึ้น</li>
        </ol>
        <p>การรันที่ผิดไม่ใช่เรื่องที่ต้องซ่อน: เรามาเรียนก็เพื่อเรื่องนี้</p>
      </section>

      <section className="doc-section" aria-labelledby="speeds-title">
        <h2 id="speeds-title">คนที่ไปเร็วและคนที่ไปช้า</h2>
        <ul className="doc-notes">
          <li>
            <strong>ไปเร็ว:</strong> ด่านโบนัส สามดาวด้วยบล็อกที่น้อยลง หรือ <strong>สร้างด่าน</strong>{' '}
            ให้เพื่อนเล่น
          </li>
          <li>
            <strong>ไปช้า:</strong> ไปบทถัดไปได้เลยโดยไม่ต้องเล่นด่านโบนัส กลับมาเล่นเมื่อไรก็ได้
          </li>
          <li>
            <strong>อายุไม่เท่ากันใช่ไหม?</strong> ให้น้องบอกว่าหุ่นควรทำอะไร แล้วพี่หาบล็อก
          </li>
        </ul>
      </section>

      <section className="doc-section" aria-labelledby="after-title">
        <h2 id="after-title">หลังเรียนเสร็จ</h2>
        <ul className="doc-notes">
          <li>
            <strong>สำรอง</strong> ในหน้าเรียน เก็บดาวและโปรแกรมของผู้เรียนทุกคนไว้ในไฟล์เดียว
            คอมพิวเตอร์ของโรงเรียนอาจลืมสิ่งที่เบราว์เซอร์เก็บไว้:{' '}
            <Link href="/docs/learn#learners-title">เพราะอะไร และกู้คืนอย่างไร</Link>
          </li>
          <li>
            บทที่เล่นครบแล้วมี<strong>เกียรติบัตร</strong> ที่มีหน้าและชื่อของเด็ก ให้พิมพ์หรือส่งกลับบ้านเป็นรูป
          </li>
        </ul>
      </section>
      <DocsNext from="/docs/teaching" />
    </>
  );
}
