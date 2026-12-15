import { expect, test, type Page } from './fixtures';

// Primary build only: same port derivation as playwright.config.ts (PW_PORT + 20).
const PORT = Number(process.env.PW_PORT ?? 4173);
const PRIMARY_URL = `http://127.0.0.1:${Number(process.env.PW_PRIMARY_PORT ?? PORT + 20)}`;

const ACTIVITIES: Array<{ topic: string; id: string }> = [
  { topic: 'length', id: 'grade2LengthCompare' },
  { topic: 'length', id: 'grade2LengthRuler' },
  { topic: 'length', id: 'grade2LengthUnit' },
  { topic: 'length', id: 'grade2LengthAddSub' },
  { topic: 'time', id: 'grade2ClockRead' },
  { topic: 'time', id: 'grade2ClockMatch' },
  { topic: 'time', id: 'grade2Elapsed' },
  { topic: 'time', id: 'grade2Calendar' },
];

/** Tries each option in turn: a wrong pick returns to the same question for a retry, a right one moves on. */
async function solveByChoosing(page: Page, question: number, total: number) {
  const options = page.locator('.g2m-option');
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
      await expect(page.locator('.g2m-option').first()).toBeEnabled({ timeout: 4000 });
    }
  }
  throw new Error('no option was accepted');
}

test.describe('Grade 2 measures B11 and B14 (primary build)', () => {
  test.use({ baseURL: PRIMARY_URL });

  test('Grade 2 lists the length and time topics', async ({ page }) => {
    await page.goto('/grade/2');
    for (const topic of ['length', 'time']) await expect(page.locator(`a[href="/grade/2/${topic}"]`)).toBeVisible();
    await page.goto('/grade/2/length');
    for (const id of ['grade2LengthCompare', 'grade2LengthRuler', 'grade2LengthUnit', 'grade2LengthAddSub']) {
      await expect(page.locator(`a[href="/grade/2/length/${id}"]`)).toBeVisible();
    }
  });

  for (const { topic, id } of ACTIVITIES) {
    test(`full practice: ${id}`, async ({ page }) => {
      test.setTimeout(120_000);
      await page.goto(`/grade/2/${topic}/${id}`);
      await page.getByTestId('tr-count-5').click();
      await page.getByTestId('tr-start').click();
      for (let question = 1; question <= 5; question += 1) {
        await expect(page.getByTestId('g2-question')).toBeVisible();
        await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', String(question));
        await solveByChoosing(page, question, 5);
      }
      await expect(page.getByTestId('tr-results')).toBeVisible();
    });
  }

  test('typing the answer works on the hard ruler level', async ({ page }) => {
    test.setTimeout(60_000);
    await page.goto('/grade/2/length/grade2LengthRuler');
    await page.getByTestId('tr-difficulty-hard').click();
    await page.getByTestId('tr-count-5').click();
    await page.getByTestId('tr-start').click();
    for (let question = 1; question <= 5; question += 1) {
      const length = await page.locator('.g2m-ruler').getAttribute('data-length');
      await page.getByTestId('g2-entry').fill(String(length));
      await page.getByTestId('g2-entry').press('Enter');
      await expect(page.getByTestId('g2-feedback')).toHaveAttribute('data-outcome', 'correct');
      if (question < 5) await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', String(question + 1), { timeout: 3000 });
    }
    await expect(page.getByTestId('tr-results')).toBeVisible();
  });

  test('the screens fit a 390px phone with no sideways scrolling and touch-sized answers', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    for (const { topic, id } of ACTIVITIES) {
      for (const level of ['basic', 'hard']) {
        await page.goto(`/grade/2/${topic}/${id}?difficulty=${level}&count=5&start=1`);
        await expect(page.getByTestId('g2-question')).toBeVisible();
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        expect(overflow, `${id} ${level}`).toBeLessThanOrEqual(0);
        const targets = page.locator('.g2m-option, .g2m-entry-input, .g2m-entry-submit');
        const count = await targets.count();
        expect(count).toBeGreaterThan(0);
        for (let i = 0; i < count; i += 1) {
          const box = await targets.nth(i).boundingBox();
          expect(box!.height, `${id} ${level} target ${i}`).toBeGreaterThanOrEqual(44);
          expect(box!.width, `${id} ${level} target ${i}`).toBeGreaterThanOrEqual(44);
        }
      }
    }
  });
});
