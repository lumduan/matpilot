'use client';

import { useEffect, useId, useImperativeHandle, useRef, useState, type Ref } from 'react';
import { Dialog } from '@/components/Dialog';
import { Icon, type IconName } from '@/components/Icon';
import { useCopyBox, useProgramWords, type SavedProgram } from '@/hooks/useAskAi';
import type { useLevelRun } from '@/hooks/useLearn';
import { useLabelTexts, useLevelTexts, useProjectTexts } from '@/hooks/useLevelTexts';
import { useLocale, useWords } from '@/hooks/useLocale';
import type { WordKey, Words } from '@/lib/i18n/words';
import {
  ASK_KINDS,
  MAX_THOUGHT_LENGTH,
  ideaOf,
  levelAskText,
  placeAskText,
  withThought,
  withTold,
  type AskKind,
  type AskRun,
} from '@/lib/learn/ask-ai/prompt';
import { SAW, sayIt, saysIt, type Saw } from '@/lib/learn/ask-ai/say-it';
import { askRun } from '@/lib/learn/ask-ai/run';
import type { Level } from '@/lib/learn/level';
import type { WorkspaceState } from '@/lib/learn/program';
import { placeOf, type Place } from '@/lib/learn/cards';
import { say } from '@/lib/learn/said';
import { shownLevel, shownProject } from '@/lib/learn/texts';
import { HelpTile } from './HelpTile';

/**
 * Ask your own AI (the maintainer's ask of 2026-12-24): a ready-made text about the level, the
 * unit or the project, to read, change, copy and paste into an AI app the learner chose. MatPilot
 * connects to nothing and keeps nothing of it (src/lib/learn/ask-ai/prompt.ts makes the text).
 */

/** Something to ask: its words, and why it cannot be asked now, or `null`. */
interface AskOption {
  readonly id: AskKind;
  readonly off: string | null;
}

/** What can be pressed for what went wrong: a picture and a colour each, none green or red. */
const SAW_LOOK: Readonly<Record<Saw, { readonly tint: string; readonly icon: IconName }>> = {
  short: { tint: 'blue', icon: 'reachShort' },
  past: { tint: 'orange', icon: 'reachPast' },
  wrongWay: { tint: 'purple', icon: 'wrongWay' },
  nothing: { tint: 'teal', icon: 'nothing' },
  lost: { tint: 'pink', icon: 'ask' },
};

