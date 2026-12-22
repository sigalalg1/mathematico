import { expect, test } from './fixtures';

const PORT = Number(process.env.PW_PORT ?? 4173);
const PRIMARY_URL = `http://127.0.0.1:${Number(process.env.PW_PRIMARY_PORT ?? PORT + 20)}`;

// The home screen no longer has the "my practice" card (two big choices only), so this flow has no entry point for now.
test.describe.skip('my practice: choose a grade and a level', () => {
  test.use({ baseURL: PRIMARY_URL });

  test('opens the chooser, starts at the chosen grade and level, and remembers the choice', async ({ page }) => {
    await page.goto('/home');
    await page.getByTestId('home-personal-choose').click();
    await expect(page.getByTestId('personal-chooser')).toBeVisible();
    await page.getByTestId('personal-grade-2').click();
    await page.getByTestId('personal-level-hard').click();
    await expect(page.getByTestId('personal-level-hard')).toHaveAttribute('aria-checked', 'true');
    await page.getByTestId('personal-chooser-start').click();
    await expect(page.getByTestId('exam-run')).toBeVisible();

    // Back on the home screen the card is one tap for the same choice.
    await page.goto('/home');
    await expect(page.getByTestId('home-card-personal-label')).toContainText("כיתה ב'");
    await expect(page.getByTestId('home-card-personal-label')).toContainText('קשה');
    await expect(page.getByTestId('home-personal-start')).toHaveAttribute('href', '/exam?start=personal&grade=2&level=hard');
    await page.getByTestId('home-personal-start').click();
    await expect(page.getByTestId('exam-run')).toBeVisible();
  });

  test('Escape closes the chooser without changing anything', async ({ page }) => {
    await page.goto('/home');
    await page.getByTestId('home-personal-choose').click();
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('personal-chooser')).toHaveCount(0);
    await expect(page.getByTestId('home-personal-start')).toHaveAttribute('href', /\/exam\?start=personal&grade=\d$/);
  });

  for (const [width, height] of [[1280, 650], [1024, 700], [820, 1180]]) {
    test(`the chooser fits the window at ${width}x${height}`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await page.goto('/home');
      await page.getByTestId('home-personal-choose').click();
      await page.getByTestId('personal-level-hard').click();
      const box = await page.locator('[data-testid="personal-chooser"] [role="dialog"]').boundingBox();
      expect(box).not.toBeNull();
      expect(box!.y).toBeGreaterThanOrEqual(0);
      expect(box!.y + box!.height).toBeLessThanOrEqual(height);
      expect(box!.x).toBeGreaterThanOrEqual(0);
      expect(box!.x + box!.width).toBeLessThanOrEqual(width);
      await expect(page.getByTestId('personal-chooser-start')).toBeInViewport();
      const extra = await page.evaluate(() => (document.scrollingElement?.scrollHeight ?? 0) - window.innerHeight);
      expect(extra).toBeLessThanOrEqual(1);
    });
  }
});
