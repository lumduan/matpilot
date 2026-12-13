// from: src/app/(site)/docs/blocks/page.tsx a62582313f39

import Link from 'next/link';
import { DocsNext } from '../DocsNav';
import { Shot } from '../Shot';
import { STALL_STRENGTH_DEFAULT } from '@/lib/blocks/pybricks';
import { DEFAULT_LINE, LINE_SEARCH_DEFAULT_MM } from '@/lib/robots/line-program';
import { WALL_PUSH_DEFAULT } from '@/lib/robots/wall-program';
import { BlocksBasicsTh } from './BlocksBasicsTh';

/**
 * Blocks (/docs/blocks) in Thai (ADR 0029). The Blocks page's buttons and panes are named as the
 * page shows them in Thai; its toolbox categories, search box and blocks keep their English names
 * until the blocks are translated (step 3; docs/translation/thai.md).
 */
export default function BlocksDocsTh() {
  return (
    <>
      <h1>บล็อก</h1>
      <p className="home-lead">
        ต่อบล็อกเข้าด้วยกันเป็นโปรแกรม แล้วรันบนฮับของคุณ ทุกบล็อกจะกลายเป็นโค้ด Python หนึ่งบรรทัดด้วย
        คุณจึงเห็นโค้ดจริงค่อย ๆ โตขึ้นขณะที่ต่อบล็อก
      </p>

      <section className="doc-section" aria-labelledby="tour-title">
        <h2 id="tour-title">หน้าบล็อก</h2>
        <Shot
          name="blocks-page"
          alt="หน้าบล็อก พร้อมตัวเลขบนส่วนต่าง ๆ"
          marks={[
            { at: 'search', label: 'Search: พิมพ์คำ เช่น “wait” หรือ “turn”' },
            { at: 'categories', label: 'หมวดบล็อก แตะหมวดหนึ่งเพื่อดูบล็อกในหมวดนั้น' },
            {
              at: 'start',
              label: '“when the program starts”: วางบล็อกของคุณไว้ใต้บล็อกนี้ ตามลำดับ',
            },
            { at: 'run', label: 'Run ส่งโปรแกรมไปที่ฮับแล้วเริ่มทำงาน' },
            {
              at: 'connect',
              label: 'เชื่อมต่อฮับ: เชื่อมต่อผ่าน Bluetooth ส่วนปุ่ม USB ข้าง ๆ ใช้กับสาย USB',
            },
            { at: 'devices', label: 'มีอะไรเสียบอยู่ที่แต่ละพอร์ต แบบสด ๆ' },
            { at: 'view', label: 'ดูเป็นบล็อก หรือดู Python เต็มหน้า' },
            { at: 'python', label: 'Python ที่บล็อกของคุณสร้างขึ้น' },
            { at: 'undo', label: 'เลิกทำ และ ทำซ้ำ' },
            { at: 'save', label: 'เปิด บันทึก และ เริ่มใหม่' },
            { at: 'tabs', label: 'แท็บ: + เพิ่มแท็บสำหรับบล็อกของเราเอง' },
            { at: 'robot', label: 'หุ่นยนต์ที่โปรแกรมนี้ขับ' },
            { at: 'panes', label: 'Python มอนิเตอร์ กราฟ และผู้ช่วย AI' },
            { at: 'help', label: 'วิธีใช้: เปิดหน้านี้' },
          ]}
        />
        <BlocksBasicsTh />
        <p className="doc-tip">
          บล็อกแต่ละตัวทำอะไร และควรใช้ตัวไหน? <strong>print</strong> หรือ <strong>write</strong>? ดูที่{' '}
          <Link href="/docs/every-block">บล็อกทุกตัว</Link>: ทุกบล็อก ใช้ตอนไหน ได้ Python แบบไหน
          และบล็อกที่หน้าตาคล้ายกัน
        </p>
        <p className="doc-tip">
          บล็อกที่<strong>สีจาง</strong> (เป็นลายทางในธีมมืด) ไม่ได้ต่ออยู่กับโปรแกรม จึงไม่ทำงาน ลากไปไว้ใต้ “when
          the program starts” (หรือต่อเข้ากับบล็อกที่อยู่ข้างบน) จนติดเข้าที่ หน้านี้จะแสดงบล็อกแบบนี้ไว้ใต้{' '}
          <strong>ไม่ได้ทำงาน</strong> แตะบล็อกไหนก็จะพาไปหาบล็อกนั้น
        </p>
        <p className="doc-tip">
          การต่อบล็อกมีเสียงเล็ก ๆ: เสียงคลิกเมื่อบล็อกติดเข้าที่ เสียงเคาะเบา ๆ เมื่อวางบล็อกไว้เดี่ยว ๆ
          เสียงคลิกแบบหมุนปุ่มเมื่อเปลี่ยนการเลี้ยวหรือตัวเลข เสียงเร่งเครื่องสำหรับความเร็ว และเสียงแตะเมื่อเลือกตัวเลือก
          การเลิกทำไม่มีเสียง ลำโพงที่แถบด้านบนใช้ปิดเสียงเหล่านี้ (และเสียงมอเตอร์ของหุ่นในหน้าเรียนและหน้าสนาม)
          สำหรับเบราว์เซอร์นี้
        </p>
        <p className="doc-tip">
          เมื่อเชื่อมต่อฮับแล้ว MatPilot จะตรวจว่ามอเตอร์และเซนเซอร์ทุกตัวที่โปรแกรมใช้ เสียบอยู่ที่พอร์ตของมันจริง
          ถ้าขาดตัวไหน จะบอกว่าเป็นพอร์ตไหนและบล็อกไหน แล้ว <strong>Run</strong> จะรอจนกว่าคุณจะเสียบ
          หรือเลือกพอร์ตอื่น
        </p>
      </section>

      <section className="doc-section" aria-labelledby="pictures-title">
        <h2 id="pictures-title">ภาพบนบล็อก</h2>
        <p>บล็อกหลายตัวมีภาพให้แตะ แตะแล้วจะเปิดภาพที่ใหญ่ขึ้นให้เลือก: ไม่ต้องจำตัวเลข</p>
        <div className="doc-pair">
          <Shot
            name="blocks-port"
            alt="ตัวเลือกพอร์ต: ภาพวาดของฮับที่มีพอร์ต A ถึง F"
            caption="พอร์ต: แตะตรงที่เสียบมอเตอร์หรือเซนเซอร์ไว้ ถ้าเชื่อมต่อฮับอยู่ แต่ละพอร์ตจะบอกว่าเจออะไรเสียบอยู่"
          />
          <Shot
            name="blocks-turn"
            alt="หน้าปัดการเลี้ยว: หุ่นยนต์มองจากด้านบน หันไปทางที่จะหัน และข้างล่างมีทางเลี้ยว (ซ้ายหรือขวา) กับจำนวนองศาในช่อง"
            caption="การเลี้ยว: ลากหุ่นบนหน้าปัดไปยังทิศที่ต้องการให้หัน หรือเลือก ↶ ซ้าย หรือ ↷ ขวา แล้วพิมพ์จำนวนองศา"
          />
        </div>
      </section>

      <section className="doc-section" aria-labelledby="motors-title">
        <h2 id="motors-title">หลายมอเตอร์พร้อมกัน</h2>
        <p>
          “motor … run for” จะรอจนมอเตอร์ของมันหมุนเสร็จ บล็อกแบบนี้สองตัวจึงหมุนมอเตอร์ทีละตัว
          ถ้าจะหมุนมอเตอร์สองตัวขึ้นไปพร้อมกัน เช่น สองข้างของก้ามคีบ ให้กด <strong>⊕</strong> บนบล็อกมอเตอร์
        </p>
        <ul className="doc-notes">
          <li>
            กด ⊕ แต่ละครั้งจะเพิ่มมอเตอร์หนึ่งตัว ที่มีพอร์ตและ ↻ หรือ ↺ ของตัวเอง: “motor C run ↻ and D ↺ for 1
            rotations” ส่วน ⊖ เอาตัวสุดท้ายออก มอเตอร์ที่หันหน้าเข้าหากันต้องใช้ลูกศรคนละทาง
          </li>
          <li>
            <strong>run for</strong> เริ่มหมุนทุกตัวในจังหวะเดียวกัน แล้วรอจนทุกตัวหมุนเสร็จ{' '}
            <strong>start</strong> และ <strong>stop</strong> ก็มี ⊕ เหมือนกัน
          </li>
          <li>
            ถ้าใช้จอย: ในหมวด <strong>Controller</strong> บล็อก “triggers RT ↻ and LT ↺ runs motors …”
            หมุนมอเตอร์ของมันเมื่อกด RT และหมุนกลับอีกทางเมื่อกด LT ยิ่งกดแรงยิ่งเร็ว
            แตะที่มอเตอร์บนบล็อกเพื่อเลือกมากกว่าหนึ่งตัว
          </li>
        </ul>
      </section>

      <section className="doc-section" aria-labelledby="together-title">
        <h2 id="together-title">ทำสองอย่างพร้อมกัน</h2>
        {/* run_task and multitask: Pybricks v4.1.3, cited in src/lib/blocks/tasks.ts and
            src/lib/blocks/async-python.ts (ADR 0025). */}
        <p>
          บล็อกทำงานทีละตัวตามลำดับ: หุ่นขับไปก่อน แล้วก้ามคีบจึงอ้า ถ้าจะให้ทำทั้งสองอย่างในเวลาเดียวกัน ให้ใส่ไว้ใน{' '}
          <strong>at the same time</strong> ในหมวด <strong>Control</strong>: มีหลายช่อง
          แต่ละช่องใส่บล็อกได้หนึ่งชุด ช่วยประหยัดเวลาได้ในทุกภารกิจ
        </p>
        <ul className="doc-notes">
          <li>
            <strong>wait for all</strong>: โปรแกรมจะไปต่อที่บล็อกข้างล่างเมื่อทุกช่องทำเสร็จ
            ทั้งหมดจึงใช้เวลาเท่ากับช่องที่ใช้เวลานานที่สุด
          </li>
          <li>
            <strong>until the first one finishes</strong>: เมื่อช่องหนึ่งทำเสร็จ ช่องอื่นจะหยุด
            พร้อมมอเตอร์ของมัน ไฟที่กะพริบไม่รู้จบจะหยุดเมื่อการขับจบ และ “wait 2 seconds”
            ในช่องหนึ่งก็คือการจำกัดเวลาให้อีกช่อง
          </li>
          <li>⊕ เพิ่มช่อง ได้สูงสุด 4 ช่อง ⊖ เอาช่องสุดท้ายออก</li>
          <li>
            ใช้มอเตอร์ตัวเดียวกันในสองช่องได้ แต่คำสั่งที่มาทีหลังจะทำแทน และอีกช่องจะไปทำบล็อกถัดไปของมัน
            หน้านี้จะบอกไว้ใต้หัวข้อ ควรรู้
          </li>
          <li>
            ใน Python แต่ละช่องคือ <code>async def</code> หนึ่งตัว และ <code>multitask</code>{' '}
            รันทุกช่องพร้อมกัน โปรแกรมที่มีบล็อกนี้จะรันด้วย <code>run_task</code> การเคลื่อนที่และการรอในโปรแกรมจึงมี{' '}
            <code>await</code> นำหน้า ส่วนโปรแกรมที่ไม่มีบล็อกนี้ก็ยังเหมือนเดิม
          </li>
          <li>
            ในด่านของหน้าเรียน การรันจะแสดงแต่ละช่องเป็นแถบใต้สนาม ตั้งแต่ตอนที่ช่องนั้นเริ่มจนถึงตอนจบ:
            ทั้งหมดใช้เวลาเท่ากับแถบที่ยาวที่สุด
          </li>
        </ul>
        <Shot
          name="blocks-tasks"
          alt="“at the same time, wait for all” มี “move forward 300 mm” อยู่ในช่องหนึ่ง และ “motor C run for 90 degrees” อยู่อีกช่อง พร้อม Python ของมัน: async def สองส่วน และ await multitask"
          caption="ขับไปพร้อมกับหมุนมอเตอร์ C แล้วจึงเลี้ยว: Python รันทั้งสองส่วนด้วย multitask"
          marks={[
            { at: 'mode', label: 'Wait for all หรือ until the first one finishes' },
            { at: 'plus', label: '⊕ เพิ่มช่อง ⊖ เอาช่องสุดท้ายออก' },
            { at: 'python', label: 'multitask รันส่วนต่าง ๆ พร้อมกัน' },
          ]}
        />
      </section>

      <section className="doc-section" aria-labelledby="when-title">
        <h2 id="when-title">เมื่อมีบางอย่างเกิดขึ้น</h2>
        {/* run_task and multitask: Pybricks v4.1.3, cited in src/lib/blocks/events.ts (ADR 0025,
            D1 C). */}
        <p>
          บล็อก <strong>when</strong> เริ่มชุดบล็อกของตัวเอง อยู่ข้าง ๆ{' '}
          <strong>when the program starts</strong> มันจะคอยถามคำถามของมันไปเรื่อย ๆ ขณะที่โปรแกรมทำงาน
          และทุกครั้งที่คำตอบกลายเป็นจริง บล็อกที่อยู่ใต้มันจะทำงาน บล็อกนี้อยู่ในหมวด <strong>Control</strong>{' '}
          และมีแบบที่ใส่เซนเซอร์ไว้ให้แล้วในหมวด <strong>Conditions</strong> กับแบบที่ใส่ปุ่มไว้ให้แล้วในหมวด{' '}
          <strong>Controller</strong>
        </p>
        <ul className="doc-notes">
          <li>
            หลังทำบล็อกของมันเสร็จ มันจะรอจนคำถามกลับเป็นเท็จอีกครั้ง
            หุ่นที่ขับผ่านเส้นแดงหนึ่งเส้นจึงทำบล็อกเหล่านั้นแค่ครั้งเดียว ไม่ว่าเซนเซอร์จะเห็นสีแดงนานแค่ไหน
          </li>
          <li>
            มันหยุดเมื่อโปรแกรมจบ ให้โปรแกรมทำงานต่อไปเรื่อย ๆ ด้วย <strong>repeat forever</strong>{' '}
            หรือบล็อกที่ใช้เวลาสักพัก: โปรแกรมที่จบทันทีจะไม่เหลือเวลาให้บล็อก “when” เลย และหน้านี้จะบอกไว้ใต้หัวข้อ ควรรู้
          </li>
          <li>บล็อก “when” เปลี่ยนค่าตัวแปรที่โปรแกรมรออยู่ได้: นับเส้นแดง แล้วหยุดหลังเส้นที่ 3</li>
          <li>
            ใน Python แต่ละตัวคือ <code>async def</code> ที่อยู่ถัดจาก <code>main()</code>{' '}
            และบรรทัดสุดท้ายรันทั้งหมดด้วย <code>multitask</code> จนกว่า <code>main()</code> จะจบ เหมือน{' '}
            <strong>at the same time</strong> คือทำให้โปรแกรมรันด้วย <code>run_task</code>
          </li>
        </ul>
        <Shot
          name="blocks-when"
          alt="โปรแกรมขับไป 3 วินาที ข้าง ๆ มี “when colour sensor D sees red” ที่เล่นเสียงบี๊บ Python ของมัน: async def main, async def when_1 กับลูปรอสองลูป และ run_task(multitask(main(), when_1(), race=True))"
          caption="หุ่นขับไป 3 วินาที และส่งเสียงบี๊บทุกครั้งที่ขับผ่านเส้นแดง"
          marks={[
            { at: 'when', label: 'ทุกครั้งที่เซนเซอร์เจอสีแดง จะมีเสียงบี๊บ' },
            { at: 'python', label: 'บล็อก “when” เป็นฟังก์ชันของตัวเอง' },
            { at: 'run', label: 'มันรันข้าง ๆ main() จนกว่า main() จะจบ' },
          ]}
        />
      </section>

      <section className="doc-section" aria-labelledby="messages-title">
        <h2 id="messages-title">ส่งข้อความระหว่างหุ่น</h2>
        {/* BLERadio: Pybricks v4.1.3, cited in src/lib/blocks/pybricks.ts (ADR 0026). */}
        <p>
          หุ่นสองตัวบอกอะไรกันได้ผ่านวิทยุของฮับ ด้วยบล็อกในหมวด <strong>Messages</strong>{' '}
          หุ่นที่เป็นทีมเดียวกันผลัดกันทำ ส่งงานต่อให้กัน หรือบอกว่าเจออะไร
        </p>
        <ul className="doc-notes">
          <li>
            <strong>send message “go”</strong> ส่งคำหรือตัวเลข หุ่นจะส่งข้อความนั้นไปเรื่อย ๆ จนกว่าจะส่งข้อความอื่น
            หุ่นอีกตัวจึงมาดูทีหลังได้ คำหนึ่งยาวได้ไม่เกิน 24 ตัวอักษร
          </li>
          <li>
            <strong>wait until message “go”</strong> รอจนหุ่นอีกตัวส่งข้อความนั้นมา
          </li>
          <li>
            <strong>last message</strong> คือสิ่งที่หุ่นอีกตัวกำลังส่งอยู่ตอนนี้ หรือ None ถ้ายังไม่มีอะไรมา
            เปรียบเทียบด้วย <strong>=</strong> เช่น เพื่อเลือกบ้านตามสีที่หุ่นอีกตัวเห็น
          </li>
          <li>
            หุ่นแต่ละตัวส่งข้อความบนช่องสัญญาณของตัวเอง และฟังช่องสัญญาณของอีกตัว
            ด่านในหน้าเรียนที่มีหุ่นสองตัวจะกำหนดช่องสัญญาณให้แต่ละตัว บนสนามที่มีหุ่นตัวเดียว จะไม่มีข้อความตอบกลับมา “wait
            until message” จึงรอจนหมดเวลา
          </li>
          <li>หุ่นสองตัวที่ต่างก็รอให้อีกตัวพูดก่อน จะรอกันไม่รู้จบ ต้องมีตัวหนึ่งส่งก่อน</li>
        </ul>
      </section>

      <section className="doc-section" aria-labelledby="stall-title">
        <h2 id="stall-title">จนกว่าจะมีอะไรมาหยุด</h2>
        {/* What a stall is: Pybricks v4.1.3, cited in src/lib/blocks/pybricks.ts
            (https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/lib/pbio/src/servo.c#L269-L270
            and https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/lib/pbio/src/servo.c#L809-L812). */}
        <p>
          มอเตอร์จะ<strong>ติดขัด (stall)</strong> เมื่อถูกสั่งให้หมุน แต่มีบางอย่างขวางไว้: มันหมุนช้ากว่า 20
          องศาต่อวินาที นาน 0.2 วินาที ในหมวด <strong>Motors</strong> ใต้หัวข้อ “Until something stops it”:
        </p>
        <ul className="doc-notes">
          <li>
            <strong>motor A run ↻ until it stalls, strength {STALL_STRENGTH_DEFAULT} %</strong>{' '}
            หมุนมอเตอร์จนติดขัด แล้วยึดไว้ตรงนั้น บล็อกถัดไปจะรอจนถึงตอนนั้น ใช้กับก้ามคีบที่หุบเข้าหาสิ่งของ
            หรือแขนที่หมุนไปจนสุดทาง strength คือแรงที่ยอมให้ดันได้ ตั้งแต่ 1 ถึง 100 %: ยิ่งน้อยยิ่งจับเบา
            บล็อกนี้หมุนมอเตอร์ได้ทีละตัว
          </li>
          <li>
            <strong>motor A go to position 0 °</strong> หมุนมอเตอร์ไปที่ตำแหน่งนั้น ไม่ว่าจะต้องหมุนไปทางไหน
            แล้วยึดไว้ตรงนั้น ตำแหน่งนับจากจุดที่ <strong>set motor A position to 0</strong> ตั้งเป็น 0 ไว้ครั้งล่าสุด
            ตัวเลขเดียวกันคือที่เดิมเสมอ: อ้าก้ามคีบไปที่ 0 หลังปล่อยของ ก้ามคีบก็จะอ้ากว้างเท่าเดิมสำหรับพัสดุชิ้นถัดไป
          </li>
          <li>
            <strong>motor A is stalled</strong> เป็นจริงตอนที่มอเตอร์ติดขัดอยู่ เช่น ใช้ใน “wait until”
          </li>
        </ul>
        <p className="doc-tip">
          ในหน้าสนาม ถ้าเปิดฟิสิกส์อยู่ มอเตอร์ล้อจะติดขัดเมื่อหุ่นดันติดกำแพงหรือสิ่งของ
          และมอเตอร์ของก้ามคีบหรือแขนจะติดขัดเมื่อชิ้นส่วนนั้นกดทับบางอย่าง หลังจากตั้งชิ้นส่วนที่ขยับได้ไว้ในหน้าหุ่นยนต์แล้ว (ดู{' '}
          <Link href="/docs/robots#moving-title">ชิ้นส่วนที่ขยับได้</Link>) ถ้าเป็นมอเตอร์อื่น “until it stalls”
          จะหยุดการรันและบอกไว้
        </p>
      </section>

      <section className="doc-section" aria-labelledby="place-title">
        <h2 id="place-title">หาตำแหน่งของหุ่น</h2>
        <p>
          การขับและการเลี้ยวทุกครั้งจะคลาดเคลื่อนไปนิดหน่อย และความคลาดเคลื่อนจะสะสมเพิ่มขึ้นเรื่อย ๆ
          เส้นบนสนามและกำแพงรอบสนามอยู่ที่เดิมเสมอ หุ่นที่หยุดบนเส้น หรือชิดกำแพงให้ตรง จึงรู้อีกครั้งว่าตัวเองอยู่ที่ไหน
          ในหมวด <strong>Movement</strong> ใต้หัวข้อ “Find your place: lines and walls”:
        </p>
        <ul className="doc-notes">
          <li>
            <strong>move forward until D sees the line</strong> ขับตรงไปจนเซนเซอร์สีที่พอร์ตนั้นอยู่เหนือเส้น
            แล้วหยุด แตะ “the line” เพื่อเปลี่ยนให้หยุดที่สีแดง เหลือง เขียว น้ำเงิน หรือขาวแทน เช่น ช่องสี่เหลี่ยมสีบนสนาม
            ถ้าเซนเซอร์ไม่เจออะไรภายใน {LINE_SEARCH_DEFAULT_MM} มม. หุ่นจะหยุด ส่งเสียงบี๊บ และบอกไว้ในมอนิเตอร์
          </li>
          <li>
            <strong>set the line</strong> บอกว่าเซนเซอร์อ่านค่าได้เท่าไรบนเส้น และบนสนามข้าง ๆ เส้น เป็น %
            หุ่นจะหยุดเมื่ออ่านได้ค่ากึ่งกลางระหว่างสองค่านี้ ถ้าไม่มีบล็อกนี้ บล็อกต่าง ๆ จะถือว่าเป็นเส้นดำบนสนามสีขาว (
            {DEFAULT_LINE.onLine} % และ {DEFAULT_LINE.onMat} %) วัดทั้งสองค่าบนสนามจริงด้วย “colour sensor
            … reflection” แล้ววางบล็อกนี้ไว้ตอนต้นโปรแกรม
          </li>
          <li>
            <strong>follow the line with D on its left edge for 300 mm</strong> ขับไปตามเส้น
            โดยให้เซนเซอร์สีอยู่บนขอบเส้นด้านหนึ่ง แล้วหยุด ถ้าเป็นขอบซ้าย เส้นจะอยู่ทางขวาของเซนเซอร์
            เมื่อมองไปทางที่หุ่นขับ วางเซนเซอร์ไว้บนขอบนั้นก่อนเริ่ม
          </li>
          <li>
            <strong>follow the line with D on its left edge until C sees the line</strong>{' '}
            เดินตามเส้นไปจนเซนเซอร์สีตัวที่สองเห็นเส้นขวาง แล้วหยุด ต้องมีเซนเซอร์สีสองตัวคนละพอร์ต
            ถ้าตัวที่สองไม่เจออะไรภายใน {LINE_SEARCH_DEFAULT_MM} มม. หุ่นจะหยุด ส่งเสียงบี๊บ และบอกไว้ในมอนิเตอร์
          </li>
          <li>
            <strong>follow the line between C and D for 300 mm</strong> ต้องมีเซนเซอร์สีสองตัวที่มองลงพื้น
            อยู่ข้างละตัวของเส้น โดยพอร์ตซ้ายอยู่ทางซ้ายของหุ่น หุ่นจะบังคับเลี้ยวให้ทั้งสองตัวอ่านค่าได้เท่ากัน
            ซึ่งทำให้เส้นอยู่ตรงกลางระหว่างเซนเซอร์ หุ่นจึงขับได้ตรงกว่าการเดินตามขอบเดียว
            เริ่มโดยให้เส้นอยู่ระหว่างเซนเซอร์
          </li>
          <li>
            <strong>follow the line between C and D until both see a crossing line</strong>{' '}
            เดินตามเส้นแบบเดียวกัน จนเซนเซอร์ทั้งสองตัวเห็นเส้นพร้อมกัน เช่น เส้นขวางหรือทางแยก แล้วหยุด
            ถ้าไม่เจออะไรภายใน {LINE_SEARCH_DEFAULT_MM} มม. หุ่นจะหยุด ส่งเสียงบี๊บ และบอกไว้ในมอนิเตอร์
          </li>
          <li>
            <strong>line up on the line going forward with C on the left and D on the right</strong>{' '}
            ต้องมีเซนเซอร์สีสองตัวที่มองลงพื้น อยู่ข้างละตัวของหุ่น ล้อแต่ละข้างจะค่อย ๆ คืบไปหาเส้นตามเซนเซอร์ฝั่งเดียวกัน
            และถอยกลับนิดหน่อยถ้าเลยไป หุ่นจึงจบโดยตั้งฉากกับเส้น เซนเซอร์ทั้งสองตัวอยู่บนขอบเส้น
            จากนั้นหุ่นจะนับระยะทางและการเลี้ยวจากตรงนั้น ถ้าเซนเซอร์ไม่เจอเส้นภายใน {LINE_SEARCH_DEFAULT_MM} มม.
            หุ่นจะหยุด ส่งเสียงบี๊บ และบอกไว้ในมอนิเตอร์
          </li>
          <li>
            <strong>square up on the wall going backward for 1 seconds</strong>{' '}
            ดันล้อทั้งสองข้างเข้าหากำแพงตามเวลานั้น ด้วยกำลัง {WALL_PUSH_DEFAULT} % หุ่นจึงแนบชิดกำแพง แล้วหยุด
            จากนั้นหุ่นจะนับระยะทางและการเลี้ยวจากตรงนั้น บล็อกนี้ดันตามเวลา ไม่ได้ขับไปจนถึงกำแพง: ใส่ “move backward
            … mm” ไว้ก่อน ให้หุ่นหยุดใกล้กำแพง หรือวางแผนการขับในแท็บเส้นทางของหน้าสนาม ซึ่งคำนวณระยะให้
          </li>
          <li>
            <strong>the robot is stuck</strong> เป็นจริงเมื่อหุ่นถูกสั่งให้ขับ แต่มีบางอย่างขวางไว้ เช่น กำแพง:
            ล้อของมันหมุนช้ากว่า 20 องศาต่อวินาที นาน 0.2 วินาที ใต้หัวข้อ “Back up until the wall stops the
            robot” ในรายการบล็อกมีบล็อกนี้มาพร้อมกับ “start moving backward” และ “stop moving”
            หุ่นจึงหากำแพงเจอไม่ว่ากำแพงจะอยู่ไกลแค่ไหน ถ้าจะให้แน่ใจว่าแนบชิดกำแพง ให้เพิ่ม “square up on the wall
            going backward for 0.5 seconds” ต่อท้าย ในหน้าสนาม บล็อกนี้ต้องเปิดฟิสิกส์ในแท็บการรัน
          </li>
        </ul>
        <p className="doc-tip">
          หุ่นจริงอาจหยุดเลยขอบเส้นไปนิดหน่อย และเลยไปมากขึ้นเมื่อขับเร็วขึ้น ใช้ความเร็วเท่าเดิมทุกครั้ง หุ่นจะได้หยุดที่เดิม
        </p>
        <p className="doc-tip">
          การเดินตามเส้นใช้ได้กับเส้นตรงและโค้งกว้าง ๆ ที่มุมหักศอก เซนเซอร์จะหลุดจากขอบเส้น: ให้หยุดที่มุมด้วย “follow
          the line … until … sees the line” แล้วเลี้ยว และเดินตามเส้นถัดไป
        </p>
        <p className="doc-tip">
          สำหรับ “follow the line between …” ให้วางเซนเซอร์สองตัวห่างกันประมาณ 1.5 เท่าของความกว้างเส้น:
          ประมาณ 30 ถึง 35 มม. สำหรับเส้นกว้าง 20 มม. วัดจากกึ่งกลางถึงกึ่งกลาง ถ้าห่างกันเกิน 2 เท่าของความกว้างเส้น
          หุ่นจะส่ายไปมา ที่ทางแยกที่เส้นแยกออกไปข้างหน้า ให้หยุดด้วย “… until both see a crossing line”
          แล้วขับผ่านทางแยกด้วย “move … mm” ก่อนเดินตามเส้นต่อ
          ไม่อย่างนั้นหุ่นจะเลี้ยวเข้าไปในเส้นที่แยกออกไปเส้นใดเส้นหนึ่ง
        </p>
        <p className="doc-tip">
          การจัดตรงเส้นตั้งใจให้ช้า ให้ขับเข้าไปใกล้เส้นก่อน โดยหันหน้าเข้าหาเส้นคร่าว ๆ ด้วย “move … mm” หรือแท็บ
          เส้นทางของหน้าสนาม เลือกพอร์ตให้เซนเซอร์ทางซ้ายเป็นตัวที่อยู่ทางซ้ายของหุ่น เมื่อมองไปทางที่หุ่นเดินหน้า
        </p>
        <p className="doc-tip">
          หุ่นจะแนบกำแพงได้เรียบแค่ไหน ขึ้นอยู่กับตัวหุ่น: ด้านหลังที่เรียบหรือมีกันชนจะช่วยได้ หลังชิดกำแพงให้ตรงแล้ว
          ให้ขับออกห่างจากกำแพงก่อนเลี้ยว มุมของหุ่นจะได้ไม่ชนกำแพง
        </p>
        <p>
          แท็บเส้นทางของหน้าสนามวางแผนท่าเหล่านี้บนสนามของคุณ แสดงว่าหุ่นหยุดตรงไหน และแปลงเป็นบล็อกเหล่านี้ให้ หน้า
          <Link href="/docs/lines-and-walls">เส้นและกำแพง</Link> แสดงแต่ละแบบ พร้อมภาพ
        </p>
      </section>

      <section className="doc-section" aria-labelledby="navigator-title">
        <h2 id="navigator-title">Where am I: ติดตามตำแหน่งเหมือนต้นหน</h2>
        {/* The gyro and the drive base: Pybricks v4.1.3, cited in src/lib/blocks/pybricks.ts (ADR 0027). */}
        <p>
          ต้นหนบนเรือรู้ว่าเรืออยู่ที่ไหน จากจุดที่ออกเดินทาง ทิศที่ไป และระยะทางที่ไป แล้วแก้ตำแหน่งให้ถูกทุกครั้งที่เห็นจุดสังเกต
          ด้วยบล็อกในหมวด <strong>Where am I</strong> หุ่นก็ทำแบบเดียวกันบนสนาม ตลอดเวลา
          ขณะที่โปรแกรมทำงานของมันไป
        </p>
        <ul className="doc-notes">
          <li>
            <strong>keep track of where I am: start at x … y … facing …</strong> ต้องมาก่อน
            พร้อมจุดที่หุ่นยืนอยู่: x และ y เป็น มม. นับจากมุมซ้ายล่างของสนาม และทิศที่หุ่นหัน 0° คือทางขวา 90°
            คือขึ้นไปทางด้านบนของสนาม จากนั้นหุ่นจะบวกระยะที่ล้อขับไป ในทิศที่ไจโรบอก และใช้ไจโรช่วยบังคับเลี้ยวด้วย
            ใช้บล็อกนี้อีกครั้งเพื่อบอกว่า “ตอนนี้ฉันอยู่ตรงนี้” เช่น หลังชิดกำแพงให้ตรง
          </li>
          <li>
            <strong>a line at x = … mm</strong> และ <strong>a line at y = … mm</strong>{' '}
            บอกหุ่นว่าเส้นดำบนสนามอยู่ตรงไหน ทุกครั้งที่เซนเซอร์สีไปถึงเส้นหนึ่ง หุ่นจะแก้ x หรือ y ของตัวเองให้ถูก
            เส้นที่อยู่ห่างจากที่หุ่นคาดไว้มาก (เกิน 80 มม.) จะไม่ถูกนับ หุ่นที่หลงทางจะได้ไม่กระโดดไปที่เส้นผิด
          </li>
          <li>
            <strong>where I am</strong> คือ x, y หรือทิศที่หุ่นหัน ส่วน <strong>drive to x … y …</strong> และ{' '}
            <strong>turn to face …°</strong> ใช้ตำแหน่งนี้ในการเคลื่อนที่
          </li>
          <li>
            โปรแกรมต้องมีหุ่นของมัน (จากหน้าหุ่นยนต์) จึงจะรู้ว่าเซนเซอร์สีอยู่ตรงไหน ถ้าไม่มี หุ่นจะติดตามตำแหน่งโดยไม่ใช้เส้น
          </li>
          <li>
            บนสนาม หุ่นโปร่งใสจะแสดงว่าหุ่นคิดว่าตัวเองอยู่ที่ไหน ข้าง ๆ ตำแหน่งที่หุ่นอยู่จริง
            และมีเครื่องหมายสีส้มทุกครั้งที่เส้นช่วยแก้ตำแหน่ง หลังการรัน หุ่นคิดว่าตัวเองอยู่ตรงไหน จะบอกว่าคลาดไปเท่าไร
            และวาดทับการรันให้ดู บนหุ่นจริง จะพิมพ์ข้อมูลเดียวกันเป็นบรรทัดที่ขึ้นต้นด้วย @nav ใน มอนิเตอร์
          </li>
        </ul>
      </section>

      <section className="doc-section" aria-labelledby="conditions-title">
        <h2 id="conditions-title">Conditions: if, else และ switch</h2>
        <p>
          หมวด <strong>Conditions</strong> มีบล็อกที่ใช้ตัดสินใจ บล็อกคำถามแต่ละตัว (บล็อกรูปหกเหลี่ยม)
          เป็นจริงหรือเท็จ: “colour sensor sees red”, “distance sensor is closer than 100 mm”, “touch
          sensor is pressed”
        </p>
        <ul className="doc-notes">
          <li>
            <strong>if</strong> ทำบล็อกที่อยู่ข้างใน เฉพาะเมื่อคำถามเป็นจริง
          </li>
          <li>
            <strong>if … else</strong> ทำอย่างหนึ่ง หรืออีกอย่างหนึ่ง
          </li>
          <li>
            <strong>else if</strong> ถามคำถามอื่นต่อ เมื่อคำถามแรกเป็นเท็จ
          </li>
          <li>
            <strong>switch on</strong> ตรวจสิ่งหนึ่งครั้งเดียว เช่น สีที่เซนเซอร์เห็น แล้วทำกรณีที่ตรงกัน หรือ
            “otherwise” กด ⊕ เพื่อเพิ่มกรณี และ ⊖ เพื่อเอากรณีสุดท้ายออก
          </li>
        </ul>
        <div className="doc-pair">
          <Shot
            name="blocks-conditions"
            alt="หมวด Conditions เปิดอยู่: if, if else, else if, switch on และบล็อกคำถาม"
            caption="หมวด Conditions"
          />
          <Shot
            name="blocks-switch"
            alt="switch บนเซนเซอร์สี มีกรณีสำหรับสีแดง น้ำเงิน และเหลือง พร้อม Python ของมัน"
            caption="switch บนเซนเซอร์สี และ Python ที่ได้: if … elif … else"
            marks={[
              { at: 'plus', label: '⊕ เพิ่มกรณี ⊖ เอากรณีสุดท้ายออก' },
              { at: 'python', label: 'อ่านค่าสีครั้งเดียว เก็บไว้ใน switch_value' },
            ]}
          />
        </div>
        <p className="doc-tip">
          ใส่ switch ไว้ใน <strong>repeat forever</strong> หุ่นจะได้ตรวจไปเรื่อย ๆ
        </p>
      </section>

      <section className="doc-section" aria-labelledby="python-title">
        <h2 id="python-title">Python</h2>
        <p>
          กด <strong>Python</strong> เพื่อดูโค้ดที่บล็อกของคุณสร้างขึ้น โค้ดจะเปลี่ยนตามเมื่อคุณขยับบล็อก กด{' '}
          <strong>แก้ไข</strong> เพื่อแก้ Python เอง: เมื่อกด <strong>อัปเดตบล็อก</strong> MatPilot
          จะแปลงกลับเป็นบล็อก และทำเครื่องหมายบรรทัดที่แปลงเป็นบล็อกไม่ได้
        </p>
      </section>

      <section className="doc-section" aria-labelledby="tabs-title">
        <h2 id="tabs-title">บล็อกของเราเอง ในแท็บ</h2>
        <p>
          ในหมวด <strong>Functions</strong> บล็อก “define” ใช้สร้างบล็อกของเราเอง เช่น “square”
          ที่ขับเป็นรูปสี่เหลี่ยม ใส่ค่าที่ส่งเข้าไป (input) ด้วย ⊕ เช่น ความยาวของด้าน เก็บบล็อกแบบนี้ไว้ในแท็บของมันเอง (ปุ่ม
          + ข้าง “main”): แต่ละแท็บจะกลายเป็นไฟล์ Python ที่ main เรียกใช้ โปรแกรมยาว ๆ จึงยังเป็นระเบียบ
        </p>
      </section>

      <section className="doc-section" aria-labelledby="robot-title">
        <h2 id="robot-title">หุ่นตัวไหน</h2>
        <p>
          เลือกหุ่นของคุณเหนือบล็อก (<strong>หุ่นยนต์</strong>) แล้วบล็อกการเคลื่อนที่จะใช้ล้อและพอร์ตของหุ่นตัวนั้น
          สร้างหุ่นในหน้า<Link href="/docs/robots">หุ่นยนต์</Link>ก่อน
        </p>
      </section>

      <section className="doc-section" aria-labelledby="safe-title">
        <h2 id="safe-title">หยุดอย่างปลอดภัย</h2>
        <p>
          <strong>หยุด</strong> หยุดโปรแกรม และมอเตอร์ทุกตัวจะหยุดไปด้วย ถ้าการเชื่อมต่อ Bluetooth
          หลุดขณะโปรแกรมทำงาน โปรแกรมจะยังทำงานต่อบนฮับ: กดปุ่มตรงกลางของฮับเพื่อหยุด
        </p>
      </section>
      <DocsNext from="/docs/blocks" />
    </>
  );
}
