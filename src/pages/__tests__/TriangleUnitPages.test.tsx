import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, screen } from '@testing-library/react';
import { SignedPracticePage } from '../SignedPracticePage';
import { TriangleLessonPage, type TriangleLessonMode } from '../TriangleUnitPages';
import { renderWithProviders, resetLanguage, useLanguage } from '../../test/testUtils';
import { answerCorrectly, answerWrongly } from '../../test/signedDriver';
import type { SignedQuestion } from '../../signedNumbers/question';
import { eqUnit } from '../../signedNumbers/units/triEquilateralQuestions';
import { isoUnit } from '../../signedNumbers/units/triIsoscelesQuestions';
import { triSumUnit } from '../../signedNumbers/units/triAngleSumQuestions';
import { quadUnit } from '../../signedNumbers/units/quadAngleSumQuestions';
import { triReviewUnit } from '../../signedNumbers/units/triReviewQuestions';
import { geometryGrade7Games } from '../../data/games';
import { getTrainingActivity } from '../../training/registry';

vi.setConfig({ testTimeout: 300_000 });

// The practice page mocks Math.random to 0.5, so the session seed is the same one the page draws.
const SEED = Math.floor(0.5 * 0x7fffffff);
type Level = 'basic' | 'intermediate' | 'advanced';
const LEVELS: Level[] = ['basic', 'intermediate', 'advanced'];
const settle = (ms = 4000) => act(() => void vi.advanceTimersByTime(ms));
const RAW = /triUnit\.|signedFoundation\.|\{\{/;

type Unit = typeof eqUnit;
interface Page {
  name: string;
  unit: Unit;
  titleKey: string;
}
const PAGES: Page[] = [
  { name: 'equilateral', unit: eqUnit, titleKey: 'triUnit.eq.gameName' },
  { name: 'isosceles', unit: isoUnit as unknown as Unit, titleKey: 'triUnit.iso.gameName' },
  { name: 'triangle angle sum', unit: triSumUnit as unknown as Unit, titleKey: 'triUnit.sum.gameName' },
  { name: 'quadrilateral angle sum', unit: quadUnit as unknown as Unit, titleKey: 'triUnit.quad.gameName' },
  { name: 'mixed review', unit: triReviewUnit as unknown as Unit, titleKey: 'triUnit.review.gameName' },
];

const expected = (page: Page, difficulty: Level, count: number): SignedQuestion[] =>
  page.unit.generate({ difficulty, count, seed: SEED }).map((entry: { payload?: SignedQuestion }) => entry.payload!);

const render = (page: Page) =>
  renderWithProviders(<SignedPracticePage activity={page.unit.activity} titleKey={page.titleKey} backTo="/grade/7/geometry" backLabelKey="geometryGrade7Page.title" />);

const start = (page: Page, difficulty: Level, count = 20) => {
  render(page);
  fireEvent.click(screen.getByTestId(`tr-difficulty-${difficulty}`));
  fireEvent.click(screen.getByTestId(`tr-count-${count}`));
  fireEvent.click(screen.getByTestId('tr-start'));
};

describe.each(PAGES)('$name practice page', (page) => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(Math, 'random').mockReturnValue(0.5);
  });
  afterEach(async () => {
    vi.useRealTimers();
    await resetLanguage();
  });

  it('offers the shared setup: three levels and 5/10/20 questions, and no fluency timer', async () => {
    await useLanguage('en');
    render(page);
    for (const level of LEVELS) expect(screen.getByTestId(`tr-difficulty-${level}`)).toBeInTheDocument();
    for (const count of [5, 10, 20]) expect(screen.getByTestId(`tr-count-${count}`)).toBeInTheDocument();
    expect(page.unit.activity.capabilities.questionCounts).toEqual([5, 10, 20]);
    expect(page.unit.activity.capabilities.supportsChallenge).toBe(false);
  });

  it.each(LEVELS)('every %s question draws its figure and can be answered correctly through the real UI', async (difficulty) => {
    await useLanguage('en');
    start(page, difficulty);
    for (const question of expected(page, difficulty, 20)) {
      expect(screen.getByTestId('sn-scene')).toHaveAttribute('data-family', question.family);
      if (question.poly) expect(screen.getByTestId('poly-view'), question.family).toBeInTheDocument();
      answerCorrectly(question);
      expect(screen.getByTestId('sn-feedback'), question.family).toHaveClass('is-correct');
      settle();
    }
    expect(screen.getByTestId('tr-results')).toBeInTheDocument();
  });

  it.each(LEVELS)('lets a student retry after a wrong answer at %s, with feedback that is not the raw key', async (difficulty) => {
    await useLanguage('en');
    start(page, difficulty, 20);
    let tried = 0;
    for (const question of expected(page, difficulty, 20)) {
      if (tried < 5 && answerWrongly(question)) {
        tried += 1;
        expect(screen.getByTestId('sn-feedback'), question.family).toHaveClass('is-wrong');
        expect(screen.getByTestId('sn-feedback').textContent).not.toMatch(RAW);
        expect(screen.getByTestId('sn-feedback').textContent!.length).toBeGreaterThan(10);
        settle();
        expect(screen.getByTestId('sn-scene')).toHaveAttribute('data-family', question.family);
      }
      answerCorrectly(question);
      expect(screen.getByTestId('sn-feedback').className, `${question.family} ${question.answerText}`).toContain('is-correct');
      settle();
    }
    expect(tried).toBeGreaterThan(0);
  });

  it('shows Hebrew copy with no raw translation keys', async () => {
    await useLanguage('he');
    start(page, 'advanced', 20);
    for (const question of expected(page, 'advanced', 20)) {
      expect(document.body.textContent, question.family).not.toMatch(RAW);
      answerCorrectly(question);
      expect(document.body.textContent, question.family).not.toMatch(RAW);
      settle();
    }
    expect(document.body.textContent).toMatch(/[֐-׿]/);
  });
});

