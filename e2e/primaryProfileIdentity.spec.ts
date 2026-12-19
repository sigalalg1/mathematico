import { expect, test } from './fixtures';

const PORT = Number(process.env.PW_PORT ?? 4173);
const PRIMARY_URL = `http://127.0.0.1:${Number(process.env.PW_PRIMARY_PORT ?? PORT + 20)}`;

// Guest flows only: the e2e build has no Supabase, so a signed-in parent with child profiles is covered by the
// component tests (src/pages/primary/__tests__/ChildProfiles.test.tsx) with a mocked auth.
test.describe('profile identity (guest)', () => {
  test.use({ baseURL: PRIMARY_URL });

  test('a guest has no child profiles, keeps the single local profile and the guest fox', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.addInitScript(() => localStorage.setItem('mathematico-fox:v1:guest', JSON.stringify({ v: 2, count: 3, earned: 40, spent: 10, granted: true, owned: [], look: {}, dance: 'random', counted: [] })));
    await page.goto('/profile');
    await expect(page.getByTestId('profile-page')).toBeVisible();
    await expect(page.getByTestId('children-card')).toHaveCount(0);
    await expect(page.getByTestId('profile-grade')).toHaveCount(0);
    await page.getByTestId('profile-nickname').fill('נועה');
    await page.getByTestId('profile-save').click();
    await expect(page).toHaveURL(/\/home$/);
    await expect(page.getByTestId('user-chip')).toContainText('נועה');
    const fox = await page.evaluate(() => localStorage.getItem('mathematico-fox:v1:guest'));
    expect(JSON.parse(fox ?? '{}').earned).toBe(40);
    expect(errors).toEqual([]);
  });

  for (const viewport of [
    { width: 1280, height: 720 },
    { width: 390, height: 844 },
  ]) {
    test(`profile page has no horizontal overflow at ${viewport.width}x${viewport.height}`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await page.goto('/profile');
      await expect(page.getByTestId('profile-page')).toBeVisible();
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow).toBeLessThanOrEqual(0);
    });
  }
});
