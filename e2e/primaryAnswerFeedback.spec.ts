import { expect, test } from './fixtures';

const PORT = Number(process.env.PW_PORT ?? 4173);
const PRIMARY_URL = `http://127.0.0.1:${Number(process.env.PW_PRIMARY_PORT ?? PORT + 20)}`;

test.describe('primary answer feedback switches (/profile)', () => {
  test.use({ baseURL: PRIMARY_URL });

  test('sound and vibration default on, switch off at once and stay off after a reload', async ({ page }) => {
    await page.goto('/profile');
    const sound = page.getByTestId('profile-soundEnabled');
    const vibration = page.getByTestId('profile-vibrationEnabled');
    await expect(sound).toBeChecked();
    await expect(vibration).toBeChecked();

    await sound.uncheck();
    await expect(page.getByTestId('profile-status')).toContainText('נשמר');
    await page.reload();
    await expect(page.getByTestId('profile-soundEnabled')).not.toBeChecked();
    await expect(page.getByTestId('profile-vibrationEnabled')).toBeChecked();
    const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('mathematico-guest-profile') ?? '{}') as Record<string, unknown>);
    expect(stored.soundEnabled).toBe(false);
  });
});
