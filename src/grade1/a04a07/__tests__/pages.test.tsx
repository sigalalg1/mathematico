import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, screen, within } from '@testing-library/react';
import { renderWithProviders, resetLanguage, routeReady, useLanguage } from '../../../test/testUtils';
import i18n from '../../../i18n';
import App from '../../../App';
import { seededSession, type Grade1UnitConfig } from '../common';
import { NUMBERS_TO_20_CONFIG } from '../numbersTo20';
import { ADD_SUB_TO_20_CONFIG } from '../addSubTo20';
import { FIRST_COMPOUND_CONFIG } from '../firstCompound';
import { WORD_PROBLEMS_CONFIG } from '../wordProblems';
import { getTrainingActivity } from '../../../training/registry';
import { grades } from '../../../data/grades';
import { getTopicsForGrade } from '../../../data/topics';
import { GRADE1_A04_A07_PATHS as P } from '../registry';

/** With `Math.random` pinned the session seed is fixed, so the test can know every answer from the engine itself. */
const PINNED_SEED = Math.floor(0.5 * 0xffffffff);

const CASES: [string, string, Grade1UnitConfig, string][] = [
  ['A04', P.numbersTo20, NUMBERS_TO_20_CONFIG, 'basic'],
  ['A05', P.addSubTo20Practice, ADD_SUB_TO_20_CONFIG, 'basic'],
  ['A06', P.firstCompound, FIRST_COMPOUND_CONFIG, 'basic'],
  ['A07', P.wordProblems, WORD_PROBLEMS_CONFIG, 'basic'],
];

describe('Grade 1 A04-A07 pages', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.useFakeTimers();
    vi.spyOn(Math, 'random').mockReturnValue(0.5);
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    vi.useRealTimers();
    await resetLanguage();
  });

  it('makes Grade 1 visible with its four topics, registered in the training registry', async () => {
    expect(grades.find((g) => g.id === 1)?.enabled).toBe(true);
    const ids = getTopicsForGrade(1).map((t) => t.id);
    for (const id of ['grade1NumbersTo20', 'grade1AddSubTo20', 'grade1FirstCompound', 'grade1WordProblems']) expect(ids).toContain(id);
    for (const [, , config] of CASES) expect(getTrainingActivity(config.id)?.id).toBe(config.id);
    renderWithProviders(<App />, ['/grade/1']);
    await routeReady();
    for (const topic of getTopicsForGrade(1)) expect(screen.getByText(i18n.t(`topics.${topic.id}.name`))).toBeInTheDocument();
  });

  it.each(CASES)('%s: plays a complete practice and reaches the results screen', async (_id, route, config, level) => {
    renderWithProviders(<App />, [route]);
    await routeReady();
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(i18n.t(`${config.i18nPrefix}.gameName`));
    // A first-grader is never raced: no challenge mode offered.
    expect(screen.queryByTestId('tr-mode-challenge')).toBeNull();
    fireEvent.click(screen.getByTestId('tr-count-5'));
    fireEvent.click(screen.getByTestId('tr-start'));

    const expected = seededSession(config, level, 5, PINNED_SEED);
    for (const q of expected) {
      const view = screen.getByTestId('g1-question');
      expect(view).toBeInTheDocument();
      const options = within(view).getAllByRole('button');
      expect(options.map((o) => o.getAttribute('data-testid'))).toEqual(q.options.map((o) => `tr-option-${o}`));
      for (const o of options) expect(o.className).toContain('g1-option');
      fireEvent.click(screen.getByTestId(`tr-option-${q.answer}`));
      expect(screen.getByTestId('g1-feedback')).toHaveAttribute('data-outcome', 'correct');
      act(() => vi.advanceTimersByTime(1100));
    }
    expect(screen.queryByTestId('g1-question')).toBeNull();
    expect(screen.getByTestId('tr-results')).toBeInTheDocument();
  });

  it('a wrong answer is marked with an icon and text, then retried in place', async () => {
    renderWithProviders(<App />, [P.numbersTo20]);
    await routeReady();
    fireEvent.click(screen.getByTestId('tr-start'));
    const q = seededSession(NUMBERS_TO_20_CONFIG, 'basic', 10, PINNED_SEED)[0];
    const wrong = q.options.find((o) => o !== q.answer)!;
    fireEvent.click(screen.getByTestId(`tr-option-${wrong}`));
    const feedback = screen.getByTestId('g1-feedback');
    expect(feedback).toHaveAttribute('data-outcome', 'wrong');
    expect(feedback).toHaveTextContent('✕');
    expect(feedback).toHaveTextContent(i18n.t('primary.practice.feedbackWrong'));
    expect(screen.getByTestId(`tr-option-${wrong}`)).toHaveTextContent('✕');
    expect(screen.getByTestId(`tr-option-${q.answer}`)).toHaveTextContent('✓');
    act(() => vi.advanceTimersByTime(2300));
    // Same question, answerable again.
    expect(screen.getByTestId(`tr-option-${q.answer}`)).not.toBeDisabled();
    fireEvent.click(screen.getByTestId(`tr-option-${q.answer}`));
    expect(screen.getByTestId('g1-feedback')).toHaveAttribute('data-outcome', 'correct');
  });

  it('A05 lesson walks three steps with number lines, then links to the practice', async () => {
    renderWithProviders(<App />, [P.addSubTo20]);
    await routeReady();
    expect(screen.getByTestId('g1-lesson-step-add')).toBeInTheDocument();
    expect(screen.getAllByTestId('g1-hop')).toHaveLength(2);
    fireEvent.click(screen.getByTestId('g1-lesson-next'));
    expect(screen.getByTestId('g1-lesson-step-sub')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('g1-lesson-next'));
    expect(screen.getByTestId('g1-lesson-step-doubles')).toBeInTheDocument();
    expect(screen.queryByTestId('g1-lesson-next')).toBeNull();
    expect(screen.getByTestId('g1-lesson-practice')).toHaveAttribute('href', P.addSubTo20Practice);
  });

  it('renders in English too, with expressions kept left to right', async () => {
    await useLanguage('en');
    renderWithProviders(<App />, [P.firstCompound]);
    await routeReady();
    fireEvent.click(screen.getByTestId('tr-start'));
    const view = screen.getByTestId('g1-question');
    for (const math of view.querySelectorAll('.g1-option .math-text, .g1-equation')) expect(math).toHaveAttribute('dir', 'ltr');
    expect(view.querySelectorAll('.g1-option .math-text').length).toBeGreaterThan(1);
    expect(view.querySelector('.g1-text')?.textContent).toMatch(/[A-Za-z]/);
  });
});
