import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, screen } from '@testing-library/react';
import { SignedPracticePage } from '../SignedPracticePage';
import { AreaLessonPage, type AreaLessonMode } from '../AreaUnitPages';
import { renderWithProviders, resetLanguage, useLanguage } from '../../test/testUtils';
import { answerCorrectly, answerWrongly } from '../../test/signedDriver';
import type { SignedQuestion } from '../../signedNumbers/question';
import { rectUnit } from '../../signedNumbers/units/areaRectQuestions';
import { rtUnit } from '../../signedNumbers/units/areaRightTriQuestions';
import { triAreaUnit } from '../../signedNumbers/units/areaTriQuestions';
import { diagUnit } from '../../signedNumbers/units/areaDiagQuestions';
import { paReviewUnit } from '../../signedNumbers/units/areaReviewQuestions';
import { APEXES, CROSS_ANGLES, DIAG_SHAPES, FEET, HALF_CHOICES, RECT_CHOICES, SHAPES, cornerFigure, diagonalsFigure, formulaFigure, halfFigure, heightFigure, lShapeFigure, legsFigure, NEEDS_PARTS, rectangleFigure, slantedFigure, slideFigure } from '../../signedNumbers/units/areaLessonFigures';
import { figureProblems } from '../../signedNumbers/polygons/polyModel';
import { geometryGrade7Games } from '../../data/games';
import { getTrainingActivity } from '../../training/registry';

vi.setConfig({ testTimeout: 300_000 });