describe('triangle and quadrilateral lesson pages', () => {
  afterEach(async () => {
    await resetLanguage();
  });

  const CASES = (['en', 'he'] as const).flatMap((language) =>
    (
      [
        ['eq', '/grade/7/geometry/equilateral-triangle'],
        ['iso', '/grade/7/geometry/isosceles-triangle'],
        ['sum', '/grade/7/geometry/triangle-angle-sum'],
        ['quad', '/grade/7/geometry/quadrilateral-angle-sum'],
      ] as [TriangleLessonMode, string][]
    ).map(([mode, practice]) => [language, mode, practice] as const),
  );

  it.each(CASES)('(%s) %s walks through to a link to its practice', async (language, mode, practice) => {
    await useLanguage(language);
    renderWithProviders(<TriangleLessonPage mode={mode} />);
    expect(screen.getByTestId('triangle-lesson')).toBeInTheDocument();
    const dots = screen.getAllByTestId(/^lesson-dot-/).length;
    for (let step = 1; step < dots; step += 1) {
      expect(document.body.textContent, `${mode} ${language} step ${step}`).not.toMatch(RAW);
      fireEvent.click(screen.getByTestId('lesson-next'));
    }
    expect(document.body.textContent).not.toMatch(RAW);
    expect(screen.getByTestId('lesson-to-practice').getAttribute('href')).toBe(practice);
  });

  it('six equilateral triangles fill the turn exactly, and fewer leave a gap', async () => {
    await useLanguage('en');
    renderWithProviders(<TriangleLessonPage mode="eq" />);
    expect(screen.getByTestId('tl-fan-eq').textContent).toBe('1 × 60° = 60°');
    for (let step = 0; step < 5; step += 1) fireEvent.click(screen.getByTestId('tl-fan-add'));
    expect(screen.getByTestId('tl-fan-eq').textContent).toBe('6 × 60° = 360°');
    expect(screen.getByTestId('tl-fan-note').textContent).toMatch(/exactly/);
    expect(screen.getByTestId('tl-fan-add')).toBeDisabled();
    fireEvent.click(screen.getByTestId('tl-fan-remove'));
    expect(screen.getByTestId('tl-fan-note').textContent).toMatch(/gap/);
  });

  it('the angle-sum lesson says plainly that arranging the angles is an experiment, not a proof', async () => {
    await useLanguage('en');
    renderWithProviders(<TriangleLessonPage mode="sum" />);
    expect(document.body.textContent).toMatch(/not a proof/);
    fireEvent.click(screen.getByTestId('sum-cut-toggle'));
    expect(screen.getByTestId('sum-cut-note').textContent).toMatch(/180/);
  });

  it('the quadrilateral lesson only calls a diagonal inside when it really is inside the drawn shape', async () => {
    await useLanguage('en');
    renderWithProviders(<TriangleLessonPage mode="quad" />);
    fireEvent.click(screen.getByTestId('lesson-next'));
    expect(screen.getByTestId('quad-diag-note').textContent).toMatch(/inside/);
    fireEvent.click(screen.getByTestId('quad-shape-concave'));
    fireEvent.click(screen.getByTestId('quad-diag-AC'));
    expect(screen.getByTestId('quad-diag-note').textContent).toMatch(/outside/);
    fireEvent.click(screen.getByTestId('quad-diag-BD'));
    expect(screen.getByTestId('quad-diag-note').textContent).toMatch(/inside/);
  });
});

describe('triangle topic registration', () => {
  it('keeps the angle activities and adds nine new ones with unique ids and paths', () => {
    const ids = geometryGrade7Games.map((game) => game.id);
    for (const old of ['anglesIdentify', 'anglesMeasure', 'angleSum', 'angleReview']) expect(ids).toContain(old);
    const added = ['triEquilateralLesson', 'triEquilateral', 'triIsoscelesLesson', 'triIsosceles', 'triAngleSumLesson', 'triAngleSum', 'quadAngleSumLesson', 'quadAngleSum', 'triReview'];
    for (const id of added) expect(ids).toContain(id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(new Set(geometryGrade7Games.map((game) => game.path)).size).toBe(ids.length);
  });

  it('registers the five practice activities for records (lessons have none)', () => {
    for (const id of ['triEquilateral', 'triIsosceles', 'triAngleSum', 'quadAngleSum', 'triReview']) expect(getTrainingActivity(id)?.id).toBe(id);
    for (const id of ['triEquilateralLesson', 'triIsoscelesLesson', 'triAngleSumLesson', 'quadAngleSumLesson']) expect(getTrainingActivity(id)).toBeUndefined();
  });
});
