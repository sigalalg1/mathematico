import { expect, test } from './fixtures';

const PORT = Number(process.env.PW_PORT ?? 4173);
const PRIMARY_URL = `http://127.0.0.1:${Number(process.env.PW_PRIMARY_PORT ?? PORT + 20)}`;

test.describe('primary scoreboard (/activity)', () => {
  test.use({ baseURL: PRIMARY_URL });

  test('empty state invites the first session', async ({ page }) => {
    await page.goto('/activity');
    await expect(page.getByTestId('scoreboard-empty')).toBeVisible();
    await page.getByRole('link', { name: 'מתחילים להתאמן' }).click();
    await expect(page).toHaveURL(/\/start$/);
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

  const SHOTS = '/private/tmp/claude-501/s/737998264711/scratchpad/results';
  const VIEWPORTS = [
    { name: '390', width: 390, height: 844 },
    { name: '820', width: 820, height: 1180 },
    { name: '1280', width: 1280, height: 800 },
  ];

  for (const viewport of VIEWPORTS) {
    test(`results page at ${viewport.name}px: effort, standing, parents, no overflow`, async ({ page }) => {
      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      const day = (daysAgo: number, hour = 10) => {
        const date = new Date();
        date.setDate(date.getDate() - daysAgo);
        date.setHours(hour, 0, 0, 0);
        return date.toISOString();
      };
      const row = (id: string, gameId: string, daysAgo: number, count: number, correct: number) => ({
        id,
        userId: null,
        gameId,
        startedAt: day(daysAgo, 9),
        completedAt: day(daysAgo, 10),
        questionsCount: count,
        correctCount: correct,
        mistakes: [],
      });
      await page.addInitScript((sessions) => localStorage.setItem('mathematico-guest-activity', sessions), JSON.stringify([
        row('m1', 'multiplicationTables', 0, 10, 10),
        row('m2', 'multiplicationTables', 1, 10, 9),
        row('m3', 'multiplicationTables', 2, 10, 10),
        row('f1', 'arithmeticFactsTo20', 1, 10, 4),
        row('f2', 'arithmeticFactsTo20', 3, 10, 5),
        row('u1', 'no-such-activity', 1, 10, 10),
        { ...row('bad', 'multiplicationTables', 1, 10, 10), completedAt: 'garbage' },
        row('future', 'multiplicationTables', -5, 10, 10),
      ]));
      await page.goto('/activity');
      await expect(page.getByTestId('scoreboard')).toBeVisible();

      // effort
      await expect(page.getByTestId('scoreboard-week').locator('li')).toHaveCount(7);
      await expect(page.getByTestId('scoreboard-streak')).toContainText('4');
      await expect(page.getByTestId('scoreboard-highlight')).toBeVisible();
      await expect(page.getByTestId('scoreboard-exercises')).toContainText('60');
      // knowledge: a level for each topic, with text, and a link that really opens practice
      await expect(page.getByTestId('scb-topic-strong-multiplication')).toContainText('מכיר היטב');
      await expect(page.getByTestId('scoreboard-revisit')).toContainText('מתחילים להכיר');
      const practice = page.getByTestId('scb-practice-arithmeticFluency');
      await expect(practice).toBeVisible();

      // parents: collapsed by default, opens to a sentence and a table
      await expect(page.getByTestId('scoreboard-table')).toBeHidden();
      await page.getByText('הצגת סיכום להורים').click();
      await expect(page.getByTestId('scoreboard-parents-summary')).toBeVisible();
      await expect(page.getByTestId('scoreboard-table')).toBeVisible();

      // layout: nothing wider than the viewport, comfortable touch targets
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow).toBeLessThanOrEqual(0);
      const small = await page.evaluate(() =>
        [...document.querySelectorAll<HTMLElement>('[data-testid="scoreboard"] a.btn, [data-testid="scoreboard"] summary, [data-testid="scoreboard"] button')]
          .filter((el) => el.getBoundingClientRect().height > 0 && el.getBoundingClientRect().height < 44)
          .map((el) => `${el.textContent}:${el.getBoundingClientRect().height}`),
      );
      expect(small).toEqual([]);
      await page.screenshot({ path: `${SHOTS}/results-${viewport.name}.png`, fullPage: true });

      await practice.click();
      await expect(page).toHaveURL(/\/grade\/2\//);
    });
  }

  test('empty state at 390px has no overflow', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/activity');
    await expect(page.getByTestId('scoreboard-empty')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
    await page.screenshot({ path: '/private/tmp/claude-501/s/737998264711/scratchpad/results/empty-390.png', fullPage: true });
  });
});
