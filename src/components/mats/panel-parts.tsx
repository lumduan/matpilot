'use client';

import Link from 'next/link';
import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import { useWords } from '@/hooks/useLocale';
import type { PictureColour } from '@/lib/mats/area-colour';
import type { RobotProfile } from '@/lib/robots/profile';
import {
  PANEL_COLOURS,
  PanelLines,
  PanelPicture,
  type PanelPictureName,
  type PictureName,
} from './panel-pictures';

/**
 * What the Mats page's side panel is made of (the maintainer's ask of 2026-12-30; ADR 0016,
 * "the side panel as pictures"): a coloured picture with one word under it, a row that opens, a
 * switch, a card to choose from. Their looks are in globals.css, `.panel-…`.
 */

/** A picture with a word under it: a tool, a move to add, a kind of area. */
export function PanelTile({
  picture,
  colour,
  word,
  pressed,
  disabled = false,
  title,
  size,
  tone = typeof colour === 'string' ? colour : colour.fill,
  onPress,
  testId,
}: {
  picture: PictureName;
  colour: string | PictureColour;
  word: string;
  /** One of a few to choose from: whether it is the chosen one. */
  pressed?: boolean;
  disabled?: boolean;
  /** What it does, or why it is off. */
  title?: string | undefined;
  size?: number;
  /** The colour round the chosen one; the picture's own when not given. */
  tone?: string;
  onPress: () => void;
  testId: string;
}) {
  return (
    <button
      type="button"
      className="panel-tile"
      style={{ '--tone': tone } as CSSProperties}
      aria-pressed={pressed}
      disabled={disabled}
      title={title}
      onClick={onPress}
      data-testid={testId}
    >
      <PanelPicture name={picture} colour={colour} {...(size ? { size } : {})} />
      <span className="panel-tile-word">{word}</span>
    </button>
  );
}

/** A small grey picture that does one thing to the row it is in: a bin, a pencil. */
export function PanelTool({
  picture,
  label,
  title = label,
  expanded,
  disabled = false,
  onPress,
  testId,
}: {
  picture: PanelPictureName;
  label: string;
  /** More than its name, when the mouse rests on it. */
  title?: string;
  expanded?: boolean;
  disabled?: boolean;
  onPress: () => void;
  testId: string;
}) {
  return (
    <button
      type="button"
      className="panel-tool"
      aria-label={label}
      title={title}
      aria-expanded={expanded}
      disabled={disabled}
      onClick={onPress}
      data-testid={testId}
    >
      <PanelLines name={picture} />
    </button>
  );
}

/** A row with a picture that opens what is under it: numbers and what is seldom changed. */
export function PanelFold({
  picture,
  colour,
  title,
  line,
  open,
  onToggle,
  testId,
  children,
}: {
  picture: PictureName;
  colour: string | PictureColour;
  title: string;
  /** What is chosen inside, in a few words. */
  line?: ReactNode;
  open: boolean;
  onToggle: () => void;
  testId: string;
  children: ReactNode;
}) {
  return (
    <>
      <button
        type="button"
        className="panel-fold"
        aria-expanded={open}
        onClick={onToggle}
        data-testid={testId}
      >
        <PanelPicture name={picture} colour={colour} size={40} />
        <span className="panel-words">
          <strong>{title}</strong>
          {line && <span className="panel-line">{line}</span>}
        </span>
        <span className="panel-fold-mark">
          <PanelLines name="down" />
        </span>
      </button>
      <div className="panel-folded" hidden={!open}>
        {children}
      </div>
    </>
  );
}

/** Something that is on or off, with a picture of what it does. */
export function PanelSwitch({
  picture,
  colour,
  title,
  line,
  checked,
  onChange,
  testId,
}: {
  picture: PictureName;
  colour: string;
  title: string;
  line: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  testId: string;
}) {
  return (
    <label className="panel-switch" data-testid={`${testId}-field`}>
      <PanelPicture name={picture} colour={colour} size={40} />
      <span className="panel-words">
        <strong>{title}</strong>
        <span className="panel-line">{line}</span>
      </span>
      <input
        type="checkbox"
        role="switch"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        data-testid={testId}
      />
    </label>
  );
}

/**
 * The robot on the mat, a card on every tab while there is none: pressing it anywhere opens the
 * device's own list of the robots from the Robots page. With no robot there yet, it leads to that
 * page.
 */
export function RobotCard({
  robots,
  robot,
  onChoose,
}: {
  robots: readonly RobotProfile[];
  robot: RobotProfile | null;
  onChoose: (id: string) => void;
}) {
  const words = useWords();
  const inside = (name: string, line: string, mark: PanelPictureName) => (
    <>
      <PanelPicture name="robot" colour={PANEL_COLOURS.robot} />
      <span className="panel-words">
        <strong>{name}</strong>
        <span className="panel-line">{line}</span>
      </span>
      <span className="panel-card-mark">
        <PanelLines name={mark} />
      </span>
    </>
  );
  if (robots.length === 0) {
    return (
      <Link href="/robot" className="panel-card panel-card-robot" data-testid="mat-robot-make">
        {inside(words('mats.makeRobot'), words('mats.makeRobotLine'), 'plus')}
      </Link>
    );
  }
  return (
    <div className="panel-card panel-card-robot">
      <select
        value={robot?.id ?? ''}
        aria-label={words('mats.chooseRobot')}
        onChange={(event) => onChoose(event.target.value)}
        data-testid="mat-robot-choice"
      >
        <option value="">{words('mats.noRobot')}</option>
        {robots.map((each) => (
          <option key={each.id} value={each.id}>
            {each.name}
          </option>
        ))}
      </select>
      <span className="panel-card-ring" />
      {robot
        ? inside(robot.name, words('mats.changeRobotLine'), 'pencil')
        : inside(words('mats.chooseRobot'), words('mats.chooseRobotLine'), 'plus')}
    </div>
  );
}

/** The longest side of the mat's little picture, in pixels at the usual size. */
const SMALL_MAT = { width: 84, height: 48 } as const;

/** The mat's own picture, small, beside its name. */
export function SmallMat({
  picture,
  widthMm,
  heightMm,
}: {
  picture: ImageBitmap | null;
  widthMm: number;
  heightMm: number;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const scale = Math.min(SMALL_MAT.width / widthMm, SMALL_MAT.height / heightMm);
  const width = Math.max(8, Math.round(widthMm * scale));
  const height = Math.max(8, Math.round(heightMm * scale));
  useEffect(() => {
    const context = canvas.current?.getContext('2d');
    if (!context) return;
    context.clearRect(0, 0, width * 2, height * 2);
    if (!picture) return;
    context.imageSmoothingQuality = 'high';
    context.drawImage(picture, 0, 0, width * 2, height * 2);
  }, [picture, width, height]);
  return (
    <canvas
      ref={canvas}
      className="panel-mat"
      width={width * 2}
      height={height * 2}
      style={{ width, height }}
      aria-hidden="true"
    />
  );
}
