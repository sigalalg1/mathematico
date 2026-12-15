import { expect, test } from './fixtures';

const PORT = Number(process.env.PW_PORT ?? 4173);
const PRIMARY_URL = `http://127.0.0.1:${Number(process.env.PW_PRIMARY_PORT ?? PORT + 20)}`;

test.describe('primary home (/home) and profile (/profile)', () => {
  test.use({ baseURL: PRIMARY_URL });

  test('no history: three entry cards, only "specific topic" is live, inviting strip', async ({ page }) => {
    await page.goto('/home');
    await expect(page.getByRole('heading', { level: 1, name: 'איך מתאמנים היום?' })).toBeVisible();
    await expect(page.getByTestId('home-greeting')).toContainText('היי, טוב שבאת');
    await expect(page.getByTestId('home-invite')).toBeVisible();
    await expect(page.getByTestId('home-continue')).toHaveCount(0);
    // Test prep is live; "my practice" is still an honest disabled "soon" card.
    await expect(page.getByTestId('home-card-exam').getByRole('link')).toHaveAttribute('href', '/exam');
    await expect(page.getByTestId('home-card-exam')).not.toContainText('בקרוב');
    const personal = page.getByTestId('home-card-personal');
    await expect(personal).toHaveAttribute('aria-disabled', 'true');
    await expect(personal.getByRole('link')).toHaveCount(0);
    await expect(personal).toContainText('בקרוב');
    await expect(page.getByTestId('nav-exam')).toHaveAttribute('href', '/exam');
    await expect(page.getByTestId('nav-personal')).toHaveAttribute('aria-disabled', 'true');
    await page.getByTestId('home-card-topic').getByRole('link').click();
    await expect(page).toHaveURL(/\/topics$/);
  });

  test('a real last session shows the continue card', async ({ page }) => {
    const at = new Date(Date.now() - 3_600_000).toISOString();
    await page.addInitScript((sessions) => localStorage.setItem('mathematico-guest-activity', sessions), JSON.stringify([
      { id: 's1', userId: null, gameId: 'multiplicationTables', startedAt: at, completedAt: at, questionsCount: 10, correctCount: 8, mistakes: [] },
    ]));
    await page.goto('/home');
    await expect(page.getByTestId('home-continue')).toContainText('8 מתוך 10');
    await page.getByTestId('home-continue').getByRole('link').click();
    await expect(page).toHaveURL(/\/grade\/4\/multiplication/);
  });

  test('nickname: save on the profile page, then it greets on home and in the chip', async ({ page }) => {
    await page.goto('/home');
    await page.getByTestId('home-profile-link').click();
    await expect(page).toHaveURL(/\/profile$/);
    await expect(page.getByTestId('profile-nickname-privacy')).toBeVisible();
    await page.getByTestId('profile-nickname').fill('  נועה  ');
    await page.getByTestId('profile-save').click();
    await expect(page.getByTestId('profile-status')).toContainText('נשמר');
    await expect(page.getByTestId('user-chip')).toHaveAccessibleName('הפרופיל שלי: נועה');
    await page.getByTestId('nav-home').click();
    await expect(page.getByTestId('home-greeting')).toContainText('היי נועה, טוב שבאת');
    // Persists across a reload (guest: this device).
    await page.reload();
    await expect(page.getByTestId('home-greeting')).toContainText('נועה');
  });

  test('the nickname is shown as text, never as markup', async ({ page }) => {
    await page.goto('/profile');
    await page.getByTestId('profile-nickname').fill('<img src=x onerror=window.__xss=1>');
    await page.getByTestId('profile-save').click();
    await page.goto('/home');
    await expect(page.locator('[data-testid="home-greeting"] img')).toHaveCount(0);
    expect(await page.evaluate(() => (window as unknown as { __xss?: number }).__xss)).toBeUndefined();
  });

  test.describe('phone (390px)', () => {
    test.use({ viewport: { width: 390, height: 844 } });

    test('home and profile fit without horizontal overflow, targets are at least 44px', async ({ page }) => {
      for (const path of ['/home', '/profile']) {
        await page.goto(path);
        await page.waitForSelector('h1');
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        expect(overflow).toBeLessThanOrEqual(1);
      }
      await page.goto('/home');
      for (const id of ['nav-home', 'nav-topics', 'user-chip']) {
        const box = await page.getByTestId(id).boundingBox();
        expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);
        expect(box?.width ?? 0).toBeGreaterThanOrEqual(44);
      }
      const action = await page.getByTestId('home-card-topic').getByRole('link').boundingBox();
      expect(action?.height ?? 0).toBeGreaterThanOrEqual(44);
    });
  });
});
