'use client';

// from: src/app/(site)/docs/page.tsx 3377dbc8f891

import { PageLink as Link } from '@/components/PageLink';
import type { ReactNode } from 'react';
import { useWords } from '@/hooks/useLocale';
import { DocsNext } from '../DocsNav';
import { DOC_PAGES, pageAboutKey, pageTitleKey, type DocHref } from '../pages';
import { Shot } from '../Shot';
import {
  BlocksIcon,
  BookIcon,
  GrownUpIcon,
  HeartIcon,
  HubIcon,
  LineUpIcon,
  ListIcon,
  LockIcon,
  MatIcon,
  PeopleIcon,
  PlayIcon,
  RobotIcon,
} from '../icons';

/** Each page's picture on the cards, by its address. */
const ICONS: Readonly<Record<DocHref, ReactNode>> = {
  '/docs': null, // This page itself: no card.
  '/docs/get-started': <HubIcon />,
  '/docs/learn': <PlayIcon />,
  '/docs/blocks': <BlocksIcon />,
  '/docs/every-block': <ListIcon />,
  '/docs/robots': <RobotIcon />,
  '/docs/mats': <MatIcon />,
  '/docs/lines-and-walls': <LineUpIcon />,
  '/docs/teaching': <BookIcon />,
  '/docs/teaching/units': <PeopleIcon />,
  '/docs/grown-ups': <GrownUpIcon />,
  '/docs/privacy': <LockIcon />,
  '/docs/credits': <HeartIcon />,
};

/** The Docs' first page (/docs) in Thai (ADR 0029). */
export default function DocsHomeTh() {
  const words = useWords();
  return (
    <>
      <h1>คู่มือ MatPilot</h1>
      <p className="home-lead">
        วิธีใช้ทุกหน้า พร้อมภาพ ถ้าฮับของคุณยังไม่เคยใช้กับ MatPilot ให้เริ่มที่{' '}
        <Link href="/docs/get-started">เริ่มต้นใช้งาน</Link>
      </p>
      <ul className="home-cards home-cards-links">
        {DOC_PAGES.slice(1).map((page) => (
          <li key={page.href}>
            {ICONS[page.href]}
            <h2>
              <Link href={page.href}>{words(pageTitleKey(page))}</Link>
            </h2>
            <p>{words(pageAboutKey(page))}</p>
          </li>
        ))}
      </ul>
      <Shot
        name="blocks-page"
        alt="หน้าบล็อก: หมวดบล็อกอยู่ทางซ้าย บล็อกอยู่ตรงกลาง และ Python อยู่ทางขวา"
        caption="หน้าบล็อก ที่ที่คุณต่อบล็อกเป็นโปรแกรม"
      />
      <p>
        MatPilot มีภาษาอังกฤษ ภาษาสเปน และภาษาไทย: ปุ่มภาษาที่ปลายขวาของแถบด้านบนใช้เปลี่ยนภาษา
        และเบราว์เซอร์นี้จะจำภาษาที่คุณเลือกไว้ ถ้าเบราว์เซอร์ตั้งเป็นภาษาสเปน จะเริ่มเป็นภาษาสเปนเอง
        และถ้าคอมพิวเตอร์ตั้งเวลาเป็นเวลาประเทศไทย จะเริ่มเป็นภาษาไทย ตอนนี้ทั้งเว็บเป็นภาษาไทยแล้ว
        ส่วนภาษาสเปนยังขาดแค่คู่มือนี้กับวิดีโอ ซึ่งยังเป็นภาษาอังกฤษ คำบนบล็อกจะเริ่มเป็นภาษาอังกฤษเหมือนเดิม: ปุ่ม{' '}
        <strong>แปลเป็นไทย</strong> หรือ <strong lang="es">Traducir al español</strong> ข้างบล็อก
        จะแสดงคำบนบล็อกเป็นภาษานั้นด้วย โปรแกรมก็เป็นโปรแกรมเดิมไม่ว่าจะเปิดเป็นภาษาไหน
      </p>
      <p>
        ปุ่มกลมข้างลำโพงบนแถบด้านบนใช้เลือกให้ MatPilot สว่างหรือมืด ตัวเลือกแรกคืออัตโนมัติ
        ซึ่งจะสว่างหรือมืดตามที่ตั้งไว้ในคอมพิวเตอร์ แท็บเล็ต หรือโทรศัพท์ของคุณ และเบราว์เซอร์นี้จะจำตัวเลือกของคุณไว้
        ในเมนูเดียวกันมี <strong>ชื่อสี</strong> ซึ่งเขียนชื่อสีไว้บนสนามของด่านและบนบล็อก สำหรับคนที่แยกบางสีไม่ออก
      </p>
      <DocsNext from="/docs" />
    </>
  );
}
