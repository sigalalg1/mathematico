import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, screen, within } from '@testing-library/react';
import { DiagonalsPage } from '../geometry4/DiagonalsPage';
import { DiagonalsLessonPage } from '../geometry4/DiagonalsLessonPage';
import { renderWithProviders, resetLanguage, useLanguage } from '../../test/testUtils';
import { answerCorrectly, answerWith } from '../../test/geo4Driver';
import { generateDiagonalsQuestions } from '../../geometry4/units/diagonals/questions';
import { decodeIds, type Geo4Difficulty, type Geo4Question } from '../../geometry4/question';
import { segmentKey } from '../../geometry4/math';

vi.setConfig({ testTimeout: 180_000 });

const SEED = Math.floor(0.5 * 0xffffffff);
const expected = (difficulty: Geo4Difficulty, count: number): Geo4Question[] =>
  generateDiagonalsQuestions({ difficulty, count, seed: SEED }).map((entry) => entry.payload!);
const settle = (ms = 4000) => act(() => void vi.advanceTimersByTime(ms));
const LEVELS: Geo4Difficulty[] = ['basic', 'intermediate', 'advanced'];

/** Gives a clearly wrong answer through the UI; returns how to clear it before retrying. */
function answerBadly(question: Geo4Question): () => void {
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
    // Segments for segment questions; vertices for the "tap the vertices" question.
    const tappable = response.target === 'point' ? question.scene!.points.filter((p) => p.label).map((p) => p.id) : question.scene!.segments!.map((s) => s.id);
    const pick = tappable.find((id) => !solution.includes(id))!;
    fireEvent.click(screen.getByTestId(`geo-hit-${pick}`));
    fireEvent.click(screen.getByTestId('geo4-check'));
    return () => fireEvent.click(screen.getByTestId(`geo-hit-${pick}`));
  }
  // draw: a side (adjacent vertices are never blocked in practice)
  const [a, b] = question.scene!.polygons![0].vertices;
  fireEvent.click(screen.getByTestId(`geo-hit-${a}`));
  fireEvent.click(screen.getByTestId(`geo-hit-${b}`));
  fireEvent.click(screen.getByTestId('geo4-check'));
  return () => fireEvent.click(screen.getByTestId('geo4-reset'));
}

