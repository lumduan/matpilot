'use client';

import { PageLink as Link } from '@/components/PageLink';
import { Say } from '@/components/Say';
import { useHoverSound } from '@/hooks/useHoverSound';
import { useMovesInView } from '@/hooks/useMovesInView';
import type { WordKey } from '@/lib/i18n/words';
import { HOME_PICTURES } from './pictures';

/**
 * The home page's five big cards, one for each page (the maintainer's ask of 2026-12-29: a child
 * looks at pictures, not at a page of words). A picture, one word and one short line; the whole
 * card is the link. Learn is first and widest: it needs no robot. The top bar keeps the same
 * pages in words, each with its card's colour and a little picture (../PageIcon.tsx). The mouse
 * coming onto a card ticks softly.
 */
const CARDS: readonly {
  readonly id: keyof typeof HOME_PICTURES;
  readonly href: string;
  readonly word: WordKey;
  readonly line: WordKey;
}[] = [
  { id: 'learn', href: '/learn', word: 'nav.learn', line: 'home.card.learn' },
  { id: 'blocks', href: '/blocks', word: 'nav.blocks', line: 'home.card.blocks' },
  { id: 'robots', href: '/robot', word: 'nav.robots', line: 'home.card.robots' },
  { id: 'mats', href: '/mats', word: 'nav.mats', line: 'home.card.mats' },
  { id: 'docs', href: '/docs', word: 'nav.docs', line: 'home.card.docs' },
];

export function HomeCards() {
  return (
    <ul className="picture-cards" data-testid="home-cards">
      {CARDS.map((card) => (
        <HomeCard key={card.id} {...card} />
      ))}
    </ul>
  );
}

function HomeCard({ id, href, word, line }: (typeof CARDS)[number]) {
  const [ref, moving] = useMovesInView();
  const onPointerEnter = useHoverSound();
  const Picture = HOME_PICTURES[id];
  return (
    <li className={`picture-card-${id}`} onPointerEnter={onPointerEnter}>
      <Link
        ref={ref}
        href={href}
        className="picture-card"
        data-testid={`home-card-${id}`}
        data-moving={moving || undefined}
      >
        <span className="picture-card-picture" aria-hidden="true">
          <Picture />
        </span>
        <span className="picture-card-word">
          <Say k={word} />
          {id === 'learn' && (
            <>
              {' '}
              <span className="picture-card-first">
                <Say k="home.card.first" />
              </span>
            </>
          )}
        </span>{' '}
        <span className="picture-card-line">
          <Say k={line} />
        </span>
      </Link>
    </li>
  );
}
