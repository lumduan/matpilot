# Thai: the blocks' words

The blocks in Thai ([ADR 0029](../adr/0029-languages.md), step 3). The words live in
[`src/lib/blocks/texts/th.json`](../../src/lib/blocks/texts/th.json), keyed by the English they
translate; this page lists the words a child sees on the blocks. The tooltips, the pickers' words
and what a program has to fix are in the same file. `src/lib/blocks/language.test.ts` fails when
an English text has no Thai, when a Thai text loses a slot (`%1`, `{name}`), or when a block made
in Thai still shows English.

The words follow [thai.md](thai.md) where it has them; these are the words the blocks add.

**Since 2026-12-14 these words are shown only when asked for:** in Thai the blocks start in
English, and the "แปลเป็นไทย" button beside them (the Blocks page's tabs, a Learn level's buttons)
shows them in Thai, and "กลับเป็นภาษาอังกฤษ" back (ADR 0029, "The blocks start in English"). While
the blocks are English, a Thai text's quoted blocks are shown in English from
[`src/lib/blocks/texts/th-quotes.json`](../../src/lib/blocks/texts/th-quotes.json).

## Rules

- **Short and plain**, for children of about 7 to 14: the words a child would say (เคลื่อนที่,
  เลี้ยว, รอ, ทำซ้ำ), as in the Thai Scratch they may know (เปลี่ยน … ทีละ …, ทำซ้ำตลอดไป).
- **Only what is shown changes.** A block's type, its fields' values and its menus' values stay
  as they are, so a program and its Python are the same in both languages. Names a child gives
  (variables, functions, messages, plot names) and the devices' default names stay as they are.
- **Kept as they are:** Pybricks and Python names, port letters (A to F), the units' symbols
  (mm, ms, °, °/s, Hz, N, %), x and y, the controller's buttons (A, B, X, Y, LB, RB, LT, RT,
  View, Menu, D-pad) and Bluetooth.
- **Colours are named with สี**: สีแดง, สีน้ำเงิน (blue), สีฟ้า (cyan), สีบานเย็น (magenta),
  and ไม่มีสี for no colour.
- **"else" is ไม่อย่างนั้น**, and "else if" is ไม่อย่างนั้น ถ้า; the "switch on" block's
  "otherwise" is กรณีอื่น.
