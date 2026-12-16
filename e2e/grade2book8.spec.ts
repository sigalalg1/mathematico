import { expect, test, type Page } from './fixtures';

// Primary build only: same port derivation as playwright.config.ts (PW_PORT + 20).
const PORT = Number(process.env.PW_PORT ?? 4173);
const PRIMARY_URL = `http://127.0.0.1:${Number(process.env.PW_PRIMARY_PORT ?? PORT + 20)}`;
// Optional: when set, a screenshot of every new screen is written there.
const SHOTS = process.env.G2B8_SHOTS;

const MULT = '/grade/2/book8-mult';
const NUMBERS = '/grade/2/book8-numbers';
const OPS = '/grade/2/book8-ops';

const ACTIVITIES: Array<{ topic: string; id: string }> = [
  ...['b8Terms', 'b8Template', 'b8Table', 'b8CompareMD', 'b8ZeroOne', 'b8Possible', 'b8FactMatch'].map((id) => ({ topic: MULT, id })),
  ...['b8DigitPuzzle', 'b8DigitCompare', 'b8NumberWords', 'b8NumberLine', 'b8Sequence', 'b8Board', 'b8Riddle'].map((id) => ({ topic: NUMBERS, id })),
  ...['b8CompareAS', 'b8AddSubZero', 'b8ThreeTerms', 'b8MissingDigit', 'b8AddTable', 'b8Inequality', 'b8Shapes', 'b8Chain', 'b8Story', 'b8Inverse', 'b8Pyramid'].map((id) => ({ topic: OPS, id })),
];

/** Tries each option in turn: a wrong pick returns to the same question for a retry, a right one moves on. */
async function solveByChoosing(page: Page, question: number, total: number) {
  const options = page.locator('.g2b-option');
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
      await expect(page.locator('.g2b-option').first()).toBeEnabled({ timeout: 4000 });
    }
  }
  throw new Error('no option was accepted');
}

async function shot(page: Page, name: string) {
  if (!SHOTS) return;
  await page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true });
}

test.describe('Grade 2 book 8 activities (primary build)', () => {
  test.use({ baseURL: PRIMARY_URL, viewport: { width: 1280, height: 800 } });

  test('Grade 2 lists the three topics and each topic page lists its activities', async ({ page }) => {
    await page.goto('/grade/2');
    for (const topic of [MULT, NUMBERS, OPS]) await expect(page.locator(`a[href="${topic}"]`)).toBeVisible();
    for (const { topic, id } of ACTIVITIES) {
      await page.goto(topic);
      await expect(page.locator(`a[href="${topic}/${id}"]`)).toBeVisible();
    }
  });

  for (const { topic, id } of ACTIVITIES) {
    test(`full practice: ${id}`, async ({ page }) => {
      test.setTimeout(120_000);
      await page.goto(`${topic}/${id}`);
      await page.getByTestId('tr-count-5').click();
      await page.getByTestId('tr-start').click();
      for (let question = 1; question <= 5; question += 1) {
        await expect(page.getByTestId('b8-question')).toBeVisible();
        await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', String(question));
        if (question === 1) await shot(page, `${id}-basic-desktop`);
        await solveByChoosing(page, question, 5);
      }
      await expect(page.getByTestId('tr-results')).toBeVisible();
    });
  }

  test('typing a number works on the hard level of the arrow chain', async ({ page }) => {
    test.setTimeout(60_000);
    await page.goto(`${OPS}/b8Pyramid`);
    await page.getByTestId('tr-difficulty-hard').click();
    await page.getByTestId('tr-count-5').click();
    await page.getByTestId('tr-start').click();
    await expect(page.getByTestId('b8-entry')).toBeVisible();
    // Any wrong number gives a hint that does not show the answer; the question stays.
    await page.getByTestId('b8-entry').fill('0');
    await page.getByTestId('b8-entry').press('Enter');
    await expect(page.getByTestId('b8-feedback')).toHaveAttribute('data-outcome', 'wrong');
  });

  test('every screen fits a 390px phone, with answer targets of at least 44px', async ({ page }) => {
    test.setTimeout(300_000);
    await page.setViewportSize({ width: 390, height: 844 });
    for (const { topic, id } of ACTIVITIES) {
      for (const level of ['basic', 'intermediate', 'hard']) {
        await page.goto(`${topic}/${id}?difficulty=${level}&count=5&start=1`);
        await expect(page.getByTestId('b8-question')).toBeVisible();
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        expect(overflow, `${id} ${level}`).toBeLessThanOrEqual(0);
        const targets = page.locator('.g2b-option, .g2b-entry-input, .g2b-entry-submit');
        const count = await targets.count();
        expect(count, `${id} ${level}`).toBeGreaterThan(0);
        for (let i = 0; i < count; i += 1) {
          const box = await targets.nth(i).boundingBox();
          expect(box!.height, `${id} ${level} target ${i}`).toBeGreaterThanOrEqual(44);
          expect(box!.width, `${id} ${level} target ${i}`).toBeGreaterThanOrEqual(44);
        }
        await shot(page, `${id}-${level}-phone`);
      }
    }
    for (const topic of [MULT, NUMBERS, OPS]) {
      await page.goto(topic);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow, topic).toBeLessThanOrEqual(0);
    }
  });
});
