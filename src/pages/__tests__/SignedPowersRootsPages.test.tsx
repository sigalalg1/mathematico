import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, screen } from '@testing-library/react';
import { SignedPracticePage } from '../SignedPracticePage';
import { renderWithProviders, resetLanguage, useLanguage } from '../../test/testUtils';
import { answerCorrectly, answerWrongly } from '../../test/signedDriver';
import type { SignedQuestion } from '../../signedNumbers/question';
import { FLUENCY_FAMILIES as POWERS_FLUENCY, generatePowersQuestions, powersActivity } from '../../signedNumbers/units/powersQuestions';
import { FLUENCY_FAMILIES as ROOTS_FLUENCY, generateRootsQuestions, rootsActivity } from '../../signedNumbers/units/rootsQuestions';

vi.setConfig({ testTimeout: 180_000 });

// The practice page mocks Math.random to 0.5, so the session seed is the same one the page draws.
const SEED = Math.floor(0.5 * 0x7fffffff);
type Level = 'basic' | 'intermediate' | 'advanced';
const LEVELS: Level[] = ['basic', 'intermediate', 'advanced'];
const settle = (ms = 4000) => act(() => void vi.advanceTimersByTime(ms));

interface Page {
  name: string;
  activity: Parameters<typeof SignedPracticePage>[0]['activity'];
  titleKey: string;
  expected: (difficulty: Level, count: number) => SignedQuestion[];
}

const pick = (entries: { payload?: SignedQuestion }[]) => entries.map((entry) => entry.payload!);
const FLUENCY: Record<string, string[]> = { powers: POWERS_FLUENCY, 'square roots': ROOTS_FLUENCY };
const PAGES: Page[] = [
  { name: 'powers', activity: powersActivity, titleKey: 'signedFoundation.powers.gameName', expected: (difficulty, count) => pick(generatePowersQuestions({ difficulty, count, seed: SEED })) },
  { name: 'square roots', activity: rootsActivity, titleKey: 'signedFoundation.roots.gameName', expected: (difficulty, count) => pick(generateRootsQuestions({ difficulty, count, seed: SEED })) },
];

const start = (page: Page, difficulty: Level, count = 20) => {
  renderWithProviders(<SignedPracticePage activity={page.activity} titleKey={page.titleKey} />);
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

  it('offers the shared setup: three levels, 5/10/20 questions, optional fluency', async () => {
    await useLanguage('en');
    renderWithProviders(<SignedPracticePage activity={page.activity} titleKey={page.titleKey} />);
    for (const level of LEVELS) expect(screen.getByTestId(`tr-difficulty-${level}`)).toBeInTheDocument();
    for (const count of [5, 10, 20]) expect(screen.getByTestId(`tr-count-${count}`)).toBeInTheDocument();
    expect(page.activity.capabilities.questionCounts).toEqual([5, 10, 20]);
    expect(page.activity.capabilities.supportsChallenge).toBe(true);
    expect(page.activity.capabilities.challengeQuestionCounts.length).toBeGreaterThan(0);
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
      if (tried < 3 && answerWrongly(question)) {
        tried += 1;
        expect(screen.getByTestId('sn-feedback')).toHaveClass('is-wrong');
        expect(screen.getByTestId('sn-feedback').textContent).not.toMatch(/signedFoundation\.|\{\{/);
        settle();
        expect(screen.getByTestId('sn-scene')).toHaveAttribute('data-family', question.family);
      }
      answerCorrectly(question);
      expect(screen.getByTestId('sn-feedback')).toHaveClass('is-correct');
      settle();
    }
    expect(tried).toBeGreaterThan(0);
  });

  it('shows Hebrew copy with no raw translation keys', async () => {
    await useLanguage('he');
    start(page, 'advanced', 20);
    for (const question of page.expected('advanced', 20)) {
      expect(document.body.textContent, question.family).not.toMatch(/signedFoundation\.|\{\{/);
      answerCorrectly(question);
      expect(document.body.textContent, question.family).not.toMatch(/signedFoundation\.|\{\{/);
      settle();
    }
    expect(document.body.textContent).toMatch(/[֐-׿]/);
  });

  it.each(LEVELS)('the fluency challenge at %s only asks direct-answer families', async (difficulty) => {
    await useLanguage('en');
    renderWithProviders(<SignedPracticePage activity={page.activity} titleKey={page.titleKey} />);
    fireEvent.click(screen.getByTestId('tr-mode-challenge'));
    fireEvent.click(screen.getByTestId(`tr-difficulty-${difficulty}`));
    fireEvent.click(screen.getByTestId('tr-start'));
    const family = screen.getByTestId('sn-scene').getAttribute('data-family')!;
    expect(FLUENCY[page.name]).toContain(family);
  });
});
