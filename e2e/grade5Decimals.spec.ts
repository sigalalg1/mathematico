import { expect, test, type Page } from './fixtures';

// Primary build only: same port derivation as playwright.config.ts (PW_PORT + 20).
const PORT = Number(process.env.PW_PORT ?? 4173);
const PRIMARY_URL = `http://127.0.0.1:${Number(process.env.PW_PRIMARY_PORT ?? PORT + 20)}`;

const ACTIVITIES: Array<{ topic: string; id: string }> = [
  { topic: 'decimal-numbers', id: 'g5DecRead' },
  { topic: 'decimal-numbers', id: 'g5DecPlace' },
  { topic: 'decimal-numbers', id: 'g5DecLine' },
  { topic: 'decimal-numbers', id: 'g5DecCompare' },
  { topic: 'decimal-numbers', id: 'g5DecSeq' },
  { topic: 'decimals-add-subtract', id: 'g5DecAddSub' },
  { topic: 'decimals-add-subtract', id: 'g5DecMissing' },
  { topic: 'decimals-add-subtract', id: 'g5DecVertical' },
  { topic: 'decimals-add-subtract', id: 'g5DecStory' },
  { topic: 'decimals-fractions-rounding', id: 'g5DecConvert' },
  { topic: 'decimals-fractions-rounding', id: 'g5RoundWhole' },
  { topic: 'decimals-fractions-rounding', id: 'g5RoundTenth' },
  { topic: 'percent', id: 'g5PercentMeaning' },
  { topic: 'percent', id: 'g5PercentConvert' },
  { topic: 'percent', id: 'g5PercentCommon' },
  { topic: 'percent', id: 'g5PercentOf' },
];

const LESSONS: Array<{ topic: string; id: string; steps: number }> = [
  { topic: 'decimal-numbers', id: 'tenths-hundredths', steps: 4 },
  { topic: 'decimal-numbers', id: 'on-the-line', steps: 3 },
  { topic: 'decimals-add-subtract', id: 'line-up-the-points', steps: 4 },
  { topic: 'decimals-fractions-rounding', id: 'nearest', steps: 3 },
  { topic: 'percent', id: 'part-of-100', steps: 4 },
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

test.describe('Grade 5 decimals and percent (primary build)', () => {
  test.use({ baseURL: PRIMARY_URL });

  test('Grade 5 lists the four topics', async ({ page }) => {
    await page.goto('/grade/5');
    for (const topic of ['decimal-numbers', 'decimals-add-subtract', 'decimals-fractions-rounding', 'percent']) {
      await expect(page.locator(`a[href="/grade/5/${topic}"]`)).toBeVisible();
    }
  });

  for (const { topic, id } of ACTIVITIES) {
    test(`full practice: ${id}`, async ({ page }) => {
      test.setTimeout(120_000);
      await page.goto(`/grade/5/${topic}/${id}`);
      await page.getByTestId('tr-count-5').click();
      await page.getByTestId('tr-start').click();
      for (let question = 1; question <= 5; question += 1) {
        await expect(page.getByTestId('g5-question')).toBeVisible();
        await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', String(question));
        await solveByChoosing(page, question, 5);
      }
      await expect(page.getByTestId('tr-results')).toBeVisible();
    });
  }

  for (const { topic, id, steps } of LESSONS) {
    test(`lesson: ${id} (${steps} steps)`, async ({ page }) => {
      await page.goto(`/grade/5/${topic}/learn/${id}`);
      await expect(page.getByTestId('g5-lesson')).toBeVisible();
      for (let step = 1; step < steps; step += 1) {
        await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', String(step));
        await page.getByTestId('g5-lesson-next').click();
      }
      await expect(page.getByTestId('g5-lesson-done')).toBeVisible();
    });
  }

  test('typing a decimal with a comma works on the hard column calculation level', async ({ page }) => {
    test.setTimeout(60_000);
    await page.goto('/grade/5/decimals-add-subtract/g5DecVertical');
    await page.getByTestId('tr-difficulty-hard').click();
    await page.getByTestId('tr-count-5').click();
    await page.getByTestId('tr-start').click();
    for (let question = 1; question <= 5; question += 1) {
      const label = (await page.getByTestId('g5-vertical').getAttribute('aria-label')) ?? '';
      const match = /([\d.]+) ([+−]) ([\d.]+)/.exec(label);
      expect(match, label).not.toBeNull();
      const a = Math.round(Number(match![1]) * 1000);
      const b = Math.round(Number(match![3]) * 1000);
      const result = (match![2] === '+' ? a + b : a - b) / 1000;
      await page.getByTestId('g5-entry').fill(String(result).replace('.', ','));
      await page.getByTestId('g5-entry').press('Enter');
      await expect(page.getByTestId('g5-feedback')).toHaveAttribute('data-outcome', 'correct');
      if (question < 5) await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', String(question + 1), { timeout: 3000 });
    }
    await expect(page.getByTestId('tr-results')).toBeVisible();
  });

  test('percent options draw stacked fractions, never a slash', async ({ page }) => {
    await page.goto('/grade/5/percent/g5PercentCommon?difficulty=intermediate&count=10&start=1');
    for (let i = 0; i < 10; i += 1) {
      await expect(page.getByTestId('g5-question')).toBeVisible();
      const text = (await page.getByTestId('g5-question').innerText()) ?? '';
      expect(text).not.toMatch(/\d\s*\/\s*\d/);
      await page.locator('.g1-option').first().click();
      await page.waitForTimeout(150);
      if (await page.getByTestId('tr-results').isVisible()) break;
      await expect(page.locator('.g1-option').first()).toBeEnabled({ timeout: 4000 });
    }
  });

  test('the Grade 5 screens fit a 390px phone without sideways scrolling and have 44px targets', async ({ page }) => {
    test.setTimeout(300_000);
    await page.setViewportSize({ width: 390, height: 844 });
    for (const { topic, id } of ACTIVITIES) {
      for (const level of ['basic', 'intermediate', 'hard']) {
        await page.goto(`/grade/5/${topic}/${id}?difficulty=${level}&count=5&start=1`);
        await expect(page.getByTestId('g5-question')).toBeVisible();
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        expect(overflow, `${id} ${level}`).toBeLessThanOrEqual(0);
        const targets = page.locator('.g1-option, [data-testid="g5-entry"], [data-testid="g5-entry-submit"]');
        const count = await targets.count();
        for (let i = 0; i < count; i += 1) {
          const box = await targets.nth(i).boundingBox();
          expect(box?.height ?? 0, `${id} ${level} target ${i}`).toBeGreaterThanOrEqual(44);
          expect(box?.width ?? 0, `${id} ${level} target ${i}`).toBeGreaterThanOrEqual(44);
        }
      }
    }
    for (const { topic, id } of LESSONS) {
      await page.goto(`/grade/5/${topic}/learn/${id}`);
      await expect(page.getByTestId('g5-lesson')).toBeVisible();
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow, `lesson ${id}`).toBeLessThanOrEqual(0);
    }
  });
});
