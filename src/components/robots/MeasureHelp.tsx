'use client';

import { createContext, useContext, useId, type ReactNode } from 'react';
import { Say } from '@/components/Say';
import { useWords } from '@/hooks/useLocale';

/**
 * How to measure a robot, with pictures (asked for on 2026-11-08: an "i" by the measurements,
 * showing how to measure, and how to use a vernier caliper on a wheel, "it would help children a
 * lot"). Shown on the Robots page under each section's "i", and in the Docs.
 *
 * The SPIKE Prime wheel's size (56 mm across, 14 mm wide) is from its LDraw part, as
 * src/lib/ldraw/parts.ts reads and cites it. The axle track is what the Robots page and
 * DriveBase call it: from the middle of one wheel to the middle of the other.
 */

/** The arrowhead's id, one per help panel (ids must be unique on the page). */
const ArrowId = createContext('measure-arrow');

/** A line with an arrowhead at both ends. */
function Arrow({ x1, y1, x2, y2 }: { x1: number; y1: number; x2: number; y2: number }) {
  const arrow = useContext(ArrowId);
  return (
    <line
      x1={x1}
      y1={y1}
      x2={x2}
      y2={y2}
      className="measure-dim"
      markerStart={`url(#${arrow})`}
      markerEnd={`url(#${arrow})`}
    />
  );
}

/** The arrowhead, drawn once per panel in a hidden SVG that the drawings point to. */
function Defs({ id }: { id: string }) {
  return (
    <svg className="measure-defs" aria-hidden="true" focusable="false">
      <marker
        id={id}
        viewBox="0 0 10 10"
        refX="5"
        refY="5"
        markerWidth="7"
        markerHeight="7"
        orient="auto-start-reverse"
      >
        <path d="M0 0 L10 5 L0 10 z" className="measure-head" />
      </marker>
    </svg>
  );
}

function Figure({
  title,
  label,
  viewBox,
  children,
}: {
  title: string;
  label: string;
  viewBox: string;
  children: ReactNode;
}) {
  return (
    <figure className="measure-figure">
      <svg viewBox={viewBox} role="img" aria-label={label}>
        {children}
      </svg>
      <figcaption>{title}</figcaption>
    </figure>
  );
}

function BodyFromAbove() {
  const words = useWords();
  return (
    <Figure
      title={words('robots.help.above')}
      label={words('robots.help.aboveLabel')}
      viewBox="0 0 300 235"
    >
      <text x="150" y="14" className="measure-note" textAnchor="middle">
        {words('robots.help.front')}
      </text>
      <rect x="135" y="24" width="30" height="16" className="measure-part" />
      <rect x="90" y="40" width="120" height="150" rx="6" className="measure-body" />
      <rect x="72" y="110" width="18" height="40" rx="3" className="measure-wheel" />
      <rect x="210" y="110" width="18" height="40" rx="3" className="measure-wheel" />
      <line x1="72" y1="130" x2="228" y2="130" className="measure-guide" />
      <line x1="72" y1="150" x2="72" y2="205" className="measure-guide" />
      <line x1="228" y1="150" x2="228" y2="205" className="measure-guide" />
      <Arrow x1={72} y1={203} x2={228} y2={203} />
      <text x="150" y="224" className="measure-label" textAnchor="middle">
        {words('robots.help.width')}
      </text>
      <line x1="165" y1="24" x2="268" y2="24" className="measure-guide" />
      <line x1="210" y1="190" x2="268" y2="190" className="measure-guide" />
      <Arrow x1={262} y1={24} x2={262} y2={190} />
      <text x="276" y="110" className="measure-label" transform="rotate(90 276 110)">
        {words('robots.help.length')}
      </text>
      <line x1="40" y1="190" x2="90" y2="190" className="measure-guide" />
      <line x1="40" y1="130" x2="72" y2="130" className="measure-guide" />
      <Arrow x1={46} y1={130} x2={46} y2={190} />
      <text
        x="34"
        y="162"
        className="measure-label"
        transform="rotate(-90 34 162)"
        textAnchor="middle"
      >
        {words('robots.help.axle')}
      </text>
    </Figure>
  );
}

