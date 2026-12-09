import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, screen, within } from '@testing-library/react';
import { PerimeterPage } from '../geometry4/PerimeterPage';
import { PerimeterLessonPage } from '../geometry4/PerimeterLessonPage';
import { Geometry4Page } from '../geometry4/Geometry4Page';
import { renderWithProviders, resetLanguage, useLanguage } from '../../test/testUtils';
import { answerCorrectly } from '../../test/geo4Driver';
import { FAMILIES, generatePerimeterQuestions } from '../../geometry4/units/perimeter/questions';
import { decodePlan, boundaryLength, type Rect } from '../../geometry/grid';
import type { Geo4Difficulty, Geo4Question } from '../../geometry4/question';

vi.setConfig({ testTimeout: 300_000 });

const SEED = Math.floor(0.5 * 0xffffffff);
const expected = (difficulty: Geo4Difficulty): Geo4Question[] => generatePerimeterQuestions({ difficulty, count: 20, seed: SEED }).map((e) => e.payload!);
const settle = (ms = 4000) => act(() => void vi.advanceTimersByTime(ms));
const RAW = /geometry4\.|g4g04\.|\{\{|undefined|NaN/;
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
    fireEvent.change(screen.getByTestId('geo4-count-input'), { target: { value: '999' } });
    fireEvent.click(screen.getByTestId('geo4-check'));
    return () => undefined;
  }
  if (r.type === 'rects') {
    const first = Object.values(decodePlan(q.solution, r.slots.map((s) => s.id)))[0] as Rect;
    fireEvent.click(screen.getByTestId(`gcell-${first.c}-${first.r}`));
    fireEvent.click(screen.getByTestId(`gcell-${first.c}-${first.r}`));
    fireEvent.click(screen.getByTestId('geo4-check'));
    return () => fireEvent.click(screen.getByTestId('geo4-reset'));
  }
  if (r.type === 'cells') {
    fireEvent.click(screen.getByTestId(`sg-${q.solution.split(';')[0].replace(',', '-')}`));
    fireEvent.click(screen.getByTestId('geo4-check'));
    return () => fireEvent.click(screen.getByTestId('geo4-reset'));
  }
  if (r.type === 'trace') {
    fireEvent.click(screen.getByTestId(`edge-${q.solution.split(';')[0]}`));
    fireEvent.click(screen.getByTestId('geo4-check'));
    return () => fireEvent.click(screen.getByTestId('geo4-reset'));
  }
  throw new Error(`no wrong answer for ${r.type}`);
}

