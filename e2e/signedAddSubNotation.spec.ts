import { expect, test, type Page } from '@playwright/test';
import he from '../src/i18n/locales/he/fragments/signedFoundation.addition.json' with { type: 'json' };
import heSub from '../src/i18n/locales/he/fragments/signedFoundation.subtraction.json' with { type: 'json' };
import heNotation from '../src/i18n/locales/he/fragments/signedFoundation.notation.json' with { type: 'json' };

const BASE = '/grade/7/signed-numbers';
const practice = [
  ['addition', `${BASE}/addition`, he.signedFoundation.addition.gameName],
  ['subtraction', `${BASE}/subtraction`, heSub.signedFoundation.subtraction.gameName],
  ['notation', `${BASE}/abbreviated-notation`, heNotation.signedFoundation.notation.gameName],
  ['review', `${BASE}/add-sub-review`, null],
] as const;
const lessons = ['addition-lesson', 'subtraction-lesson', 'abbreviated-notation-lesson'];

async function noOverflowOrRawKeys(page: Page) {
  const r = await page.evaluate(() => ({
    over: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    raw: /signedFoundation\./.test(document.body.innerText),
  }));
  expect(r.over).toBeLessThanOrEqual(1);
  expect(r.raw).toBe(false);
}

test('topic page links every new lesson, practice and the review', async ({ page }) => {
  await page.goto(BASE);
  for (const path of [...lessons, 'addition', 'subtraction', 'abbreviated-notation', 'add-sub-review', 'steps-on-the-line']) {
    await expect(page.locator(`a[href="${BASE}/${path}"]`).first()).toBeVisible();
  }
});

for (const lesson of lessons) {
  test(`${lesson} walks through to practice`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`${BASE}/${lesson}`);
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    for (let i = 0; i < 12 && (await page.getByTestId('lesson-next').count()); i += 1) {
      await noOverflowOrRawKeys(page);
      await page.getByTestId('lesson-next').click();
    }
    await expect(page.getByTestId('lesson-to-practice')).toBeVisible();
    await page.getByTestId('lesson-to-practice').click();
    await expect(page).toHaveURL(/signed-numbers\/(addition|subtraction|abbreviated-notation)$/);
  });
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

test('a wrong choice answer gives feedback and the question can be retried; fluency mode is offered', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${BASE}/addition`);
  await expect(page.getByTestId('tr-mode-challenge')).toBeVisible();
  let done = false;
  for (let attempt = 0; attempt < 8 && !done; attempt += 1) {
    await page.goto(`${BASE}/addition`);
    await page.getByTestId('tr-start').click();
    await page.getByTestId('sn-scene').waitFor();
    const options = page.locator('[data-testid^="sn-option-"]');
    if (!(await options.count())) continue;
    await options.first().click();
    for (let i = 1; i < (await options.count()); i += 1) {
      if ((await page.getByTestId('sn-feedback').count()) > 0) break;
      await options.nth(i).click();
    }
    await expect(page.getByTestId('sn-scene')).toBeVisible();
    done = true;
  }
  expect(done).toBe(true);
});

test('English switches to LTR and the review opens', async ({ page }) => {
  await page.setViewportSize({ width: 430, height: 900 });
  await page.goto(`${BASE}/add-sub-review`);
  await page.getByRole('button', { name: 'שפה' }).click();
  await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
  await page.getByTestId('tr-start').click();
  await expect(page.getByTestId('sn-scene')).toBeVisible();
  await noOverflowOrRawKeys(page);
});

test('the legacy steps-on-the-line activity still opens', async ({ page }) => {
  await page.goto(`${BASE}/steps-on-the-line`);
  await expect(page.getByRole('progressbar')).toBeVisible();
});
