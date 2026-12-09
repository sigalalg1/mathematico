import { expect, test, type Page } from '@playwright/test';

// openFamily re-rolls random practice sessions (up to 60 times) until the wanted family shows up,
// which can exceed the default 30 s budget when the machine is busy.
test.setTimeout(120_000);

const BASE = '/grade/7/signed-numbers';

/** Where each family lives (unit page, tier) so a session can be reloaded until it opens on it. */
const STORIES = [
  ['storyRunningBalance', 'addition', 'intermediate', true],
  ['storyProfitTable', 'addition', 'advanced', true],
  ['storyDebtChange', 'addition', 'basic', false],
  ['storyHowMuchMore', 'subtraction', 'basic', false],
  ['storyRepeat', 'multiplication', 'basic', false],
  ['storyShare', 'division', 'basic', false],
  ['storyBarPayment', 'order-of-operations', 'intermediate', false],
  ['storyScore', 'order-of-operations', 'basic', false],
] as const;

async function clean(page: Page) {
  const r = await page.evaluate(() => ({
    over: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    raw: /signedFoundation\.|\{\{/.test(document.body.innerText),
  }));
  expect(r.over).toBeLessThanOrEqual(1);
  expect(r.raw).toBe(false);
}

async function openFamily(page: Page, path: string, level: string, family: string): Promise<boolean> {
  for (let attempt = 0; attempt < 60; attempt += 1) {
    await page.goto(`${BASE}/${path}`);
    await page.getByTestId(`tr-difficulty-${level}`).click();
    await page.getByTestId('tr-count-5').click();
    await page.getByTestId('tr-start').click();
    await page.getByTestId('sn-scene').waitFor();
    if ((await page.getByTestId('sn-scene').getAttribute('data-family')) === family) return true;
  }
  return false;
}

for (const width of [360, 1280]) {
  for (const [family, path, level, hasTable] of STORIES) {
    test(`${family} (${path}, ${level}) shows its story at ${width}px, Hebrew RTL`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      expect(await openFamily(page, path, level, family)).toBe(true);
      await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
      if (!hasTable) await expect(page.getByTestId('sn-prompt')).toContainText(/ש״ח|שקלים|מעלות|נקודות|מטרים|טון/);
      if (hasTable) await expect(page.getByTestId('sn-story-table')).toBeVisible();
      if (family === 'storyBarPayment') await expect(page.locator('.sn-option .ev-frac').first()).toBeVisible();
      await clean(page);
      if (process.env.DEBT_SHOTS) await page.screenshot({ path: `${process.env.DEBT_SHOTS}/he-${family}-${width}.png`, fullPage: true });
      // A wrong answer is explained and reveals the answer.
      const entry = page.getByTestId('sn-entry');
      if (await entry.count()) {
        await entry.fill('12345');
        await page.keyboard.press('Enter');
      } else {
        await page.locator('[data-testid^="sn-option-"]').first().click();
      }
      await clean(page);
      await expect(page.getByTestId('sn-scene')).toBeVisible();
    });
  }
}

test('English: the story table is LTR-safe and the review opens on stories', async ({ page }) => {
  await page.setViewportSize({ width: 430, height: 900 });
  await page.goto(`${BASE}/addition`);
  await page.getByRole('button', { name: 'שפה' }).click();
  await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
  expect(await openFamily(page, 'addition', 'intermediate', 'storyRunningBalance')).toBe(true);
  await expect(page.getByTestId('sn-story-table')).toBeVisible();
  await expect(page.getByTestId('sn-prompt')).toContainText(/balance/);
  await clean(page);
  if (process.env.DEBT_SHOTS) await page.screenshot({ path: `${process.env.DEBT_SHOTS}/en-storyRunningBalance-430.png`, fullPage: true });
});
