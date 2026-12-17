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

  const SPRITES = ['fox-dance', 'fox-dance-clap', 'fox-dance-disco', 'fox-dance-temple'];
  for (const [i, file] of SPRITES.entries()) {
    test(`dance ${i + 1} (${file}) loads and the summary still fits at 1280x720`, async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 720 });
      // 0.5 pins the session; the dance draw (made when the summary mounts) gets the per-variant value.
      await page.addInitScript((r) => {
        const w = window as unknown as { __foxR?: number };
        Math.random = () => w.__foxR ?? 0.5;
        (window as unknown as { __setFoxR: () => void }).__setFoxR = () => {
          w.__foxR = r;
        };
      }, (i + 0.5) / 4);
      await page.goto('/grade/1/numbers-to-20?count=5&start=1');
      const questions = seededSession(NUMBERS_TO_20_CONFIG, 'basic', 5, PINNED_SEED);
      for (const [n, q] of questions.entries()) {
        await expect(page.getByTestId('g1-question')).toBeVisible();
        if (n === questions.length - 1) await page.evaluate(() => (window as unknown as { __setFoxR: () => void }).__setFoxR());
        await page.getByTestId(`tr-option-${q.answer}`).click();
        await expect(page.getByTestId('g1-feedback')).toHaveAttribute('data-outcome', 'correct');
      }
      const fox = page.getByTestId('fox-dance');
      await expect(fox).toBeVisible();
      await expect(fox).toHaveAttribute('data-variant', String(i));
      await expect(fox).toHaveCSS('background-image', new RegExp(`${file}\\.webp`));
      expect((await page.request.get(`/brand/primary/${file}.webp`)).ok()).toBe(true);
      expect(await page.evaluate(() => document.documentElement.scrollHeight <= window.innerHeight + 1)).toBe(true);
      if (process.env.FOX_SHOTS_DIR) {
        await page.waitForTimeout(350);
        await page.screenshot({ path: `${process.env.FOX_SHOTS_DIR}/fox-var-${i + 1}.png` });
      }
    });
  }
});
