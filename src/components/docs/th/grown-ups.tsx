// from: src/app/(site)/docs/grown-ups/page.tsx 265132fcce14

import Link from 'next/link';
import { PROJECT_NAME } from '@/lib/project';
import { DocsNext } from '../DocsNav';
import { Shot } from '../Shot';

/**
 * For grown-ups (/docs/grown-ups) in Thai (ADR 0029). Save, Load, the AI helper and the offline
 * button are still English, so their buttons and labels keep their English names.
 */
export default function GrownUpsDocsTh() {
  return (
    <>
      <h1>สำหรับผู้ใหญ่</h1>
      <p className="home-lead">สำหรับครู โค้ช และผู้ปกครองที่ช่วยตั้งค่า MatPilot</p>

      <section className="doc-section" aria-labelledby="privacy-title">
        <h2 id="privacy-title">MatPilot ส่งอะไร และส่งไปที่ไหน</h2>
        <p>
          MatPilot ทำงานในเบราว์เซอร์ทั้งหมด ไม่มีเซิร์ฟเวอร์ ไม่มีบัญชีผู้ใช้ และเก็บโปรแกรม หุ่นยนต์
          และสนามไว้ในเบราว์เซอร์นี้ มันจะส่งข้อมูลออกไปแค่ในสองกรณี และเฉพาะเมื่อมีคนสั่งเท่านั้น:
        </p>
        <ul className="doc-notes">
          <li>
            <strong>GitHub</strong> เมื่อคุณบันทึกหรือเปิดไฟล์จาก repository บน GitHub ของทีม
          </li>
          <li>
            <strong>บริษัท AI ที่คุณเลือก</strong> เมื่อเด็กกด Ask ในผู้ช่วย AI หลังจากที่คุณเปิดใช้ด้วยคีย์ของคุณเอง
          </li>
        </ul>
        <p>
          สิ่งที่อยู่ในคอมพิวเตอร์เครื่องนี้: โปรแกรม หุ่นยนต์ สนาม ด่านที่คุณสร้าง ความคืบหน้าในหน้าเรียน ชื่อบนเกียรติบัตร
          คำถามและคำตอบก่อนหน้าของผู้ช่วย AI และถ้าคุณเลือกเก็บไว้ ก็รวมถึงโทเค็นของ GitHub และคีย์ AI ด้วย ผู้สร้าง{' '}
          {PROJECT_NAME} ไม่เคยได้รับข้อมูลเหล่านี้เลย ถ้าจะลบ ให้กด <strong>Forget the keys</strong> และ{' '}
          <strong>Clear the list</strong> ในผู้ช่วย AI หรือล้างข้อมูลของเว็บนี้ในการตั้งค่าของเบราว์เซอร์ เมื่อปิดผู้ช่วย
          AI มันจะถามว่าจะเก็บคีย์ไว้ในเบราว์เซอร์นี้ หรือให้ลืมไป
        </p>
        <p>
          ชื่ออาจติดไปกับไฟล์ได้ ชื่อที่คุณใส่สำหรับการบันทึกบน GitHub จะติดไปกับการบันทึกทุกครั้ง (ดูด้านล่าง)
          หุ่นยนต์ที่สร้างจากโมเดล LEGO® จะเก็บไฟล์โมเดลไว้ด้วย และโมเดลที่บันทึกจาก BrickLink Studio
          อาจมีชื่อคนต่อในบรรทัด “Author”: ไฟล์ของหุ่นและการบันทึกบน GitHub จะมีชื่อนั้นติดไปด้วย
        </p>
        <p>
          ที่ matpilot.org ไฟล์ของเว็บส่งผ่าน Cloudflare ซึ่งเหมือนผู้ให้บริการเว็บทุกเจ้า คือจะเห็นที่อยู่ IP
          ของอุปกรณ์ตอนดาวน์โหลดหน้าเว็บ {PROJECT_NAME} ไม่ได้ใส่ระบบวิเคราะห์หรือติดตามผู้ใช้ใด ๆ
        </p>
      </section>

      <section className="doc-section" aria-labelledby="github-title">
        <h2 id="github-title">บันทึกงานของทีมบน GitHub</h2>
        <p>
          Save และ Load ใช้เก็บโปรแกรม หุ่นยนต์ สนาม หรือด่านที่คุณสร้างในหน้าเรียน ไว้ในไฟล์บนคอมพิวเตอร์เครื่องนี้
          หรือใน repository บน GitHub ที่ทั้งทีมใช้ร่วมกัน ในแท็บ GitHub ของ Save ให้ตั้งค่า repository ครั้งเดียว:
          ชื่อ repository โฟลเดอร์ ชื่อของคุณที่จะติดไปกับการบันทึกแต่ละครั้ง และโทเค็น
        </p>
        <ul className="doc-notes">
          <li>
            โทเค็นมาจากบัญชี GitHub และบัญชี GitHub มีไว้สำหรับคนที่อายุ 13 ปีขึ้นไป: ใช้บัญชีของผู้ปกครอง ครู หรือโค้ช
            และให้โทเค็นเข้าถึงเฉพาะ repository ของทีมเท่านั้น
          </li>
          <li>
            ชื่อที่คุณใส่จะถูกเขียนลงในทุกโปรแกรมที่บันทึก และในประวัติของ GitHub ใน repository สาธารณะ ใครก็อ่านได้
            และจะอยู่ตลอดไป: ใช้ชื่อต้น ชื่อเล่น หรือชื่อย่อ
          </li>
          <li>
            ต้องมีโทเค็นจึงจะบันทึกได้ และจึงจะเปิดไฟล์จาก repository ส่วนตัวได้ ใต้{' '}
            <strong>How to get a token</strong> การตั้งค่าจะเปิดหน้าสร้างโทเค็นใหม่ของ GitHub
            โดยกรอกตัวเลือกของ MatPilot ไว้ให้แล้ว (“Contents: Read and write”) ให้เลือกเฉพาะ repository
            ของทีมคุณ
          </li>
          <li>
            บนคอมพิวเตอร์ที่ใช้ร่วมกัน ให้เอาเครื่องหมายถูกออกจาก <strong>Remember the token</strong>:
            โทเค็นจะถูกลืมเมื่อปิดหน้า
          </li>
          <li>MatPilot ไม่เคยเขียนทับไฟล์ที่ใหม่กว่าของเพื่อนร่วมทีมโดยไม่บอก: มันจะถามก่อนเสมอ</li>
          <li>
            GitHub แสดงไฟล์ในโฟลเดอร์หนึ่งได้มากที่สุด 1,000 ไฟล์ เมื่อโฟลเดอร์ของทีมมีไฟล์ถึงจำนวนนั้น Load
            จะบอกว่าบางไฟล์อาจไม่แสดง: เริ่มโฟลเดอร์ใหม่ในการตั้งค่า หรือย้ายไฟล์เก่าออกบน GitHub ไม่มีอะไรหาย
            ไฟล์ยังอยู่บน GitHub
          </li>
        </ul>
        <Shot
          name="grown-ups-github"
          alt="การตั้งค่า GitHub: repository โฟลเดอร์ ชื่อของคุณ และโทเค็น"
          caption="GitHub สำหรับทีมของคุณ: ตั้งค่าครั้งเดียวบนคอมพิวเตอร์เครื่องนี้"
        />
      </section>

      <section className="doc-section" aria-labelledby="ai-title">
        <h2 id="ai-title">ผู้ช่วย AI</h2>
        <p>
          ผู้ช่วย AI อธิบายโปรแกรม หรือรีวิวโปรแกรม ด้วยคำที่เด็กเข้าใจได้ มันปิดอยู่จนกว่าผู้ใหญ่จะเปิดใช้ด้วย API key จาก
          Anthropic, OpenAI หรือ DeepSeek
        </p>
        <ul className="doc-notes">
          <li>
            คีย์จะถูกส่งจากเบราว์เซอร์นี้ตรงไปที่บริษัทนั้น MatPilot ไม่มีเซิร์ฟเวอร์
            และไม่เคยใส่คีย์ไว้ในไฟล์โปรแกรมหรือในการบันทึกบน GitHub
          </li>
          <li>สร้างคีย์ไว้ใช้กับ MatPilot โดยเฉพาะ จะได้ลบคีย์นั้นแยกต่างหากได้</li>
          <li>
            บนคอมพิวเตอร์ที่ใช้ร่วมกัน อย่าติ๊ก <strong>Remember the keys</strong> และกด{' '}
            <strong>Forget the keys</strong> เมื่อใช้เสร็จ:
            เบราว์เซอร์ที่เปิดแท็บที่ปิดไปแล้วขึ้นมาใหม่อาจนำคีย์กลับมาได้
          </li>
          <li>ตั้งจำนวนคำถามสูงสุดต่อวันได้ ผู้ช่วยจะนับคำถามในเบราว์เซอร์นี้</li>
          <li>ไม่มีอะไรถูกส่งออกไปจนกว่าเด็กจะกด Ask</li>
        </ul>
        <Shot
          name="grown-ups-ai"
          alt="การตั้งค่าผู้ช่วย AI: บริษัท โมเดล คีย์ และจำนวนคำถามต่อวัน"
          caption="การเปิดผู้ช่วย AI: สำหรับผู้ใหญ่ ด้วยคีย์ของตัวเอง"
        />
      </section>

      <section className="doc-section" aria-labelledby="offline-title">
        <h2 id="offline-title">ใช้โดยไม่มีอินเทอร์เน็ต</h2>
        <p>
          MatPilot เก็บสำเนาของตัวเองไว้ในคอมพิวเตอร์ Chromebook หรือแท็บเล็ตได้ จึงใช้ได้แม้อินเทอร์เน็ตไม่ดี เช่น
          ที่สนามแข่ง หรือในห้องเรียน สำเนานี้มีครบทุกอย่าง: ทุกหน้า คอมไพเลอร์ การจำลอง บทเรียนในหน้าเรียน และชิ้นส่วน
          LEGO® ปุ่มที่ด้านบนของทุกหน้าจะบอกขนาดของสำเนาก่อนเริ่ม
        </p>
        <ol className="doc-numbered">
          <li>
            ตอนที่มีอินเทอร์เน็ต เปิด MatPilot ใน Chrome หรือ Edge แล้วกด <strong>Install</strong>{' '}
            ที่ด้านบนของหน้า แล้วกด <strong>Install MatPilot</strong> มันจะเปิดในหน้าต่างของตัวเอง เหมือนแอป
            และบันทึกสำเนาไว้ ถ้าอยากเก็บสำเนาโดยไม่ติดตั้ง ให้กด <strong>Keep on this device</strong> แทน
          </li>
          <li>
            รอจนปุ่มขึ้นว่า <strong>Offline ready</strong>
          </li>
          <li>ก่อนออกเดินทาง ลองดูก่อน: ปิด Wi-Fi เปิด MatPilot จากไอคอนของมัน เปิดหน้าที่จะใช้ และเชื่อมต่อฮับ</li>
        </ol>
        <ul className="doc-notes">
          <li>
            เมื่อไม่มีอินเทอร์เน็ต ทุกอย่างใช้ได้ ยกเว้นการบันทึกหรือเปิดไฟล์บน GitHub และผู้ช่วย AI ส่วน Bluetooth
            และสาย USB ไม่ต้องใช้อินเทอร์เน็ต
          </li>
          <li>
            เมื่อ MatPilot มีการเปลี่ยนแปลง สำเนาจะบันทึกเวอร์ชันใหม่เองในครั้งถัดไปที่ออนไลน์ แล้วจะมีข้อความขึ้นว่า{' '}
            <strong>A new version of MatPilot is ready</strong> สำเนาที่คุณมีจะยังใช้ได้ต่อไปจนกว่าคุณจะกด{' '}
            <strong>Reload now</strong> จึงควรเลือกช่วงที่ว่าง ไม่ใช่ระหว่างการแข่ง ถ้าอยากให้อัปเดตเอง ให้เลือก{' '}
            <strong>Update by itself the next time MatPilot opens</strong> ใต้ New versions
            ในหน้าต่างของปุ่มนั้น
          </li>
          <li>
            โปรแกรม หุ่นยนต์ สนาม และความคืบหน้าในหน้าเรียนยังอยู่ในเบราว์เซอร์เหมือนเดิม การลบสำเนาไม่ได้ลบสิ่งเหล่านี้
          </li>
          <li>
            ที่อยู่เว็บต้องขึ้นต้นด้วย <code>https://</code>: เบราว์เซอร์จะไม่เก็บสำเนาของที่อยู่ที่เป็น{' '}
            <code>http://</code>
          </li>
        </ul>
      </section>

      <section className="doc-section" aria-labelledby="check-title">
        <h2 id="check-title">ตรวจคอมพิวเตอร์และฮับ</h2>
        <p>
          หน้าแรกตรวจเบราว์เซอร์นี้ และเชื่อมต่อกับฮับเพื่ออ่านชื่อและเวอร์ชัน Pybricks ของฮับ:{' '}
          <Link href="/#check-title">ตรวจคอมพิวเตอร์เครื่องนี้และฮับของคุณ</Link> หน้า
          <Link href="/hardware-test">ทดสอบฮาร์ดแวร์</Link> จะพาตรวจทุกข้อกับฮับ และทำรายงานไว้ส่งให้ผู้ดูแล
          MatPilot
        </p>
      </section>
      <DocsNext from="/docs/grown-ups" />
    </>
  );
}
