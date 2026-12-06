import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, screen } from '@testing-library/react';
import { TrianglesPage } from '../geometry4/TrianglesPage';
import { TrianglesLessonPage } from '../geometry4/TrianglesLessonPage';
import { renderWithProviders, resetLanguage, useLanguage } from '../../test/testUtils';
import { answerCorrectly, answerWrongly, registerGeo4Driver } from '../../test/geo4Driver';
import { FAMILIES } from '../../geometry4/units/triangles/questions';
import { buildGeo4Session, type Geo4Difficulty } from '../../geometry4/question';

vi.setConfig({ testTimeout: 120_000 });

registerGeo4Driver('matrix', (_question, value) => {
  for (const pair of value.split(',')) {
    const [id, spot] = pair.split(':');
    const [row, col] = spot.split('/');
    fireEvent.click(screen.getByTestId(`matrix-item-${id}`));
    fireEvent.click(screen.getByTestId(`matrix-cell-${row}-${col}`));
  }
  fireEvent.click(screen.getByTestId('geo4-check'));
});

const SEED = Math.floor(0.5 * 0xffffffff);
const expected = (difficulty: Geo4Difficulty, count: number) => buildGeo4Session(FAMILIES, { difficulty, count, seed: SEED }).map((e) => e.payload!);
const settle = (ms = 4000) => act(() => void vi.advanceTimersByTime(ms));

describe('Triangles practice page', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(Math, 'random').mockReturnValue(0.5);
  });
  afterEach(async () => {
    vi.useRealTimers();
    await resetLanguage();
  });

  it('offers three levels and 5/10/20 questions, and no timed challenge', async () => {
    await useLanguage('en');
    renderWithProviders(<TrianglesPage />);
    for (const level of ['basic', 'intermediate', 'advanced']) expect(screen.getByTestId(`tr-difficulty-${level}`)).toBeInTheDocument();
    for (const count of [5, 10, 20]) expect(screen.getByTestId(`tr-count-${count}`)).toBeInTheDocument();
    expect(screen.queryByText(/challenge/i)).not.toBeInTheDocument();
  });

  it.each(['basic', 'intermediate', 'advanced'] as const)('every %s question can be answered correctly through the real UI and the session completes', async (difficulty) => {
    await useLanguage('en');
    renderWithProviders(<TrianglesPage />);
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

  it('uses more than multiple choice, including the matrix and grid tasks', () => {
    const kinds = new Set((['basic', 'intermediate', 'advanced'] as const).flatMap((l) => expected(l, 20).map((q) => q.response.type)));
    for (const kind of ['choice', 'select', 'grid', 'count', 'matrix']) expect(kinds.has(kind as never), kind).toBe(true);
  });

  it('a wrong answer gives an explanation and lets the student retry the same question', async () => {
    await useLanguage('en');
    renderWithProviders(<TrianglesPage />);
    fireEvent.click(screen.getByTestId('tr-start'));
    const questions = expected('basic', 10);
    const index = questions.findIndex((q) => q.response.type === 'choice');
    for (const q of questions.slice(0, index)) {
      answerCorrectly(q);
      settle();
    }
    const target = questions[index];
    expect(answerWrongly(target)).toBe(true);
    const feedback = screen.getByTestId('geo4-feedback');
    expect(feedback).toHaveClass('is-wrong');
    expect(feedback.textContent!.length).toBeGreaterThan(20);
    settle();
    expect(screen.getByTestId('geo4-question')).toHaveAttribute('data-family', target.family);
    answerCorrectly(target);
    expect(screen.getByTestId('geo4-feedback')).toHaveClass('is-correct');
  });

  it('Hebrew pages leak no raw keys and keep figures left-to-right', async () => {
    await useLanguage('he');
    renderWithProviders(<TrianglesPage />);
    fireEvent.click(screen.getByTestId('tr-difficulty-advanced'));
    fireEvent.click(screen.getByTestId('tr-count-20'));
    fireEvent.click(screen.getByTestId('tr-start'));
    for (const question of expected('advanced', 20)) {
      for (const svg of document.querySelectorAll('svg.geo4-canvas')) expect((svg as SVGElement).style.direction).toBe('ltr');
      expect(document.body.textContent).not.toMatch(/geometry4\./);
      answerCorrectly(question);
      expect(document.body.textContent).not.toMatch(/geometry4\./);
      settle();
    }
  });

  it('the matrix block: tap a triangle then a box, change a placement, check only when everything is placed', async () => {
    await useLanguage('en');
    renderWithProviders(<TrianglesPage />);
    fireEvent.click(screen.getByTestId('tr-difficulty-intermediate'));
    fireEvent.click(screen.getByTestId('tr-count-20'));
    fireEvent.click(screen.getByTestId('tr-start'));
    const questions = expected('intermediate', 20);
    for (const q of questions.slice(0, questions.findIndex((x) => x.family === 'matrixPlace'))) {
      answerCorrectly(q);
      settle();
    }
    const q = questions.find((x) => x.family === 'matrixPlace')!;
    expect(screen.getByTestId('matrix-block')).toBeInTheDocument();
    const check = screen.getByTestId('geo4-check');
    expect(check).toBeDisabled();
    // tapping a box with nothing selected does nothing
    fireEvent.click(screen.getByTestId('matrix-cell-scalene-acute'));
    expect(screen.getByTestId('matrix-tray').querySelectorAll('button')).toHaveLength(2);
    // place both triangles in a wrong box, then move one with a drag
    fireEvent.click(screen.getByTestId('matrix-item-t1'));
    expect(screen.getByTestId('matrix-item-t1')).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(screen.getByTestId('matrix-cell-scalene-acute'));
    fireEvent.click(screen.getByTestId('matrix-item-t2'));
    fireEvent.click(screen.getByTestId('matrix-cell-scalene-acute'));
    expect(screen.getByTestId('geo4-check')).toBeEnabled();
    const data: Record<string, string> = { 'text/plain': 't2' };
    fireEvent.drop(screen.getByTestId('matrix-cell-isosceles-obtuse').parentElement!, { dataTransfer: { getData: (k: string) => data[k], setData: () => undefined } });
    expect(screen.getByTestId('matrix-cell-isosceles-obtuse').parentElement!.querySelector('[data-testid="matrix-item-t2"]')).not.toBeNull();
    // keyboard users get real buttons
    expect(screen.getByTestId('matrix-item-t1').tagName).toBe('BUTTON');
    fireEvent.click(screen.getByTestId('geo4-reset'));
    expect(screen.getByTestId('geo4-check')).toBeDisabled();
    answerCorrectly(q);
    expect(screen.getByTestId('geo4-feedback')).toHaveClass('is-correct');
  });
});

