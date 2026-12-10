import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, within } from '@testing-library/react';
import { FamiliarShapesPage } from '../geometry4/FamiliarShapesPage';
import { FamiliarShapesLessonPage } from '../geometry4/FamiliarShapesLessonPage';
import { Geometry4Page } from '../geometry4/Geometry4Page';
import { renderWithProviders, resetLanguage, useLanguage } from '../../test/testUtils';
import { FAMILIAR as FAMILIES, generateFamiliarShapesQuestions } from '../../geometry4/units/symmetry/questions';
import type { Geo4Difficulty, Geo4Question } from '../../geometry4/question';
import { LEVELS, RAW, SEED, playSession, startSession } from './geo4SymmetryHarness';

vi.setConfig({ testTimeout: 300_000 });

const expected = (difficulty: Geo4Difficulty): Geo4Question[] => generateFamiliarShapesQuestions({ difficulty, count: 20, seed: SEED }).map((e) => e.payload!);

describe.each(['en', 'he'] as const)('G4G-05 familiar-shapes practice through the real UI (%s)', (language) => {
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
    renderWithProviders(<FamiliarShapesPage />);
    startSession(difficulty);
    const declared = new Set(FAMILIES.filter((f) => f.difficulties.includes(difficulty)).map((f) => f.family));
    const seen = playSession(expected(difficulty), declared);
    expect(seen.size).toBeGreaterThanOrEqual(Math.min(5, declared.size));
  });
});

describe.each(['en', 'he'] as const)('G4G-05 familiar-shapes hub and lesson (%s)', (language) => {
  afterEach(async () => {
    await resetLanguage();
  });

  it('the geometry hub lists the unit with its lesson and practice', async () => {
    await useLanguage(language);
    renderWithProviders(<Geometry4Page />);
    const unit = screen.getByTestId('geo4-unit-familiarShapes');
    expect(within(unit).getAllByRole('link').map((a) => a.getAttribute('href'))).toEqual(['/grade/4/geometry/symmetry-shapes/learn', '/grade/4/geometry/symmetry-shapes']);
    expect(unit.textContent).not.toMatch(RAW);
  });

  it('every lesson step renders with no raw keys and the lesson ends with a link back to the hub', async () => {
    await useLanguage(language);
    renderWithProviders(<FamiliarShapesLessonPage />);
    const steps = 5;
    for (let i = 0; i < steps; i += 1) {
      expect(document.body.textContent).not.toMatch(RAW);
      if (i < steps - 1) fireEvent.click(screen.getByTestId('geo4-next'));
    }
    expect(screen.getByTestId('geo4-finish')).toHaveAttribute('href', '/grade/4/geometry');
  });
});