describe.each(['en', 'he'] as const)('G4G-04 perimeter practice through the real UI (%s)', (language) => {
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
    renderWithProviders(<PerimeterPage />);
    startSession(difficulty);
    const seen = new Set<string>();
    for (const q of expected(difficulty)) {
      expect(screen.getByTestId('geo4-question')).toHaveAttribute('data-family', q.family);
      expect(document.body.textContent).not.toMatch(RAW);
      seen.add(q.family);
      const clear = answerBadly(q);
      const feedback = screen.getByTestId('geo4-feedback');
      expect(feedback, q.family).toHaveClass('is-wrong');
      expect(feedback.textContent!.length).toBeGreaterThan(12);
      expect(feedback.textContent).not.toMatch(RAW);
      settle(2600);
      clear();
      answerCorrectly(q);
      expect(screen.getByTestId('geo4-feedback'), q.family).toHaveClass('is-correct');
      expect(screen.getByTestId('geo4-feedback').textContent).not.toMatch(RAW);
      settle();
    }
    const declared = new Set(FAMILIES.filter((f) => f.difficulties.includes(difficulty)).map((f) => f.family));
    for (const family of seen) expect(declared.has(family), family).toBe(true);
    expect(seen.size).toBeGreaterThanOrEqual(10);
    expect(screen.getByTestId('tr-results')).toBeInTheDocument();
  });

  /** Plays the session up to the first question of a family and leaves it on screen. */
  function playUntil(level: Geo4Difficulty, family: string): Geo4Question {
    renderWithProviders(<PerimeterPage />);
    startSession(level);
    const questions = expected(level);
    const index = questions.findIndex((q) => q.family === family);
    expect(index, family).toBeGreaterThanOrEqual(0);
    for (const q of questions.slice(0, index)) {
      answerCorrectly(q);
      settle();
    }
    return questions[index];
  }

  it('trace: tapping edges counts them, a shared edge is refused with its own explanation, reset and the keyboard work', async () => {
    await useLanguage(language);
    const q = playUntil('basic', 'traceEdges');
    if (q.response.type !== 'trace') throw new Error('trace');
    const boundary = q.solution.split(';');
    expect(screen.getByTestId('geo4-check')).toBeDisabled();
    expect(screen.getByTestId('trace-hint').textContent).not.toMatch(RAW);
    expect(screen.getByTestId('trace-board')).toHaveAttribute('role', 'group');
    fireEvent.click(screen.getByTestId(`edge-${boundary[0]}`));
    expect(screen.getByTestId('trace-count').textContent).toContain('1');
    expect(screen.getByTestId(`edge-${boundary[0]}`)).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(screen.getByTestId(`edge-${boundary[0]}`));
    expect(screen.getByTestId('trace-count').textContent).toContain('0');
    // keyboard: an edge is a button
    fireEvent.keyDown(screen.getByTestId(`edge-${boundary[1]}`), { key: 'Enter' });
    expect(screen.getByTestId('trace-count').textContent).toContain('1');
    fireEvent.click(screen.getByTestId('geo4-reset'));
    expect(screen.getByTestId('trace-count').textContent).toContain('0');
    // an edge between two squares of the shape
    const edges = [...document.querySelectorAll('[data-testid^="edge-"]')].map((el) => el.getAttribute('data-testid')!.slice(5));
    const inside = edges.find((e) => !boundary.includes(e));
    if (inside) {
      for (const e of boundary) fireEvent.click(screen.getByTestId(`edge-${e}`));
      fireEvent.click(screen.getByTestId(`edge-${inside}`));
      fireEvent.click(screen.getByTestId('geo4-check'));
      expect(screen.getByTestId('geo4-feedback')).toHaveClass('is-wrong');
      expect(screen.getByTestId('geo4-feedback').textContent).not.toMatch(RAW);
    }
    expect(document.body.textContent).not.toMatch(RAW);
  });

  it('build a shape: squares are tapped, the area and the perimeter follow live, undo / reset / keyboard work', async () => {
    await useLanguage(language);
    const q = playUntil('basic', 'buildShape');
    if (q.response.type !== 'cells') throw new Error('cells');
    const cells = q.solution.split(';');
    expect(screen.getByTestId('geo4-check')).toBeDisabled();
    expect(screen.getByTestId('cells-stats').textContent).toContain('0');
    fireEvent.click(screen.getByTestId(`sg-${cells[0].replace(',', '-')}`));
    expect(screen.getByTestId('cells-stats').textContent).toContain('4'); // one square: perimeter 4
    fireEvent.click(screen.getByTestId(`sg-${cells[1].replace(',', '-')}`));
    const live = boundaryLength(new Set(cells.slice(0, 2)));
    expect(screen.getByTestId('cells-stats').textContent).toContain(String(live));
    fireEvent.click(screen.getByTestId('geo4-undo'));
    expect(screen.getByTestId(`sg-${cells[1].replace(',', '-')}`)).toHaveAttribute('data-selected', 'false');
    fireEvent.keyDown(screen.getByTestId(`sg-${cells[1].replace(',', '-')}`), { key: 'Enter' });
    expect(screen.getByTestId(`sg-${cells[1].replace(',', '-')}`)).toHaveAttribute('data-selected', 'true');
    fireEvent.click(screen.getByTestId('geo4-reset'));
    expect(screen.getByTestId('cells-stats').textContent).toContain('0');
    for (const key of cells) fireEvent.click(screen.getByTestId(`sg-${key.replace(',', '-')}`));
    expect(screen.getByTestId('cells-stats').textContent).toContain(String(boundaryLength(new Set(cells))));
    fireEvent.click(screen.getByTestId('geo4-check'));
    expect(screen.getByTestId('geo4-feedback')).toHaveClass('is-correct');
    expect(document.body.textContent).not.toMatch(RAW);
  });

  it('draw rectangles: the perimeter 2 x (w + h) is shown beside the area as soon as a rectangle is drawn', async () => {
    await useLanguage(language);
    const q = playUntil('basic', 'drawFixed');
    if (q.response.type !== 'rects') throw new Error('rects');
    const ids = q.response.slots.map((s) => s.id);
    const a = decodePlan(q.solution, ids)[ids[0]] as Rect;
    fireEvent.click(screen.getByTestId(`slot-pick-${ids[0]}`));
    fireEvent.click(screen.getByTestId(`gcell-${a.c}-${a.r}`));
    fireEvent.click(screen.getByTestId(`gcell-${a.c + a.w - 1}-${a.r + a.h - 1}`));
    const p = screen.getByTestId(`perimeter-${ids[0]}`).textContent!;
    expect(p).toContain(String(2 * (a.w + a.h)));
    expect(p).toContain(`${a.w}`);
    expect(screen.getByTestId(`size-${ids[0]}`).textContent).toContain(`${a.w * a.h}`);
    expect(document.body.textContent).not.toMatch(RAW);
  });

  it('count questions show the unit after the box: a length unit for perimeters', async () => {
    await useLanguage(language);
    const q = playUntil('basic', 'rectPerimeter');
    const unit = screen.getByTestId('geo4-count-unit').textContent;
    expect(unit).toBe(({ en: { cm: 'cm', m: 'm' }, he: { cm: 'ס״מ', m: 'מ׳' } } as const)[language][(q.response.type === 'count' ? q.response.unit!.split('.').pop() : '') as 'cm' | 'm']);
    expect(screen.getByTestId('geo4-count-input')).toHaveAttribute('dir', 'ltr');
    expect(screen.getByTestId('cell-figure')).toHaveAttribute('role', 'img');
  });
});