// The practice page mocks Math.random to 0.5, so the session seed is the same one the page draws.
const SEED = Math.floor(0.5 * 0x7fffffff);
type Level = 'basic' | 'intermediate' | 'advanced';
const LEVELS: Level[] = ['basic', 'intermediate', 'advanced'];
const settle = (ms = 4000) => act(() => void vi.advanceTimersByTime(ms));
const RAW = /areaUnit\.|signedFoundation\.|\{\{/;

type Unit = typeof rectUnit;
interface Page {
  name: string;
  unit: Unit;
  titleKey: string;
}
const PAGES: Page[] = [
  { name: 'rectangles', unit: rectUnit, titleKey: 'areaUnit.rect.gameName' },
  { name: 'right triangles', unit: rtUnit as unknown as Unit, titleKey: 'areaUnit.rt.gameName' },
  { name: 'triangle height', unit: triAreaUnit as unknown as Unit, titleKey: 'areaUnit.tri.gameName' },
  { name: 'perpendicular diagonals', unit: diagUnit as unknown as Unit, titleKey: 'areaUnit.pd.gameName' },
  { name: 'mixed review', unit: paReviewUnit as unknown as Unit, titleKey: 'areaUnit.review.gameName' },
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

describe('perimeter and area lesson pages', () => {
  afterEach(async () => {
    await resetLanguage();
  });

  const CASES = (['en', 'he'] as const).flatMap((language) =>
    (
      [
        ['rect', '/grade/7/geometry/rectangles-area'],
        ['rt', '/grade/7/geometry/right-triangle-area'],
        ['tri', '/grade/7/geometry/triangle-height-area'],
        ['pd', '/grade/7/geometry/perpendicular-diagonals'],
      ] as [AreaLessonMode, string][]
    ).map(([mode, practice]) => [language, mode, practice] as const),
  );

  it.each(CASES)('(%s) %s walks through to a link to its practice', async (language, mode, practice) => {
    await useLanguage(language);
    renderWithProviders(<AreaLessonPage mode={mode} />);
    expect(screen.getByTestId('area-lesson')).toBeInTheDocument();
    const dots = screen.getAllByTestId(/^lesson-dot-/).length;
    for (let step = 1; step < dots; step += 1) {
      expect(document.body.textContent, `${mode} ${language} step ${step}`).not.toMatch(RAW);
      fireEvent.click(screen.getByTestId('lesson-next'));
    }
    expect(document.body.textContent).not.toMatch(RAW);
    expect(screen.getByTestId('lesson-to-practice').getAttribute('href')).toBe(practice);
  });

  it('the height step tells a right angle from a slanted segment, and the slide step keeps the area', async () => {
    await useLanguage('en');
    renderWithProviders(<AreaLessonPage mode="tri" />);
    expect(screen.getByTestId('tri-height-note').textContent).toMatch(/not a right angle/);
    fireEvent.click(screen.getByTestId('tri-foot-5'));
    expect(screen.getByTestId('tri-height-note').textContent).toMatch(/is the height/);
    fireEvent.click(screen.getByTestId('lesson-next'));
    fireEvent.click(screen.getByTestId('tri-shape-obtuse'));
    expect(screen.getByTestId('tri-formula-note').textContent).toMatch(/outside/);
    fireEvent.click(screen.getByTestId('lesson-next'));
    const before = screen.getByTestId('tri-slide-note').textContent;
    fireEvent.click(screen.getByTestId('tri-apex-9'));
    expect(screen.getByTestId('tri-slide-eq').textContent).toContain('12');
    expect(screen.getByTestId('tri-slide-note').textContent).not.toBe(before);
  });

  it('the perpendicular-diagonals lesson shows the formula failing at a slanted crossing', async () => {
    await useLanguage('en');
    renderWithProviders(<AreaLessonPage mode="pd" />);
    fireEvent.click(screen.getByTestId('lesson-next'));
    fireEvent.click(screen.getByTestId('lesson-next'));
    expect(screen.getByTestId('pd-needs-note').textContent).toMatch(/really is .*15/);
    fireEvent.click(screen.getByTestId('pd-angle-60'));
    expect(screen.getByTestId('pd-needs-note').textContent).toMatch(/only works for perpendicular/);
  });
});

describe('lesson figures', () => {
  it('every drawing in the lessons passes the same figure checks as the practice figures', () => {
    const figures = [
      ...Object.values(RECT_CHOICES).map(([w, h]) => rectangleFigure(w, h)),
      lShapeFigure('h'),
      lShapeFigure('v'),
      lShapeFigure('none'),
      ...Object.values(HALF_CHOICES).map(([w, h]) => halfFigure(w, h)),
      legsFigure(),
      cornerFigure(),
      ...FEET.map((x) => heightFigure(x)),
      ...(Object.keys(SHAPES) as (keyof typeof SHAPES)[]).map((shape) => formulaFigure(shape)),
      ...APEXES.map((c) => slideFigure(c)),
      ...Object.values(DIAG_SHAPES).map((s) => diagonalsFigure(s)),
      diagonalsFigure(NEEDS_PARTS),
      ...CROSS_ANGLES.map((phi) => slantedFigure(phi).figure),
    ];
    for (const [index, figure] of figures.entries()) expect(figureProblems(figure), `lesson figure ${index}`).toEqual([]);
  });

  it('a slanted crossing draws an area different from the formula, a right crossing the same', () => {
    expect(slantedFigure(90).drawnArea).toBeCloseTo(15, 9);
    expect(slantedFigure(60).drawnArea).toBeLessThan(15);
  });
});

describe('perimeter and area registration', () => {
  it('keeps the earlier activities and adds nine new ones with unique ids and paths', () => {
    const ids = geometryGrade7Games.map((game) => game.id);
    for (const old of ['triReview', 'transformReview', 'angleReview']) expect(ids).toContain(old);
    const added = ['areaRectLesson', 'paRect', 'areaRightTriLesson', 'paRightTri', 'areaTriLesson', 'paTri', 'areaDiagLesson', 'paDiag', 'paReview'];
    for (const id of added) expect(ids).toContain(id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(new Set(geometryGrade7Games.map((game) => game.path)).size).toBe(ids.length);
  });

  it('registers the five practice activities for records (lessons have none)', () => {
    for (const id of ['paRect', 'paRightTri', 'paTri', 'paDiag', 'paReview']) expect(getTrainingActivity(id)?.id).toBe(id);
    for (const id of ['areaRectLesson', 'areaRightTriLesson', 'areaTriLesson', 'areaDiagLesson']) expect(getTrainingActivity(id)).toBeUndefined();
  });
});
