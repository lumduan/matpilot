'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { ButtonPicture, tonedClass } from '@/components/ButtonPicture';
import { PageLink as Link } from '@/components/PageLink';
import { UnitPicture } from '@/components/learn/UnitPicture';
import { useWords } from '@/hooks/useLocale';
import type { WordKey } from '@/lib/i18n/words';
import { UNITS, type UnitCard } from '@/lib/learn/cards';
import { sheetFacts } from '@/lib/learn/unit-sheets';
import {
  BulbIcon,
  CarefulIcon,
  ChatIcon,
  ClockIcon,
  GlobeIcon,
  PeopleIcon,
  QuestionIcon,
} from './icons';

/** A unit's sheet in words, in one language: ./unit-sheets.json, and ./th/unit-sheets.json. */
export interface SheetWords {
  /** Two minutes without a computer. */
  readonly play: string;
  /** What to ask before Run, and when it went wrong: questions, never the answer. */
  readonly before: string;
  readonly wrong: string;
  /** What is easy to get wrong in this unit, as its levels show it. */
  readonly slip: string;
  /** Where the idea is used today, with its real name. */
  readonly today: string;
}

/** One thing the sheet says: a picture, what it is, and its line or two. */
function Row({
  icon,
  label,
  children,
}: {
  readonly icon: ReactNode;
  readonly label: string;
  readonly children: ReactNode;
}) {
  return (
    <div className="unit-sheet-row">
      <dt>
        {icon} <span>{label}</span>
      </dt>
      <dd>{children}</dd>
    </div>
  );
}

function Sheet({
  unit,
  text,
  leftOut,
  onPrint,
}: {
  readonly unit: UnitCard;
  readonly text: SheetWords;
  /** Not on the paper: another unit's sheet is being printed. */
  readonly leftOut: boolean;
  readonly onPrint: () => void;
}) {
  const words = useWords();
  const facts = sheetFacts(unit);
  const list = (numbers: readonly string[]) => numbers.join(', ');
  const time = unit.optional
    ? words('sheet.time.optional')
    : words(facts.later.length ? 'sheet.time.later' : 'sheet.time.bonus', {
        bonus: list(facts.bonus),
        later: list(facts.later),
      });
  const size = [
    words('learn.levels', { n: facts.levels }),
    !unit.optional && facts.robot.length && words('sheet.robot', { level: list(facts.robot) }),
    facts.clip && words('sheet.clip', { time: facts.clip }),
  ].filter(Boolean);
  return (
    <section
      className={leftOut ? 'unit-sheet unit-sheet-left-out' : 'unit-sheet'}
      aria-labelledby={`unit-${unit.id}`}
      data-testid={`sheet-${unit.id}`}
    >
      <header className="unit-sheet-head">
        <UnitPicture of={unit.id} />
        <div>
          <h2 id={`unit-${unit.id}`}>
            <span>{unit.number}</span> {words(`unit.${unit.id}.title` as WordKey)}
          </h2>
          <p className="unit-sheet-size">{size.join(' · ')}</p>
        </div>
        <p className="unit-sheet-actions">
          <Link className="button" href={`/learn#unit-${unit.id}`}>
            {words('sheet.open')}
          </Link>
          <button
            type="button"
            className={`button ${tonedClass('print')}`}
            onClick={onPrint}
            aria-label={words('sheet.printOne', { n: unit.number })}
            data-testid={`print-${unit.id}`}
          >
            <ButtonPicture name="print" /> {words('sheet.print')}
          </button>
        </p>
      </header>
      <dl>
        <Row icon={<BulbIcon />} label={words('sheet.idea')}>
          {words(`askAi.idea.${unit.id}` as WordKey)}
        </Row>
        <Row icon={<PeopleIcon />} label={words('sheet.play')}>
          {text.play}
        </Row>
        <Row icon={<QuestionIcon />} label={words('sheet.before')}>
          {text.before}
        </Row>
        <Row icon={<ChatIcon />} label={words('sheet.wrong')}>
          {text.wrong}
        </Row>
        <Row icon={<CarefulIcon />} label={words('sheet.slip')}>
          {text.slip}{' '}
          <span className="unit-sheet-levels">
            (
            {facts.slip.map((level, index) => (
              <span key={level.id}>
                {index > 0 && ', '}
                <Link href={`/learn/${level.id}`}>{level.number}</Link>
              </span>
            ))}
            )
          </span>
        </Row>
        <Row icon={<GlobeIcon />} label={words('sheet.today')}>
          {text.today}
        </Row>
        <Row icon={<ClockIcon />} label={words('sheet.time')}>
          {time}
        </Row>
      </dl>
    </section>
  );
}

/**
 * A sheet for the teacher of each unit (ADR 0058): on the screen one under the other, on paper each
 * on a page of its own, all of them or one. It holds no words of its own but the labels: each
 * language's page gives the sheets', and the numbers come from the course.
 */
export function UnitSheets({ texts }: { readonly texts: Readonly<Record<string, SheetWords>> }) {
  const words = useWords();
  const here = useRef<HTMLDivElement>(null);
  const [only, setOnly] = useState<string | null>(null);
  // True from a press of one of the buttons here until the browser begins to print.
  const asked = useRef(false);

  useEffect(() => {
    // The Docs search draws the page in the reader's language away from the screen (./OwnSearch.tsx): not that one.
    if (!here.current?.isConnected) return;
    // What the paper leaves out: the bars, the menu and the page's own words (globals.css).
    document.body.classList.add('unit-sheets-shown');
    // The browser's own Print, after one sheet was printed here, prints them all again.
    const begins = () => {
      if (!asked.current) flushSync(() => setOnly(null));
      asked.current = false;
    };
    window.addEventListener('beforeprint', begins);
    return () => {
      window.removeEventListener('beforeprint', begins);
      document.body.classList.remove('unit-sheets-shown');
    };
  }, []);

  const print = (unit: string | null) => {
    flushSync(() => setOnly(unit));
    asked.current = true;
    window.print();
  };
  const sheets = UNITS.filter((unit) => texts[unit.id]);

  return (
    <div className="unit-sheets" ref={here}>
      <nav className="unit-sheets-index" aria-label={words('sheet.units')}>
        {sheets.map((unit) => (
          <a key={unit.id} href={`#unit-${unit.id}`}>
            <UnitPicture of={unit.id} />
            <span>
              <strong>{unit.number}</strong> {words(`unit.${unit.id}.title` as WordKey)}
            </span>
          </a>
        ))}
      </nav>
      <p className="unit-sheets-all">
        <button
          type="button"
          className={`button ${tonedClass('print')}`}
          onClick={() => print(null)}
          data-testid="print-all"
        >
          <ButtonPicture name="print" /> {words('sheet.printAll', { n: sheets.length })}
        </button>
      </p>
      {sheets.map((unit) => (
        <Sheet
          key={unit.id}
          unit={unit}
          text={texts[unit.id]!}
          leftOut={only !== null && only !== unit.id}
          onPrint={() => print(unit.id)}
        />
      ))}
    </div>
  );
}
