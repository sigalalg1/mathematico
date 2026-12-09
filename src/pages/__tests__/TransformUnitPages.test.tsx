import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, screen } from '@testing-library/react';
import { SignedPracticePage } from '../SignedPracticePage';
import { TransformLessonPage, type TransformLessonMode } from '../TransformUnitPages';
import { renderWithProviders, resetLanguage, useLanguage } from '../../test/testUtils';
import { answerCorrectly, answerWrongly } from '../../test/signedDriver';
import type { SignedQuestion } from '../../signedNumbers/question';
import { congruentUnit } from '../../signedNumbers/units/transCongruentQuestions';
import { translateUnit } from '../../signedNumbers/units/transTranslateQuestions';
import { reflectUnit } from '../../signedNumbers/units/transReflectQuestions';
import { rotateUnit } from '../../signedNumbers/units/transRotateQuestions';
import { transReviewUnit } from '../../signedNumbers/units/transReviewQuestions';
import { geometryGrade7Games } from '../../data/games';
import { getTrainingActivity } from '../../training/registry';

vi.setConfig({ testTimeout: 300_000 });

// The practice page mocks Math.random to 0.5, so the session seed is the same one the page draws.
const SEED = Math.floor(0.5 * 0x7fffffff);
type Level = 'basic' | 'intermediate' | 'advanced';
const LEVELS: Level[] = ['basic', 'intermediate', 'advanced'];
const settle = (ms = 4000) => act(() => void vi.advanceTimersByTime(ms));
const RAW = /transUnit\.|signedFoundation\.|\{\{/;

type Unit = typeof congruentUnit;
interface Page {
  name: string;
  unit: Unit;
  titleKey: string;
}
const PAGES: Page[] = [
  { name: 'congruent shapes', unit: congruentUnit, titleKey: 'transUnit.cong.gameName' },
  { name: 'translation', unit: translateUnit as unknown as Unit, titleKey: 'transUnit.tr.gameName' },
  { name: 'reflection', unit: reflectUnit as unknown as Unit, titleKey: 'transUnit.rf.gameName' },
  { name: 'rotation', unit: rotateUnit as unknown as Unit, titleKey: 'transUnit.rot.gameName' },
  { name: 'mixed review', unit: transReviewUnit as unknown as Unit, titleKey: 'transUnit.review.gameName' },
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

describe('transformation lesson pages', () => {
  afterEach(async () => {
    await resetLanguage();
  });

  const CASES = (['en', 'he'] as const).flatMap((language) =>
    (
      [
        ['cong', '/grade/7/geometry/congruent-shapes'],
        ['tr', '/grade/7/geometry/translation'],
        ['rf', '/grade/7/geometry/reflection'],
        ['rot', '/grade/7/geometry/rotation'],
      ] as [TransformLessonMode, string][]
    ).map(([mode, practice]) => [language, mode, practice] as const),
  );

  it.each(CASES)('(%s) %s walks through to a link to its practice', async (language, mode, practice) => {
    await useLanguage(language);
    renderWithProviders(<TransformLessonPage mode={mode} />);
    expect(screen.getByTestId('transform-lesson')).toBeInTheDocument();
    const dots = screen.getAllByTestId(/^lesson-dot-/).length;
    for (let step = 1; step < dots; step += 1) {
      expect(document.body.textContent, `${mode} ${language} step ${step}`).not.toMatch(RAW);
      fireEvent.click(screen.getByTestId('lesson-next'));
    }
    expect(document.body.textContent).not.toMatch(RAW);
    expect(screen.getByTestId('lesson-to-practice').getAttribute('href')).toBe(practice);
  });
});

describe('transformation topic registration', () => {
  it('keeps the earlier activities and adds nine new ones with unique ids and paths', () => {
    const ids = geometryGrade7Games.map((game) => game.id);
    for (const old of ['triReview', 'angleReview']) expect(ids).toContain(old);
    const added = ['congLesson', 'transCongruent', 'translationLesson', 'transTranslation', 'reflectionLesson', 'transReflection', 'rotationLesson', 'transRotation', 'transformReview'];
    for (const id of added) expect(ids).toContain(id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(new Set(geometryGrade7Games.map((game) => game.path)).size).toBe(ids.length);
  });

  it('registers the five practice activities for records (lessons have none)', () => {
    for (const id of ['transCongruent', 'transTranslation', 'transReflection', 'transRotation', 'transformReview']) expect(getTrainingActivity(id)?.id).toBe(id);
    for (const id of ['congLesson', 'translationLesson', 'reflectionLesson', 'rotationLesson']) expect(getTrainingActivity(id)).toBeUndefined();
  });
});
