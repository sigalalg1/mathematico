import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, screen } from '@testing-library/react';
import { DiagonalsPage } from '../geometry4/DiagonalsPage';
import { DiagonalsLessonPage } from '../geometry4/DiagonalsLessonPage';
import { renderWithProviders, resetLanguage, useLanguage } from '../../test/testUtils';
import { answerCorrectly } from '../../test/geo4Driver';
import { generateDiagonalsQuestions } from '../../geometry4/units/diagonals/questions';
import { VERTEX_FAMILIES } from '../../geometry4/units/diagonals/vertexFamilies';
import { decodeIds, type Geo4Difficulty, type Geo4Question } from '../../geometry4/question';
import { segmentKey } from '../../geometry4/math';

vi.setConfig({ testTimeout: 180_000 });

const SEED = Math.floor(0.5 * 0xffffffff);
const NEW_FAMILIES = new Set(VERTEX_FAMILIES.map((f) => f.family));
const expected = (difficulty: Geo4Difficulty): Geo4Question[] => generateDiagonalsQuestions({ difficulty, count: 20, seed: SEED }).map((e) => e.payload!);
const settle = (ms = 4000) => act(() => void vi.advanceTimersByTime(ms));
const tap = (a: string, b: string) => {
  fireEvent.click(screen.getByTestId(`geo-hit-${a}`));
  fireEvent.click(screen.getByTestId(`geo-hit-${b}`));
};
const RAW = /geometry4\.|g4g01\.|\{\{/;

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
    fireEvent.click(screen.getByTestId(`geo-hit-${pick}`));
    fireEvent.click(screen.getByTestId('geo4-check'));
    return () => fireEvent.click(screen.getByTestId(`geo-hit-${pick}`));
  }
  const [a, b] = q.scene!.polygons![0].vertices;
  tap(a, b);
  fireEvent.click(screen.getByTestId('geo4-check'));
  return () => fireEvent.click(screen.getByTestId('geo4-reset'));
}

describe.each(['en', 'he'] as const)('G4G-01 practice through the real UI (%s)', (language) => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(Math, 'random').mockReturnValue(0.5);
  });
  afterEach(async () => {
    vi.useRealTimers();
    await resetLanguage();
  });

  it.each(['intermediate', 'advanced'] as const)('every new %s family: a wrong answer is explained without raw keys, then the retry is solved', async (difficulty) => {
    await useLanguage(language);
    renderWithProviders(<DiagonalsPage />);
    startSession(difficulty);
    const seen = new Set<string>();
    for (const q of expected(difficulty)) {
      expect(screen.getByTestId('geo4-question')).toHaveAttribute('data-family', q.family);
      expect(document.body.textContent).not.toMatch(RAW);
      if (NEW_FAMILIES.has(q.family)) {
        seen.add(q.family);
        const clear = answerBadly(q);
        const feedback = screen.getByTestId('geo4-feedback');
        expect(feedback, q.family).toHaveClass('is-wrong');
        expect(feedback.textContent!.length).toBeGreaterThan(20);
        expect(feedback.textContent).not.toMatch(RAW);
        settle(2600);
        clear();
      }
      answerCorrectly(q);
      expect(screen.getByTestId('geo4-feedback'), q.family).toHaveClass('is-correct');
      expect(screen.getByTestId('geo4-feedback').textContent).not.toMatch(RAW);
      settle();
    }
    const declared = VERTEX_FAMILIES.filter((f) => f.difficulties.includes(difficulty)).map((f) => f.family);
    expect([...seen].sort()).toEqual([...declared].sort());
    expect(screen.getByTestId('tr-results')).toBeInTheDocument();
  });

  it('construction: tap two vertices to add a segment, tap them again (either order) or press its chip to remove it, undo, then submit', async () => {
    await useLanguage(language);
    renderWithProviders(<DiagonalsPage />);
    startSession('intermediate');
    const questions = expected('intermediate');
    const index = questions.findIndex((q) => q.family === 'draw-all-from-vertex');
    expect(index).toBeGreaterThanOrEqual(0);
    for (const q of questions.slice(0, index)) {
      answerCorrectly(q);
      settle();
    }
    const q = questions[index];
    const ids = q.scene!.polygons![0].vertices;
    const vertex = q.promptParams!.v as string;
    const other = ids.find((id) => id !== vertex && !decodeIds(q.solution).every((k) => !k.split('-').includes(id)))!;
    const key = segmentKey(vertex, other);
    const chip = () => screen.queryByTestId(`geo4-drawn-${key}`);

    expect(screen.getByTestId('geo4-draw-hint').textContent).not.toMatch(RAW);
    expect(screen.getByTestId('geo4-drawn-list').textContent).not.toMatch(RAW);
    expect(chip()).toBeNull();
    tap(vertex, other);
    expect(chip()).not.toBeNull();
    expect(screen.getByTestId(`geo-drawn-${key}`)).toBeInTheDocument();
    // Toggle off by tapping the same pair in the other order (AC = CA).
    tap(other, vertex);
    expect(chip()).toBeNull();
    expect(screen.queryByTestId(`geo-drawn-${key}`)).not.toBeInTheDocument();
    // Remove with the chip (a keyboard / screen-reader friendly alternative).
    tap(vertex, other);
    const button = chip()!;
    expect(button.getAttribute('aria-label')).toBeTruthy();
    expect(button.getAttribute('aria-label')).not.toMatch(RAW);
    fireEvent.click(button);
    expect(chip()).toBeNull();
    // Undo removes the last segment.
    tap(vertex, other);
    fireEvent.click(screen.getByTestId('geo4-undo'));
    expect(chip()).toBeNull();
    expect(screen.getByTestId('geo4-check')).toBeDisabled();
    // A side is accepted on the canvas (never blocked) and explained when submitted; then the full set is accepted.
    const neighbour = ids[(ids.indexOf(vertex) + 1) % ids.length];
    tap(vertex, neighbour);
    fireEvent.click(screen.getByTestId('geo4-check'));
    expect(screen.getByTestId('geo4-feedback')).toHaveClass('is-wrong');
    settle(2600);
    fireEvent.click(screen.getByTestId('geo4-reset'));
    expect(screen.getByTestId('geo4-drawn-list').querySelectorAll('button')).toHaveLength(0);
    answerCorrectly(q);
    expect(screen.getByTestId('geo4-feedback')).toHaveClass('is-correct');
  });
});

