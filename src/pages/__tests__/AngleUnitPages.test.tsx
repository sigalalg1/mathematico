import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, screen } from '@testing-library/react';
import { SignedPracticePage } from '../SignedPracticePage';
import { AngleLessonPage, type AngleLessonMode } from '../AngleUnitPages';
import { renderWithProviders, resetLanguage, useLanguage } from '../../test/testUtils';
import { answerCorrectly, answerWrongly } from '../../test/signedDriver';
import type { SignedQuestion } from '../../signedNumbers/question';
import { sumUnit } from '../../signedNumbers/units/angleSumQuestions';
import { bisectorUnit } from '../../signedNumbers/units/angleBisectorQuestions';
import { linearUnit } from '../../signedNumbers/units/angleLinearQuestions';
import { verticalUnit } from '../../signedNumbers/units/angleVerticalQuestions';
import { reviewUnit } from '../../signedNumbers/units/angleReviewQuestions';
import { geometryGrade7Games } from '../../data/games';
import { getTrainingActivity } from '../../training/registry';

vi.setConfig({ testTimeout: 240_000 });

// The practice page mocks Math.random to 0.5, so the session seed is the same one the page draws.
const SEED = Math.floor(0.5 * 0x7fffffff);
type Level = 'basic' | 'intermediate' | 'advanced';
const LEVELS: Level[] = ['basic', 'intermediate', 'advanced'];
const settle = (ms = 4000) => act(() => void vi.advanceTimersByTime(ms));
const RAW = /angleUnit\.|signedFoundation\.|\{\{/;

type Unit = typeof sumUnit;
interface Page {
  name: string;
  unit: Unit;
  titleKey: string;
}
const PAGES: Page[] = [
  { name: 'sum and difference', unit: sumUnit, titleKey: 'angleUnit.sum.gameName' },
  { name: 'bisector', unit: bisectorUnit as unknown as Unit, titleKey: 'angleUnit.bis.gameName' },
  { name: 'linear pair', unit: linearUnit as unknown as Unit, titleKey: 'angleUnit.lin.gameName' },
  { name: 'vertical angles', unit: verticalUnit as unknown as Unit, titleKey: 'angleUnit.vert.gameName' },
  { name: 'mixed review', unit: reviewUnit as unknown as Unit, titleKey: 'angleUnit.review.gameName' },
];

const expected = (page: Page, difficulty: Level, count: number): SignedQuestion[] =>
  page.unit.generate({ difficulty, count, seed: SEED }).map((entry: { payload?: SignedQuestion }) => entry.payload!);

const start = (page: Page, difficulty: Level, count = 20) => {
  renderWithProviders(<SignedPracticePage activity={page.unit.activity} titleKey={page.titleKey} backTo="/grade/7/geometry" backLabelKey="geometryGrade7Page.title" />);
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
    renderWithProviders(<SignedPracticePage activity={page.unit.activity} titleKey={page.titleKey} backTo="/grade/7/geometry" backLabelKey="geometryGrade7Page.title" />);
    for (const level of LEVELS) expect(screen.getByTestId(`tr-difficulty-${level}`)).toBeInTheDocument();
    for (const count of [5, 10, 20]) expect(screen.getByTestId(`tr-count-${count}`)).toBeInTheDocument();
    expect(page.unit.activity.capabilities.questionCounts).toEqual([5, 10, 20]);
    expect(page.unit.activity.capabilities.supportsChallenge).toBe(false);
  });

  it.each(LEVELS)('every %s question draws its diagram and can be answered correctly through the real UI', async (difficulty) => {
    await useLanguage('en');
    start(page, difficulty);
    for (const question of expected(page, difficulty, 20)) {
      expect(screen.getByTestId('sn-scene')).toHaveAttribute('data-family', question.family);
      expect(screen.getByTestId('angle-view'), question.family).toBeInTheDocument();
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

describe('angle lesson pages', () => {
  afterEach(async () => {
    await resetLanguage();
  });

  const CASES = (['en', 'he'] as const).flatMap((language) =>
    (
      [
        ['sum', '/grade/7/geometry/angle-sum'],
        ['bis', '/grade/7/geometry/angle-bisector'],
        ['lin', '/grade/7/geometry/linear-pair'],
        ['vert', '/grade/7/geometry/vertical-angles'],
      ] as [AngleLessonMode, string][]
    ).map(([mode, practice]) => [language, mode, practice] as const),
  );

  it.each(CASES)('(%s) %s walks through to a link to its practice', async (language, mode, practice) => {
    await useLanguage(language);
    renderWithProviders(<AngleLessonPage mode={mode} />);
    expect(screen.getByTestId('angle-lesson')).toBeInTheDocument();
    const dots = screen.getAllByTestId(/^lesson-dot-/).length;
    for (let step = 1; step < dots; step += 1) {
      expect(document.body.textContent, `${mode} ${language} step ${step}`).not.toMatch(RAW);
      fireEvent.click(screen.getByTestId('lesson-next'));
    }
    expect(document.body.textContent).not.toMatch(RAW);
    expect(screen.getByTestId('lesson-to-practice').getAttribute('href')).toBe(practice);
  });

  it('a ray can be turned with the keyboard and the whole stays the same', async () => {
    await useLanguage('en');
    renderWithProviders(<AngleLessonPage mode="sum" />);
    const before = screen.getByTestId('sum-drag-eq').textContent;
    fireEvent.keyDown(screen.getByTestId('av-handle'), { key: 'ArrowLeft' });
    const after = screen.getByTestId('sum-drag-eq').textContent;
    expect(after).not.toBe(before);
    expect(after).toMatch(/= 110°/);
    expect(before).toMatch(/= 110°/);
  });

  it('the bisector lesson names the bisector only when the two angles are exactly equal', async () => {
    await useLanguage('en');
    renderWithProviders(<AngleLessonPage mode="bis" />);
    expect(screen.getByTestId('bis-drag-note').textContent).toMatch(/not equal/);
    // From 27 degrees, 13 steps towards the middle (ArrowRight turns the ray down, ArrowLeft up).
    for (let step = 0; step < 13; step += 1) fireEvent.keyDown(screen.getByTestId('av-handle'), { key: 'ArrowLeft' });
    expect(screen.getByTestId('bis-drag-eq').textContent).toBe('40° = 40°');
    expect(screen.getByTestId('bis-drag-note').textContent).toMatch(/bisector/);
    fireEvent.keyDown(screen.getByTestId('av-handle'), { key: 'ArrowLeft' });
    expect(screen.getByTestId('bis-drag-eq').textContent).toBe('41° ≠ 39°');
  });
});

describe('angle topic registration', () => {
  it('keeps the six earlier angle activities and adds nine new ones with unique ids and paths', () => {
    const ids = geometryGrade7Games.map((game) => game.id);
    for (const old of ['anglesIdentify', 'anglesTypes', 'anglesNotation', 'anglesCompare', 'anglesConstruct', 'anglesMeasure']) expect(ids).toContain(old);
    const added = ['angleSumLesson', 'angleSum', 'angleBisectorLesson', 'angleBisector', 'angleLinearLesson', 'angleLinear', 'angleVerticalLesson', 'angleVertical', 'angleReview'];
    for (const id of added) expect(ids).toContain(id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(new Set(geometryGrade7Games.map((game) => game.path)).size).toBe(ids.length);
  });

  it('registers the five practice activities for records (lessons have none)', () => {
    for (const id of ['angleSum', 'angleBisector', 'angleLinear', 'angleVertical', 'angleReview']) expect(getTrainingActivity(id)?.id).toBe(id);
    for (const id of ['angleSumLesson', 'angleBisectorLesson', 'angleLinearLesson', 'angleVerticalLesson']) expect(getTrainingActivity(id)).toBeUndefined();
  });
});
