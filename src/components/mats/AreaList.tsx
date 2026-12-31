'use client';

import { useMemo, type CSSProperties, type RefObject } from 'react';
import { NumberField } from '@/components/robots/NumberField';
import { useWords } from '@/hooks/useLocale';
import { areaColour, chosenColour, type PictureColour } from '@/lib/mats/area-colour';
import {
  AREA_KINDS,
  SOLID_HEIGHT_MM,
  SOLID_MASS_G,
  SOLID_SHAPES,
  areaSolid,
  type AreaSolid,
  type Mat,
  type MatArea,
} from '@/lib/mats/mat';
import { areaPixels } from '@/lib/mats/picture';
import { PALETTE, type PaletteColour } from '@/lib/palette';
import { PanelTile, PanelTool } from './panel-parts';
import { PanelLines, PanelPicture } from './panel-pictures';

/**
 * The mat's areas on the Mat tab, a row each: a picture of its kind in its colour (the mat's own
 * there, until another is chosen), its name, and a bin. Pressing the picture opens the five kinds,
 * the colours, where the area is in numbers, and for a solid object its shape and weight.
 */
export function AreaList({
  mat,
  picture,
  selected,
  open,
  openRow,
  onOpen,
  onSelect,
  onChange,
  onRemove,
}: {
  mat: Mat;
  /** The mat's picture, once drawn. */
  picture: ImageBitmap | null;
  /** The area highlighted on the mat. */
  selected: string | null;
  /** The area whose row is open. */
  open: string | null;
  /** Given that row's element, for the page to bring it into view. */
  openRow: RefObject<HTMLLIElement | null>;
  onOpen: (id: string | null) => void;
  onSelect: (id: string) => void;
  onChange: (id: string, next: Partial<MatArea>) => void;
  onRemove: (id: string) => void;
}) {
  const words = useWords();
  return (
    <section className="mats-section" aria-label={words('mats.areas')}>
      <h2 className="mats-heading">{words('mats.areas')}</h2>
      <ul className="panel-areas" data-testid="mat-areas">
        {mat.areas.map((area) => (
          <AreaRow
            key={area.id}
            mat={mat}
            picture={picture}
            area={area}
            selected={area.id === selected}
            open={area.id === open}
            row={area.id === open ? openRow : undefined}
            onOpen={(next) => onOpen(next ? area.id : null)}
            onSelect={() => onSelect(area.id)}
            onChange={(next) => onChange(area.id, next)}
            onRemove={() => onRemove(area.id)}
          />
        ))}
      </ul>
    </section>
  );
}

function AreaRow({
  mat,
  picture,
  area,
  selected,
  open,
  row,
  onOpen,
  onSelect,
  onChange,
  onRemove,
}: {
  mat: Mat;
  picture: ImageBitmap | null;
  area: MatArea;
  selected: boolean;
  open: boolean;
  row: RefObject<HTMLLIElement | null> | undefined;
  onOpen: (open: boolean) => void;
  onSelect: () => void;
  onChange: (next: Partial<MatArea>) => void;
  onRemove: () => void;
}) {
  const words = useWords();
  const { widthMm: matWidth, heightMm: matHeight } = mat;
  const { xMm, yMm, widthMm, heightMm } = area;
  const pixels = useMemo(
    () =>
      picture &&
      areaPixels(
        picture,
        { widthMm: matWidth, heightMm: matHeight },
        { xMm, yMm, widthMm, heightMm },
      ),
    [picture, matWidth, matHeight, xMm, yMm, widthMm, heightMm],
  );
  const kind = words(`mats.kind.${area.kind}`);
  return (
    <li ref={row} data-selected={selected}>
      <div className="panel-area">
        <button
          type="button"
          className="panel-kind"
          aria-expanded={open}
          aria-label={words('mats.kindOf', { name: area.name || kind, kind })}
          title={kind}
          onClick={() => {
            onOpen(!open);
            onSelect();
          }}
          data-testid="mat-area-open"
        >
          <PanelPicture
            name={area.kind}
            colour={areaColour(pixels, area.kind, area.colour)}
            size={38}
          />
        </button>
        <input
          className="panel-name"
          value={area.name}
          placeholder={kind}
          maxLength={40}
          aria-label={words('mats.areaName')}
          onChange={(event) => onChange({ name: event.target.value })}
          onFocus={(event) => {
            event.target.select();
            onSelect();
          }}
        />
        <PanelTool
          picture="bin"
          label={`${words('robots.remove')}: ${area.name || kind}`}
          onPress={onRemove}
          testId="mat-area-remove"
        />
      </div>
      <div className="panel-open" hidden={!open}>
        <div className="panel-tiles panel-kinds" role="group" aria-label={words('mats.areaKind')}>
          {AREA_KINDS.map(({ value }) => (
            <PanelTile
              key={value}
              picture={value}
              colour={areaColour(pixels, value, area.colour)}
              word={words(`mats.kind.${value}`)}
              pressed={area.kind === value}
              size={38}
              // One ring for all five: the area's own colour may be a pale one.
              tone="var(--accent)"
              onPress={() => onChange({ kind: value })}
              testId={`mat-area-kind-${value}`}
            />
          ))}
        </div>
        <AreaColours
          chosen={area.colour}
          fromMat={areaColour(pixels, area.kind === 'avoid' ? 'other' : area.kind)}
          signOnly={area.kind === 'avoid'}
          onChoose={(colour) => onChange({ colour })}
        />
        <p className="panel-line panel-numbers">
          {words('mats.areaSize', {
            width: Math.round(widthMm),
            height: Math.round(heightMm),
            x: Math.round(xMm),
            y: Math.round(yMm),
          })}
        </p>
        {area.kind === 'object' && (
          <SolidFields
            solid={areaSolid(area)}
            onChange={(next) => onChange({ solid: { ...areaSolid(area), ...next } })}
          />
        )}
      </div>
    </li>
  );
}

