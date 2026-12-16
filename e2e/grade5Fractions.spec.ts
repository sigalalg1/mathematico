import { expect, test, type Page } from './fixtures';

// Primary build only: same port derivation as playwright.config.ts (PW_PORT + 20).
const PORT = Number(process.env.PW_PORT ?? 4173);
const PRIMARY_URL = `http://127.0.0.1:${Number(process.env.PW_PRIMARY_PORT ?? PORT + 20)}`;

const ACTIVITIES: Array<{ topic: string; id: string }> = [
  { topic: 'equal-fractions', id: 'g5EqualPicture' },
  { topic: 'equal-fractions', id: 'g5Expand' },
  { topic: 'equal-fractions', id: 'g5Reduce' },
  { topic: 'equal-fractions', id: 'g5ExpandReduce' },
  { topic: 'common-denominator', id: 'g5CommonDenominator' },
  { topic: 'common-denominator', id: 'g5CompareFractions' },
  { topic: 'common-denominator', id: 'g5OrderFractions' },
  { topic: 'add-subtract-fractions', id: 'g5AddSubFractions' },
  { topic: 'add-subtract-fractions', id: 'g5FractionGap' },
  { topic: 'add-subtract-fractions', id: 'g5MixedAddSub' },
  { topic: 'fraction-word-problems', id: 'g5WordsParts' },
  { topic: 'fraction-word-problems', id: 'g5WordsWeights' },
  { topic: 'fraction-word-problems', id: 'g5WordsQuantity' },
  { topic: 'fractions-review', id: 'g5MixedNumbers' },
  { topic: 'fractions-review', id: 'g5SameDenominator' },
  { topic: 'fractions-review', id: 'g5FractionOfQuantity' },
  { topic: 'fractions-review', id: 'g5FractionQuotient' },
];

const LESSONS: Array<{ topic: string; id: string; steps: number }> = [
  { topic: 'equal-fractions', id: 'expand-and-reduce', steps: 4 },
  { topic: 'common-denominator', id: 'common-denominator', steps: 3 },
  { topic: 'add-subtract-fractions', id: 'add-different-denominators', steps: 4 },
  { topic: 'fraction-word-problems', id: 'solve-a-story', steps: 3 },
  { topic: 'fractions-review', id: 'mixed-and-improper', steps: 3 },
];

interface Value {
  n: number;
  d: number;
}

/** Fractions drawn in the math line, read from the stacked-fraction labels ("3/4" or "2 3/4"), plus the operator. */
async function readMath(page: Page): Promise<{ values: Value[]; text: string }> {
  const labels = await page.getByTestId('g5-math').getByTestId('g5-frac').evaluateAll((nodes) => nodes.map((node) => node.getAttribute('aria-label') ?? ''));
  const text = (await page.getByTestId('g5-math').textContent()) ?? '';
  const values = labels.map((label) => {
    const [whole, rest] = label.includes(' ') ? label.split(' ') : ['0', label];
    const [n, d] = rest.split('/').map(Number);
    return { n: Number(whole) * d + n, d };
  });
  return { values, text };
}

async function fillFraction(page: Page, n: number, d: number) {
  await page.getByTestId('g5-entry-num').fill(String(n));
  await page.getByTestId('g5-entry-den').fill(String(d));
  await page.getByTestId('g5-entry-submit').click();
}

/** Answers one typed question (fraction or mixed number) of the activities that always ask for typing at the basic level. */
async function solveTyped(page: Page, activity: string) {
  if (activity === 'g5FractionQuotient') {
    // "k pizzas shared among m children" -> k/m
    const prompt = (await page.locator('.g5-prompt').textContent()) ?? '';
    const [k, m] = (prompt.match(/\d+/g) ?? []).map(Number);
    return fillFraction(page, k, m);
  }
  const { values, text } = await readMath(page);
  if (activity === 'g5MixedAddSub') {
    const [a, b] = values;
    const d = a.d * b.d;
    const n = text.includes('+') ? a.n * b.d + b.n * a.d : a.n * b.d - b.n * a.d;
    return fillFraction(page, n, d);
  }
  // g5MixedNumbers: write an improper fraction as a mixed number
  const [a] = values;
  await page.getByTestId('g5-entry-whole').fill(String(Math.floor(a.n / a.d)));
  return fillFraction(page, a.n % a.d, a.d);
}

