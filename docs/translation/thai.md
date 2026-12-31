# Thai: the words used everywhere

The site's Thai ([ADR 0029](../adr/0029-languages.md)) is for children of about 7 to 14 and the
grown-ups helping them: plain, friendly, short sentences in natural spoken Thai. Keep the meaning
and every number exactly; add nothing and explain nothing the English does not.

Where the words live:

- the site's own words: `src/lib/i18n/th.ts`;
- the Learn levels' words: `src/lib/learn/texts/th/<unit>.json`;
- the things on the mats, as a run's check names them: `src/lib/learn/texts/th-labels.json`;
- what a run's check says: the `check.*` and `result.*` words in `th.ts`;
- the Docs: each page's Thai twin in `src/components/docs/th/<page>.tsx`, and Every block's prose in
  `src/components/docs/th/every-block.json`.

When a level's English changes, `src/lib/learn/texts/texts.test.ts` fails, naming the level.
Translate what changed, then set its `from` to the fingerprint the test prints. The Docs work the
same way: `src/components/docs/th/th.test.ts` names a page whose English changed (its `// from:`
line), and `every-block.test.ts` names each Every block entry.

## Rules

- **A text quotes a block in the block's Thai words, exactly as the block reads** (step 3,
  2026-12-13; the words are [thai-blocks.md](thai-blocks.md)): “เคลื่อนที่ เดินหน้า 450 mm”,
  “ทำซ้ำ 4 ครั้ง”, “ถ้า เซนเซอร์สี C เห็น สีน้ำเงิน”. `src/lib/blocks/texts/quotes.test.ts` fails
  on a quote that is still a block's English. Names a child gives (step, deliver, side, count)
  stay as they are.
  ➡️ **Since 2026-12-14 the blocks start in English in Thai** (the "แปลเป็นไทย" button translates
  them; ADR 0029, "The blocks start in English"), and each quote is shown as the blocks are: a new
  Thai quote of a block also needs its English in `src/lib/blocks/texts/th-quotes.json` (the
  test names any that lacks it), and a quote that only looks like a block (a sign's meaning,
  “หยุดตรงนี้”) must not be one of the table's Thai quotes. A sentence that names a category
  outside a quote (หมวดจอย) needs its English-blocks wording in
  `src/lib/i18n/th-english-blocks.ts`.
- **A button is named exactly as the page shows it in Thai** (`th.ts`; see "Buttons in Thai"). Since
  2026-12-13 every page is Thai, so a Thai text names no button in English. In a sentence, put the
  label after กด or ปุ่ม, without “…” (the quotes are for the blocks' words): กด เปิดเลย,
  ปุ่ม จัดตรงเส้น. The Docs put it in bold instead.
- **The toolbox's categories are named in Thai** once the blocks are translated (step 3; with
  English blocks, the default since 2026-12-14, they read in English: หมวด Controller) (หมวดการเคลื่อนที่,
  หมวดควบคุม, …; the list is in [thai-blocks.md](thai-blocks.md)), and so is its search box
  (ค้นหา). Other programs' own words stay as
  those programs show them: the browser's device picker (Pair, Connect), Pybricks Code's menu,
  BrickLink Studio's menus (File → Export As), GitHub's token page (Repository access,
  “Contents: Read and write”).
- Keep as they are: emoji, port letters (A to F), °, WRO, RoboMission, SPIKE Prime, Pybricks,
  BrickLink Studio, LEGO, Xbox, and the controller's buttons (A, B, X, Y, LB, RB, LT, RT, Menu,
  D-pad).
- **A number written in digits has a space before and after it** (ใน 3 ช่อง, ทำซ้ำ 4 ครั้ง); **a
  number written as a word has none** (ในสองช่อง, สองครั้ง). So a slot such as `{count}` with
  spaces round it takes only digits: where the English fills it with a word ("in two places"),
  the code gives that case a sentence of its own (the maintainer, 2026-12-21: "ใน สอง ช่อง" read
  oddly; `src/lib/blocks/tasks.ts`).
