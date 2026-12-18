import { expect, test } from './fixtures';

const PORT = Number(process.env.PW_PORT ?? 4173);
const PRIMARY_URL = `http://127.0.0.1:${Number(process.env.PW_PRIMARY_PORT ?? PORT + 20)}`;
const MIDDLE_URL = `http://127.0.0.1:${Number(process.env.PW_MIDDLE_PORT ?? PORT + 30)}`;

const VIEWPORTS = [
  { name: 'phone', width: 390, height: 800 },
  { name: 'tablet', width: 820, height: 1100 },
  { name: 'desktop', width: 1280, height: 900 },
];

test.describe('primary colorful notebook design', () => {
  test.use({ baseURL: PRIMARY_URL });

  test('the logo is the fox-head image plus live text, named for assistive technology', async ({ page }) => {
    await page.goto('/home');
    const lockup = page.locator('.cx-logo-lockup').first();
    await expect(lockup).toHaveAttribute('role', 'img');
    await expect(lockup).toHaveAttribute('aria-label', 'חשבוניקס');
    // the header's fox is its own link (to my fox) next to the lockup
    await expect(page.locator('.cx-brand a.cx-fox-entry img.cx-logo-mark')).toBeVisible();
    await expect(lockup.locator('.cx-logo-word')).toHaveText('חשבוניקס');
    await expect(lockup.locator('img')).toHaveCount(0);
    const weight = await lockup.locator('.cx-logo-word').evaluate((node) => getComputedStyle(node).fontWeight);
    expect(weight).toBe('800');
  });

  test('calm: three tabs, a labelled trophy, flat surfaces and one main route card on home', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto('/topics');
    await expect(page.getByTestId('nav-achievements')).toHaveCount(0);
    await expect(page.getByTestId('trophy-link')).toContainText('ההישגים שלי');
    await expect(page.getByTestId('user-chip')).toBeVisible();
    const primaryShadow = await page.locator('.btn-primary').first().evaluate((node) => getComputedStyle(node).boxShadow);
    expect(primaryShadow).toBe('none');
    const bodyImage = await page.evaluate(() => getComputedStyle(document.body).backgroundImage);
    expect(bodyImage).toBe('none');
    await page.goto('/home');
    await expect(page.getByTestId('home-card-topic')).toHaveClass(/cx-calm-main/);
    await expect(page.locator('.cx-calm-card')).toHaveCount(2);
    await expect(page.locator('.cx-tennis-scene')).toHaveCount(0);
    const main = await page.getByTestId('home-card-topic').evaluate((node) => {
      const style = getComputedStyle(node);
      return { shadow: style.boxShadow, border: style.borderTopWidth };
    });
    expect(main).toEqual({ shadow: 'none', border: '1px' });
    const tops = await page.evaluate(() => ({ doc: document.scrollingElement!.scrollHeight - innerHeight }));
    expect(tops.doc).toBeLessThanOrEqual(1);
  });

  test('calm orange: exercise card top border, tag and trophy are orange, the rest stays sage', async ({ page }) => {
    await page.goto('/grade/4/multiplication/multiplication-tables?count=5&start=1');
    const card = page.locator('.tr-question').first();
    await expect(card).toBeVisible();
    const top = await card.evaluate((node) => {
      const style = getComputedStyle(node);
      return { colour: style.borderTopColor, width: style.borderTopWidth };
    });
    expect(top).toEqual({ colour: 'rgb(244, 171, 96)', width: '4px' });
    const tag = await page.locator('.tr-prompt').first().evaluate((node) => getComputedStyle(node).backgroundColor);
    expect(tag).toBe('rgb(255, 240, 223)');
    const trophy = await page.locator('.cx-trophy-link svg').first().evaluate((node) => getComputedStyle(node).color);
    expect(trophy).toBe('rgb(220, 140, 53)');
  });

  test('the logo follows the language and the tab icon is the new mark', async ({ page }) => {
    await page.goto('/home');
    await expect(page.locator('link[rel="icon"][type="image/png"]').first()).toHaveAttribute('href', '/brand/primary/cheshbonix-favicon-32.png');
    for (const file of ['cheshbonix-favicon-32.png', 'cheshbonix-fox-head.png', 'mathletica-icon-512.png', 'apple-touch-icon.png']) {
      const res = await page.request.get(`/brand/primary/${file}`);
      expect(res.ok()).toBe(true);
    }
    await expect(page.locator('.cx-logo-mark').first()).toHaveAttribute('src', '/brand/primary/cheshbonix-fox-head.png');
    await page.locator('.language-switcher').first().click();
    await expect(page.locator('.cx-logo-lockup').first()).toHaveAttribute('aria-label', 'Cheshbonix');
    await expect(page.locator('.cx-logo-word').first()).toHaveText('Cheshbonix');
  });

  test('the teal palette applies and the subject tones collapse into one calm set', async ({ page }) => {
    await page.goto('/home');
    const colour = await page
      .getByTestId('home-topic-start')
      .evaluate((node) => getComputedStyle(node).backgroundColor);
    expect(colour).toBe('rgb(57, 115, 110)');
    await page.goto('/topics');
    await page.getByRole('button', { name: "כיתה ד'", exact: true }).click();
    const card = page.getByTestId('topic-card-multiplication');
    await expect(card).toHaveAttribute('data-subject', 'multiply');
    await expect(page.getByTestId('topic-card-fractionsPart1')).toHaveAttribute('data-subject', 'fractions');
    const line = await card.evaluate((node) => getComputedStyle(node).borderInlineStartColor);
    expect(line).toBe('rgb(219, 225, 219)');
    await card.click();
    await expect(page.locator('#topics-panel')).toHaveAttribute('data-subject', 'multiply');
  });

  for (const viewport of VIEWPORTS) {
    test.describe(`${viewport.name} ${viewport.width}px`, () => {
      test.use({ viewport: { width: viewport.width, height: viewport.height } });

      for (const path of ['/', '/home', '/topics', '/exam', '/activity', '/profile']) {
        test(`no horizontal overflow on ${path}`, async ({ page }) => {
          await page.goto(path);
          await page.waitForSelector('h1');
          const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
          expect(overflow).toBeLessThanOrEqual(1);
          const logo = await page.locator('.cx-logo-lockup').first().boundingBox();
          expect(logo).not.toBeNull();
          expect((logo?.x ?? -1) >= 0 && (logo?.x ?? 0) + (logo?.width ?? 0) <= viewport.width + 1).toBe(true);
        });
      }

      test('a practice question card carries its subject tone without overflowing', async ({ page }) => {
        await page.goto('/grade/4/multiplication/multiplication-tables?count=5&start=1');
        const card = page.locator('.tr-question').first();
        await expect(card).toBeVisible();
        await expect(page.locator('.cx-shell[data-subject="multiply"]')).toHaveCount(1);
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        expect(overflow).toBeLessThanOrEqual(1);
      });
    });
  }
});

test.describe('other bands are not recoloured', () => {
  test('the middle band keeps its dark shell and its own logo', async ({ page }) => {
    await page.goto(`${MIDDLE_URL}/`);
    await page.waitForSelector('h1');
    await expect(page.locator('.cx-logo-lockup')).toHaveCount(0);
    const dataBand = await page.evaluate(() => document.documentElement.dataset.band);
    expect(dataBand).toBe('middle');
    const pseudo = await page.evaluate(() => getComputedStyle(document.body, '::before').content);
    expect(pseudo === 'none' || pseudo === 'normal').toBe(true);
  });
});