/** Tries each option in turn: a wrong pick returns to the same question for a retry, a right one moves on. */
async function solveByChoosing(page: Page, question: number, total: number) {
  const options = page.locator('.g1-option');
  const count = await options.count();
  for (let i = 0; i < count; i += 1) {
    await options.nth(i).click();
    try {
      if (question < total) {
        await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', String(question + 1), { timeout: 3000 });
      } else {
        await expect(page.getByTestId('tr-results')).toBeVisible({ timeout: 3000 });
      }
      return;
    } catch {
      // Wrong pick: the engine shows a hint, then unlocks the same question.
      await expect(page.locator('.g1-option').first()).toBeEnabled({ timeout: 5000 });
    }
  }
  throw new Error('no option was accepted');
}

test.describe('Grade 5 fractions (primary build)', () => {
  test.use({ baseURL: PRIMARY_URL });

  test('Grade 5 lists the five fractions topics', async ({ page }) => {
    await page.goto('/grade/5');
    for (const topic of ['equal-fractions', 'common-denominator', 'add-subtract-fractions', 'fraction-word-problems', 'fractions-review']) {
      await expect(page.locator(`a[href="/grade/5/${topic}"]`)).toBeVisible();
    }
  });

  for (const { topic, id } of ACTIVITIES) {
    test(`full practice: ${id}`, async ({ page }) => {
      test.setTimeout(150_000);
      await page.goto(`/grade/5/${topic}/${id}`);
      await page.getByTestId('tr-count-5').click();
      await page.getByTestId('tr-start').click();
      for (let question = 1; question <= 5; question += 1) {
        await expect(page.getByTestId('g5-question')).toBeVisible();
        await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', String(question));
        const response = await page.getByTestId('g5-question').getAttribute('data-response');
        if (response === 'choice') await solveByChoosing(page, question, 5);
        else {
          await solveTyped(page, id);
          await expect(page.getByTestId('g5-feedback')).toHaveAttribute('data-outcome', 'correct');
          if (question < 5) await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', String(question + 1), { timeout: 3000 });
        }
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

  test('typing a fraction works on the hard add/subtract level, in an unreduced form', async ({ page }) => {
    test.setTimeout(60_000);
    await page.goto('/grade/5/add-subtract-fractions/g5AddSubFractions');
    await page.getByTestId('tr-difficulty-hard').click();
    await page.getByTestId('tr-count-5').click();
    await page.getByTestId('tr-start').click();
    for (let question = 1; question <= 5; question += 1) {
      const { values, text } = await readMath(page);
      const [a, b] = values;
      const n = text.includes('+') ? a.n * b.d + b.n * a.d : a.n * b.d - b.n * a.d;
      await fillFraction(page, n, a.d * b.d);
      await expect(page.getByTestId('g5-feedback')).toHaveAttribute('data-outcome', 'correct');
      if (question < 5) await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', String(question + 1), { timeout: 3000 });
    }
    await expect(page.getByTestId('tr-results')).toBeVisible();
  });

  test('the Grade 5 screens fit a 390px phone without sideways scrolling and have 44px targets, and show no slash fractions', async ({ page }) => {
    test.setTimeout(420_000);
    await page.setViewportSize({ width: 390, height: 844 });
    for (const { topic, id } of ACTIVITIES) {
      for (const level of ['basic', 'intermediate', 'hard']) {
        await page.goto(`/grade/5/${topic}/${id}?difficulty=${level}&count=5&start=1`);
        await expect(page.getByTestId('g5-question')).toBeVisible();
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        expect(overflow, `${id} ${level}`).toBeLessThanOrEqual(0);
        const targets = page.locator('.g1-option, [data-testid="g5-entry"], [data-testid="g5-entry-submit"], .g5-entry-part');
        const count = await targets.count();
        for (let i = 0; i < count; i += 1) {
          const box = await targets.nth(i).boundingBox();
          expect(box?.height ?? 0, `${id} ${level} target ${i}`).toBeGreaterThanOrEqual(44);
          expect(box?.width ?? 0, `${id} ${level} target ${i}`).toBeGreaterThanOrEqual(44);
        }
        // a fraction is always stacked: no "n/d" in the visible text of the question
        const visible = (await page.getByTestId('g5-question').innerText()).replace(/\s+/g, ' ');
        expect(visible, `${id} ${level}`).not.toMatch(/\d\s?\/\s?\d/);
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
