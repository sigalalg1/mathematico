import { expect, test as base } from '@playwright/test';

export type { Locator, Page } from '@playwright/test';
export { expect };

/**
 * Route pages are lazy chunks, so right after a navigation the app can still be
 * showing its loading fallback ("route-loading"). Specs act on the page as soon
 * as `goto` resolves, so this `test` makes `goto` and `reload` also wait until
 * the app has rendered something and the fallback is gone.
 */
export const test = base.extend({
  page: async ({ page }, provide) => {
    const settle = async () => {
      await page.waitForFunction(() => (document.getElementById('root')?.childElementCount ?? 0) > 0);
      await page.getByTestId('route-loading').waitFor({ state: 'detached' });
    };
    const goto = page.goto.bind(page);
    page.goto = async (...args: Parameters<typeof goto>) => {
      const response = await goto(...args);
      await settle();
      return response;
    };
    const reload = page.reload.bind(page);
    page.reload = async (...args: Parameters<typeof reload>) => {
      const response = await reload(...args);
      await settle();
      return response;
    };
    await provide(page);
  },
});
