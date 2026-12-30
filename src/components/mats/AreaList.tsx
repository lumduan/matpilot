'use client';

import { useMemo } from 'react';
import { NumberField } from '@/components/robots/NumberField';
import { useWords } from '@/hooks/useLocale';
import { KEEP_OUT, areaColour } from '@/lib/mats/area-colour';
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
import { PanelTile, PanelTool } from './panel-parts';
import { PanelPicture } from './panel-pictures';

/**
 * The mat's areas on the Mat tab, a row each: a picture of its kind in the colour the mat has there,
 * its name, and a bin. Pressing the picture opens the five kinds, where the area is in numbers, and
 * for a solid object its shape and weight.
 */
export function AreaList({
  mat,
  picture,
  selected,
  open,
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
    <li data-selected={selected}>
      <div className="panel-area">
        <button
          type="button"
          className="panel-kind"
          aria-expanded={open}
          aria-label={words('mats.kindOf', { name: area.name, kind })}
          title={kind}
          onClick={() => {
            onOpen(!open);
            onSelect();
          }}
          data-testid="mat-area-open"
        >
          <PanelPicture name={area.kind} colour={areaColour(pixels, area.kind)} size={38} />
        </button>
        <input
          className="panel-name"
          value={area.name}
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
          label={`${words('robots.remove')}: ${area.name}`}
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
              colour={value === 'avoid' ? KEEP_OUT : areaColour(pixels, value)}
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
