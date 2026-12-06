import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, screen, within } from '@testing-library/react';
import { PolygonsPage } from '../geometry4/PolygonsPage';
import { PolygonsLessonPage } from '../geometry4/PolygonsLessonPage';
import { DENT_POLYGON } from '../../components/geometry4/units/polygons/demoFigures';
import { renderWithProviders, resetLanguage, useLanguage } from '../../test/testUtils';
import { answerCorrectly, answerWith, answerWrongly } from '../../test/geo4Driver';
import { generatePolygonsQuestions } from '../../geometry4/units/polygons/questions';
import { decodeIds, type Geo4Difficulty, type Geo4Question } from '../../geometry4/question';
import { reflexVertices } from '../../geometry4/math';

vi.setConfig({ testTimeout: 120_000 });

const SEED = Math.floor(0.5 * 0xffffffff);
const expected = (difficulty: Geo4Difficulty, count: number): Geo4Question[] =>
  generatePolygonsQuestions({ difficulty, count, seed: SEED }).map((entry) => entry.payload!);
const settle = (ms = 4000) => act(() => void vi.advanceTimersByTime(ms));
const LEVELS: Geo4Difficulty[] = ['basic', 'intermediate', 'advanced'];

/** A clearly wrong answer through the UI for any interaction type; returns how to undo it. */
function answerBadly(question: Geo4Question): (() => void) | null {
  const response = question.response;
  if (response.type === 'choice' || response.type === 'count') return answerWrongly(question) ? () => undefined : null;
  if (response.type === 'select') {
    const polygons = question.scene!.polygons?.map((p) => p.id) ?? [];
    const solution = decodeIds(question.solution);
    const bad = polygons.find((id) => !solution.includes(id));
    const pick = bad ?? solution[0];
    fireEvent.click(screen.getByTestId(`geo-hit-${pick}`));
    fireEvent.click(screen.getByTestId('geo4-check'));
    return () => fireEvent.click(screen.getByTestId(`geo-hit-${pick}`));
  }
  if (response.type === 'grid') {
    for (const [x, y] of [[0, 0], [1, 0], [2, 0]]) fireEvent.click(screen.getByTestId(`grid-${x}-${y}`));
    fireEvent.click(screen.getByTestId('geo4-check'));
    return () => fireEvent.click(screen.getByTestId('geo4-reset'));
  }
  return null;
}

