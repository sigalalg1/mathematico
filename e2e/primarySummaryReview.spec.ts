import { expect, test } from './fixtures';

const PORT = Number(process.env.PW_PORT ?? 4173);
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
});
