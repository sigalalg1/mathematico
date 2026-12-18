import { expect, test, type Page } from './fixtures';

// Primary build only: same port derivation as playwright.config.ts (PW_PORT + 20).
const PORT = Number(process.env.PW_PORT ?? 4173);
const PRIMARY_URL = `http://127.0.0.1:${Number(process.env.PW_PRIMARY_PORT ?? PORT + 20)}`;

const TOPICS = ['fraction-quotient', 'fraction-times-whole', 'percent-of-quantity', 'what-percent', 'percent-problems'];
const PERCENT_TOPICS = ['percent-of-quantity', 'what-percent', 'percent-problems'];
const ACTIVITY = '/grade/6/fraction-quotient/g6QuotShare';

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
      await expect(page.locator('.g1-option').first()).toBeEnabled({ timeout: 5000 });
    }
  }
  throw new Error('no option was accepted');
}

test.describe('Grade 6 (primary build)', () => {
  test.use({ baseURL: PRIMARY_URL });

  test('the grade pill appears in the topic picker and its topics are listed', async ({ page }) => {
    await page.goto('/topics');
    const pill = page.getByRole('button', { name: "כיתה ו'", exact: true });
    await expect(pill).toBeEnabled();
    await pill.click();
    await expect(pill).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByTestId('topic-card-grade6FractionQuotient')).toBeVisible();
    await expect(page.getByTestId('topic-card-grade6FractionTimesWhole')).toBeVisible();
    for (const id of ['grade6PercentOfQuantity', 'grade6WhatPercent', 'grade6PercentProblems']) await expect(page.getByTestId(`topic-card-${id}`)).toBeVisible();
  });

  test('the grade page lists every topic', async ({ page }) => {
    await page.goto('/grade/6');
    for (const topic of TOPICS) await expect(page.locator(`a[href="/grade/6/${topic}"]`)).toBeVisible();
  });

  test('a short practice of one activity runs to its summary', async ({ page }) => {
    test.setTimeout(90_000);
    await page.goto(ACTIVITY);
    await page.getByTestId('tr-count-5').click();
    await page.getByTestId('tr-start').click();
    for (let question = 1; question <= 5; question += 1) {
      await expect(page.getByTestId('g5-question')).toBeVisible();
      await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', String(question));
      await solveByChoosing(page, question, 5);
    }
    await expect(page.getByTestId('tr-results')).toBeVisible();
  });

  test('the lesson steps through to its end', async ({ page }) => {
    await page.goto('/grade/6/fraction-times-whole/learn/fraction-times-whole');
    await expect(page.getByTestId('g5-lesson')).toBeVisible();
    await page.getByTestId('g5-lesson-next').click();
    await page.getByTestId('g5-lesson-next').click();
    await expect(page.getByTestId('g5-lesson-done')).toBeVisible();
  });

  test('screens fit a 390px phone without sideways scrolling', async ({ page }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width: 390, height: 844 });
    for (const path of ['/topics', '/grade/6', ...TOPICS.map((topic) => `/grade/6/${topic}`)]) {
      await page.goto(path);
      await page.waitForSelector('h1');
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow, path).toBeLessThanOrEqual(0);
    }
    for (const id of ['g6QuotShare', 'g6QuotMixed']) {
      for (const level of ['basic', 'hard']) {
        await page.goto(`/grade/6/fraction-quotient/${id}?difficulty=${level}&count=5&start=1`);
        await expect(page.getByTestId('g5-question')).toBeVisible();
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        expect(overflow, `${id} ${level}`).toBeLessThanOrEqual(0);
      }
    }
  });

  test('the activity screen has no page scroll at 1280x720', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto(`${ACTIVITY}?difficulty=basic&count=5&start=1`);
    await expect(page.getByTestId('g5-question')).toBeVisible();
    await page.waitForTimeout(400);
    const extra = await page.evaluate(() => (document.scrollingElement?.scrollHeight ?? 0) - window.innerHeight);
    expect(extra).toBeLessThanOrEqual(1);
  });

  test('the percent topics list their activities and lessons', async ({ page }) => {
    const expected: Record<string, string[]> = {
      'percent-of-quantity': ['g6PcPicture', 'g6PcCompute', 'g6PcShortcut', 'g6PcTable', 'g6PcStory'],
      'what-percent': ['g6WpPart', 'g6WpFraction', 'g6WpCompare', 'g6WpStory'],
      'percent-problems': ['g6PpDiscount', 'g6PpIncrease', 'g6PpFinal', 'g6PpBefore', 'g6PpCompare'],
    };
    for (const [topic, ids] of Object.entries(expected)) {
      await page.goto(`/grade/6/${topic}`);
      for (const id of ids) await expect(page.locator(`a[href="/grade/6/${topic}/${id}"]`)).toBeVisible();
      await expect(page.locator(`a[href^="/grade/6/${topic}/learn/"]`)).toBeVisible();
    }
  });

  test('a short percent practice by choosing runs to its summary', async ({ page }) => {
    test.setTimeout(90_000);
    await page.goto('/grade/6/percent-of-quantity/g6PcCompute');
    await page.getByTestId('tr-count-5').click();
    await page.getByTestId('tr-start').click();
    for (let question = 1; question <= 5; question += 1) {
      await expect(page.getByTestId('g5-question')).toBeVisible();
      await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', String(question));
      await solveByChoosing(page, question, 5);
    }
    await expect(page.getByTestId('tr-results')).toBeVisible();
  });

  test('a wrong typed percent answer shows an explanation and can be retried', async ({ page }) => {
    await page.goto('/grade/6/what-percent/g6WpPart?difficulty=intermediate&count=5&start=1');
    await expect(page.getByTestId('g5-question')).toHaveAttribute('data-response', 'entry');
    await page.getByTestId('g5-entry').fill('0');
    await page.getByTestId('g5-entry-submit').click();
    const feedback = page.getByTestId('g5-feedback');
    await expect(feedback).toHaveAttribute('data-outcome', 'wrong');
    await expect(feedback).toContainText('%');
  });

  test('each percent lesson steps through to its end', async ({ page }) => {
    for (const [topic, lesson] of [['percent-of-quantity', 'percent-of-quantity'], ['what-percent', 'what-percent'], ['percent-problems', 'discount-and-increase']]) {
      await page.goto(`/grade/6/${topic}/learn/${lesson}`);
      await expect(page.getByTestId('g5-lesson')).toBeVisible();
      await page.getByTestId('g5-lesson-next').click();
      await page.getByTestId('g5-lesson-next').click();
      await expect(page.getByTestId('g5-lesson-done')).toBeVisible();
    }
  });

  test('percent screens have no page scroll at 1280x720, also with the explanation showing', async ({ page }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width: 1280, height: 720 });
    const cases = [
      ['percent-of-quantity', 'g6PcPicture', 'hard'],
      ['percent-of-quantity', 'g6PcShortcut', 'hard'],
      ['what-percent', 'g6WpFraction', 'hard'],
      ['what-percent', 'g6WpCompare', 'hard'],
      ['percent-problems', 'g6PpFinal', 'hard'],
      ['percent-problems', 'g6PpCompare', 'intermediate'],
    ];
    for (const [topic, id, level] of cases) {
      await page.goto(`/grade/6/${topic}/${id}?difficulty=${level}&count=5&start=1`);
      await expect(page.getByTestId('g5-question')).toBeVisible();
      await page.waitForTimeout(300);
      const before = await page.evaluate(() => (document.scrollingElement?.scrollHeight ?? 0) - window.innerHeight);
      expect(before, `${id} ${level}`).toBeLessThanOrEqual(1);
      const entry = page.getByTestId('g5-entry');
      if (await entry.count()) {
        await entry.fill('0');
        await page.getByTestId('g5-entry-submit').click();
      } else {
        const options = page.locator('.g1-option');
        for (let i = 0; i < (await options.count()); i += 1) {
          await options.nth(i).click();
          if (await page.locator('[data-outcome="wrong"]').count()) break;
          await page.waitForTimeout(1000);
        }
      }
      await expect(page.getByTestId('g5-feedback')).toHaveAttribute('data-outcome', 'wrong');
      const after = await page.evaluate(() => (document.scrollingElement?.scrollHeight ?? 0) - window.innerHeight);
      expect(after, `${id} ${level} with explanation`).toBeLessThanOrEqual(1);
    }
  });

  test('percent screens fit a 390px phone without sideways scrolling', async ({ page }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width: 390, height: 844 });
    for (const topic of PERCENT_TOPICS) {
      await page.goto(`/grade/6/${topic}`);
      await page.waitForSelector('h1');
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), topic).toBeLessThanOrEqual(0);
    }
    for (const [topic, id] of [['percent-of-quantity', 'g6PcShortcut'], ['what-percent', 'g6WpCompare'], ['percent-problems', 'g6PpFinal'], ['percent-problems', 'g6PpCompare']]) {
      for (const level of ['basic', 'hard']) {
        await page.goto(`/grade/6/${topic}/${id}?difficulty=${level}&count=5&start=1`);
        await expect(page.getByTestId('g5-question')).toBeVisible();
        expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), `${id} ${level}`).toBeLessThanOrEqual(0);
      }
    }
  });
});
