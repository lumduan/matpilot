import { move, turn } from '@/lib/paper/cards';
import { GAMES } from '@/lib/paper/games';
import { MiniProgram } from './cards';
import { FloorMap } from './FloorMap';
import { Scissors } from './glyphs';

/** The card's picture on the Teaching page (ADR 0053): a floor, three cards and scissors. */
export function OnPaperPicture() {
  return (
    <svg viewBox="0 0 104 50" preserveAspectRatio="xMidYMid slice" focusable="false">
      <rect width="104" height="50" fill="#e9f0e4" />
      <g transform="rotate(-4 30 25)">
        <FloorMap floor={GAMES.robot.puzzles[0].floor} x={6} y={6} size={9.5} />
      </g>
      <g transform="translate(64 9) rotate(5)">
        <MiniProgram cards={[move(2), turn('left'), move(2)]} x={0} y={0} />
      </g>
      <Scissors x={86} y={29} size={15} />
    </svg>
  );
}
