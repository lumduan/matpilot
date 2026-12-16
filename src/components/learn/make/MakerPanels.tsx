'use client';

import { useState, type ReactNode } from 'react';
import { Icon } from '@/components/Icon';
import { Say } from '@/components/Say';
import { useLocale, useWords } from '@/hooks/useLocale';
import { useBlockWords } from '@/hooks/useBlockWords';
import { useLevelTexts, useProjectTexts } from '@/hooks/useLevelTexts';
import type { WordKey } from '@/lib/i18n/words';
import { findLevel, projectById } from '@/lib/learn/projects';
import { shownLevel, shownProject } from '@/lib/learn/texts';
import { videoAt } from '@/lib/videos';
import { CONTROLLER_BLOCKS, OWN_BLOCKS, OWN_BLOCK_GROUPS } from '@/lib/learn/own-blocks';
import { GUIDE_PAGES } from '@/lib/learn/own-guide';
import { FUNCTION_NAME, functionNameProblemSaid } from '@/lib/learn/own-names';
import { removePiece, type Piece } from '@/lib/learn/own-edit';
import {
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
import { plainNamer, say } from '@/lib/learn/said';
import type { Goal } from '@/lib/learn/level';
import type { SceneColour, ZoneKind } from '@/lib/learn/scene';

type Change = (level: OwnLevel) => void;

const COLOUR_WORDS: Record<SceneColour, WordKey> = {
  green: 'make.colour.green',
  red: 'make.colour.red',
  blue: 'make.colour.blue',
  yellow: 'make.colour.yellow',
  grey: 'make.colour.grey',
  orange: 'make.colour.orange',
  purple: 'make.colour.purple',
};

const ZONE_KIND_WORDS: readonly (readonly [ZoneKind, WordKey])[] = [
  ['goal', 'make.zone.goal'],
  ['keep-out', 'make.zone.keepOut'],
  ['start', 'make.zone.start'],
  ['plain', 'make.zone.plain'],
];

const KIND_CHOICES: readonly (readonly [OwnKind, WordKey, WordKey])[] = [
  ['build', 'level.kind.build', 'make.about.build'],
  ['fix', 'level.kind.fix', 'make.about.fix'],
  ['challenge', 'level.kind.challenge', 'make.about.challenge'],
  ['predict', 'level.kind.predict', 'make.about.predict'],
  ['guide', 'level.kind.guide', 'make.about.guide'],
];

/** The maker's groups of blocks, by their group (the course's units' names where they match). */
const GROUP_WORDS: Record<(typeof OWN_BLOCK_GROUPS)[number][0], WordKey> = {
  drive: 'make.group.drive',
  repeat: 'make.group.repeat',
  sensors: 'unit.sensors.title',
  lines: 'unit.lines.title',
  walls: 'make.group.walls',
  claw: 'make.group.claw',
  data: 'make.group.data',
  functions: 'make.group.functions',
  together: 'unit.together.title',
  events: 'unit.events.title',
  navigator: 'make.group.navigator',
  controller: 'make.group.controller',
};

/** A page a guide's step can link to, in the language shown: MatPilot's pages and the levels. */
const PAGE_WORDS: Readonly<Record<string, WordKey>> = {
  '/blocks': 'nav.blocks',
  '/robot': 'nav.robots',
  '/mats': 'nav.mats',
  '/learn': 'nav.learn',
  '/learn/projects': 'learn.projects.all',
};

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
  unit,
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
  const words = useWords();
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
        <span className="maker-unit">{unit ?? words('make.unitMm')}</span>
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
  const { locale, words } = useLocale();
  const set = (change: Partial<OwnLevel>) => onChange({ ...level, ...change });
  const hints = [0, 1, 2].map((index) => level.hints[index] ?? '');
  const startBlocks = level.program ? programShape(level.program).blocks.length : 0;
  return (
    <div className="maker-panel" data-testid="maker-words">
      <TextField
        label={words('make.title')}
        value={level.title}
        max={OWN_LIMITS.title}
        onChange={(title) => set({ title })}
        testId="maker-title"
      />
      <fieldset className="maker-kinds">
        <legend className="field-label">{words('make.kind')}</legend>
        {KIND_CHOICES.map(([kind, name, about]) => (
          <label key={kind} className="field-check">
            <input
              type="radio"
              name="maker-kind"
              checked={level.kind === kind}
              onChange={() =>
                set(
                  kind === 'predict' && !level.prediction
                    ? { kind, prediction: newPrediction(level, words('own.question')) }
                    : { kind },
                )
              }
              data-testid={`maker-kind-${kind}`}
            />
            <span>
              <strong>{words(name)}</strong>: {words(about)}
            </span>
          </label>
        ))}
      </fieldset>
      {level.program && startBlocks > 0 ? (
        <p className="field-hint" data-testid="maker-start-program">
          {words('make.startProgram', {
            blocks:
              startBlocks === 1 ? words('own.oneBlock') : words('own.blocks', { n: startBlocks }),
          })}{' '}
          <button type="button" className="link-button" onClick={() => set({ program: null })}>
            {words('make.removeIt')}
          </button>
        </p>
      ) : (
        <p className="field-hint">
          {words('make.giveProgram')}
          {level.kind === 'predict' && words('make.predictProgram')}
        </p>
      )}
      <TextField
        label={words('make.story')}
        value={level.story}
        max={OWN_LIMITS.story}
        long
        placeholder={words('make.storyPlaceholder')}
        onChange={(story) => set({ story })}
        testId="maker-story"
      />
      <TextField
        label={words('make.goal')}
        value={level.goal}
        max={OWN_LIMITS.goal}
        placeholder={goalSentence(level, locale)}
        hint={words('make.goalHint')}
        onChange={(goal) => set({ goal })}
        testId="maker-goal"
      />
      {hints.map((hint, index) => (
        <TextField
          key={index}
          label={words(index === 2 ? 'make.lastHint' : 'make.hint', { n: index + 1 })}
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
        label={words('make.time')}
        value={level.seconds}
        min={OWN_LIMITS.secondsMin}
        max={OWN_LIMITS.secondsMax}
        step={5}
        unit={words('make.unitSeconds')}
        onChange={(seconds) => set({ seconds })}
        testId="maker-seconds"
      />
      <TextField
        label={words('make.madeBy')}
        value={level.madeBy}
        max={OWN_LIMITS.madeBy}
        hint={words('make.madeByHint')}
        onChange={(madeBy) => set({ madeBy })}
        testId="maker-made-by"
      />
    </div>
  );
}

/** "Remove this zone", by the kind of piece. */
const REMOVE_WORDS: Record<'zone' | 'road' | 'parcel' | 'obstacle', WordKey> = {
  zone: 'make.removeZone',
  road: 'make.removeLine',
  parcel: 'make.removeParcel',
  obstacle: 'make.removeBlock',
};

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
  const words = useWords();
  const { scene } = level;
  const setScene = (change: Partial<OwnLevel['scene']>) =>
    onChange(fitScene({ ...level, scene: { ...scene, ...change } }));
  const pieces: { piece: Piece; name: string }[] = [
    { piece: { kind: 'robot' }, name: words('make.robotPiece') },
    ...scene.zones.map((zone) => ({
      piece: { kind: 'zone', id: zone.id } as Piece,
      name: words('make.zonePiece', { name: zone.label }),
    })),
    ...scene.roads.map((_, index) => ({
      piece: { kind: 'road', index } as Piece,
      name: words('make.linePiece', { n: index + 1 }),
    })),
    ...scene.parcels.map((parcel) => ({
      piece: { kind: 'parcel', id: parcel.id } as Piece,
      name: words('make.parcelPiece', { name: parcel.label }),
    })),
    ...scene.obstacles.map((block) => ({
      piece: { kind: 'obstacle', id: block.id } as Piece,
      name: words('make.blockPiece', { name: block.label }),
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
      <h3 className="maker-heading">{words('make.onMat')}</h3>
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
      <h3 className="maker-heading">{words('make.theMat')}</h3>
      <div className="maker-row">
        <NumberField
          label={words('make.width')}
          value={scene.widthMm}
          min={OWN_LIMITS.matMinMm}
          max={OWN_LIMITS.matMaxWidthMm}
          onChange={(widthMm) => setScene({ widthMm })}
          testId="maker-mat-width"
        />
        <NumberField
          label={words('make.height')}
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
          {words('make.town')}
        </button>
        <button
          type="button"
          className="button button-small"
          onClick={() => setScene({ widthMm: 2362, heightMm: 1143 })}
        >
          {words('make.wroTable')}
        </button>
      </div>
      <label className="field-check">
        <input
          type="checkbox"
          checked={Boolean(scene.grid)}
          onChange={(event) => setScene({ grid: event.target.checked })}
        />
        <span>{words('make.grid')}</span>
      </label>
      <label className="field-check">
        <input
          type="checkbox"
          checked={scene.walls}
          onChange={(event) => setScene({ walls: event.target.checked })}
          data-testid="maker-walls"
        />
        <span>{words('make.walls')}</span>
      </label>
      <p className="field-hint">{words('make.namesHint')}</p>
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
  const { locale, words } = useLocale();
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
        {words(REMOVE_WORDS[piece.kind])}
      </button>
    );
  if (piece.kind === 'robot') {
    const start = level.start;
    const setStart = (change: Partial<OwnLevel['start']>) =>
      onChange({ ...level, start: { ...start, ...change } });
    return (
      <section className="maker-fields" data-testid="maker-fields">
        <h3 className="maker-heading">{words('make.robot')}</h3>
        <p className="field-hint">
          {words('make.robotHint', { way: headingWords(start.headingDeg, locale) })}
        </p>
        <div className="maker-row">
          <NumberField
            label={words('make.across')}
            value={start.xMm}
            min={1}
            max={W - 1}
            onChange={(xMm) => setStart({ xMm })}
          />
          <NumberField
            label={words('make.up')}
            value={start.yMm}
            min={1}
            max={H - 1}
            onChange={(yMm) => setStart({ yMm })}
          />
        </div>
        <div className="button-row" role="group" aria-label={words('make.faces')}>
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
            label={words('make.way')}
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
        <h3 className="maker-heading">{words('make.aZone')}</h3>
        <TextField
          label={words('make.name')}
          value={zone.label}
          max={OWN_LIMITS.label}
          onChange={(label) => setZone({ label })}
          testId="maker-piece-name"
        />
        <ColourPicker value={zone.colour} onChange={(colour) => setZone({ colour })} />
        <label className="field">
          <span className="field-label">{words('make.whatItIs')}</span>
          <select
            className="field-input"
            value={zone.kind}
            onChange={(event) => setZone({ kind: event.target.value as ZoneKind })}
          >
            {ZONE_KIND_WORDS.map(([kind, name]) => (
              <option key={kind} value={kind}>
                {words(name)}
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
          <span>{words('make.hidden')}</span>
        </label>
        <div className="maker-row">
          <NumberField
            label={words('make.across')}
            value={zone.xMm}
            min={0}
            max={W - zone.widthMm}
            onChange={(xMm) => setZone({ xMm })}
          />
          <NumberField
            label={words('make.up')}
            value={zone.yMm}
            min={0}
            max={H - zone.heightMm}
            onChange={(yMm) => setZone({ yMm })}
          />
        </div>
        <div className="maker-row">
          <NumberField
            label={words('make.width')}
            value={zone.widthMm}
            min={OWN_LIMITS.pieceMinMm}
            max={W - zone.xMm}
            onChange={(widthMm) => setZone({ widthMm })}
          />
          <NumberField
            label={words('make.height')}
            value={zone.heightMm}
            min={OWN_LIMITS.pieceMinMm}
            max={H - zone.yMm}
            onChange={(heightMm) => setZone({ heightMm })}
          />
        </div>
        <p className="field-hint">{words('make.zoneHint')}</p>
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
        <h3 className="maker-heading">{words('make.linePiece', { n: piece.index + 1 })}</h3>
        <NumberField
          label={words('make.width')}
          value={road.widthMm}
          min={OWN_LIMITS.roadMinWidthMm}
          max={OWN_LIMITS.roadMaxWidthMm}
          step={1}
          onChange={(widthMm) => setRoad({ widthMm })}
        />
        <p className="field-hint">{words('make.lineHint')}</p>
        <ol className="maker-points">
          {road.points.map(([x, y], n) => (
            <li key={n} className="maker-row">
              <NumberField
                label={words('make.across')}
                value={x}
                min={0}
                max={W}
                onChange={(value) => setPoint(n, value, y)}
              />
              <NumberField
                label={words('make.up')}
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
                  {words('make.remove')}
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
            {words('make.addPoint')}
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
        <h3 className="maker-heading">{words('make.aParcel')}</h3>
        <TextField
          label={words('make.name')}
          value={parcel.label}
          max={OWN_LIMITS.label}
          onChange={(label) => setParcel({ label })}
          testId="maker-piece-name"
        />
        <ColourPicker value={parcel.colour} onChange={(colour) => setParcel({ colour })} />
        <fieldset className="maker-kinds">
          <legend className="field-label">{words('make.size')}</legend>
          <label className="field-check">
            <input type="radio" checked={!big} onChange={() => setParcel(PARCEL_SIZES.small)} />
            <span>{words('make.small')}</span>
          </label>
          <label className="field-check">
            <input type="radio" checked={big} onChange={() => setParcel(PARCEL_SIZES.big)} />
            <span>{words('make.big')}</span>
          </label>
        </fieldset>
        <div className="maker-row">
          <NumberField
            label={words('make.across')}
            value={parcel.xMm}
            min={parcel.sizeMm / 2}
            max={W - parcel.sizeMm / 2}
            onChange={(xMm) => setParcel({ xMm })}
          />
          <NumberField
            label={words('make.up')}
            value={parcel.yMm}
            min={parcel.sizeMm / 2}
            max={H - parcel.sizeMm / 2}
            onChange={(yMm) => setParcel({ yMm })}
          />
        </div>
        <p className="field-hint">{words('make.parcelHint')}</p>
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
      <h3 className="maker-heading">{words('make.aBlock')}</h3>
      <TextField
        label={words('make.name')}
        value={block.label}
        max={OWN_LIMITS.label}
        onChange={(label) => setBlock({ label })}
        testId="maker-piece-name"
      />
      <div className="maker-row">
        <NumberField
          label={words('make.across')}
          value={block.xMm}
          min={block.lengthMm / 2}
          max={W - block.lengthMm / 2}
          onChange={(xMm) => setBlock({ xMm })}
        />
        <NumberField
          label={words('make.up')}
          value={block.yMm}
          min={block.widthMm / 2}
          max={H - block.widthMm / 2}
          onChange={(yMm) => setBlock({ yMm })}
        />
      </div>
      <div className="maker-row">
        <NumberField
          label={words('make.acrossMat')}
          value={block.lengthMm}
          min={OWN_LIMITS.pieceMinMm}
          max={W}
          onChange={(lengthMm) => setBlock({ lengthMm })}
        />
        <NumberField
          label={words('make.upMat')}
          value={block.widthMm}
          min={OWN_LIMITS.pieceMinMm}
          max={H}
          onChange={(widthMm) => setBlock({ widthMm })}
        />
        <NumberField
          label={words('make.high')}
          value={block.heightMm}
          min={10}
          max={OWN_LIMITS.obstacleMaxHeightMm}
          onChange={(heightMm) => setBlock({ heightMm })}
        />
      </div>
      <p className="field-hint">{words('make.blockHint')}</p>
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
  const words = useWords();
  return (
    <fieldset className="maker-colours">
      <legend className="field-label">{words('make.colour')}</legend>
      {SCENE_COLOURS.map((colour) => (
        <button
          key={colour}
          type="button"
          className={`maker-colour maker-colour-${colour}`}
          aria-pressed={value === colour}
          title={words(COLOUR_WORDS[colour])}
          aria-label={words(COLOUR_WORDS[colour])}
          onClick={() => onChange(colour)}
        />
      ))}
    </fieldset>
  );
}

/** The goals: what a run must do to pass. */
export function GoalsPanel({ level, onChange }: { level: OwnLevel; onChange: Change }) {
  const { locale, words } = useLocale();
  const { scene } = level;
  const setGoals = (goals: Goal[]) => onChange({ ...level, goals });
  const setGoal = (index: number, goal: Goal) =>
    setGoals(level.goals.map((each, k) => (k === index ? goal : each)));
  const usable = OWN_BLOCKS.filter((block) => block.uses && level.blocks.includes(block.id));
  return (
    <div className="maker-panel" data-testid="maker-goals">
      {level.kind === 'predict' && <QuestionFields level={level} onChange={onChange} />}
      <p className="field-hint">
        {words(level.kind === 'predict' ? 'make.passesPredict' : 'make.passes')}
      </p>
      <ol className="maker-goals">
        {level.goals.map((goal, index) => (
          <li key={index} className="maker-goal" data-testid={`maker-goal-${index}`}>
            <select
              className="field-input"
              value={goal.kind}
              aria-label={words('make.goalN', { n: index + 1 })}
              onChange={(event) =>
                setGoal(index, goalOfKind(event.target.value as Goal['kind'], level, goal))
              }
            >
              {GOAL_KIND_WORDS.map(([kind, name]) => (
                <option key={kind} value={kind}>
                  {words(name)}
                </option>
              ))}
            </select>
            {'parcel' in goal && (
              <select
                className="field-input"
                value={goal.parcel}
                aria-label={words('make.whichParcel')}
                onChange={(event) => setGoal(index, { ...goal, parcel: event.target.value })}
              >
                {goal.parcel === '' && <option value="">{words('make.chooseParcel')}</option>}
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
                aria-label={words('make.whichZone')}
                onChange={(event) => setGoal(index, { ...goal, zone: event.target.value })}
              >
                {goal.zone === '' && <option value="">{words('make.chooseZone')}</option>}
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
                  aria-label={words('make.whichWay')}
                  onChange={(event) =>
                    setGoal(index, { ...goal, headingDeg: Number(event.target.value) })
                  }
                >
                  {[0, 90, 180, -90].map((heading) => (
                    <option key={heading} value={heading}>
                      {headingWords(heading, locale)}
                    </option>
                  ))}
                </select>
                <NumberField
                  label={words('make.within')}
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
                label={words('make.atLeast')}
                value={goal.times}
                min={1}
                max={100}
                step={1}
                unit={words('make.unitTimes')}
                onChange={(times) => setGoal(index, { ...goal, times: Math.round(times) })}
              />
            )}
            {goal.kind === 'uses' && (
              <select
                className="field-input"
                value={goal.block}
                aria-label={words('make.whichBlock')}
                onChange={(event) => {
                  const block = usable.find(
                    (each) => each.uses!.type === event.target.value,
                  )!.uses!;
                  setGoal(index, { ...goal, kind: 'uses', block: block.type, name: block.name });
                }}
              >
                {!usable.some((each) => each.uses!.type === goal.block) && (
                  <option value={goal.block}>
                    {words('make.notOffered', { name: goal.name })}
                  </option>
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
              {words('make.remove')}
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
          {words('make.addGoal')}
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
  const words = useWords();
  const counts = goal.bonus ? 'bonus' : goal.afterAJob ? 'after' : 'job';
  return (
    <div className="maker-row">
      <NumberField
        label={words('make.points')}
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
          aria-label={words('make.howCount')}
          data-testid={`maker-goal-counts-${index}`}
          onChange={(event) => {
            const base = { ...unscored(goal), points: goal.points } as Goal;
            if (event.target.value === 'bonus') onChange({ ...base, bonus: true });
            else if (event.target.value === 'after') onChange({ ...base, afterAJob: true });
            else onChange(base);
          }}
        >
          <option value="job">{words('make.countJob')}</option>
          <option value="bonus">{words('make.countBonus')}</option>
          <option value="after">{words('make.countAfter')}</option>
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
  const words = useWords();
  const asked = level.prediction ?? newPrediction(level, words('own.question'));
  const set = (change: Partial<OwnPrediction>) =>
    onChange({ ...level, prediction: { ...asked, ...change } });
  const zones = choosableZones(level.scene);
  const label = (id: string) => level.scene.zones.find((zone) => zone.id === id)?.label ?? id;
  return (
    <section className="maker-fields maker-question" data-testid="maker-question">
      <h3 className="maker-heading">{words('make.question')}</h3>
      <TextField
        label={words('make.questionField')}
        value={asked.question}
        max={OWN_LIMITS.question}
        placeholder={words('own.question')}
        onChange={(question) => set({ question })}
        testId="maker-question-text"
      />
      {zones.length === 0 ? (
        <p className="field-hint">{words('make.zonesFirst')}</p>
      ) : (
        <fieldset className="maker-choices">
          <legend className="field-label">
            {words('make.choices', { least: OWN_LIMITS.choicesMin, most: OWN_LIMITS.choicesMax })}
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
          <legend className="field-label">{words('make.answer')}</legend>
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
      <p className="field-hint">{words('make.answerHint')}</p>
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
  const { locale, words } = useLocale();
  const versions = versionsOf(level);
  if (versions.length < 2) return null;
  return (
    <section className="maker-fields" data-testid="maker-version-fields">
      <h3 className="maker-heading">{words('make.thisVersion')}</h3>
      <TextField
        label={words('make.itsName')}
        value={versions[index]?.label ?? ''}
        max={OWN_LIMITS.label}
        placeholder={versionName(level, index, locale)}
        hint={words('make.versionHint')}
        onChange={onRename}
        testId="maker-version-name"
      />
      <button
        type="button"
        className="link-button"
        onClick={onDelete}
        data-testid="maker-version-delete"
      >
        {words('make.deleteVersion')}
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
  const words = useWords();
  // The blocks' names in the blocks' own words (ADR 0029, step 3).
  const blockWord = useBlockWords();
  const [name, setName] = useState('');
  const fine = VARIABLE_NAME.test(name) && !level.variables.includes(name);
  return (
    <div className="maker-panel" data-testid="maker-blocks">
      <p className="field-hint">{words('make.blocksHint')}</p>
      {OWN_BLOCK_GROUPS.map(([group]) => (
        <fieldset key={group} className="maker-block-group">
          <legend className="field-label">{words(GROUP_WORDS[group])}</legend>
          {OWN_BLOCKS.filter((block) => block.group === group).map((block) => (
            <label key={block.id} className="field-check">
              <input
                type="checkbox"
                checked={level.blocks.includes(block.id)}
                onChange={(event) => toggle(block.id, event.target.checked)}
                data-testid={`maker-block-${block.id}`}
              />
              <span>{blockWord(block.label)}</span>
            </label>
          ))}
        </fieldset>
      ))}
      {level.blocks.includes('variables') && (
        <section className="maker-fields">
          <h3 className="maker-heading">{words('make.variables')}</h3>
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
                    {words('make.remove')}
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="field-hint">{words('make.varNeeded')}</p>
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
                <span className="field-label">{words('make.newVariable')}</span>
                <input
                  className="field-input"
                  value={name}
                  maxLength={16}
                  placeholder="count"
                  onChange={(event) => setName(event.target.value.toLowerCase())}
                  data-testid="maker-variable-name"
                />
                <span className="field-hint">{words('make.nameRule')}</span>
              </label>
              <button type="submit" className="button button-small" disabled={!fine}>
                {words('make.addShort')}
              </button>
            </form>
          )}
        </section>
      )}
      {level.blocks.includes('functions') && <FunctionNames level={level} onChange={onChange} />}
      {level.blocks.some((id) => CONTROLLER_BLOCKS.includes(id)) && (
        <p className="field-hint" data-testid="maker-controller-note">
          <Say k="make.controllerNote" slots={{ icon: <Icon name="controller" /> }} />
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
  const { locale, words } = useLocale();
  const [name, setName] = useState('');
  const problemSaid =
    name === '' ? null : functionNameProblemSaid(name, [...level.variables, ...level.functions]);
  const problem = problemSaid && say(problemSaid, plainNamer(locale));
  return (
    <section className="maker-fields" data-testid="maker-functions">
      <h3 className="maker-heading">{words('make.group.functions')}</h3>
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
                {words('make.remove')}
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="field-hint">{words('make.ownName')}</p>
      )}
      <p className="field-hint">{words('make.ownFill')}</p>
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
            <span className="field-label">{words('make.newOwn')}</span>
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
            <span className="field-hint">{problem ?? words('make.nameRule')}</span>
          </label>
          <button
            type="submit"
            className="button button-small"
            disabled={name === '' || problem !== null || !FUNCTION_NAME.test(name)}
            data-testid="maker-function-add"
          >
            {words('make.addShort')}
          </button>
        </form>
      )}
    </section>
  );
}

/** A guide's steps (ADR 0023 D16): what to do, and a link to one of MatPilot's pages. */
export function StepsPanel({ level, onChange }: { level: OwnLevel; onChange: Change }) {
  const words = useWords();
  const levelTexts = useLevelTexts();
  const projectTexts = useProjectTexts();
  /** A page's name in the language shown: MatPilot's pages, the projects and the levels. */
  const pageWords = (href: string, label: string) => {
    const level = href.startsWith('/learn/') ? findLevel(href.slice('/learn/'.length)) : null;
    if (level) {
      const number = /^Level (\S+) /.exec(label)?.[1] ?? '';
      return words('make.pageLevel', { n: number, title: shownLevel(level, levelTexts).title });
    }
    const project = href.startsWith('/learn/projects/')
      ? projectById(href.slice('/learn/projects/'.length))
      : null;
    if (project) {
      const title = shownProject(project, projectTexts).title;
      return `${words('level.project', { n: project.number })} ${title}`;
    }
    // One of MatPilot's own videos (ADR 0034 D5).
    const video = videoAt(href);
    if (video) return words('video.guidePage', { title: words(video.title) });
    return PAGE_WORDS[href] ? words(PAGE_WORDS[href]) : label;
  };
  const steps = level.steps;
  const set = (next: OwnLevel['steps']) => onChange({ ...level, steps: next });
  return (
    <div className="maker-panel maker-steps" data-testid="maker-steps">
      <p className="field-hint">{words('make.stepsHint')}</p>
      <ol className="maker-step-list">
        {steps.map((step, index) => (
          <li key={index} className="maker-step" data-testid={`maker-step-${index}`}>
            <TextField
              label={words('make.step', { n: index + 1 })}
              value={step.text}
              max={OWN_LIMITS.step}
              long
              onChange={(text) =>
                set(steps.map((each, k) => (k === index ? { ...each, text } : each)))
              }
              testId={`maker-step-text-${index}`}
            />
            <label className="field">
              <span className="field-label">{words('make.link')}</span>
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
                <option value="">{words('make.noLink')}</option>
                {GUIDE_PAGES.map((page) => (
                  <option key={page.href} value={page.href}>
                    {pageWords(page.href, page.label)}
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
                {words('make.moveUp')}
              </button>
              <button
                type="button"
                className="link-button"
                onClick={() => set(steps.filter((_, k) => k !== index))}
              >
                {words('make.remove')}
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
          {words('make.addStep')}
        </button>
      )}
    </div>
  );
}
