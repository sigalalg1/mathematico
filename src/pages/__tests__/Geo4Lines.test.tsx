import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, screen } from '@testing-library/react';
import { LinesPage } from '../geometry4/LinesPage';
import { LinesLessonPage } from '../geometry4/LinesLessonPage';
import { renderWithProviders, resetLanguage, useLanguage } from '../../test/testUtils';
import { answerCorrectly, answerWith } from '../../test/geo4Driver';
import { generateLinesQuestions } from '../../geometry4/units/lines/questions';
import { decodeIds, encodeGridPoints, type Geo4Difficulty, type Geo4Question } from '../../geometry4/question';
import { ALL_GRID_POINTS } from '../../geometry4/units/lines/figures';

vi.setConfig({ testTimeout: 180_000 });

const switchLanguage = useLanguage;
const SEED = Math.floor(0.5 * 0xffffffff);
const expected = (difficulty: Geo4Difficulty, count: number): Geo4Question[] =>
  generateLinesQuestions({ difficulty, count, seed: SEED }).map((entry) => entry.payload!);
const settle = (ms = 4000) => act(() => void vi.advanceTimersByTime(ms));
const LEVELS: Geo4Difficulty[] = ['basic', 'intermediate', 'advanced'];

/** Gives a wrong answer through the UI; returns a function that clears it so the question can be retried. */
function answerBadly(question: Geo4Question): (() => void) | null {
  const response = question.response;
  if (response.type === 'choice') {
    const wrong = response.options.find((o) => !question.evaluate(o.id).correct)!;
    fireEvent.click(screen.getByTestId(`geo4-option-${wrong.id}`));
    return () => undefined;
  }
  if (response.type === 'count') {
    fireEvent.change(screen.getByTestId('geo4-count-input'), { target: { value: '99' } });
    fireEvent.click(screen.getByTestId('geo4-check'));
    return () => undefined;
  }
  if (response.type === 'select') {
    const solution = decodeIds(question.solution);
    const ids = question.scene!.segments!.map((s) => s.id);
    // a single wrong segment (for "choose two" tasks this is also not enough)
    const pick = ids.find((id) => !solution.includes(id)) ?? ids[0];
    fireEvent.click(screen.getByTestId(`geo-hit-${pick}`));
    fireEvent.click(screen.getByTestId('geo4-check'));
    return () => fireEvent.click(screen.getByTestId(`geo-hit-${pick}`));
  }
  if (response.type === 'grid') {
    const n = response.maxPoints;
    const candidates = ALL_GRID_POINTS;
    for (const a of candidates) {
      const tries = n === 1 ? [[a]] : n === 2 ? candidates.filter((b) => b !== a).map((b) => [a, b]) : [[a, ...candidates.slice(0, n - 1)]];
      const bad = tries.find((pts) => new Set(pts.map((p) => `${p.x},${p.y}`)).size === n && !question.evaluate(encodeGridPoints(pts)).correct);
      if (bad) {
        answerWith(question, encodeGridPoints(bad));
        return () => fireEvent.click(screen.getByTestId('geo4-reset'));
      }
    }
  }
  return null;
}

