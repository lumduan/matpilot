'use client';

import Image from 'next/image';
import { PageLink as Link } from '@/components/PageLink';
import { useWords } from '@/hooks/useLocale';
import { cardCount, rowsOfAll, type PaperCard } from '@/lib/paper/cards';
import { GAMES, GAME_IDS, type GameId } from '@/lib/paper/games';
import { MINI_ROW, MiniProgram } from './cards';
import { FRAME_HEIGHT, FRAME_WIDTH, frameOf } from './frames';

/** Room round a program's own edges. */
const EDGE = 1;

function Answer({ program }: { readonly program: readonly PaperCard[] }) {
  const words = useWords();
  const height = rowsOfAll(program) * MINI_ROW + 2 * EDGE;
  return (
    <figure>
      <svg
        viewBox={`${-EDGE} ${-EDGE} 27 ${height}`}
        width={27 * 4}
        height={height * 4}
        aria-hidden="true"
        focusable="false"
      >
        <MiniProgram cards={program} x={0} y={0} />
      </svg>
      <figcaption>{words('paper.answer.cards', { count: cardCount(program) })}</figcaption>
    </figure>
  );
}

function Game({ id }: { readonly id: GameId }) {
  const words = useWords();
  const { puzzles, minutes } = GAMES[id];
  return (
    <li className="paper-game" data-testid={`paper-game-${id}`}>
      <h3 id={`game-${id}`}>
        {words(`paper.game.${id}`)} <span>{words('paper.minutes', { minutes })}</span>
      </h3>
      <ol className="paper-frames">
        {([1, 2, 3] as const).map((step) => (
          <li key={step}>
            <svg
              viewBox={`0 0 ${FRAME_WIDTH} ${FRAME_HEIGHT}`}
              aria-hidden="true"
              focusable="false"
            >
              {frameOf(id, step - 1)}
            </svg>
            <span>{words(`paper.game.${id}.${step}`)}</span>
          </li>
        ))}
      </ol>
      <div className="paper-after">
        <div>
          <p>{words(`paper.game.${id}.then`)}</p>
          <details>
            <summary>{words('paper.answer')}</summary>
            <div className="paper-answers">
              {puzzles.flatMap(({ answer, shorter, twin }) => [
                <Answer key={twin.id} program={answer} />,
                ...(shorter ? [<Answer key={`${twin.id} shorter`} program={shorter} />] : []),
              ])}
            </div>
          </details>
        </div>
        <div>
          <p id={`twin-${id}`}>{words('paper.twin')}</p>
          <ul aria-labelledby={`twin-${id}`} className="paper-twins">
            {puzzles.map(({ twin }) => (
              <li key={twin.id}>
                <Link href={`/learn/${twin.id}`} data-testid={`paper-twin-${twin.id}`}>
                  <Image
                    src={`/learn-thumbs/${twin.id}.webp`}
                    alt=""
                    width={400}
                    height={250}
                    unoptimized
                  />
                  <span>{words('paper.twin.level', { number: twin.number })}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </li>
  );
}

/** How each game is played, in three pictures (/docs/on-paper, ADR 0053), and its twin in Learn. */
export function PaperGames() {
  return (
    <ol className="paper-games">
      {GAME_IDS.map((id) => (
        <Game key={id} id={id} />
      ))}
    </ol>
  );
}
