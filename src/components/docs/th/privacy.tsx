// from: src/app/(site)/docs/privacy/page.tsx 777856346223

import { PageLink as Link } from '@/components/PageLink';
import { HOST, MATPILOT_SOURCE } from '@/lib/links';
import { PROJECT_NAME } from '@/lib/project';
import { DocsNext } from '../DocsNav';
import { PrivacyPicture } from '../PrivacyPicture';

/**
 * Privacy (/docs/privacy) in Thai (ADR 0029). The buttons are named as the pages show them in Thai;
 * the year is the Buddhist one, as on the certificates.
 */
export default function PrivacyDocsTh() {
  return (
    <>
      <h1>ความเป็นส่วนตัว</h1>
      <p className="home-lead">
        สำหรับผู้ปกครองและครู: {PROJECT_NAME} เก็บอะไรไว้บ้าง และมีข้อมูลออกจากเครื่องตอนไหนบ้าง
      </p>
      <PrivacyPicture
        stays="อยู่ในเบราว์เซอร์นี้"
        programs="โปรแกรม"
        robots="หุ่นยนต์"
        mats="สนาม"
        stars="ดาวและด่าน"
        names="ชื่อผู้เรียน"
        hub="ฮับ: ผ่าน Bluetooth หรือสาย ไม่ผ่านอินเทอร์เน็ต"
        leaves="ออกไปเฉพาะเมื่อมีคนกด"
        github={{ press: 'บันทึก, เปิด', to: 'GitHub ถ้าทีมใช้' }}
        ai={{ press: 'ถาม AI', to: 'บริษัท AI ที่ผู้ใหญ่เลือก' }}
        site={{ press: 'ลิงก์', to: 'เว็บไซต์นั้น' }}
      />
      <ul className="doc-notes">
        <li>
          <strong>ไม่มีบัญชีผู้ใช้</strong> ไม่ต้องสมัคร และไม่มีรหัสผ่าน
        </li>
        <li>
          <strong>ไม่มีโฆษณา ไม่มีระบบเก็บสถิติ ไม่มีการติดตามผู้ใช้</strong> {PROJECT_NAME} ไม่สร้างคุกกี้
        </li>
        <li>
          <strong>ไม่มีงานชิ้นไหนของคุณถูกส่งไปให้ผู้สร้าง {PROJECT_NAME}</strong>{' '}
          เพราะไม่มีเซิร์ฟเวอร์ไว้เก็บงานเหล่านั้น
        </li>
        <li>
          <strong>เด็ก ๆ</strong> จะไม่ถูกถามอายุ อีเมล โรงเรียน หรือรูปถ่าย ตรงไหนที่มีช่องให้ใส่ชื่อ ใช้ชื่อเล่นได้
        </li>
      </ul>

      <section className="doc-section" aria-labelledby="kept-title">
        <h2 id="kept-title">อะไรอยู่ในเบราว์เซอร์นี้</h2>
        <ul className="doc-notes">
          <li>โปรแกรม หุ่นยนต์ และสนาม พร้อมรูป ไฟล์ PDF หรือโมเดล LEGO® ที่ใช้สร้าง</li>
          <li>
            โปรแกรมล่าสุดของหน้า<strong>บล็อก</strong> จนกว่าคุณจะล้างออกในหน้าต่าง “เปิด” ของหน้านั้น
          </li>
          <li>ชื่อ ภาพวาดหน้า ดาว และโปรแกรมในด่านของผู้เรียนแต่ละคน สิ่งที่เขียนไว้ในผู้ช่วยคิด และด่านที่คุณสร้างเอง</li>
          <li>สิ่งที่เลือกไว้ เช่น ภาษา และผลการทดสอบฮาร์ดแวร์</li>
          <li>
            จากหน้า<strong>วิดีโอ</strong>: แค่เครื่องหมายว่าเปิดโปรแกรมไหนล่าสุด ไม่ได้จดว่าดูวิดีโอไหนไปบ้าง
          </li>
          <li>
            เฉพาะเมื่อผู้ใหญ่ตั้งค่าไว้: การตั้งค่าและโทเค็นของ GitHub และคีย์ของผู้ช่วย AI กับคำถามและคำตอบก่อนหน้า
          </li>
          <li>เฉพาะเมื่อคุณสั่งให้เก็บ: สำเนาของ {PROJECT_NAME} และคลิปบทเรียน ไว้ใช้โดยไม่มีอินเทอร์เน็ต</li>
        </ul>
        <p>ใครก็ตามที่ใช้เบราว์เซอร์นี้ในเครื่องนี้ จะเห็นสิ่งที่เก็บไว้ในนั้นได้</p>
      </section>

      <section className="doc-section" aria-labelledby="leaves-title">
        <h2 id="leaves-title">อะไรออกไป และเมื่อไร</h2>
        <ul className="doc-notes">
          <li>
            <strong>GitHub</strong> เมื่อคุณบันทึกลงที่นั่น กด <strong>เปิด</strong> หลังจากตั้งค่า GitHub แล้ว
            หรือตรวจการตั้งค่า สิ่งที่บันทึกจะไปอยู่ใน repository ของทีม และเก็บไว้ในประวัติ พร้อมชื่อที่พิมพ์ไว้ในการตั้งค่า
            GitHub ถ้าเป็น repository สาธารณะ ใครก็อ่านได้
          </li>
          <li>
            <strong>ผู้ช่วย AI</strong> ปิดอยู่จนกว่าผู้ใหญ่จะเปิดใช้ด้วยคีย์ของตัวเองจาก Anthropic, OpenAI หรือ
            DeepSeek คีย์จะไปที่บริษัทนั้นเท่านั้น เมื่อเด็กกด <strong>ถาม AI</strong> โปรแกรมและคำถามจะไปที่นั่นด้วย
            และเป็นไปตามกติกาของบริษัทนั้น
          </li>
          <li>
            <strong>ลิงก์ไปเว็บไซต์อื่น</strong> เช่น วิดีโอบน YouTube จะเปิดหน้าของบริษัทนั้น ซึ่งมีกติกาของเขาเอง ใน{' '}
            {PROJECT_NAME} ไม่มีตัวเล่นวิดีโอของ YouTube
          </li>
        </ul>
        <p>สิ่งเหล่านี้ไม่ส่งอะไรผ่านอินเทอร์เน็ต:</p>
        <ul className="doc-notes">
          <li>
            <strong>Bluetooth และสาย USB</strong> ส่งจากเครื่องนี้ตรงไปที่ฮับ
          </li>
          <li>
            <strong>คัดลอกไปถาม AI ที่คุณใช้</strong> เขียนข้อความไว้ให้คัดลอก คุณเลือกเองว่าจะเอาไปวางในแอปอื่นไหม
            อ่านก่อน เพราะชื่อที่พิมพ์ไว้ในโปรแกรมจะอยู่ในข้อความด้วย
          </li>
          <li>
            <strong>แชร์</strong> ในหน้าบล็อก เขียนโปรแกรมไว้ในตัวลิงก์เลย ทั้งชื่อ บล็อก และหุ่นยนต์
            ลิงก์ไม่ไปถึงใครจนกว่าคุณจะส่งให้ และใครที่มีลิงก์ก็ดูโปรแกรมได้
          </li>
          <li>
            <strong>พาดาวไปเครื่องอื่น</strong> ในเมนูของผู้เรียนในหน้าเรียน ก็ทำแบบเดียวกันกับภาพวาดหน้า ด่านที่ผ่าน
            ดาวของแต่ละด่าน และด่านที่เล่นล่าสุด โดยไม่มีชื่ออยู่ในลิงก์
          </li>
          <li>
            <strong>รูปลำโพงข้างเป้าหมาย คำใบ้ หรือผล</strong> ในหน้าเรียน
            อ่านให้ฟังด้วยเสียงที่เบราว์เซอร์บอกว่าอยู่ในเครื่องนี้เท่านั้น
          </li>
          <li>
            <strong>ไฟล์ที่คุณบันทึก</strong> อยู่ในเครื่องนี้จนกว่าคุณจะให้คนอื่น ในไฟล์อาจมีชื่อ เช่น ชื่อผู้เรียน
            หรือชื่อคนต่อโมเดล LEGO®
          </li>
        </ul>
      </section>

      <section className="doc-section" aria-labelledby="host-title">
        <h2 id="host-title">ตอนเปิดหน้าเว็บ</h2>
        <p>
          หน้าของ matpilot.org ส่งมาจาก {HOST.name} ซึ่งเป็นผู้ให้บริการเว็บ และเหมือนผู้ให้บริการเว็บทุกเจ้า
          คือจะเห็นที่อยู่ IP ของเครื่องที่ขอเปิดหน้า เมื่อเปิดหน้าไม่ได้ เบราว์เซอร์บางตัว เช่น Chrome อาจแจ้ง {HOST.name}{' '}
          ด้วยว่าเปิดไม่สำเร็จ {HOST.name} ทำอะไรกับข้อมูลนี้ ดูได้ใน
          <a href={HOST.privacy} target="_blank" rel="noopener">
            นโยบายความเป็นส่วนตัวของ {HOST.name}
          </a>
        </p>
      </section>

      <section className="doc-section" aria-labelledby="delete-title">
        <h2 id="delete-title">เก็บสำรอง หรือลบ</h2>
        <ul className="doc-notes">
          <li>
            <strong>เก็บสำรอง:</strong> <strong>สำรอง</strong> ใน
            <Link href="/learn">หน้าเรียน</Link> รวมผู้เรียน ด่าน หุ่นยนต์ สนาม และโปรแกรมในหน้าบล็อกกับหน้า
            Program &amp; Monitor ไว้ในไฟล์เดียว ในไฟล์ไม่มีการตั้งค่า โทเค็นของ GitHub หรือคีย์ของ AI
          </li>
          <li>
            <strong>ผู้เรียนหนึ่งคน:</strong> ในหน้าเรียน กดที่หน้าของคนนั้น แล้วกด <strong>ลบ</strong>{' '}
            ใช้ได้เมื่อมีผู้เรียนตั้งแต่สองคนขึ้นไป
          </li>
          <li>
            <strong>หุ่นยนต์ สนาม หรือด่านที่สร้างเอง:</strong> กด <strong>ลบ</strong> ในหน้าที่คุณสร้างไว้
          </li>
          <li>
            <strong>คีย์และคำถาม:</strong> <strong>ลืมโทเค็น</strong> ในการตั้งค่า GitHub{' '}
            <strong>ลืมคีย์ทั้งหมด</strong> และ <strong>ล้างรายการ</strong> ในผู้ช่วย AI
          </li>
          <li>
            <strong>ทั้งหมด:</strong> ล้างข้อมูลของ matpilot.org ในการตั้งค่าของเบราว์เซอร์
            ดาวและโปรแกรมจะหายไปด้วย จึงควรเก็บสำรองก่อน
          </li>
        </ul>
        <p>สิ่งที่อยู่บน GitHub หรือที่บริษัท AI แล้ว จะไม่ถูกลบด้วยวิธีเหล่านี้</p>
      </section>

      <section className="doc-section" aria-labelledby="questions-title">
        <h2 id="questions-title">มีคำถาม</h2>
        <p>
          ถามได้
          <a href={`${MATPILOT_SOURCE}/issues`} target="_blank" rel="noopener">
            ที่ GitHub ของ {PROJECT_NAME}
          </a>{' '}
          ใครก็อ่านสิ่งที่เขียนไว้ที่นั่นได้ จึงไม่ควรใส่ชื่อหรือเรื่องส่วนตัว ถ้าเป็นปัญหาด้านความปลอดภัย มี
          <a href={`${MATPILOT_SOURCE}/security/policy`} target="_blank" rel="noopener">
            ช่องทางแจ้งแบบส่วนตัว
          </a>
        </p>
        <p className="muted">แก้ไขล่าสุด: 27 ธันวาคม 2569</p>
      </section>
      <DocsNext from="/docs/privacy" />
    </>
  );
}
