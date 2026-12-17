import { expect, test } from './fixtures';

const PORT = Number(process.env.PW_PORT ?? 4173);
const PRIMARY_URL = `http://127.0.0.1:${Number(process.env.PW_PRIMARY_PORT ?? PORT + 20)}`;

test.describe('primary scoreboard (/activity)', () => {
  test.use({ baseURL: PRIMARY_URL });

  test('empty state invites the first session', async ({ page }) => {
    await page.goto('/activity');
    await expect(page.getByTestId('scoreboard-empty')).toBeVisible();
    await page.getByRole('link', { name: 'מתחילים להתאמן' }).click();
    await expect(page).toHaveURL(/\/topics$/);
  });

  test('seeded data shows real figures', async ({ page }) => {
    const now = new Date();
    const iso = (hoursAgo: number) => new Date(now.getTime() - hoursAgo * 3_600_000).toISOString();
    await page.addInitScript(
      ([sessions, results]) => {
        localStorage.setItem('mathematico-guest-activity', sessions);
        localStorage.setItem('mathematico-training-results', results);
      },
      [
        JSON.stringify([
          { id: 's1', userId: null, gameId: 'multiplicationTables', startedAt: iso(1), completedAt: iso(0.5), questionsCount: 10, correctCount: 8, mistakes: [] },
          { id: 's2', userId: null, gameId: 'multiplicationTables', startedAt: iso(2), completedAt: iso(1.5), questionsCount: 10, correctCount: 10, mistakes: [] },
        ]),
        JSON.stringify([
          {
            id: 't1',
            configuration: { activityId: 'multiplicationTables', difficultyId: null, questionCount: 10, rulesVersion: 1 },
            mode: 'challenge',
            startedAt: iso(1),
            completedAt: iso(0.5),
            totalDurationMs: 90_000,
            answeringDurationMs: 80_000,
            totalQuestions: 10,
            correctCount: 8,
            incorrectCount: 2,
            accuracy: 0.8,
            longestStreak: 5,
            averageMsPerQuestion: 8000,
          },
        ]),
      ] as [string, string],
    );
    await page.goto('/activity');
    await expect(page.getByTestId('scoreboard')).toBeVisible();
    await expect(page.getByTestId('scoreboard-accuracy')).toContainText('90%');
    await expect(page.getByTestId('scoreboard-exercises')).toContainText('20');
    await expect(page.getByTestId('scoreboard-sessions')).toContainText('2');
    await expect(page.getByTestId('scoreboard-timeTotal')).toContainText('1 דק׳');
  });
});
