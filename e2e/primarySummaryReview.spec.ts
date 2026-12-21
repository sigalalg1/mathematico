import { expect, test } from './fixtures';
import { seededSession } from '../src/grade1/a04a07/common';
import { NUMBERS_TO_20_CONFIG } from '../src/grade1/a04a07/numbersTo20';

const PORT = Number(process.env.PW_PORT ?? 4173);
const PINNED_SEED = Math.floor(0.5 * 0xffffffff);
const SHOTS = '/private/tmp/claude-501/s/737998264711/scratchpad';
const PRIMARY_URL = `http://127.0.0.1:${Number(process.env.PW_PRIMARY_PORT ?? PORT + 20)}`;

test.describe('primary summary: percent chart and review of mistakes', () => {
  test.use({ baseURL: PRIMARY_URL });

  test('exam summary shows the percent ring and the review lists skipped questions with the correct answer', async ({ page }) => {
    await page.goto('/exam');
    await page.getByTestId('exam-pick-g1Match').check();
    await page.getByTestId('exam-options-toggle').click();
    await page.getByRole('group', { name: 'מספר שאלות' }).getByRole('button', { name: '5', exact: true }).click();
    await page.getByTestId('exam-start').click();

    for (let i = 0; i < 5; i += 1) {
      await expect(page.getByTestId('exam-progress')).toHaveText(`${i + 1}/5`);
      if (i < 2) {
        await page.getByTestId('exam-skip').click();
        continue;
      }
      await page.locator('[data-testid="exam-question"] button:not(.cxe-skip)').first().click();
    }

    await expect(page.getByTestId('exam-summary')).toBeVisible();
    await expect(page.getByTestId('exam-percent')).toHaveAttribute('aria-label', /^\d+% נכונות$/);

    await page.getByTestId('exam-tab-review').click();
    const items = page.getByTestId('review-item');
    expect(await items.count()).toBeGreaterThanOrEqual(2);
    await expect(items.first().getByTestId('review-correct')).toContainText('התשובה הנכונה');
    await expect(items.first().getByTestId('review-mine')).toContainText('דילגתי');
  });

  test('review shows a readable question and a read-only full question on demand', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto('/exam');
    await page.getByRole('button', { name: "כיתה ה'", exact: true }).click();
    await page.getByRole('button', { name: "כיתה א'", exact: true }).click();
    const pairs = page.getByTestId('exam-pick-g5CmpPairs');
    if (!(await pairs.isVisible())) await page.getByRole('button', { name: 'הצג הכל' }).first().click();
    await pairs.check();
    await page.getByTestId('exam-options-toggle').click();
    await page.getByRole('group', { name: 'מספר שאלות' }).getByRole('button', { name: '5', exact: true }).click();
    await page.getByTestId('exam-start').click();
    for (let i = 0; i < 5; i += 1) {
      await expect(page.getByTestId('exam-progress')).toHaveText(`${i + 1}/5`);
      await page.getByTestId('exam-skip').click();
    }
    await expect(page.getByTestId('exam-summary')).toBeVisible();
    await page.getByTestId('exam-tab-review').click();
    const first = page.getByTestId('review-item').first();
    await expect(first).not.toContainText(/times|bigger|\bsum\b/);
    await expect(first.getByTestId('review-full')).toHaveCount(0);
    const toggle = first.getByTestId('review-toggle');
    await expect(toggle).toHaveText('הצג את השאלה המלאה');
    await toggle.click();
    await expect(toggle).toHaveText('הסתר');
    const full = first.getByTestId('review-full');
    await expect(full).toBeVisible();
    // Read-only: no enabled answer control inside, and the totals are untouched.
    await expect(full.locator('button:not([disabled])')).toHaveCount(0);
    await expect(page.getByTestId('exam-total')).toBeVisible();
    await toggle.scrollIntoViewIfNeeded();
    await page.mouse.wheel(0, 90);
    await page.screenshot({ path: '/private/tmp/claude-501/s/737998264711/scratchpad/review-fullq.png' });
    await toggle.click();
    await expect(first.getByTestId('review-full')).toHaveCount(0);
  });

  for (const vp of [
    { width: 1280, height: 720 },
    { width: 390, height: 844 },
  ]) {
    for (const reduced of [false, true]) {
      test(`practice summary shows the percent ring next to the fox and buttons at ${vp.width}x${vp.height}${reduced ? ' (reduced motion)' : ''}`, async ({ page }) => {
        await page.setViewportSize(vp);
        if (reduced) await page.emulateMedia({ reducedMotion: 'reduce' });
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
        const later = page.getByTestId('fox-unlock-later');
        if (await later.isVisible()) await later.click();
        const ring = page.getByTestId('practice-percent');
        await expect(ring).toBeVisible();
        await expect(ring).toHaveAttribute('role', 'img');
        await expect(ring).toHaveAttribute('aria-label', '100% תשובות נכונות');
        await expect(ring).toContainText('100%');
        const anim = await ring.locator('.sr-ring-fill').evaluate((el) => getComputedStyle(el).animationName);
        expect(anim === 'none').toBe(reduced);
        await expect(page.getByTestId('fox-dance')).toBeVisible();
        await expect(page.getByTestId('fox-dance-again')).toBeVisible();
        await expect(page.getByTestId('summary-tokens-balance')).toBeVisible();
        const foxLink = page.getByTestId('summary-fox-link');
        await expect(foxLink).toHaveAttribute('href', '/activity?tab=fox');
        if (vp.width < 600) expect((await foxLink.boundingBox())!.height).toBeGreaterThanOrEqual(44);
        const metrics = await page.evaluate(() => ({
          sw: document.documentElement.scrollWidth,
          iw: window.innerWidth,
          sh: document.documentElement.scrollHeight,
          ih: window.innerHeight,
        }));
        expect(metrics.sw).toBeLessThanOrEqual(metrics.iw + 1);
        if (vp.width >= 1000) expect(metrics.sh).toBeLessThanOrEqual(metrics.ih + 1);
        await page.waitForTimeout(1000);
        if (!reduced) await page.screenshot({ path: `${SHOTS}/ring-summary-${vp.width}.png` });
      });
    }
  }
});
