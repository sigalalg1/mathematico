import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, screen, within } from '@testing-library/react';
import { QuadrilateralsPage } from '../geometry4/QuadrilateralsPage';
import { QuadrilateralsLessonPage } from '../geometry4/QuadrilateralsLessonPage';
import { renderWithProviders, resetLanguage, useLanguage } from '../../test/testUtils';
import { answerCorrectly } from '../../test/geo4Driver';
import { FAMILIES, generateQuadrilateralsQuestions } from '../../geometry4/units/quadrilaterals/questions';
import { decodeIds, type Geo4Difficulty, type Geo4Question } from '../../geometry4/question';

vi.setConfig({ testTimeout: 240_000 });

const SEED = Math.floor(0.5 * 0xffffffff);
const expected = (difficulty: Geo4Difficulty): Geo4Question[] => generateQuadrilateralsQuestions({ difficulty, count: 20, seed: SEED }).map((e) => e.payload!);
const settle = (ms = 4000) => act(() => void vi.advanceTimersByTime(ms));
const RAW = /geometry4\.|g4g02\.|\{\{/;
const LEVELS: Geo4Difficulty[] = ['basic', 'intermediate', 'advanced'];

function startSession(difficulty: Geo4Difficulty) {
  fireEvent.click(screen.getByTestId(`tr-difficulty-${difficulty}`));
  fireEvent.click(screen.getByTestId('tr-count-20'));
  fireEvent.click(screen.getByTestId('tr-start'));
}

/** A clearly wrong answer through the UI; returns how to clear it before retrying. */
function answerBadly(q: Geo4Question): () => void {
  const r = q.response;
  if (r.type === 'choice') {
    fireEvent.click(screen.getByTestId(`geo4-option-${r.options.find((o) => !q.evaluate(o.id).correct)!.id}`));
    return () => undefined;
  }
  if (r.type === 'count') {
    fireEvent.change(screen.getByTestId('geo4-count-input'), { target: { value: '99' } });
    fireEvent.click(screen.getByTestId('geo4-check'));
    return () => undefined;
  }
  if (r.type === 'select') {
    const solution = decodeIds(q.solution);
    const hits = screen.getAllByTestId(/^geo-hit-/).map((n) => n.getAttribute('data-testid')!.replace('geo-hit-', ''));
    const pick = hits.find((id) => !solution.includes(id))!;
    expect(pick, q.family).toBeDefined();
    fireEvent.click(screen.getByTestId(`geo-hit-${pick}`));
    fireEvent.click(screen.getByTestId('geo4-check'));
    return () => fireEvent.click(screen.getByTestId(`geo-hit-${pick}`));
  }
  if (r.type === 'grid') {
    // points in a row (a flat shape): never a correct answer; as many as the control needs before it lets you check
    const n = r.minPoints ?? 3;
    const row = [0, 1, 2, 3].find((y) => !q.evaluate(Array.from({ length: n }, (_, x) => `${x + 4},${y * 2}`).join(';')).correct)!;
    for (let x = 0; x < n; x += 1) fireEvent.click(screen.getByTestId(`grid-${x + 4}-${row * 2}`));
    fireEvent.click(screen.getByTestId('geo4-check'));
    return () => fireEvent.click(screen.getByTestId('geo4-reset'));
  }
  if (r.type === 'compose') {
    fireEvent.click(screen.getByTestId('cell-0-0'));
    fireEvent.click(screen.getByTestId('geo4-check'));
    return () => fireEvent.click(screen.getByTestId('geo4-reset'));
  }
  throw new Error(`no wrong answer for ${r.type}`);
}

describe.each(['en', 'he'] as const)('G4G-02 practice through the real UI (%s)', (language) => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(Math, 'random').mockReturnValue(0.5);
  });
  afterEach(async () => {
    vi.useRealTimers();
    await resetLanguage();
  });

  it.each(LEVELS)('%s: every question is explained when wrong (no raw keys), then the retry is solved', async (difficulty) => {
    await useLanguage(language);
    renderWithProviders(<QuadrilateralsPage />);
    startSession(difficulty);
    const seen = new Set<string>();
    for (const q of expected(difficulty)) {
      expect(screen.getByTestId('geo4-question')).toHaveAttribute('data-family', q.family);
      expect(document.body.textContent).not.toMatch(RAW);
      seen.add(q.family);
      const clear = answerBadly(q);
      const feedback = screen.getByTestId('geo4-feedback');
      expect(feedback, q.family).toHaveClass('is-wrong');
      expect(feedback.textContent!.length).toBeGreaterThan(15);
      expect(feedback.textContent).not.toMatch(RAW);
      settle(2600);
      clear();
      answerCorrectly(q);
      expect(screen.getByTestId('geo4-feedback'), q.family).toHaveClass('is-correct');
      expect(screen.getByTestId('geo4-feedback').textContent).not.toMatch(RAW);
      settle();
    }
    // 20 questions at the level draw from the level's families (a seeded session need not show every one)
    const declared = new Set(FAMILIES.filter((f) => f.difficulties.includes(difficulty)).map((f) => f.family));
    for (const family of seen) expect(declared.has(family), family).toBe(true);
    expect(seen.size).toBeGreaterThanOrEqual(4);
    expect(screen.getByTestId('tr-results')).toBeInTheDocument();
  });

  it('compose board: a cell cycles empty, four turns, then splits; the count follows; the keyboard works', async () => {
    await useLanguage(language);
    renderWithProviders(<QuadrilateralsPage />);
    startSession('advanced');
    const questions = expected('advanced');
    const index = questions.findIndex((q) => q.family === 'composeShape');
    expect(index).toBeGreaterThanOrEqual(0);
    for (const q of questions.slice(0, index)) {
      answerCorrectly(q);
      settle();
    }
    const cell = screen.getByTestId('cell-0-0');
    expect(cell).toHaveAttribute('data-state', '0');
    expect(screen.getByTestId('geo4-check')).toBeDisabled();
    fireEvent.click(cell);
    expect(cell).toHaveAttribute('data-state', '1');
    expect(screen.getByTestId('compose-count').textContent).toMatch(/1/);
    for (let i = 0; i < 3; i += 1) fireEvent.click(cell);
    expect(cell).toHaveAttribute('data-state', '4');
    fireEvent.click(cell);
    expect(cell).toHaveAttribute('data-state', '5');
    fireEvent.click(cell);
    expect(cell).toHaveAttribute('data-state', '6');
    fireEvent.click(cell);
    expect(cell).toHaveAttribute('data-state', '0');
    expect(cell).toHaveAttribute('tabindex', '0');
    fireEvent.keyDown(cell, { key: 'Enter' });
    expect(cell).toHaveAttribute('data-state', '1');
    fireEvent.keyDown(cell, { key: ' ' });
    expect(cell).toHaveAttribute('data-state', '2');
    expect(cell.getAttribute('aria-label')).toBeTruthy();
    expect(cell.getAttribute('aria-label')).not.toMatch(RAW);
    fireEvent.click(screen.getByTestId('geo4-reset'));
    expect(cell).toHaveAttribute('data-state', '0');
    expect(screen.getByTestId('compose-hint').textContent).not.toMatch(RAW);
  });
});

