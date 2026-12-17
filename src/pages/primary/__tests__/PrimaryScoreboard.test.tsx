import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { screen, within } from '@testing-library/react';
import { renderWithProviders, resetLanguage } from '../../../test/testUtils';
import { setActiveBandOverride } from '../../../bands/bands';
import { PrimaryScoreboard } from '../PrimaryScoreboard';
import { allGames } from '../../../data/games';
import { locateActivity, topicsPathForActivity } from '../../../topicsPicker/catalog';
import type { GameSession } from '../../../types/activity';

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
