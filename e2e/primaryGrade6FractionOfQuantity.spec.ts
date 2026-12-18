import { expect, test, type Page } from './fixtures';

// Primary build only: same port derivation as playwright.config.ts (PW_PORT + 20).
const PORT = Number(process.env.PW_PORT ?? 4173);
const PRIMARY_URL = `http://127.0.0.1:${Number(process.env.PW_PRIMARY_PORT ?? PORT + 20)}`;

const TOPICS = {
  'fraction-of-quantity': { id: 'grade6FractionOfQuantity', lesson: 'part-of-quantity', activities: ['g6QpPicture', 'g6QpCompute', 'g6QpMatch', 'g6QpLeft', 'g6QpStory'] },
  'fraction-find-whole': { id: 'grade6FractionFindWhole', lesson: 'find-the-whole', activities: ['g6WhFromPart', 'g6WhCompute', 'g6WhWhich', 'g6WhCheck', 'g6WhStory'] },
  'what-fraction': { id: 'grade6WhatFraction', lesson: 'what-part-is-it', activities: ['g6WfPicture', 'g6WfCount', 'g6WfCompare', 'g6WfStory'] },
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

test.describe('Grade 6 fraction of a quantity (primary build)', () => {
  test.use({ baseURL: PRIMARY_URL });

  test('the three topics are in the topic picker and on the grade page', async ({ page }) => {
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
    test.setTimeout(180_000);
    for (const [slug, activity] of [['fraction-of-quantity', 'g6QpPicture'], ['fraction-find-whole', 'g6WhFromPart'], ['what-fraction', 'g6WfPicture']]) {
      await page.goto(`/grade/6/${slug}/${activity}?difficulty=basic&count=5&start=1`);
      for (let question = 1; question <= 5; question += 1) {
        await expect(page.getByTestId('g5-question')).toBeVisible();
        await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', String(question));
        await solveByChoosing(page, question, 5);
      }
      await expect(page.getByTestId('tr-results')).toBeVisible();
    }
  });

  test('a wrong choice shows an explanation, and a wrong typed answer does too', async ({ page }) => {
    test.setTimeout(90_000);
    await page.goto('/grade/6/fraction-of-quantity/g6QpPicture?difficulty=basic&count=20&start=1');
    await expect(page.getByTestId('g5-question')).toBeVisible();
    const options = page.locator('.g1-option');
    let shown = false;
    for (let i = 0; i < (await options.count()) && !shown; i += 1) {
      await options.nth(i).click();
      const feedback = page.getByTestId('g5-feedback');
      await expect(feedback).toBeVisible();
      if ((await feedback.getAttribute('data-outcome')) === 'wrong') {
        expect(((await feedback.textContent()) ?? '').length).toBeGreaterThan(25);
        shown = true;
      } else {
        // the first pick was right: the next question starts, so stop and use a typed one below
        break;
      }
      await expect(options.first()).toBeEnabled({ timeout: 5000 });
    }
    await page.goto('/grade/6/fraction-of-quantity/g6QpCompute?difficulty=intermediate&count=5&start=1');
    await page.getByTestId('g5-entry').fill('1');
    await page.getByTestId('g5-entry-submit').click();
    const typed = page.getByTestId('g5-feedback');
    await expect(typed).toHaveAttribute('data-outcome', 'wrong');
    expect(((await typed.textContent()) ?? '').length).toBeGreaterThan(25);
  });

  test('every activity screen has no page scroll at 1280x720, on the basic and the hard level', async ({ page }) => {
    test.setTimeout(240_000);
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
    test.setTimeout(240_000);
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
