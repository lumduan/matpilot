import { describe, expect, it } from 'vitest';
import {
  READING_HINTS,
  hintsNow,
  judgedRight,
  keptJudgement,
  outcomeOf,
  settles,
} from './ai-answer';
import type { Level } from './level';
import { programShape, programWorkspace } from './program';
import { ALL_LEVELS } from './projects';

const judges: readonly Level[] = ALL_LEVELS.filter((level) => level.kind === 'judge');
const OUTCOMES = ['caught', 'fooled', 'trusted', 'doubted'] as const;

describe('judging an AI’s answer', () => {
  it('celebrates the child’s judgement, not the AI’s program', () => {
    expect(outcomeOf({ right: false }, 'no')).toBe('caught');
    expect(outcomeOf({ right: false }, 'yes')).toBe('fooled');
    expect(outcomeOf({ right: true }, 'yes')).toBe('trusted');
    expect(outcomeOf({ right: true }, 'no')).toBe('doubted');
    expect(OUTCOMES.filter(judgedRight)).toEqual(['caught', 'trusted']);
  });

  it('asks again only after a right answer was doubted: there is nothing to mend in it', () => {
    expect(OUTCOMES.filter(settles)).toEqual(['caught', 'fooled', 'trusted']);
  });

  it('counts a kept answer only when it could have settled the question, and asks again else', () => {
    const wrong = { right: false };
    const right = { right: true };
    expect([keptJudgement(wrong, 'yes'), keptJudgement(wrong, 'no')]).toEqual(['yes', 'no']);
    expect([keptJudgement(right, 'yes'), keptJudgement(right, 'no')]).toEqual(['yes', undefined]);
    expect([keptJudgement(wrong, undefined), keptJudgement(undefined, 'no')]).toEqual([
      undefined,
      undefined,
    ]);
  });

  it('offers only the hints about reading before the robot has run the program', () => {
    expect(hintsNow(['read', 'mend', 'answer'], true)).toEqual(['read']);
    expect(hintsNow(['read', 'mend', 'answer'], false)).toEqual(['read', 'mend', 'answer']);
  });
});

describe('the judge levels', () => {
  it('has both kinds of answer, so that No is not always the one to press', () => {
    const right = judges.filter((level) => level.aiAnswer?.right).length;
    expect(right, 'right answers').toBeGreaterThan(1);
    expect(judges.length - right, 'wrong answers').toBeGreaterThan(1);
  });

  it('has an AI answer on every judge level, and on no other', () => {
    for (const level of ALL_LEVELS) {
      expect(level.aiAnswer !== undefined, level.id).toBe(level.kind === 'judge');
    }
  });

  it('says the same goal and the same reading hint on each, so none gives the answer away', () => {
    for (const level of judges) {
      expect(level.goal, level.id).toBe(judges[0]!.goal);
      expect(hintsNow(level.hints, true), level.id).toEqual(hintsNow(judges[0]!.hints, true));
      expect(level.hints.length, level.id).toBeGreaterThan(READING_HINTS);
    }
  });

  it('names no company, and the AI is no pretend person', () => {
    const words = JSON.stringify(judges.map((level) => [level.aiAnswer, level.story, level.hints]));
    expect(words).not.toMatch(/claude|anthropic|openai|gpt|gemini|google|copilot|deepseek/i);
    expect(words).not.toMatch(/\bI\b|\bI’m\b/);
  });

  it('starts with the whole answer in the blocks: a right one is its own solution', () => {
    for (const level of judges) {
      const { blocks } = programShape(programWorkspace(level.program));
      expect(blocks.length, level.id).toBeGreaterThan(1);
      if (level.aiAnswer!.right) expect(level.solution).toEqual(level.program);
      else expect(level.solution).not.toEqual(level.program);
    }
  });
});
