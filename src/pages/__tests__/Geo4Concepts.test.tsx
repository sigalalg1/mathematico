import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, screen, within } from '@testing-library/react';
import { ConceptsPage } from '../geometry4/ConceptsPage';
import { ConceptsLessonPage } from '../geometry4/ConceptsLessonPage';
import { MatchBlock } from '../../components/geometry4/MatchBlock';
import { renderWithProviders, resetLanguage, useLanguage } from '../../test/testUtils';
import { answerCorrectly, answerWith, answerWrongly, registerGeo4Driver } from '../../test/geo4Driver';
import { generateConceptsQuestions } from '../../geometry4/units/concepts/questions';
import { LIBRARY_SECTIONS } from '../../geometry4/units/concepts/concepts';
import type { Geo4Question } from '../../geometry4/question';

vi.setConfig({ testTimeout: 120_000 });

// The match block belongs to this unit, so its test driver lives here: tap the left item, then its partner on the right.
registerGeo4Driver('match', (_question, value) => {
  for (const pair of value.split(',')) {
    const [left, right] = pair.split(':');
    fireEvent.click(screen.getByTestId(`geo4-match-left-${left}`));
    fireEvent.click(screen.getByTestId(`geo4-match-right-${right}`));
  }
  fireEvent.click(screen.getByTestId('geo4-check'));
});

const SEED = Math.floor(0.5 * 0xffffffff);
const expected = (difficulty: 'basic' | 'intermediate' | 'advanced', count: number) =>
  generateConceptsQuestions({ difficulty, count, seed: SEED }).map((entry) => entry.payload!);
const settle = (ms = 4000) => act(() => void vi.advanceTimersByTime(ms));

function start(difficulty: 'basic' | 'intermediate' | 'advanced', count: 5 | 10 | 20 = 20) {
  fireEvent.click(screen.getByTestId(`tr-difficulty-${difficulty}`));
  fireEvent.click(screen.getByTestId(`tr-count-${count}`));
  fireEvent.click(screen.getByTestId('tr-start'));
}