describe('Lines practice (Unit 2)', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(Math, 'random').mockReturnValue(0.5);
  });
  afterEach(async () => {
    vi.useRealTimers();
    await resetLanguage();
  });

  it('offers the shared setup: three levels, 5/10/20 questions, no challenge', async () => {
    await useLanguage('en');
    renderWithProviders(<LinesPage />);
    for (const level of LEVELS) expect(screen.getByTestId(`tr-difficulty-${level}`)).toBeInTheDocument();
    for (const count of [5, 10, 20]) expect(screen.getByTestId(`tr-count-${count}`)).toBeInTheDocument();
    expect(screen.queryByText(/personal challenge/i)).not.toBeInTheDocument();
  });

  it.each(LEVELS)('every %s question can be answered correctly through the UI and the session completes', async (difficulty) => {
    await useLanguage('en');
    renderWithProviders(<LinesPage />);
    fireEvent.click(screen.getByTestId(`tr-difficulty-${difficulty}`));
    fireEvent.click(screen.getByTestId('tr-count-20'));
    fireEvent.click(screen.getByTestId('tr-start'));
    for (const question of expected(difficulty, 20)) {
      expect(screen.getByTestId('geo4-question')).toHaveAttribute('data-family', question.family);
      answerCorrectly(question);
      expect(screen.getByTestId('geo4-feedback'), question.family).toHaveClass('is-correct');
      settle();
    }
    expect(screen.getByTestId('tr-results')).toBeInTheDocument();
  });

  it.each(LEVELS)('a wrong %s answer gets an explanation, then the same question is retried and solved', async (difficulty) => {
    await useLanguage('en');
    renderWithProviders(<LinesPage />);
    fireEvent.click(screen.getByTestId(`tr-difficulty-${difficulty}`));
    fireEvent.click(screen.getByTestId('tr-count-20'));
    fireEvent.click(screen.getByTestId('tr-start'));
    for (const question of expected(difficulty, 20)) {
      const undo = answerBadly(question);
      expect(undo, question.family).not.toBeNull();
      const feedback = screen.getByTestId('geo4-feedback');
      expect(feedback, question.family).toHaveClass('is-wrong');
      expect(feedback.textContent!.length).toBeGreaterThan(25);
      expect(feedback.textContent).not.toMatch(/geometry4\./);
      settle(2600);
      expect(screen.getByTestId('geo4-question')).toHaveAttribute('data-family', question.family);
      undo!();
      answerCorrectly(question);
      expect(screen.getByTestId('geo4-feedback')).toHaveClass('is-correct');
      settle();
    }
    expect(screen.getByTestId('tr-results')).toBeInTheDocument();
  });

  it('uses selection, counting, choice and point-grid construction (more than multiple choice)', () => {
    const types = new Set<string>();
    for (const level of LEVELS) for (const q of expected(level, 20)) types.add(q.response.type);
    for (const type of ['select', 'count', 'choice', 'grid']) expect(types.has(type), type).toBe(true);
  });

  it('a different valid construction is accepted through the grid UI (parallel drawn from the other end, reversed)', async () => {
    await useLanguage('en');
    renderWithProviders(<LinesPage />);
    fireEvent.click(screen.getByTestId('tr-difficulty-advanced'));
    fireEvent.click(screen.getByTestId('tr-count-20'));
    fireEvent.click(screen.getByTestId('tr-start'));
    const questions = expected('advanced', 20);
    const index = questions.findIndex((q) => q.family === 'draw-parallelSegment' || q.family === 'draw-perpendicularSegment');
    expect(index).toBeGreaterThanOrEqual(0);
    for (const q of questions.slice(0, index)) {
      answerCorrectly(q);
      settle();
    }
    const q = questions[index];
    const [p, r] = q.solution.split(';');
    // tapping the same segment from the other end is also valid
    answerWith(q, `${r};${p}`);
    expect(screen.getByTestId('geo4-feedback')).toHaveClass('is-correct');
    settle();
  });

  it('shows Hebrew questions and feedback without raw keys and keeps figures left-to-right', async () => {
    await useLanguage('he');
    renderWithProviders(<LinesPage />);
    fireEvent.click(screen.getByTestId('tr-difficulty-intermediate'));
    fireEvent.click(screen.getByTestId('tr-count-10'));
    fireEvent.click(screen.getByTestId('tr-start'));
    for (const question of expected('intermediate', 10)) {
      for (const svg of document.querySelectorAll('.geo4-canvas')) expect((svg as SVGElement).style.direction).toBe('ltr');
      expect(document.body.textContent).not.toMatch(/geometry4\./);
      expect(document.body.textContent).toMatch(/[֐-׿]/);
      answerCorrectly(question);
      expect(document.body.textContent).not.toMatch(/geometry4\./);
      settle();
    }
    expect(screen.getByTestId('tr-results')).toBeInTheDocument();
  });

  it('shows Hebrew construction prompts and feedback for the advanced level', async () => {
    await useLanguage('he');
    renderWithProviders(<LinesPage />);
    fireEvent.click(screen.getByTestId('tr-difficulty-advanced'));
    fireEvent.click(screen.getByTestId('tr-count-20'));
    fireEvent.click(screen.getByTestId('tr-start'));
    for (const question of expected('advanced', 20)) {
      expect(document.body.textContent).not.toMatch(/geometry4\./);
      answerCorrectly(question);
      expect(screen.getByTestId('geo4-feedback').textContent).toMatch(/[֐-׿]/);
      settle();
    }
  });
});