/**
 * An area's colour (the maintainer's ask of 2026-12-30: an area called "orange" came out green):
 * first the one the mat has there, then the colours a level is made with (@/lib/palette). The chosen
 * one has a ring and a tick, and its name is said. Keep out is a sign with its own two colours: the
 * swatches are off, and say why.
 */
function AreaColours({
  chosen,
  fromMat,
  signOnly,
  onChoose,
}: {
  chosen: PaletteColour | undefined;
  /** What the area has when none is chosen. */
  fromMat: PictureColour;
  signOnly: boolean;
  onChoose: (colour: PaletteColour | undefined) => void;
}) {
  const words = useWords();
  const name = (colour: PaletteColour | undefined) =>
    colour ? words(`make.colour.${colour}`) : words('mats.colourFromMat');
  return (
    <div className="panel-colours" role="group" aria-label={words('make.colour')}>
      <p className="panel-line" data-testid="mat-area-colour-name">
        {signOnly ? (
          words('mats.colourKeepOut')
        ) : (
          <>
            {words('make.colour')}: <strong>{name(chosen)}</strong>
          </>
        )}
      </p>
      {[undefined, ...PALETTE].map((colour) => {
        const { fill, ink } = colour ? chosenColour(colour) : fromMat;
        const label = name(colour);
        return (
          <button
            key={colour ?? 'mat'}
            type="button"
            className="panel-colour"
            style={{ '--picture': fill, '--ink': ink } as CSSProperties}
            aria-pressed={chosen === colour}
            aria-label={label}
            title={signOnly ? words('mats.colourKeepOut') : label}
            disabled={signOnly}
            onClick={() => onChoose(colour)}
            data-testid={`mat-area-colour-${colour ?? 'mat'}`}
          >
            <span className="panel-colour-dot">{!colour && <PanelLines name="mat" />}</span>
            {chosen === colour && (
              <span className="panel-colour-tick">
                <PanelLines name="tick" />
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

/**
 * What a solid object is, for a run with physics (ADR 0020, step 13a): its shape, its height, its
 * weight from a kitchen scale (D6), and whether it is fixed.
 */
function SolidFields({
  solid,
  onChange,
}: {
  solid: AreaSolid;
  onChange: (next: Partial<AreaSolid>) => void;
}) {
  const words = useWords();
  const clamp = (value: number, range: { readonly min: number; readonly max: number }) =>
    Math.min(range.max, Math.max(range.min, value));
  return (
    <div className="mats-area-solid" data-testid="mat-area-solid">
      <label className="field">
        <span className="field-label">{words('mats.shape')}</span>
        <select
          className="field-input"
          value={solid.shape}
          onChange={(event) => onChange({ shape: event.target.value as AreaSolid['shape'] })}
          data-testid="mat-area-shape"
        >
          {SOLID_SHAPES.map((each) => (
            <option key={each.value} value={each.value}>
              {words(`mats.shape.${each.value}`)}
            </option>
          ))}
        </select>
      </label>
      {solid.shape !== 'ball' && (
        <NumberField
          label={words('robots.height')}
          unit={words('robots.unit.mm')}
          value={solid.heightMm}
          onChange={(value) =>
            value !== null && onChange({ heightMm: clamp(value, SOLID_HEIGHT_MM) })
          }
          testId="mat-area-height"
        />
      )}
      <NumberField
        label={words('model.change.weight')}
        unit={words('robots.unit.g')}
        optional
        value={solid.massG}
        onChange={(value) =>
          onChange({ massG: value === null ? null : clamp(Math.round(value), SOLID_MASS_G) })
        }
        hint={words('mats.weightHint')}
        testId="mat-area-mass"
      />
      <label className="field-check">
        <input
          type="checkbox"
          checked={solid.fixed}
          onChange={(event) => onChange({ fixed: event.target.checked })}
          data-testid="mat-area-fixed"
        />
        <span>{words('mats.fixed')}</span>
      </label>
      <p className="field-hint" data-testid="mat-area-solid-note">
        {solid.fixed || solid.massG === null
          ? words('mats.solidStops')
          : words('mats.solidPushed', { g: solid.massG })}
        {solid.shape !== 'box' && ` ${words('mats.solidRound')}`}
      </p>
    </div>
  );
}
