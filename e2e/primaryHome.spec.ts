import { expect, test } from './fixtures';

const PORT = Number(process.env.PW_PORT ?? 4173);
const PRIMARY_URL = `http://127.0.0.1:${Number(process.env.PW_PRIMARY_PORT ?? PORT + 20)}`;

test.describe('primary home (/home) and profile (/profile)', () => {
  test.use({ baseURL: PRIMARY_URL });

  test('two big choices: practice opens the topic list, test prep opens the exam builder', async ({ page }) => {
    await page.goto('/home');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('במה מתאמנים היום?');
    await expect(page.getByTestId('home-greeting')).toHaveCount(0);
    await expect(page.getByRole('navigation', { name: 'דרכים להתאמן' }).getByRole('link')).toHaveCount(2);
    await expect(page.getByTestId('home-exam')).toHaveAttribute('href', '/exam');
    await expect(page.getByTestId('nav-exam')).toBeHidden();
    await page.getByTestId('home-practice').click();
    await expect(page).toHaveURL(/\/topics$/);
    await expect(page.getByTestId('nav-exam')).toHaveAttribute('href', '/exam');
  });

  test('a guest is asked for a name on home; saving it greets them and shows it in the chip', async ({ page }) => {
    await page.goto('/home');
    await expect(page.getByTestId('home-name-save')).toBeDisabled();
    await page.getByLabel('איך קוראים לך?').fill('  נועה  ');
    await page.getByTestId('home-name-save').click();
    await expect(page.getByTestId('home-greeting')).toContainText('היי נועה, טוב שבאת');
    await expect(page.getByTestId('home-name-prompt')).toHaveCount(0);
    await expect(page.getByTestId('user-chip')).toHaveAccessibleName('הפרופיל שלי: נועה');
    await expect(page.getByTestId('header-me').getByTestId('fox-stage-mini')).toBeVisible();
    await page.reload();
    await expect(page.getByTestId('home-greeting')).toContainText('נועה');
    await expect(page.getByTestId('home-name-prompt')).toHaveCount(0);
  });

  test('nickname: save on the profile page, then it greets on home and in the chip', async ({ page }) => {
    await page.goto('/home');
    await page.getByTestId('user-chip').click();
    await page.getByTestId('user-menu-profile').click();
    await expect(page).toHaveURL(/\/profile$/);
    await expect(page.getByTestId('profile-nickname-privacy')).toBeVisible();
    await page.getByTestId('profile-nickname').fill('  נועה  ');
    await page.getByTestId('profile-save').click();
    await expect(page).toHaveURL(/\/home$/);
    await expect(page.getByTestId('user-chip')).toHaveAccessibleName('הפרופיל שלי: נועה');
    await expect(page.getByTestId('home-greeting')).toContainText('היי נועה, טוב שבאת');
    // Persists across a reload (guest: this device).
    await page.reload();
    await expect(page.getByTestId('home-greeting')).toContainText('נועה');
  });

  test('the nickname is shown as text, never as markup', async ({ page }) => {
    await page.goto('/profile');
    await page.getByTestId('profile-nickname').fill('<img src=x onerror=window.__xss=1>');
    await page.getByTestId('profile-save').click();
    await expect(page).toHaveURL(/\/home$/);
    await page.goto('/home');
    await expect(page.locator('[data-testid="home-greeting"] img')).toHaveCount(0);
    expect(await page.evaluate(() => (window as unknown as { __xss?: number }).__xss)).toBeUndefined();
  });

  test('saving from a page opened through the user chip returns to that page', async ({ page }) => {
    await page.goto('/grade/4');
    await page.getByTestId('user-chip').click();
    await page.getByTestId('user-menu-profile').click();
    await expect(page).toHaveURL(/\/profile$/);
    await page.getByTestId('profile-nickname').fill('דנה');
    await page.getByTestId('profile-save').click();
    await expect(page).toHaveURL(/\/grade\/4$/);
    await expect(page.getByTestId('user-chip')).toHaveAccessibleName('הפרופיל שלי: דנה');
  });

  test('the profile menu: opens from the chip, Escape closes it, an outside tap closes it', async ({ page }) => {
    await page.goto('/topics');
    const chip = page.getByTestId('user-chip');
    await chip.click();
    await expect(chip).toHaveAttribute('aria-expanded', 'true');
    await expect(page.getByRole('menu')).toBeVisible();
    await expect(page.getByTestId('user-menu-profile')).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('menu')).toHaveCount(0);
    await expect(chip).toBeFocused();
    await chip.click();
    await page.locator('h1').click();
    await expect(page.getByRole('menu')).toHaveCount(0);
  });

  test('saving on a directly opened profile page lands on home', async ({ page }) => {
    await page.goto('/profile');
    await page.getByTestId('profile-save').click();
    await expect(page).toHaveURL(/\/home$/);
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
      await page.goto('/topics');
      for (const id of ['nav-home', 'nav-topics', 'user-chip']) {
        const box = await page.getByTestId(id).boundingBox();
        expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);
        expect(box?.width ?? 0).toBeGreaterThanOrEqual(44);
      }
      await page.goto('/home');
      for (const id of ['home-practice', 'home-exam']) {
        const action = await page.getByTestId(id).boundingBox();
        expect(action?.height ?? 0).toBeGreaterThanOrEqual(44);
      }
    });
  });

  for (const [width, height] of [[1280, 720], [1280, 650], [1440, 800], [1024, 700], [820, 1180], [1180, 820]]) {
    test(`the landing page fits the window without page scroll at ${width}x${height}`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await page.goto('/');
      await page.waitForSelector('h1');
      const extra = await page.evaluate(() => (document.scrollingElement?.scrollHeight ?? 0) - window.innerHeight);
      expect(extra).toBeLessThanOrEqual(1);
      await expect(page.getByTestId('home-name-prompt')).toBeInViewport();
      await expect(page.getByTestId('home-practice')).toBeInViewport();
      await expect(page.getByTestId('home-exam')).toBeInViewport();
      await expect(page.getByTestId('home-parents-link')).toBeInViewport();
    });
  }
  test.describe('visible sign in and account card (#147)', () => {
    // Accounts exist only in builds with Supabase env vars; the unconfigured build must show nothing new in the header.
    async function accountsConfigured(page: import('@playwright/test').Page): Promise<boolean> {
      await page.goto('/profile');
      await page.waitForSelector('[data-testid="profile-page"]');
      return (await page.getByTestId('profile-account-unavailable').count()) === 0;
    }

    for (const [width, height] of [[1280, 720], [390, 844], [360, 740]]) {
      test(`guest: header link (if accounts exist), account card, no overflow or page scroll at ${width}x${height}`, async ({ page }) => {
        await page.setViewportSize({ width, height });
        const configured = await accountsConfigured(page);
        await expect(page.getByRole('heading', { name: 'חשבון' })).toBeVisible();
        if (configured) {
          await expect(page.getByText('אתם מתאמנים כאורחים במכשיר הזה')).toBeVisible();
          await expect(page.getByTestId('profile-signin')).toHaveAttribute('href', '/account');
          await expect(page.getByTestId('profile-signup')).toHaveAttribute('href', '/account?mode=signUp');
          // Desktop pages are scaled to fit the window (useFitToWindow), so 44px is asserted on phones only.
          if (width < 1024) for (const id of ['profile-signin', 'profile-signup']) expect((await page.getByTestId(id).boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(44);
        } else {
          await expect(page.getByTestId('header-signin')).toHaveCount(0);
        }
        for (const path of ['/home', '/profile', '/topics']) {
          await page.goto(path);
          await page.waitForSelector('h1');
          if (configured) {
            const link = page.getByTestId('header-signin');
            await expect(link).toBeVisible();
            await expect(link).toHaveAttribute('href', '/account');
            const box = await link.boundingBox();
            if (width < 1024) expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);
            await expect(page.getByTestId('user-chip')).toBeVisible();
          }
          const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
          expect(overflow).toBeLessThanOrEqual(1);
        }
        if (width >= 1024) {
          await page.goto('/profile');
          await page.waitForSelector('h1');
          await expect
            .poll(() => page.evaluate(() => (document.scrollingElement?.scrollHeight ?? 0) - window.innerHeight))
            .toBeLessThanOrEqual(1);
        }
      });
    }
  });
});