- A level named in another level's text uses its Thai title: ด่าน “สวัสดี หุ่นยนต์” (1-1).
- A city block is ตึก, never บล็อก, which is kept for code blocks.
- The start area, when the English says "home", is ที่เริ่มต้น or จุดเริ่ม, never บ้าน, which is the
  houses.

## Words

| English                                            | Thai                                                             |
| -------------------------------------------------- | ---------------------------------------------------------------- |
| level, unit                                        | ด่าน, บท                                                          |
| block, robot, mat                                  | บล็อก, หุ่นยนต์ (หุ่น), สนาม                                           |
| parcel, claw                                       | พัสดุ, ก้ามคีบ                                                       |
| colour sensor, distance sensor                     | เซนเซอร์สี, เซนเซอร์วัดระยะ                                          |
| hub, motor, wheel                                  | ฮับ, มอเตอร์, ล้อ                                                   |
| ball caster                                        | ล้อลูกบอล                                                          |
| flag (counted)                                     | ธง (ผืน)                                                          |
| house, Green house                                 | บ้าน, บ้านสีเขียว                                                    |
| garage, depot, start area                          | โรงรถ, จุดจอด, พื้นที่เริ่มต้น (จุดเริ่ม on the Mats page's small pictures) |
| flower bed, road, street                           | แปลงดอกไม้, ถนน (a street counted: ถนนสายนี้)                       |
| side road, crossroads, narrow lane                 | ซอย, สี่แยก, ตรอกแคบ                                               |
| line, a line across the road                       | เส้น, เส้นขวาง                                                     |
| card, wall, area                                   | การ์ด, กำแพง, พื้นที่                                                 |
| loop, repeat, repeat until                         | ลูป, ทำซ้ำ, ทำซ้ำจนกว่า                                              |
| variable, your own block                           | ตัวแปร, บล็อกของเราเอง                                             |
| input                                              | ค่าที่ส่งเข้าไป (input) the first time, then ค่าที่ส่งเข้าไป               |
| program, a run                                     | โปรแกรม, การรัน                                                   |
| millimetres, centimetres, degrees, seconds         | มม., ซม., องศา, วินาที                                             |
| left, right, forward, backward                     | ซ้าย, ขวา, เดินหน้า, ถอยหลัง                                         |
| controller, stick, trigger, bumpers                | จอย (จอย Xbox), ก้านโยก, ไก, ปุ่มไหล่                                |
| night guard                                        | หุ่นลาดตระเวน (not ยามกะดึก, 2026-12-16)                            |
| two-way rule (the lane-keeping project)            | กฎซ้ายขวา (not กฎสองทาง, 2026-12-16)                              |
| a one-lane passage (unit 15)                       | ช่องทาง                                                           |
| score sheet, judge, checkpoint                     | ใบให้คะแนน, กรรมการ, จุดตรวจ                                       |
| navigator (unit 17)                                | ต้นหน                                                             |
| "Bonus: X"                                         | "โบนัส: X"                                                        |
| "A harder one, for when the unit felt easy."       | ด่านที่ยากขึ้น สำหรับตอนที่รู้สึกว่าบทนี้ง่ายไป                                 |
| "Tick each step when you have done it."            | ทำขั้นไหนเสร็จแล้ว ก็ติ๊กขั้นนั้น                                           |
| "Ask a grown-up for help with the computer steps." | ขั้นที่ใช้คอมพิวเตอร์ ให้ผู้ใหญ่ช่วยนะ                                       |

## Settled on 2026-12-13

Five parts of the site were put into Thai on 2026-12-13, in parallel (#232, #233, #234, #236,
#237), and some ideas got two words. Each now has one, everywhere: `th.ts`, the Docs, Every
block, the levels' words and `th-labels.json`. The other word stays only where its sense differs.

| English                               | Use                            | Not                                                            |
| ------------------------------------- | ------------------------------ | -------------------------------------------------------------- |
| drift (a robot's)                     | ความคลาดเคลื่อน; to be off: คลาด | ค่าคลาด                                                         |
| pretend run, its robot                | การรันสมมุติ, หุ่นสมมุติ              | การรันจำลอง, หุ่นจำลอง (การจำลอง is the simulation itself)        |
| gear ratio                            | อัตราทดเฟือง                     | อัตราทดเกียร์                                                     |
| solid object (on a mat)               | สิ่งของ                          | วัตถุแข็ง, วัตถุ                                                    |
| caliper                               | เวอร์เนียร์                       | เวอร์เนียร์คาลิปเปอร์                                               |
| a path's reset, counted; to reset     | จุดรีเซ็ต; รีเซ็ต                   | การรีเซ็ต as a count                                             |
| a path's move                         | ท่า (ท่าที่ 3)                     | การเคลื่อนที่, which stays for movement in general (บล็อกการเคลื่อนที่) |
| stall (a motor)                       | ติดขัด                           | ค้าง, which stays for holding a button down (กดค้างไว้)           |
| line up (on a line)                   | จัดตรงเส้น                       | จัดแนวกับเส้น                                                     |
| square up on the wall                 | ชิดกำแพงให้ตรง                   | ชนกำแพงให้ตรง (ชนกำแพง stays "bump into the wall")              |
| follow the line                       | เดินตามเส้น (its button: ตามเส้น) | วิ่งตามเส้น                                                       |
| the level maker                       | หน้าสร้างด่าน                     | ที่สร้างด่าน                                                       |
| certificate (the button and the page) | เกียรติบัตร                       | ใบประกาศ                                                       |
| the Learn page, its map, its course   | หน้าเรียน; บทเรียนในหน้าเรียน       | หน้ารวมด่าน, Learn                                               |
| recording (of a drive)                | บันทึกการขับ                      | การบันทึก, which is saving                                       |
| version (of MatPilot, of Pybricks)    | รุ่น                             | เวอร์ชัน                                                         |
| Load (a file)                         | เปิด                            | โหลด, which stays for a page or a part loading (กำลังโหลด…)     |

## Words for the pages (2026-12-13)

The site's own pages and the Docs, as chosen for steps 2d and 4 and settled above.

| English                                                                       | Thai                                                                      |
| ----------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| Docs; Start here; Get started; Every block; Lines and walls; For grown-ups    | คู่มือ; เริ่มที่นี่; เริ่มต้นใช้งาน; บล็อกทุกตัว; เส้นและกำแพง; สำหรับผู้ใหญ่                  |
| Privacy                                                                       | ความเป็นส่วนตัว                                                              |
| Credits                                                                       | เครดิต                                                                     |
| the Blocks / Robots / Mats / Learn page                                       | หน้าบล็อก / หน้าหุ่นยนต์ / หน้าสนาม / หน้าเรียน                                    |
| Program & Monitor (the page)                                                  | Program & Monitor (its name, unchanged)                                   |
| tab, category, port, installer                                                | แท็บ, หมวด, พอร์ต, ตัวติดตั้ง                                                   |
| firmware, firmware revision, protocol version                                 | เฟิร์มแวร์, รุ่นเฟิร์มแวร์, รุ่นโปรโตคอล                                            |
| compatibility (checks), hub probe                                             | ความเข้ากันได้ (ตรวจความเข้ากันได้), ตรวจฮับ                                     |
| Pass, Fail, Skipped, Info, To do, Answer                                      | ผ่าน, ไม่ผ่าน, ข้าม, ข้อมูล, ยังไม่ทำ, ตอบ                                        |
| this device; without the internet                                             | เครื่องนี้; ใช้โดยไม่มีอินเทอร์เน็ต                                                 |
| Connection lost, Hub disconnected, No hub selected                            | การเชื่อมต่อหลุด, ฮับหลุดการเชื่อมต่อ, ยังไม่ได้เลือกฮับ                                |
| device picker                                                                 | หน้าต่างเลือกอุปกรณ์                                                           |
| Monitor, Plotter, live values                                                 | มอนิเตอร์, กราฟ, ค่าสด                                                       |
| touch sensor (LEGO's Force Sensor), force, reflection                         | เซนเซอร์สัมผัส (never เซนเซอร์แรงกด, 2026-12-19), แรงกด, แสงสะท้อน             |
| large / medium / small motor                                                  | มอเตอร์ใหญ่ / กลาง / เล็ก                                                    |
| tilt, pitch, roll                                                             | เอียง, ก้มเงย, ตะแคง                                                        |
| the colours the sensor sees                                                   | สีแดง, สีเหลือง, สีเขียว, สีน้ำเงิน, สีขาว, ไม่มีสี                                   |
| block editor, toolbox                                                         | พื้นที่ต่อบล็อก, รายการบล็อก                                                     |
| faded blocks, turned-off block                                                | บล็อกสีจาง, บล็อกที่ปิดไว้                                                       |
| shared variable, function, timer                                              | ตัวแปรที่ใช้ร่วมกัน, ฟังก์ชัน, ตัวจับเวลา                                            |
| whole number, remainder, case, true / false                                   | จำนวนเต็ม, เศษ, กรณี, จริง / เท็จ                                             |
| a place of “at the same time”, a “when” block's stack, radio channel          | ช่อง, ชุดบล็อก, ช่องสัญญาณ                                                     |
| Controller (the pane), its state words                                        | จอย; ใช้งานอยู่, รออยู่, …                                                     |
| AI helper, prompt, key, model, provider, token                                | ผู้ช่วย AI, พรอมต์, คีย์, โมเดล, ผู้ให้บริการ, โทเค็น                                |
| repository, folder                                                            | repository (as GitHub shows it), โฟลเดอร์                                  |
| debugger, timeline                                                            | ดีบักเกอร์, เส้นเวลา                                                          |
| motor stop modes hold / brake / coast                                         | English, with a gloss: hold (ยึดไว้ที่เดิม), brake (เบรก), coast (ปล่อยหมุนอิสระ) |
| gyro, physics, simulation                                                     | ไจโร, ฟิสิกส์, การจำลอง                                                      |
| axle, axle hole, axle track, beam, pin, submodel                              | เพลา, รูเพลา, ระยะห่างล้อ, คาน, หมุด, โมเดลย่อย                                |
| keep out (an area), path, How sure                                            | ห้ามเข้า, เส้นทาง, แม่นแค่ไหน                                                  |
| the line's edge, crossing line, junction                                      | ขอบเส้น, เส้นขวาง, ทางแยก                                                   |
| Where it thought it was; a line put it right                                  | หุ่นคิดว่าตัวเองอยู่ตรงไหน; เส้นช่วยแก้ตำแหน่ง                                       |
| guide (a "With the real robot" level), Your levels                            | ด่านกับหุ่นจริง, ด่านของคุณ                                                      |
| solved by its maker; proof, prove; starting program                           | คนสร้างผ่านแล้ว; การพิสูจน์, พิสูจน์; โปรแกรมเริ่มต้น                                 |
| a recording's moments; the driver                                             | ช่วง; คนขับ                                                                 |
| zone (in a made level); a block on the mat (an obstacle)                      | พื้นที่; ตึก                                                                   |
| version of the mat; Version 2; The mat                                        | สนามแบบ…; แบบที่ 2; สนามแบบแรก                                              |
| learner, Who is learning?; a learner’s drawn face; No robot? Skip it (unit 0) | ผู้เรียน, ใครกำลังเรียนอยู่?; หน้า; ไม่มีหุ่น ข้ามได้เลย                                |
| a backup, back up, Restore (ADR 0031)                                         | ไฟล์สำรอง, สำรองข้อมูล, กู้คืน                                                  |
| a unit's lesson clip, its voice, captions (ADR 0030)                          | คลิปบทเรียน, เสียงพูด, คำบรรยาย                                               |

## The balance note (2026-12-18)

The LEGO model dialog's balance note is in the word tables since 2026-12-18 (`balance.*`, put
together by `src/lib/ldraw/balance.ts`), so it is Thai in Thai; before, it stayed English.

| English                                       | Thai                                         |
| --------------------------------------------- | -------------------------------------------- |
| its weight (where it sits), the wheels' axle  | จุดศูนย์ถ่วง (as the drawing's key), เพลาล้อ      |
| drive base; acceleration                      | ฐานขับ; อัตราเร่ง (as the Robots page's speeds) |
| tip over (forward, backward, to one side)     | ล้ม (คว่ำไปข้างหน้า, หงายไปข้างหลัง, ไปทางซ้าย)     |
| tips it forward onto …; over …                | ล้มไปข้างหน้า ทิ่มลงบน …; ข้าม …                   |
| With a load; the load                         | เมื่อถือของ; ของที่ถือ                             |
| What helps                                    | สิ่งที่ช่วยได้                                     |
| part 3713, 2 parts 3713; the 2 colour sensors | ชิ้นส่วน 3713, ชิ้นส่วน 3713 2 ชิ้น; เซนเซอร์สี 2 ชิ้น   |

A part's name follows a Thai word after a space (ทิ่มลงบน claw-right.ldr), so a submodel's file
name stands apart.

## Projects ([ADR 0033](../adr/0033-projects-in-learn.md))

The projects' own words are in `src/lib/learn/texts/th/<project>.json`, under the project's id,
beside its levels'. A project's level keeps its number as it is: ด่าน P1-4.

| English                                         | Thai                                                    |
| ----------------------------------------------- | ------------------------------------------------------- |
| Projects, All projects, About this project      | โปรเจกต์, โปรเจกต์ทั้งหมด, เกี่ยวกับโปรเจกต์นี้                   |
| Staying in the lane (P1, `lane-keeping`)        | ขับให้อยู่ในเลน                                             |
| Don’t hit the car ahead (P2, `adaptive-cruise`) | อย่าชนรถคันหน้า                                            |
| Where am I? (P3, `where-am-i`)                  | ฉันอยู่ที่ไหน? (as the "Where am I" blocks)                  |
| Warehouse robots (P4, `warehouse-robots`)       | หุ่นยนต์ในคลังสินค้า                                          |
| Robots that talk (P5, `robots-that-talk`)       | หุ่นยนต์คุยกัน                                               |
| The robot vacuum (P6, `robot-vacuum`)           | หุ่นยนต์ดูดฝุ่น                                               |
| Two minutes (P7, `two-minutes`)                 | สองนาที                                                  |
| job; order (of jobs); the clock runs out        | งาน; ลำดับ; หมดเวลา                                      |
| tile (of a floor), clean, dusty                 | ช่อง, สะอาด, มีฝุ่น                                         |
| touch sensor; by chance; row by row             | เซนเซอร์สัมผัส; เสี่ยงดวง; ทีละแถว                            |
| a traffic lane                                  | เลน                                                     |
| shelf (shelf B); rack (a row of shelves)        | ชั้นวาง (ชั้นวาง B); แถวชั้นวาง                               |
| aisle, end aisle, cross-aisle                   | ทางเดิน, ทางเดินด้านท้าย, ทางเดินขวาง                        |
| floor code; packer; packer's tray               | รหัสบนพื้น; พนักงานแพ็ก; ถาดของพนักงานแพ็ก                     |
| charger; people's area; parked robot; booked    | แท่นชาร์จ; พื้นที่สำหรับคน; หุ่นที่จอดอยู่; จองไว้                    |
| crossing (two roads); stop line; bus stop       | สี่แยก; เส้นหยุด; ป้ายรถเมล์                                  |
| building (on a corner); the bus (robot B)       | ตึก; รถเมล์ (หุ่น B)                                        |
| both at once (a tie at the crossing)            | มาพร้อมกัน                                                |
| the messages crossing, clear, bus stop          | stay English in quotes: “crossing”, “clear”, “bus stop” |

### "AI wrote this. Is it right?" (a trial, 2026-12-24)

| English                                   | Thai                                         |
| ----------------------------------------- | -------------------------------------------- |
| AI wrote this. Is it right? (the project) | AI เขียนมาให้ ถูกไหม?                           |
| Check the AI's work (the kind of level)   | ตรวจงาน AI                                   |
| Is the AI's program right?                | โปรแกรมของ AI ถูกไหม?                         |
| Yes, it is right; No, it is wrong         | ถูก; ไม่ถูก                                     |
| You judged right!                         | คุณตัดสินถูก!                                    |
| to mend (a program)                       | แก้ (ให้ถูก)                                    |
| the AI (it)                               | AI, มัน; never เขา or a name: it is no person |

## Buttons in Thai

Every page's buttons, as `th.ts` has them. Name a button with exactly these words.

| English                                                                | Thai                                             |
| ---------------------------------------------------------------------- | ------------------------------------------------ |
| Run, Python                                                            | Run, Python (unchanged)                          |
| Connect hub, USB, Disconnect, Stop                                     | เชื่อมต่อฮับ, USB, ตัดการเชื่อมต่อ, หยุด                  |
| Install, Keep on this device, Reload now, Later                        | ติดตั้ง, เก็บไว้ในเครื่องนี้, โหลดใหม่เลย, ไว้ทีหลัง          |
| Light or dark (the top bar); Auto, Light, Dark                         | สว่างหรือมืด; อัตโนมัติ, สว่าง, มืด                      |
| Colours' names (the switch in that menu)                               | ชื่อสี                                              |
| Clear, Copy, Send, Resume                                              | ล้าง, คัดลอก, ส่ง, ทำต่อ                             |
| Load, Save, Start over                                                 | เปิด, บันทึก, เริ่มใหม่                                |
| Undo, Redo                                                             | เลิกทำ, ทำอีกครั้ง                                   |
| Edit, Update blocks, Cancel, OK                                        | แก้ไข, อัปเดตบล็อก, ยกเลิก, ตกลง                     |
| Open it (a program from Learn), Hide, Dismiss                          | เปิดเลย, ซ่อน, ปิด                                  |
| Monitor, Plotter, AI helper, Controller (the panes)                    | มอนิเตอร์, กราฟ, ผู้ช่วย AI, จอย                      |
| Ask, Forget the keys, Clear the list, How to get a token               | ถาม AI, ลืมคีย์ทั้งหมด, ล้างรายการ, วิธีรับโทเค็น          |
| Try an example, New robot, Measure on the floor…                       | ลองตัวอย่าง, หุ่นยนต์ใหม่, วัดบนพื้นจริง…                  |
| Make from a LEGO® model…, Turn the front round, Use these numbers      | สร้างจากโมเดล LEGO®…, กลับด้านหน้า, ใช้ค่าเหล่านี้        |
| Fill in from the hub…, Use these ports, Pick by hand (ADR 0037)        | ให้ฮับบอกพอร์ต…, ใช้พอร์ตเหล่านี้, เลือกพอร์ตเอง           |
| Try again, It is not plugged in, That was the wrong one: again         | ลองอีกครั้ง, ยังไม่ได้เสียบ, ไม่ใช่ตัวนี้: ทำใหม่             |
| Try it (a model's motors), Put the view back                           | ลองดู, มุมมองเดิม                                   |
| Add a mat; the tabs Mat, Path, Run                                     | เพิ่มสนาม; สนาม, เส้นทาง, การรัน                     |
| The tools Move, Ruler, Area (Mats)                                     | ย้าย, วัดระยะ, วาดพื้นที่                              |
| Areas; Start area, Target                                              | พื้นที่บนสนาม; จุดเริ่ม, เป้าหมาย                        |
| Keep out, Solid object, Other (an area on Mats)                        | ห้ามเข้า, สิ่งของ, อื่น ๆ                              |
| Its place in numbers; Colour, From the mat (an area's)                 | ตำแหน่งเป็นตัวเลข; สี, ตามสนาม                       |
| Tap on the mat, and the robot goes; Add a move                         | แตะบนสนาม แล้วหุ่นจะ; เพิ่มท่า                         |
| From above, 3D (a run's playback on Mats)                              | จากบน, 3D                                        |
| Drive to, Back up to, Forward, Backward, Turn, Wait, Speed             | วิ่งไปที่, ถอยไปที่, เดินหน้า, ถอยหลัง, เลี้ยว, รอ, ความเร็ว |
| To a line, Follow line, Line up, Wall                                  | ไปที่เส้น, ตามเส้น, จัดตรงเส้น, กำแพง                  |
| + Pick a line, Measure on the real mat, Read, Use these readings       | + เลือกเส้น, วัดบนสนามจริง, อ่านค่า, ใช้ค่าเหล่านี้         |
| Run it on the mat, Send to Blocks, Add at the end of …                 | รันบนสนาม, ส่งไปหน้าบล็อก, ต่อท้ายใน …                 |
| Physics, Drive like a real robot                                       | ฟิสิกส์, วิ่งเหมือนหุ่นจริง                               |
| Measure                                                                | วัดระยะ                                           |
| Robot to start                                                         | หุ่นกลับที่เริ่ม                                        |
| On the real robot                                                      | รันบนหุ่นจริง                                        |
| Step by step, Watch again                                              | ทีละขั้น, ดูอีกครั้ง                                    |
| Watch the lesson; Sound off, Sound on; Captions; Full screen           | ดูคลิปบทเรียน; ปิดเสียง, เปิดเสียง; คำบรรยาย; เต็มจอ     |
| Save for offline (a clip), Remove, Remove all, Try again               | เก็บคลิปไว้ในเครื่อง, ลบ, ลบทั้งหมด, ลองอีกครั้ง           |
| Also save (a clip's other language), its voice in English / Thai       | เก็บเสียง … ด้วย, เสียง English / เสียง ไทย           |
| Whole mat, From above, Follow the robot                                | ทั้งสนาม, มองจากด้านบน, ตามหุ่น                       |
| Set it up for real, Download the mat picture                           | จัดสนามจริง, ดาวน์โหลดภาพสนาม                       |
| Make your own version of this level                                    | ทำด่านนี้ในแบบของเราเอง                             |
| Certificate                                                            | เกียรติบัตร                                         |
| Add a learner, Change face or name, Remove, Choose a face, Make my own | เพิ่มผู้เรียน, เปลี่ยนหน้าหรือชื่อ, ลบ, เลือกหน้า, แต่งเอง     |
| Save stars as a file, Open stars from a file, Back up, Restore         | บันทึกดาวเป็นไฟล์, เปิดดาวจากไฟล์, สำรอง, กู้คืน          |
| Robot A, Robot B                                                       | หุ่น A, หุ่น B                                       |
| Record my own drive, Record again, Use the driver’s recording          | บันทึกการขับของฉันเอง, บันทึกใหม่, ใช้บันทึกการขับของคนขับ   |
| Make a level, Load a level…, Make a copy, ▶ Try it                     | สร้างด่าน, เปิดด่าน…, ทำสำเนา, ▶ ลองเล่น              |
| the level maker's tabs Mat, Goals, Blocks, Words                       | สนาม, เป้าหมาย, บล็อก, ข้อความ                      |
| Use these blocks as the starting program                               | ใช้บล็อกเหล่านี้เป็นโปรแกรมเริ่มต้น                       |
| Use this recording for the level                                       | ใช้บันทึกการขับนี้กับด่าน                                |
| Blocks page                                                            | หน้าบล็อก                                          |
| Upload (send the program without running it, 2026-12-18)               | ส่งเข้าฮับ                                          |
| Debug; Next, Continue, Pause (ADR 0036)                                | ดีบัก; ถัดไป, รันต่อ, หยุดชั่วคราว                       |
| Move (the blocks to another robot's ports)                             | ย้าย                                              |
| the blocks' words in Thai, and back (2026-12-14)                       | แปลเป็นไทย, กลับเป็นภาษาอังกฤษ                       |
| What does this block do?, Add to the program (a block's help)          | บล็อกนี้ทำอะไร, ใส่ในโปรแกรม                         |
| Watch how to pass; Play, Pause                                         | ดูวิธีผ่านด่าน; เล่น, หยุดชั่วคราว                        |

## Not yet the same everywhere

The last hint of many levels spells out the answer. The 2026-12-12 draft writes it two ways:

- units 1 to 4 and 12 quote every move as a block, in its Thai words since step 3:
  “เคลื่อนที่ เดินหน้า 350 mm” แล้ว “เลี้ยว ซ้าย 90°”;
- units 5 to 8 and 13 to 17 write the everyday moves in Thai (เดินหน้า 250 มม., เลี้ยวซ้าย 90°)
  and quote only the blocks the unit teaches.

"else" is ไม่อย่างนั้น, as the block reads since step 3, and every quoted “ไม่อย่างนั้น” is the
block's; a hint's own sentence may still say ถ้าไม่ใช่.

Redo is ทำอีกครั้ง since step 3 (2026-12-13): ทำซ้ำ is the repeat block's word, as in the Thai
Scratch that children may know, so Redo took another (the Blocks page's and a level's Undo and
Redo, Blockly's menu, the Docs).

Since 2026-12-28 these are Thai too, each a `Phrase` (`src/lib/i18n/phrase.ts`: a key and its
values, said by the page in the language it shows; tests read its English with `english()`):

- a run's review and its differences (`src/lib/sim/review.ts`), how a “real” robot drove
  (`describeDrift`), and why a run cannot start (`useMatRun`): `matrun.*`;
- the Path tab: its problems, its notes, what a step resets (“✓ รีเซ็ต: …”) and how sure it is
  (`src/lib/mats/path.ts`, `path-spread.ts`): `path.*`. The rows and the block each step becomes
  are in the page's language (until 2026-12-30 in the blocks', so a Thai page had an English list);
  `path.step.*` keeps to the Thai blocks' own words, which a child finds on the Blocks page;
- the LEGO model's notes, why it cannot be read, and the axle check (`src/lib/ldraw/`):
  `model.*`, with the parts' names in `part-names.ts`. A phrase used inside a sentence is said
  with a small first letter (`small: true`);
- a file that cannot be read, saving and reading mats, a Learn progress file.

In unit 8, what the driver of a recording does is Thai too (`src/lib/learn/texts/th-driver.json`, by
its English words; `texts.test.ts` names any that lacks one); a recording of the child's own keeps
the words it was made with. A made guide's links name their page in the language shown
(`useGuidePageWords`).

What the Python editor says is wrong (`src/lib/blocks/from-python/`) goes through `blockText`, as
what the generator says a program has to fix does: Thai once the blocks are translated, in
`src/lib/blocks/texts/th.json`. A new message there is `blockText('… {slot} …', { slot })`, never a
template; `language.test.ts` names any without its Thai.

Still in English in Thai mode, and why:

- **A damaged or hand-edited level file's details** (“Zone 3’s width is not a number.”,
  `src/lib/learn/own-file.ts`): the sentence that it cannot be opened is Thai; the detail is for
  whoever edited the file.
- **What another program says:** the browser, the hub, MicroPython, GitHub; and the hardware test's
  report, which is written for `docs/compatibility.md`.
- **Built into the page:** each page's title and description, and the notes for a browser without
  JavaScript (ADR 0029 D4).
- **The Docs' screenshots**, taken of the English site (`docs_pictures.py` keeps UTC). Their alt
  texts, captions and marks are Thai.
