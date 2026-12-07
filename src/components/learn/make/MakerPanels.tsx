'use client';

import { useState, type ReactNode } from 'react';
import { Icon } from '@/components/Icon';
import { CONTROLLER_BLOCKS, OWN_BLOCKS, OWN_BLOCK_GROUPS } from '@/lib/learn/own-blocks';
import { GUIDE_PAGES } from '@/lib/learn/own-guide';
import { FUNCTION_NAME, functionNameProblem } from '@/lib/learn/own-names';
import { removePiece, type Piece } from '@/lib/learn/own-edit';
import {
  DEFAULT_QUESTION,
  GOAL_KIND_WORDS,
  OWN_LIMITS,
  PARCEL_SIZES,
  SCENE_COLOURS,
  VARIABLE_NAME,
  choosableZones,
  fitScene,
  goalOfKind,
  goalSentence,
  headingWords,
  newPrediction,
  unscored,
  versionName,
  versionsOf,
  type OwnKind,
  type OwnLevel,
  type OwnPrediction,
} from '@/lib/learn/own-level';
import { programShape } from '@/lib/learn/program';
import type { Goal } from '@/lib/learn/level';
import type { SceneColour, ZoneKind } from '@/lib/learn/scene';

type Change = (level: OwnLevel) => void;

const COLOUR_WORDS: Record<SceneColour, string> = {
  green: 'Green',
  red: 'Red',
  blue: 'Blue',
  yellow: 'Yellow',
  grey: 'Grey',
  orange: 'Orange',
  purple: 'Purple',
};

const ZONE_KIND_WORDS: readonly (readonly [ZoneKind, string])[] = [
  ['goal', 'A place to reach'],
  ['keep-out', 'A place to keep off'],
  ['start', 'Where the robot starts'],
  ['plain', 'Only a colour (a card, a flag)'],
];

const KIND_CHOICES: readonly (readonly [OwnKind, string, string])[] = [
  ['build', 'Build it', 'The program starts empty.'],
  ['fix', 'Fix the bug', 'The program starts with a mistake to find.'],
  ['challenge', 'Challenge', 'A harder problem, with several ways to solve it.'],
  [
    'predict',
    'Predict',
    'Players are given a program, say where the robot will stop, then run it to see.',
  ],
  [
    'guide',
    'With the real robot',
    'Steps to do with the real robot, ticked off one by one: no mat, goals or blocks.',
  ],
];

/**
 * A number field in millimetres (or seconds, or degrees). While it is typed in, a number inside
 * its limits is used at once; on leaving it, the number is brought inside them.
 */
