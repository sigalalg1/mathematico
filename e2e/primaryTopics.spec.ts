import { expect, test } from './fixtures';
import { seededSession } from '../src/grade1/a04a07/common';
import { NUMBERS_TO_20_CONFIG } from '../src/grade1/a04a07/numbersTo20';

// Same derivation as playwright.config.ts: each band build has its own preview port.
const PORT = Number(process.env.PW_PORT ?? 4173);
const PRIMARY_URL = `http://127.0.0.1:${Number(process.env.PW_PRIMARY_PORT ?? PORT + 20)}`;
const LICENSING_URL = `http://127.0.0.1:${Number(process.env.PW_LICENSING_PORT ?? PORT + 10)}`;
const PINNED_SEED = Math.floor(0.5 * 0xffffffff);

test.describe('primary practice by topic (/topics)', () => {
  test.use({ baseURL: PRIMARY_URL });

  test('grade, search, topic and activity, count, start: the real practice runs to its summary', async ({ page }) => {
    await page.addInitScript(() => {
      Math.random = () => 0.5;
    });
    await page.goto('/topics');
    await expect(page.getByRole('heading', { level: 1, name: 'במה מתמקדים היום?' })).toBeVisible();
    await expect(page.getByRole('button', { name: "כיתה א'", exact: true })).toHaveAttribute('aria-pressed', 'true');
    // Every grade of the primary band has content now (Grade 6 starts with its fractions topics).
    await expect(page.getByRole('button', { name: "כיתה ו'", exact: true })).toBeEnabled();
    await expect(page.getByTestId('topics-start-disabled')).toBeDisabled();

    await page.getByRole('searchbox').fill('מספרים  עד 20');
    await expect(page.getByTestId('topic-card-grade1NumbersTo20')).toBeVisible();
    await expect(page.getByTestId('topic-card-g1NumbersTo10')).toHaveCount(0);
    await page.getByTestId('topic-card-grade1NumbersTo20').click();
    await expect(page.getByTestId('topic-card-grade1NumbersTo20')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByTestId('topics-activities').getByRole('radio')).toHaveCount(1);
    // No options button: "מתחילים" leads to the setup step, where the count and the level are chosen.
    await expect(page.getByTestId('topics-options-toggle')).toHaveCount(0);
    await expect(page.getByTestId('topics-start')).toHaveText('מתחילים');
    await page.getByTestId('topics-start').click();

    await expect(page).toHaveURL(/\/grade\/1\/numbers-to-20$/);
    // The setup step: no practice/challenge switch, and the start button sits in the bottom bar, in view.
    await expect(page.getByTestId('tr-mode-practice')).toHaveCount(0);
    await expect(page.getByTestId('bottom-bar').getByTestId('tr-start')).toBeInViewport();
    await page.getByTestId('tr-count-5').click();
    await expect(page.getByTestId('tr-bottom-summary')).toContainText('5 שאלות');
    await page.getByTestId('tr-start').click();
    for (const q of seededSession(NUMBERS_TO_20_CONFIG, 'basic', 5, PINNED_SEED)) {
      await expect(page.getByTestId('g1-question')).toBeVisible();
      await page.getByTestId(`tr-option-${q.answer}`).click();
      await expect(page.getByTestId('g1-feedback')).toHaveAttribute('data-outcome', 'correct');
    }
    await expect(page.getByTestId('tr-results')).toBeVisible();
  });

  test('"מתחילים" opens the setup step: 10 questions on the easiest level by default, and the last choice is remembered', async ({ page }) => {
    await page.goto('/topics');
    await page.getByRole('button', { name: "כיתה ד'", exact: true }).click();
    await page.getByTestId('topic-card-geometry4').click();
    await page.getByTestId('topics-start').click();
    await expect(page).toHaveURL(/\/grade\/4\/[^?]+$/);
    // defaults: 10 | the first (easiest) level
    await expect(page.getByTestId('tr-count-10')).toHaveAttribute('aria-pressed', 'true');
    const levels = page.locator('[data-testid^="tr-difficulty-"]');
    await expect(levels.first()).toHaveAttribute('aria-pressed', 'true');
    // choose 5 and the hardest level, start: the practice runs at that level
    await page.getByTestId('tr-count-5').click();
    await levels.last().click();
    const hardest = (await levels.last().getAttribute('data-testid'))!;
    await page.getByTestId('tr-start').click();
    await expect(page.getByTestId('geo4-question')).toBeVisible();
    // next time the same choice is preselected
    await page.goto('/topics');
    await page.getByRole('button', { name: "כיתה ד'", exact: true }).click();
    await page.getByTestId('topic-card-geometry4').click();
    await page.getByTestId('topics-start').click();
    await expect(page.getByTestId('tr-count-5')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByTestId(hardest)).toHaveAttribute('aria-pressed', 'true');
  });

  test('an activity with its own length starts at its page; the existing grade page keeps working', async ({ page }) => {
    await page.goto('/topics');
    await page.getByRole('button', { name: "כיתה ד'", exact: true }).click();
    await page.getByTestId('topic-card-multiplication').click();
    await page.getByRole('radio', { name: /קוף ובלוני/ }).check();
    await page.getByTestId('topics-start').click();
    await expect(page).toHaveURL(/\/grade\/4\/multiplication\/monkey-balloon-shooter$/);
    await page.goto('/grade/4');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  });

  test('an unmatched search shows the empty state and can be cleared', async ({ page }) => {
    await page.goto('/topics');
    await page.getByRole('searchbox').fill('zzzzqq');
    await expect(page.getByTestId('topics-empty')).toContainText('לא נמצאו נושאים לחיפוש הזה');
    await page.getByTestId('topics-clear-search').click();
    await expect(page.getByTestId('topics-grid')).toBeVisible();
    await expect(page.getByRole('searchbox')).toHaveValue('');
  });

  test('the last choices come back on the next visit', async ({ page }) => {
    await page.goto('/topics');
    await page.getByRole('button', { name: "כיתה ד'", exact: true }).click();
    await page.getByTestId('topic-card-multiplication').click();
    await page.getByRole('radio', { name: /כדורסל/ }).check();
    await page.getByTestId('nav-home').click();
    await expect(page).toHaveURL(/\/home$/);
    // The home screen has no tab bar (the old page can still be on screen while the home chunk loads): wait for the real home.
    await expect(page.getByTestId('home-practice')).toBeVisible();
    await page.getByTestId('home-practice').click();
    await expect(page).toHaveURL(/\/topics$/);
    await expect(page.getByRole('button', { name: "כיתה ד'", exact: true })).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByTestId('topic-card-multiplication')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByRole('radio', { name: /כדורסל/ })).toBeChecked();
    await expect(page.getByTestId('topics-start')).toHaveAttribute('href', '/grade/4/multiplication/basketball-monkey');
    await page.reload();
    await expect(page.getByTestId('topic-card-multiplication')).toHaveAttribute('aria-pressed', 'true');
  });

  test('the home card and the nav tab land on the picker; the exam link opens the composer', async ({ page }) => {
    await page.goto('/home');
    await page.getByTestId('home-practice').click();
    await expect(page).toHaveURL(/\/topics$/);
    await expect(page.getByTestId('nav-topics')).toHaveAttribute('aria-current', 'page');
    await page.getByTestId('topics-exam-link').click();
    await expect(page).toHaveURL(/\/exam$/);
    await expect(page.getByTestId('exam-composer')).toBeVisible();
  });

  test.describe('phone', () => {
    test.use({ viewport: { width: 390, height: 844 } });

    test('no horizontal overflow, 44px targets, and the start action stays clear below the cards', async ({ page }) => {
      await page.goto('/topics');
      const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(await overflow()).toBeLessThanOrEqual(1);
      for (const pill of await page.getByRole('group', { name: 'סינון לפי כיתה' }).getByRole('button').all()) {
        const box = await pill.boundingBox();
        expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);
        expect(box?.width ?? 0).toBeGreaterThanOrEqual(44);
      }
      await page.getByRole('button', { name: "כיתה ד'", exact: true }).click();
      await page.getByTestId('topic-card-decimalPlaceValue').click();
      expect(await overflow()).toBeLessThanOrEqual(1);
      const cardBox = await page.getByTestId('topic-card-decimalPlaceValue').boundingBox();
      const startBox = await page.getByTestId('topics-start').boundingBox();
      expect(cardBox).not.toBeNull();
      expect(startBox!.height).toBeGreaterThanOrEqual(44);
      await expect(page.getByTestId('topics-start')).toBeInViewport();
      for (const radio of await page.getByTestId('topics-activities').locator('label').all()) {
        expect((await radio.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(44);
      }
    });
  });
});

test.describe('practice by topic under licensing (flag on, guest)', () => {
  test.use({ baseURL: LICENSING_URL });

  test('a locked activity shows the lock badge and its start link lands on the existing lock screen', async ({ page }) => {
    await page.goto('/topics');
    await page.getByRole('button', { name: "כיתה ד'", exact: true }).click();
    await page.getByTestId('topic-card-geometry4').click();
    const radios = page.getByTestId('topics-activities').locator('label');
    // The first practice activity is inside the three free slots; the second one (parallel/perpendicular) is not.
    await expect(radios.nth(0).getByTestId('lock-badge')).toHaveCount(0);
    await expect(radios.nth(1).getByTestId('lock-badge')).toBeVisible();
    await radios.nth(1).click();
    await expect(page.getByTestId('topics-lock-note')).toBeVisible();
    await page.getByTestId('topics-start').click();
    await expect(page.getByTestId('lock-screen')).toBeVisible();
  });
});
