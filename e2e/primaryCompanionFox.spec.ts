import { expect, test, type Page } from './fixtures';

const PORT = Number(process.env.PW_PORT ?? 4173);
const PRIMARY_URL = `http://127.0.0.1:${Number(process.env.PW_PRIMARY_PORT ?? PORT + 20)}`;
const MIDDLE_URL = `http://127.0.0.1:${Number(process.env.PW_MIDDLE_PORT ?? PORT + 30)}`;

const PRACTICE = '/grade/4/multiplication/multiplication-tables?count=5&start=1';
const EXAM = '/exam?start=personal&grade=4';
const VIEWPORTS = [
  { width: 1280, height: 720 },
  { width: 1024, height: 768 },
  { width: 390, height: 844 },
] as const;

/** Boxes of everything the child reads or presses on the screen (the companion must not cover any of it). */
async function contentBoxes(page: Page) {
  return page.evaluate(() => {
    const selector = 'main button, main input, main a, .tr-prompt, .tr-fact, .tr-question, [data-testid="exam-skip"]';
    return [...document.querySelectorAll<HTMLElement>(selector)]
      .map((el) => ({ name: el.getAttribute('data-testid') ?? el.className, rect: el.getBoundingClientRect(), shown: el.offsetParent !== null }))
      .filter((item) => item.shown && item.rect.width > 0 && item.rect.height > 0)
      .map((item) => ({ name: String(item.name), x: item.rect.x, y: item.rect.y, w: item.rect.width, h: item.rect.height }));
  });
}

async function expectNoOverlap(page: Page) {
  const fox = page.getByTestId('companion-fox');
  await expect(fox).toBeAttached();
  const box = (await fox.boundingBox())!;
  expect(box.width).toBeGreaterThan(40);
  for (const item of await contentBoxes(page)) {
    const overlaps = box.x < item.x + item.w && box.x + box.width > item.x && box.y < item.y + item.h && box.y + box.height > item.y;
    expect(overlaps, `companion (${JSON.stringify(box)}) covers ${item.name}`).toBe(false);
  }
}

test.describe('primary practice companion fox', () => {
  test.use({ baseURL: PRIMARY_URL });

  for (const viewport of VIEWPORTS) {
    test(`present, decorative, no overlap, no scroll on practice and exam at ${viewport.width}x${viewport.height}`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await page.goto(PRACTICE);
      await expect(page.getByTestId('tr-meta')).toBeVisible();
      const fox = page.getByTestId('companion-fox');
      await expect(fox).toHaveAttribute('aria-hidden', 'true');
      expect(await fox.evaluate((el) => getComputedStyle(el).pointerEvents)).toBe('none');
      await page.waitForTimeout(400);
      await expectNoOverlap(page);
      await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
      await expectNoOverlap(page);
      await page.evaluate(() => window.scrollTo(0, 0));
      if (viewport.width > 600) expect(await page.evaluate(() => (document.scrollingElement?.scrollHeight ?? 0) - window.innerHeight)).toBeLessThanOrEqual(1);
      if (viewport.width === 390) await page.screenshot({ path: '/private/tmp/claude-501/s/737998264711/scratchpad/companion-practice-390.png' });
      if (viewport.width === 1280) await page.screenshot({ path: '/private/tmp/claude-501/s/737998264711/scratchpad/companion-practice-1280.png' });

      await page.goto(EXAM);
      await expect(page.getByTestId('exam-skip')).toBeVisible();
      await page.waitForTimeout(400);
      await expectNoOverlap(page);
      await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
      await expectNoOverlap(page);
      await page.evaluate(() => window.scrollTo(0, 0));
      if (viewport.width > 600) expect(await page.evaluate(() => (document.scrollingElement?.scrollHeight ?? 0) - window.innerHeight)).toBeLessThanOrEqual(1);
      if (viewport.width === 390) await page.screenshot({ path: '/private/tmp/claude-501/s/737998264711/scratchpad/companion-exam-390.png' });
    });
  }

  test('the profile switch turns it off, persists across reloads and turns it back on', async ({ page }) => {
    await page.goto(PRACTICE);
    await expect(page.getByTestId('companion-fox')).toBeVisible();
    await page.goto('/profile');
    const toggle = page.getByTestId('profile-companionFox');
    await expect(toggle).toBeChecked();
    await expect(page.getByRole('switch', { name: 'השועל מלווה אותי בתרגול' })).toBeVisible();
    await toggle.uncheck();
    await page.reload();
    await expect(page.getByTestId('profile-companionFox')).not.toBeChecked();
    await page.goto(PRACTICE);
    await expect(page.getByTestId('tr-meta')).toBeVisible();
    await expect(page.getByTestId('companion-fox')).toHaveCount(0);
    await page.goto(EXAM);
    await expect(page.getByTestId('exam-skip')).toBeVisible();
    await expect(page.getByTestId('companion-fox')).toHaveCount(0);
    await page.goto('/profile');
    await page.getByTestId('profile-companionFox').check();
    await page.goto(PRACTICE);
    await expect(page.getByTestId('companion-fox')).toBeVisible();
  });

  test('static under reduced motion', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(PRACTICE);
    await expect(page.getByTestId('companion-fox')).toHaveAttribute('data-reduced', 'true');
  });
});

test.describe('middle band', () => {
  test.use({ baseURL: MIDDLE_URL });

  test('has no companion fox on a practice screen', async ({ page }) => {
    await page.goto('/grade/7/signed-numbers/which-is-greater?start=1');
    await page.waitForSelector('h1');
    await page.waitForTimeout(500);
    await expect(page.getByTestId('companion-fox')).toHaveCount(0);
  });
});