describe('Diagonals practice (Unit 5)', () => {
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
    renderWithProviders(<DiagonalsPage />);
    for (const level of LEVELS) expect(screen.getByTestId(`tr-difficulty-${level}`)).toBeInTheDocument();
    for (const count of [5, 10, 20]) expect(screen.getByTestId(`tr-count-${count}`)).toBeInTheDocument();
    expect(screen.queryByText(/personal challenge/i)).not.toBeInTheDocument();
  });

  it.each(LEVELS)('every %s question can be answered correctly through the UI and the session completes', async (difficulty) => {
    await useLanguage('en');
    renderWithProviders(<DiagonalsPage />);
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

  it.each(LEVELS)('a wrong %s answer explains the idea, then the same question can be retried and solved', async (difficulty) => {
    await useLanguage('en');
    renderWithProviders(<DiagonalsPage />);
    fireEvent.click(screen.getByTestId(`tr-difficulty-${difficulty}`));
    fireEvent.click(screen.getByTestId('tr-count-20'));
    fireEvent.click(screen.getByTestId('tr-start'));
    for (const question of expected(difficulty, 20)) {
      const clear = answerBadly(question);
      const feedback = screen.getByTestId('geo4-feedback');
      expect(feedback, question.family).toHaveClass('is-wrong');
      expect(feedback.textContent!.length).toBeGreaterThan(25);
      expect(feedback.textContent).not.toMatch(/geometry4\./);
      settle(2600);
      expect(screen.getByTestId('geo4-question')).toHaveAttribute('data-family', question.family);
      clear();
      answerCorrectly(question);
      expect(screen.getByTestId('geo4-feedback')).toHaveClass('is-correct');
      settle();
    }
    expect(screen.getByTestId('tr-results')).toBeInTheDocument();
  });

  it('drawing: adjacent vertices are not blocked; the side is marked wrong and explained; undo and start over work', async () => {
    await useLanguage('en');
    renderWithProviders(<DiagonalsPage />);
    fireEvent.click(screen.getByTestId('tr-difficulty-intermediate'));
    fireEvent.click(screen.getByTestId('tr-count-20'));
    fireEvent.click(screen.getByTestId('tr-start'));
    const questions = expected('intermediate', 20);
    const index = questions.findIndex((q) => q.family === 'draw-all-from-vertex');
    expect(index).toBeGreaterThanOrEqual(0);
    for (const q of questions.slice(0, index)) {
      answerCorrectly(q);
      settle();
    }
    const q = questions[index];
    const ids = q.scene!.polygons![0].vertices;
    const vertex = q.promptParams!.v as string;
    const tap = (a: string, b: string) => {
      fireEvent.click(screen.getByTestId(`geo-hit-${a}`));
      fireEvent.click(screen.getByTestId(`geo-hit-${b}`));
    };
    // First tap shows the selected vertex, then undo clears it.
    fireEvent.click(screen.getByTestId(`geo-hit-${vertex}`));
    expect(screen.getByTestId(`geo-point-${vertex}`).getAttribute('class')).toMatch(/is-active/);
    fireEvent.click(screen.getByTestId('geo4-undo'));
    expect(screen.getByTestId(`geo-point-${vertex}`).getAttribute('class')).not.toMatch(/is-active/);
    // A side from the vertex is accepted by the canvas (never blocked) and drawn.
    const neighbour = ids[(ids.indexOf(vertex) + 1) % ids.length];
    tap(vertex, neighbour);
    expect(screen.getByTestId(`geo-drawn-${segmentKey(vertex, neighbour)}`)).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('geo4-check'));
    const feedback = screen.getByTestId('geo4-feedback');
    expect(feedback).toHaveClass('is-wrong');
    expect(feedback.textContent).toMatch(/neighbou?ring vertices|side/i);
    expect(screen.getByTestId(`geo-drawn-${segmentKey(vertex, neighbour)}`).getAttribute('class')).toMatch(/is-wrong/);
    settle(2600);
    fireEvent.click(screen.getByTestId('geo4-reset'));
    expect(screen.queryByTestId(`geo-drawn-${segmentKey(vertex, neighbour)}`)).not.toBeInTheDocument();
    answerCorrectly(q);
    expect(screen.getByTestId('geo4-feedback')).toHaveClass('is-correct');
  });

  it('a partial set of diagonals shows what is missing; the full set is accepted in any order', async () => {
    await useLanguage('en');
    renderWithProviders(<DiagonalsPage />);
    fireEvent.click(screen.getByTestId('tr-difficulty-advanced'));
    fireEvent.click(screen.getByTestId('tr-count-20'));
    fireEvent.click(screen.getByTestId('tr-start'));
    const questions = expected('advanced', 20);
    const index = questions.findIndex((q) => q.family === 'draw-all-diagonals');
    expect(index).toBeGreaterThanOrEqual(0);
    for (const q of questions.slice(0, index)) {
      answerCorrectly(q);
      settle();
    }
    const q = questions[index];
    const keys = decodeIds(q.solution);
    answerWith(q, keys.slice(1).join(','));
    expect(screen.getByTestId('geo4-feedback')).toHaveClass('is-wrong');
    expect(screen.getByTestId('geo4-feedback').textContent).toMatch(/missing/i);
    const [a, b] = keys[0].split('-');
    expect(screen.getByTestId(`geo-point-${a}`).getAttribute('class')).toMatch(/is-missing/);
    expect(screen.getByTestId(`geo-point-${b}`).getAttribute('class')).toMatch(/is-missing/);
    settle(2600);
    fireEvent.click(screen.getByTestId('geo4-reset'));
    answerWith(q, [...keys].reverse().join(','));
    expect(screen.getByTestId('geo4-feedback')).toHaveClass('is-correct');
  });

  it.each(['basic', 'intermediate', 'advanced'] as const)('keeps raw keys and unfilled placeholders out of a Hebrew %s page and keeps figures left-to-right', async (difficulty) => {
    await useLanguage('he');
    renderWithProviders(<DiagonalsPage />);
    fireEvent.click(screen.getByTestId(`tr-difficulty-${difficulty}`));
    fireEvent.click(screen.getByTestId('tr-count-20'));
    fireEvent.click(screen.getByTestId('tr-start'));
    for (const question of expected(difficulty, 20)) {
      expect(document.body.textContent).not.toMatch(/geometry4\.|\{\{/);
      for (const canvas of document.querySelectorAll('[data-testid="geo-canvas"]')) expect(canvas).toHaveStyle({ direction: 'ltr' });
      answerCorrectly(question);
      expect(screen.getByTestId('geo4-feedback').textContent).not.toMatch(/geometry4\.|\{\{/);
      settle();
    }
  });
});

const hitIds = (): string[] => screen.getAllByTestId(/^geo-hit-/).map((node) => node.getAttribute('data-testid')!.replace('geo-hit-', ''));
const tapPair = (a: string, b: string) => {
  fireEvent.click(screen.getByTestId(`geo-hit-${a}`));
  fireEvent.click(screen.getByTestId(`geo-hit-${b}`));
};
const kind = () => screen.getByTestId('diag-message').getAttribute('data-kind');
const next = () => fireEvent.click(screen.getByTestId('geo4-next'));
const vertexIds = () => hitIds().filter((id) => id !== 'x');

describe('Diagonals lesson', () => {
  afterEach(async () => {
    await resetLanguage();
  });

  it.each(['en', 'he'] as const)('renders and steps through all ten steps in %s without raw keys', async (language) => {
    await useLanguage(language);
    renderWithProviders(<DiagonalsLessonPage />);
    for (let i = 0; i < 10; i += 1) {
      expect(screen.getByTestId('geo4-step-title').textContent!.length).toBeGreaterThan(3);
      expect(document.body.textContent).not.toMatch(/geometry4\.|g4g01\.|\{\{/);
      if (i < 9) next();
    }
    expect(screen.getByTestId('geo4-finish')).toBeInTheDocument();
  });

  it('tapping two vertices says side, diagonal or invalid (same vertex), and AC = CA', async () => {
    await useLanguage('en');
    renderWithProviders(<DiagonalsLessonPage />);
    const ids = vertexIds();
    expect(ids).toHaveLength(4);
    expect(kind()).toBe('idle');
    fireEvent.click(screen.getByTestId(`geo-hit-${ids[0]}`));
    expect(kind()).toBe('picked');
    fireEvent.click(screen.getByTestId(`geo-hit-${ids[0]}`));
    expect(kind()).toBe('same');
    tapPair(ids[0], ids[1]);
    expect(kind()).toBe('side');
    tapPair(ids[0], ids[3]);
    expect(kind()).toBe('sideWrap');
    expect(screen.getByTestId('diag-message').textContent).toMatch(/last vertex and the first vertex/);
    tapPair(ids[0], ids[2]);
    expect(kind()).toBe('diagonal');
    expect(screen.getByTestId('diag-found').textContent).toContain(`${ids[0]}${ids[2]}`);
    tapPair(ids[2], ids[0]);
    expect(kind()).toBe('already');
    tapPair(ids[1], ids[3]);
    expect(screen.getByTestId('diag-found').textContent).toMatch(/: 2/);
    fireEvent.click(screen.getByTestId('diag-reset'));
    expect(screen.getByTestId('diag-found').textContent).toMatch(/: 0/);
  });

  it('works with the keyboard (vertices are focusable buttons)', async () => {
    await useLanguage('en');
    renderWithProviders(<DiagonalsLessonPage />);
    const ids = vertexIds();
    const a = screen.getByTestId(`geo-hit-${ids[0]}`);
    const c = screen.getByTestId(`geo-hit-${ids[2]}`);
    expect(a).toHaveAttribute('tabindex', '0');
    fireEvent.keyDown(a, { key: 'Enter' });
    fireEvent.keyDown(c, { key: ' ' });
    expect(kind()).toBe('diagonal');
  });

  it('shows different polygons: quadrilateral, pentagon, hexagon, irregular, turned', async () => {
    await useLanguage('en');
    renderWithProviders(<DiagonalsLessonPage />);
    next();
    const sizes: Record<string, number> = { quad: 4, pentagon: 5, hexagon: 6, irregular: 5, turned: 6 };
    for (const [shape, n] of Object.entries(sizes)) {
      fireEvent.click(screen.getByTestId(`diag-shape-${shape}`));
      expect(vertexIds()).toHaveLength(n);
      const ids = vertexIds();
      tapPair(ids[0], ids[2]);
      expect(kind()).toBe('diagonal');
    }
  });

  it('a segment ending at a point that is not a vertex is not a diagonal', async () => {
    await useLanguage('en');
    renderWithProviders(<DiagonalsLessonPage />);
    next();
    next();
    const ids = vertexIds();
    expect(hitIds()).toContain('x');
    tapPair('x', ids[3]);
    expect(kind()).toBe('notVertex');
    expect(screen.getByTestId('diag-found').textContent).toMatch(/: 0/);
  });

  it('shows horizontal and vertical diagonals, and diagonals outside a dented polygon', async () => {
    await useLanguage('en');
    renderWithProviders(<DiagonalsLessonPage />);
    next();
    next();
    next();
    const kite = vertexIds();
    tapPair(kite[1], kite[3]);
    const first = kind();
    tapPair(kite[0], kite[2]);
    expect(new Set([first, kind()])).toEqual(new Set(['diagonalHorizontal', 'diagonalVertical']));
    next();
    const dent = vertexIds();
    const kinds = new Set<string | null>();
    for (let i = 0; i < dent.length; i += 1) for (let j = i + 2; j < dent.length; j += 1) {
      if (i === 0 && j === dent.length - 1) continue;
      tapPair(dent[i], dent[j]);
      kinds.add(kind());
    }
    expect(kinds.has('diagonalOutside')).toBe(true);
    expect(screen.getByTestId('diag-found').textContent).toMatch(/: 5/);
    fireEvent.click(screen.getByTestId('diag-reset'));
    fireEvent.click(screen.getByTestId('diag-all'));
    expect(kind()).toBe('all');
  });

  it('one vertex can have several diagonals', async () => {
    await useLanguage('en');
    renderWithProviders(<DiagonalsLessonPage />);
    for (let i = 0; i < 5; i += 1) next();
    fireEvent.click(screen.getByTestId('diag-from-first'));
    expect(kind()).toBe('fromVertex');
    expect(screen.getByTestId('diag-found').textContent).toMatch(/: 3/);
  });

  it('turning the polygon (slider or buttons) does not change its diagonals', async () => {
    await useLanguage('en');
    renderWithProviders(<DiagonalsLessonPage />);
    for (let i = 0; i < 6; i += 1) next();
    const demo = screen.getByTestId('diag-rotation');
    const list = () => within(demo).getByTestId('diag-rotation-list').textContent;
    const before = list();
    const pointBefore = screen.getByTestId(`geo-point-${screen.getAllByTestId(/^geo-point-/)[0].getAttribute('data-testid')!.replace('geo-point-', '')}`).innerHTML;
    fireEvent.change(screen.getByTestId('diag-angle'), { target: { value: '120' } });
    expect(demo).toHaveAttribute('data-angle', '120');
    expect(list()).toBe(before);
    expect(screen.getAllByTestId(/^geo-point-/)[0].innerHTML).not.toBe(pointBefore);
    fireEvent.click(screen.getByTestId('diag-turn-right'));
    expect(demo).toHaveAttribute('data-angle', '135');
    fireEvent.click(screen.getByTestId('diag-turn-left'));
    fireEvent.click(screen.getByTestId('diag-turn-left'));
    expect(demo).toHaveAttribute('data-angle', '105');
    expect(list()).toBe(before);
  });

  it('a triangle has no diagonals: every pair is a side', async () => {
    await useLanguage('en');
    renderWithProviders(<DiagonalsLessonPage />);
    for (let i = 0; i < 7; i += 1) next();
    const ids = vertexIds();
    expect(ids).toHaveLength(3);
    for (const [i, j] of [[0, 1], [1, 2], [0, 2]]) {
      tapPair(ids[i], ids[j]);
      expect(['side', 'sideWrap']).toContain(kind());
    }
    expect(screen.getByTestId('diag-found').textContent).toMatch(/: 0/);
  });

  it('the discovery table fills in and reveals the pattern of the numbers', async () => {
    await useLanguage('en');
    renderWithProviders(<DiagonalsLessonPage />);
    for (let i = 0; i < 8; i += 1) next();
    expect(screen.getByTestId('diag-row-5').textContent).toBe('?');
    const expectedCounts: Record<number, number> = { 3: 0, 4: 2, 5: 5, 6: 9, 7: 14 };
    for (const n of [4, 5, 6, 7]) {
      fireEvent.click(screen.getByTestId(`diag-n-${n}`));
      expect(vertexIds()).toHaveLength(n);
      fireEvent.click(screen.getByTestId('diag-all'));
      expect(screen.getByTestId(`diag-row-${n}`).textContent).toBe(String(expectedCounts[n]));
    }
    expect(screen.getByTestId('diag-pattern').textContent).toMatch(/jumps/i);
    expect(screen.getByTestId('diag-pattern').textContent).toContain('3, 4, 5');
    // By hand: tapping every diagonal of the pentagon also fills its row.
    fireEvent.click(screen.getByTestId('diag-n-3'));
    expect(screen.getByTestId('diag-row-3').textContent).toBe('0');
    const note = screen.getByTestId('diag-pattern').textContent!;
    expect(note).not.toMatch(/n\s*\(/);
  });
});