function BodyFromSide() {
  const words = useWords();
  return (
    <Figure
      title={words('robots.help.side')}
      label={words('robots.help.sideLabel')}
      viewBox="0 0 300 175"
    >
      <line x1="16" y1="150" x2="284" y2="150" className="measure-table" />
      <text x="24" y="166" className="measure-note">
        {words('robots.help.table')}
      </text>
      <rect x="80" y="62" width="140" height="62" rx="6" className="measure-body" />
      <rect x="172" y="40" width="22" height="22" className="measure-part" />
      <circle cx="122" cy="128" r="22" className="measure-wheel" />
      <circle cx="122" cy="128" r="4" className="measure-guide-dot" />
      <line x1="194" y1="40" x2="262" y2="40" className="measure-guide" />
      <Arrow x1={256} y1={40} x2={256} y2={150} />
      <text
        x="270"
        y="95"
        className="measure-label"
        transform="rotate(90 270 95)"
        textAnchor="middle"
      >
        {words('robots.help.height')}
      </text>
    </Figure>
  );
}

function WheelDiameter() {
  const words = useWords();
  return (
    <Figure
      title={words('robots.help.diameter')}
      label={words('robots.help.diameterLabel')}
      viewBox="0 0 300 200"
    >
      <circle cx="120" cy="100" r="60" className="measure-wheel" />
      <circle cx="120" cy="100" r="36" className="measure-body" />
      <circle cx="120" cy="100" r="5" className="measure-guide-dot" />
      <line x1="120" y1="40" x2="120" y2="160" className="measure-guide" />
      <rect x="228" y="8" width="16" height="184" rx="2" className="measure-tool" />
      <rect x="104" y="28" width="140" height="12" rx="2" className="measure-tool" />
      <rect x="104" y="160" width="140" height="12" rx="2" className="measure-tool" />
      <Arrow x1={214} y1={40} x2={214} y2={160} />
      <text
        x="202"
        y="100"
        className="measure-label"
        textAnchor="middle"
        transform="rotate(-90 202 100)"
      >
        {words('robots.help.diameterWord')}
      </text>
    </Figure>
  );
}

function WheelWidth() {
  const words = useWords();
  return (
    <Figure
      title={words('robots.help.wheelWidth')}
      label={words('robots.help.wheelWidthLabel')}
      viewBox="0 0 300 160"
    >
      <rect x="128" y="18" width="44" height="104" rx="10" className="measure-wheel" />
      <rect x="44" y="130" width="212" height="14" rx="2" className="measure-tool" />
      <rect x="116" y="56" width="12" height="80" rx="2" className="measure-tool" />
      <rect x="172" y="56" width="12" height="80" rx="2" className="measure-tool" />
      <Arrow x1={128} y1={40} x2={172} y2={40} />
      <text x="190" y="44" className="measure-label">
        {words('robots.help.width')}
      </text>
    </Figure>
  );
}

function AxleTrack() {
  const words = useWords();
  return (
    <Figure
      title={words('robots.help.track')}
      label={words('robots.help.trackLabel')}
      viewBox="0 0 300 175"
    >
      <rect x="70" y="52" width="160" height="50" rx="4" className="measure-body measure-faint" />
      <rect x="40" y="40" width="28" height="74" rx="4" className="measure-wheel" />
      <rect x="232" y="40" width="28" height="74" rx="4" className="measure-wheel" />
      <line x1="54" y1="30" x2="54" y2="124" className="measure-guide" />
      <line x1="246" y1="30" x2="246" y2="124" className="measure-guide" />
      <Arrow x1={68} y1={22} x2={232} y2={22} />
      <text x="150" y="16" className="measure-label" textAnchor="middle">
        {words('robots.help.inside')}
      </text>
      <Arrow x1={54} y1={77} x2={246} y2={77} />
      <text x="150" y="72" className="measure-label measure-strong" textAnchor="middle">
        {words('robots.help.trackWord')}
      </text>
      <line x1="40" y1="114" x2="40" y2="140" className="measure-guide" />
      <line x1="260" y1="114" x2="260" y2="140" className="measure-guide" />
      <Arrow x1={40} y1={136} x2={260} y2={136} />
      <text x="150" y="160" className="measure-label" textAnchor="middle">
        {words('robots.help.outside')}
      </text>
    </Figure>
  );
}

/** Millimetres on the drawn main scale, and where they are drawn. */
const MAIN_FROM = 54;
const MAIN_TO = 66;
const PX_PER_MM = 20;
const mainX = (mm: number) => 30 + (mm - MAIN_FROM) * PX_PER_MM;
/** The reading shown: 56.4 mm, so the vernier's line 4 meets the main scale's 60. */
const VERNIER_ZERO = 56.4;
const vernierX = (line: number) => mainX(VERNIER_ZERO) + line * 0.9 * PX_PER_MM;

