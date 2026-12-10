import { expect, test } from '@playwright/test';

// Same derivation as playwright.config.ts: the flag-on build is served on its own port.
const PORT = Number(process.env.PW_PORT ?? 4173);
const LICENSING_URL = `http://127.0.0.1:${Number(process.env.PW_LICENSING_PORT ?? PORT + 10)}`;

const SIGNED_TOPIC = '/grade/7/signed-numbers';
const SIGNED_FIRST = '/grade/7/signed-numbers/number-line-lesson';
const SIGNED_FOURTH = '/grade/7/signed-numbers/number-line-skills';
const GEO4_FIRST = '/grade/4/geometry/concepts/learn';
const GEO4_FOURTH = '/grade/4/geometry/parallel-perpendicular';
const TRAINING = '/grade/4/multiplication/multiplication-tables';

test.describe('licensing flag off (default build)', () => {
  test('a Grade 7 activity beyond the free three opens normally', async ({ page }) => {
    await page.goto(SIGNED_FOURTH);
    await expect(page.getByTestId('lock-screen')).toHaveCount(0);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.getByTestId('lock-badge')).toHaveCount(0);
  });

  test('a Grade 4 activity beyond the free three opens normally', async ({ page }) => {
    await page.goto(GEO4_FOURTH);
    await expect(page.getByTestId('lock-screen')).toHaveCount(0);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  });

  test('topic lists show no locks and every difficulty is selectable', async ({ page }) => {
    await page.goto(SIGNED_TOPIC);
    await expect(page.getByTestId('lock-badge')).toHaveCount(0);
    await page.goto(TRAINING);
    await expect(page.getByTestId('tr-difficulty-basic')).toBeVisible();
    await expect(page.locator('[data-locked="true"]')).toHaveCount(0);
  });
});

test.describe('licensing flag on, as a guest', () => {
  test.use({ baseURL: LICENSING_URL, viewport: { width: 360, height: 740 } });

  test('the first three activities of a topic are open', async ({ page }) => {
    await page.goto(SIGNED_FIRST);
    await expect(page.getByTestId('lock-screen')).toHaveCount(0);
    await page.goto('/grade/7/signed-numbers/find-the-spot');
    await expect(page.getByTestId('lock-screen')).toHaveCount(0);
    await page.goto('/grade/7/signed-numbers/which-is-greater');
    await expect(page.getByTestId('lock-screen')).toHaveCount(0);
  });

  test('the 4th activity is badged in the list and opens the lock screen (Hebrew, RTL)', async ({ page }) => {
    await page.goto(SIGNED_TOPIC);
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    const fourth = page.locator(`a[href="${SIGNED_FOURTH}"]`);
    await expect(fourth).toBeVisible();
    await expect(fourth.getByTestId('lock-badge')).toBeVisible();
    await expect(page.locator(`a[href="${SIGNED_FIRST}"]`).getByTestId('lock-badge')).toHaveCount(0);

    await fourth.click();
    await expect(page).toHaveURL(new RegExp(`${SIGNED_FOURTH}$`));
    await expect(page.getByTestId('lock-screen')).toBeVisible();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('זה בגרסה המלאה');
    await expect(page.getByRole('button', { name: 'שדרוג לגרסה המלאה' })).toBeDisabled();

    const dims = await page.evaluate(() => ({
      viewport: document.documentElement.clientWidth,
      content: document.documentElement.scrollWidth,
    }));
    expect(dims.content).toBeLessThanOrEqual(dims.viewport);

    await page.getByRole('link', { name: 'חזרה לנושא' }).first().click();
    await expect(page).toHaveURL(new RegExp(`${SIGNED_TOPIC}$`));
  });

  test('Grade 4 follows the same rule: 1st open, 4th locked', async ({ page }) => {
    await page.goto(GEO4_FIRST);
    await expect(page.getByTestId('lock-screen')).toHaveCount(0);
    await page.goto(GEO4_FOURTH);
    await expect(page.getByTestId('lock-screen')).toBeVisible();
  });

  test('the lock screen reads correctly in English (LTR)', async ({ page }) => {
    await page.goto(SIGNED_FOURTH);
    await page.getByRole('button', { name: 'שפה' }).click();
    await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('This is in the full version');
    await expect(page.getByRole('button', { name: 'Upgrade to the full version' })).toBeDisabled();
  });

  test('basic is open and intermediate and advanced are locked in the setup screen', async ({ page }) => {
    await page.goto(TRAINING);
    const basic = page.getByTestId('tr-difficulty-basic');
    await expect(basic).toBeVisible();
    await expect(basic).not.toHaveAttribute('data-locked', 'true');
    // This activity offers basic, intermediate and a top level; everything but basic is locked.
    await expect(page.getByTestId('tr-difficulty-intermediate')).toHaveAttribute('data-locked', 'true');
    const options = page.locator('[data-testid^="tr-difficulty-"]');
    const total = await options.count();
    expect(total).toBeGreaterThanOrEqual(3);
    await expect(page.locator('[data-testid^="tr-difficulty-"][data-locked="true"]')).toHaveCount(total - 1);
    await expect(page.locator('[data-locked="true"]').getByTestId('lock-badge')).toHaveCount(total - 1);

    await page.getByTestId('tr-difficulty-intermediate').click();
    await expect(page.getByTestId('tr-lock-note')).toBeVisible();
    await expect(basic).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByTestId('tr-difficulty-intermediate')).toHaveAttribute('aria-pressed', 'false');
  });

  test('a URL that presets a locked difficulty falls back to basic', async ({ page }) => {
    await page.goto(`${TRAINING}?difficulty=intermediate`);
    await expect(page.getByTestId('tr-difficulty-basic')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByTestId('tr-difficulty-intermediate')).toHaveAttribute('aria-pressed', 'false');
  });
});
