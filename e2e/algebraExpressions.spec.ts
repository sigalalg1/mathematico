import { expect, test, type Page } from '@playwright/test';

const BASE = '/grade/7/algebra';
const practice = [
  ['variable-meaning', 'variable-meaning'],
  ['words-to-expressions', 'words-to-expressions'],
  ['number-patterns', 'number-patterns'],
  ['substituting', 'substituting'],
  ['equal-expressions', 'equal-expressions'],
] as const;

async function noOverflowOrRawKeys(page: Page) {
  const r = await page.evaluate(() => ({
    over: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    raw: /algebraUnit\.|signedFoundation\.|\{\{/.test(document.body.innerText),
  }));
  expect(r.over).toBeLessThanOrEqual(1);
  expect(r.raw).toBe(false);
}

/** A fixed random source makes the first question of a session repeatable. */
const fixRandom = (page: Page) => page.addInitScript(() => void (Math.random = () => 0.5));

test('the algebra page lists the five new lessons and practices next to the existing activities', async ({ page }) => {
  await page.goto(BASE);
  for (const [slug] of practice) {
    await expect(page.locator(`a[href="${BASE}/${slug}-lesson"]`).first()).toBeVisible();
    await expect(page.locator(`a[href="${BASE}/${slug}"]`).first()).toBeVisible();
  }
  // The activities that were there before are still there.
  for (const slug of ['patterns-and-variables', 'build-an-expression', 'substitution', 'equivalent-expressions']) {
    await expect(page.locator(`a[href="${BASE}/${slug}"]`).first()).toBeVisible();
  }
});

for (const [slug] of practice) {
  for (const width of [360, 1280]) {
    test(`${slug}-lesson walks through to practice at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await page.goto(`${BASE}/${slug}-lesson`);
      await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
      for (let i = 0; i < 12 && (await page.getByTestId('lesson-next').count()); i += 1) {
        await noOverflowOrRawKeys(page);
        await page.getByTestId('lesson-next').click();
      }
      await noOverflowOrRawKeys(page);
      await page.getByTestId('lesson-to-practice').click();
      await expect(page).toHaveURL(new RegExp(`algebra/${slug}$`));
    });
  }
}

for (const [name, slug] of practice) {
  for (const width of [360, 1280]) {
    test(`${name} practice: three levels, 5/10/20, fits ${width}px (he)`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      for (const level of ['basic', 'intermediate', 'advanced']) {
        await page.goto(`${BASE}/${slug}`);
        for (const count of [5, 10, 20]) await expect(page.getByTestId(`tr-count-${count}`)).toBeVisible();
        await page.getByTestId(`tr-difficulty-${level}`).click();
        await page.getByTestId('tr-count-5').click();
        await page.getByTestId('tr-start').click();
        await expect(page.getByTestId('sn-scene')).toBeVisible();
        await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuemax', '5');
        await noOverflowOrRawKeys(page);
      }
    });
  }
}

test('substituting offers the optional fluency challenge; the other units do not', async ({ page }) => {
  await page.goto(`${BASE}/substituting`);
  await expect(page.getByTestId('tr-mode-challenge')).toBeVisible();
  await page.goto(`${BASE}/equal-expressions`);
  await expect(page.getByTestId('tr-mode-challenge')).toHaveCount(0);
});

test('substitution lesson: every occurrence is highlighted, negative values go in brackets', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${BASE}/substituting-lesson`);
  await expect(page.getByTestId('alg-sub-line').locator('.al-hl')).toHaveCount(2);
  await expect(page.getByTestId('alg-sub-line')).toContainText('(−2)');
  await expect(page.getByTestId('alg-sub-steps')).toContainText('14');
  await page.getByTestId('alg-sub-expr-2').click();
  await expect(page.getByTestId('alg-sub-line').locator('.al-hl')).toHaveCount(1);
  await page.getByTestId('lesson-next').click();
  await page.getByTestId('alg-br-without').click();
  await expect(page.getByTestId('alg-br-line')).toContainText('−4');
  await noOverflowOrRawKeys(page);
});

test('equality lesson: x² and 2x agree at 2 but not at 3', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${BASE}/equal-expressions-lesson`);
  await page.getByTestId('alg-eq-x-2').click();
  await expect(page.getByTestId('alg-eq-table')).toContainText('4');
  await page.getByTestId('alg-eq-x-3').click();
  await expect(page.getByTestId('alg-eq-table')).toContainText('9');
  await expect(page.getByTestId('alg-eq-table')).toContainText('6');
  await noOverflowOrRawKeys(page);
});

test('a typed expression is read back, an unreadable one is not submitted, and a wrong one gets a counterexample', async ({ page }) => {
  await fixRandom(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${BASE}/words-to-expressions`);
  await page.getByTestId('tr-difficulty-intermediate').click();
  await page.getByTestId('tr-count-20').click();
  await page.getByTestId('tr-start').click();
  // Answer questions until a typed one appears (choices are answered by tapping the first option).
  for (let guard = 0; guard < 12 && (await page.getByTestId('sn-alg').count()) === 0; guard += 1) {
    await page.locator('[data-testid^="sn-option-"]').first().click();
    await page.getByTestId('sn-feedback').waitFor();
    await page.getByTestId('tr-next').click().catch(() => undefined);
    await page.waitForTimeout(3700);
  }
  const input = page.getByTestId('sn-alg');
  await expect(input).toBeVisible();
  await input.fill('2(');
  await page.getByTestId('sn-check').click();
  await expect(page.getByTestId('sn-alg-problem')).toBeVisible();
  await expect(page.getByTestId('sn-feedback')).toHaveCount(0);
  const letter = (await page.locator('[data-testid^="sn-alg-key-"]').first().textContent())!.trim();
  await input.fill(`${letter}^6+7`);
  await expect(page.getByTestId('sn-alg-preview')).toBeVisible();
  await page.getByTestId('sn-check').click();
  await expect(page.getByTestId('sn-feedback')).toHaveClass(/is-wrong/);
  await expect(page.getByTestId('sn-feedback')).toContainText('⁦');
  await noOverflowOrRawKeys(page);
});

test('English switches to LTR and the algebra lessons and practice open', async ({ page }) => {
  await page.setViewportSize({ width: 430, height: 900 });
  await page.goto(`${BASE}/variable-meaning-lesson`);
  await page.getByRole('button', { name: 'שפה' }).click();
  await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
  await page.getByTestId('alg-machine-x-5').click();
  await expect(page.getByTestId('alg-machine-line')).toContainText('17');
  await noOverflowOrRawKeys(page);
  for (const [, slug] of practice) {
    await page.goto(`${BASE}/${slug}`);
    await page.getByTestId('tr-start').click();
    await expect(page.getByTestId('sn-scene')).toBeVisible();
    await noOverflowOrRawKeys(page);
  }
});