function Vernier() {
  const words = useWords();
  const mains = Array.from({ length: MAIN_TO - MAIN_FROM + 1 }, (_, i) => MAIN_FROM + i);
  const lines = Array.from({ length: 11 }, (_, i) => i);
  return (
    <Figure
      title={words('robots.help.vernier')}
      label={words('robots.help.vernierLabel')}
      viewBox="0 0 300 160"
    >
      <text x="6" y="12" className="measure-note">
        {words('robots.help.mainScale')}
      </text>
      <line x1={mainX(MAIN_FROM)} y1="56" x2={mainX(MAIN_TO)} y2="56" className="measure-scale" />
      {mains.map((mm) => (
        <g key={mm}>
          <line
            x1={mainX(mm)}
            y1={mm % 5 === 0 ? 34 : 42}
            x2={mainX(mm)}
            y2="56"
            className={mm === 60 ? 'measure-scale measure-hit' : 'measure-scale'}
          />
          {mm % 5 === 0 && (
            <text x={mainX(mm)} y="30" className="measure-note" textAnchor="middle">
              {mm}
            </text>
          )}
        </g>
      ))}
      <line x1={vernierX(0)} y1="58" x2={vernierX(10)} y2="58" className="measure-scale" />
      {lines.map((line) => (
        <g key={line}>
          <line
            x1={vernierX(line)}
            y1="58"
            x2={vernierX(line)}
            y2={line % 5 === 0 ? 78 : 70}
            className={line === 4 ? 'measure-scale measure-hit' : 'measure-scale'}
          />
          {line % 5 === 0 && (
            <text x={vernierX(line)} y="90" className="measure-note" textAnchor="middle">
              {line}
            </text>
          )}
        </g>
      ))}
      <circle cx={vernierX(4)} cy="57" r="5" className="measure-ring" />
      <text x={vernierX(0)} y="108" className="measure-label" textAnchor="middle">
        {words('robots.help.zeroPast')}
      </text>
      <text x={vernierX(4)} y="126" className="measure-label measure-strong" textAnchor="middle">
        {words('robots.help.lineUp')}
      </text>
      <text x="6" y="152" className="measure-note">
        {words('robots.help.vernierScale')}
      </text>
    </Figure>
  );
}

/** From the side: a sheet of paper pushed under the belt from each end shows what lies on the floor. */
function BeltFromSide() {
  const words = useWords();
  return (
    <Figure
      title={words('tracks.help.side')}
      label={words('tracks.help.sideLabel')}
      viewBox="0 0 300 175"
    >
      <line x1="10" y1="132" x2="290" y2="132" className="measure-table" />
      <rect x="66" y="28" width="150" height="40" rx="6" className="measure-body" />
      <rect x="50" y="56" width="190" height="74" rx="37" className="measure-belt" />
      <circle cx="87" cy="93" r="31" className="measure-wheel" />
      <circle cx="203" cy="93" r="31" className="measure-wheel" />
      <path d="M12 129 H86" className="measure-paper" />
      <path d="M288 129 H204" className="measure-paper" />
      <text x="12" y="148" className="measure-note">
        {words('tracks.help.paper')}
      </text>
      <text x="288" y="148" className="measure-note" textAnchor="end">
        {words('tracks.help.paper')}
      </text>
      <line x1="87" y1="132" x2="87" y2="154" className="measure-guide" />
      <line x1="203" y1="132" x2="203" y2="154" className="measure-guide" />
      <Arrow x1={87} y1={150} x2={203} y2={150} />
      <text x="145" y="168" className="measure-label measure-strong" textAnchor="middle">
        {words('tracks.help.onFloor')}
      </text>
      <line x1="203" y1="56" x2="262" y2="56" className="measure-guide" />
      <Arrow x1={256} y1={56} x2={256} y2={130} />
      <text
        x="270"
        y="88"
        className="measure-label"
        transform="rotate(90 270 88)"
        textAnchor="middle"
      >
        {words('robots.help.height')}
      </text>
    </Figure>
  );
}

