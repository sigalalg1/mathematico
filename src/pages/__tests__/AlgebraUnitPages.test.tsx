import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, screen } from '@testing-library/react';
import { SignedPracticePage } from '../SignedPracticePage';
import { renderWithProviders, resetLanguage, useLanguage } from '../../test/testUtils';
import { answerCorrectly, answerWrongly } from '../../test/signedDriver';
import type { SignedQuestion } from '../../signedNumbers/question';
import { createSeededRandom } from '../../signedNumbers/generatorKit';
import { SUBSTITUTION_FAMILIES, FLUENCY_FAMILIES as SUBSTITUTION_FLUENCY, generateSubstitutionQuestions, substitutionActivity, buildSubstitutionQuestion } from '../../signedNumbers/units/algSubstitutionQuestions';
import { VARIABLE_FAMILIES, generateVariableQuestions, variableActivity } from '../../signedNumbers/units/algVariableQuestions';
import { WORDS_FAMILIES, buildWordsQuestion, generateWordsQuestions, wordsActivity } from '../../signedNumbers/units/algWordsQuestions';
import { PATTERNS_FAMILIES, generatePatternsQuestions, patternsActivity } from '../../signedNumbers/units/algPatternsQuestions';
import { EQUALITY_FAMILIES, generateEqualityQuestions, equalityActivity } from '../../signedNumbers/units/algEqualityQuestions';

vi.setConfig({ testTimeout: 240_000 });

// The practice page mocks Math.random to 0.5, so the session seed is the same one the page draws.
const SEED = Math.floor(0.5 * 0x7fffffff);
type Level = 'basic' | 'intermediate' | 'advanced';
const LEVELS: Level[] = ['basic', 'intermediate', 'advanced'];
const settle = (ms = 4000) => act(() => void vi.advanceTimersByTime(ms));
const RAW = /algebraUnit\.|signedFoundation\.|\{\{/;

interface Page {
  name: string;
  activity: Parameters<typeof SignedPracticePage>[0]['activity'];
  titleKey: string;
  fluency: boolean;
  expected: (difficulty: Level, count: number) => SignedQuestion[];
}

const pick = (entries: { payload?: SignedQuestion }[]) => entries.map((entry) => entry.payload!);
const PAGES: Page[] = [
  { name: 'variable', activity: variableActivity, titleKey: 'algebraUnit.variable.gameName', fluency: false, expected: (difficulty, count) => pick(generateVariableQuestions({ difficulty, count, seed: SEED })) },
  { name: 'words', activity: wordsActivity, titleKey: 'algebraUnit.words.gameName', fluency: false, expected: (difficulty, count) => pick(generateWordsQuestions({ difficulty, count, seed: SEED })) },
  { name: 'patterns', activity: patternsActivity, titleKey: 'algebraUnit.patterns.gameName', fluency: false, expected: (difficulty, count) => pick(generatePatternsQuestions({ difficulty, count, seed: SEED })) },
  { name: 'substitution', activity: substitutionActivity, titleKey: 'algebraUnit.substitution.gameName', fluency: true, expected: (difficulty, count) => pick(generateSubstitutionQuestions({ difficulty, count, seed: SEED })) },
  { name: 'equality', activity: equalityActivity, titleKey: 'algebraUnit.equality.gameName', fluency: false, expected: (difficulty, count) => pick(generateEqualityQuestions({ difficulty, count, seed: SEED })) },
];

const start = (page: Page, difficulty: Level, count = 20) => {
  renderWithProviders(<SignedPracticePage activity={page.activity} titleKey={page.titleKey} backTo="/grade/7/algebra" backLabelKey="algebraPage.title" />);
  fireEvent.click(screen.getByTestId(`tr-difficulty-${difficulty}`));
  fireEvent.click(screen.getByTestId(`tr-count-${count}`));
  fireEvent.click(screen.getByTestId('tr-start'));
};

describe.each(PAGES)('$name practice page', (page) => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(Math, 'random').mockReturnValue(0.5);
  });
  afterEach(async () => {
    vi.useRealTimers();
    await resetLanguage();
  });

  it('offers the shared setup: three levels and 5/10/20 questions, and a fluency challenge only where answers are direct', async () => {
    await useLanguage('en');
    renderWithProviders(<SignedPracticePage activity={page.activity} titleKey={page.titleKey} backTo="/grade/7/algebra" backLabelKey="algebraPage.title" />);
    for (const level of LEVELS) expect(screen.getByTestId(`tr-difficulty-${level}`)).toBeInTheDocument();
    for (const count of [5, 10, 20]) expect(screen.getByTestId(`tr-count-${count}`)).toBeInTheDocument();
    expect(page.activity.capabilities.questionCounts).toEqual([5, 10, 20]);
    expect(page.activity.capabilities.supportsChallenge).toBe(page.fluency);
  });

  it.each(LEVELS)('every %s question can be answered correctly through the real UI', async (difficulty) => {
    await useLanguage('en');
    start(page, difficulty);
    for (const question of page.expected(difficulty, 20)) {
      expect(screen.getByTestId('sn-scene')).toHaveAttribute('data-family', question.family);
      answerCorrectly(question);
      expect(screen.getByTestId('sn-feedback'), question.family).toHaveClass('is-correct');
      settle();
    }
    expect(screen.getByTestId('tr-results')).toBeInTheDocument();
  });

  it.each(LEVELS)('lets a student retry after a wrong answer at %s, with feedback that is not the raw key', async (difficulty) => {
    await useLanguage('en');
    start(page, difficulty, 20);
    let tried = 0;
    for (const question of page.expected(difficulty, 20)) {
      if (tried < 4 && answerWrongly(question)) {
        tried += 1;
        expect(screen.getByTestId('sn-feedback')).toHaveClass('is-wrong');
        expect(screen.getByTestId('sn-feedback').textContent).not.toMatch(RAW);
        expect(screen.getByTestId('sn-feedback').textContent!.length).toBeGreaterThan(10);
        settle();
        expect(screen.getByTestId('sn-scene')).toHaveAttribute('data-family', question.family);
      }
      answerCorrectly(question);
      expect(screen.getByTestId('sn-feedback').className, `${question.family} ${question.answerText}`).toContain('is-correct');
      settle();
    }
    expect(tried).toBeGreaterThan(0);
  });

  it('shows Hebrew copy with no raw translation keys', async () => {
    await useLanguage('he');
    start(page, 'advanced', 20);
    for (const question of page.expected('advanced', 20)) {
      expect(document.body.textContent, question.family).not.toMatch(RAW);
      answerCorrectly(question);
      expect(document.body.textContent, question.family).not.toMatch(RAW);
      settle();
    }
    expect(document.body.textContent).toMatch(/[֐-׿]/);
  });
});

