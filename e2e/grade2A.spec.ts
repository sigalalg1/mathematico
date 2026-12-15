import { expect, test, type Page } from './fixtures';

// Primary build only: same port derivation as playwright.config.ts (PW_PORT + 20).
const PORT = Number(process.env.PW_PORT ?? 4173);
const PRIMARY_URL = `http://127.0.0.1:${Number(process.env.PW_PRIMARY_PORT ?? PORT + 20)}`;

const ACTIVITIES: Array<{ topic: string; id: string }> = [
  { topic: 'add-subtract-20', id: 'g2MissingTo20' },
  { topic: 'add-subtract-20', id: 'g2Doubles20' },
  { topic: 'place-value-even-odd', id: 'g2TensOnes' },
  { topic: 'place-value-even-odd', id: 'g2Seq100' },
  { topic: 'place-value-even-odd', id: 'g2Compare100' },
  { topic: 'place-value-even-odd', id: 'g2EvenOdd' },
  { topic: 'place-value-even-odd', id: 'g2ParitySums' },
  { topic: 'add-subtract-100', id: 'g2PlainAdd' },
  { topic: 'add-subtract-100', id: 'g2PlainSub' },
  { topic: 'add-subtract-100', id: 'g2PlainMissing' },
  { topic: 'add-subtract-regroup', id: 'g2RegroupAdd' },
  { topic: 'add-subtract-regroup', id: 'g2RegroupSub' },
  { topic: 'add-subtract-regroup', id: 'g2RegroupMixed' },
  { topic: 'numbers-to-1000', id: 'g2Hundreds' },
  { topic: 'numbers-to-1000', id: 'g2Seq1000' },
  { topic: 'numbers-to-1000', id: 'g2Compare1000' },
  { topic: 'numbers-to-1000', id: 'g2Grouping' },
  { topic: 'vertical-calc', id: 'g2VerticalAdd' },
  { topic: 'vertical-calc', id: 'g2VerticalSub' },
  { topic: 'vertical-calc', id: 'g2VerticalColumns' },
];

const LESSONS: Array<{ topic: string; id: string; steps: number }> = [
  { topic: 'add-subtract-20', id: 'make-ten', steps: 4 },
  { topic: 'place-value-even-odd', id: 'tens-ones', steps: 3 },
  { topic: 'place-value-even-odd', id: 'even-odd', steps: 5 },
  { topic: 'add-subtract-100', id: 'tens-and-ones-apart', steps: 3 },
  { topic: 'add-subtract-regroup', id: 'regroup', steps: 4 },
  { topic: 'numbers-to-1000', id: 'hundreds', steps: 4 },
  { topic: 'vertical-calc', id: 'columns', steps: 5 },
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

test.describe('Grade 2 base arithmetic (primary build)', () => {
  test.use({ baseURL: PRIMARY_URL });

  test('Grade 2 lists the six base-arithmetic topics', async ({ page }) => {
    await page.goto('/start');
    await page.getByRole('link', { name: /כיתה ב/ }).click();
    await expect(page).toHaveURL(/\/grade\/2$/);
    for (const topic of ['add-subtract-20', 'place-value-even-odd', 'add-subtract-100', 'add-subtract-regroup', 'numbers-to-1000', 'vertical-calc']) {
      await expect(page.locator(`a[href="/grade/2/${topic}"]`)).toBeVisible();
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

  for (const { topic, id, steps } of LESSONS) {
    test(`lesson: ${id} (${steps} steps)`, async ({ page }) => {
      await page.goto(`/grade/2/${topic}/learn/${id}`);
      await expect(page.getByTestId('g2-lesson')).toBeVisible();
      for (let step = 1; step < steps; step += 1) {
        await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', String(step));
        await page.getByTestId('g2-lesson-next').click();
      }
      await expect(page.getByTestId('g2-lesson-done')).toBeVisible();
    });
  }

  test('typing the answer works on the hard regrouping level', async ({ page }) => {
    test.setTimeout(60_000);
    await page.goto('/grade/2/add-subtract-regroup/g2RegroupAdd');
    await page.getByTestId('tr-difficulty-hard').click();
    await page.getByTestId('tr-count-5').click();
    await page.getByTestId('tr-start').click();
    for (let question = 1; question <= 5; question += 1) {
      const text = (await page.getByTestId('g2-math').innerText()).replace(/\s+/g, ' ');
      const [, a, b] = text.match(/(\d+) \+ (\d+)/) ?? [];
      await page.getByTestId('g2-entry').fill(String(Number(a) + Number(b)));
      await page.getByTestId('g2-entry').press('Enter');
      await expect(page.getByTestId('g2-feedback')).toHaveAttribute('data-outcome', 'correct');
      if (question < 5) await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', String(question + 1), { timeout: 3000 });
    }
    await expect(page.getByTestId('tr-results')).toBeVisible();
  });

  test('the Grade 2 screens fit a 390px phone without sideways scrolling and have 44px targets', async ({ page }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width: 390, height: 844 });
    for (const { topic, id } of ACTIVITIES) {
      for (const level of ['basic', 'hard']) {
        await page.goto(`/grade/2/${topic}/${id}?difficulty=${level}&count=5&start=1`);
        await expect(page.getByTestId('g2-question')).toBeVisible();
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        expect(overflow, `${id} ${level}`).toBeLessThanOrEqual(0);
        const targets = page.locator('.g1-option, [data-testid="g2-entry"], [data-testid="g2-entry-submit"]');
        const count = await targets.count();
        for (let i = 0; i < count; i += 1) {
          const box = await targets.nth(i).boundingBox();
          expect(box?.height ?? 0, `${id} ${level} target ${i}`).toBeGreaterThanOrEqual(44);
          expect(box?.width ?? 0, `${id} ${level} target ${i}`).toBeGreaterThanOrEqual(44);
        }
      }
    }
    for (const { topic, id } of LESSONS) {
      await page.goto(`/grade/2/${topic}/learn/${id}`);
      await expect(page.getByTestId('g2-lesson')).toBeVisible();
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow, `lesson ${id}`).toBeLessThanOrEqual(0);
    }
  });
});
