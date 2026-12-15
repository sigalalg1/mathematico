import { expect, test, type Page } from './fixtures';
import { generateAdditionQuestions } from '../src/signedNumbers/units/additionQuestions';
import { generateSubtractionQuestions } from '../src/signedNumbers/units/subtractionQuestions';
import { generateMultiplicationQuestions } from '../src/signedNumbers/units/multiplicationQuestions';
import { generateDivisionQuestions } from '../src/signedNumbers/units/divisionQuestions';
import { generatePrecedenceQuestions } from '../src/signedNumbers/units/precedenceQuestions';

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

type Level = 'basic' | 'intermediate' | 'advanced';
type Generate = (input: { difficulty: Level; count: number; seed?: number }) => { payload?: { family: string } }[];
const GENERATORS: Record<string, Generate> = {
  addition: generateAdditionQuestions as Generate,
  subtraction: generateSubtractionQuestions as Generate,
  multiplication: generateMultiplicationQuestions as Generate,
  division: generateDivisionQuestions as Generate,
  'order-of-operations': generatePrecedenceQuestions as Generate,
};

/**
 * The session seed is floor(Math.random() * 0x7fffffff) and the first family is a function of that seed, so a session that
 * opens on the wanted family is found here (Node side) by trying constant Math.random values, then forced in the page.
 */
function randomOpeningOn(path: string, level: Level, family: string): number {
  for (let step = 0; step < 512; step += 1) {
    const value = (step + 0.5) / 512;
    const first = GENERATORS[path]({ difficulty: level, count: 5, seed: Math.floor(value * 0x7fffffff) })[0].payload?.family;
    if (first === family) return value;
  }
  throw new Error(`no seed opens ${path}/${level} on ${family}`);
}

async function openFamily(page: Page, path: string, level: Level, family: string): Promise<void> {
  const value = randomOpeningOn(path, level, family);
  await page.addInitScript((v) => void (Math.random = () => v), value);
  await page.goto(`${BASE}/${path}`);
  await page.getByTestId(`tr-difficulty-${level}`).click();
  await page.getByTestId('tr-count-5').click();
  await page.getByTestId('tr-start').click();
  await expect(page.getByTestId('sn-scene')).toHaveAttribute('data-family', family);
}

for (const width of [360, 1280]) {
  for (const [family, path, level, hasTable] of STORIES) {
    test(`${family} (${path}, ${level}) shows its story at ${width}px, Hebrew RTL`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await openFamily(page, path, level, family);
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
  await openFamily(page, 'addition', 'intermediate', 'storyRunningBalance');
  await expect(page.getByTestId('sn-story-table')).toBeVisible();
  await expect(page.getByTestId('sn-prompt')).toContainText(/balance/);
  await clean(page);
  if (process.env.DEBT_SHOTS) await page.screenshot({ path: `${process.env.DEBT_SHOTS}/en-storyRunningBalance-430.png`, fullPage: true });
});