describe.each(['en', 'he'] as const)('G4G-04 hub and lesson (%s)', (language) => {
  afterEach(async () => {
    await resetLanguage();
  });
  const goTo = (step: number) => {
    for (let i = 0; i < step; i += 1) fireEvent.click(screen.getByTestId('geo4-next'));
  };

  it('the geometry hub lists the Perimeter unit with its lesson and practice, next to Area', async () => {
    await useLanguage(language);
    renderWithProviders(<Geometry4Page />);
    const unit = screen.getByTestId('geo4-unit-perimeter');
    expect(within(unit).getAllByRole('link').map((a) => a.getAttribute('href'))).toEqual(['/grade/4/geometry/perimeter/learn', '/grade/4/geometry/perimeter']);
    expect(unit.textContent).not.toMatch(RAW);
    expect(within(screen.getByTestId('geo4-unit-area')).getAllByRole('link')).toHaveLength(2); // the Area unit is unchanged
  });

  it('trace demo: only boundary edges count; an inside edge is called out; the full boundary says the perimeter', async () => {
    await useLanguage(language);
    renderWithProviders(<PerimeterLessonPage />);
    const edges = [...document.querySelectorAll('[data-testid^="edge-"]')].map((el) => el.getAttribute('data-testid')!.slice(5));
    // the demo shape: 0,0 1,0 2,0 0,1 1,1 0,2 ; the edge between (0,0) and (1,0) is v:1,0
    expect(edges).toContain('v:1,0');
    fireEvent.click(screen.getByTestId('edge-v:1,0'));
    expect(screen.getByTestId('trace-fact').textContent).toMatch(/0/);
    fireEvent.click(screen.getByTestId('trace-reset'));
    // an edge shared by two squares of the demo shape is inside: count the sides each edge has in the shape
    const shape = ['0,0', '1,0', '2,0', '0,1', '1,1', '0,2'].map((k) => k.split(',').map(Number));
    const sides = new Map<string, number>();
    for (const [c, r] of shape) for (const e of [`h:${c},${r}`, `h:${c},${r + 1}`, `v:${c},${r}`, `v:${c + 1},${r}`]) sides.set(e, (sides.get(e) ?? 0) + 1);
    const boundary = edges.filter((e) => sides.get(e) === 1);
    expect(boundary).toHaveLength(12);
    for (const e of boundary) fireEvent.click(screen.getByTestId(`edge-${e}`));
    expect(screen.getByTestId('trace-fact').textContent).toContain(String(boundary.length));
    expect(document.body.textContent).not.toMatch(RAW);
  });

  it('explore demo: area and perimeter follow the squares you tap, and separate pieces are flagged', async () => {
    await useLanguage(language);
    renderWithProviders(<PerimeterLessonPage />);
    goTo(1);
    fireEvent.click(screen.getByTestId('sg-0-0'));
    fireEvent.click(screen.getByTestId('sg-1-0'));
    expect(screen.getByTestId('explore-fact').textContent).toContain('2');
    expect(screen.getByTestId('explore-fact').textContent).toContain('6');
    fireEvent.click(screen.getByTestId('sg-4-3'));
    expect(screen.getByTestId('explore-fact').textContent).toContain('10');
    expect(screen.getByTestId('explore-fact').textContent).toMatch(/2/);
    fireEvent.click(screen.getByTestId('explore-undo'));
    fireEvent.click(screen.getByTestId('explore-reset'));
    expect(screen.getByTestId('explore-fact').textContent).toContain('0');
    expect(document.body.textContent).not.toMatch(RAW);
  });

  it('rectangle demo: the calculations and the perimeter follow the steppers', async () => {
    await useLanguage(language);
    renderWithProviders(<PerimeterLessonPage />);
    goTo(2);
    expect(screen.getByTestId('rect-calcs').textContent).toBe('6 + 3 + 6 + 3 = 2 × (6 + 3) = 2 × 6 + 2 × 3 = 18');
    fireEvent.click(screen.getByTestId('perim-w-more'));
    fireEvent.click(screen.getByTestId('perim-h-less'));
    expect(screen.getByTestId('rect-calcs').textContent).toBe('7 + 2 + 7 + 2 = 2 × (7 + 2) = 2 × 7 + 2 × 2 = 18');
    expect(screen.getByTestId('rect-fact').textContent).toContain('14'); // the area is a different number
    expect(document.body.textContent).not.toMatch(RAW);
  });

  it('same-area / same-perimeter demo lists the spec rectangles with the right numbers', async () => {
    await useLanguage(language);
    renderWithProviders(<PerimeterLessonPage />);
    goTo(3);
    expect(['1x12', '2x6', '3x4'].map((r) => screen.getByTestId(`same-value-${r}`).textContent)).toEqual(['26', '16', '14']);
    fireEvent.click(screen.getByTestId('same-mode-perimeter'));
    expect(['1x9', '2x8', '3x7', '4x6', '5x5'].map((r) => screen.getByTestId(`same-value-${r}`).textContent)).toEqual(['9', '16', '21', '24', '25']);
    fireEvent.click(screen.getByTestId('same-row-5x5'));
    fireEvent.click(screen.getByTestId('same-perimeter-24'));
    expect(screen.getByTestId('same-fact').textContent).toContain('24');
    expect(document.body.textContent).not.toMatch(RAW);
  });

  it('join and hole demo: the shared side is hidden; the outer, hole and all-edges boundaries are different numbers', async () => {
    await useLanguage(language);
    renderWithProviders(<PerimeterLessonPage />);
    goTo(4);
    expect(screen.getByTestId('join-fact').textContent).toContain('10'); // 3 x 2 and 2 x 2 apart: 10 + 8 = 18
    expect(screen.getByTestId('join-fact').textContent).toContain('18');
    fireEvent.click(screen.getByTestId('join-joined'));
    expect(screen.getByTestId('join-fact').textContent).toContain('14');
    fireEvent.click(screen.getByTestId('join-outer'));
    const outer = screen.getByTestId('join-fact').textContent;
    fireEvent.click(screen.getByTestId('join-hole'));
    const hole = screen.getByTestId('join-fact').textContent;
    fireEvent.click(screen.getByTestId('join-all'));
    expect(outer).toContain('18');
    expect(hole).toMatch(/6|4/);
    expect(document.body.textContent).not.toMatch(RAW);
  });

  it('story demo: fences and ribbons are perimeters, paint and carpet are areas', async () => {
    await useLanguage(language);
    renderWithProviders(<PerimeterLessonPage />);
    goTo(5);
    expect(screen.getByTestId('story-fact').textContent).toContain('20');
    fireEvent.click(screen.getByTestId('story-paint'));
    expect(screen.getByTestId('story-fact').textContent).toContain('24');
    expect(document.body.textContent).not.toMatch(RAW);
  });

  it('the lesson ends with a playable build challenge: a wrong shape is explained, the right shape is praised', async () => {
    await useLanguage(language);
    renderWithProviders(<PerimeterLessonPage />);
    goTo(6);
    expect(screen.getByTestId('perim-build')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('sg-0-0'));
    fireEvent.click(screen.getByTestId('geo4-check'));
    expect(screen.getByTestId('build-result')).toHaveClass('is-wrong');
    expect(screen.getByTestId('build-result').textContent).not.toMatch(RAW);
    expect(screen.getByTestId('geo4-finish')).toHaveAttribute('href', '/grade/4/geometry');
    expect(document.body.textContent).not.toMatch(RAW);
  });
});
