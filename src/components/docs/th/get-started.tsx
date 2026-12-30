// from: src/app/(site)/docs/get-started/page.tsx 0d688edc8aa7

import { PageLink as Link } from '@/components/PageLink';
import { DocsNext } from '../DocsNav';
import { Shot } from '../Shot';
import { CableIcon, ComputerIcon, HubIcon } from '../icons';
import { PybricksInstallEv3Th } from './PybricksInstallEv3Th';
import { PybricksInstallTh } from './PybricksInstallTh';

/**
 * Get started (/docs/get-started) in Thai (ADR 0029). The pages' buttons are named as they show
 * them in Thai; the browser's device picker keeps its own words (Pair, Connect).
 */
export default function GetStartedTh() {
  return (
    <>
      <h1>เริ่มต้นใช้งาน</h1>

      <section className="doc-section" aria-labelledby="need-title">
        <h2 id="need-title">ของที่ต้องใช้</h2>
        <p>
          ถ้าแค่ลองเล่น ไม่ต้องมีอะไรเลย: ที่หน้า<Link href="/learn">เรียน</Link> หุ่นยนต์บนสนามแบบ 3D
          จะทำตามบล็อกของคุณ ส่วนถ้าใช้กับหุ่นจริง ต้องมี:
        </p>
        <ul className="doc-steps doc-steps-plain">
          <li>
            <HubIcon />
            <div>
              <strong>ฮับ LEGO® SPIKE Prime</strong> ที่ชาร์จแบตเตอรี่แล้ว
            </div>
          </li>
          <li>
            <CableIcon />
            <div>
              <strong>สาย USB ของฮับ</strong> (micro-USB) ใช้แค่ตอนลง Pybricks ให้ฮับ
            </div>
          </li>
          <li>
            <ComputerIcon />
            <div>
              <strong>คอมพิวเตอร์ที่มี Chrome หรือ Edge</strong>: Windows, macOS, ChromeOS หรือ Android ส่วน
              Firefox, Safari, iPad และ iPhone ใช้ Bluetooth จากหน้าเว็บไม่ได้ จึงเชื่อมต่อกับฮับไม่ได้
            </div>
          </li>
        </ul>
      </section>

      <PybricksInstallTh />

      <section className="doc-section" aria-labelledby="connect-title">
        <h2 id="connect-title">เชื่อมต่อกับฮับ</h2>
        <ol className="doc-numbered">
          <li>เปิดฮับด้วยปุ่มตรงกลาง</li>
          <li>
            เปิดหน้า<Link href="/blocks">บล็อก</Link> แล้วกด <strong>เชื่อมต่อฮับ</strong> (มุมขวาบน)
          </li>
          <li>
            เบราว์เซอร์จะแสดงรายชื่อฮับที่อยู่ใกล้ ๆ และใช้ Pybricks เลือกฮับของคุณ แล้วกด <strong>Pair</strong>{' '}
            หรือ <strong>Connect</strong>
          </li>
          <li>ตอนนี้ปุ่มจะแสดงชื่อฮับของคุณ และแถบเหนือบล็อกจะบอกว่ามีอะไรเสียบอยู่ที่แต่ละพอร์ต</li>
        </ol>
        <Shot
          name="blocks-page"
          alt="หน้าบล็อก มีปุ่มเชื่อมต่อฮับอยู่มุมขวาบน และแถบพอร์ตอยู่เหนือบล็อก"
          marks={[
            { at: 'connect', label: 'เชื่อมต่อฮับ: กดแล้วเลือกฮับของคุณ' },
            { at: 'devices', label: 'มีอะไรเสียบอยู่ที่แต่ละพอร์ต เมื่อเชื่อมต่อฮับแล้ว' },
            { at: 'run', label: 'Run เริ่มโปรแกรมของคุณบนฮับ' },
          ]}
        />
      </section>

      <section className="doc-section" aria-labelledby="usb-title">
        <h2 id="usb-title">หรือเชื่อมต่อด้วยสาย USB</h2>
        <p>
          ถ้าฮับมี <strong>Pybricks v4.1.1 หรือใหม่กว่า</strong> ใช้สาย USB ได้ด้วย: ไม่ต้องจับคู่ และไม่มีอะไรใกล้ ๆ
          มารบกวน เสียบสาย เปิดฮับ แล้วกด <strong>USB</strong> ข้างปุ่มเชื่อมต่อฮับ เบราว์เซอร์จะแสดงฮับขึ้นมา
          ให้เลือกฮับนั้น
        </p>
        <ul className="doc-notes">
          <li>
            Pybricks รุ่นเก่า เช่น v4.0.1 และเฟิร์มแวร์ของแอป LEGO® ใช้สาย USB ได้แค่ชาร์จไฟ
            ให้อัปเดตตามขั้นตอนด้านบน: ตัวติดตั้งของ Pybricks จะลง Pybricks รุ่นใหม่ล่าสุดให้ฮับ
          </li>
          <li>
            ปุ่ม USB จะขึ้นเฉพาะในเบราว์เซอร์ที่ใช้ได้: Chrome และ Edge บนคอมพิวเตอร์ และ Chrome รุ่นใหม่บน Android
          </li>
          <li>บน Linux ผู้ใช้ของคุณต้องได้รับอนุญาตให้ใช้พอร์ตอนุกรม (serial port) คือกลุ่ม dialout</li>
          <li>ถอดสายออกแล้วโปรแกรมไม่หยุด: กดปุ่มตรงกลางของฮับเพื่อหยุด</li>
        </ul>
      </section>

      <section className="doc-section" aria-labelledby="first-title">
        <h2 id="first-title">โปรแกรมแรกของคุณ</h2>
        <p>
          หน้าบล็อกจะเริ่มด้วยโปรแกรมเล็ก ๆ: มอเตอร์ A หมุนหนึ่งในสี่รอบ สี่ครั้ง เสียบมอเตอร์ที่พอร์ต A แล้วกด{' '}
          <strong>Run</strong> กด <strong>หยุด</strong> เพื่อหยุดก่อนจบ: มอเตอร์ทุกตัวจะหยุดไปด้วย
        </p>
        <p>
          ทีนี้ลองแก้ดู แตะ <strong>A</strong> บนบล็อกมอเตอร์เพื่อเลือกพอร์ตอื่น หรือลากบล็อกจากหมวดทางซ้ายเข้ามา หน้า
          <Link href="/docs/blocks">บล็อก</Link>
          ในคู่มืออธิบายแต่ละส่วนไว้
        </p>
      </section>

      <section className="doc-section" aria-labelledby="trouble-title">
        <h2 id="trouble-title">ถ้าไม่เห็นฮับในรายชื่อ</h2>
        <ul className="doc-notes">
          <li>ฮับเปิดอยู่ไหม และลง Pybricks แล้วหรือยัง? ฮับที่ใช้เฟิร์มแวร์ของแอป LEGO® จะไม่ขึ้นในรายชื่อ</li>
          <li>ฮับเชื่อมต่อกับอย่างอื่นอยู่หรือเปล่า เช่น Pybricks Code ในอีกแท็บ? ยกเลิกการเชื่อมต่อที่นั่นก่อน</li>
          <li>เปิด Bluetooth ของคอมพิวเตอร์แล้วหรือยัง?</li>
          <li>
            หน้าแรกตรวจคอมพิวเตอร์เครื่องนี้และฮับของคุณได้:{' '}
            <Link href="/#check-title">ตรวจคอมพิวเตอร์เครื่องนี้และฮับของคุณ</Link>
          </li>
        </ul>
      </section>

      <PybricksInstallEv3Th />
      <DocsNext from="/docs/get-started" />
    </>
  );
}
