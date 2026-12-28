/**
 * The site's Thai words that name a block or a category of blocks outside a quote, as they read
 * while the blocks are English (ADR 0029, D5 step 3 as amended on 2026-12-14; ./block-words.ts).
 * Every other Thai text needs nothing here: its quoted blocks are put in English by
 * ./block-quotes.ts. ./words.test.ts keeps each one's `{slots}` equal to ./th.ts's.
 *
 * When one of these keys' Thai changes in ./th.ts, change it here too.
 */
import type { WordKey } from './en';

export const TH_WITH_ENGLISH_BLOCKS: Readonly<Partial<Record<WordKey, string>>> = {
  'blocks.addedNewOwn':
    'เพิ่ม {blocks} ในบล็อกของเราเองอันใหม่ “{name}” ในแท็บ {tab} แล้ว ใช้ใน main ได้ที่ Functions › {name}',
  'blocks.pad.stale':
    'เชื่อมต่อแล้ว แต่โปรแกรมไม่ได้อ่านค่าจากจอย ให้วางบล็อกในหมวด Controller ไว้ใน “repeat forever”',
  'blocks.pad.endedUnread':
    'จอยเชื่อมต่อแล้ว แต่โปรแกรมจบไปโดยไม่ได้อ่านค่าจากจอย บล็อกในหมวด Controller อยู่ใน “repeat forever” และต่ออยู่ใต้ “use the controller” หรือเปล่า? บล็อกสีจางคือบล็อกที่ไม่ได้ต่อ จึงไม่ทำงาน',
  'hub.plot.emptyBlocks': 'ยังไม่มีอะไรให้วาดกราฟ ใส่บล็อก “plot” (หมวด Sensors) ในโปรแกรม แล้วกด Run',
  'tabs.noFunctions': 'แท็บ “{tab}” ยังไม่มีฟังก์ชัน จึงยังไม่มีไฟล์ Python เพิ่มบล็อก “define” จากหมวด Functions',
};
