import { expect, test } from './fixtures';
import { seededSession, type Grade1UnitConfig } from '../src/grade1/a04a07/common';
import { NUMBERS_TO_20_CONFIG } from '../src/grade1/a04a07/numbersTo20';
import { ADD_SUB_TO_20_CONFIG } from '../src/grade1/a04a07/addSubTo20';
import { FIRST_COMPOUND_CONFIG } from '../src/grade1/a04a07/firstCompound';
import { WORD_PROBLEMS_CONFIG } from '../src/grade1/a04a07/wordProblems';

// Same derivation as playwright.config.ts: the primary band is its own build on its own port.
const PORT = Number(process.env.PW_PORT ?? 4173);
const PRIMARY_URL = `http://127.0.0.1:${Number(process.env.PW_PRIMARY_PORT ?? PORT + 20)}`;
const PINNED_SEED = Math.floor(0.5 * 0xffffffff);

const UNITS: [string, string, Grade1UnitConfig, string][] = [
  ['A04 numbers to 20', '/grade/1/numbers-to-20', NUMBERS_TO_20_CONFIG, 'basic'],
  ['A05 add and subtract to 20', '/grade/1/add-subtract-to-20/practice', ADD_SUB_TO_20_CONFIG, 'basic'],
  ['A06 first compound exercises', '/grade/1/first-compound', FIRST_COMPOUND_CONFIG, 'basic'],
  ['A07 word problems', '/grade/1/word-problems', WORD_PROBLEMS_CONFIG, 'basic'],
];

test.describe('Grade 1 A04-A07 (primary app)', () => {
  test.use({ baseURL: PRIMARY_URL });

  test('Grade 1 is listed on the start screen with its four topics', async ({ page }) => {
    await page.goto('/start');
    await page.getByRole('link', { name: /כיתה א/ }).click();
    await expect(page).toHaveURL(/\/grade\/1$/);
    for (const href of ['/grade/1/numbers-to-20', '/grade/1/add-subtract-to-20', '/grade/1/first-compound', '/grade/1/word-problems']) {
      await expect(page.locator(`a[href="${href}"]`)).toBeVisible();
    }
  });

  for (const [name, route, config, level] of UNITS) {
    test(`${name}: a full practice reaches the results screen`, async ({ page }) => {
      // A pinned Math.random fixes the session seed, so the expected answers come from the engine itself.
      await page.addInitScript(() => {
        Math.random = () => 0.5;
      });
      await page.goto(route);
      await page.getByTestId('tr-count-5').click();
      await page.getByTestId('tr-start').click();
      for (const q of seededSession(config, level, 5, PINNED_SEED)) {
        await expect(page.getByTestId('g1-question')).toBeVisible();
        const options = page.locator('.g1-option');
        await expect(options).toHaveCount(q.options.length);
        // Touch targets stay at least 44px.
        for (const box of await options.evaluateAll((els) => els.map((el) => el.getBoundingClientRect().height))) expect(box).toBeGreaterThanOrEqual(44);
        await page.getByTestId(`tr-option-${q.answer}`).click();
        await expect(page.getByTestId('g1-feedback')).toHaveAttribute('data-outcome', 'correct');
      }
      await expect(page.getByTestId('tr-results')).toBeVisible();
    });
  }

  test('A05: the lesson leads into the practice', async ({ page }) => {
    await page.goto('/grade/1/add-subtract-to-20');
    await expect(page.getByTestId('g1-lesson-step-add')).toBeVisible();
    await page.getByTestId('g1-lesson-next').click();
    await page.getByTestId('g1-lesson-next').click();
    await page.getByTestId('g1-lesson-practice').click();
    await expect(page).toHaveURL(/\/grade\/1\/add-subtract-to-20\/practice$/);
  });

  test('a wrong answer can be corrected and keyboard activation works', async ({ page }) => {
    await page.addInitScript(() => {
      Math.random = () => 0.5;
    });
    await page.goto('/grade/1/numbers-to-20');
    await page.getByTestId('tr-start').click();
    const q = seededSession(NUMBERS_TO_20_CONFIG, 'basic', 10, PINNED_SEED)[0];
    const wrong = q.options.find((o) => o !== q.answer)!;
    await page.getByTestId(`tr-option-${wrong}`).focus();
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('g1-feedback')).toHaveAttribute('data-outcome', 'wrong');
    // The same question comes back for another try.
    await expect(page.getByTestId(`tr-option-${q.answer}`)).toBeEnabled();
    await page.getByTestId(`tr-option-${q.answer}`).click();
    await expect(page.getByTestId('g1-feedback')).toHaveAttribute('data-outcome', 'correct');
  });
});
