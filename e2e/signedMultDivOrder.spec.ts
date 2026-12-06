import { expect, test, type Page } from '@playwright/test';

const BASE = '/grade/7/signed-numbers';
const practice = [
  ['multiplication', `${BASE}/multiplication`],
  ['division', `${BASE}/division`],
  ['four operations', `${BASE}/four-operations`],
  ['order of operations', `${BASE}/order-of-operations`],
  ['review', `${BASE}/mul-div-review`],
] as const;
const lessons = ['multiplication-lesson', 'division-lesson', 'order-of-operations-lesson'];

async function noOverflowOrRawKeys(page: Page) {
  const r = await page.evaluate(() => ({
    over: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    raw: /signedFoundation\.|\{\{/.test(document.body.innerText),
  }));
  expect(r.over).toBeLessThanOrEqual(1);
  expect(r.raw).toBe(false);
}

test('topic page links the three lessons, the practice pages, the review and the existing sign rule', async ({ page }) => {
  await page.goto(BASE);
  for (const path of [...lessons, 'multiplication', 'division', 'four-operations', 'order-of-operations', 'mul-div-review', 'the-sign-rule']) {
    await expect(page.locator(`a[href="${BASE}/${path}"]`).first()).toBeVisible();
  }
});

for (const lesson of lessons) {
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
      await expect(page.getByTestId('lesson-to-practice')).toBeVisible();
      await page.getByTestId('lesson-to-practice').click();
      await expect(page).toHaveURL(/signed-numbers\/(multiplication|division|order-of-operations)$/);
    });
  }
}

for (const [name, path] of practice) {
  for (const width of [360, 1280]) {
    test(`${name} practice: three levels, 5/10/20, fits ${width}px (he)`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      for (const level of ['basic', 'intermediate', 'advanced']) {
        await page.goto(path);
        await expect(page.getByTestId('tr-count-5')).toBeVisible();
        await expect(page.getByTestId('tr-count-10')).toBeVisible();
        await expect(page.getByTestId('tr-count-20')).toBeVisible();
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

test('the step solver: a blocked operation explains itself and a hint is available', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  let found = false;
  // Each session opens on a random family; reload until the first question is a guided solve.
  for (let attempt = 0; attempt < 60 && !found; attempt += 1) {
    await page.goto(`${BASE}/order-of-operations`);
    await page.getByTestId('tr-start').click();
    await page.getByTestId('sn-scene').waitFor();
    found = (await page.locator('[data-testid="solver"][data-mode="guided"]').count()) > 0;
  }
  expect(found).toBe(true);
  const ops = page.locator('[data-testid^="ev-op-"]');
  expect(await ops.count()).toBeGreaterThan(1);
  // Tapping every operation: at least one is not ready yet and explains why, without changing the expression.
  const before = await page.getByTestId('solver').innerText();
  let blocked = false;
  for (let i = 0; i < (await ops.count()) && !blocked; i += 1) {
    await ops.nth(i).click();
    const feedback = page.getByTestId('solver-feedback');
    if ((await feedback.count()) && /עוד לא|Not yet/.test(await feedback.innerText())) blocked = true;
    else if (await page.getByTestId('solver-cancel').count()) await page.getByTestId('solver-cancel').click();
  }
  expect(blocked).toBe(true);
  expect(await page.getByTestId('solver-history').count()).toBe(0);
  expect(before.length).toBeGreaterThan(0);
  await page.getByTestId('solver-hint').click();
  await expect(page.getByTestId('solver-feedback')).toBeVisible();
  await noOverflowOrRawKeys(page);
});

test('the existing sign-rule activity still opens', async ({ page }) => {
  await page.goto(`${BASE}/the-sign-rule`);
  await expect(page.getByRole('progressbar').or(page.getByTestId('tr-start')).first()).toBeVisible();
});

test('English switches to LTR and the order-of-operations lesson and practice open', async ({ page }) => {
  await page.setViewportSize({ width: 430, height: 900 });
  await page.goto(`${BASE}/order-of-operations-lesson`);
  await page.getByRole('button', { name: 'שפה' }).click();
  await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
  await page.getByTestId('lesson-next').click();
  await expect(page.getByTestId('solver')).toBeVisible();
  await noOverflowOrRawKeys(page);
  await page.goto(`${BASE}/mul-div-review`);
  await page.getByTestId('tr-start').click();
  await expect(page.getByTestId('sn-scene')).toBeVisible();
  await noOverflowOrRawKeys(page);
});