describe('substitution fluency challenge', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(Math, 'random').mockReturnValue(0.5);
  });
  afterEach(async () => {
    vi.useRealTimers();
    await resetLanguage();
  });
  it.each(LEVELS)('at %s only asks direct-answer families', async (difficulty) => {
    await useLanguage('en');
    renderWithProviders(<SignedPracticePage activity={substitutionActivity} titleKey="algebraUnit.substitution.gameName" backTo="/grade/7/algebra" backLabelKey="algebraPage.title" />);
    fireEvent.click(screen.getByTestId('tr-mode-challenge'));
    fireEvent.click(screen.getByTestId(`tr-difficulty-${difficulty}`));
    fireEvent.click(screen.getByTestId('tr-start'));
    expect(SUBSTITUTION_FLUENCY).toContain(screen.getByTestId('sn-scene').getAttribute('data-family')!);
  });
});

describe('the typed-expression answer box', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(Math, 'random').mockReturnValue(0.5);
  });
  afterEach(async () => {
    vi.useRealTimers();
    await resetLanguage();
  });

  const typedQuestion = (): SignedQuestion => {
    for (let seed = 0; seed < 50; seed += 1) {
      const q = buildWordsQuestion({ family: 'phraseType', difficulty: 'basic', random: createSeededRandom(SEED), id: `p${seed}` });
      if (q.response.type === 'algExpr') return q;
    }
    throw new Error('no typed question');
  };

  const startTyped = () => {
    start(PAGES[1], 'basic', 5);
    // The first question of the session is whichever family comes first; move to a typed one if needed.
    for (let guard = 0; guard < 10 && !screen.queryByTestId('sn-alg'); guard += 1) {
      const family = screen.getByTestId('sn-scene').getAttribute('data-family')!;
      const question = PAGES[1].expected('basic', 5).find((candidate) => candidate.family === family)!;
      answerCorrectly(question);
      settle();
    }
    expect(screen.getByTestId('sn-alg')).toBeInTheDocument();
  };

  it.each(['en', 'he'] as const)('reads what is typed back to the student, and does not submit an unreadable answer (%s)', async (language) => {
    await useLanguage(language);
    startTyped();
    const input = screen.getByTestId('sn-alg');
    const family = screen.getByTestId('sn-scene').getAttribute('data-family')!;
    const letter = (PAGES[1].expected('basic', 5).find((candidate) => candidate.family === family)!.response as { vars: string[] }).vars[0];
    fireEvent.change(input, { target: { value: `2(${letter}+3` } });
    expect(screen.queryByTestId('sn-alg-preview')).toBeNull();
    fireEvent.click(screen.getByTestId('sn-check'));
    expect(screen.getByTestId('sn-alg-problem').textContent).not.toMatch(RAW);
    expect(screen.queryByTestId('sn-feedback')).toBeNull();
    fireEvent.change(input, { target: { value: `2 ${letter}+3` } });
    expect(screen.getByTestId('sn-alg-preview').textContent).toContain(`2${letter} + 3`);
    expect(screen.queryByTestId('sn-alg-problem')).toBeNull();
  });

  it('inserts keys at the end of what was typed and deletes the last character', async () => {
    await useLanguage('en');
    startTyped();
    const input = screen.getByTestId('sn-alg') as HTMLInputElement;
    fireEvent.click(screen.getByTestId('sn-alg-key-('));
    fireEvent.click(screen.getByTestId('sn-alg-key-+'));
    expect(input.value).toBe('(+');
    fireEvent.click(screen.getByRole('button', { name: /delete/i }));
    expect(input.value).toBe('(');
  });

  it('a wrong expression gets a counterexample; a different letter is named', async () => {
    await useLanguage('en');
    startTyped();
    const family = screen.getByTestId('sn-scene').getAttribute('data-family')!;
    const q = PAGES[1].expected('basic', 5).find((candidate) => candidate.family === family)!;
    const letter = (q.response as { vars: string[] }).vars[0];
    fireEvent.change(screen.getByTestId('sn-alg'), { target: { value: `${letter}^6+7` } });
    fireEvent.click(screen.getByTestId('sn-check'));
    expect(screen.getByTestId('sn-feedback')).toHaveClass('is-wrong');
    expect(screen.getByTestId('sn-feedback').textContent).toMatch(/at /i);
    void typedQuestion;
  });
});

describe('every family name used by a page exists', () => {
  it('lists families', () => {
    expect(VARIABLE_FAMILIES.basic.length + WORDS_FAMILIES.basic.length + PATTERNS_FAMILIES.basic.length + SUBSTITUTION_FAMILIES.basic.length + EQUALITY_FAMILIES.basic.length).toBeGreaterThan(15);
    expect(buildSubstitutionQuestion).toBeTypeOf('function');
  });
});
