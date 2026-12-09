import { expect, test, type Page } from '@playwright/test';

const BASE = '/grade/7/signed-numbers';
const practice = [
  ['powers', `${BASE}/powers`],
  ['square roots', `${BASE}/square-roots`],
] as const;
const lessons = [
  ['powers-lesson', 'powers'],
  ['square-roots-lesson', 'square-roots'],
] as const;

async function noOverflowOrRawKeys(page: Page) {
  const r = await page.evaluate(() => ({
    over: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    raw: /signedFoundation\.|\{\{/.test(document.body.innerText),
  }));
  expect(r.over).toBeLessThanOrEqual(1);
  expect(r.raw).toBe(false);
}

test('topic page links the powers and square-roots lessons and practice', async ({ page }) => {
  await page.goto(BASE);
  for (const path of ['powers-lesson', 'powers', 'square-roots-lesson', 'square-roots']) {
    await expect(page.locator(`a[href="${BASE}/${path}"]`).first()).toBeVisible();
  }
});

for (const [lesson, target] of lessons) {
  for (const width of [360, 1280]) {
    test(`${lesson} walks through to practice at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await page.goto(`${BASE}/${lesson}`);
      await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
      for (let i = 0; i < 12 && (await page.getByTestId('lesson-next').count()); i += 1) {
        await noOverflowOrRawKeys(page);
        await page.getByTestId('lesson-next').click();
      }
      await noOverflowOrRawKeys(page);
      await page.getByTestId('lesson-to-practice').click();
      await expect(page).toHaveURL(new RegExp(`signed-numbers/${target}$`));
    });
  }
}

for (const [name, path] of practice) {
  for (const width of [360, 1280]) {
    test(`${name} practice: three levels, 5/10/20, fits ${width}px (he)`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      for (const level of ['basic', 'intermediate', 'advanced']) {
        await page.goto(path);
        for (const count of [5, 10, 20]) await expect(page.getByTestId(`tr-count-${count}`)).toBeVisible();
        await expect(page.getByTestId('tr-mode-challenge')).toBeVisible();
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

test('powers lesson: the area grid, the exponent and the minus respond to taps', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${BASE}/powers-lesson`);
  await expect(page.getByTestId('prl-area-grid')).toHaveAttribute('data-side', '3');
  await page.getByTestId('prl-side-5').click();
  await expect(page.getByTestId('prl-area-grid')).toHaveAttribute('data-side', '5');
  await expect(page.getByTestId('prl-area-equation').locator('sup.math-exp')).toHaveText('2');
  await page.getByTestId('lesson-next').click();
  await page.getByTestId('prl-exp-2').click();
  await expect(page.getByTestId('prl-repeated-equation')).toContainText('3 · 3 = 9');
  await page.getByTestId('lesson-next').click();
  await page.getByTestId('prl-bracket-outside').click();
  await expect(page.getByTestId('prl-bracket-lines')).toContainText('−9');
  await noOverflowOrRawKeys(page);
});

test('square-roots lesson: a negative radicand is answered "undefined" in the solver', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${BASE}/square-roots-lesson`);
  for (let i = 0; i < 5; i += 1) await page.getByTestId('lesson-next').click();
  await expect(page.locator('.ev-root').first()).toBeVisible();
  // The root cannot be taken before the radicand is calculated.
  await page.getByTestId('ev-op-root').click();
  await expect(page.getByTestId('solver-feedback')).toBeVisible();
  await page.getByTestId('ev-op-0').click();
  await page.getByTestId('solver-step-input').fill('-9');
  await page.getByTestId('solver-step-check').click();
  await page.getByTestId('ev-op-root').click();
  await page.getByTestId('solver-undefined').click();
  await expect(page.getByTestId('mdl-solver-done')).toBeVisible();
  await noOverflowOrRawKeys(page);
});

test('English switches to LTR and the powers and roots lessons and practice open', async ({ page }) => {
  await page.setViewportSize({ width: 430, height: 900 });
  await page.goto(`${BASE}/square-roots-lesson`);
  await page.getByRole('button', { name: 'שפה' }).click();
  await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
  await page.getByTestId('lesson-next').click();
  await page.getByTestId('lesson-next').click();
  await page.getByTestId('prl-perfect-4/9').click();
  await expect(page.getByTestId('prl-perfect-equation').locator('.math-root')).toBeVisible();
  await noOverflowOrRawKeys(page);
  for (const path of ['powers', 'square-roots']) {
    await page.goto(`${BASE}/${path}`);
    await page.getByTestId('tr-start').click();
    await expect(page.getByTestId('sn-scene')).toBeVisible();
    await noOverflowOrRawKeys(page);
  }
});