function BeltsFromAbove() {
  const words = useWords();
  return (
    <Figure
      title={words('tracks.help.above')}
      label={words('tracks.help.aboveLabel')}
      viewBox="0 0 300 235"
    >
      <text x="150" y="14" className="measure-note" textAnchor="middle">
        {words('robots.help.front')}
      </text>
      <rect x="96" y="24" width="108" height="166" rx="6" className="measure-body" />
      {[72, 204].map((x) => (
        <g key={x}>
          <rect x={x} y="36" width="24" height="136" rx="6" className="measure-wheel" />
          {[53, 70, 87, 121, 138, 155].map((y) => (
            <line key={y} x1={x} y1={y} x2={x + 24} y2={y} className="measure-tread" />
          ))}
        </g>
      ))}
      <line x1="60" y1="104" x2="204" y2="104" className="measure-guide" />
      <circle cx="150" cy="104" r="6" className="measure-guide-dot" />
      <path d="M132 92 A22 22 0 1 1 134 119" className="measure-turn" />
      <path d="M129 114 L141 118 L133 126 z" className="measure-head" />
      <line x1="40" y1="190" x2="96" y2="190" className="measure-guide" />
      <line x1="40" y1="104" x2="72" y2="104" className="measure-guide" />
      <Arrow x1={50} y1={104} x2={50} y2={190} />
      <text
        x="36"
        y="147"
        className="measure-label"
        transform="rotate(-90 36 147)"
        textAnchor="middle"
      >
        {words('tracks.help.middle')}
      </text>
      <line x1="72" y1="172" x2="72" y2="212" className="measure-guide" />
      <line x1="204" y1="172" x2="204" y2="212" className="measure-guide" />
      <Arrow x1={72} y1={208} x2={204} y2={208} />
      <text x="138" y="227" className="measure-label" textAnchor="middle">
        {words('tracks.help.apart')}
      </text>
    </Figure>
  );
}

/** `tracks`: a robot's belts; `tracksBody`: the body of such a robot, whose axle is not asked for. */
export type MeasureTopic = 'body' | 'wheels' | 'tracks' | 'tracksBody';

/** The help for one part of the Robots page. */
export function MeasureHelp({ topic }: { topic: MeasureTopic }) {
  const arrow = `measure-arrow-${useId().replace(/[^\w-]/g, '')}`;
  return (
    <ArrowId.Provider value={arrow}>
      <Defs id={arrow} />
      {topic === 'tracks' ? (
        <TracksHelp />
      ) : topic === 'wheels' ? (
        <WheelsHelp />
      ) : (
        <BodyHelp belts={topic === 'tracksBody'} />
      )}
    </ArrowId.Provider>
  );
}

function TracksHelp() {
  const words = useWords();
  return (
    <div className="measure-help" data-testid="measure-help-tracks">
      <div className="measure-figures">
        <BeltFromSide />
        <BeltsFromAbove />
      </div>
      <ol className="doc-numbered">
        {(['floor', 'middle', 'height', 'apart'] as const).map((step) => (
          <li key={step}>
            <strong>{words(`tracks.help.step.${step}Title`)}</strong>{' '}
            {words(`tracks.help.step.${step}`)}
          </li>
        ))}
        <li>
          <Say
            k="tracks.help.step.measure"
            slots={{ button: <strong>{words('robots.help.floor')}</strong> }}
          />
        </li>
      </ol>
    </div>
  );
}

function BodyHelp({ belts }: { belts: boolean }) {
  const words = useWords();
  return (
    <div className="measure-help" data-testid="measure-help-body">
      <div className="measure-figures">
        {!belts && <BodyFromAbove />}
        <BodyFromSide />
      </div>
      <ol className="doc-numbered">
        <li>{words('robots.help.step.flat')}</li>
        <li>
          <strong>{words('robots.help.step.sizeTitle')}</strong> {words('robots.help.step.size')}
        </li>
        <li>
          <strong>{words('robots.help.step.heightTitle')}</strong>{' '}
          {words('robots.help.step.height')}
        </li>
        {!belts && (
          <li>
            <strong>{words('robots.help.step.axleTitle')}</strong> {words('robots.help.step.axle')}
          </li>
        )}
        <li>{words('robots.help.step.mm')}</li>
      </ol>
    </div>
  );
}

function WheelsHelp() {
  const words = useWords();
  return (
    <div className="measure-help" data-testid="measure-help-wheels">
      <div className="measure-figures">
        <WheelDiameter />
        <WheelWidth />
        <AxleTrack />
        <Vernier />
      </div>
      <ol className="doc-numbered">
        <li>
          <strong>{words('robots.help.step.closeTitle')}</strong> {words('robots.help.step.close')}
        </li>
        <li>
          <strong>{words('robots.help.step.diameterTitle')}</strong>{' '}
          {words('robots.help.step.diameter')}
        </li>
        <li>
          <strong>{words('robots.help.step.widthTitle')}</strong> {words('robots.help.step.width')}
        </li>
        <li>
          <strong>{words('robots.help.step.trackTitle')}</strong> {words('robots.help.step.track')}
        </li>
        <li>
          <strong>{words('robots.help.step.vernierTitle')}</strong>{' '}
          {words('robots.help.step.vernier')}
        </li>
        <li>
          <Say
            k="robots.help.step.floor"
            slots={{ button: <strong>{words('robots.help.floor')}</strong> }}
          />
        </li>
      </ol>
    </div>
  );
}
