// from: src/app/(site)/docs/lines-and-walls/page.tsx 2714a72ca389

import Link from 'next/link';
import { entryId, referenceEntries } from '@/lib/blocks/reference';
import { CLOSE_READINGS, MAX_MAT_LINES } from '@/lib/mats/lines';
import { WALL_APPROACH_MM, WALL_SLIDE_DEG } from '@/lib/mats/path';
import { PATH_SPREAD_RUNS } from '@/lib/mats/path-spread';
import {
  DEFAULT_LINE,
  LINE_SEARCH_DEFAULT_MM,
  LINE_WIDTH_DEFAULT_MM,
} from '@/lib/robots/line-program';
import { WALL_PUSH_DEFAULT, WALL_SECONDS_DEFAULT } from '@/lib/robots/wall-program';
import { BlockChip } from '../BlockChip';
import { DocsNext } from '../DocsNav';
import { Shot } from '../Shot';
import {
  BetweenDiagramTh,
  EdgeDiagramTh,
  JunctionDiagramTh,
  LineUpDiagramTh,
  WallDiagramTh,
} from './PlaceDiagramsTh';

/** The blocks a path's moves become (src/lib/blocks/incoming.ts), as Every block shows them. */
const PATH_BLOCKS = [
  'mp_line_set',
  'mp_move_until',
  'mp_follow_line',
  'mp_follow_line_until',
  'mp_follow_between',
  'mp_follow_between_until',
  'mp_line_up',
  'mp_square_wall',
] as const;

