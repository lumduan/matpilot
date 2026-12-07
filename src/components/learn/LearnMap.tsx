'use client';

import Link from 'next/link';
import { useRef, useState } from 'react';
import { Icon } from '@/components/Icon';
import { StudioBrand } from '@/components/StudioNav';
import { useLearnProgress } from '@/hooks/useLearn';
import { LEVELS, UNITS, levelNumber } from '@/lib/learn/course';
import { TRADEMARK_DISCLAIMER } from '@/lib/project';
import {
  MAX_PROGRESS_FILE_BYTES,
  levelProgress,
  nextToDo,
  passedCount,
  unitResult,
} from '@/lib/learn/progress';
import { Certificate } from './Certificate';
import { LevelThumb } from './LevelThumb';
import { OwnLevels } from './OwnLevels';
import { Stars } from './Stars';

/**
 * The Learn course's map (ADR 0022): its units in order, each level a bubble with its stars, and
 * the next level to do marked. Every level can be opened; nothing is locked.
 */
export function LearnMap() {
  const { progress, loaded, saveFile, loadFile } = useLearnProgress();
  const [fileNote, setFileNote] = useState<{ ok: boolean; text: string } | null>(null);
  const [certificate, setCertificate] = useState<string | null>(null);
  const shownUnit = UNITS.find((unit) => unit.id === certificate) ?? null;
  const picker = useRef<HTMLInputElement>(null);
  const openFile = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > MAX_PROGRESS_FILE_BYTES) {
      setFileNote({ ok: false, text: 'This file is too large to be a Learn progress file.' });
      return;
    }
    let text: string;
    try {
      text = await file.text();
    } catch {
      setFileNote({ ok: false, text: 'This file could not be read.' });
      return;
    }
    const result = loadFile(text);
    setFileNote(
      result.ok
        ? {
            ok: true,
            text: `Loaded “${file.name}”: ${passedCount(result.progress) === 1 ? 'one level' : `${passedCount(result.progress)} levels`} passed in it. For each level, the better of this browser’s and the file’s is kept.`,
          }
        : { ok: false, text: result.message },
    );
  };
  const current = loaded
    ? nextToDo(
        progress,
        LEVELS.map((level) => level.id),
      )
    : null;
  const passed = LEVELS.filter((level) => levelProgress(progress, level.id).passed).length;
  return (
    <main className="learn-map" data-testid="learn-map">
      <header className="studio-bar">
        <StudioBrand current="learn" />
      </header>
      <div className="learn-map-body">
        <section className="learn-intro">
          <h2>Learn to program a robot, one level at a time</h2>
          <p>
            Each level is a small problem for the claw robot on a mat: a parcel to deliver, a house
            to reach, a bug to fix. Use the blocks, press Run, and watch the robot in 3D. The same
            program runs on the real robot. The course builds up to a WRO RoboMission style mission.
          </p>
          <p className="field-hint" data-testid="learn-count">
            {passed} of {LEVELS.length} levels passed. Your progress stays in this browser: save it
            to a file to keep it safe, or to carry on at another computer.
          </p>
          {current && (
            <Link
              href={`/learn/${current}`}
              className="button button-primary"
              data-testid="learn-continue"
            >
              {passed === 0 ? 'Start' : 'Carry on'}
            </Link>
          )}
          <div className="learn-progress-file">
            <button
              type="button"
              className="button button-small"
              onClick={saveFile}
              disabled={!loaded}
              data-testid="learn-save-progress"
            >
              Save progress to a file
            </button>
            <button
              type="button"
              className="button button-small"
              onClick={() => picker.current?.click()}
              disabled={!loaded}
              data-testid="learn-load-progress"
            >
              Load progress from a file
            </button>
            <input
              ref={picker}
              type="file"
              accept=".json,application/json"
              hidden
              onChange={(event) => {
                void openFile(event.target.files?.[0]);
                event.target.value = '';
              }}
              data-testid="learn-progress-input"
            />
          </div>
          {fileNote && (
            <p
              className={`notice ${fileNote.ok ? 'notice-ok' : 'notice-error'}`}
              role="status"
              data-testid="learn-progress-note"
            >
              {fileNote.text}
            </p>
          )}
        </section>
        {UNITS.map((unit) => (
          <section key={unit.id} className="learn-unit-row" aria-labelledby={`unit-${unit.id}`}>
            <h3 id={`unit-${unit.id}`}>
              <span className="learn-unit-number">{unit.number}</span> {unit.title}
              {unit.levels.length > 0 && (
                <UnitProgress
                  done={
                    unitResult(
                      progress,
                      unit.levels.map((level) => level.id),
                    ).passed
                  }
                  of={unit.levels.length}
                />
              )}
              {unitResult(
                progress,
                unit.levels.map((level) => level.id),
              ).done && (
                <button
                  type="button"
                  className="button button-small learn-certificate-open"
                  onClick={() => setCertificate(unit.id)}
                  data-testid={`learn-certificate-${unit.id}`}
                >
                  <Icon name="medal" /> Certificate
                </button>
              )}
            </h3>
            <p className="learn-unit-about">{unit.about}</p>
            {unit.levels.length === 0 ? (
              <p className="learn-coming">Coming soon.</p>
            ) : (
              <ol className="learn-bubbles">
                {unit.levels.map((level) => {
                  const mine = levelProgress(progress, level.id);
                  const state = mine.passed ? 'passed' : level.id === current ? 'current' : 'to-do';
                  return (
                    <li key={level.id}>
                      <Link
                        href={`/learn/${level.id}`}
                        className={`learn-bubble learn-bubble-${state}`}
                        data-testid={`learn-bubble-${level.id}`}
                        data-state={state}
                        aria-current={state === 'current' ? 'step' : undefined}
                      >
                        <span className="learn-thumb">
                          <LevelThumb level={level} />
                        </span>
                        <span className="learn-bubble-title">
                          <span className="learn-bubble-number">{levelNumber(level)}</span>{' '}
                          {level.title}
                        </span>
                        {mine.passed && <Stars count={mine.stars} label="your best" />}
                      </Link>
                    </li>
                  );
                })}
              </ol>
            )}
          </section>
        ))}
        <OwnLevels progress={progress} />
        {/* The map shows LEGO® robots, WRO-style tables and the Xbox controller: whose marks. */}
        <p className="muted">{TRADEMARK_DISCLAIMER}</p>
      </div>
      {shownUnit && (
        <Certificate
          unit={shownUnit}
          result={unitResult(
            progress,
            shownUnit.levels.map((level) => level.id),
          )}
          onClose={() => setCertificate(null)}
        />
      )}
    </main>
  );
}

/** How many of a unit's levels are passed: "3 of 7", and a tick when all are. */
function UnitProgress({ done, of }: { done: number; of: number }) {
  return (
    <span
      className="learn-unit-progress"
      data-done={done === of}
      role="img"
      aria-label={`${done} of ${of} levels passed`}
    >
      {done === of ? '✓ ' : ''}
      {done} of {of}
    </span>
  );
}