describe('Polygons practice (Unit 3)', () => {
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
    renderWithProviders(<PolygonsPage />);
    for (const level of LEVELS) expect(screen.getByTestId(`tr-difficulty-${level}`)).toBeInTheDocument();
    for (const count of [5, 10, 20]) expect(screen.getByTestId(`tr-count-${count}`)).toBeInTheDocument();
    expect(screen.queryByText(/personal challenge/i)).not.toBeInTheDocument();
  });

  it.each(LEVELS)('every %s question can be answered correctly through the UI and the session completes', async (difficulty) => {
    await useLanguage('en');
    renderWithProviders(<PolygonsPage />);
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

  it('a wrong answer shows an explanation, then the same question can be retried and solved', async () => {
    await useLanguage('en');
    renderWithProviders(<PolygonsPage />);
    fireEvent.click(screen.getByTestId('tr-difficulty-advanced'));
    fireEvent.click(screen.getByTestId('tr-count-20'));
    fireEvent.click(screen.getByTestId('tr-start'));
    const seenTypes = new Set<string>();
    for (const question of expected('advanced', 20)) {
      const undo = answerBadly(question);
      expect(undo, question.family).not.toBeNull();
      seenTypes.add(question.response.type);
      const feedback = screen.getByTestId('geo4-feedback');
      expect(feedback).toHaveClass('is-wrong');
      expect(feedback.textContent!.length).toBeGreaterThan(25);
      expect(feedback.textContent).not.toMatch(/geometry4\./);
      settle(2600);
      expect(screen.getByTestId('geo4-question')).toHaveAttribute('data-family', question.family);
      undo!();
      answerCorrectly(question);
      expect(screen.getByTestId('geo4-feedback')).toHaveClass('is-correct');
      settle();
    }
    expect(seenTypes.has('grid')).toBe(true);
    expect(screen.getByTestId('tr-results')).toBeInTheDocument();
  });

  it('grid construction is judged from the shape: a different valid shape is accepted, a crossing shape explained', async () => {
    await useLanguage('en');
    renderWithProviders(<PolygonsPage />);
    fireEvent.click(screen.getByTestId('tr-difficulty-advanced'));
    fireEvent.click(screen.getByTestId('tr-count-20'));
    fireEvent.click(screen.getByTestId('tr-start'));
    const questions = expected('advanced', 20);
    const index = questions.findIndex((q) => q.family === 'constructNGon');
    expect(index).toBeGreaterThanOrEqual(0);
    for (const q of questions.slice(0, index)) {
      answerCorrectly(q);
      settle();
    }
    const q = questions[index];
    const n = Number(/\.n(\d)$/.exec(q.promptKey)![1]);
    answerWith(q, '0,0;3,3;3,0;0,3');
    expect(screen.getByTestId('geo4-feedback').textContent).toMatch(/cross/i);
    settle(2600);
    fireEvent.click(screen.getByTestId('geo4-reset'));
    const shapes: Record<number, string> = {
      4: '1,1;6,1;6,4;1,4',
      5: '1,3;3,1;6,1;6,5;2,5',
      6: '1,1;4,1;6,3;6,6;3,6;1,4',
      7: '1,1;4,1;6,2;6,5;4,6;2,6;1,4',
    };
    answerWith(q, shapes[n]);
    expect(screen.getByTestId('geo4-feedback')).toHaveClass('is-correct');
    settle();
  });

  it('uses selection, counting, choice and grid construction (more than multiple choice)', () => {
    const types = new Set<string>();
    for (const level of LEVELS) for (const q of expected(level, 20)) types.add(q.response.type);
    for (const type of ['select', 'count', 'choice', 'grid']) expect(types.has(type), type).toBe(true);
  });

  it('shows Hebrew questions and feedback without raw keys and keeps the figures left-to-right', async () => {
    await useLanguage('he');
    renderWithProviders(<PolygonsPage />);
    fireEvent.click(screen.getByTestId('tr-difficulty-intermediate'));
    fireEvent.click(screen.getByTestId('tr-count-10'));
    fireEvent.click(screen.getByTestId('tr-start'));
    for (const question of expected('intermediate', 10)) {
      for (const svg of document.querySelectorAll('.geo4-canvas')) expect((svg as SVGElement).style.direction).toBe('ltr');
      expect(document.body.textContent).not.toMatch(/geometry4\./);
      answerCorrectly(question);
      expect(document.body.textContent).not.toMatch(/geometry4\./);
      settle();
    }
    expect(screen.getByTestId('tr-results')).toBeInTheDocument();
  });
});

