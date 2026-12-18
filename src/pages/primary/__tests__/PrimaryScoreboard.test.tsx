import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { screen, within } from '@testing-library/react';
import { renderWithProviders, resetLanguage } from '../../../test/testUtils';
import { setActiveBandOverride } from '../../../bands/bands';
import { PrimaryScoreboard } from '../PrimaryScoreboard';
import { allGames } from '../../../data/games';
import { locateActivity, topicsPathForActivity } from '../../../topicsPicker/catalog';
import type { GameSession } from '../../../types/activity';
import type { TrainingSessionResult } from '../../../types/training';

beforeEach(() => {
  localStorage.clear();
  setActiveBandOverride('primary');
});

afterEach(async () => {
  setActiveBandOverride(undefined);
  await resetLanguage();
});

const when = new Date().toISOString();
const session = (gameId: string): GameSession => ({
  id: `s-${gameId}`,
  userId: null,
  gameId,
  startedAt: when,
  completedAt: when,
  questionsCount: 10,
  correctCount: 7,
  mistakes: [],
});

describe('scoreboard rows link to practice-by-topic', () => {
  it('builds /topics?activity=<id> only for activities that are in the picker', () => {
    expect(topicsPathForActivity('multiplicationTables')).toBe('/topics?activity=multiplicationTables');
    expect(topicsPathForActivity('no-such-game')).toBeUndefined();
  });

  it('every game id is linked exactly when the picker knows it', () => {
    for (const game of allGames) {
      expect(topicsPathForActivity(game.id) !== undefined).toBe(locateActivity(game.id) !== undefined);
    }
  });

  it('a picker activity row is one link; an unknown id stays a plain row', () => {
    renderWithProviders(
      <PrimaryScoreboard sessions={[session('multiplicationTables'), session('no-such-game')]} trainingResults={[]} hasActivity />,
      ['/activity'],
    );
    const links = screen.getAllByTestId('scoreboard-row-link');
    expect(links).toHaveLength(1);
    expect(links[0]).toHaveAttribute('href', '/topics?activity=multiplicationTables');
    // The bar keeps its accessible label inside the link.
    expect(within(links[0]).getByRole('img')).toHaveAttribute('aria-label');
    expect(screen.getAllByRole('listitem').length).toBeGreaterThanOrEqual(2);
  });
});

describe('time cards need a real measured value', () => {
  const timedResult = (completedAt: string, totalDurationMs: number): TrainingSessionResult => ({
    id: `t-${completedAt}`,
    configuration: { activityId: 'multiplicationTables', difficultyId: null, questionCount: 10, rulesVersion: 1 },
    mode: 'challenge',
    startedAt: completedAt,
    completedAt,
    totalDurationMs,
    answeringDurationMs: totalDurationMs,
    totalQuestions: 10,
    correctCount: 8,
    incorrectCount: 2,
    accuracy: 0.8,
    longestStreak: 3,
    averageMsPerQuestion: 5000,
  });

  it('hides both time cards and the time sentence when nothing was measured', () => {
    renderWithProviders(<PrimaryScoreboard sessions={[session('multiplicationTables')]} trainingResults={[]} hasActivity />, ['/activity']);
    expect(screen.queryByTestId('scoreboard-timeTotal')).toBeNull();
    expect(screen.queryByTestId('scoreboard-timeWeek')).toBeNull();
    expect(screen.queryByText(/הזמן נמדד רק באתגרי זמן/)).toBeNull();
    expect(screen.getByTestId('scoreboard-accuracy')).toBeTruthy();
    expect(document.querySelector('.scb-stats')?.getAttribute('data-count')).toBe('4');
  });

  it('shows the time cards from measured challenge data', () => {
    renderWithProviders(
      <PrimaryScoreboard sessions={[session('multiplicationTables')]} trainingResults={[timedResult(when, 90_000)]} hasActivity />,
      ['/activity'],
    );
    expect(screen.getByTestId('scoreboard-timeTotal').textContent).toContain('1 דק׳');
    expect(screen.getByTestId('scoreboard-timeWeek')).toBeTruthy();
  });

  it('shows only the total when the measured time is older than this week', () => {
    const old = new Date(Date.now() - 30 * 86_400_000).toISOString();
    renderWithProviders(
      <PrimaryScoreboard sessions={[session('multiplicationTables')]} trainingResults={[timedResult(old, 90_000)]} hasActivity />,
      ['/activity'],
    );
    expect(screen.getByTestId('scoreboard-timeTotal')).toBeTruthy();
    expect(screen.queryByTestId('scoreboard-timeWeek')).toBeNull();
  });
});
