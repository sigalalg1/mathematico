import { expect, test, type Page } from './fixtures';

// Primary build only: same port derivation as playwright.config.ts (PW_PORT + 20).
const PORT = Number(process.env.PW_PORT ?? 4173);
const PRIMARY_URL = `http://127.0.0.1:${Number(process.env.PW_PRIMARY_PORT ?? PORT + 20)}`;

const ACTIVITIES: Array<{ topic: string; id: string }> = [
  { topic: 'numbers-to-100', id: 'g1Seq100' },
  { topic: 'numbers-to-100', id: 'g1Group100' },
  { topic: 'numbers-to-100', id: 'g1Chart100' },
  { topic: 'numbers-to-100', id: 'g1Compare100' },
  { topic: 'whole-tens', id: 'g1TensAdd' },
  { topic: 'whole-tens', id: 'g1TensSub' },
  { topic: 'whole-tens', id: 'g1TensMissing' },
  { topic: 'data-time', id: 'g1Clock' },
  { topic: 'data-time', id: 'g1Data' },
];

/** Tries each option in turn: a wrong pick returns to the same question for a retry, a right one moves on. */
async function solveByChoosing(page: Page, question: number, total: number) {
  const options = page.locator('.g1-option');
  const count = await options.count();
  for (let i = 0; i < count; i += 1) {
    await options.nth(i).click();
    try {
      if (question < total) {
        await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', String(question + 1), { timeout: 2500 });
      } else {
        await expect(page.getByTestId('tr-results')).toBeVisible({ timeout: 2500 });
      }
      return;
    } catch {
      // Wrong pick: the engine shows a hint, then unlocks the same question.
      await expect(page.locator('.g1-option').first()).toBeEnabled({ timeout: 4000 });
    }
  }
  throw new Error('no option was accepted');
}

test.describe('Grade 1 A08-A10 (primary build)', () => {
  test.use({ baseURL: PRIMARY_URL });

  test('Grade 1 is on /start and its topic page lists the three topics', async ({ page }) => {
    await page.goto('/start');
    await page.getByRole('link', { name: /כיתה א/ }).click();
    await expect(page).toHaveURL(/\/grade\/1$/);
    for (const topic of ['numbers-to-100', 'whole-tens', 'data-time']) {
      await expect(page.locator(`a[href="/grade/1/${topic}"]`)).toBeVisible();
    }
  });

  for (const { topic, id } of ACTIVITIES) {
    test(`full practice: ${id}`, async ({ page }) => {
      test.setTimeout(120_000);
      await page.goto(`/grade/1/${topic}/${id}`);
      await page.getByTestId('tr-count-5').click();
      await page.getByTestId('tr-start').click();
      for (let question = 1; question <= 5; question += 1) {
        await expect(page.getByTestId('g1-question')).toBeVisible();
        await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', String(question));
        await solveByChoosing(page, question, 5);
      }
      await expect(page.getByTestId('tr-results')).toBeVisible();
    });
  }

  test('typing the answer works on the hard whole-tens level', async ({ page }) => {
    test.setTimeout(60_000);
    await page.goto('/grade/1/whole-tens/g1TensAdd');
    await page.getByTestId('tr-difficulty-hard').click();
    await page.getByTestId('tr-count-5').click();
    await page.getByTestId('tr-start').click();
    for (let question = 1; question <= 5; question += 1) {
      const text = (await page.getByTestId('g1-math').innerText()).replace(/\s+/g, ' ');
      const [, a, b] = text.match(/(\d+) \+ (\d+)/) ?? [];
      await page.getByTestId('g1-entry').fill(String(Number(a) + Number(b)));
      await page.getByTestId('g1-entry').press('Enter');
      await expect(page.getByTestId('g1-feedback')).toHaveAttribute('data-outcome', 'correct');
      if (question < 5) await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', String(question + 1), { timeout: 3000 });
    }
    await expect(page.getByTestId('tr-results')).toBeVisible();
  });

  test('the Grade 1 screens fit a 390px phone without sideways scrolling', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    for (const { topic, id } of ACTIVITIES) {
      await page.goto(`/grade/1/${topic}/${id}?difficulty=hard&count=5&start=1`);
      await expect(page.getByTestId('g1-question')).toBeVisible();
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow, id).toBeLessThanOrEqual(0);
    }
  });
});
