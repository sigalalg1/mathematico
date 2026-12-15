import { expect, test } from './fixtures';

const PORT = Number(process.env.PW_PORT ?? 4173);
const PRIMARY_URL = `http://127.0.0.1:${Number(process.env.PW_PRIMARY_PORT ?? PORT + 20)}`;

test.describe('primary phone layout (360px)', () => {
  test.use({ baseURL: PRIMARY_URL, viewport: { width: 360, height: 740 } });

  for (const path of ['/', '/home', '/profile', '/start', '/activity', '/account', '/grade/3/geometry-angles-triangles']) {
    test(`no horizontal overflow on ${path}`, async ({ page }) => {
      await page.goto(path);
      await page.waitForSelector('h1');
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow).toBeLessThanOrEqual(1);
    });
  }

  test('header tabs show labels and are at least 44px tall', async ({ page }) => {
    await page.goto('/start');
    const topics = page.getByTestId('nav-topics');
    await expect(topics.locator('.header-nav-link-label')).toBeVisible();
    const box = await topics.boundingBox();
    expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);
  });
});