/** The blocks, in English until the blocks' words are translated (ADR 0029 step 3). */
function PathBlocks() {
  const entries = referenceEntries();
  return (
    <ul className="doc-block-list">
      {PATH_BLOCKS.map((type) => {
        const entry = entries.find((each) => each.block.type === type);
        if (!entry) throw new Error(`Every block has no entry for ${type}`);
        const { block, category } = entry;
        return (
          <li key={type}>
            <Link href={`/docs/every-block#${entryId(block)}`}>
              <BlockChip
                words={block.words}
                shape={block.shape}
                colour={block.colour ?? category.colour}
              />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

/** The sensors' best spacing for following between two (spacingAdvice in line-program.ts). */
const SPACING = `${Math.round(LINE_WIDTH_DEFAULT_MM * 1.5)} ถึง ${Math.round(LINE_WIDTH_DEFAULT_MM * 1.75)} มม.`;

/**
 * Lines and walls (/docs/lines-and-walls) in Thai (ADR 0029). The Mats page is still English, so
 * its tabs, buttons and notes keep their English names, and the blocks keep their own words.
 */
export default function LinesAndWallsDocsTh() {
  return (
    <>
      <h1>เส้นและกำแพง</h1>
      <p className="home-lead">
        ให้หุ่นหาตำแหน่งของตัวเองเจออีกครั้งระหว่างทาง ในหน้า<Link href="/docs/mats">สนาม</Link>{' '}
        เส้นทางหนึ่งวิ่งไปหาเส้น เดินตามเส้น จัดแนวกับเส้น หรือชิดกำแพงให้ตรงได้ MatPilot จะแสดงว่าหุ่นหยุดที่ไหน
        แม่นแค่ไหน และแปลงทั้งหมดเป็นบล็อกให้
      </p>

      <section className="doc-section" aria-labelledby="why-title">
        <h2 id="why-title">ทำไมต้องหาตำแหน่งอีกครั้ง?</h2>
        <p>
          ทุกครั้งที่วิ่งหรือเลี้ยวจะมีความคลาดเคลื่อนเล็ก ๆ เพิ่มขึ้น และความคลาดเคลื่อนเหล่านี้จะสะสมไปเรื่อย ๆ
          เส้นบนสนามและกำแพงรอบสนามอยู่ที่เดิมเสมอ หุ่นที่หยุดบนเส้น หรือชิดกำแพงให้ตรง จึงรู้อีกครั้งว่าตัวเองอยู่ที่ไหน
          ไม่ว่าก่อนหน้านั้นจะเกิดอะไรขึ้น หุ่นแข่งขันทำแบบนี้ซ้ำแล้วซ้ำอีก: วิ่งระยะสั้น ๆ ระหว่างจุดที่หาเจอได้
        </p>
        <p>
          ในแท็บ <strong>Path</strong> กลุ่มสุดท้ายบนแถบมีการเคลื่อนที่สี่แบบที่ทำแบบนี้ แต่ละแบบจะบอกว่า
          <strong>รีเซ็ต</strong> (resets) อะไร: คือสิ่งที่หุ่นรู้อีกครั้งหลังจากนั้น
        </p>
        <ul className="doc-notes">
          <li>
            <strong>To a line</strong> วิ่งไปจนเซนเซอร์สีเห็นเส้น รีเซ็ตตำแหน่งของหุ่นตามแนวที่หุ่นวิ่ง
          </li>
          <li>
            <strong>Follow line</strong> วิ่งไปตามเส้น รีเซ็ตตำแหน่งของหุ่นในแนวขวางเส้น
            และจบโดยหันไปตามแนวเส้น ถ้าหยุดที่เส้นขวาง ก็รีเซ็ตตำแหน่งตามแนวเส้นด้วย
          </li>
          <li>
            <strong>Line up</strong> วิ่งไปจนเซนเซอร์ทั้งสองตัวอยู่บนเส้น รีเซ็ตทิศที่หุ่นหัน (ตั้งฉากกับเส้น)
            และตำแหน่งตามแนวที่วิ่ง
          </li>
          <li>
            <strong>Wall</strong> ถอยไปหากำแพงของสนามแล้วดัน รีเซ็ตทิศที่หุ่นหัน (ตั้งฉากกับกำแพง)
            และระยะห่างจากกำแพง
          </li>
        </ul>
        <Shot
          name="mats-lines"
          alt="แท็บ Path: การเคลื่อนที่สี่แบบบนแถบที่ใช้หาตำแหน่งของหุ่น และเส้นทางที่วิ่งไปหาเส้น เลี้ยว แล้วเดินตามเส้น"
          marks={[
            { at: 'follow', label: 'Follow line' },
            { at: 'toline', label: 'To a line' },
            {
              at: 'lineup',
              label: 'Line up: ในภาพนี้เป็นสีเทา (กดไม่ได้) เพราะหุ่นตัวนี้มีเซนเซอร์สีตัวเดียว',
            },
            { at: 'wall', label: 'Wall' },
            { at: 'stop', label: 'จุดที่หุ่นหยุด คำนวณจากภาพของสนาม' },
            { at: 'resets', label: 'สิ่งที่การเคลื่อนที่นี้รีเซ็ต' },
          ]}
        />
        <p className="doc-tip">
          การเคลื่อนที่เหล่านี้ใช้เซนเซอร์สีที่มองลงพื้น ซึ่งตั้งไว้ในหน้า
          <Link href="/docs/robots">หุ่นยนต์</Link>: ใช้หนึ่งตัวสำหรับ To a line และ Follow line
          ใช้สองตัวสำหรับ Line up และการเดินตามเส้นด้วยเซนเซอร์สองตัว ถ้าขาดเซนเซอร์ไป ปุ่มจะเป็นสีเทา (กดไม่ได้)
          และแถบจะบอกเหตุผล
        </p>
      </section>

      <section className="doc-section" aria-labelledby="lines-title">
        <h2 id="lines-title">ก่อนอื่น: เส้นบนสนามของคุณ</h2>
        <p>
          การเคลื่อนที่เหล่านี้ต้องรู้ว่าเซนเซอร์สีเห็นเส้นเป็นแบบไหน ในแท็บ <strong>Mat</strong> ใต้หัวข้อ{' '}
          <strong>Lines on this mat</strong>:
        </p>
        <ol className="doc-numbered">
          <li>
            กด <strong>+ Pick a line</strong> แล้วแตะเส้นบนสนาม ใกล้ ๆ ตรงที่เส้นต่อกับพื้นสนามรอบ ๆ
          </li>
          <li>
            MatPilot จะคำนวณว่าเซนเซอร์สีจะอ่านค่าได้เท่าไรบนเส้น และบนสนามข้างเส้น เป็น % แถวนั้นจะขึ้นว่า{' '}
            <strong>estimate</strong> (ค่าประมาณ): ค่านี้มาจากภาพของสนาม
            และเซนเซอร์จริงจะเห็นเส้นที่พิมพ์ไว้ต่างไปนิดหน่อย การเลือกเส้นยังวัดความกว้างของเส้นด้วย
            สำหรับการเดินตามเส้นด้วยเซนเซอร์สองตัว (ด้านล่าง)
          </li>
          <li>
            ถ้าค่าที่อ่านได้ทั้งสองต่างกันน้อยกว่า {CLOSE_READINGS} จุด
            จะมีข้อความสีส้มบอกว่าเซนเซอร์อาจแยกเส้นนี้ออกจากสนามไม่ได้ ลองใช้เส้นที่เข้มกว่านี้ หรือวัดบนสนามจริง
          </li>
          <li>สนามหนึ่งมีเส้นได้ถึง {MAX_MAT_LINES} เส้น การเคลื่อนที่จะมองหาเส้นที่ปุ่มกลมเปิดอยู่</li>
        </ol>
        <p>
          ถ้ายังไม่ได้เลือกเส้น การเคลื่อนที่จะมองหาเส้นสีดำบนสนามสีขาว: {DEFAULT_LINE.onLine} % บนเส้น และ{' '}
          {DEFAULT_LINE.onMat} % บนสนาม ซึ่งเป็นค่าที่เดาไว้
        </p>
        <Shot
          name="lines-mat"
          alt="แท็บ Mat: เส้นดำที่เลือกไว้บนสนาม ค่าที่อ่านได้ของเส้นใต้หัวข้อ Lines on this mat และ Walls round the mat"
          marks={[
            { at: 'pick', label: '+ Pick a line แล้วแตะเส้นบนสนาม' },
            { at: 'line', label: 'เส้น: แตะใกล้ ๆ ขอบเส้น' },
            {
              at: 'estimate',
              label: 'estimate: ได้จากภาพ ถ้าวัดบนสนามจริงแล้ว จะขึ้นว่า measured',
            },
            {
              at: 'readings',
              label: 'ค่าที่เซนเซอร์อ่านได้บนเส้น และบนสนามข้างเส้น',
            },
            { at: 'measure', label: 'Measure on the real mat (ด้านล่าง)' },
            { at: 'walls', label: 'Walls round the mat (ด้านล่าง)' },
          ]}
        />

        <h3 id="measure-title">วัดบนสนามจริง</h3>
        <p>ค่าประมาณเป็นจุดเริ่มต้นที่ดี ถ้าอยากได้ตัวเลขที่หุ่นของคุณอ่านได้จริง ให้วัดด้วยเซนเซอร์ของหุ่นเอง</p>
        <div className="doc-pair">
          <div>
            <ol className="doc-numbered">
              <li>
                วางหุ่นบนสนามจริง แล้วกด <strong>Measure on the real mat</strong>
              </li>
              <li>เชื่อมต่อฮับ ผ่าน Bluetooth หรือสาย USB ถ้าหุ่นมีเซนเซอร์สีสองตัว ให้เลือกว่าจะใช้ตัวไหน</li>
              <li>
                วางเซนเซอร์ไว้เหนือเส้น แล้วกด <strong>Read</strong> จากนั้นวางไว้เหนือสนามข้างเส้น แล้วกด{' '}
                <strong>Read</strong> อีกครั้ง
              </li>
              <li>
                กด <strong>Use these readings</strong>
              </li>
            </ol>
            <ul className="doc-notes">
              <li>ไม่มีอะไรขยับ: MatPilot แค่อ่านค่าจากเซนเซอร์</li>
              <li>
                จากนั้นแถวนั้นจะขึ้นว่า <strong>measured</strong> พร้อมชื่อหุ่น พอร์ตของเซนเซอร์ และวันที่
                ค่าที่อ่านได้จะเก็บไว้สำหรับหุ่นตัวนั้นเท่านั้น: เซนเซอร์ของหุ่นตัวอื่นอาจอยู่สูงหรือต่ำกว่า และอ่านค่าได้ต่างกัน
              </li>
              <li>โปรแกรมจะได้ค่าเหล่านี้ในบล็อก “set the line”</li>
            </ul>
          </div>
          <Shot
            name="lines-measure"
            alt="Measure on the real mat: ปุ่ม Connect hub เซนเซอร์ที่จะอ่าน และปุ่ม Read ปุ่มหนึ่งสำหรับเส้น อีกปุ่มสำหรับสนาม"
            marks={[
              { at: 'connect', label: 'เชื่อมต่อฮับ: Connect hub หรือ USB ถ้าใช้สาย' },
              { at: 'sensor', label: 'เซนเซอร์สีตัวไหน ถ้าหุ่นมีสองตัว' },
              { at: 'now', label: 'ค่าที่เซนเซอร์อ่านได้ตอนนี้ เมื่อเชื่อมต่อฮับแล้ว' },
              { at: 'line', label: 'Read ตอนเซนเซอร์อยู่เหนือเส้น…' },
              { at: 'mat', label: '…และตอนอยู่เหนือสนามข้างเส้น' },
              { at: 'use', label: 'Use these readings เก็บค่าไว้กับเส้นนั้น' },
            ]}
          />
        </div>
      </section>

      <section className="doc-section" aria-labelledby="walls-title">
        <h2 id="walls-title">กำแพงรอบสนาม</h2>
        <p>
          ในแท็บ Mat เช่นกัน <strong>Walls round the mat</strong> บอกว่าสนามมีกำแพงล้อมอยู่หรือไม่
          เหมือนบนโต๊ะแข่งขัน ตอนเริ่มจะเปิดอยู่ เมื่อเปิดไว้ ในการรันบนสนาม กำแพงจะหยุดหุ่น เซนเซอร์วัดระยะจะเห็นกำแพง
          และ <strong>Wall</strong> จะชิดกำแพงให้ตรงได้ ปิดไว้ถ้าเป็นสนามซ้อมที่วางบนพื้น:
          การรันจะวิ่งออกนอกขอบสนามได้ และ Wall จะเป็นสีเทา (กดไม่ได้)
        </p>
      </section>

      <section className="doc-section" aria-labelledby="to-line-title">
        <h2 id="to-line-title">To a line (วิ่งไปหาเส้น)</h2>
        <p>
          กด <strong>To a line</strong> บนแถบ หุ่นจะวิ่งตรงไปจนเซนเซอร์สีเห็นเส้น แล้วหยุด
        </p>
        <ul className="doc-notes">
          <li>
            เลือก <strong>forward</strong> (เดินหน้า) หรือ <strong>backing up</strong> (ถอยหลัง)
            เซนเซอร์ตัวไหนเป็นตัวมอง และมองหาอะไร: เส้นที่เลือกไว้ในแท็บ Mat หรือสีแดง เหลือง เขียว น้ำเงิน หรือขาว
            เช่น ช่องสี่เหลี่ยมสีบนสนาม
          </li>
          <li>
            สนามจะแสดงจุดที่หุ่นหยุด คำนวณจากภาพของสนาม ทุกการเคลื่อนที่หลังจากนั้นเริ่มจากตรงนั้น: จุดที่คุณแตะต่อไป
            หุ่นจะไปจากเส้น ไม่ใช่จากที่ไหนก็ไม่รู้ที่หุ่นอาจเบี่ยงไป
          </li>
          <li>
            <strong>✓ resets</strong> บอกว่าหาอะไรเจอ: ตำแหน่งของหุ่นตามแนวที่หุ่นวิ่ง
          </li>
          <li>
            ข้อความสีส้มจะบอกว่าอาจเกิดปัญหาอะไร: ไม่เจอเส้นภายใน {LINE_SEARCH_DEFAULT_MM} มม. เจอขอบสนามก่อน
            หรือเซนเซอร์ไปหยุดที่อย่างอื่นที่ดูมืด เช่น ขอบของพื้นที่เริ่มต้น ถ้าเป็นแบบนั้น ให้วิ่งผ่านจุดนั้นไปก่อน
          </li>
        </ul>
        <Shot
          name="lines-to-line"
          alt="To a line ในแท็บ Path: หุ่นวิ่งขึ้นไปจนเซนเซอร์สีเห็นเส้น แล้วเลี้ยวขวาและวิ่งต่อ"
          marks={[
            { at: 'button', label: 'To a line' },
            { at: 'way', label: 'เดินหน้า (forward) หรือถอยหลัง (backing up)' },
            { at: 'target', label: 'เส้น หรือสี' },
            { at: 'stop', label: 'จุดที่หุ่นหยุด: เซนเซอร์อยู่บนขอบเส้น' },
            { at: 'after', label: 'การเคลื่อนที่หลังจากนั้นเริ่มจากตรงนี้' },
            { at: 'resets', label: 'สิ่งที่รีเซ็ต' },
          ]}
        />
        <p className="doc-tip">
          หุ่นจริงจะหยุดเลยขอบเส้นไปนิดหน่อย และยิ่งวิ่งเร็วก็ยิ่งเลยไปไกล ใช้ความเร็วเท่าเดิมทุกครั้ง หุ่นจะได้หยุดที่เดิม
        </p>
      </section>

      <section className="doc-section" aria-labelledby="follow-title">
        <h2 id="follow-title">Follow line (เดินตามเส้น)</h2>
        <p>
          กด <strong>Follow line</strong> บนแถบ หุ่นจะวิ่งไปตามเส้นเป็นระยะหนึ่ง (<strong>− 50 mm</strong>{' '}
          และ <strong>+ 50 mm</strong> หรือพิมพ์ในรายการ) หรือจนเจอเส้นขวาง สนามจะวาดเส้นโค้งที่หุ่นวิ่ง
          และทุกการเคลื่อนที่หลังจากนั้นเริ่มจากจุดที่จบ เลือกวิธีเดินตามเส้น: ใช้เซนเซอร์ตัวเดียวบนขอบเส้น
          หรือใช้เซนเซอร์สองตัวโดยมีเส้นอยู่ตรงกลาง
        </p>

        <h3 id="follow-edge-title">เซนเซอร์ตัวเดียว บนขอบเส้น</h3>
        <p>
          เลือก <strong>one sensor, on an edge</strong> เลือกเซนเซอร์ และขอบที่จะเดินตาม:{' '}
          <strong>left</strong> (ซ้าย) หรือ <strong>right</strong> (ขวา)
        </p>
        <EdgeDiagramTh />
        <ul className="doc-notes">
          <li>เริ่มการเคลื่อนที่โดยให้เซนเซอร์อยู่บนขอบที่จะเดินตาม</li>
          <li>ถ้ามีเซนเซอร์สีตัวที่สอง จะให้หยุดเมื่อตัวนั้นเห็นเส้นขวางก็ได้: “until … sees a crossing line”</li>
          <li>ใช้กับเส้นตรงและทางโค้งที่ไม่หักมาก ที่มุมหักศอก เซนเซอร์จะหลุดจากขอบเส้น: ให้หยุดที่เส้นขวาง แล้วเลี้ยว</li>
          <li>ข้อความสีส้มจะบอกเมื่อหุ่นหลุดจากเส้น หมุนกลับแทนที่จะเดินตามเส้น ไปถึงขอบสนาม หรือหาเส้นขวางไม่เจอ</li>
        </ul>
        <Shot
          name="lines-follow-edge"
          alt="Follow line ด้วยเซนเซอร์ตัวเดียว: หุ่นวิ่งขึ้นไปถึงเส้น เลี้ยวขวา แล้วเดินตามขอบขวาของเส้น 500 มม."
          marks={[
            { at: 'mode', label: 'เซนเซอร์ตัวเดียว บนขอบเส้น' },
            { at: 'edge', label: 'ขอบไหน: ซ้ายหรือขวา' },
            { at: 'until', label: 'ไกลแค่ไหน หรือจนเซนเซอร์ตัวที่สองเห็นเส้นขวาง' },
            { at: 'curve', label: 'เส้นโค้งที่หุ่นวิ่ง ไปตามขอบเส้น' },
            { at: 'resets', label: 'สิ่งที่รีเซ็ต' },
          ]}
        />

        <h3 id="follow-between-title">เซนเซอร์สองตัว เส้นอยู่ตรงกลาง</h3>
        <p>
          ถ้ามีเซนเซอร์สีที่มองลงพื้นสองตัว Follow line จะเริ่มด้วย{' '}
          <strong>two sensors, the line between</strong> หุ่นจะเลี้ยวให้เซนเซอร์ทั้งสองอ่านค่าได้เท่ากัน
          ซึ่งทำให้เส้นอยู่ตรงกลางระหว่างเซนเซอร์ หุ่นจึงวิ่งได้ตรงกว่าการเดินตามขอบเส้น
        </p>
        <BetweenDiagramTh />
        <ul className="doc-notes">
          <li>เริ่มโดยให้เส้นอยู่ระหว่างเซนเซอร์ทั้งสอง เลือกว่าเซนเซอร์ตัวไหนอยู่ซ้าย ตัวไหนอยู่ขวา</li>
          <li>
            วางเซนเซอร์ให้ห่างกันประมาณหนึ่งเท่าครึ่งของความกว้างเส้น วัดจากกลางถึงกลาง: {SPACING} สำหรับเส้นกว้าง{' '}
            {LINE_WIDTH_DEFAULT_MM} มม. ถ้าห่างกันเกินสองเท่าของความกว้างเส้น หุ่นจะส่ายไปมา
            ถ้าห่างกันน้อยกว่าความกว้างเส้น หุ่นจะเหวี่ยงตอนเข้าโค้ง
          </li>
          <li>
            ข้อความสีเทาที่การเคลื่อนที่จะบอก ถ้าเซนเซอร์ห่างกันเกินไปหรือใกล้กันเกินไป โดยใช้ความกว้างที่ MatPilot
            วัดได้ตอนคุณเลือกเส้น ({LINE_WIDTH_DEFAULT_MM} มม. ถ้ายังไม่มี) เป็นแค่คำแนะนำ: การเคลื่อนที่ยังใช้ได้
          </li>
          <li>
            เลือก <strong>for a distance</strong> (ตามระยะ) หรือ{' '}
            <strong>until both see a crossing line</strong> (จนทั้งสองตัวเห็นเส้นขวาง)
          </li>
        </ul>
        <Shot
          name="lines-follow-between"
          alt="Follow line ด้วยเซนเซอร์สองตัว: หุ่นเดินตามเส้นจนเซนเซอร์ทั้งสองเห็นเส้นขวาง วิ่งผ่านเส้นขวางไป แล้วเดินตามเส้นต่อ"
          marks={[
            { at: 'mode', label: 'เซนเซอร์สองตัว เส้นอยู่ตรงกลาง' },
            { at: 'until', label: 'ตามระยะ หรือจนทั้งสองตัวเห็นเส้นขวาง' },
            { at: 'stop', label: 'หุ่นหยุดตรงที่เซนเซอร์ทั้งสองเห็นเส้นขวาง' },
            {
              at: 'through',
              label: 'Forward สั้น ๆ วิ่งผ่านเส้นขวางไป แล้วเดินตามเส้นต่อ',
            },
            { at: 'resets', label: 'สิ่งที่รีเซ็ต: อยู่กลางเส้น และหันไปตามแนวเส้น' },
          ]}
        />

        <h3 id="junction-title">ที่ทางแยก: หยุดก่อน แล้ววิ่งผ่านไป</h3>
        <p>
          หุ่นที่เดินตามเส้นต่อเข้าไปในทางแยกซึ่งเส้นแยกออกจากกันข้างหน้า จะไปตามกิ่งใดกิ่งหนึ่ง
          ไม่ว่าจะใช้เซนเซอร์ตัวเดียวหรือสองตัว ดังนั้นให้หยุดที่ทางแยก วิ่งผ่านไป แล้วค่อยเดินตามเส้นต่อหลังทางแยก
          เหมือนในภาพด้านบน
        </p>
        <JunctionDiagramTh />
      </section>

      <section className="doc-section" aria-labelledby="line-up-title">
        <h2 id="line-up-title">Line up (จัดแนวกับเส้น)</h2>
        <p>
          <strong>Line up</strong> จัดหุ่นให้ตั้งฉากกับเส้นที่ขวางทางอยู่ ต้องมีเซนเซอร์สีที่มองลงพื้นสองตัว ข้างละตัว
        </p>
        <LineUpDiagramTh />
        <ul className="doc-notes">
          <li>วิ่งเข้าไปใกล้เส้นก่อน โดยหันหน้าเข้าหาเส้นคร่าว ๆ: การจัดแนวช้าโดยตั้งใจ เพื่อให้หยุดใกล้ขอบเส้น</li>
          <li>
            เลือก <strong>forward</strong> หรือ <strong>backward</strong>{' '}
            และเลือกว่าเซนเซอร์ตัวไหนอยู่ทางซ้ายของหุ่น ตัวไหนอยู่ทางขวา ถ้าสลับข้างกัน ข้อความสีส้มจะบอกให้สลับ
          </li>
          <li>
            <strong>✓ resets</strong>: ตั้งฉากกับเส้น เซนเซอร์ทั้งสองอยู่บนขอบเส้น
            ทุกการเคลื่อนที่หลังจากนั้นเริ่มจากตรงนั้น
          </li>
          <li>
            หุ่นจะจบได้ตั้งฉากแค่ไหน ขึ้นอยู่กับว่าเซนเซอร์สองตัวห่างกันเท่าไร แต่ละตัวหาขอบเส้นได้คลาดไม่เกินประมาณ 1 มม.
            และยิ่งเซนเซอร์อยู่ใกล้กัน 1 มม. นั้นก็ยิ่งทำให้หุ่นหมุนมากขึ้น ในการจำลองของหน้านี้ ถ้าเริ่มเบี้ยวได้ถึง 15°
            หุ่นจะจบคลาดจากตั้งฉากไม่เกินประมาณ 2.5° เมื่อเซนเซอร์ห่างกัน 32 มม. 1° ที่ 48 มม. และ 0.6° ที่ 80 มม.
          </li>
          <li>
            ข้อความสีส้มจะบอก เมื่อเซนเซอร์หาเส้นไม่เจอภายใน {LINE_SEARCH_DEFAULT_MM} มม. ไปถึงขอบสนาม
            หรือไม่นิ่งอยู่บนขอบเส้นสักที
          </li>
        </ul>
        <Shot
          name="lines-line-up"
          alt="Line up ในแท็บ Path: หุ่นเริ่มใต้เส้นโดยหันเอียงนิดหน่อย และจบแบบตั้งฉากกับเส้น เซนเซอร์ทั้งสองอยู่บนขอบเส้น"
          marks={[
            { at: 'button', label: 'Line up' },
            { at: 'ports', label: 'เซนเซอร์ตัวไหนอยู่ซ้าย ตัวไหนอยู่ขวา' },
            { at: 'start', label: 'จุดที่หุ่นเริ่ม หันเอียงนิดหน่อย' },
            { at: 'end', label: 'จุดที่หุ่นจบ: ตั้งฉากกับเส้น' },
            { at: 'resets', label: 'สิ่งที่รีเซ็ต' },
          ]}
        />
      </section>

      <section className="doc-section" aria-labelledby="spacing-title">
        <h2 id="spacing-title">วางเซนเซอร์สีสองตัวห่างกันเท่าไรดี</h2>
        <p>
          การเดินตามเส้นด้วยเซนเซอร์สองตัวอยากให้เซนเซอร์อยู่ใกล้กัน ส่วน Line up อยากให้อยู่ห่างกัน
          เราแนะนำให้อยู่ใกล้กัน: ประมาณหนึ่งเท่าครึ่งของความกว้างเส้น วัดจากกลางถึงกลาง คือ 32 มม. หรือ 4 รู
          สำหรับเส้นกว้าง {LINE_WIDTH_DEFAULT_MM} มม. หุ่นเดินตามเส้นนานกว่าจัดแนวกับเส้นมาก
          และการเดินตามเส้นด้วยเซนเซอร์สองตัวทำให้หุ่นนิ่งกว่าการเดินตามขอบเส้นข้างเดียวมาก
        </p>
        <ul className="doc-notes">
          <li>ห่างกัน 32 มม.: เดินตามเส้นได้ดีที่สุด และ Line up จบคลาดจากตั้งฉากไม่เกินประมาณ 2.5°</li>
          <li>ห่างกัน 48 มม.: Line up จบคลาดไม่เกินประมาณ 1° แต่ตอนเดินตามเส้นหุ่นจะส่ายไปมา</li>
          <li>
            ห่างกัน 80 มม.: Line up จบคลาดไม่เกินประมาณ 0.6° แต่เส้นจะไม่พอดีระหว่างเซนเซอร์แล้ว:
            ให้เดินตามขอบเส้นข้างเดียวแทน
          </li>
        </ul>
        <p className="doc-tip">
          2.5° จะกลายเป็นคลาดไปด้านข้างประมาณ 22 มม. หลังวิ่ง 500 มม. หลัง Line up ด้วยเซนเซอร์ที่อยู่ใกล้กัน
          ให้เดินตามเส้นต่อ หรือชิดกำแพงให้ตรง ก่อนจะวิ่งตรงไปไกล ๆ
        </p>
      </section>

      <section className="doc-section" aria-labelledby="wall-title">
        <h2 id="wall-title">Wall (ชิดกำแพงให้ตรง)</h2>
        <p>
          <strong>Wall</strong> ทำให้หุ่นชิดกำแพงของสนามให้ตรง หุ่นจะถอยหลัง (หรือเดินหน้า) เข้าหากำแพงที่ด้านหลัง
          (หรือด้านหน้า) ของหุ่นจะเจอก่อน หยุดก่อนถึงกำแพง {WALL_APPROACH_MM} มม. แล้วดันล้อทั้งสองเป็นเวลา{' '}
          {WALL_SECONDS_DEFAULT} วินาที ด้วยกำลัง {WALL_PUSH_DEFAULT} % ให้หุ่นแนบกำแพงพอดี
        </p>
        <WallDiagramTh />
        <ul className="doc-notes">
          <li>
            <strong>− 0.5 s</strong> และ <strong>+ 0.5 s</strong> เปลี่ยนเวลาที่ดัน
          </li>
          <li>
            <strong>✓ resets</strong>: ทิศที่หุ่นหัน และระยะห่างจากกำแพงนั้น แต่ไม่รวมตำแหน่งตามแนวกำแพง:
            ตำแหน่งนั้นต้องหาด้วยเส้น หรือกำแพงที่สองที่ตั้งฉากกัน
          </li>
          <li>
            การเลี้ยวตรงที่ชิดกำแพงจะทำให้มุมของหุ่นกวาดไปชนกำแพง ให้วิ่งออกจากกำแพงก่อน ถ้าลืม
            ข้อความสีส้มที่การเลี้ยวจะเตือน
          </li>
          <li>
            ข้อความสีส้มอื่น ๆ: หุ่นเจอกำแพงโดยเอียงจากตั้งฉากเกิน {WALL_SLIDE_DEG}° (หุ่นอาจไถลไปตามกำแพง:
            ให้เลี้ยวหันเข้าหากำแพงก่อน) ดันสั้นเกินไปจนไม่ถึงกำแพง หรือสนามไม่มีกำแพง (Walls round the mat ด้านบน)
          </li>
          <li>
            กลายเป็นบล็อกสองบล็อก: “move backward … mm” ที่หยุดก่อนถึงกำแพง {WALL_APPROACH_MM} มม. แล้วตามด้วย
            “square up on the wall going backward for {WALL_SECONDS_DEFAULT} seconds”
          </li>
          <li>
            ไม่แน่ใจว่ากำแพงอยู่ไกลแค่ไหน? ในบล็อก ใช้ “start moving backward”, “wait until the robot is
            stuck” และ “stop moving” ถอยหลังจนกำแพงหยุดหุ่นไว้ (ดู
            <Link href="/docs/blocks#place-title">บล็อก</Link>)
          </li>
        </ul>
        <Shot
          name="lines-wall"
          alt="Wall ในแท็บ Path: หุ่นถอยไปหากำแพงด้านล่าง และจบโดยแนบกำแพงพอดี การเลี้ยวหลังจากนั้นมีข้อความสีส้ม"
          marks={[
            { at: 'button', label: 'Wall' },
            { at: 'push', label: 'ดันนานเท่าไร' },
            { at: 'end', label: 'จุดที่หุ่นจบ: แนบกำแพงด้านล่างพอดี' },
            { at: 'resets', label: 'สิ่งที่รีเซ็ต' },
            {
              at: 'problem',
              label: 'ข้อความสีส้ม: ถ้าเลี้ยวตรงนี้จะชนกำแพง ให้วิ่งออกมาก่อน',
            },
          ]}
        />
      </section>

      <section className="doc-section" aria-labelledby="sure-title">
        <h2 id="sure-title">แม่นแค่ไหน</h2>
        <p>
          หุ่นจริงไม่เคยวิ่งเหมือนเดิมเป๊ะสองครั้ง เมื่อใส่ความคลาดเคลื่อนของหุ่นไว้ในหน้าหุ่นยนต์แล้ว (
          <strong>Measure on the floor</strong> จะหาค่านี้ให้) แท็บ Path จะแสดงว่าหลังการเคลื่อนที่แต่ละครั้ง
          หุ่นจริงอาจคลาดไปได้ไกลแค่ไหน
        </p>
        <ul className="doc-notes">
          <li>
            การรันจำลอง {PATH_SPREAD_RUNS} ครั้ง แต่ละครั้งเป็นหุ่นที่ต่างกันนิดหน่อย จะทำการเคลื่อนที่เหล่านั้นเอง To a
            line, Follow line, Line up และ Wall จึงตอบสนองตามตำแหน่งจริงของหุ่นจำลองแต่ละตัว
            เหมือนที่หุ่นจริงจะทำ
          </li>
          <li>
            แต่ละการเคลื่อนที่จะบอกว่า 9 ใน 10 ตัวจบใกล้กันแค่ไหน: “9 in 10 within … mm, facing within ±…°”
          </li>
          <li>
            แตะหมายเลขของการเคลื่อนที่: สนามจะวาดว่าหุ่นจำลองอยู่ที่ไหนหลังการเคลื่อนที่นั้น และวาดวงกลมที่มี 9 ใน 10
            ตัวอยู่ข้างใน
          </li>
          <li>
            วงกลมจะใหญ่ขึ้นตามการวิ่งและการเลี้ยว และเล็กลงตรงที่การเคลื่อนที่หาตำแหน่งของหุ่นเจออีกครั้ง
            ในสิ่งที่การเคลื่อนที่นั้นรีเซ็ต หลัง To a line หุ่นจำลองจะยืนเรียงแถวไปตามเส้น: หาตำแหน่งตามแนวที่วิ่งเจอแล้ว
            แต่ยังไม่เจอตำแหน่งด้านข้าง
          </li>
          <li>
            แผงข้อมูลจะเทียบตอนจบ แบบที่มีการรีเซ็ตของเส้นทาง กับแบบที่ไม่มี:
            คือเส้นทางเดิมที่วิ่งด้วยระยะทางและมุมอย่างเดียว
          </li>
          <li>
            ถ้าการรันจำลองของการรีเซ็ตใดจบห่างกันมากกว่าก่อนรีเซ็ต แปลว่าการเคลื่อนที่นั้นหาตำแหน่งได้ไม่แน่นอน
            และจะมีข้อความสีส้มบอกแทน ✓ resets
          </li>
          <li>
            การรีเซ็ตเองก็ไม่สมบูรณ์แบบ จนกว่าจะวัดบนสนามจริง MatPilot จะนับว่าเจอเส้นได้คลาดไม่เกิน 2 มม.
            ตามแนวที่วิ่ง กำแพงคลาดไม่เกิน 1° และการจัดแนวกับเส้นคลาดไม่เกิน 0.5° (9 ใน 10)
          </li>
        </ul>
        <Shot
          name="lines-how-sure"
          alt="แม่นแค่ไหน ในแท็บ Path: หุ่นจำลองหลัง To a line ยืนเรียงแถวไปตามเส้น แต่ละการเคลื่อนที่บอกว่าจบใกล้กันแค่ไหน และแผงข้อมูลเทียบตอนจบแบบมีและไม่มีการรีเซ็ต"
          caption="ตัวเลขในภาพนี้มาจากความคลาดเคลื่อนตัวอย่าง ไม่ได้มาจากหุ่นจริง"
          marks={[
            {
              at: 'circle',
              label: 'วงกลมของการเคลื่อนที่ที่เลือกอยู่: หลัง To a line หุ่นจำลองเรียงเป็นแถว',
            },
            { at: 'toline', label: 'จบใกล้กันแค่ไหนหลัง To a line…' },
            { at: 'before', label: '…ก่อน Follow line…' },
            { at: 'follow', label: '…และหลังจากนั้น เมื่อหยุดที่เส้นขวาง' },
            { at: 'compare', label: 'ตอนจบ แบบมีการรีเซ็ตและไม่มี' },
          ]}
        />
      </section>

      <section className="doc-section" aria-labelledby="blocks-title">
        <h2 id="blocks-title">Send to Blocks (ส่งไปเป็นบล็อก)</h2>
        <p>
          <strong>Send to Blocks</strong> แปลงการเคลื่อนที่เป็นบล็อก: ในหน้าบล็อก เปิดแท็บที่จะใส่ แล้วกด{' '}
          <strong>Add at the end of …</strong> ถ้าการเคลื่อนที่มองหาเส้น บล็อก “set the line” จะมาก่อน
          พร้อมค่าที่อ่านได้ที่ใช้: ค่าที่วัดจริง (measured) หรือค่าประมาณ (estimate) บล็อกที่ได้มีดังนี้:
        </p>
        <PathBlocks />
        <p>
          แตะบล็อกเพื่อดูว่าทำอะไร และได้ Python แบบไหน ในหน้า
          <Link href="/docs/every-block">บล็อกทุกตัว</Link> ถ้าจะใช้โดยไม่ผ่านหน้าสนาม ดู
          <Link href="/docs/blocks#place-title">การหาตำแหน่งของหุ่น</Link>ในหน้าบล็อก
        </p>
      </section>
      <DocsNext from="/docs/lines-and-walls" />
    </>
  );
}