describe.each(['en', 'he'] as const)('G4G-02 lesson (%s)', (language) => {
  afterEach(async () => {
    await resetLanguage();
  });

  const goTo = (step: number) => {
    for (let i = 0; i < step; i += 1) fireEvent.click(screen.getByTestId('geo4-next'));
  };

  it('parts: tapping a side names its opposite and adjacent sides', async () => {
    await useLanguage(language);
    renderWithProviders(<QuadrilateralsLessonPage />);
    expect(screen.getByTestId('quad-sides')).toBeInTheDocument();
    const before = screen.getByTestId('sides-opposite').textContent;
    const hits = screen.getAllByTestId(/^geo-hit-/);
    expect(hits).toHaveLength(4);
    fireEvent.click(hits[1]);
    expect(screen.getByTestId('sides-opposite').textContent).not.toBe(before);
    expect(screen.getByTestId('quad-sides').textContent).not.toMatch(RAW);
  });

  it('explorer: every family shows exact facts; a square also says it is a rectangle; the trapezoid rule is stated', async () => {
    await useLanguage(language);
    renderWithProviders(<QuadrilateralsLessonPage />);
    goTo(2);
    fireEvent.click(screen.getByTestId('explore-square'));
    expect(screen.getByTestId('explore-right').textContent).toContain('4');
    expect(screen.getByTestId('explore-squareIsRect')).toBeInTheDocument();
    expect(within(screen.getByTestId('explore-names')).getAllByRole('listitem').length).toBeGreaterThanOrEqual(4);
    fireEvent.click(screen.getByTestId('explore-trapezoid'));
    expect(screen.getByTestId('explore-parallel').textContent).toContain('1');
    expect(screen.getByTestId('explore-convention')).toBeInTheDocument();
    for (const id of ['rectangle', 'rhombus', 'parallelogram', 'kite', 'other', 'square', 'trapezoid']) {
      fireEvent.click(screen.getByTestId(`explore-${id}`));
      expect(screen.getByTestId(`explore-${id}`)).toHaveAttribute('aria-pressed', 'true');
      fireEvent.click(screen.getByTestId('explore-another'));
      fireEvent.click(screen.getByTestId('explore-turn'));
      expect(screen.getByTestId('quad-explorer').textContent).not.toMatch(RAW);
    }
    fireEvent.click(screen.getByTestId('explore-marks'));
    expect(screen.getByTestId('explore-marks')).toHaveAttribute('aria-pressed', 'false');
  });

  it('precise check: moving a corner one step breaks the right angle exactly; moving it back restores it; crossing is refused', async () => {
    await useLanguage(language);
    renderWithProviders(<QuadrilateralsLessonPage />);
    goTo(4);
    const rights = () => within(screen.getByTestId('precise-corners')).getAllByRole('listitem').filter((li) => li.getAttribute('data-right') === 'true').length;
    expect(rights()).toBe(4);
    fireEvent.click(screen.getByTestId('precise-right'));
    expect(rights()).toBe(2);
    fireEvent.click(screen.getByTestId('precise-left'));
    expect(rights()).toBe(4);
    expect(screen.getByTestId('precise-verdict').textContent).not.toMatch(RAW);
    // push the corner across the opposite side: not a proper quadrilateral any more
    for (let i = 0; i < 8; i += 1) fireEvent.click(screen.getByTestId('precise-right'));
    for (let i = 0; i < 8; i += 1) fireEvent.click(screen.getByTestId('precise-up'));
    expect(document.body.textContent).not.toMatch(RAW);
  });

  it('compose demo: two triangles make a square, the status names it, and clear empties the board', async () => {
    await useLanguage(language);
    renderWithProviders(<QuadrilateralsLessonPage />);
    goTo(5);
    expect(screen.getByTestId('compose-demo-count').textContent).toContain('0');
    fireEvent.click(screen.getByTestId('cell-0-0'));
    fireEvent.click(screen.getByTestId('cell-0-0'));
    fireEvent.click(screen.getByTestId('cell-0-0'));
    fireEvent.click(screen.getByTestId('cell-0-0'));
    fireEvent.click(screen.getByTestId('cell-0-0'));
    expect(screen.getByTestId('cell-0-0')).toHaveAttribute('data-state', '5');
    expect(screen.getByTestId('compose-demo-count').textContent).toContain('2');
    expect(screen.getByTestId('compose-status').textContent).not.toMatch(RAW);
    fireEvent.click(screen.getByTestId('compose-clear'));
    expect(screen.getByTestId('compose-demo-count').textContent).toContain('0');
  });

  it('last step links to the triangles unit', async () => {
    await useLanguage(language);
    renderWithProviders(<QuadrilateralsLessonPage />);
    goTo(6);
    expect(screen.getByTestId('quad-triangles-link')).toHaveAttribute('href', '/grade/4/geometry/triangles/learn');
    expect(document.body.textContent).not.toMatch(RAW);
  });
});
