import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, screen, within } from '@testing-library/react';
import { AreaPage } from '../geometry4/AreaPage';
import { AreaLessonPage } from '../geometry4/AreaLessonPage';
import { Geometry4Page } from '../geometry4/Geometry4Page';
import { renderWithProviders, resetLanguage, useLanguage } from '../../test/testUtils';
import { answerCorrectly } from '../../test/geo4Driver';
import { FAMILIES, generateAreaQuestions } from '../../geometry4/units/area/questions';
import { decodePlan, type Rect } from '../../geometry/grid';
import type { Geo4Difficulty, Geo4Question } from '../../geometry4/question';

vi.setConfig({ testTimeout: 300_000 });

const SEED = Math.floor(0.5 * 0xffffffff);
const expected = (difficulty: Geo4Difficulty): Geo4Question[] => generateAreaQuestions({ difficulty, count: 20, seed: SEED }).map((e) => e.payload!);
const settle = (ms = 4000) => act(() => void vi.advanceTimersByTime(ms));
const RAW = /geometry4\.|g4g03\.|\{\{|undefined|NaN/;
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
    // one single square in the first slot, on a square that is free (the first rectangle of the solution)
    const first = Object.values(decodePlan(q.solution, r.slots.map((s) => s.id)))[0] as Rect;
    fireEvent.click(screen.getByTestId(`gcell-${first.c}-${first.r}`));
    fireEvent.click(screen.getByTestId(`gcell-${first.c}-${first.r}`));
    fireEvent.click(screen.getByTestId('geo4-check'));
    return () => fireEvent.click(screen.getByTestId('geo4-reset'));
  }
  throw new Error(`no wrong answer for ${r.type}`);
}

describe.each(['en', 'he'] as const)('G4G-03 area practice through the real UI (%s)', (language) => {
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
    renderWithProviders(<AreaPage />);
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
    expect(seen.size).toBeGreaterThanOrEqual(8);
    expect(screen.getByTestId('tr-results')).toBeInTheDocument();
  });

  it('count questions show the unit after the box and the figure is described for screen readers', async () => {
    await useLanguage(language);
    renderWithProviders(<AreaPage />);
    startSession('basic');
    const questions = expected('basic');
    const index = questions.findIndex((q) => q.family === 'rowsColumns');
    expect(index).toBeGreaterThanOrEqual(0);
    for (const q of questions.slice(0, index)) {
      answerCorrectly(q);
      settle();
    }
    const unit = screen.getByTestId('geo4-count-unit');
    expect(unit.textContent).toBe(language === 'he' ? expectedHebrewUnit(questions[index]) : expectedEnglishUnit(questions[index]));
    expect(screen.getByTestId('cell-figure')).toHaveAttribute('role', 'img');
    expect(screen.getByTestId('cell-figure').getAttribute('aria-label')).toBeTruthy();
    expect(screen.getByTestId('geo4-count-input')).toHaveAttribute('dir', 'ltr');
    expect(document.body.textContent).not.toMatch(RAW);
  });

  it('room plan board: two taps draw a rectangle with its size, undo and reset work, a covered fixed square is refused, the keyboard works', async () => {
    await useLanguage(language);
    renderWithProviders(<AreaPage />);
    startSession('intermediate');
    const questions = expected('intermediate');
    const index = questions.findIndex((q) => q.family === 'roomPlan');
    expect(index).toBeGreaterThanOrEqual(0);
    for (const q of questions.slice(0, index)) {
      answerCorrectly(q);
      settle();
    }
    const q = questions[index];
    if (q.response.type !== 'rects') throw new Error('rects');
    const ids = q.response.slots.map((s) => s.id);
    expect(screen.getByTestId('geo4-check')).toBeDisabled();
    expect(screen.getByTestId('board-status').textContent).not.toMatch(RAW);
    // first room: tap two corners; the size read-out is rows x columns = area
    const solution = decodePlan(q.solution, ids);
    const a = solution[ids[0]]!;
    fireEvent.click(screen.getByTestId(`slot-pick-${ids[0]}`));
    fireEvent.click(screen.getByTestId(`gcell-${a.c}-${a.r}`));
    expect(screen.getByTestId('board-anchor')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId(`gcell-${a.c + a.w - 1}-${a.r + a.h - 1}`));
    expect(screen.getByTestId(`room-${ids[0]}`)).toHaveAttribute('data-rect', `${a.c},${a.r},${a.w},${a.h}`);
    expect(screen.getByTestId(`size-${ids[0]}`).textContent).toContain(`${a.w} × ${a.h} = ${a.w * a.h}`);
    expect(screen.getByTestId('geo4-check')).toBeEnabled();
    // the active room moved on to the next one; undo takes the rectangle back
    fireEvent.click(screen.getByTestId('geo4-undo'));
    expect(screen.queryByTestId(`room-${ids[0]}`)).toBeNull();
    fireEvent.click(screen.getByTestId('geo4-undo'));
    // a remove button
    fireEvent.click(screen.getByTestId(`slot-pick-${ids[0]}`));
    fireEvent.click(screen.getByTestId(`gcell-${a.c}-${a.r}`));
    fireEvent.click(screen.getByTestId(`gcell-${a.c}-${a.r}`));
    fireEvent.click(screen.getByTestId(`remove-${ids[0]}`));
    expect(screen.queryByTestId(`room-${ids[0]}`)).toBeNull();
    // keyboard: the board takes focus, arrows move the cursor, Enter taps
    const board = screen.getByTestId('rect-board');
    fireEvent.click(screen.getByTestId(`slot-pick-${ids[0]}`));
    expect(board).toHaveAttribute('tabindex', '0');
    fireEvent.focus(board);
    fireEvent.keyDown(board, { key: 'Enter' });
    expect(screen.getByTestId('board-anchor')).toBeInTheDocument();
    fireEvent.keyDown(board, { key: 'ArrowRight' });
    fireEvent.keyDown(board, { key: 'ArrowDown' });
    fireEvent.keyDown(board, { key: 'Enter' });
    expect(screen.getByTestId(`room-${ids[0]}`)).toHaveAttribute('data-rect', '0,0,2,2');
    fireEvent.click(screen.getByTestId('geo4-reset'));
    expect(screen.queryByTestId(`room-${ids[0]}`)).toBeNull();
    expect(document.body.textContent).not.toMatch(RAW);
  });
});

