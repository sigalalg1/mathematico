import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, screen } from '@testing-library/react';
import { SignedPracticePage } from '../SignedPracticePage';
import { CoordinateLessonPage, type CoordinateLessonMode } from '../CoordinateUnitPages';
import { renderWithProviders, resetLanguage, useLanguage } from '../../test/testUtils';
import { answerCorrectly, answerWrongly } from '../../test/signedDriver';
import type { SignedQuestion } from '../../signedNumbers/question';
import { segmentUnit } from '../../signedNumbers/units/coordSegmentsQuestions';
import { perimAreaUnit } from '../../signedNumbers/units/coordPerimAreaQuestions';
import { quadrantUnit } from '../../signedNumbers/units/coordQuadrantsQuestions';
import { readingUnit } from '../../signedNumbers/units/coordReadingQuestions';
import { coordinateSystemGames } from '../../data/games';

vi.setConfig({ testTimeout: 240_000 });

// The practice page mocks Math.random to 0.5, so the session seed is the same one the page draws.
const SEED = Math.floor(0.5 * 0x7fffffff);
type Level = 'basic' | 'intermediate' | 'advanced';
const LEVELS: Level[] = ['basic', 'intermediate', 'advanced'];
const settle = (ms = 4000) => act(() => void vi.advanceTimersByTime(ms));
const RAW = /coordUnit\.|signedFoundation\.|\{\{/;

type Unit = typeof segmentUnit;
interface Page {
  name: string;
  unit: Unit;
  titleKey: string;
}

const PAGES: Page[] = [
  { name: 'segments', unit: segmentUnit, titleKey: 'coordUnit.seg.gameName' },
  { name: 'perimeter and area', unit: perimAreaUnit as unknown as Unit, titleKey: 'coordUnit.pa.gameName' },
  { name: 'quadrants', unit: quadrantUnit as unknown as Unit, titleKey: 'coordUnit.quad.gameName' },
  { name: 'reading the plane', unit: readingUnit as unknown as Unit, titleKey: 'coordUnit.read.gameName' },
];

const expected = (page: Page, difficulty: Level, count: number): SignedQuestion[] =>
  page.unit.generate({ difficulty, count, seed: SEED }).map((entry: { payload?: SignedQuestion }) => entry.payload!);

const start = (page: Page, difficulty: Level, count = 20) => {
  renderWithProviders(
    <SignedPracticePage activity={page.unit.activity} titleKey={page.titleKey} backTo="/grade/7/coordinate-system" backLabelKey="coordinateSystemPage.title" />,
  );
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
    renderWithProviders(
      <SignedPracticePage activity={page.unit.activity} titleKey={page.titleKey} backTo="/grade/7/coordinate-system" backLabelKey="coordinateSystemPage.title" />,
    );
    for (const level of LEVELS) expect(screen.getByTestId(`tr-difficulty-${level}`)).toBeInTheDocument();
    for (const count of [5, 10, 20]) expect(screen.getByTestId(`tr-count-${count}`)).toBeInTheDocument();
    expect(page.unit.activity.capabilities.questionCounts).toEqual([5, 10, 20]);
    expect(page.unit.activity.capabilities.supportsChallenge).toBe(false);
  });

  it.each(LEVELS)('every %s question can be answered correctly through the real UI', async (difficulty) => {
    await useLanguage('en');
    start(page, difficulty);
    for (const question of expected(page, difficulty, 20)) {
      expect(screen.getByTestId('sn-scene')).toHaveAttribute('data-family', question.family);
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

describe('coordinate lesson pages', () => {
  afterEach(async () => {
    await resetLanguage();
  });

  const CASES = (['en', 'he'] as const).flatMap((language) =>
    (
      [
        ['segments', '/grade/7/coordinate-system/segment-lengths'],
        ['perimArea', '/grade/7/coordinate-system/perimeter-area'],
        ['quadrants', '/grade/7/coordinate-system/four-quadrants'],
      ] as [CoordinateLessonMode, string][]
    ).map(([mode, practice]) => [language, mode, practice] as const),
  );

  it.each(CASES)('(%s) %s walks through to a link to its practice', async (language, mode, practice) => {
    await useLanguage(language);
    renderWithProviders(<CoordinateLessonPage mode={mode} />);
    expect(screen.getByTestId('coordinate-lesson')).toBeInTheDocument();
    const dots = screen.getAllByTestId(/^lesson-dot-/).length;
    for (let step = 1; step < dots; step += 1) {
      expect(document.body.textContent, `${mode} ${language} step ${step}`).not.toMatch(RAW);
      fireEvent.click(screen.getByTestId('lesson-next'));
    }
    expect(document.body.textContent).not.toMatch(RAW);
    expect(screen.getByTestId('lesson-to-practice').getAttribute('href')).toBe(practice);
  });
});

describe('coordinate topic registration', () => {
  it('keeps every earlier activity and adds seven new ones with unique ids and paths', () => {
    const ids = coordinateSystemGames.map((game) => game.id);
    for (const old of ['coordinateVocabulary', 'meetTheAxes', 'hitTheTarget', 'launchTheSpaceship', 'quadrantChallenge', 'coordinateDetective', 'findThePoint', 'distancesSegments', 'shapesOnPlane', 'coordinateMission', 'drawByCoordinates', 'coordinateScale']) {
      expect(ids).toContain(old);
    }
    for (const added of ['coordSegmentsLesson', 'coordSegments', 'coordPerimAreaLesson', 'coordPerimArea', 'coordQuadrantsLesson', 'coordQuadrants', 'coordReading']) {
      expect(ids).toContain(added);
    }
    expect(new Set(ids).size).toBe(ids.length);
    expect(new Set(coordinateSystemGames.map((game) => game.path)).size).toBe(ids.length);
  });
});
