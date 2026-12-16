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
});