/** The dialog: what to ask, the learner's own thinking first, and the whole text to copy. */
function AskDialog<Id extends AskKind | 'place'>({
  title,
  options,
  first,
  thoughts,
  onThought,
  told,
  make,
  hasProgram,
  words,
  onClose,
}: {
  readonly title: string;
  /** What can be asked; none when there is only one thing. */
  readonly options: readonly AskOption[];
  readonly first: Id;
  /** What the learner thinks, for each thing to ask: kept while the page is open. */
  readonly thoughts: Readonly<Partial<Record<string, string>>>;
  readonly onThought: (id: Id, thought: string) => void;
  /** What the thinking helper wrote for the learner, to check and change; `null` for nothing. */
  readonly told?: string | null;
  /** The text, or `null` while the program's words load. */
  readonly make: (id: Id, thought: string) => string | null;
  /** The text has the learner's program in it, and so the names they gave. */
  readonly hasProgram: boolean;
  readonly words: Words;
  readonly onClose: () => void;
}) {
  const [id, setId] = useState<Id>(first);
  /** The texts the learner changed by hand. */
  const [edited, setEdited] = useState<Readonly<Partial<Record<string, string>>>>({});
  const box = useRef<HTMLTextAreaElement>(null);
  const { result, copy, forget } = useCopyBox(box);
  // What became of a copy is said under the buttons: brought into view on a small screen.
  const said = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (result) said.current?.scrollIntoView({ block: 'nearest' });
  }, [result]);
  const name = useId();
  const thought = thoughts[id] ?? '';
  const text = edited[id] ?? make(id, thought);
  const fromHelper = Boolean(told) && thought.includes(told!);
  const think = (next: string) => {
    forget();
    const mine = edited[id];
    if (mine !== undefined) {
      setEdited({ ...edited, [id]: withThought(mine, thought, next, words) });
    }
    onThought(id, next);
  };
  return (
    <Dialog title={title} onClose={onClose} testId="ask-ai">
      <div className="ask-ai">
        {/* With nothing to choose the focus comes here, not to the first text box, whose keyboard
            would cover the dialog on a phone. */}
        <p
          className="ask-ai-intro"
          tabIndex={-1}
          data-autofocus={options.length === 0 ? '' : undefined}
        >
          {words('askAi.intro')}
        </p>
        {options.length > 0 && (
          <fieldset className="ask-ai-kinds">
            <legend>{words('askAi.kindTitle')}</legend>
            {options.map((option) => (
              <label key={option.id} className="ask-ai-kind" data-off={option.off !== null}>
                <input
                  type="radio"
                  name={name}
                  checked={id === (option.id as string)}
                  disabled={option.off !== null}
                  onChange={() => {
                    forget();
                    setId(option.id as Id);
                  }}
                  data-autofocus={option.id === (first as string) ? '' : undefined}
                  data-testid={`ask-ai-kind-${option.id}`}
                />
                <span>
                  {words(`askAi.kind.${option.id}` as WordKey)}
                  {option.off && (
                    <span className="field-hint" data-testid={`ask-ai-off-${option.id}`}>
                      {option.off}
                    </span>
                  )}
                </span>
              </label>
            ))}
          </fieldset>
        )}
        <label className="field">
          <span className="field-label">{words(`askAi.think.${id}` as WordKey)}</span>
          <textarea
            className="field-input ask-ai-think"
            // Room to read what the helper wrote, without a second scroll bar on a phone.
            rows={fromHelper ? 9 : 2}
            value={thought}
            maxLength={MAX_THOUGHT_LENGTH}
            placeholder={words(`askAi.thinkSample.${id}` as WordKey)}
            onChange={(event) => think(event.target.value)}
            data-testid="ask-ai-think"
          />
          <span className="field-hint" data-testid="ask-ai-think-hint">
            {words(fromHelper ? 'askAi.thinkTold' : 'askAi.thinkHint')}
          </span>
        </label>
        {id === ('wrong' as string) && (
          <div className="ask-ai-saw" role="group" aria-labelledby={`${name}-saw`}>
            <p id={`${name}-saw`}>{words('askAi.saw')}</p>
            {SAW.map((saw) => {
              const sentence = words(`askAi.saw.${saw}.say`);
              return (
                <button
                  key={saw}
                  type="button"
                  className="button button-small tinted"
                  data-tint={SAW_LOOK[saw].tint}
                  aria-pressed={saysIt(thought, sentence)}
                  title={sentence}
                  onClick={() => think(sayIt(thought, sentence))}
                  data-testid={`ask-ai-saw-${saw}`}
                >
                  <Icon name={SAW_LOOK[saw].icon} /> {words(`askAi.saw.${saw}`)}
                </button>
              );
            })}
          </div>
        )}
        <div className="field">
          <label className="field-label" htmlFor={`${name}-text`}>
            {words('askAi.text')}
          </label>
          <span className="field-hint" id={`${name}-hint`}>
            {words('askAi.textHint')} {hasProgram && words('askAi.textNames')}
          </span>
          <textarea
            ref={box}
            id={`${name}-text`}
            className="field-input ask-ai-text"
            aria-describedby={`${name}-hint`}
            value={text ?? words('askAi.loading')}
            readOnly={text === null}
            onChange={(event) => {
              forget();
              setEdited({ ...edited, [id]: event.target.value });
            }}
            data-testid="ask-ai-text"
          />
        </div>
        <section className="ask-ai-safe" aria-labelledby={`${name}-safe`}>
          <h3 id={`${name}-safe`}>{words('askAi.safe')}</h3>
          <ul data-testid="ask-ai-safe">
            <li>{words('askAi.safe.sends')}</li>
            <li>{words('askAi.safe.adult')}</li>
            <li>{words('askAi.safe.private')}</li>
            <li>{words('askAi.safe.wrong')}</li>
          </ul>
        </section>
        <div className="ask-ai-copy">
          <button
            type="button"
            className="button button-primary"
            onClick={copy}
            disabled={text === null || text.trim() === ''}
            data-testid="ask-ai-copy"
          >
            <Icon name="copy" /> {words('askAi.copy')}
          </button>
          <button
            type="button"
            className="button"
            onClick={() => {
              forget();
              setEdited({ ...edited, [id]: undefined });
            }}
            disabled={edited[id] === undefined}
            data-testid="ask-ai-again"
          >
            {words('askAi.again')}
          </button>
          <p
            ref={said}
            className={`ask-ai-copied${result === 'refused' ? ' ask-ai-refused' : ''}`}
            role="status"
            data-testid="ask-ai-copied"
          >
            {result && words(result === 'copied' ? 'askAi.copied' : 'askAi.copyFailed')}
          </p>
        </div>
      </div>
    </Dialog>
  );
}

/** What the text is made from, as it was when the dialog opened. */
interface Asked {
  readonly first: AskKind;
  /** The program now, and the one the last run ran. */
  readonly now: readonly SavedProgram[];
  readonly ran: readonly SavedProgram[];
  readonly run: AskRun | null;
  /** Why it cannot ask what went wrong, or `null`. */
  readonly noRun: WordKey | null;
}