- **A Thai text that quotes a block** (a level's hint, the Docs) quotes its Thai words exactly as
  the block shows them, values filled in: “เคลื่อนที่ เดินหน้า 300 mm”, “เลี้ยว ซ้าย 90°”,
  “ทำซ้ำ 4 ครั้ง”, “ถ้า เซนเซอร์สี C เห็น สีน้ำเงิน”. A picture is read by its words (↑ is
  เดินหน้า).

## The words used most

| English                  | Thai          |
| ------------------------ | ------------- |
| move                     | เคลื่อนที่        |
| turn                     | เลี้ยว          |
| forward                  | เดินหน้า        |
| backward                 | ถอยหลัง        |
| left                     | ซ้าย           |
| right                    | ขวา           |
| until                    | จนกว่า         |
| sees                     | เห็น           |
| wait                     | รอ            |
| repeat                   | ทำซ้ำ … ครั้ง    |
| repeat forever           | ทำซ้ำตลอดไป    |
| if                       | ถ้า            |
| else                     | ไม่อย่างนั้น      |
| else if                  | ไม่อย่างนั้น ถ้า   |
| when                     | เมื่อ           |
| at the same time         | ทำพร้อมกัน      |
| motor                    | มอเตอร์        |
| run                      | หมุน (a motor) |
| stop                     | หยุด           |
| colour sensor            | เซนเซอร์สี      |
| distance sensor          | เซนเซอร์วัดระยะ |
| touch sensor             | เซนเซอร์สัมผัส   |
| controller               | จอย           |
| message                  | ข้อความ        |
| define (your own block)  | สร้างบล็อก      |
| with (its inputs)        | รับค่า          |
| shared variable          | ตัวแปรร่วม      |
| list                     | รายการ        |
| item (in a list)         | อันที่ …         |
| set … to …               | ตั้ง … เป็น …    |
| change … by …            | เปลี่ยน … ทีละ … |
| Where am I               | ฉันอยู่ที่ไหน      |
| keep track of where I am | จำว่าฉันอยู่ที่ไหน  |

## The toolbox

| English    | Thai          |
| ---------- | ------------- |
| Search     | ค้นหา          |
| Movement   | การเคลื่อนที่     |
| Motors     | มอเตอร์        |
| Light      | ไฟ            |
| Sound      | เสียง          |
| Control    | ควบคุม         |
| Conditions | เงื่อนไข        |
| Sensors    | เซนเซอร์       |
| Where am I | ฉันอยู่ที่ไหน      |
| Controller | จอย           |
| Messages   | ข้อความ        |
| Operators  | ตัวดำเนินการ    |
| Variables  | ตัวแปร         |
| Lists      | รายการ        |
| Functions  | บล็อกของเราเอง |
| Advanced   | ขั้นสูง          |
| Setup      | ตั้งค่าอุปกรณ์     |
| Output     | สั่งงาน         |
| Input      | อ่านค่า         |
| Flow       | ลำดับการทำงาน  |
| Data       | ข้อมูล          |
| Other      | อื่น ๆ          |

## Movement

| Block                    | English                                         | Thai                               |
| ------------------------ | ----------------------------------------------- | ---------------------------------- |
| `mp_move_motors`         | set movement motors …                           | ตั้งมอเตอร์ล้อ …                       |
| `mp_move_wheels`         | set wheel size … mm, wheels … mm apart          | ตั้งขนาดล้อ … mm ล้อห่างกัน … mm         |
| `mp_move`                | move … for … …                                  | เคลื่อนที่ … … …                       |
|                          | forward                                         | เดินหน้า                             |
|                          | backward                                        | ถอยหลัง                             |
|                          | rotations                                       | รอบ                                |
|                          | seconds                                         | วินาที                               |
| `mp_move_turn`           | turn …                                          | เลี้ยว …                             |
| `mp_move_until`          | move … until … … sees …                         | เคลื่อนที่ … จนกว่า … … จะเห็น …         |
|                          | forward                                         | เดินหน้า                             |
|                          | backward                                        | ถอยหลัง                             |
|                          | the line                                        | เส้น                                |
|                          | red                                             | สีแดง                               |
|                          | yellow                                          | สีเหลือง                             |
|                          | green                                           | สีเขียว                              |
|                          | blue                                            | สีน้ำเงิน                             |
|                          | white                                           | สีขาว                               |
| `mp_line_set`            | set the line: on the line … %, on the mat … %   | ตั้งค่าเส้น: บนเส้น … %, บนสนาม … %     |
| `mp_follow_line`         | follow the line with … … on its … edge for … mm | เดินตามเส้นด้วย … … ที่ขอบ … ไป … mm    |
|                          | left                                            | ซ้าย                                |
|                          | right                                           | ขวา                                |
| `mp_follow_line_until`   | left                                            | ซ้าย                                |
|                          | right                                           | ขวา                                |
| `mp_follow_between`      | follow the line between … … and … … for … mm    | เดินตามเส้นระหว่าง … … กับ … … ไป … mm |
| `mp_line_up`             | forward                                         | เดินหน้า                             |
|                          | backward                                        | ถอยหลัง                             |
| `mp_square_wall`         | square up on the wall going … for … seconds     | ดันตัวให้ตรงกับกำแพง โดย … นาน … วินาที  |
|                          | backward                                        | ถอยหลัง                             |
|                          | forward                                         | เดินหน้า                             |
| `mp_move_start`          | start moving …                                  | เริ่มเคลื่อนที่ …                        |
|                          | forward                                         | เดินหน้า                             |
|                          | backward                                        | ถอยหลัง                             |
| `mp_move_start_steering` | start moving, steering …                        | เริ่มเคลื่อนที่ เลี้ยว …                   |
| `mp_move_stop`           | stop moving                                     | หยุดเคลื่อนที่                          |
| `mp_move_stalled`        | the robot is stuck                              | หุ่นยนต์ติดอยู่                          |
| `mp_move_speed`          | set movement speed to …                         | ตั้งความเร็วการเคลื่อนที่เป็น …            |

## Motors

| Block                        | English                                     | Thai                                    |
| ---------------------------- | ------------------------------------------- | --------------------------------------- |
| `mp_motor_run_for`           | motor … run … for … …                       | มอเตอร์ … หมุน … … …                      |
|                              | clockwise                                   | ตามเข็มนาฬิกา                             |
|                              | counterclockwise                            | ทวนเข็มนาฬิกา                             |
|                              | rotations                                   | รอบ                                     |
|                              | degrees                                     | องศา                                    |
|                              | seconds                                     | วินาที                                    |
| `mp_motor_start`             | motor … start …                             | มอเตอร์ … เริ่มหมุน …                       |
|                              | clockwise                                   | ตามเข็มนาฬิกา                             |
|                              | counterclockwise                            | ทวนเข็มนาฬิกา                             |
| `mp_motor_stop_simple`       | motor … stop                                | มอเตอร์ … หยุด                            |
| `mp_motor_set_speed`         | set motor … speed to …                      | ตั้งความเร็วมอเตอร์ … เป็น …                 |
| `mp_motor_position`          | motor … position (°)                        | มอเตอร์ … ตำแหน่ง (°)                     |
| `mp_motor_reset_position`    | set motor … position to 0                   | ตั้งตำแหน่งมอเตอร์ … เป็น 0                  |
| `mp_motor_run_to`            | motor … go to position … °                  | มอเตอร์ … ไปที่ตำแหน่ง … °                  |
| `mp_motor_run_until_stalled` | motor … run … until it stalls, strength … % | มอเตอร์ … หมุน … จนกว่าจะหมุนต่อไม่ได้ แรง … % |
|                              | clockwise                                   | ตามเข็มนาฬิกา                             |
|                              | counterclockwise                            | ทวนเข็มนาฬิกา                             |
| `mp_motor_stalled`           | motor … is stalled                          | มอเตอร์ … หมุนต่อไม่ได้                      |

## Light and Sound

| Block                 | English                   | Thai                    |
| --------------------- | ------------------------- | ----------------------- |
| `mp_light_show_for`   | show … for … seconds      | แสดง … นาน … วินาที       |
| `mp_light_show`       | show …                    | แสดง …                  |
| `mp_light_write`      | write …                   | เขียน …                  |
| `mp_light_off`        | turn off the lights       | ปิดไฟ                    |
| `mp_light_pixel`      | light column … row … at … | เปิดไฟ คอลัมน์ … แถว … ที่ … |
| `mp_light_button`     | set button light to …     | ตั้งไฟปุ่มเป็น …             |
|                       | red                       | สีแดง                    |
|                       | orange                    | สีส้ม                     |
|                       | yellow                    | สีเหลือง                  |
|                       | green                     | สีเขียว                   |
|                       | cyan                      | สีฟ้า                     |
|                       | blue                      | สีน้ำเงิน                  |
|                       | violet                    | สีม่วง                    |
|                       | magenta                   | สีบานเย็น                 |
|                       | white                     | สีขาว                    |
| `mp_light_button_off` | turn off the button light | ปิดไฟปุ่ม                  |
| `mp_sound_note`       | play note … for … seconds | เล่นโน้ต … นาน … วินาที     |
|                       | C (do)                    | C (โด)                  |
|                       | D (re)                    | D (เร)                  |
|                       | E (mi)                    | E (มี)                   |
|                       | F (fa)                    | F (ฟา)                  |
|                       | G (sol)                   | G (ซอล)                 |
|                       | A (la)                    | A (ลา)                  |
|                       | B (ti)                    | B (ที)                   |
|                       | high C (do)               | C สูง (โด)               |
| `mp_sound_beep`       | beep                      | บี๊บ                      |
| `mp_sound_volume`     | set volume to …           | ตั้งความดังเป็น …           |

## Control and Sensors

| Block                  | English                               | Thai                        |
| ---------------------- | ------------------------------------- | --------------------------- |
| `mp_wait_seconds`      | wait … seconds                        | รอ … วินาที                   |
| `mp_sensor_color_is`   | colour sensor … sees …                | เซนเซอร์สี … เห็น …            |
|                        | red                                   | สีแดง                        |
|                        | yellow                                | สีเหลือง                      |
|                        | green                                 | สีเขียว                       |
|                        | blue                                  | สีน้ำเงิน                      |
|                        | white                                 | สีขาว                        |
|                        | no colour                             | ไม่มีสี                        |
| `mp_sensor_color`      | colour sensor … colour                | เซนเซอร์สี … สีที่เห็น            |
| `mp_sensor_reflection` | colour sensor … reflection (%)        | เซนเซอร์สี … ค่าแสงสะท้อน (%)   |
| `mp_sensor_distance`   | distance sensor … distance (mm)       | เซนเซอร์วัดระยะ … ระยะ (mm)   |
| `mp_sensor_closer`     | distance sensor … is closer than … mm | เซนเซอร์วัดระยะ … ใกล้กว่า … mm |
| `mp_sensor_pressed`    | touch sensor … is pressed             | เซนเซอร์สัมผัส … ถูกกด          |
| `mp_sensor_force`      | touch sensor … force (N)              | เซนเซอร์สัมผัส … แรงกด (N)     |

## Controller

| Block             | English                                   | Thai                              |
| ----------------- | ----------------------------------------- | --------------------------------- |
| `mp_ctrl_use`     | use the controller …                      | ใช้จอย …                           |
| `mp_ctrl_drive`   | drive with the controller: …              | ขับด้วยจอย: …                       |
|                   | one stick: the left stick drives          | ก้านเดียว: ก้านโยกซ้ายขับ              |
|                   | two sticks: one for each side (tank)      | สองก้าน: ก้านละข้าง (แบบรถถัง)        |
|                   | racing: RT go, LT back, left stick steers | แข่งรถ: RT ไป LT ถอย ก้านโยกซ้ายเลี้ยว |
| `mp_ctrl_motor`   | … runs motors …                           | … หมุนมอเตอร์ …                     |
| `mp_ctrl_pressed` | button … is pressed                       | ปุ่ม … ถูกกด                         |
| `mp_ctrl_clicked` | button … was just pressed                 | ปุ่ม … เพิ่งถูกกด                      |
| `mp_ctrl_value`   | controller …                              | จอย …                             |
| `mp_ctrl_rumble`  | rumble the controller …                   | สั่นจอย …                           |
|                   | short                                     | สั้น                                |
|                   | long                                      | ยาว                               |
|                   | twice                                     | สองครั้ง                            |

## Messages

| Block             | English              | Thai                |
| ----------------- | -------------------- | ------------------- |
| `mp_message_send` | send message …       | ส่งข้อความ …          |
| `mp_message_wait` | wait until message … | รอจนกว่าจะได้ข้อความ … |
| `mp_message_last` | last message         | ข้อความล่าสุด          |

## Where am I

| Block             | English                | Thai                |
| ----------------- | ---------------------- | ------------------- |
| `mp_nav_line`     | a line at … = … mm     | เส้นที่ … = … mm       |
| `mp_nav_where`    | where I am: …          | ฉันอยู่ที่: …            |
|                   | facing (°)             | ทิศที่หัน (°)           |
| `mp_nav_drive_to` | drive to x … mm y … mm | ขับไปที่ x … mm y … mm |
| `mp_nav_face`     | turn to face … °       | หันไปทาง … °         |

## When

| Block     | English | Thai  |
| --------- | ------- | ----- |
| `mp_when` | when …  | เมื่อ … |

## Lists

A list is **รายการ**, never ลิสต์ (which only the search box knows). A thing in it is **อัน**: อันที่ 1,
อันแรก, อันสุดท้าย. A new list is called `my_list` in every language, as `item` is.

| Block           | English              | Thai                |
| --------------- | -------------------- | ------------------- |
| `mp_list_add`   | add … to …           | เพิ่ม … ใน …          |
| `mp_list_each`  | for each … in …      | ทำกับ … ทุกอันใน …     |
| `mp_list_item`  | item … of …          | อันที่ … ของ …         |
| `mp_list_count` | how many in …        | มีกี่อันใน …            |
| `mp_list_take`  | take out the … of …  | หยิบ … ออกจาก …      |
|                 | first                | อันแรก               |
|                 | last                 | อันสุดท้าย             |
| `mp_list_set`   | set item … of … to … | ตั้งอันที่ … ของ … เป็น … |
| `mp_list_clear` | clear …              | ล้าง …               |

## Advanced: the detailed blocks

| Block                        | English                              | Thai                           |
| ---------------------------- | ------------------------------------ | ------------------------------ |
| `mp_setup`                   | set up … …                           | ตั้งค่าอุปกรณ์ … …                  |
| `mp_setup_motor`             | … = motor on port … forward …        | … = มอเตอร์ที่พอร์ต … เดินหน้าคือ …   |
|                              | clockwise                            | ตามเข็มนาฬิกา                    |
|                              | counterclockwise                     | ทวนเข็มนาฬิกา                    |
| `mp_setup_color_sensor`      | … = colour sensor on port …          | … = เซนเซอร์สีที่พอร์ต …            |
| `mp_setup_ultrasonic_sensor` | … = distance sensor on port …        | … = เซนเซอร์วัดระยะที่พอร์ต …       |
| `mp_setup_force_sensor`      | … = touch sensor on port …           | … = เซนเซอร์สัมผัสที่พอร์ต …         |
| `mp_program`                 | when the program starts              | เมื่อโปรแกรมเริ่ม                  |
| `mp_motor_run`               | … run at … °/s                       | … หมุนที่ … °/s                   |
| `mp_motor_run_angle`         | … run at … °/s for … ° then … …      | … หมุนที่ … °/s ไป … ° แล้ว … …    |
|                              | hold                                 | ค้างไว้                          |
|                              | brake                                | เบรก                           |
|                              | coast                                | ปล่อยหมุนเอง                     |
|                              | and wait                             | และรอ                          |
|                              | without waiting                      | โดยไม่รอ                        |
| `mp_motor_run_target`        | … run at … °/s to angle … ° then … … | … หมุนที่ … °/s ไปที่มุม … ° แล้ว … … |
|                              | hold                                 | ค้างไว้                          |
|                              | brake                                | เบรก                           |
|                              | coast                                | ปล่อยหมุนเอง                     |
|                              | and wait                             | และรอ                          |
|                              | without waiting                      | โดยไม่รอ                        |
| `mp_motor_run_time`          | … run at … °/s for … ms then … …     | … หมุนที่ … °/s นาน … ms แล้ว … …  |
|                              | hold                                 | ค้างไว้                          |
|                              | brake                                | เบรก                           |
|                              | coast                                | ปล่อยหมุนเอง                     |
|                              | and wait                             | และรอ                          |
|                              | without waiting                      | โดยไม่รอ                        |
| `mp_motor_dc`                | … power … %                          | … กำลัง … %                     |
| `mp_motor_stop`              | stop (coast)                         | หยุด (ปล่อยหมุนเอง)               |
|                              | brake                                | เบรก                           |
|                              | hold position                        | ค้างตำแหน่ง                      |
| `mp_motor_reset_angle`       | set … angle to … °                   | ตั้งมุมของ … เป็น … °              |
| `mp_hub_light_on`            | hub light …                          | ไฟฮับ …                         |
|                              | red                                  | สีแดง                           |
|                              | orange                               | สีส้ม                            |
|                              | yellow                               | สีเหลือง                         |
|                              | green                                | สีเขียว                          |
|                              | cyan                                 | สีฟ้า                            |
|                              | blue                                 | สีน้ำเงิน                         |
|                              | violet                               | สีม่วง                           |
|                              | magenta                              | สีบานเย็น                        |
|                              | white                                | สีขาว                           |
| `mp_hub_light_off`           | hub light off                        | ปิดไฟฮับ                         |
| `mp_hub_display_icon`        | hub display …                        | ฮับแสดง …                       |
|                              | happy                                | ยิ้ม                             |
|                              | sad                                  | เศร้า                           |
|                              | heart                                | หัวใจ                           |
|                              | arrow up                             | ลูกศรขึ้น                         |
|                              | arrow down                           | ลูกศรลง                         |
|                              | arrow left                           | ลูกศรซ้าย                        |
|                              | arrow right                          | ลูกศรขวา                        |
|                              | tick                                 | เครื่องหมายถูก                    |
|                              | cross                                | กากบาท                         |
|                              | square                               | สี่เหลี่ยม                         |
|                              | circle                               | วงกลม                          |
|                              | full                                 | เต็มจอ                          |
| `mp_hub_display_number`      | hub display number …                 | ฮับแสดงตัวเลข …                  |
| `mp_hub_display_text`        | hub display text …                   | ฮับแสดงข้อความ …                 |
| `mp_hub_display_off`         | hub display off                      | ปิดจอไฟของฮับ                    |
| `mp_hub_beep`                | beep … Hz for … ms                   | บี๊บ … Hz นาน … ms               |
| `mp_motor_angle`             | … angle (°)                          | … มุม (°)                       |
| `mp_motor_speed`             | … speed (°/s)                        | … ความเร็ว (°/s)                |
| `mp_color_sees`              | … sees …                             | … เห็น …                        |
|                              | red                                  | สีแดง                           |
|                              | yellow                               | สีเหลือง                         |
|                              | green                                | สีเขียว                          |
|                              | blue                                 | สีน้ำเงิน                         |
|                              | white                                | สีขาว                           |
|                              | no colour                            | ไม่มีสี                           |
| `mp_color_reflection`        | … reflection (%)                     | … ค่าแสงสะท้อน (%)               |
| `mp_color_ambient`           | … ambient light (%)                  | … แสงรอบตัว (%)                 |
| `mp_ultrasonic_distance`     | … distance (mm)                      | … ระยะ (mm)                    |
| `mp_force_force`             | … force (N)                          | … แรงกด (N)                    |
| `mp_force_pressed`           | … is pressed                         | … ถูกกด                         |
| `mp_force_touched`           | … is touched                         | … ถูกแตะ                        |
| `mp_hub_button`              | hub … button is pressed              | ปุ่ม … ของฮับถูกกด                 |
|                              | left                                 | ซ้าย                            |
|                              | right                                | ขวา                            |
| `mp_hub_tilt`                | hub tilt … (°)                       | ฮับเอียง … (°)                   |
|                              | pitch                                | หน้า-หลัง                        |
|                              | roll                                 | ซ้าย-ขวา                        |
| `mp_timer`                   | timer (ms)                           | ตัวจับเวลา (ms)                  |
| `mp_timer_reset`             | reset timer                          | เริ่มจับเวลาใหม่                   |
| `mp_wait`                    | wait … ms                            | รอ … ms                        |
| `mp_wait_until`              | wait until …                         | รอจนกว่า …                      |
| `mp_forever`                 | repeat forever … …                   | ทำซ้ำตลอดไป … …                 |
| `mp_stop_program`            | stop the program                     | หยุดโปรแกรม                     |
| `mp_print`                   | print …                              | พิมพ์ …                          |
| `mp_plot`                    | plot … = …                           | วาดกราฟ … = …                  |

## Blocks built in code

| Block              | English                                                                    | Thai                                                      |
| ------------------ | -------------------------------------------------------------------------- | --------------------------------------------------------- |
| `mp_at_once`       | at the same time, (wait for all / until the first one finishes) do … and … | ทำพร้อมกัน, (รอให้ทุกช่องเสร็จ / จนกว่าจะมีช่องหนึ่งเสร็จ) ทำ … และ … |
| `mp_switch`        | switch on … case … do … otherwise                                          | เลือกตาม … กรณี … ทำ … กรณีอื่น                                |
| `mp_func_define`   | define … with …                                                            | สร้างบล็อก … รับค่า …                                         |
| `mp_shared_set`    | set shared … to …                                                          | ตั้งตัวแปรร่วม … เป็น …                                        |
| `mp_shared_change` | change shared … by …                                                       | เปลี่ยนตัวแปรร่วม … ทีละ …                                     |
| ⊕ on a motor block | and                                                                        | และ                                                       |

## Blockly's own blocks

From Blockly's own Thai, with MatPilot's words where they differ (the `blockly` part of the file).

| English                       | Thai                             |
| ----------------------------- | -------------------------------- |
| if … do … else if … else      | ถ้า … ทำ … ไม่อย่างนั้น ถ้า … ไม่อย่างนั้น |
| repeat … times                | ทำซ้ำ … ครั้ง                       |
| repeat while / repeat until   | ทำซ้ำขณะที่ / ทำซ้ำจนกว่า             |
| break out of loop             | ออกจากลูป                         |
| and / or / not                | และ / หรือ / ไม่                   |
| true / false                  | จริง / เท็จ                        |
| random integer from … to …    | สุ่มเลขจาก … ถึง …                  |
| round / round up / round down | ปัดเศษ / ปัดขึ้น / ปัดลง              |
| remainder of … ÷ …            | เศษของ … ÷ …                     |
| create text with              | ต่อข้อความ                         |
| set … to …                    | ตั้ง … เป็น …                       |
| change … by …                 | เปลี่ยน … ทีละ …                    |
| Undo / Redo                   | เลิกทำ / ทำอีกครั้ง                  |

A new variable is still called `item`, as in English, so the program is the same in both.

**Redo is ทำอีกครั้ง**, everywhere (Blockly's menu, the Undo and Redo buttons beside the blocks,
the Docs): ทำซ้ำ is the repeat block's word, as in the Thai Scratch that children may know.