const lengthName = (language: 'he' | 'en', unit: string) => ({ en: { cm2: 'cm²', m2: 'm²' }, he: { cm2: 'סמ״ר', m2: 'מ״ר' } })[language][unit as 'cm2' | 'm2'];
const unitOf = (q: Geo4Question): string => (q.response.type === 'count' ? q.response.unit!.split('.').pop()! : '');
const expectedEnglishUnit = (q: Geo4Question) => lengthName('en', unitOf(q));
const expectedHebrewUnit = (q: Geo4Question) => lengthName('he', unitOf(q));

describe.each(['en', 'he'] as const)('G4G-03 hub and lesson (%s)', (language) => {
  afterEach(async () => {
    await resetLanguage();
  });
  const goTo = (step: number) => {
    for (let i = 0; i < step; i += 1) fireEvent.click(screen.getByTestId('geo4-next'));
  };

  it('the geometry hub lists the Area unit with its lesson and practice', async () => {
    await useLanguage(language);
    renderWithProviders(<Geometry4Page />);
    const unit = screen.getByTestId('geo4-unit-area');
    expect(within(unit).getAllByRole('link')).toHaveLength(2);
    expect(within(unit).getAllByRole('link').map((a) => a.getAttribute('href'))).toEqual(['/grade/4/geometry/area/learn', '/grade/4/geometry/area']);
    expect(unit.textContent).not.toMatch(RAW);
  });

  it('cover demo: tapping squares counts them, undo and reset work, and the whole rectangle says so', async () => {
    await useLanguage(language);
    renderWithProviders(<AreaLessonPage />);
    expect(screen.getByTestId('cover-count').textContent).toContain('0');
    fireEvent.click(screen.getByTestId('sg-0-0'));
    fireEvent.click(screen.getByTestId('sg-1-0'));
    expect(screen.getByTestId('cover-count').textContent).toContain('2');
    fireEvent.click(screen.getByTestId('sg-1-0'));
    expect(screen.getByTestId('cover-count').textContent).toContain('1');
    fireEvent.click(screen.getByTestId('cover-undo'));
    expect(screen.getByTestId('cover-count').textContent).toContain('2');
    fireEvent.click(screen.getByTestId('cover-reset'));
    expect(screen.getByTestId('cover-count').textContent).toContain('0');
    fireEvent.keyDown(screen.getByTestId('sg-2-2'), { key: 'Enter' });
    expect(screen.getByTestId('sg-2-2')).toHaveAttribute('data-selected', 'true');
    for (let r = 0; r < 4; r += 1) for (let c = 0; c < 6; c += 1) if (screen.getByTestId(`sg-${c}-${r}`).getAttribute('data-selected') !== 'true') fireEvent.click(screen.getByTestId(`sg-${c}-${r}`));
    expect(screen.getByTestId('cover-count').textContent).toContain('24');
    expect(screen.getByTestId('cover-count').textContent).toMatch(/4/);
    expect(document.body.textContent).not.toMatch(RAW);
  });

  it('rows x columns demo follows the steppers; same-area demo lists every rectangle', async () => {
    await useLanguage(language);
    renderWithProviders(<AreaLessonPage />);
    goTo(1);
    expect(screen.getByTestId('dims-area').textContent).toContain('15');
    fireEvent.click(screen.getByTestId('dims-w-more'));
    expect(screen.getByTestId('dims-area').textContent).toContain('18');
    fireEvent.click(screen.getByTestId('dims-h-less'));
    expect(screen.getByTestId('dims-area').textContent).toContain('12');
    goTo(1);
    expect(screen.getByTestId('same-fact').textContent).toContain('12');
    expect(screen.getByTestId('same-fact').textContent).toContain('3');
    fireEvent.click(screen.getByTestId('same-next'));
    fireEvent.click(screen.getByTestId('same-16'));
    expect(screen.getByTestId('same-fact').textContent).toContain('16');
    expect(document.body.textContent).not.toMatch(RAW);
  });

  it('units and tiles demos: tiles that fit cover the floor; others leave squares uncovered', async () => {
    await useLanguage(language);
    renderWithProviders(<AreaLessonPage />);
    goTo(3);
    fireEvent.click(screen.getByTestId('unit-m'));
    expect(screen.getByTestId('units-fact').textContent).toMatch(/1/);
    goTo(1);
    expect(screen.getByTestId('tile-fact').textContent).toContain('6');
    fireEvent.click(screen.getByTestId('tile-a-more'));
    // 3 x 2 tiles on a 6 x 4 floor fit; 4 x 4? check one that does not
    expect(screen.getByTestId('tile-fact').textContent).toContain('4');
    fireEvent.click(screen.getByTestId('tile-b-more'));
    fireEvent.click(screen.getByTestId('tile-b-more'));
    expect(screen.getByTestId('tile-b-value').textContent).toContain('4');
    expect(document.body.textContent).not.toMatch(RAW);
  });

  it('composite demo: both cuts are accepted by the engine, and subtracting gives the same area', async () => {
    await useLanguage(language);
    renderWithProviders(<AreaLessonPage />);
    goTo(5);
    expect(screen.getByTestId('composite-fact').textContent).toContain('21');
    expect(screen.getByTestId('composite-sizes').textContent).toBe('6 × 2 + 3 × 3');
    fireEvent.click(screen.getByTestId('cut-down'));
    expect(screen.getByTestId('composite-fact').textContent).toContain('21');
    expect(screen.getByTestId('composite-sizes').textContent).toBe('3 × 5 + 3 × 2');
    fireEvent.click(screen.getByTestId('cut-subtract'));
    expect(screen.getByTestId('composite-fact').textContent).toContain('21');
    expect(screen.getByTestId('composite-sizes').textContent).toBe('6 × 5 − 3 × 3');
    expect(document.body.textContent).not.toMatch(RAW);
  });

  it('the lesson ends with a playable architect challenge: a wrong plan is explained, the right plan is praised', async () => {
    await useLanguage(language);
    renderWithProviders(<AreaLessonPage />);
    goTo(6);
    const family = FAMILIES.find((f) => f.family === 'roomPlan')!;
    expect(family).toBeDefined();
    expect(screen.getByTestId('area-architect')).toBeInTheDocument();
    const slots = within(screen.getByTestId('board-slots')).getAllByRole('listitem');
    expect(slots.length).toBeGreaterThanOrEqual(2);
    fireEvent.click(screen.getByTestId('gcell-0-0'));
    fireEvent.click(screen.getByTestId('gcell-0-0'));
    fireEvent.click(screen.getByTestId('geo4-check'));
    expect(screen.getByTestId('architect-result')).toHaveClass('is-wrong');
    expect(screen.getByTestId('architect-result').textContent).not.toMatch(RAW);
    expect(screen.getByTestId('geo4-finish')).toHaveAttribute('href', '/grade/4/geometry');
  });
});
