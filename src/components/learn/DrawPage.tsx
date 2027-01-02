'use client';

import { useMemo } from 'react';
import { Icon } from '@/components/Icon';
import { chooseInk, chooseShape, useDrawing } from '@/hooks/useDrawing';
import { MoreLevelTexts } from '@/hooks/useLevelTexts';
import { useWords } from '@/hooks/useLocale';
import { DRAW_LEVEL, SHAPES, type ShapeId } from '@/lib/learn/draw';
import { INKS, inkAt, type Ink } from '@/lib/learn/drawn-line';
import { Drawing } from './Drawing';
import { DrawnShape } from './DrawnShape';
import { LevelPlayer } from './LevelPlayer';

/**
 * Draw with the robot (ADR 0059): a page to play on, on the course's level page. The robot leaves a
 * line where it drives; nothing is asked, so there is no goal, no star and no hint. In their places:
 * pictures to try, whose dots a press puts on the mat, the line's colours, and the drawing to keep.
 */
export function DrawPage() {
  const words = useWords();
  const texts = useMemo(
    () => ({
      [DRAW_LEVEL.id]: {
        from: '',
        title: words('draw.name'),
        story: words('draw.story'),
        goal: '',
        hints: [],
      },
    }),
    [words],
  );
  const back = { href: '/learn', label: words('level.allLevels') };
  return (
    <MoreLevelTexts value={texts}>
      <LevelPlayer
        level={DRAW_LEVEL}
        place={{ line: words('draw.play'), number: null, next: back, back }}
        free={{
          brief: <Shapes />,
          tools: <Inks />,
          done: (result, said, film) => <Drawing result={result} said={said} film={film} />,
        }}
        footer={
          <section className="draw-grown-ups" aria-labelledby="draw-grown-ups">
            <h2 id="draw-grown-ups">{words('learn.grownUps')}</h2>
            <p>{words('draw.teaches')}</p>
            <p>{words('draw.paper')}</p>
            <p>{words('draw.logo')}</p>
          </section>
        }
      />
    </MoreLevelTexts>
  );
}

/** Each picture to try in a colour of its own. */
const SHAPE_INKS: Readonly<Record<ShapeId, Ink>> = {
  square: 'blue',
  triangle: 'orange',
  star: 'yellow',
  circle: 'green',
  flower: 'red',
  spiral: 'purple',
};

/** Pictures to try: a press puts one's dots on the mat, another takes them away. */
function Shapes() {
  const words = useWords();
  const { shape } = useDrawing();
  return (
    <div className="draw-shapes" role="group" aria-labelledby="draw-try">
      <p id="draw-try">{words('draw.try')}</p>
      {SHAPES.map((each) => (
        <button
          key={each}
          type="button"
          className="draw-shape"
          aria-pressed={shape === each}
          onClick={() => chooseShape(shape === each ? null : each)}
          data-testid={`draw-shape-${each}`}
        >
          <DrawnShape shape={each} colour={inkAt(SHAPE_INKS[each], 0)} />
          <span>{words(`draw.shape.${each}`)}</span>
        </button>
      ))}
    </div>
  );
}

/** The line's colours, right under it. */
function Inks() {
  const words = useWords();
  const { ink } = useDrawing();
  return (
    <div className="draw-inks" role="group" aria-label={words('draw.inks')}>
      <Icon name="pencil" />
      {INKS.map((each) => {
        const name = words(each === 'rainbow' ? 'draw.rainbow' : `make.colour.${each}`);
        return (
          <button
            key={each}
            type="button"
            className="draw-ink"
            aria-pressed={ink === each}
            aria-label={name}
            title={name}
            onClick={() => chooseInk(each)}
            data-ink={each}
            data-testid={`draw-ink-${each}`}
            {...(each === 'rainbow' ? {} : { style: { background: inkAt(each, 0) } })}
          />
        );
      })}
    </div>
  );
}