describe.each(['en', 'he'] as const)('G4G-01 lesson step: compare the vertices of one polygon (%s)', (language) => {
  afterEach(async () => {
    await resetLanguage();
  });

  it('shows the diagonals of each tapped vertex, fills the table and notices that every vertex has the same number', async () => {
    await useLanguage(language);
    renderWithProviders(<DiagonalsLessonPage />);
    for (let i = 0; i < 9; i += 1) fireEvent.click(screen.getByTestId('geo4-next'));
    expect(screen.getByTestId('vc-demo')).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(RAW);
    const ids = screen.getAllByTestId(/^geo-hit-/).map((n) => n.getAttribute('data-testid')!.replace('geo-hit-', ''));
    expect(ids).toHaveLength(6);
    expect(screen.getByTestId('vc-summary')).toHaveAttribute('data-state', 'keep');
    fireEvent.click(screen.getByTestId(`geo-hit-${ids[0]}`));
    expect(screen.getByTestId(`vc-row-${ids[0]}`).textContent).toBe('3');
    expect(screen.getByTestId('vc-message').textContent).toContain('3');
    expect(screen.getAllByTestId(/^geo-drawn-/)).toHaveLength(3);
    fireEvent.click(screen.getByTestId(`geo-hit-${ids[2]}`));
    expect(screen.getByTestId('vc-summary')).toHaveAttribute('data-state', 'keep');
    fireEvent.click(screen.getByTestId(`geo-hit-${ids[4]}`));
    expect(screen.getByTestId('vc-summary')).toHaveAttribute('data-state', 'same');
    expect(screen.getByTestId('vc-summary').textContent).not.toMatch(RAW);
    // The dented pentagon: two diagonals at every vertex, even at the dent.
    fireEvent.click(screen.getByTestId('vc-shape-dent'));
    const dent = screen.getAllByTestId(/^geo-hit-/).map((n) => n.getAttribute('data-testid')!.replace('geo-hit-', ''));
    expect(dent).toHaveLength(5);
    expect(screen.getByTestId('vc-summary')).toHaveAttribute('data-state', 'keep');
    for (const id of dent.slice(0, 3)) fireEvent.click(screen.getByTestId(`geo-hit-${id}`));
    for (const id of dent.slice(0, 3)) expect(screen.getByTestId(`vc-row-${id}`).textContent).toBe('2');
    expect(screen.getByTestId('vc-summary')).toHaveAttribute('data-state', 'same');
  });

  it('works with the keyboard', async () => {
    await useLanguage(language);
    renderWithProviders(<DiagonalsLessonPage />);
    for (let i = 0; i < 9; i += 1) fireEvent.click(screen.getByTestId('geo4-next'));
    const first = screen.getAllByTestId(/^geo-hit-/)[0];
    expect(first).toHaveAttribute('tabindex', '0');
    fireEvent.keyDown(first, { key: 'Enter' });
    expect(screen.getAllByTestId(/^geo-drawn-/)).toHaveLength(3);
  });
});
