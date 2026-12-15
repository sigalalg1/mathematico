import { expect, test, type Page } from './fixtures';

// Primary build only: same port derivation as playwright.config.ts (PW_PORT + 20).
const PORT = Number(process.env.PW_PORT ?? 4173);
const PRIMARY_URL = `http://127.0.0.1:${Number(process.env.PW_PRIMARY_PORT ?? PORT + 20)}`;

const ACTIVITIES: Array<{ topic: string; id: string }> = [
  { topic: 'numbers-to-1000', id: 'g3Place1000' },
  { topic: 'numbers-to-1000', id: 'g3Seq1000' },
  { topic: 'numbers-to-1000', id: 'g3Compare1000' },
  { topic: 'numbers-to-1000', id: 'g3Round1000' },
  { topic: 'numbers-to-1000', id: 'g3Line1000' },
  { topic: 'add-subtract-1000', id: 'g3Add1000' },
  { topic: 'add-subtract-1000', id: 'g3Sub1000' },
  { topic: 'add-subtract-1000', id: 'g3Mental1000' },
  { topic: 'add-subtract-1000', id: 'g3Columns1000' },
  { topic: 'numbers-to-10000', id: 'g3Place10000' },
  { topic: 'numbers-to-10000', id: 'g3Seq10000' },
  { topic: 'numbers-to-10000', id: 'g3Compare10000' },
  { topic: 'numbers-to-10000', id: 'g3Round10000' },
  { topic: 'numbers-to-10000', id: 'g3Line10000' },
  { topic: 'add-subtract-10000', id: 'g3Add10000' },
  { topic: 'add-subtract-10000', id: 'g3Sub10000' },
  { topic: 'add-subtract-10000', id: 'g3Mental10000' },
  { topic: 'add-subtract-10000', id: 'g3Columns10000' },
  { topic: 'multiply-divide-10-100-1000', id: 'g3Mul10' },
  { topic: 'multiply-divide-10-100-1000', id: 'g3Div10' },
  { topic: 'multiply-divide-10-100-1000', id: 'g3WholeTens' },
  { topic: 'number-sense', id: 'g3Relations' },
  { topic: 'number-sense', id: 'g3Strategy' },
  { topic: 'number-sense', id: 'g3Estimate' },
];

const LESSONS: Array<{ topic: string; id: string; steps: number }> = [
  { topic: 'numbers-to-1000', id: 'hundreds-tens-ones', steps: 4 },
  { topic: 'numbers-to-1000', id: 'rounding', steps: 3 },
  { topic: 'add-subtract-1000', id: 'three-digits', steps: 4 },
  { topic: 'add-subtract-1000', id: 'borrow-zero', steps: 4 },
  { topic: 'numbers-to-10000', id: 'thousands', steps: 3 },
  { topic: 'numbers-to-10000', id: 'line-and-rounding', steps: 3 },
  { topic: 'add-subtract-10000', id: 'four-digits', steps: 4 },
  { topic: 'multiply-divide-10-100-1000', id: 'shift', steps: 4 },
  { topic: 'number-sense', id: 'relations', steps: 3 },
  { topic: 'number-sense', id: 'round-numbers', steps: 3 },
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

test.describe('Grade 3 place value and add/subtract (primary build)', () => {
  test.use({ baseURL: PRIMARY_URL });

  test('Grade 3 lists the six topics', async ({ page }) => {
    await page.goto('/grade/3');
    for (const topic of ['numbers-to-1000', 'add-subtract-1000', 'numbers-to-10000', 'add-subtract-10000', 'multiply-divide-10-100-1000', 'number-sense']) {
      await expect(page.locator(`a[href="/grade/3/${topic}"]`)).toBeVisible();
    }
  });

  for (const { topic, id } of ACTIVITIES) {
    test(`full practice: ${id}`, async ({ page }) => {
      test.setTimeout(120_000);
      await page.goto(`/grade/3/${topic}/${id}`);
      await page.getByTestId('tr-count-5').click();
      await page.getByTestId('tr-start').click();
      for (let question = 1; question <= 5; question += 1) {
        await expect(page.getByTestId('g3-question')).toBeVisible();
        await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', String(question));
        await solveByChoosing(page, question, 5);
      }
      await expect(page.getByTestId('tr-results')).toBeVisible();
    });
  }

  for (const { topic, id, steps } of LESSONS) {
    test(`lesson: ${id} (${steps} steps)`, async ({ page }) => {
      await page.goto(`/grade/3/${topic}/learn/${id}`);
      await expect(page.getByTestId('g3-lesson')).toBeVisible();
      for (let step = 1; step < steps; step += 1) {
        await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', String(step));
        await page.getByTestId('g3-lesson-next').click();
      }
      await expect(page.getByTestId('g3-lesson-done')).toBeVisible();
    });
  }

  test('typing the answer works on the hard four-digit addition level', async ({ page }) => {
    test.setTimeout(60_000);
    await page.goto('/grade/3/add-subtract-10000/g3Add10000');
    await page.getByTestId('tr-difficulty-hard').click();
    await page.getByTestId('tr-count-5').click();
    await page.getByTestId('tr-start').click();
    for (let question = 1; question <= 5; question += 1) {
      const cells = await page.locator('[data-testid="g2-vertical"] .g2-vdigit').allInnerTexts();
      const half = cells.length / 2;
      const top = Number(cells.slice(0, half).join(''));
      const bottom = Number(cells.slice(half).join(''));
      await page.getByTestId('g3-entry').fill(String(top + bottom));
      await page.getByTestId('g3-entry').press('Enter');
      await expect(page.getByTestId('g3-feedback')).toHaveAttribute('data-outcome', 'correct');
      if (question < 5) await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', String(question + 1), { timeout: 3000 });
    }
    await expect(page.getByTestId('tr-results')).toBeVisible();
  });

  test('the Grade 3 screens fit a 390px phone without sideways scrolling and have 44px targets', async ({ page }) => {
    test.setTimeout(240_000);
    await page.setViewportSize({ width: 390, height: 844 });
    for (const { topic, id } of ACTIVITIES) {
      for (const level of ['basic', 'intermediate', 'hard']) {
        await page.goto(`/grade/3/${topic}/${id}?difficulty=${level}&count=5&start=1`);
        await expect(page.getByTestId('g3-question')).toBeVisible();
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        expect(overflow, `${id} ${level}`).toBeLessThanOrEqual(0);
        const targets = page.locator('.g1-option, [data-testid="g3-entry"], [data-testid="g3-entry-submit"]');
        const count = await targets.count();
        for (let i = 0; i < count; i += 1) {
          const box = await targets.nth(i).boundingBox();
          expect(box?.height ?? 0, `${id} ${level} target ${i}`).toBeGreaterThanOrEqual(44);
          expect(box?.width ?? 0, `${id} ${level} target ${i}`).toBeGreaterThanOrEqual(44);
        }
      }
    }
    for (const { topic, id } of LESSONS) {
      await page.goto(`/grade/3/${topic}/learn/${id}`);
      await expect(page.getByTestId('g3-lesson')).toBeVisible();
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow, `lesson ${id}`).toBeLessThanOrEqual(0);
    }
  });
});