describe('Polygons lesson', () => {
  afterEach(async () => {
    await resetLanguage();
  });

  const next = () => fireEvent.click(screen.getByTestId('geo4-next'));
  const title = () => screen.getByTestId('geo4-step-title').textContent;

  it('steps through all eight steps and finishes (English)', async () => {
    await useLanguage('en');
    renderWithProviders(<PolygonsLessonPage />);
    const titles: string[] = [];
    for (let i = 0; i < 7; i += 1) {
      titles.push(title()!);
      expect(document.body.textContent).not.toMatch(/geometry4\./);
      next();
    }
    titles.push(title()!);
    expect(new Set(titles).size).toBe(8);
    expect(screen.getByTestId('geo4-finish')).toBeInTheDocument();
    expect(screen.queryByTestId('geo4-next')).not.toBeInTheDocument();
    fireEvent.click(screen.getByTestId('geo4-prev'));
    expect(title()).toBe(titles[6]);
  });

  it('the gallery separates polygons from non-polygons with reasons', async () => {
    await useLanguage('en');
    renderWithProviders(<PolygonsLessonPage />);
    fireEvent.click(screen.getByTestId('gallery-dent'));
    expect(screen.getByTestId('gallery-verdict').textContent).toMatch(/dent/i);
    fireEvent.click(screen.getByTestId('gallery-tab-not'));
    expect(screen.getByTestId('gallery-verdict').textContent).toMatch(/tap a figure/i);
    fireEvent.click(screen.getByTestId('gallery-open'));
    expect(screen.getByTestId('gallery-verdict').textContent).toMatch(/closed/i);
    fireEvent.click(screen.getByTestId('gallery-circle'));
    expect(screen.getByTestId('gallery-verdict').textContent).toMatch(/straight sides/i);
    fireEvent.click(screen.getByTestId('gallery-crossing'));
    expect(screen.getByTestId('gallery-verdict').textContent).toMatch(/cross/i);
  });

  it('the three-rule checker follows the figure', async () => {
    await useLanguage('en');
    renderWithProviders(<PolygonsLessonPage />);
    next();
    fireEvent.click(screen.getByTestId('gallery-irregular'));
    for (const rule of ['closed', 'straight', 'noCross']) expect(screen.getByTestId(`rule-${rule}`)).toHaveAttribute('data-ok', 'true');
    expect(screen.getByTestId('rule-verdict').textContent).toMatch(/is a polygon/i);
    fireEvent.click(screen.getByTestId('gallery-circle'));
    expect(screen.getByTestId('rule-straight')).toHaveAttribute('data-ok', 'false');
    expect(screen.getByTestId('rule-verdict').textContent).toMatch(/not a polygon/i);
    fireEvent.click(screen.getByTestId('gallery-crossing'));
    expect(screen.getByTestId('rule-noCross')).toHaveAttribute('data-ok', 'false');
    fireEvent.click(screen.getByTestId('gallery-open'));
    expect(screen.getByTestId('rule-closed')).toHaveAttribute('data-ok', 'false');
  });

  it('sides and vertices can be marked by tapping, and turning keeps the counts', async () => {
    await useLanguage('en');
    renderWithProviders(<PolygonsLessonPage />);
    next();
    next();
    fireEvent.click(screen.getByTestId('geo-hit-s0'));
    fireEvent.click(screen.getByTestId('geo-hit-s1'));
    expect(screen.getByTestId('parts-count').textContent).toMatch(/2 of 5/);
    fireEvent.click(screen.getByTestId('parts-all'));
    expect(screen.getByTestId('parts-count').textContent).toMatch(/5 of 5/);
    fireEvent.click(screen.getByTestId('parts-vertices'));
    expect(screen.getByTestId('parts-count').textContent).toMatch(/0 of 5/);
    fireEvent.click(screen.getByTestId('geo-hit-v2'));
    expect(screen.getByTestId('parts-count').textContent).toMatch(/1 of 5/);
    expect(screen.queryByTestId('parts-same')).not.toBeInTheDocument();
    fireEvent.click(screen.getByTestId('parts-turn'));
    expect(screen.getByTestId('parts-same').textContent).toMatch(/5 sides and 5 vertices/);
    // Keyboard alternative: the hit targets are focusable buttons that react to Enter.
    const target = screen.getByTestId('geo-hit-v3');
    expect(target).toHaveAttribute('tabindex', '0');
    fireEvent.keyDown(target, { key: 'Enter' });
    expect(screen.getByTestId('parts-count').textContent).toMatch(/2 of 5/);
  });

  it('shows the names of all the polygons including rectangle and square', async () => {
    await useLanguage('he');
    renderWithProviders(<PolygonsLessonPage />);
    for (let i = 0; i < 3; i += 1) next();
    const names = ['משולש', 'מרובע', 'מחומש', 'משושה', 'משובע', 'מתומן'];
    const cards = [3, 4, 5, 6, 7, 8].map((n) => screen.getByTestId(`name-card-${n}`));
    cards.forEach((card, i) => expect(within(card).getByText(names[i])).toBeInTheDocument());
    expect(within(screen.getByTestId('name-card-rectangle')).getByText('מלבן')).toBeInTheDocument();
    expect(within(screen.getByTestId('name-card-square')).getByText('ריבוע')).toBeInTheDocument();
  });

  it('the explorer builds regular, uneven and dented polygons of 3 to 8 sides', async () => {
    await useLanguage('en');
    renderWithProviders(<PolygonsLessonPage />);
    for (let i = 0; i < 4; i += 1) next();
    expect(screen.getByTestId('explore-counts').textContent).toMatch(/5 sides and 5 vertices/);
    expect(screen.getByTestId('explore-name').textContent).toBe('pentagon');
    fireEvent.click(screen.getByTestId('explore-more'));
    expect(screen.getByTestId('explore-name').textContent).toBe('hexagon');
    fireEvent.click(screen.getByTestId('explore-dent'));
    expect(screen.getByTestId('explore-dentinfo').textContent).toMatch(/inward/);
    fireEvent.click(screen.getByTestId('explore-turn'));
    fireEvent.click(screen.getByTestId('explore-another'));
    expect(screen.getByTestId('explore-counts').textContent).toMatch(/6 sides/);
    expect(screen.getByTestId('explore-dentinfo').textContent).toMatch(/inward/);
    fireEvent.click(screen.getByTestId('explore-regular'));
    expect(screen.getByTestId('explore-dentinfo').textContent).toMatch(/outward/);
    for (let i = 0; i < 3; i += 1) fireEvent.click(screen.getByTestId('explore-fewer'));
    expect(screen.getByTestId('explore-name').textContent).toBe('triangle');
    expect(screen.getByTestId('explore-dent')).toBeDisabled();
    expect(screen.getByTestId('explore-fewer')).toBeDisabled();
    for (let i = 0; i < 5; i += 1) fireEvent.click(screen.getByTestId('explore-more'));
    expect(screen.getByTestId('explore-name').textContent).toBe('octagon');
    expect(screen.getByTestId('explore-more')).toBeDisabled();
  });

  it('the dent demo tells an inward corner from an outward one', async () => {
    await useLanguage('en');
    renderWithProviders(<PolygonsLessonPage />);
    for (let i = 0; i < 5; i += 1) next();
    const dents = reflexVertices(DENT_POLYGON.pts).map((i) => `v${i}`);
    const other = DENT_POLYGON.pts.map((_, i) => `v${i}`).find((id) => !dents.includes(id))!;
    fireEvent.click(screen.getByTestId(`geo-hit-${other}`));
    expect(screen.getByTestId('dent-feedback').textContent).toMatch(/points outward/);
    fireEvent.click(screen.getByTestId(`geo-hit-${dents[0]}`));
    expect(screen.getByTestId('dent-feedback').textContent).toMatch(/points inward/);
  });

  it('the quadrilateral demo reads right angles and equal sides from the shape', async () => {
    await useLanguage('en');
    renderWithProviders(<PolygonsLessonPage />);
    for (let i = 0; i < 6; i += 1) next();
    fireEvent.click(screen.getByTestId('quad-square'));
    expect(screen.getByTestId('quad-right').textContent).toMatch(/yes/);
    expect(screen.getByTestId('quad-equal').textContent).toMatch(/yes/);
    expect(screen.getByTestId('quad-squareIsRect')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('quad-rectangle'));
    expect(screen.getByTestId('quad-right').textContent).toMatch(/yes/);
    expect(screen.getByTestId('quad-equal').textContent).toMatch(/no/);
    expect(screen.queryByTestId('quad-squareIsRect')).not.toBeInTheDocument();
    fireEvent.click(screen.getByTestId('quad-rhombus'));
    expect(screen.getByTestId('quad-right').textContent).toMatch(/no/);
    expect(screen.getByTestId('quad-equal').textContent).toMatch(/yes/);
    fireEvent.click(screen.getByTestId('quad-trapezoid'));
    expect(screen.getByTestId('quad-verdict').textContent).toMatch(/neither a square nor a rectangle/);
  });

  it('the grid builder names valid polygons and explains invalid ones', async () => {
    await useLanguage('en');
    renderWithProviders(<PolygonsLessonPage />);
    for (let i = 0; i < 7; i += 1) next();
    const tap = (x: number, y: number) => fireEvent.click(screen.getByTestId(`grid-${x}-${y}`));
    expect(screen.getByTestId('build-status').textContent).toMatch(/at least 3/);
    tap(1, 1);
    tap(5, 1);
    tap(3, 1);
    expect(screen.getByTestId('build-status').textContent).toMatch(/not a real corner|lie on top|touch/);
    fireEvent.click(screen.getByTestId('build-undo'));
    tap(3, 5);
    expect(screen.getByTestId('build-status').textContent).toMatch(/polygon with 3 sides/);
    expect(screen.getByTestId('build-status').textContent).toMatch(/triangle/);
    tap(1, 5);
    tap(0, 3);
    expect(screen.getByTestId('build-status').textContent).toMatch(/5 sides/);
    expect(screen.getByTestId('build-status').textContent).toMatch(/pentagon/);
    fireEvent.click(screen.getByTestId('build-reset'));
    tap(0, 0);
    tap(4, 4);
    tap(4, 0);
    tap(0, 4);
    expect(screen.getByTestId('build-status').textContent).toMatch(/cross/);
  });

  it('every step renders in Hebrew without raw keys', async () => {
    await useLanguage('he');
    renderWithProviders(<PolygonsLessonPage />);
    for (let i = 0; i < 8; i += 1) {
      expect(title()!.length).toBeGreaterThan(2);
      expect(document.body.textContent).not.toMatch(/geometry4\./);
      for (const svg of document.querySelectorAll('.geo4-canvas')) expect((svg as SVGElement).style.direction).toBe('ltr');
      if (i < 7) next();
    }
  });
});
