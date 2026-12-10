import { expect, test, type Page } from '@playwright/test';
import he from '../src/i18n/locales/he/fragments/legal.json' with { type: 'json' };
import en from '../src/i18n/locales/en/fragments/legal.json' with { type: 'json' };

const copy = { he, en } as const;
const placeholderStart = { he: '[נא להשלים:', en: '[Please complete:' } as const;

async function openAs(page: Page, language: 'he' | 'en', path: string) {
  await page.addInitScript((lng) => localStorage.setItem('mathematico-language', lng), language);
  await page.goto(path);
}

for (const language of ['he', 'en'] as const) {
  const strings = copy[language];

  test(`sign-up needs the parent/guardian consent box (${language})`, async ({ page }) => {
    await openAs(page, language, '/account');
    await expect(page.locator('html')).toHaveAttribute('dir', language === 'he' ? 'rtl' : 'ltr');

    // Sign-in has no consent box.
    await expect(page.locator('input[type="checkbox"]')).toHaveCount(0);

    await page.locator('.account-tab').nth(1).click();
    const box = page.locator('.account-consent-row input[type="checkbox"]');
    await expect(box).toBeVisible();
    await expect(box).not.toBeChecked();
    await expect(box).toHaveAccessibleName(/.+/);

    // The consent text links to both documents and shows no raw keys.
    const label = page.locator('.account-consent-row');
    await expect(label.locator('a[href="/terms"]')).toBeVisible();
    await expect(label.locator('a[href="/privacy"]')).toBeVisible();
    expect(await label.innerText()).not.toMatch(/auth\.|legal\./);

    await page.locator('.account-form input[type="email"]').fill('kid@example.com');
    await page.locator('.account-form input[type="password"]').fill('0000');
    const submit = page.locator('.account-form button[type="submit"]');
    if (await submit.isEnabled()) {
      // Accounts are configured in this build: the submit is blocked with a message.
      await submit.click();
      const alert = page.getByRole('alert').filter({ hasText: strings.auth.consentRequired });
      await expect(alert).toBeVisible();
      await expect(box).toHaveAttribute('aria-invalid', 'true');
      await box.check();
      await expect(alert).toHaveCount(0);
    } else {
      // Guest-only build (no Supabase env vars): sign-up cannot be submitted at all.
      await expect(submit).toBeDisabled();
    }
  });

  for (const route of ['privacy', 'terms'] as const) {
    test(`/${route} shows the draft note and placeholders at 360px (${language})`, async ({ page }) => {
      await page.setViewportSize({ width: 360, height: 740 });
      await openAs(page, language, `/${route}`);

      await expect(page.getByRole('heading', { level: 1, name: strings.legal[route].title })).toBeVisible();
      await expect(page.getByRole('note')).toHaveText(strings.legal.draftNote);
      await expect(page.locator('.legal-section').first()).toBeVisible();

      const text = await page.locator('main').innerText();
      expect(text).toContain(placeholderStart[language]);
      expect(text).not.toMatch(/\b(legal|auth)\.[a-zA-Z]+/);

      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow).toBeLessThanOrEqual(0);
    });
  }
}

test('the home page links to the privacy policy and terms; the delete section is hidden from guests', async ({ page }) => {
  await openAs(page, 'he', '/');
  const nav = page.getByRole('navigation', { name: he.legal.footerNavLabel });
  await expect(nav.getByRole('link', { name: he.legal.privacyLink })).toHaveAttribute('href', '/privacy');
  await expect(nav.getByRole('link', { name: he.legal.termsLink })).toHaveAttribute('href', '/terms');

  await page.goto('/account');
  await expect(page.getByText(he.legal.deleteAccount.title)).toHaveCount(0);
});