test.describe('primary home on a phone (issue #167)', () => {
  test.use({ baseURL: PRIMARY_URL });

  const PHONES = [
    [360, 740],
    [390, 844],
    [400, 1188],
    [430, 932],
  ] as const;

  for (const [width, height] of PHONES) {
    test(`cards are whole, readable and tappable at ${width}x${height}`, async ({ page }) => {
      const at = new Date(Date.now() - 3_600_000).toISOString();
      await page.addInitScript((sessions) => localStorage.setItem('mathematico-guest-activity', sessions), JSON.stringify([
        { id: 's1', userId: null, gameId: 'multiplicationTables', startedAt: at, completedAt: at, questionsCount: 5, correctCount: 3, mistakes: [] },
      ]));
      await page.setViewportSize({ width, height });
      await page.goto('/home');
      await page.waitForSelector('h1');
      await page.waitForTimeout(500);

      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow).toBeLessThanOrEqual(1);

      for (const id of ['home-name-prompt', 'home-practice', 'home-exam']) {
        const card = page.getByTestId(id);
        await expect(card).toBeVisible();
        const box = await card.boundingBox();
        expect(box, id).not.toBeNull();
        // Whole card inside the width, and tall enough to hold its content (nothing squashed or cut).
        expect(box!.x, id).toBeGreaterThanOrEqual(-1);
        expect(box!.x + box!.width, id).toBeLessThanOrEqual(width + 1);
        expect(box!.height, id).toBeGreaterThan(90);
        expect(box!.width, id).toBeGreaterThan(width * 0.8);
        const clipped = await card.evaluate((el) => el.scrollHeight - el.clientHeight);
        expect(clipped, id).toBeLessThanOrEqual(1);
      }

      // The header tools (profile chip with my fox, tokens, trophy) stay inside the width and tappable.
      for (const id of ['user-chip', 'header-fox-tokens', 'trophy-link']) {
        const box = await page.getByTestId(id).boundingBox();
        expect(box, id).not.toBeNull();
        expect(box!.x, id).toBeGreaterThanOrEqual(0);
        expect(box!.x + box!.width, id).toBeLessThanOrEqual(width);
        expect(box!.height, id).toBeGreaterThanOrEqual(44);
      }
      await expect(page.getByTestId('header-token-count')).toHaveText(/^\d+$/);
      // The tools share the logo row.
      const rows = await page.evaluate(() => {
        const top = (sel: string) => document.querySelector(sel)!.getBoundingClientRect().top;
        return { brand: top('.cx-brand'), me: top('.cx-me') };
      });
      expect(Math.abs(rows.brand - rows.me)).toBeLessThan(20);
      // The menu stays inside the screen.
      await page.getByTestId('user-chip').click();
      const menu = await page.getByRole('menu').boundingBox();
      expect(menu!.x).toBeGreaterThanOrEqual(0);
      expect(menu!.x + menu!.width).toBeLessThanOrEqual(width);
    });
  }
});