/** What the thinking helper presses: this dialog, open. */
export interface AskHandle {
  readonly open: () => void;
}

/**
 * In a level, under its hints: the button, and its dialog. A row of its own, with room for
 * another way to ask for help beside it.
 */
export function AskYourOwnAi({
  level,
  number,
  made = false,
  goal,
  run,
  passed,
  predicted,
  programOf,
  told = null,
  tile = false,
  ref,
}: {
  readonly level: Level;
  /** "4-2", "P1-2"; `null` for a level with none. */
  readonly number: string | null;
  /** A level somebody made: the text says so to the AI. */
  readonly made?: boolean;
  /** The goal in the language shown. */
  readonly goal: string;
  readonly run: ReturnType<typeof useLevelRun>;
  /** The last run passed (a predict level's choice counted). */
  readonly passed: boolean;
  /** What the page says of a predict level's wrong choice, or `null`. */
  readonly predicted: string | null;
  /** A robot's program as it is now: robot A's, or the only one's. */
  readonly programOf: (who: 'A' | 'B') => WorkspaceState;
  /** What the learner found with the thinking helper, in their own voice (../coach/tell.ts). */
  readonly told?: string | null;
  /** One of the level's help tiles (./HelpTile.tsx). */
  readonly tile?: boolean;
  /** To open it from the thinking helper. */
  readonly ref?: Ref<AskHandle>;
}) {
  const { locale, words } = useLocale();
  const shown = shownLevel(level, useLevelTexts());
  const labels = useLabelTexts();
  const label = (english: string) => labels?.[english] ?? english;
  const [asked, setAsked] = useState<Asked | null>(null);
  const [thoughts, setThoughts] = useState<Readonly<Partial<Record<string, string>>>>({});
  const guide = level.kind === 'guide';
  const programs = (): SavedProgram[] => {
    if (guide) return [];
    if (!level.partner) return [{ who: null, state: programOf('A') }];
    return (['A', 'B'] as const).map((who) => ({ who, state: programOf(who) }));
  };
  // The program a run ran, kept as the run starts: the blocks may change before the text is made.
  const latest = useRef(programs);
  const ran = useRef<readonly SavedProgram[] | null>(null);
  useEffect(() => {
    latest.current = programs;
  });
  const running = run.state.kind === 'running';
  useEffect(() => {
    if (running) ran.current = latest.current();
  }, [running]);

  const done = run.state.kind === 'done' ? run.state : null;
  const noRun: WordKey | null = guide
    ? 'askAi.off.guide'
    : running || (done && !run.finished)
      ? 'askAi.off.playing'
      : !done
        ? 'askAi.off.noRun'
        : passed
          ? 'askAi.off.passed'
          : null;
  /** What the helper wrote, once it was put into the learner's thinking: from then on it is theirs. */
  const [toldIn, setToldIn] = useState<string | null>(null);
  const open = () => {
    if (!noRun && told !== toldIn) {
      setThoughts({ ...thoughts, wrong: withTold(thoughts.wrong ?? '', toldIn, told) });
      setToldIn(told);
    }
    const now = programs();
    setAsked({
      noRun,
      first: noRun ? 'idea' : 'wrong',
      now,
      ran: ran.current ?? now,
      run:
        done && !noRun
          ? askRun(level, done.runs, {
              say: (said) => say(said, { locale, label, version: shown.version }),
              version: shown.version,
              predicted,
            })
          : null,
    });
  };
  useImperativeHandle(ref, () => ({ open }));
  return (
    <div className="ask-ai-row">
      {tile ? (
        <HelpTile
          icon="ask"
          word={words('help.ask')}
          name={words('askAi.open')}
          tone="ask"
          onPress={open}
          testId="ask-ai-open"
        />
      ) : (
        <button
          type="button"
          className="button button-small ask-ai-open"
          onClick={open}
          data-testid="ask-ai-open"
        >
          <Icon name="ask" /> {words('askAi.open')}
        </button>
      )}
      {asked && (
        <LevelAskDialog
          asked={asked}
          level={level}
          number={number}
          made={made}
          goal={goal}
          shown={shown}
          label={label}
          words={words}
          thoughts={thoughts}
          onThought={(id, thought) => setThoughts({ ...thoughts, [id]: thought })}
          told={toldIn}
          onClose={() => setAsked(null)}
        />
      )}
    </div>
  );
}

const NOTHING_RAN: Asked = {
  first: 'idea',
  now: [],
  ran: [],
  run: null,
  noRun: 'askAi.off.race',
};

