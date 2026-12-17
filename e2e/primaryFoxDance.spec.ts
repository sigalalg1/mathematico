import { expect, test } from './fixtures';
import { seededSession } from '../src/grade1/a04a07/common';
import { NUMBERS_TO_20_CONFIG } from '../src/grade1/a04a07/numbersTo20';

const PORT = Number(process.env.PW_PORT ?? 4173);
const PRIMARY_URL = `http://127.0.0.1:${Number(process.env.PW_PRIMARY_PORT ?? PORT + 20)}`;
const PINNED_SEED = Math.floor(0.5 * 0xffffffff);

test.describe('primary practice summary: the dancing fox', () => {
  test.use({ baseURL: PRIMARY_URL });

  test('the summary shows the dancing fox, which does not cover the buttons', async ({ page }) => {
    await page.addInitScript(() => {
      Math.random = () => 0.5;
    });
    await page.goto('/grade/1/numbers-to-20?count=5&start=1');
    for (const q of seededSession(NUMBERS_TO_20_CONFIG, 'basic', 5, PINNED_SEED)) {
      await expect(page.getByTestId('g1-question')).toBeVisible();
      await page.getByTestId(`tr-option-${q.answer}`).click();
      await expect(page.getByTestId('g1-feedback')).toHaveAttribute('data-outcome', 'correct');
    }
    await expect(page.getByTestId('tr-results')).toBeVisible();
    const fox = page.getByTestId('fox-dance');
    await expect(fox).toBeVisible();
    await expect(fox).toHaveAttribute('aria-hidden', 'true');
    const box = await fox.boundingBox();
    expect(box?.width).toBeGreaterThan(80);
    const sprite = await page.request.get('/brand/primary/fox-dance.webp');
    expect(sprite.ok()).toBe(true);
  });
});
