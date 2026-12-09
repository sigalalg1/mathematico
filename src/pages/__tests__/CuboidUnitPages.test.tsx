import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, screen } from '@testing-library/react';
import { SignedPracticePage } from '../SignedPracticePage';
import { CuboidLessonPage, type CuboidLessonMode } from '../CuboidUnitPages';
import { renderWithProviders, resetLanguage, useLanguage } from '../../test/testUtils';
import { answerCorrectly, answerWrongly } from '../../test/signedDriver';
import type { SignedQuestion } from '../../signedNumbers/question';
import { solidUnit } from '../../signedNumbers/units/solidFeatureQuestions';
import { netUnit } from '../../signedNumbers/units/solidNetQuestions';
import { surfaceUnit } from '../../signedNumbers/units/solidSurfaceQuestions';
import { volumeUnit } from '../../signedNumbers/units/solidVolumeQuestions';
import { cbReviewUnit } from '../../signedNumbers/units/solidReviewQuestions';
import { geometryGrade7Games } from '../../data/games';
import { getTrainingActivity } from '../../training/registry';

vi.setConfig({ testTimeout: 300_000 });

// The practice page mocks Math.random to 0.5, so the session seed is the same one the page draws.
const SEED = Math.floor(0.5 * 0x7fffffff);
type Level = 'basic' | 'intermediate' | 'advanced';
const LEVELS: Level[] = ['basic', 'intermediate', 'advanced'];
const settle = (ms = 4000) => act(() => void vi.advanceTimersByTime(ms));
const RAW = /cuboidUnit\.|signedFoundation\.|\{\{/;

type Unit = typeof solidUnit;
interface Page {
  name: string;
  unit: Unit;
  titleKey: string;
}
const PAGES: Page[] = [
  { name: 'cuboid and cube', unit: solidUnit, titleKey: 'cuboidUnit.solid.gameName' },
  { name: 'nets', unit: netUnit as unknown as Unit, titleKey: 'cuboidUnit.net.gameName' },
  { name: 'surface area', unit: surfaceUnit as unknown as Unit, titleKey: 'cuboidUnit.surface.gameName' },
  { name: 'volume', unit: volumeUnit as unknown as Unit, titleKey: 'cuboidUnit.volume.gameName' },
  { name: 'mixed review', unit: cbReviewUnit as unknown as Unit, titleKey: 'cuboidUnit.review.gameName' },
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
      if (question.solid) expect(screen.getByTestId('solid-view'), question.family).toBeInTheDocument();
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

describe('cuboid and cube lesson pages', () => {
  afterEach(async () => {
    await resetLanguage();
  });

  const CASES = (['en', 'he'] as const).flatMap((language) =>
    (
      [
        ['solid', '/grade/7/geometry/cuboid-and-cube'],
        ['net', '/grade/7/geometry/cuboid-nets'],
        ['surface', '/grade/7/geometry/cuboid-surface-area'],
        ['volume', '/grade/7/geometry/cuboid-volume'],
      ] as [CuboidLessonMode, string][]
    ).map(([mode, practice]) => [language, mode, practice] as const),
  );

  it.each(CASES)('(%s) %s walks through to a link to its practice', async (language, mode, practice) => {
    await useLanguage(language);
    renderWithProviders(<CuboidLessonPage mode={mode} />);
    expect(screen.getByTestId('cuboid-lesson')).toBeInTheDocument();
    const dots = screen.getAllByTestId(/^lesson-dot-/).length;
    expect(dots).toBe(3);
    for (let step = 1; step < dots; step += 1) {
      expect(document.body.textContent, `${mode} ${language} step ${step}`).not.toMatch(RAW);
      fireEvent.click(screen.getByTestId('lesson-next'));
    }
    expect(document.body.textContent).not.toMatch(RAW);
    expect(screen.getByTestId('lesson-to-practice').getAttribute('href')).toBe(practice);
  });
});

describe('cuboids and cubes registration', () => {
  it('keeps the earlier activities and adds nine new ones with unique ids and paths', () => {
    const ids = geometryGrade7Games.map((game) => game.id);
    for (const old of ['paReview', 'triReview', 'transformReview']) expect(ids).toContain(old);
    const added = ['cuboidSolidLesson', 'cbSolid', 'cuboidNetLesson', 'cbNet', 'cuboidSurfaceLesson', 'cbSurface', 'cuboidVolumeLesson', 'cbVolume', 'cbReview'];
    for (const id of added) expect(ids).toContain(id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(new Set(geometryGrade7Games.map((game) => game.path)).size).toBe(ids.length);
  });

  it('registers the five practice activities for records (lessons have none)', () => {
    for (const id of ['cbSolid', 'cbNet', 'cbSurface', 'cbVolume', 'cbReview']) expect(getTrainingActivity(id)?.id).toBe(id);
    for (const id of ['cuboidSolidLesson', 'cuboidNetLesson', 'cuboidSurfaceLesson', 'cuboidVolumeLesson']) expect(getTrainingActivity(id)).toBeUndefined();
  });
});
