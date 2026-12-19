import { expect, test, type Page } from './fixtures';

// Primary build only: same port derivation as playwright.config.ts (PW_PORT + 20).
const PORT = Number(process.env.PW_PORT ?? 4173);
const PRIMARY_URL = `http://127.0.0.1:${Number(process.env.PW_PRIMARY_PORT ?? PORT + 20)}`;

const TOPICS = {
  'fraction-times-fraction': { id: 'grade6FractionTimesFraction', lesson: 'part-of-a-part', activities: ['g6FfArea', 'g6FfCompute', 'g6FfMixed', 'g6FfCompare', 'g6FfStory'] },
  'fraction-div-fraction': { id: 'grade6FractionDivFraction', lesson: 'how-many-fit', activities: ['g6FdHowMany', 'g6FdCompute', 'g6FdFactors', 'g6FdMixed', 'g6FdStory'] },
  'decimal-divide': { id: 'grade6DecimalDivide', lesson: 'divide-decimals', activities: ['g6DdWhole', 'g6DdByDecimal', 'g6DdFamily', 'g6DdCompare', 'g6DdStory'] },
  'fraction-to-decimal': { id: 'grade6FractionToDecimal', lesson: 'fraction-as-decimal', activities: ['g6FtdDivide', 'g6FtdRemainder', 'g6FtdMatch', 'g6FtdCompare', 'g6FtdStory'] },
  ratio: { id: 'grade6Ratio', lesson: 'what-is-a-ratio', activities: ['g6RaWrite', 'g6RaSimplify', 'g6RaMissing', 'g6RaBatch', 'g6RaMix'] },
  'ratio-split': { id: 'grade6RatioSplit', lesson: 'split-by-a-ratio', activities: ['g6RsParts', 'g6RsSplit', 'g6RsFraction', 'g6RsDifference', 'g6RsStory'] },
  scale: { id: 'grade6Scale', lesson: 'reading-a-scale', activities: ['g6ScConvert', 'g6ScFind', 'g6ScCompare', 'g6ScArea', 'g6ScStory'] },
} as const;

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

test.describe('Grade 6 part B: fraction products and quotients, decimal division, ratio and scale (primary build)', () => {
  test.use({ baseURL: PRIMARY_URL });

  test('the seven topics are in the topic picker and on the grade page', async ({ page }) => {
    await page.goto('/topics');
    await page.getByRole('button', { name: "כיתה ו'", exact: true }).click();
    for (const { id } of Object.values(TOPICS)) await expect(page.getByTestId(`topic-card-${id}`)).toBeVisible();
    await page.goto('/grade/6');
    for (const slug of Object.keys(TOPICS)) await expect(page.locator(`a[href="/grade/6/${slug}"]`)).toBeVisible();
  });

  for (const [slug, topic] of Object.entries(TOPICS)) {
    test(`${slug}: the list shows the lesson and every activity, and the lesson steps through`, async ({ page }) => {
      await page.goto(`/grade/6/${slug}`);
      await expect(page.locator(`a[href="/grade/6/${slug}/learn/${topic.lesson}"]`)).toBeVisible();
      for (const activity of topic.activities) await expect(page.locator(`a[href="/grade/6/${slug}/${activity}"]`)).toBeVisible();
      await page.goto(`/grade/6/${slug}/learn/${topic.lesson}`);
      await expect(page.getByTestId('g5-lesson')).toBeVisible();
      await page.getByTestId('g5-lesson-next').click();
      await page.getByTestId('g5-lesson-next').click();
      await expect(page.getByTestId('g5-lesson-done')).toBeVisible();
    });
  }

  test('a short basic practice of one activity per topic runs to its summary', async ({ page }) => {
    test.setTimeout(300_000);
    for (const [slug, topic] of Object.entries(TOPICS)) {
      await page.goto(`/grade/6/${slug}/${topic.activities[0]}?difficulty=basic&count=5&start=1`);
      for (let question = 1; question <= 5; question += 1) {
        await expect(page.getByTestId('g5-question')).toBeVisible();
        await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', String(question));
        await solveByChoosing(page, question, 5);
      }
      await expect(page.getByTestId('tr-results')).toBeVisible();
    }
  });

  test('a wrong choice shows an explanation, and a wrong typed answer does too (decimal and fraction entries)', async ({ page }) => {
    test.setTimeout(120_000);
    await page.goto('/grade/6/fraction-times-fraction/g6FfCompare?difficulty=basic&count=20&start=1');
    await expect(page.getByTestId('g5-question')).toBeVisible();
    let shown = false;
    for (let question = 1; question <= 8 && !shown; question += 1) {
      await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', String(question));
      await page.locator('.g1-option').first().click();
      const feedback = page.getByTestId('g5-feedback');
      await expect(feedback).toBeVisible();
      if ((await feedback.getAttribute('data-outcome')) === 'wrong') {
        expect(((await feedback.textContent()) ?? '').length).toBeGreaterThan(25);
        shown = true;
      }
    }
    expect(shown).toBe(true);
    await page.goto('/grade/6/decimal-divide/g6DdWhole?difficulty=intermediate&count=5&start=1');
    await page.getByTestId('g5-entry').fill('0.001');
    await page.getByTestId('g5-entry-submit').click();
    const typed = page.getByTestId('g5-feedback');
    await expect(typed).toHaveAttribute('data-outcome', 'wrong');
    expect(((await typed.textContent()) ?? '').length).toBeGreaterThan(25);

    await page.goto('/grade/6/fraction-times-fraction/g6FfCompute?difficulty=intermediate&count=5&start=1');
    await page.getByTestId('g5-entry-num').fill('1');
    await page.getByTestId('g5-entry-den').fill('1000');
    await page.getByTestId('g5-entry-submit').click();
    const fraction = page.getByTestId('g5-feedback');
    await expect(fraction).toHaveAttribute('data-outcome', 'wrong');
    expect(((await fraction.textContent()) ?? '').length).toBeGreaterThan(25);
  });

  test('every activity screen has no page scroll at 1280x720, on the basic and the hard level', async ({ page }) => {
    test.setTimeout(480_000);
    await page.setViewportSize({ width: 1280, height: 720 });
    for (const [slug, topic] of Object.entries(TOPICS)) {
      for (const activity of topic.activities) {
        for (const level of ['basic', 'hard']) {
          await page.goto(`/grade/6/${slug}/${activity}?difficulty=${level}&count=5&start=1`);
          await expect(page.getByTestId('g5-question')).toBeVisible();
          await page.waitForTimeout(250);
          const extra = await page.evaluate(() => (document.scrollingElement?.scrollHeight ?? 0) - window.innerHeight);
          expect(extra, `${activity} ${level}`).toBeLessThanOrEqual(1);
        }
      }
    }
  });

  test('screens fit a 390px phone without sideways scrolling', async ({ page }) => {
    test.setTimeout(480_000);
    await page.setViewportSize({ width: 390, height: 844 });
    for (const slug of Object.keys(TOPICS)) {
      await page.goto(`/grade/6/${slug}`);
      await page.waitForSelector('h1');
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow, slug).toBeLessThanOrEqual(0);
    }
    for (const [slug, topic] of Object.entries(TOPICS)) {
      for (const activity of topic.activities) {
        await page.goto(`/grade/6/${slug}/${activity}?difficulty=hard&count=5&start=1`);
        await expect(page.getByTestId('g5-question')).toBeVisible();
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        expect(overflow, activity).toBeLessThanOrEqual(0);
      }
    }
  });
});