describe('Lines lesson', () => {
  afterEach(async () => {
    await resetLanguage();
  });

  const next = (times = 1) => {
    for (let i = 0; i < times; i += 1) fireEvent.click(screen.getByTestId('geo4-next'));
  };

  it('steps through every screen to the finish link, in English and Hebrew, without raw keys', async () => {
    for (const lang of ['en', 'he'] as const) {
      await switchLanguage(lang);
      const { unmount } = renderWithProviders(<LinesLessonPage />);
      const titles: string[] = [];
      for (let i = 0; i < 20 && !screen.queryByTestId('geo4-finish'); i += 1) {
        titles.push(screen.getByTestId('geo4-step-title').textContent!);
        expect(document.body.textContent, `${lang} step ${i}`).not.toMatch(/geometry4\./);
        expect(document.querySelectorAll('.geo4-canvas').length).toBeLessThanOrEqual(1);
        next();
      }
      titles.push(screen.getByTestId('geo4-step-title').textContent!);
      expect(titles.length).toBeGreaterThanOrEqual(8);
      expect(new Set(titles).size).toBe(titles.length);
      expect(screen.getByTestId('geo4-finish')).toBeInTheDocument();
      fireEvent.click(screen.getByTestId('geo4-prev'));
      expect(screen.getByTestId('geo4-next')).toBeInTheDocument();
      unmount();
    }
  });

  it('demo 1: turning the parallel lines together keeps them parallel (checked from the coordinates)', async () => {
    await useLanguage('en');
    renderWithProviders(<LinesLessonPage />);
    next(3);
    const slider = screen.getByTestId('rotate-slider') as HTMLInputElement;
    const before = screen.getByTestId('geo-canvas').innerHTML;
    for (const deg of ['0', '45', '90', '135', '175']) {
      fireEvent.change(slider, { target: { value: deg } });
      expect(screen.getByTestId('rotate-value')).toHaveTextContent(`${deg}°`);
      expect(screen.getByTestId('demo-rotate-status')).toHaveAttribute('data-parallel', 'true');
    }
    expect(screen.getByTestId('geo-canvas').innerHTML).not.toBe(before);
    fireEvent.click(screen.getByTestId('rotate-plus'));
    expect(screen.getByTestId('rotate-value')).toHaveTextContent('175°');
    fireEvent.click(screen.getByTestId('rotate-minus'));
    expect(screen.getByTestId('rotate-value')).toHaveTextContent('170°');
  });

  it('demo 2: the distance changes, the lines stay parallel', async () => {
    await useLanguage('en');
    renderWithProviders(<LinesLessonPage />);
    next(4);
    const first = screen.getByTestId('distance-value').textContent;
    fireEvent.click(screen.getByTestId('distance-plus'));
    expect(screen.getByTestId('distance-value').textContent).not.toBe(first);
    expect(Number(screen.getByTestId('distance-value').textContent)).toBeGreaterThan(Number(first));
    expect(screen.getByTestId('demo-distance-status')).toHaveAttribute('data-parallel', 'true');
    fireEvent.click(screen.getByTestId('distance-minus'));
    fireEvent.click(screen.getByTestId('distance-minus'));
    expect(Number(screen.getByTestId('distance-value').textContent)).toBeLessThan(Number(first));
  });

  it('demo 3: the right-angle marker appears at exactly 90 degrees and not at 89 or 91', async () => {
    await useLanguage('en');
    renderWithProviders(<LinesLessonPage />);
    next(5);
    const slider = screen.getByTestId('perp-slider');
    const status = () => screen.getByTestId('demo-perp-status');
    const markerTag = () => document.querySelector('.geo4-angle-mark')!.tagName.toLowerCase();
    expect(status()).toHaveAttribute('data-perpendicular', 'false');
    for (const deg of ['10', '45', '62', '89', '91', '120', '170']) {
      fireEvent.change(slider, { target: { value: deg } });
      expect(status(), deg).toHaveAttribute('data-perpendicular', 'false');
      expect(markerTag(), deg).toBe('path');
    }
    fireEvent.change(slider, { target: { value: '90' } });
    expect(status()).toHaveAttribute('data-perpendicular', 'true');
    expect(markerTag()).toBe('polyline');
    fireEvent.click(screen.getByTestId('perp-plus'));
    expect(screen.getByTestId('perp-value')).toHaveTextContent('91°');
    expect(status()).toHaveAttribute('data-perpendicular', 'false');
    fireEvent.change(slider, { target: { value: '30' } });
    fireEvent.click(screen.getByTestId('perp-snap'));
    expect(screen.getByTestId('perp-value')).toHaveTextContent('90°');
    expect(status()).toHaveAttribute('data-perpendicular', 'true');
  });

  it('demo 4: extending the segments reveals how their lines relate', async () => {
    await useLanguage('en');
    renderWithProviders(<LinesLessonPage />);
    next(6);
    const status = () => screen.getByTestId('demo-extend-status');
    expect(status()).toHaveAttribute('data-relation', 'hidden');
    expect(document.querySelectorAll('[data-testid^="geo-shape-l"]').length).toBe(0);
    fireEvent.click(screen.getByTestId('extend-toggle'));
    expect(status()).toHaveAttribute('data-relation', 'perpendicular');
    expect(document.querySelectorAll('[data-testid="geo-shape-lu"], [data-testid="geo-shape-lv"]').length).toBe(2);
    expect(document.querySelector('[data-testid="geo-shape-right"]')).not.toBeNull();
    fireEvent.click(screen.getByTestId('extend-case-oblique'));
    expect(status()).toHaveAttribute('data-relation', 'oblique');
    expect(document.querySelector('[data-testid="geo-shape-right"]')).toBeNull();
    fireEvent.click(screen.getByTestId('extend-case-parallel'));
    expect(status()).toHaveAttribute('data-relation', 'parallel');
    fireEvent.click(screen.getByTestId('extend-toggle'));
    expect(status()).toHaveAttribute('data-relation', 'hidden');
  });

  it('demo 5: tapping a side of a polygon lists its parallel and perpendicular sides', async () => {
    await useLanguage('en');
    renderWithProviders(<LinesLessonPage />);
    next(7);
    const status = () => screen.getByTestId('demo-polygon-status').textContent!;
    expect(status()).toMatch(/Tap a side/);
    fireEvent.click(screen.getByTestId('geo-hit-A-B'));
    expect(status()).toMatch(/Parallel to it:.*CD/);
    expect(status()).toMatch(/Perpendicular to it:.*BC.*DA/);
    fireEvent.click(screen.getByTestId('shape-trapezoid'));
    fireEvent.click(screen.getByTestId('geo-hit-A-B'));
    expect(status()).toMatch(/Parallel to it:.*CD/);
    expect(status()).toMatch(/Perpendicular to it:.*none/);
    fireEvent.click(screen.getByTestId('shape-house'));
    fireEvent.click(screen.getByTestId('geo-hit-C-D'));
    expect(status()).toMatch(/Perpendicular to it:.*DE/);
    fireEvent.click(screen.getByTestId('shape-lShape'));
    fireEvent.click(screen.getByTestId('geo-hit-A-B'));
    expect(status()).toMatch(/Parallel to it:.*CD\u2069, \u2066EF/);
  });
});
