import { expect, test, type Page } from './fixtures';

// Primary build only: same port derivation as playwright.config.ts (PW_PORT + 20).
const PORT = Number(process.env.PW_PORT ?? 4173);
const PRIMARY_URL = `http://127.0.0.1:${Number(process.env.PW_PRIMARY_PORT ?? PORT + 20)}`;

const ACTIVITIES: Array<{ topic: string; id: string }> = [
  { topic: 'long-division', id: 'g5DivOne' },
  { topic: 'long-division', id: 'g5DivTwo' },
  { topic: 'long-division', id: 'g5DivCheck' },
  { topic: 'multiply-divide-10-100-1000', id: 'g5Mul10' },
  { topic: 'multiply-divide-10-100-1000', id: 'g5Div10' },
  { topic: 'multiply-divide-10-100-1000', id: 'g5MulWhole' },
  { topic: 'multiply-divide-10-100-1000', id: 'g5DivEquiv' },
  { topic: 'order-of-operations', id: 'g5OrderEval' },
  { topic: 'order-of-operations', id: 'g5OrderFirst' },
  { topic: 'order-of-operations', id: 'g5OrderSigns' },
  { topic: 'order-of-operations', id: 'g5OrderParens' },
  { topic: 'primes-factors', id: 'g5PrimeKind' },
  { topic: 'primes-factors', id: 'g5Factorization' },
  { topic: 'primes-factors', id: 'g5FactorSet' },
  { topic: 'primes-factors', id: 'g5FactorCount' },
  { topic: 'average-median', id: 'g5Mean' },
  { topic: 'average-median', id: 'g5Median' },
  { topic: 'average-median', id: 'g5MeanMissing' },
  { topic: 'average-median', id: 'g5MeanPick' },
  { topic: 'big-numbers', id: 'g5BigPlace' },
  { topic: 'big-numbers', id: 'g5BigCompare' },
  { topic: 'big-numbers', id: 'g5BigRound' },
  { topic: 'big-numbers', id: 'g5Estimate' },
  { topic: 'roman-numerals', id: 'g5RomanRead' },
  { topic: 'roman-numerals', id: 'g5RomanWrite' },
  { topic: 'roman-numerals', id: 'g5RomanCalc' },
  { topic: 'roman-numerals', id: 'g5RomanSeq' },
  { topic: 'time-calculations', id: 'g5TimeDuration' },
  { topic: 'time-calculations', id: 'g5TimeAfter' },
  { topic: 'time-calculations', id: 'g5Clock24' },
  { topic: 'decimal-structure', id: 'g5DecBuild' },
  { topic: 'decimal-structure', id: 'g5DecWhich' },
  { topic: 'decimal-structure', id: 'g5DecChange' },
  { topic: 'column-add-subtract', id: 'g5ColAdd' },
  { topic: 'column-add-subtract', id: 'g5ColSub' },
  { topic: 'column-add-subtract', id: 'g5ColMissing' },
  { topic: 'column-multiplication', id: 'g5ColMul' },
  { topic: 'column-multiplication', id: 'g5ColMulPick' },
  { topic: 'column-multiplication', id: 'g5MulSplit' },
  { topic: 'comparison-problems', id: 'g5CmpPairs' },
  { topic: 'comparison-problems', id: 'g5CmpStory' },
  { topic: 'word-problems', id: 'g5WordsReview' },
  { topic: 'word-problems', id: 'g5WordsTwoStep' },
  { topic: 'word-problems', id: 'g5WordsMulti' },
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

test.describe('Grade 5 natural numbers (primary build)', () => {
  test.use({ baseURL: PRIMARY_URL });

  test('Grade 5 lists the thirteen topics', async ({ page }) => {
    await page.goto('/grade/5');
    for (const topic of ['decimal-structure', 'column-add-subtract', 'column-multiplication', 'comparison-problems', 'long-division', 'multiply-divide-10-100-1000', 'order-of-operations', 'primes-factors', 'average-median', 'big-numbers', 'roman-numerals', 'time-calculations', 'word-problems']) {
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

  test('typing the answer works: whole tens and hundreds at the intermediate level', async ({ page }) => {
    test.setTimeout(60_000);
    await page.goto('/grade/5/multiply-divide-10-100-1000/g5MulWhole');
    await page.getByTestId('tr-difficulty-intermediate').click();
    await page.getByTestId('tr-count-5').click();
    await page.getByTestId('tr-start').click();
    for (let question = 1; question <= 5; question += 1) {
      const text = (await page.getByTestId('g5-math').first().innerText()).replace(/,/g, '');
      const [left, right] = text.split('=')[0].split('×').map((part) => Number(part.trim()));
      await page.getByTestId('g5-entry').fill(String(left * right));
      await page.getByTestId('g5-entry').press('Enter');
      await expect(page.getByTestId('g5-feedback')).toHaveAttribute('data-outcome', 'correct');
      if (question < 5) await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', String(question + 1), { timeout: 3000 });
    }
    await expect(page.getByTestId('tr-results')).toBeVisible();
  });

  test('typing the answer works: long division with a typed quotient (intermediate)', async ({ page }) => {
    test.setTimeout(60_000);
    await page.goto('/grade/5/long-division/g5DivOne');
    await page.getByTestId('tr-difficulty-intermediate').click();
    await page.getByTestId('tr-count-5').click();
    await page.getByTestId('tr-start').click();
    for (let question = 1; question <= 5; question += 1) {
      const text = (await page.getByTestId('g5-math').first().innerText()).replace(/,/g, '');
      const [dividend, divisor] = text.split('=')[0].split(':').map((part) => Number(part.trim()));
      const prompt = await page.locator('.g1-prompt').first().innerText();
      const asksRemainder = /^(מה השארית|What is the remainder)/.test(prompt);
      await page.getByTestId('g5-entry').fill(String(asksRemainder ? dividend % divisor : Math.floor(dividend / divisor)));
      await page.getByTestId('g5-entry').press('Enter');
      await expect(page.getByTestId('g5-feedback')).toHaveAttribute('data-outcome', 'correct');
      if (question < 5) await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', String(question + 1), { timeout: 3000 });
    }
    await expect(page.getByTestId('tr-results')).toBeVisible();
  });

  test('the Grade 5 screens fit a 390px phone without sideways scrolling and have 44px targets', async ({ page }) => {
    test.setTimeout(480_000);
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
  });

  // The page has no seed parameter: every load draws a new question, so many loads stand in for many seeds.
  test('no sideways scrolling across many generated questions of the number-heavy activities', async ({ page }) => {
    test.setTimeout(900_000);
    await page.setViewportSize({ width: 390, height: 844 });
    const heavy = ACTIVITIES.filter(({ id }) => /^g5(Dec|Big|ColAdd|ColSub|ColMissing|ColMul|MulSplit|Mul10|Div10|Estimate|Order|Roman|Cmp|Words)/.test(id));
    for (const { topic, id } of heavy) {
      for (const level of ['basic', 'intermediate', 'hard']) {
        for (let attempt = 0; attempt < 15; attempt += 1) {
          await page.goto(`/grade/5/${topic}/${id}?difficulty=${level}&count=5&start=1`);
          await expect(page.getByTestId('g5-question')).toBeVisible();
          const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
          expect(overflow, `${id} ${level} #${attempt}`).toBeLessThanOrEqual(0);
        }
      }
    }
  });
});