describe('Concepts practice page', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(Math, 'random').mockReturnValue(0.5);
  });
  afterEach(async () => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    await resetLanguage();
  });

  it('offers three levels, 5/10/20 questions and no timed challenge', async () => {
    await useLanguage('en');
    renderWithProviders(<ConceptsPage />);
    for (const level of ['basic', 'intermediate', 'advanced']) expect(screen.getByTestId(`tr-difficulty-${level}`)).toBeInTheDocument();
    for (const count of [5, 10, 20]) expect(screen.getByTestId(`tr-count-${count}`)).toBeInTheDocument();
    expect(screen.queryByText(/challenge/i)).not.toBeInTheDocument();
  });

  it.each(['basic', 'intermediate', 'advanced'] as const)('every %s question can be answered correctly through the real UI and the session ends on the results screen', async (difficulty) => {
    await useLanguage('en');
    renderWithProviders(<ConceptsPage />);
    start(difficulty);
    for (const question of expected(difficulty, 20)) {
      expect(screen.getByTestId('geo4-question')).toHaveAttribute('data-family', question.family);
      expect(screen.getByTestId('geo4-question')).toHaveAttribute('data-type', question.response.type);
      answerCorrectly(question);
      expect(screen.getByTestId('geo4-feedback'), question.family).toHaveClass('is-correct');
      settle();
    }
    expect(screen.getByTestId('tr-results')).toBeInTheDocument();
  });

  it('uses choice, select and match across the levels', () => {
    const kinds = new Set((['basic', 'intermediate', 'advanced'] as const).flatMap((level) => expected(level, 20).map((q) => q.response.type)));
    for (const kind of ['choice', 'select', 'match']) expect(kinds.has(kind as never), kind).toBe(true);
  });

  it('after a wrong answer shows an explanation and lets the student retry the same question', async () => {
    await useLanguage('en');
    renderWithProviders(<ConceptsPage />);
    start('basic');
    const questions = expected('basic', 20);
    const index = questions.findIndex((q) => q.response.type === 'choice');
    for (const question of questions.slice(0, index)) {
      answerCorrectly(question);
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

  it('a wrong pairing explains the concept and marks each pair; fixing it succeeds', async () => {
    await useLanguage('en');
    renderWithProviders(<ConceptsPage />);
    start('basic');
    const questions = expected('basic', 20);
    const index = questions.findIndex((q) => q.response.type === 'match');
    expect(index).toBeGreaterThanOrEqual(0);
    for (const question of questions.slice(0, index)) {
      answerCorrectly(question);
      settle();
    }
    const target = questions[index];
    const pairs = target.solution.split(',').map((p) => p.split(':'));
    const wrong = pairs.map(([l], i) => `${l}:${pairs[(i + 1) % pairs.length][1]}`).join(',');
    answerWith(target, wrong);
    expect(screen.getByTestId('geo4-feedback')).toHaveClass('is-wrong');
    expect(document.querySelectorAll('.geo4-match-glyph.is-wrong').length).toBeGreaterThanOrEqual(2);
    settle();
    // Same question again: unpair one pair by tapping it, re-pair correctly and check.
    expect(screen.getByTestId('geo4-question')).toHaveAttribute('data-family', target.family);
    for (const [left] of pairs) fireEvent.click(screen.getByTestId(`geo4-match-left-${left}`));
    answerCorrectly(target);
    expect(screen.getByTestId('geo4-feedback')).toHaveClass('is-correct');
  });

  it('shows Hebrew text with no raw translation keys while playing', async () => {
    await useLanguage('he');
    renderWithProviders(<ConceptsPage />);
    start('intermediate', 10);
    for (const question of expected('intermediate', 10)) {
      expect(document.body.textContent).not.toMatch(/geometry4\./);
      answerCorrectly(question);
      expect(document.body.textContent).not.toMatch(/geometry4\./);
      settle();
    }
    expect(screen.getByTestId('tr-results')).toBeInTheDocument();
  });
});

// ------------------------------------------------------------- the match block
describe('MatchBlock', () => {
  const question: Geo4Question = {
    id: 'm',
    family: 'matchTest',
    difficulty: 'basic',
    promptKey: 'geometry4.concepts.ask.matchDefinition',
    response: {
      type: 'match',
      left: [{ id: 'c-point', labelKey: 'geometry4.concepts.concept.point.name' }, { id: 'c-ray', labelKey: 'geometry4.concepts.concept.ray.name' }],
      right: [{ id: 'r-ray', labelKey: 'geometry4.concepts.concept.ray.def' }, { id: 'r-point', labelKey: 'geometry4.concepts.concept.point.def' }],
    },
    evaluate: () => ({ correct: true, messageKey: 'x' }),
    solution: 'c-point:r-point,c-ray:r-ray',
    answerText: '1-B, 2-A',
  };
  const setup = (props: Partial<{ locked: boolean; marks: Record<string, 'correct' | 'wrong' | 'missing'> }> = {}) => {
    const submit = vi.fn();
    const onEdit = vi.fn();
    renderWithProviders(<MatchBlock question={question} locked={props.locked ?? false} marks={props.marks ?? {}} submit={submit} onEdit={onEdit} />);
    return { submit, onEdit };
  };
  const tap = (id: string) => fireEvent.click(screen.getByTestId(id));

  beforeEach(async () => {
    await useLanguage('en');
  });
  afterEach(async () => resetLanguage());

  it('pairs by tapping left then right, in either order, and the check button waits for every pair', () => {
    const { submit } = setup();
    expect(screen.getByTestId('geo4-check')).toBeDisabled();
    tap('geo4-match-left-c-point');
    expect(screen.getByTestId('geo4-match-left-c-point')).toHaveAttribute('aria-pressed', 'true');
    tap('geo4-match-right-r-point');
    expect(screen.getByTestId('geo4-match-right-r-point')).toHaveClass('is-paired');
    expect(screen.getByTestId('geo4-check')).toBeDisabled();
    tap('geo4-match-right-r-ray'); // right first …
    tap('geo4-match-left-c-ray'); // … then left
    expect(screen.getByTestId('geo4-check')).toBeEnabled();
    fireEvent.click(screen.getByTestId('geo4-check'));
    expect(submit).toHaveBeenCalledWith('c-point:r-point,c-ray:r-ray');
  });

  it('tapping a paired item unpairs it, and the submitted encoding is sorted', () => {
    const { submit } = setup();
    tap('geo4-match-left-c-ray');
    tap('geo4-match-right-r-ray');
    tap('geo4-match-left-c-point');
    tap('geo4-match-right-r-point');
    tap('geo4-match-right-r-ray'); // unpair from the right side
    expect(screen.getByTestId('geo4-check')).toBeDisabled();
    expect(screen.getByTestId('geo4-match-left-c-ray')).not.toHaveClass('is-paired');
    tap('geo4-match-left-c-ray');
    tap('geo4-match-right-r-ray');
    fireEvent.click(screen.getByTestId('geo4-check'));
    expect(submit).toHaveBeenCalledWith('c-point:r-point,c-ray:r-ray');
    // reset clears everything
    fireEvent.click(screen.getByTestId('geo4-reset'));
    expect(screen.getByTestId('geo4-check')).toBeDisabled();
  });

  it('can re-pair an item by unpairing first, and tapping the selected item again cancels the selection', () => {
    setup();
    tap('geo4-match-left-c-point');
    tap('geo4-match-left-c-point');
    expect(screen.getByTestId('geo4-match-left-c-point')).toHaveAttribute('aria-pressed', 'false');
    tap('geo4-match-left-c-point');
    tap('geo4-match-right-r-ray');
    tap('geo4-match-left-c-point'); // unpair
    tap('geo4-match-left-c-point');
    tap('geo4-match-right-r-point');
    expect(screen.getByTestId('geo4-match-right-r-point')).toHaveClass('is-paired');
    expect(screen.getByTestId('geo4-match-right-r-ray')).not.toHaveClass('is-paired');
  });

  it('shows a glyph as well as a colour for each marked pair, and is read-only while locked', () => {
    setup({ locked: true, marks: { 'c-point': 'correct', 'r-point': 'correct', 'c-ray': 'wrong', 'r-ray': 'wrong' } });
    expect(within(screen.getByTestId('geo4-match-left-c-point')).getByText('✓')).toBeInTheDocument();
    expect(within(screen.getByTestId('geo4-match-left-c-ray')).getByText('✕')).toBeInTheDocument();
    expect(screen.getByTestId('geo4-match-left-c-point')).toBeDisabled();
  });

  it('is reachable by keyboard: items and buttons are real buttons with names', () => {
    setup();
    for (const el of screen.getByTestId('geo4-match').querySelectorAll('button')) {
      expect(el.tagName).toBe('BUTTON');
      expect(el.getAttribute('aria-label')).toBeTruthy();
    }
  });
});

// ------------------------------------------------------------------- the lesson
describe('Concepts lesson page', () => {
  afterEach(async () => resetLanguage());
  const ids = LIBRARY_SECTIONS.flatMap((s) => s.concepts);

  it('is a concept library: every concept has a definition, an example, a demo, and most have a non-example', async () => {
    await useLanguage('en');
    renderWithProviders(<ConceptsLessonPage />);
    expect(screen.getByTestId('c1-library')).toBeInTheDocument();
    for (const id of ids) {
      fireEvent.click(screen.getByTestId(`c1-chip-${id}`));
      expect(screen.getByTestId('c1-card')).toHaveAttribute('data-concept', id);
      expect(screen.getByTestId('c1-definition').textContent!.length).toBeGreaterThan(10);
      expect(screen.getByTestId('c1-example').textContent!.length).toBeGreaterThan(10);
      expect(screen.getByTestId('c1-nonexample')).toBeInTheDocument();
      expect(screen.getByTestId('c1-card').querySelector('[data-testid^="c1-demo-"]')).not.toBeNull();
      expect(document.body.textContent).not.toMatch(/geometry4\./);
    }
  });

  it('steps through every concept with next/previous and ends with a link to practice', async () => {
    await useLanguage('en');
    renderWithProviders(<ConceptsLessonPage />);
    expect(screen.getByTestId('c1-prev')).toBeDisabled();
    for (let i = 1; i < ids.length; i += 1) {
      fireEvent.click(screen.getByTestId('c1-next'));
      expect(screen.getByTestId('c1-card')).toHaveAttribute('data-concept', ids[i]);
    }
    expect(screen.queryByTestId('c1-next')).not.toBeInTheDocument();
    expect(screen.getByTestId('c1-practice')).toHaveAttribute('href', '/grade/4/geometry/concepts');
    fireEvent.click(screen.getByTestId('c1-prev'));
    expect(screen.getByTestId('c1-card')).toHaveAttribute('data-concept', ids[ids.length - 2]);
  });

  it('demo: points are placed with the button and cleared', async () => {
    await useLanguage('en');
    renderWithProviders(<ConceptsLessonPage />);
    const count = () => screen.getByTestId('c1-point-count').textContent;
    expect(count()).toContain('1');
    fireEvent.click(screen.getByTestId('c1-point-add'));
    fireEvent.click(screen.getByTestId('c1-point-add'));
    expect(count()).toContain('3');
    fireEvent.click(screen.getByTestId('c1-point-clear'));
    expect(count()).toContain('0');
  });

  it('demo: a segment extends to a ray and then to a line, and the endpoint count drops 2, 1, 0', async () => {
    await useLanguage('en');
    renderWithProviders(<ConceptsLessonPage />);
    fireEvent.click(screen.getByTestId('c1-chip-segment'));
    const demo = () => screen.getByTestId('c1-demo-extend');
    expect(demo()).toHaveAttribute('data-stage', 'segment');
    expect(screen.getByTestId('c1-extend-status').textContent).toContain('2');
    fireEvent.click(screen.getByTestId('c1-extend-one'));
    expect(demo()).toHaveAttribute('data-stage', 'ray');
    expect(screen.getByTestId('c1-extend-status').textContent).toContain('1');
    fireEvent.click(screen.getByTestId('c1-extend-both'));
    expect(demo()).toHaveAttribute('data-stage', 'line');
    expect(screen.getByTestId('c1-extend-status').textContent).toContain('0');
    fireEvent.click(screen.getByTestId('c1-extend-back'));
    expect(demo()).toHaveAttribute('data-stage', 'segment');
  });

  it('demo: tapping vertices and sides highlights them and names what was tapped', async () => {
    await useLanguage('en');
    renderWithProviders(<ConceptsLessonPage />);
    fireEvent.click(screen.getByTestId('c1-chip-vertex'));
    const demo = within(screen.getByTestId('c1-demo-vertexside'));
    fireEvent.click(demo.getByTestId('geo-hit-A'));
    expect(demo.getByTestId('geo-point-A')).toHaveClass('is-selected');
    expect(screen.getByTestId('c1-vs-status').textContent).toMatch(/vertex/i);
    fireEvent.click(screen.getByTestId('c1-vs-mode-sides'));
    fireEvent.click(demo.getByTestId('geo-hit-A-B'));
    expect(demo.getByTestId('geo-shape-A-B')).toHaveClass('is-selected');
    expect(screen.getByTestId('c1-vs-status').textContent).toMatch(/side/i);
    fireEvent.click(screen.getByTestId('c1-vs-all'));
    expect(screen.getByTestId('c1-vs-count').textContent).toContain('5 of 5');
  });

  it('demo: the angle slider changes the kind and the square appears at exactly 90', async () => {
    await useLanguage('en');
    renderWithProviders(<ConceptsLessonPage />);
    fireEvent.click(screen.getByTestId('c1-chip-angle'));
    const slider = screen.getByTestId('c1-angle-slider');
    fireEvent.change(slider, { target: { value: '60' } });
    expect(screen.getByTestId('c1-demo-angle')).toHaveAttribute('data-kind', 'acute');
    expect(within(screen.getByTestId('c1-demo-angle')).getByTestId('geo-shape-ang').querySelector('path')).not.toBeNull();
    fireEvent.change(slider, { target: { value: '90' } });
    expect(screen.getByTestId('c1-demo-angle')).toHaveAttribute('data-kind', 'right');
    expect(within(screen.getByTestId('c1-demo-angle')).getByTestId('geo-shape-ang').querySelector('polyline')).not.toBeNull();
    fireEvent.change(slider, { target: { value: '120' } });
    expect(screen.getByTestId('c1-demo-angle')).toHaveAttribute('data-kind', 'obtuse');
    fireEvent.click(screen.getByTestId('c1-angle-preset-right'));
    expect((slider as HTMLInputElement).value).toBe('90');
  });

  it('demo: rotating the right angle keeps it 90 degrees', async () => {
    await useLanguage('en');
    renderWithProviders(<ConceptsLessonPage />);
    fireEvent.click(screen.getByTestId('c1-chip-rightAngle'));
    fireEvent.click(screen.getByTestId('c1-rotate-button'));
    fireEvent.click(screen.getByTestId('c1-rotate-button'));
    expect(screen.getByTestId('c1-demo-rotate')).toHaveAttribute('data-rotation', '90');
    expect(screen.getByTestId('c1-rotate-status').textContent).toContain('90');
    expect(within(screen.getByTestId('c1-demo-rotate')).getByTestId('geo-shape-ang').querySelector('polyline')).not.toBeNull();
    fireEvent.change(screen.getByTestId('c1-rotate-slider'), { target: { value: '225' } });
    expect(screen.getByTestId('c1-demo-rotate')).toHaveAttribute('data-rotation', '225');
    expect(screen.getByTestId('c1-rotate-status').textContent).toMatch(/225/);
  });

  it('demo: line pairs switch between parallel, perpendicular and intersecting and keep the relationship when turned', async () => {
    await useLanguage('en');
    renderWithProviders(<ConceptsLessonPage />);
    fireEvent.click(screen.getByTestId('c1-chip-parallel'));
    expect(screen.getByTestId('c1-lines-gap')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('c1-lines-rel-perpendicular'));
    expect(screen.getByTestId('c1-demo-lines')).toHaveAttribute('data-relation', 'perpendicular');
    expect(screen.queryByTestId('c1-lines-gap')).not.toBeInTheDocument();
    expect(within(screen.getByTestId('c1-demo-lines')).getByTestId('geo-shape-right').querySelector('polyline')).not.toBeNull();
    fireEvent.change(screen.getByTestId('c1-lines-rotate'), { target: { value: '75' } });
    expect(screen.getByTestId('c1-lines-status').textContent).toMatch(/perpendicular/i);
    fireEvent.click(screen.getByTestId('c1-lines-rel-intersecting'));
    expect(screen.getByTestId('c1-lines-status').textContent).toMatch(/not right/i);
  });

  it('demo: the polygon quiz gives reasons for polygons and non-polygons', async () => {
    await useLanguage('en');
    renderWithProviders(<ConceptsLessonPage />);
    fireEvent.click(screen.getByTestId('c1-chip-polygon'));
    fireEvent.click(screen.getByTestId('c1-polygon-yes')); // first figure is a triangle
    expect(screen.getByTestId('c1-polygon-feedback').textContent).toMatch(/^Right!/);
    fireEvent.click(screen.getByTestId('c1-polygon-next'));
    fireEvent.click(screen.getByTestId('c1-polygon-yes')); // second figure is open
    expect(screen.getByTestId('c1-polygon-feedback').textContent).toMatch(/Not quite.*open/);
  });

  it('demo: joining two vertices names a side or a diagonal and counts the diagonals found', async () => {
    await useLanguage('en');
    renderWithProviders(<ConceptsLessonPage />);
    fireEvent.click(screen.getByTestId('c1-chip-diagonal'));
    const demo = within(screen.getByTestId('c1-demo-diagonal'));
    fireEvent.click(demo.getByTestId('geo-hit-A'));
    fireEvent.click(demo.getByTestId('geo-hit-B'));
    expect(screen.getByTestId('c1-diag-status').textContent).toMatch(/side/i);
    expect(screen.getByTestId('c1-diag-found').textContent).toContain('0 of 5');
    fireEvent.click(demo.getByTestId('geo-hit-A'));
    fireEvent.click(demo.getByTestId('geo-hit-C'));
    expect(screen.getByTestId('c1-diag-status').textContent).toMatch(/diagonal/i);
    expect(screen.getByTestId('c1-diag-found').textContent).toContain('1 of 5');
    fireEvent.click(screen.getByTestId('c1-diag-all'));
    expect(screen.getByTestId('c1-diag-found').textContent).toContain('5 of 5');
  });

  it('demo: the perimeter walks around the boundary, the area shades the inside', async () => {
    await useLanguage('en');
    renderWithProviders(<ConceptsLessonPage />);
    fireEvent.click(screen.getByTestId('c1-chip-perimeter'));
    for (let i = 0; i < 4; i += 1) fireEvent.click(screen.getByTestId('c1-measure-next'));
    expect(screen.getByTestId('c1-measure-status').textContent).toContain('16');
    expect(screen.getByTestId('c1-measure-next')).toBeDisabled();
    fireEvent.click(screen.getByTestId('c1-measure-mode-area'));
    expect(screen.getByTestId('c1-measure-status').textContent).toContain('15');
    expect(document.querySelectorAll('.c1-cell.is-shaded')).toHaveLength(15);
  });

  it('demo: polygon names and triangle kinds respond, and turning a triangle keeps its kind', async () => {
    await useLanguage('en');
    renderWithProviders(<ConceptsLessonPage />);
    fireEvent.click(screen.getByTestId('c1-chip-polygonNames'));
    fireEvent.click(screen.getByTestId('c1-shape-n6'));
    expect(screen.getByTestId('c1-names-status').textContent).toMatch(/6 sides.*hexagon/);
    fireEvent.click(screen.getByTestId('c1-shape-square'));
    expect(screen.getByTestId('c1-names-status').textContent).toMatch(/square/i);
    fireEvent.click(screen.getByTestId('c1-chip-triangleNames'));
    fireEvent.click(screen.getByTestId('c1-tri-isosceles'));
    fireEvent.click(screen.getByTestId('c1-tri-rotate'));
    expect(screen.getByTestId('c1-demo-triangles')).toHaveAttribute('data-kind', 'isosceles');
    expect(screen.getByTestId('c1-demo-triangles')).toHaveAttribute('data-turn', '40');
    expect(screen.getByTestId('c1-tri-status').textContent).toMatch(/did not change/);
  });

  it('shows Hebrew without raw keys on every card', async () => {
    await useLanguage('he');
    renderWithProviders(<ConceptsLessonPage />);
    for (const id of ids) {
      fireEvent.click(screen.getByTestId(`c1-chip-${id}`));
      expect(document.body.textContent).not.toMatch(/geometry4\./);
    }
    expect(screen.getByTestId('c1-card-title')).toBeInTheDocument();
  });
});
