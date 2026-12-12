# Thai: the words used everywhere

The site's Thai ([ADR 0029](../adr/0029-languages.md)) is for children of about 7 to 14 and the
grown-ups helping them: plain, friendly, short sentences in natural spoken Thai. Keep the meaning
and every number exactly; add nothing and explain nothing the English does not.

Where the words live:

- the site's own words: `src/lib/i18n/th.ts`;
- the Learn levels' words: `src/lib/learn/texts/th/<unit>.json`;
- the things on the mats, as a run's check names them: `src/lib/learn/texts/th-labels.json`;
- what a run's check says: the `check.*` and `result.*` words in `th.ts`.

When a level's English changes, `src/lib/learn/texts/texts.test.ts` fails, naming the level.
Translate what changed, then set its `from` to the fingerprint the test prints.

## Rules

- **The blocks stay in English until step 3.** When a text quotes a block or a field
  (“move forward for 450 mm”, “repeat 4 times”, “if C sees blue”), keep the block's words in
  English inside “…” and translate the sentence around them. Names a child gives (step, deliver,
  side, count) stay as they are.
- **A button the page shows in Thai is named in Thai** (see the table). A button on a page that is
  still English keeps its English name: Open it, Download the mat picture, Robot A, Robot B,
  Record my own drive. A toolbox category keeps its name too (Movement).
- Keep as they are: emoji, port letters (A to F), °, WRO, RoboMission, SPIKE Prime, Pybricks,
  BrickLink Studio, LEGO, Xbox, and the controller's buttons (A, B, X, Y, LB, RB, LT, RT, Menu,
  D-pad).
- A level named in another level's text uses its Thai title: ด่าน “สวัสดี หุ่นยนต์” (1-1).
- A city block is ตึก, never บล็อก, which is kept for code blocks.
- The start area, when the English says "home", is ที่เริ่มต้น or จุดเริ่ม, never บ้าน, which is the
  houses.

## Words

| English                                            | Thai                                               |
| -------------------------------------------------- | -------------------------------------------------- |
| level, unit                                        | ด่าน, บท                                            |
| block, robot, mat                                  | บล็อก, หุ่นยนต์ (หุ่น), สนาม                             |
| parcel, claw                                       | พัสดุ, ก้ามคีบ                                         |
| colour sensor, distance sensor                     | เซนเซอร์สี, เซนเซอร์วัดระยะ                            |
| hub, motor, wheel                                  | ฮับ, มอเตอร์, ล้อ                                     |
| ball caster                                        | ล้อลูกบอล                                            |
| flag (counted)                                     | ธง (ผืน)                                            |
| house, Green house                                 | บ้าน, บ้านสีเขียว                                      |
| garage, depot, start area                          | โรงรถ, จุดจอด, พื้นที่เริ่มต้น                             |
| flower bed, road, street                           | แปลงดอกไม้, ถนน (a street counted: ถนนสายนี้)         |
| side road, crossroads, narrow lane                 | ซอย, สี่แยก, ตรอกแคบ                                 |
| line, a line across the road                       | เส้น, เส้นขวาง                                       |
| card, wall, area                                   | การ์ด, กำแพง, พื้นที่                                   |
| loop, repeat, repeat until                         | ลูป, ทำซ้ำ, ทำซ้ำจนกว่า                                |
| variable, your own block                           | ตัวแปร, บล็อกของเราเอง                               |
| input                                              | ค่าที่ส่งเข้าไป (input) the first time, then ค่าที่ส่งเข้าไป |
| program, a run                                     | โปรแกรม, การรัน                                     |
| millimetres, centimetres, degrees, seconds         | มม., ซม., องศา, วินาที                               |
| left, right, forward, backward                     | ซ้าย, ขวา, เดินหน้า, ถอยหลัง                           |
| controller, stick, trigger, bumpers                | จอย (จอย Xbox), ก้านโยก, ไก, ปุ่มไหล่                  |
| night guard                                        | ยามกะดึก                                            |
| score sheet, judge, checkpoint                     | ใบให้คะแนน, กรรมการ, จุดตรวจ                         |
| navigator (unit 17)                                | ต้นหน                                               |
| "Bonus: X"                                         | "โบนัส: X"                                          |
| "A harder one, for when the unit felt easy."       | ด่านที่ยากขึ้น สำหรับตอนที่รู้สึกว่าบทนี้ง่ายไป                   |
| "Tick each step when you have done it."            | ทำขั้นไหนเสร็จแล้ว ก็ติ๊กขั้นนั้น                             |
| "Ask a grown-up for help with the computer steps." | ขั้นที่ใช้คอมพิวเตอร์ ให้ผู้ใหญ่ช่วยนะ                         |

## Buttons in Thai

| English                                 | Thai                       |
| --------------------------------------- | -------------------------- |
| Run, Python                             | Run, Python (unchanged)    |
| Measure                                 | วัดระยะ                     |
| Start over, Robot to start              | เริ่มใหม่, หุ่นกลับที่เริ่ม          |
| On the real robot                       | รันบนหุ่นจริง                  |
| Step by step, Watch again               | ทีละขั้น, ดูอีกครั้ง              |
| Whole mat, From above, Follow the robot | ทั้งสนาม, มองจากด้านบน, ตามหุ่น |
| Set it up for real                      | จัดสนามจริง                  |
| Make your own version of this level     | ทำด่านนี้ในแบบของเราเอง       |
| Blocks page                             | หน้าบล็อก                    |

## Not yet the same everywhere

The last hint of many levels spells out the answer. The 2026-12-12 draft writes it two ways:

- units 1 to 4 and 12 keep every move as an English block in quotes: “move forward 350 mm” แล้ว
  “turn left 90°”;
- units 5 to 8 and 13 to 17 write the everyday moves in Thai (เดินหน้า 250 มม., เลี้ยวซ้าย 90°)
  and keep only the blocks the unit teaches in English.

"else" is ถ้าไม่ใช่ in some units and ไม่อย่างนั้น in others. Make them one way when the blocks
themselves are translated (step 3), so that the hints use the blocks' Thai words.