describe('Triangles lesson page', () => {
  afterEach(async () => {
    await resetLanguage();
  });

  const next = () => fireEvent.click(screen.getByTestId('geo4-next'));

  it('steps through every idea with a working demo, in English', async () => {
    await useLanguage('en');
    renderWithProviders(<TrianglesLessonPage />);
    // 1 basics
    fireEvent.click(screen.getByTestId('geo-hit-A'));
    expect(screen.getByTestId('basics-readout').textContent).toMatch(/vertex/);
    fireEvent.click(screen.getByTestId('basics-side-A-B'));
    expect(screen.getByTestId('basics-readout').textContent).toMatch(/3 sides/);
    next();
    // 2 turn: classification stays
    const before = screen.getByTestId('turn-readout').textContent;
    fireEvent.change(screen.getByTestId('turn-slider'), { target: { value: '135' } });
    expect(screen.getByTestId('turn-readout').textContent).toBe(before);
    fireEvent.click(screen.getByTestId('turn-step'));
    expect(screen.getByTestId('turn-reset')).toBeEnabled();
    fireEvent.click(screen.getByTestId('turn-shape-equilateral'));
    expect(screen.getByTestId('turn-readout').textContent).toMatch(/Equilateral/);
    next();
    // 3 compare
    fireEvent.click(screen.getByTestId('geo-hit-B-C'));
    fireEvent.click(screen.getByTestId('geo-hit-A-C'));
    expect(screen.getByTestId('compare-readout').textContent).toMatch(/same length/);
    expect(document.querySelectorAll('.geo4-tick').length).toBeGreaterThan(0);
    fireEvent.click(screen.getByTestId('compare-shape-scaleneAcute'));
    fireEvent.click(screen.getByTestId('geo-hit-A-B'));
    fireEvent.click(screen.getByTestId('geo-hit-A-C'));
    expect(screen.getByTestId('compare-readout').textContent).toMatch(/different lengths/);
    next();
    // 4 kinds
    fireEvent.click(screen.getByTestId('kinds-scalene'));
    expect(screen.getByTestId('kinds-readout').textContent).toMatch(/no equal sides/);
    next();
    // 5 legs and base
    fireEvent.click(screen.getByTestId('legs-show-legs'));
    expect(screen.getByTestId('legs-readout').textContent).toMatch(/legs/);
    fireEvent.click(screen.getByTestId('legs-show-base'));
    expect(screen.getByTestId('legs-readout').textContent).toMatch(/base/);
    next();
    // 6 inclusive: equilateral ticks BOTH rows
    expect(screen.getByTestId('kinds-check-three')).toHaveClass('is-yes');
    expect(screen.getByTestId('kinds-check-two')).toHaveClass('is-yes');
    fireEvent.click(screen.getByTestId('kinds-isosceles'));
    expect(screen.getByTestId('kinds-check-three')).toHaveClass('is-no');
    expect(screen.getByTestId('kinds-check-two')).toHaveClass('is-yes');
    next();
    // 7 angles
    fireEvent.click(screen.getByTestId('angles-obtuse'));
    expect(screen.getByTestId('angles-readout').textContent).toMatch(/obtuse/);
    fireEvent.click(screen.getByTestId('angles-right'));
    expect(document.querySelector('.geo4-angle.is-correct')).not.toBeNull();
    next();
    // 8 move a corner: both classifications update, three ways to move
    fireEvent.click(screen.getByTestId('vertex-preset-isoscelesRight'));
    expect(screen.getByTestId('vertex-sides').textContent).toMatch(/Isosceles/);
    expect(screen.getByTestId('vertex-angles').textContent).toMatch(/Right/);
    fireEvent.click(screen.getByTestId('grid-2-5'));
    expect(screen.getByTestId('vertex-angles').textContent).toMatch(/Obtuse/);
    fireEvent.click(screen.getByTestId('vertex-move-down'));
    expect(screen.getByTestId('vertex-flat')).toBeInTheDocument();
    fireEvent.keyDown(screen.getByTestId('vertex-drag'), { key: 'ArrowUp' });
    expect(screen.queryByTestId('vertex-flat')).not.toBeInTheDocument();
    next();
    // 9 both
    expect(screen.getByTestId('both-readout').textContent).toMatch(/Isosceles and right/);
    fireEvent.click(screen.getByTestId('both-view-sides'));
    expect(screen.getByTestId('both-readout').textContent).toMatch(/By sides/);
    next();
    // 10 table with possible and impossible boxes
    fireEvent.click(screen.getByTestId('table-cell-equilateral-right'));
    expect(screen.getByTestId('table-readout').textContent).toMatch(/No such triangle/);
    fireEvent.click(screen.getByTestId('table-cell-isosceles-right'));
    expect(screen.getByTestId('table-readout').textContent).toMatch(/Yes/);
    fireEvent.click(screen.getByTestId('table-reveal'));
    expect(screen.getByTestId('table-cell-equilateral-obtuse')).toHaveClass('is-no');
    expect(screen.getByTestId('geo4-finish')).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/geometry4\./);
  });

  it('works in Hebrew with no raw keys on any step', async () => {
    await useLanguage('he');
    renderWithProviders(<TrianglesLessonPage />);
    for (let i = 0; i < 9; i += 1) {
      expect(document.body.textContent).not.toMatch(/geometry4\./);
      for (const svg of document.querySelectorAll('svg.geo4-canvas')) expect((svg as SVGElement).style.direction).toBe('ltr');
      next();
    }
    expect(document.body.textContent).not.toMatch(/geometry4\./);
    expect(screen.getByTestId('geo4-step-title').textContent).toContain('טבלה');
  });
});
