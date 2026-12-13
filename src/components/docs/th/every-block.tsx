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
import { DocsNext } from '../DocsNav';
import { EVERY_BLOCK_TH, alikeKey } from './every-block-texts';

const ENTRIES = referenceEntries();

/** The blocks' own words in Thai (ADR 0029, step 3): src/lib/blocks/texts/th.json. */
const BLOCKS_TH = TH_BLOCKS as BlockTexts;

/** A block's words as it shows them in Thai. */
const wordsTh = (block: BlockReference) => BLOCKS_TH.reference[entryId(block)] ?? block.words;

/** A category's name as the toolbox shows it in Thai: "ขั้นสูง › ลำดับการทำงาน". */
const categoryTh = (name: string) =>
  name
    .split(' › ')
    .map((part) => translateWith(BLOCKS_TH, part))
    .join(' › ');

/** The first entry of a block type, for links. */
const entryOf = (type: string) => ENTRIES.find((entry) => entry.block.type === type)!;

function Entry({ block, colour }: { readonly block: BlockReference; readonly colour: string }) {
  const synonyms = [...(BLOCKS_TH.search[block.type] ?? []), ...(BLOCK_SYNONYMS[block.type] ?? [])];
  const thai = EVERY_BLOCK_TH.blocks[entryId(block)];
  return (
    <article className="doc-block">
      <h3 id={entryId(block)}>
        <BlockChip words={wordsTh(block)} shape={block.shape} colour={block.colour ?? colour} />
      </h3>
      <dl>
        <dt>ทำอะไร</dt>
        <dd>{thai?.what ?? block.what}</dd>
        <dt>ใช้เมื่อ</dt>
        <dd>{thai?.when ?? block.when}</dd>
        {block.alike && (
          <>
            <dt>เทียบกับ</dt>
            <dd>{thai?.alike ?? block.alike}</dd>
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
            <dd>{block.alsoIn.map(categoryTh).join(', ')}</dd>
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
 * the Thai search words are the blocks' own (step 3, src/lib/blocks/texts/th.json); the Python and
 * the English search words stay as they are. What each block does is ./every-block.json, by
 * ./every-block-texts.ts.
 */
export default function EveryBlockDocsTh() {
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
            {categoryTh(category.name)}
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
                <h3 id={`alike-${index + 1}`}>{thai?.question ?? pair.question}</h3>
                <p>{thai?.answer ?? pair.answer}</p>
                <p className="doc-alike-blocks">
                  {pair.types.map((type) => {
                    const { category, block } = entryOf(type);
                    return (
                      <a key={type} href={`#${entryId(block)}`}>
                        <BlockChip
                          words={wordsTh(block)}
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
            {categoryTh(category.name)}
          </h2>
          <p>{EVERY_BLOCK_TH.categories[category.id]?.about ?? category.about}</p>
          <div className="doc-blocks">
            {category.blocks.map((block) => (
              <Entry key={entryId(block)} block={block} colour={category.colour} />
            ))}
          </div>
        </section>
      ))}
      <DocsNext from="/docs/every-block" />
    </>
  );
}
