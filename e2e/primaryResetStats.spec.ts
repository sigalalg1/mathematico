import { expect, test } from './fixtures';

const PORT = Number(process.env.PW_PORT ?? 4173);
const PRIMARY_URL = `http://127.0.0.1:${Number(process.env.PW_PRIMARY_PORT ?? PORT + 20)}`;

test.describe('primary reset statistics (/account)', () => {
  test.use({ baseURL: PRIMARY_URL });

  test('a guest can reset results; /activity is empty afterwards and preferences stay', async ({ page }) => {
    const iso = new Date(Date.now() - 3_600_000).toISOString();
    await page.addInitScript((session) => {
      // Seed once only, so the reset is not undone when the page reloads.
      if (localStorage.getItem('seeded')) return;
      localStorage.setItem('seeded', '1');
      localStorage.setItem('mathematico-guest-activity', session);
      localStorage.setItem('mathematico-vocab-intro-seen', 'true');
    }, JSON.stringify([{ id: 's1', userId: null, gameId: 'multiplicationTables', startedAt: iso, completedAt: iso, questionsCount: 10, correctCount: 8, mistakes: [] }]));

    await page.goto('/activity');
    await expect(page.getByTestId('scoreboard')).toBeVisible();

    await page.goto('/account');
    await page.getByTestId('reset-stats-open').click();
    await expect(page.getByTestId('reset-stats-dialog')).toBeVisible();
    await expect(page.getByTestId('reset-stats-cancel')).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('reset-stats-dialog')).toHaveCount(0);

    await page.getByTestId('reset-stats-open').click();
    await page.getByTestId('reset-stats-confirm').click();
    await expect(page.getByTestId('reset-stats-success')).toBeVisible();

    await page.goto('/activity');
    await expect(page.getByTestId('scoreboard-empty')).toBeVisible();
    expect(await page.evaluate(() => localStorage.getItem('mathematico-vocab-intro-seen'))).toBe('true');
  });
});
