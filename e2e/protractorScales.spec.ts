import { expect, test } from '@playwright/test';

const measure = '/grade/7/geometry/measure-an-angle';

async function startScales(page: import('@playwright/test').Page) {
  await page.goto(measure);
  await page.getByTestId('tr-difficulty-scales').click();
  await page.getByTestId('tr-count-5').click();
  await page.getByTestId('tr-start').click();
  await expect(page.locator('.tr-play')).toBeVisible();
}

test('Two-scale protractor: inner and outer scales render, the zero line is on ray (1), and every family can be answered', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await startScales(page);

  for (let i = 0; i < 5; i += 1) {
    await expect(page.locator('[data-kind="scale"]')).toBeVisible();
    await expect(page.locator('[data-testid="protractor-inner-tick-0"]')).toBeVisible();
    await expect(page.locator('[data-testid="protractor-outer-tick-0"]')).toBeVisible();

    // Programmatic check: the 0 label of exactly one scale sits on ray (1)'s drawn direction.
    const result = await page.evaluate(() => {
      const num = (el: Element, attr: string) => Number(el.getAttribute(attr));
      const line = document.querySelector('[data-testid="geo-ray-fixed"]')!;
      const fixed = (Math.atan2(num(line, 'y2') - num(line, 'y1'), num(line, 'x2') - num(line, 'x1')) * 180) / Math.PI;
      const vertex = { x: num(line, 'x1'), y: num(line, 'y1') };
      const dir = (id: string) => {
        const el = document.querySelector(`[data-testid="${id}"]`)!;
        return (Math.atan2(num(el, 'y') - vertex.y, num(el, 'x') - vertex.x) * 180) / Math.PI;
      };
      const gap = (a: number, b: number) => {
        const raw = Math.abs((((a - b) % 360) + 360) % 360);
        return Math.min(raw, 360 - raw);
      };
      return { inner: gap(dir('protractor-inner-tick-0'), fixed), outer: gap(dir('protractor-outer-tick-0'), fixed) };
    });
    expect(Math.min(result.inner, result.outer)).toBeLessThan(1);
    expect(Math.max(result.inner, result.outer)).toBeGreaterThan(170);

    if (i === 0) await page.screenshot({ path: 'test-results/protractor-scales.png' });

    await page.locator('[data-testid^="angles-scale-option-"]').first().click();
    await expect(page.locator('.angles7-feedback')).not.toHaveText('');
    // A wrong pick keeps the question and reveals the right option: pick it to move on.
    if (await page.locator('.angles7-option.is-wrong').count()) {
      await page.locator('.angles7-option.is-correct').click();
    }
    // Wait for auto-advance to the next question (or results).
    if (i < 4) await expect(page.locator('.angles7-option.is-correct')).toHaveCount(0, { timeout: 8000 });
  }
  expect(errors).toEqual([]);
});