export function NumberField({
  label,
  value,
  min,
  max,
  step = 10,
  unit = 'mm',
  onChange,
  testId,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  onChange: (value: number) => void;
  testId?: string;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const clamp = (n: number) => Math.min(Math.max(n, min), max);
  return (
    <label className="maker-number">
      <span className="field-label">{label}</span>
      <span className="maker-number-input">
        <input
          className="field-input"
          type="number"
          inputMode="numeric"
          value={draft ?? String(Math.round(value * 10) / 10)}
          min={min}
          max={max}
          step={step}
          onFocus={() => setDraft(String(Math.round(value * 10) / 10))}
          onChange={(event) => {
            setDraft(event.target.value);
            const n = Number(event.target.value);
            if (event.target.value !== '' && Number.isFinite(n) && n >= min && n <= max) {
              onChange(n);
            }
          }}
          onBlur={() => {
            const n = Number(draft);
            if (draft !== null && draft !== '' && Number.isFinite(n)) onChange(clamp(n));
            setDraft(null);
          }}
          data-testid={testId}
        />
        <span className="maker-unit">{unit}</span>
      </span>
    </label>
  );
}

function TextField({
  label,
  value,
  max,
  onChange,
  placeholder,
  hint,
  long = false,
  testId,
}: {
  label: string;
  value: string;
  max: number;
  onChange: (value: string) => void;
  placeholder?: string;
  hint?: ReactNode;
  long?: boolean;
  testId?: string;
}) {
  return (
    <label className="field">
      <span className="field-label">{label}</span>
      {long ? (
        <textarea
          className="field-input"
          value={value}
          maxLength={max}
          rows={3}
          placeholder={placeholder}
          onChange={(event) => onChange(event.target.value)}
          data-testid={testId}
        />
      ) : (
        <input
          className="field-input"
          value={value}
          maxLength={max}
          placeholder={placeholder}
          onChange={(event) => onChange(event.target.value)}
          data-testid={testId}
        />
      )}
      {hint && <span className="field-hint">{hint}</span>}
    </label>
  );
}

/** The level's words: its title, kind, story, goal, hints, time and maker. */
export function WordsPanel({ level, onChange }: { level: OwnLevel; onChange: Change }) {
  const set = (change: Partial<OwnLevel>) => onChange({ ...level, ...change });
  const hints = [0, 1, 2].map((index) => level.hints[index] ?? '');
  const startBlocks = level.program ? programShape(level.program).blocks.length : 0;
  return (
    <div className="maker-panel" data-testid="maker-words">
      <TextField
        label="Title"
        value={level.title}
        max={OWN_LIMITS.title}
        onChange={(title) => set({ title })}
        testId="maker-title"
      />
      <fieldset className="maker-kinds">
        <legend className="field-label">Kind of level</legend>
        {KIND_CHOICES.map(([kind, name, about]) => (
          <label key={kind} className="field-check">
            <input
              type="radio"
              name="maker-kind"
              checked={level.kind === kind}
              onChange={() =>
                set(
                  kind === 'predict' && !level.prediction
                    ? { kind, prediction: newPrediction(level) }
                    : { kind },
                )
              }
              data-testid={`maker-kind-${kind}`}
            />
            <span>
              <strong>{name}</strong>: {about}
            </span>
          </label>
        ))}
      </fieldset>
      {level.program && startBlocks > 0 ? (
        <p className="field-hint" data-testid="maker-start-program">
          It starts with a program of {startBlocks === 1 ? 'one block' : `${startBlocks} blocks`}.{' '}
          <button type="button" className="link-button" onClick={() => set({ program: null })}>
            Remove it
          </button>
        </p>
      ) : (
        <p className="field-hint">
          To give it a program to start with, make the program in ▶ Try it and press “Use these
          blocks as the starting program”.
          {level.kind === 'predict' &&
            ' A Predict level’s players predict where that program stops.'}
        </p>
      )}
      <TextField
        label="The story"
        value={level.story}
        max={OWN_LIMITS.story}
        long
        placeholder="A parcel for the Green house: it is behind the flower bed…"
        onChange={(story) => set({ story })}
        testId="maker-story"
      />
      <TextField
        label="The goal, in one sentence"
        value={level.goal}
        max={OWN_LIMITS.goal}
        placeholder={goalSentence(level)}
        hint="Left empty, the goals below say it."
        onChange={(goal) => set({ goal })}
        testId="maker-goal"
      />
      {hints.map((hint, index) => (
        <TextField
          key={index}
          label={`Hint ${index + 1}${index === 2 ? ' (the last one nearly gives the answer)' : ''}`}
          value={hint}
          max={OWN_LIMITS.hint}
          onChange={(text) => {
            const next = [...hints];
            next[index] = text;
            while (next.length > 0 && next.at(-1) === '') next.pop();
            set({ hints: next });
          }}
          testId={`maker-hint-${index}`}
        />
      ))}
      <NumberField
        label="Time limit"
        value={level.seconds}
        min={OWN_LIMITS.secondsMin}
        max={OWN_LIMITS.secondsMax}
        step={5}
        unit="s"
        onChange={(seconds) => set({ seconds })}
        testId="maker-seconds"
      />
      <TextField
        label="Made by (optional)"
        value={level.madeBy}
        max={OWN_LIMITS.madeBy}
        hint="Shown on the level, and saved in its file: it goes wherever the file goes. Leave it empty to keep a name private."
        onChange={(madeBy) => set({ madeBy })}
        testId="maker-made-by"
      />
    </div>
  );
}

const PIECE_WORDS = {
  zone: 'zone',
  road: 'line',
  parcel: 'parcel',
  obstacle: 'block',
} as const;

/** The mat: its size, the chosen piece's numbers, and every piece in a list. */
export function MatPanel({
  level,
  selected,
  onSelect,
  onChange,
}: {
  level: OwnLevel;
  selected: Piece | null;
  onSelect: (piece: Piece | null) => void;
  onChange: Change;
}) {
  const { scene } = level;
  const setScene = (change: Partial<OwnLevel['scene']>) =>
    onChange(fitScene({ ...level, scene: { ...scene, ...change } }));
  const pieces: { piece: Piece; name: string }[] = [
    { piece: { kind: 'robot' }, name: 'The robot (where it starts)' },
    ...scene.zones.map((zone) => ({
      piece: { kind: 'zone', id: zone.id } as Piece,
      name: `${zone.label} (zone)`,
    })),
    ...scene.roads.map((_, index) => ({
      piece: { kind: 'road', index } as Piece,
      name: `Line ${index + 1}`,
    })),
    ...scene.parcels.map((parcel) => ({
      piece: { kind: 'parcel', id: parcel.id } as Piece,
      name: `${parcel.label} (parcel)`,
    })),
    ...scene.obstacles.map((block) => ({
      piece: { kind: 'obstacle', id: block.id } as Piece,
      name: `${block.label} (block)`,
    })),
  ];
  return (
    <div className="maker-panel" data-testid="maker-mat-panel">
      {selected && (
        <PieceFields
          level={level}
          piece={selected}
          onChange={onChange}
          onRemoved={() => onSelect(null)}
        />
      )}
      <h3 className="maker-heading">On the mat</h3>
      <ul className="maker-pieces">
        {pieces.map(({ piece, name }) => (
          <li key={JSON.stringify(piece)}>
            <button
              type="button"
              className="link-button"
              aria-pressed={JSON.stringify(piece) === JSON.stringify(selected)}
              onClick={() => onSelect(piece)}
            >
              {name}
            </button>
          </li>
        ))}
      </ul>
      <h3 className="maker-heading">The mat</h3>
      <div className="maker-row">
        <NumberField
          label="Width"
          value={scene.widthMm}
          min={OWN_LIMITS.matMinMm}
          max={OWN_LIMITS.matMaxWidthMm}
          onChange={(widthMm) => setScene({ widthMm })}
          testId="maker-mat-width"
        />
        <NumberField
          label="Height"
          value={scene.heightMm}
          min={OWN_LIMITS.matMinMm}
          max={OWN_LIMITS.matMaxHeightMm}
          onChange={(heightMm) => setScene({ heightMm })}
          testId="maker-mat-height"
        />
      </div>
      <div className="button-row">
        <button
          type="button"
          className="button button-small"
          onClick={() => setScene({ widthMm: 1200, heightMm: 900 })}
        >
          Parcel Town, 1200 × 900
        </button>
        <button
          type="button"
          className="button button-small"
          onClick={() => setScene({ widthMm: 2362, heightMm: 1143 })}
        >
          WRO table, 2362 × 1143
        </button>
      </div>
      <label className="field-check">
        <input
          type="checkbox"
          checked={Boolean(scene.grid)}
          onChange={(event) => setScene({ grid: event.target.checked })}
        />
        <span>A faint line every 100 mm, to count by</span>
      </label>
      <label className="field-check">
        <input
          type="checkbox"
          checked={scene.walls}
          onChange={(event) => setScene({ walls: event.target.checked })}
          data-testid="maker-walls"
        />
        <span>Walls round the mat, as on a competition table</span>
      </label>
      <p className="field-hint">
        Name a zone “… house”, “flower bed”, “park” or “city block”, and the 3D view puts a little
        house, flowers, trees or a building there.
      </p>
    </div>
  );
}

/** The chosen piece's numbers and words. */
function PieceFields({
  level,
  piece,
  onChange,
  onRemoved,
}: {
  level: OwnLevel;
  piece: Piece;
  onChange: Change;
  onRemoved: () => void;
}) {
  const { scene } = level;
  const W = scene.widthMm;
  const H = scene.heightMm;
  const remove =
    piece.kind === 'robot' ? null : (
      <button
        type="button"
        className="button button-small"
        onClick={() => {
          onChange(removePiece(level, piece));
          onRemoved();
        }}
        data-testid="maker-remove-piece"
      >
        Remove this {PIECE_WORDS[piece.kind]}
      </button>
    );
  if (piece.kind === 'robot') {
    const start = level.start;
    const setStart = (change: Partial<OwnLevel['start']>) =>
      onChange({ ...level, start: { ...start, ...change } });
    return (
      <section className="maker-fields" data-testid="maker-fields">
        <h3 className="maker-heading">The robot</h3>
        <p className="field-hint">
          Where the middle of its wheels starts, from the mat’s bottom-left corner, and the way it
          faces: {headingWords(start.headingDeg)}.
        </p>
        <div className="maker-row">
          <NumberField
            label="Across"
            value={start.xMm}
            min={1}
            max={W - 1}
            onChange={(xMm) => setStart({ xMm })}
          />
          <NumberField
            label="Up"
            value={start.yMm}
            min={1}
            max={H - 1}
            onChange={(yMm) => setStart({ yMm })}
          />
        </div>
        <div className="button-row" role="group" aria-label="The way the robot faces">
          {(
            [
              [0, '→'],
              [90, '↑'],
              [180, '←'],
              [-90, '↓'],
            ] as const
          ).map(([heading, arrow]) => (
            <button
              key={heading}
              type="button"
              className="button button-small"
              aria-pressed={start.headingDeg === heading}
              onClick={() => setStart({ headingDeg: heading })}
            >
              {arrow}
            </button>
          ))}
          <NumberField
            label="Way"
            value={start.headingDeg}
            min={-180}
            max={180}
            step={15}
            unit="°"
            onChange={(headingDeg) => setStart({ headingDeg })}
          />
        </div>
      </section>
    );
  }
  if (piece.kind === 'zone') {
    const zone = scene.zones.find((each) => each.id === piece.id);
    if (!zone) return null;
    const setZone = (change: Partial<typeof zone>) =>
      onChange({
        ...level,
        scene: {
          ...scene,
          zones: scene.zones.map((each) => (each.id === zone.id ? { ...each, ...change } : each)),
        },
      });
    return (
      <section className="maker-fields" data-testid="maker-fields">
        <h3 className="maker-heading">A zone</h3>
        <TextField
          label="Name"
          value={zone.label}
          max={OWN_LIMITS.label}
          onChange={(label) => setZone({ label })}
          testId="maker-piece-name"
        />
        <ColourPicker value={zone.colour} onChange={(colour) => setZone({ colour })} />
        <label className="field">
          <span className="field-label">What it is</span>
          <select
            className="field-input"
            value={zone.kind}
            onChange={(event) => setZone({ kind: event.target.value as ZoneKind })}
          >
            {ZONE_KIND_WORDS.map(([kind, words]) => (
              <option key={kind} value={kind}>
                {words}
              </option>
            ))}
          </select>
        </label>
        <label className="field-check">
          <input
            type="checkbox"
            checked={Boolean(zone.hidden)}
            onChange={(event) => setZone({ hidden: event.target.checked || undefined })}
            data-testid="maker-zone-hidden"
          />
          <span>Not drawn on the mat: a place a goal checks, such as “just before the line”</span>
        </label>
        <div className="maker-row">
          <NumberField
            label="Across"
            value={zone.xMm}
            min={0}
            max={W - zone.widthMm}
            onChange={(xMm) => setZone({ xMm })}
          />
          <NumberField
            label="Up"
            value={zone.yMm}
            min={0}
            max={H - zone.heightMm}
            onChange={(yMm) => setZone({ yMm })}
          />
        </div>
        <div className="maker-row">
          <NumberField
            label="Width"
            value={zone.widthMm}
            min={OWN_LIMITS.pieceMinMm}
            max={W - zone.xMm}
            onChange={(widthMm) => setZone({ widthMm })}
          />
          <NumberField
            label="Height"
            value={zone.heightMm}
            min={OWN_LIMITS.pieceMinMm}
            max={H - zone.yMm}
            onChange={(heightMm) => setZone({ heightMm })}
          />
        </div>
        <p className="field-hint">
          From the mat’s bottom-left corner to the zone’s. Drag the square at its top-right corner
          to size it.
        </p>
        {remove}
      </section>
    );
  }
  if (piece.kind === 'road') {
    const road = scene.roads[piece.index];
    if (!road) return null;
    const setRoad = (change: Partial<typeof road>) =>
      onChange({
        ...level,
        scene: {
          ...scene,
          roads: scene.roads.map((each, k) => (k === piece.index ? { ...each, ...change } : each)),
        },
      });
    const setPoint = (n: number, x: number, y: number) =>
      setRoad({ points: road.points.map((point, k) => (k === n ? ([x, y] as const) : point)) });
    const last = road.points.at(-1)!;
    const before = road.points.at(-2)!;
    return (
      <section className="maker-fields" data-testid="maker-fields">
        <h3 className="maker-heading">Line {piece.index + 1}</h3>
        <NumberField
          label="Width"
          value={road.widthMm}
          min={OWN_LIMITS.roadMinWidthMm}
          max={OWN_LIMITS.roadMaxWidthMm}
          step={1}
          onChange={(widthMm) => setRoad({ widthMm })}
        />
        <p className="field-hint">
          A WRO mat’s lines are 20 mm wide. Drag a point’s circle to move it.
        </p>
        <ol className="maker-points">
          {road.points.map(([x, y], n) => (
            <li key={n} className="maker-row">
              <NumberField
                label="Across"
                value={x}
                min={0}
                max={W}
                onChange={(value) => setPoint(n, value, y)}
              />
              <NumberField
                label="Up"
                value={y}
                min={0}
                max={H}
                onChange={(value) => setPoint(n, x, value)}
              />
              {road.points.length > 2 && (
                <button
                  type="button"
                  className="link-button"
                  onClick={() => setRoad({ points: road.points.filter((_, k) => k !== n) })}
                >
                  Remove
                </button>
              )}
            </li>
          ))}
        </ol>
        {road.points.length < OWN_LIMITS.roadPoints && (
          <button
            type="button"
            className="button button-small"
            onClick={() => {
              // On along the last piece, or up when that would leave the mat.
              const dx = Math.sign(last[0] - before[0]) * 100;
              const dy = Math.sign(last[1] - before[1]) * 100;
              const ahead: [number, number] = [last[0] + dx, last[1] + dy];
              const fits = ahead[0] >= 0 && ahead[0] <= W && ahead[1] >= 0 && ahead[1] <= H;
              const next: readonly [number, number] = fits
                ? ahead
                : [last[0], Math.min(H, Math.max(0, last[1] + (last[1] + 100 <= H ? 100 : -100)))];
              setRoad({ points: [...road.points, next] });
            }}
            data-testid="maker-add-point"
          >
            Add a point
          </button>
        )}
        {remove}
      </section>
    );
  }
  if (piece.kind === 'parcel') {
    const parcel = scene.parcels.find((each) => each.id === piece.id);
    if (!parcel) return null;
    const setParcel = (change: Partial<typeof parcel>) =>
      onChange({
        ...level,
        scene: {
          ...scene,
          parcels: scene.parcels.map((each) =>
            each.id === parcel.id ? { ...each, ...change } : each,
          ),
        },
      });
    const big = parcel.sizeMm >= PARCEL_SIZES.big.sizeMm;
    return (
      <section className="maker-fields" data-testid="maker-fields">
        <h3 className="maker-heading">A parcel</h3>
        <TextField
          label="Name"
          value={parcel.label}
          max={OWN_LIMITS.label}
          onChange={(label) => setParcel({ label })}
          testId="maker-piece-name"
        />
        <ColourPicker value={parcel.colour} onChange={(colour) => setParcel({ colour })} />
        <fieldset className="maker-kinds">
          <legend className="field-label">Size</legend>
          <label className="field-check">
            <input type="radio" checked={!big} onChange={() => setParcel(PARCEL_SIZES.small)} />
            <span>Small, 32 mm: the claw can carry it</span>
          </label>
          <label className="field-check">
            <input type="radio" checked={big} onChange={() => setParcel(PARCEL_SIZES.big)} />
            <span>Big, 60 mm: the robot pushes it</span>
          </label>
        </fieldset>
        <div className="maker-row">
          <NumberField
            label="Across"
            value={parcel.xMm}
            min={parcel.sizeMm / 2}
            max={W - parcel.sizeMm / 2}
            onChange={(xMm) => setParcel({ xMm })}
          />
          <NumberField
            label="Up"
            value={parcel.yMm}
            min={parcel.sizeMm / 2}
            max={H - parcel.sizeMm / 2}
            onChange={(yMm) => setParcel({ yMm })}
          />
        </div>
        <p className="field-hint">
          Its middle, from the mat’s bottom-left corner. The claw takes a small parcel when it is
          76–86 mm ahead of the middle of the robot’s wheels: 80 is best.
        </p>
        {remove}
      </section>
    );
  }
  const block = scene.obstacles.find((each) => each.id === piece.id);
  if (!block) return null;
  const setBlock = (change: Partial<typeof block>) =>
    onChange({
      ...level,
      scene: {
        ...scene,
        obstacles: scene.obstacles.map((each) =>
          each.id === block.id ? { ...each, ...change } : each,
        ),
      },
    });
  return (
    <section className="maker-fields" data-testid="maker-fields">
      <h3 className="maker-heading">A block that does not move</h3>
      <TextField
        label="Name"
        value={block.label}
        max={OWN_LIMITS.label}
        onChange={(label) => setBlock({ label })}
        testId="maker-piece-name"
      />
      <div className="maker-row">
        <NumberField
          label="Across"
          value={block.xMm}
          min={block.lengthMm / 2}
          max={W - block.lengthMm / 2}
          onChange={(xMm) => setBlock({ xMm })}
        />
        <NumberField
          label="Up"
          value={block.yMm}
          min={block.widthMm / 2}
          max={H - block.widthMm / 2}
          onChange={(yMm) => setBlock({ yMm })}
        />
      </div>
      <div className="maker-row">
        <NumberField
          label="Across the mat"
          value={block.lengthMm}
          min={OWN_LIMITS.pieceMinMm}
          max={W}
          onChange={(lengthMm) => setBlock({ lengthMm })}
        />
        <NumberField
          label="Up the mat"
          value={block.widthMm}
          min={OWN_LIMITS.pieceMinMm}
          max={H}
          onChange={(widthMm) => setBlock({ widthMm })}
        />
        <NumberField
          label="High"
          value={block.heightMm}
          min={10}
          max={OWN_LIMITS.obstacleMaxHeightMm}
          onChange={(heightMm) => setBlock({ heightMm })}
        />
      </div>
      <p className="field-hint">
        Its middle, from the mat’s bottom-left corner. The robot stops when it drives into it.
      </p>
      {remove}
    </section>
  );
}

function ColourPicker({
  value,
  onChange,
}: {
  value: SceneColour;
  onChange: (colour: SceneColour) => void;
}) {
  return (
    <fieldset className="maker-colours">
      <legend className="field-label">Colour</legend>
      {SCENE_COLOURS.map((colour) => (
        <button
          key={colour}
          type="button"
          className={`maker-colour maker-colour-${colour}`}
          aria-pressed={value === colour}
          title={COLOUR_WORDS[colour]}
          aria-label={COLOUR_WORDS[colour]}
          onClick={() => onChange(colour)}
        />
      ))}
    </fieldset>
  );
}

/** The goals: what a run must do to pass. */
export function GoalsPanel({ level, onChange }: { level: OwnLevel; onChange: Change }) {
  const { scene } = level;
  const setGoals = (goals: Goal[]) => onChange({ ...level, goals });
  const setGoal = (index: number, goal: Goal) =>
    setGoals(level.goals.map((each, k) => (k === index ? goal : each)));
  const usable = OWN_BLOCKS.filter((block) => block.uses && level.blocks.includes(block.id));
  return (
    <div className="maker-panel" data-testid="maker-goals">
      {level.kind === 'predict' && <QuestionFields level={level} onChange={onChange} />}
      <p className="field-hint">
        A run passes when it does every goal
        {level.kind === 'predict' ? ', and the player chose the right answer.' : '.'}
      </p>
      <ol className="maker-goals">
        {level.goals.map((goal, index) => (
          <li key={index} className="maker-goal" data-testid={`maker-goal-${index}`}>
            <select
              className="field-input"
              value={goal.kind}
              aria-label={`Goal ${index + 1}`}
              onChange={(event) =>
                setGoal(index, goalOfKind(event.target.value as Goal['kind'], level, goal))
              }
            >
              {GOAL_KIND_WORDS.map(([kind, words]) => (
                <option key={kind} value={kind}>
                  {words}
                </option>
              ))}
            </select>
            {'parcel' in goal && (
              <select
                className="field-input"
                value={goal.parcel}
                aria-label="Which parcel"
                onChange={(event) => setGoal(index, { ...goal, parcel: event.target.value })}
              >
                {goal.parcel === '' && <option value="">Choose a parcel…</option>}
                {scene.parcels.map((parcel) => (
                  <option key={parcel.id} value={parcel.id}>
                    {parcel.label}
                  </option>
                ))}
              </select>
            )}
            {'zone' in goal && (
              <select
                className="field-input"
                value={goal.zone}
                aria-label="Which zone"
                onChange={(event) => setGoal(index, { ...goal, zone: event.target.value })}
              >
                {goal.zone === '' && <option value="">Choose a zone…</option>}
                {scene.zones.map((zone) => (
                  <option key={zone.id} value={zone.id}>
                    {zone.label}
                  </option>
                ))}
              </select>
            )}
            {goal.kind === 'facing' && (
              <div className="maker-row">
                <select
                  className="field-input"
                  value={String(goal.headingDeg)}
                  aria-label="Which way"
                  onChange={(event) =>
                    setGoal(index, { ...goal, headingDeg: Number(event.target.value) })
                  }
                >
                  {[0, 90, 180, -90].map((heading) => (
                    <option key={heading} value={heading}>
                      {headingWords(heading)}
                    </option>
                  ))}
                </select>
                <NumberField
                  label="Within"
                  value={goal.withinDeg}
                  min={1}
                  max={90}
                  step={5}
                  unit="°"
                  onChange={(withinDeg) => setGoal(index, { ...goal, withinDeg })}
                />
              </div>
            )}
            {goal.kind === 'light-blinks' && (
              <NumberField
                label="At least"
                value={goal.times}
                min={1}
                max={100}
                step={1}
                unit="times"
                onChange={(times) => setGoal(index, { ...goal, times: Math.round(times) })}
              />
            )}
            {goal.kind === 'uses' && (
              <select
                className="field-input"
                value={goal.block}
                aria-label="Which block"
                onChange={(event) => {
                  const block = usable.find(
                    (each) => each.uses!.type === event.target.value,
                  )!.uses!;
                  setGoal(index, { ...goal, kind: 'uses', block: block.type, name: block.name });
                }}
              >
                {!usable.some((each) => each.uses!.type === goal.block) && (
                  <option value={goal.block}>{goal.name} (not offered)</option>
                )}
                {usable.map((block) => (
                  <option key={block.id} value={block.uses!.type}>
                    {block.uses!.name}
                  </option>
                ))}
              </select>
            )}
            <GoalPoints goal={goal} index={index} onChange={(next) => setGoal(index, next)} />
            <button
              type="button"
              className="link-button"
              onClick={() => setGoals(level.goals.filter((_, k) => k !== index))}
            >
              Remove
            </button>
          </li>
        ))}
      </ol>
      {level.goals.length < OWN_LIMITS.goals && (
        <button
          type="button"
          className="button button-small"
          onClick={() => setGoals([...level.goals, goalOfKind('robot-in', level)])}
          data-testid="maker-add-goal"
        >
          Add a goal
        </button>
      )}
    </div>
  );
}

/**
 * A goal's points on a score sheet, as the competition tables have (ADR 0023 D17): none, or
 * some, counted when done, as a bonus (always), or only after a job (parking, as WRO's rules
 * have it). Points change what a run scores, not whether it passes.
 */
function GoalPoints({
  goal,
  index,
  onChange,
}: {
  goal: Goal;
  index: number;
  onChange: (goal: Goal) => void;
}) {
  const counts = goal.bonus ? 'bonus' : goal.afterAJob ? 'after' : 'job';
  return (
    <div className="maker-row">
      <NumberField
        label="Points"
        value={goal.points ?? 0}
        min={0}
        max={OWN_LIMITS.pointsMax}
        step={5}
        unit=""
        testId={`maker-goal-points-${index}`}
        onChange={(points) =>
          onChange(
            Math.round(points) > 0 ? { ...goal, points: Math.round(points) } : unscored(goal),
          )
        }
      />
      {goal.points !== undefined && (
        <select
          className="field-input"
          value={counts}
          aria-label="How the points count"
          data-testid={`maker-goal-counts-${index}`}
          onChange={(event) => {
            const base = { ...unscored(goal), points: goal.points } as Goal;
            if (event.target.value === 'bonus') onChange({ ...base, bonus: true });
            else if (event.target.value === 'after') onChange({ ...base, afterAJob: true });
            else onChange(base);
          }}
        >
          <option value="job">A job</option>
          <option value="bonus">A bonus: always counts</option>
          <option value="after">Only after a job (parking)</option>
        </select>
      )}
    </div>
  );
}

/**
 * A predict level's question (ADR 0023 D13): its words, the zones to choose from, and the right
 * answer, which is a goal too.
 */
function QuestionFields({ level, onChange }: { level: OwnLevel; onChange: Change }) {
  const asked = level.prediction ?? newPrediction(level);
  const set = (change: Partial<OwnPrediction>) =>
    onChange({ ...level, prediction: { ...asked, ...change } });
  const zones = choosableZones(level.scene);
  const label = (id: string) => level.scene.zones.find((zone) => zone.id === id)?.label ?? id;
  return (
    <section className="maker-fields maker-question" data-testid="maker-question">
      <h3 className="maker-heading">The question</h3>
      <TextField
        label="Question"
        value={asked.question}
        max={OWN_LIMITS.question}
        placeholder={DEFAULT_QUESTION}
        onChange={(question) => set({ question })}
        testId="maker-question-text"
      />
      {zones.length === 0 ? (
        <p className="field-hint">Add zones to the mat first: players choose among them.</p>
      ) : (
        <fieldset className="maker-choices">
          <legend className="field-label">
            Zones to choose from ({OWN_LIMITS.choicesMin} to {OWN_LIMITS.choicesMax})
          </legend>
          {zones.map((zone) => {
            const ticked = asked.choices.includes(zone.id);
            return (
              <label key={zone.id} className="field-check">
                <input
                  type="checkbox"
                  checked={ticked}
                  disabled={!ticked && asked.choices.length >= OWN_LIMITS.choicesMax}
                  onChange={(event) => {
                    const choices = event.target.checked
                      ? zones
                          .map((each) => each.id)
                          .filter((id) => id === zone.id || asked.choices.includes(id))
                      : asked.choices.filter((id) => id !== zone.id);
                    set({
                      choices,
                      answer: choices.includes(asked.answer) ? asked.answer : '',
                    });
                  }}
                  data-testid={`maker-choice-${zone.id}`}
                />
                <span>{zone.label}</span>
              </label>
            );
          })}
        </fieldset>
      )}
      {asked.choices.length > 0 && (
        <fieldset className="maker-choices">
          <legend className="field-label">The right answer</legend>
          {asked.choices.map((id) => (
            <label key={id} className="field-check">
              <input
                type="radio"
                name="maker-answer"
                checked={asked.answer === id}
                onChange={() => set({ answer: id })}
                data-testid={`maker-answer-${id}`}
              />
              <span>{label(id)}</span>
            </label>
          ))}
        </fieldset>
      )}
      <p className="field-hint">
        The answer is a goal too: the robot must stop in it. Players choose before they run the
        program; in ▶ Try it, choose as a player would.
      </p>
    </section>
  );
}

/**
 * The version of the mat shown (ADR 0023 D12), when there are others: its name, and deleting it.
 */
export function VersionFields({
  level,
  index,
  onRename,
  onDelete,
}: {
  level: OwnLevel;
  index: number;
  onRename: (label: string) => void;
  onDelete: () => void;
}) {
  const versions = versionsOf(level);
  if (versions.length < 2) return null;
  return (
    <section className="maker-fields" data-testid="maker-version-fields">
      <h3 className="maker-heading">This version of the mat</h3>
      <TextField
        label="Its name"
        value={versions[index]?.label ?? ''}
        max={OWN_LIMITS.label}
        placeholder={versionName(level, index)}
        hint="Players see it on the version’s button, and with what went wrong on it."
        onChange={onRename}
        testId="maker-version-name"
      />
      <button
        type="button"
        className="link-button"
        onClick={onDelete}
        data-testid="maker-version-delete"
      >
        Delete this version
      </button>
    </section>
  );
}

/** The blocks the level offers, and its variables. */
export function BlocksPanel({ level, onChange }: { level: OwnLevel; onChange: Change }) {
  const toggle = (id: string, on: boolean) =>
    onChange({
      ...level,
      blocks: on
        ? OWN_BLOCKS.map((block) => block.id).filter(
            (each) => each === id || level.blocks.includes(each),
          )
        : level.blocks.filter((each) => each !== id),
    });
  const [name, setName] = useState('');
  const fine = VARIABLE_NAME.test(name) && !level.variables.includes(name);
  return (
    <div className="maker-panel" data-testid="maker-blocks">
      <p className="field-hint">
        The blocks a child can use. Fewer blocks make a level harder to solve, and easier to start.
      </p>
      {OWN_BLOCK_GROUPS.map(([group, words]) => (
        <fieldset key={group} className="maker-block-group">
          <legend className="field-label">{words}</legend>
          {OWN_BLOCKS.filter((block) => block.group === group).map((block) => (
            <label key={block.id} className="field-check">
              <input
                type="checkbox"
                checked={level.blocks.includes(block.id)}
                onChange={(event) => toggle(block.id, event.target.checked)}
                data-testid={`maker-block-${block.id}`}
              />
              <span>{block.label}</span>
            </label>
          ))}
        </fieldset>
      ))}
      {level.blocks.includes('variables') && (
        <section className="maker-fields">
          <h3 className="maker-heading">Variables</h3>
          {level.variables.length > 0 ? (
            <ul className="maker-pieces">
              {level.variables.map((variable) => (
                <li key={variable}>
                  <code>{variable}</code>{' '}
                  <button
                    type="button"
                    className="link-button"
                    onClick={() =>
                      onChange({
                        ...level,
                        variables: level.variables.filter((each) => each !== variable),
                      })
                    }
                  >
                    Remove
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="field-hint">The variable blocks need a variable to set and read.</p>
          )}
          {level.variables.length < OWN_LIMITS.variables && (
            <form
              className="maker-row"
              onSubmit={(event) => {
                event.preventDefault();
                if (!fine) return;
                onChange({ ...level, variables: [...level.variables, name] });
                setName('');
              }}
            >
              <label className="field">
                <span className="field-label">A new variable</span>
                <input
                  className="field-input"
                  value={name}
                  maxLength={16}
                  placeholder="count"
                  onChange={(event) => setName(event.target.value.toLowerCase())}
                  data-testid="maker-variable-name"
                />
                <span className="field-hint">
                  Small letters, digits and _, starting with a letter.
                </span>
              </label>
              <button type="submit" className="button button-small" disabled={!fine}>
                Add
              </button>
            </form>
          )}
        </section>
      )}
      {level.blocks.includes('functions') && <FunctionNames level={level} onChange={onChange} />}
      {level.blocks.some((id) => CONTROLLER_BLOCKS.includes(id)) && (
        <p className="field-hint" data-testid="maker-controller-note">
          A level with the controller blocks is driven by a recording, as unit 8’s: in ▶ Try it,
          plug an Xbox controller into the computer, press “<Icon name="controller" /> Record my own
          drive”, then “Use this recording for the level”.
        </p>
      )}
    </div>
  );
}

/**
 * The names of the level's blocks of your own (ADR 0023 D15): each gives the toolbox a call, and
 * the editor an empty “define” block to fill.
 */
function FunctionNames({ level, onChange }: { level: OwnLevel; onChange: Change }) {
  const [name, setName] = useState('');
  const problem =
    name === '' ? null : functionNameProblem(name, [...level.variables, ...level.functions]);
  return (
    <section className="maker-fields" data-testid="maker-functions">
      <h3 className="maker-heading">Blocks of your own</h3>
      {level.functions.length > 0 ? (
        <ul className="maker-pieces">
          {level.functions.map((each) => (
            <li key={each}>
              <code>{each}</code>{' '}
              <button
                type="button"
                className="link-button"
                onClick={() =>
                  onChange({ ...level, functions: level.functions.filter((one) => one !== each) })
                }
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="field-hint">Give each block of your own a name, such as go_round.</p>
      )}
      <p className="field-hint">
        Fill a block’s “define” in ▶ Try it, or leave it for the players to fill, and keep it with
        “Use these blocks as the starting program”.
      </p>
      {level.functions.length < OWN_LIMITS.functions && (
        <form
          className="maker-row"
          onSubmit={(event) => {
            event.preventDefault();
            if (name === '' || problem) return;
            onChange({ ...level, functions: [...level.functions, name] });
            setName('');
          }}
        >
          <label className="field">
            <span className="field-label">A new block of your own</span>
            <input
              className="field-input"
              value={name}
              maxLength={20}
              placeholder="go_round"
              onChange={(event) =>
                setName(event.target.value.toLowerCase().replace(/[\s-]+/g, '_'))
              }
              data-testid="maker-function-name"
            />
            <span className="field-hint">
              {problem ?? 'Small letters, digits and _, starting with a letter.'}
            </span>
          </label>
          <button
            type="submit"
            className="button button-small"
            disabled={name === '' || problem !== null || !FUNCTION_NAME.test(name)}
            data-testid="maker-function-add"
          >
            Add
          </button>
        </form>
      )}
    </section>
  );
}

/** A guide's steps (ADR 0023 D16): what to do, and a link to one of MatPilot's pages. */
export function StepsPanel({ level, onChange }: { level: OwnLevel; onChange: Change }) {
  const steps = level.steps;
  const set = (next: OwnLevel['steps']) => onChange({ ...level, steps: next });
  return (
    <div className="maker-panel maker-steps" data-testid="maker-steps">
      <p className="field-hint">
        Each step is something to do with the real robot. Players tick it off when it is done, and
        the guide passes when every step is ticked.
      </p>
      <ol className="maker-step-list">
        {steps.map((step, index) => (
          <li key={index} className="maker-step" data-testid={`maker-step-${index}`}>
            <TextField
              label={`Step ${index + 1}`}
              value={step.text}
              max={OWN_LIMITS.step}
              long
              onChange={(text) =>
                set(steps.map((each, k) => (k === index ? { ...each, text } : each)))
              }
              testId={`maker-step-text-${index}`}
            />
            <label className="field">
              <span className="field-label">A link with it (optional)</span>
              <select
                className="field-input"
                value={step.link ?? ''}
                onChange={(event) =>
                  set(
                    steps.map((each, k) =>
                      k === index ? { ...each, link: event.target.value || null } : each,
                    ),
                  )
                }
                data-testid={`maker-step-link-${index}`}
              >
                <option value="">No link</option>
                {GUIDE_PAGES.map((page) => (
                  <option key={page.href} value={page.href}>
                    {page.label}
                  </option>
                ))}
              </select>
            </label>
            <div className="button-row">
              <button
                type="button"
                className="link-button"
                disabled={index === 0}
                onClick={() => {
                  const next = [...steps];
                  [next[index - 1], next[index]] = [next[index]!, next[index - 1]!];
                  set(next);
                }}
              >
                Move up
              </button>
              <button
                type="button"
                className="link-button"
                onClick={() => set(steps.filter((_, k) => k !== index))}
              >
                Remove
              </button>
            </div>
          </li>
        ))}
      </ol>
      {steps.length < OWN_LIMITS.steps && (
        <button
          type="button"
          className="button button-small"
          onClick={() => set([...steps, { text: '', link: null }])}
          data-testid="maker-add-step"
        >
          Add a step
        </button>
      )}
    </div>
  );
}
