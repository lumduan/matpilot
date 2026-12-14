// from: src/app/(site)/docs/every-block/page.tsx d77f18531bfe

import Link from 'next/link';
import {
  ALIKE,
  REFERENCE,
  entryId,
  referenceEntries,
  type BlockReference,
} from '@/lib/blocks/reference';
import { translateWith, type BlockTexts } from '@/lib/blocks/language';
import TH_BLOCKS from '@/lib/blocks/texts/th.json';
import { BLOCK_SYNONYMS } from '@/lib/blocks/words';
import { BlockChip } from '../BlockChip';
import { useBlocksTranslated } from '../BlockQuotes';
import { DocsNext } from '../DocsNav';
import { EVERY_BLOCK_TH, alikeKey, thaiText } from './every-block-texts';

const ENTRIES = referenceEntries();

/** The blocks' own words in Thai (ADR 0029, step 3): src/lib/blocks/texts/th.json. */
const BLOCKS_TH = TH_BLOCKS as BlockTexts;

/** A block's words as it shows them: in Thai once translated, else in English. */
const wordsOf = (block: BlockReference, translated: boolean) =>
  (translated ? BLOCKS_TH.reference[entryId(block)] : undefined) ?? block.words;

/** A category's name as the toolbox shows it: in Thai once translated ("ขั้นสูง › ลำดับการทำงาน"). */
const categoryOf = (name: string, translated: boolean) =>
  translated
    ? name
        .split(' › ')
        .map((part) => translateWith(BLOCKS_TH, part))
        .join(' › ')
    : name;

/** The first entry of a block type, for links. */
const entryOf = (type: string) => ENTRIES.find((entry) => entry.block.type === type)!;

function Entry({
  block,
  colour,
  translated,
}: {
  readonly block: BlockReference;
  readonly colour: string;
  readonly translated: boolean;
}) {
  const synonyms = [
    ...((translated ? BLOCKS_TH.search[block.type] : undefined) ?? []),
    ...(BLOCK_SYNONYMS[block.type] ?? []),
  ];
  const thai = EVERY_BLOCK_TH.blocks[entryId(block)];
  return (
    <article className="doc-block">
      <h3 id={entryId(block)}>
        <BlockChip
          words={wordsOf(block, translated)}
          shape={block.shape}
          colour={block.colour ?? colour}
        />
      </h3>
      <dl>
        <dt>ทำอะไร</dt>
        <dd>{thaiText(thai, 'what', translated) ?? block.what}</dd>
        <dt>ใช้เมื่อ</dt>
        <dd>{thaiText(thai, 'when', translated) ?? block.when}</dd>
        {block.alike && (
          <>
            <dt>เทียบกับ</dt>
            <dd>{thaiText(thai, 'alike', translated) ?? block.alike}</dd>
          </>
        )}
        <dt>Python</dt>
        <dd>
          <pre className="doc-python">
            <code>{block.python}</code>
          </pre>
        </dd>
        {block.alsoIn && (
          <>
            <dt>มีในหมวดอื่นด้วย</dt>
            <dd>{block.alsoIn.map((name) => categoryOf(name, translated)).join(', ')}</dd>
          </>
        )}
        {synonyms.length > 0 && (
          <>
            <dt>คำที่ใช้ค้นหา</dt>
            <dd>{synonyms.join(', ')}</dd>
          </>
        )}
      </dl>
    </article>
  );
}

/**
 * Every block (/docs/every-block) in Thai (ADR 0029). The blocks' words, the categories' names and
 * the search words are as the blocks read (../BlockQuotes.tsx): English until the blocks are
 * translated, then the blocks' own Thai and its search words beside the English ones (step 3,
 * src/lib/blocks/texts/th.json). The Python stays as it is. What each block does is
 * ./every-block.json, by ./every-block-texts.ts, whose `thaiText` names the blocks in it the same
 * way.
 */
export default function EveryBlockDocsTh() {
  const translated = useBlocksTranslated();
  return (
    <>
      <h1>บล็อกทุกตัว</h1>
      <p className="home-lead">
        บล็อกแต่ละตัวทำอะไร ใช้ตอนไหน และได้ Python แบบไหน ถ้าอยากหาบล็อกเร็ว ๆ ให้พิมพ์ใน{' '}
        <strong>ค้นหาในคู่มือ</strong> หรือในช่องค้นหาของหน้า<Link href="/docs/blocks">บล็อก</Link>
      </p>

      <nav className="doc-categories" aria-label="หมวดบล็อก">
        <a href="#alike">บล็อกที่คล้ายกัน</a>
        {REFERENCE.map((category) => (
          <a key={category.id} href={`#cat-${category.id}`}>
            <span className="doc-cat-dot" style={{ background: category.colour }} />
            {categoryOf(category.name, translated)}
          </a>
        ))}
      </nav>

      <section className="doc-section" aria-labelledby="alike">
        <h2 id="alike">บล็อกที่หน้าตาคล้ายกัน</h2>
        <div className="doc-alike-list">
          {ALIKE.map((pair, index) => {
            const thai = EVERY_BLOCK_TH.alike[alikeKey(index)];
            return (
              <div className="doc-alike" key={pair.question}>
                <h3 id={`alike-${index + 1}`}>
                  {thaiText(thai, 'question', translated) ?? pair.question}
                </h3>
                <p>{thaiText(thai, 'answer', translated) ?? pair.answer}</p>
                <p className="doc-alike-blocks">
                  {pair.types.map((type) => {
                    const { category, block } = entryOf(type);
                    return (
                      <a key={type} href={`#${entryId(block)}`}>
                        <BlockChip
                          words={wordsOf(block, translated)}
                          shape={block.shape}
                          colour={block.colour ?? category.colour}
                        />
                      </a>
                    );
                  })}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {REFERENCE.map((category) => (
        <section key={category.id} className="doc-section" aria-labelledby={`cat-${category.id}`}>
          <h2 id={`cat-${category.id}`}>
            <span className="doc-cat-dot" style={{ background: category.colour }} />
            {categoryOf(category.name, translated)}
          </h2>
          <p>
            {thaiText(EVERY_BLOCK_TH.categories[category.id], 'about', translated) ??
              category.about}
          </p>
          <div className="doc-blocks">
            {category.blocks.map((block) => (
              <Entry
                key={entryId(block)}
                block={block}
                colour={category.colour}
                translated={translated}
              />
            ))}
          </div>
        </section>
      ))}
      <DocsNext from="/docs/every-block" />
    </>
  );
}
