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
import ES_BLOCKS from '@/lib/blocks/texts/es.json';
import { BLOCK_SYNONYMS } from '@/lib/blocks/words';
import { BlockChip } from '../BlockChip';
import { useBlocksTranslated } from '../BlockQuotes';
import { DocsNext } from '../DocsNav';
import { alikeKey, textAsBlocksShown, type EntryText, type TextField } from '../every-block-words';
import { EVERY_BLOCK_ES } from './every-block-texts';

const ENTRIES = referenceEntries();

/** The blocks' own words in Spanish (ADR 0061): src/lib/blocks/texts/es.json. */
const BLOCKS_ES = ES_BLOCKS as BlockTexts;

/** An entry's Spanish, naming the blocks as they are shown. */
const spanishText = (entry: EntryText | undefined, field: TextField, translated: boolean) =>
  textAsBlocksShown('es', entry, field, translated);

/** A block's words as it shows them: in Spanish once translated, else in English. */
const wordsOf = (block: BlockReference, translated: boolean) =>
  (translated ? BLOCKS_ES.reference[entryId(block)] : undefined) ?? block.words;

/** A category's name as the toolbox shows it: in Spanish once translated ("Avanzado › Flujo"). */
const categoryOf = (name: string, translated: boolean) =>
  translated
    ? name
        .split(' › ')
        .map((part) => translateWith(BLOCKS_ES, part))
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
    ...((translated ? BLOCKS_ES.search[block.type] : undefined) ?? []),
    ...(BLOCK_SYNONYMS[block.type] ?? []),
  ];
  const spanish = EVERY_BLOCK_ES.blocks[entryId(block)];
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
        <dt>Qué hace</dt>
        <dd>{spanishText(spanish, 'what', translated) ?? block.what}</dd>
        <dt>Cuándo usarlo</dt>
        <dd>{spanishText(spanish, 'when', translated) ?? block.when}</dd>
        {block.alike && (
          <>
            <dt>Compáralo con</dt>
            <dd>{spanishText(spanish, 'alike', translated) ?? block.alike}</dd>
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
            <dt>También está en</dt>
            <dd>{block.alsoIn.map((name) => categoryOf(name, translated)).join(', ')}</dd>
          </>
        )}
        {synonyms.length > 0 && (
          <>
            <dt>Palabras para buscarlo</dt>
            <dd>{synonyms.join(', ')}</dd>
          </>
        )}
      </dl>
    </article>
  );
}

/**
 * Every block (/docs/every-block) in Spanish (ADR 0061). The blocks' words, the categories' names
 * and the search words are as the blocks read (../BlockQuotes.tsx): English until the blocks are
 * translated, then the blocks' own Spanish and its search words beside the English ones
 * (src/lib/blocks/texts/es.json). The Python stays as it is. What each block does is
 * ./every-block.json, by ./every-block-texts.ts.
 */
export default function EveryBlockDocsEs() {
  const translated = useBlocksTranslated();
  return (
    <>
      <h1>Todos los bloques</h1>
      <p className="home-lead">
        Qué hace cada bloque, cuándo usarlo y el Python que crea. Para encontrar uno rápido, escribe
        en <strong>Buscar en la Guía</strong>, o en el cuadro de búsqueda de la página{' '}
        <Link href="/docs/blocks">Bloques</Link>.
      </p>

      <nav className="doc-categories" aria-label="Categorías de bloques">
        <a href="#alike">Bloques parecidos</a>
        {REFERENCE.map((category) => (
          <a key={category.id} href={`#cat-${category.id}`}>
            <span className="doc-cat-dot" style={{ background: category.colour }} />
            {categoryOf(category.name, translated)}
          </a>
        ))}
      </nav>

      <section className="doc-section" aria-labelledby="alike">
        <h2 id="alike">Bloques que se parecen</h2>
        <div className="doc-alike-list">
          {ALIKE.map((pair, index) => {
            const spanish = EVERY_BLOCK_ES.alike[alikeKey(index)];
            return (
              <div className="doc-alike" key={pair.question}>
                <h3 id={`alike-${index + 1}`}>
                  {spanishText(spanish, 'question', translated) ?? pair.question}
                </h3>
                <p>{spanishText(spanish, 'answer', translated) ?? pair.answer}</p>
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
            {spanishText(EVERY_BLOCK_ES.categories[category.id], 'about', translated) ??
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