/** In a race (ADR 0040): the same button and dialog, about a level with no blocks and no run. */
export function AskAboutRace({
  level,
  number,
}: {
  readonly level: Level;
  readonly number: string | null;
}) {
  const words = useWords();
  const shown = shownLevel(level, useLevelTexts());
  const [open, setOpen] = useState(false);
  const [thoughts, setThoughts] = useState<Readonly<Partial<Record<string, string>>>>({});
  return (
    <div className="ask-ai-row">
      <button
        type="button"
        className="button button-small ask-ai-open"
        onClick={() => setOpen(true)}
        data-testid="ask-ai-open"
      >
        <Icon name="ask" /> {words('askAi.open')}
      </button>
      {open && (
        <LevelAskDialog
          asked={NOTHING_RAN}
          level={level}
          number={number}
          goal={shown.goal}
          shown={shown}
          label={(english) => english}
          words={words}
          thoughts={thoughts}
          onThought={(id, thought) => setThoughts({ ...thoughts, [id]: thought })}
          onClose={() => setOpen(false)}
        />
      )}
    </div>
  );
}

function LevelAskDialog({
  asked,
  level,
  number,
  made = false,
  goal,
  shown,
  label,
  words,
  thoughts,
  onThought,
  told = null,
  onClose,
}: {
  readonly asked: Asked;
  readonly level: Level;
  readonly number: string | null;
  readonly made?: boolean;
  readonly goal: string;
  readonly shown: ReturnType<typeof shownLevel>;
  readonly label: (english: string) => string;
  readonly words: Words;
  readonly thoughts: Readonly<Partial<Record<string, string>>>;
  readonly onThought: (id: AskKind, thought: string) => void;
  readonly told?: string | null;
  readonly onClose: () => void;
}) {
  const now = useProgramWords(asked.now);
  const ran = useProgramWords(asked.ran);
  const place = placeOf(level);
  const id = place && (place.kind === 'unit' ? place.unit.id : place.project.id);
  return (
    <AskDialog<AskKind>
      title={words('askAi.open')}
      options={ASK_KINDS.map((kind) => ({
        id: kind,
        off: kind === 'wrong' && asked.noRun ? words(asked.noRun) : null,
      }))}
      first={asked.first}
      thoughts={thoughts}
      onThought={onThought}
      told={told}
      make={(kind, thought) => {
        const programs = kind === 'wrong' ? ran : now;
        return (
          programs &&
          levelAskText({
            kind,
            words,
            level,
            shown,
            goal,
            number,
            made,
            idea: id && ideaOf(id, words),
            label,
            programs,
            run: asked.run,
            thought,
          })
        );
      }}
      hasProgram={asked.now.length > 0}
      words={words}
      onClose={onClose}
    />
  );
}

/** On a unit's row of the map and on a project's page: a text about the idea of the whole of it. */
export function AskAboutPlace({
  place,
  short = false,
}: {
  readonly place: Place;
  /** On the map: a small button with a word or two; its whole name for a screen reader. */
  readonly short?: boolean;
}) {
  const words = useWords();
  const projectTexts = useProjectTexts();
  const [open, setOpen] = useState(false);
  const [thought, setThought] = useState('');
  const id = place.kind === 'unit' ? place.unit.id : place.project.id;
  const project = place.kind === 'project' ? shownProject(place.project, projectTexts) : null;
  const name = project ? project.title : words(`unit.${id}.title` as WordKey);
  const title =
    place.kind === 'unit'
      ? `${words('level.unit', { n: place.unit.number })} · ${name}`
      : `${words('level.project', { n: place.project.number })} · ${name}`;
  return (
    <div className={short ? 'ask-ai-row ask-ai-short' : 'ask-ai-row'}>
      <button
        type="button"
        className={short ? 'learn-tool ask-ai-open' : 'button button-small ask-ai-open'}
        aria-label={words('askAi.openFor', { title: name })}
        title={short ? words('askAi.open') : undefined}
        onClick={() => setOpen(true)}
        data-testid={`ask-ai-open-${id}`}
      >
        <Icon name="ask" /> <span>{words(short ? 'askAi.short' : 'askAi.open')}</span>
      </button>
      {open && (
        <AskDialog<'place'>
          title={words('askAi.openFor', { title: name })}
          options={[]}
          first="place"
          thoughts={{ place: thought }}
          onThought={(_, next) => setThought(next)}
          make={(_, mine) =>
            placeAskText({
              words,
              title,
              about: project ? project.about : words(`unit.${id}.about` as WordKey),
              ...(project ? { realThing: project.realThing } : {}),
              idea: ideaOf(id, words),
              thought: mine,
            })
          }
          hasProgram={false}
          words={words}
          onClose={() => setOpen(false)}
        />
      )}
    </div>
  );
}
