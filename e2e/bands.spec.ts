import { expect, test, type Page } from './fixtures';

// Same derivation as playwright.config.ts: each band is its own build, served on its own port.
const PORT = Number(process.env.PW_PORT ?? 4173);
const DEFAULT_URL = `http://127.0.0.1:${PORT}`;
const PRIMARY_URL = `http://127.0.0.1:${Number(process.env.PW_PRIMARY_PORT ?? PORT + 20)}`;
const MIDDLE_URL = `http://127.0.0.1:${Number(process.env.PW_MIDDLE_PORT ?? PORT + 30)}`;

const GRADE_7_ACTIVITY = '/grade/7/signed-numbers/addition';

/** The grade ids listed on the home screen's "choose a grade" section. */
async function listedGrades(page: Page, path = '/'): Promise<number[]> {
  await page.goto(path);
  const section = page.locator('section[aria-labelledby="home-grades"]');
  await expect(section.getByRole('link').first()).toBeVisible();
  const hrefs = await section.getByRole('link').evaluateAll((links) => links.map((link) => link.getAttribute('href') ?? ''));
  return hrefs.map((href) => Number(href.replace('/grade/', '')));
}

test.describe('primary app (VITE_BAND=primary)', () => {
  test.use({ baseURL: PRIMARY_URL });

  test('lists only grades 1-6 and carries the primary name and manifest', async ({ page, request }) => {
    // The primary home is the welcome screen; grades are listed on /start.
    const grades = await listedGrades(page, '/start');
    expect(grades.length).toBeGreaterThan(0);
    expect(grades.every((grade) => grade >= 1 && grade <= 6)).toBe(true);
    expect(grades).toContain(4);
    await expect(page).toHaveTitle('חשבוניקס');
    await expect(page.locator('html')).toHaveAttribute('data-band', 'primary');

    const manifest = (await (await request.get('/manifest.webmanifest')).json()) as Record<string, unknown>;
    expect(manifest.name).toBe('חשבוניקס');
    expect(manifest.start_url).toBe('/');
    expect(manifest.scope).toBe('/');
    const sw = await (await request.get('/sw.js')).text();
    expect(sw).toContain('mathletica-primary-shell-');
  });

  test('welcome screen: both entry paths, parents entry, and the start path leads to grade selection', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('ביטחון');
    await expect(page.getByTestId('path-start')).toBeVisible();
    // The skills check is not implemented: it must not be a live link.
    await expect(page.getByTestId('path-skills')).toHaveAttribute('aria-disabled', 'true');
    await expect(page.getByTestId('path-skills').getByRole('link')).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'כניסה להורים' })).toHaveAttribute('href', '/account');
    // "Start practising" opens the in-app home; its "specific topic" card leads to grade selection.
    await page.getByTestId('path-start').click();
    await expect(page).toHaveURL(/\/home$/);
    await page.getByTestId('home-card-topic').getByRole('link').click();
    // Part 2: the card lands on the practice-by-topic picker; the older grade-first path stays at /start.
    await expect(page).toHaveURL(/\/topics$/);
    await page.goto('/start');
    await page.getByRole('link', { name: /כיתה ד/ }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'בחרו נושא' })).toBeVisible();
  });

  test('a direct Grade 7 URL shows the other-app page', async ({ page }) => {
    await page.goto(GRADE_7_ACTIVITY);
    await expect(page.getByTestId('other-app-page')).toBeVisible();
    await page.goto('/grade/7');
    await expect(page.getByTestId('other-app-page')).toBeVisible();
  });

  test('full practice flow: topic -> setup -> answer (right and wrong) -> finish -> summary', async ({ page }) => {
    await page.goto('/start');
    await page.getByRole('link', { name: /כיתה ד/ }).click();
    await page.goto('/grade/4/multiplication/multiplication-tables');
    await page.getByTestId('tr-count-5').click();
    await page.getByTestId('tr-start').click();

    const answer = async (correct: boolean) => {
      const fact = (await page.getByTestId('tr-question').locator('.tr-fact').innerText()).replace(/\s+/g, '');
      const [, a, b] = fact.match(/(\d+)\D+(\d+)/) ?? [];
      const right = String(Number(a) * Number(b));
      if (correct) {
        await page.getByTestId(`tr-option-${right}`).click();
        // Feedback carries text (and a CSS icon), not just colour.
        await expect(page.locator('.tr-feedback[data-outcome="correct"]')).toContainText('נכון');
      } else {
        const ids = await page.locator('[data-testid^="tr-option-"]').evaluateAll((els) => els.map((e) => e.getAttribute('data-testid') ?? ''));
        await page.getByTestId(ids.find((id) => id !== `tr-option-${right}`) ?? '').click();
        await expect(page.locator('.tr-feedback[data-outcome="wrong"]')).toContainText('התשובה היא');
        await expect(page.getByTestId('tr-question')).toBeVisible();
      }
    };

    await answer(false);
    // The wrong answer returns to the same question for a retry.
    for (let i = 0; i < 5; i += 1) {
      await answer(true);
      if (i < 4) await expect(page.locator('.tr-progress-text')).toContainText(`${i + 2}/5`);
    }
    await expect(page.getByTestId('tr-results')).toBeVisible();
    await expect(page.getByTestId('tr-step-line')).toContainText('צעד קדימה');
    await expect(page.getByRole('button', { name: 'עוד אימון' })).toBeVisible();
  });

  test('sign-up keeps the parental-consent checkbox and the welcome card', async ({ page }) => {
    await page.goto('/account?mode=signUp');
    await expect(page.getByTestId('auth-hero')).toBeVisible();
    await expect(page.getByRole('checkbox')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'יוצרים חשבון משפחתי' })).toBeVisible();
  });

  test('a Grade 4 activity still opens', async ({ page }) => {
    await page.goto('/grade/4/multiplication/multiplication-tables');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.getByTestId('other-app-page')).toHaveCount(0);
  });
});

test.describe('middle app (VITE_BAND=middle)', () => {
  test.use({ baseURL: MIDDLE_URL });

  test('lists only grades 7-9 and carries the middle name and manifest', async ({ page, request }) => {
    const grades = await listedGrades(page);
    expect(grades).toEqual([7]);
    await expect(page).toHaveTitle('Mathletica חטיבה');
    await expect(page.locator('html')).toHaveAttribute('data-band', 'middle');

    const manifest = (await (await request.get('/manifest.webmanifest')).json()) as Record<string, unknown>;
    expect(manifest.name).toBe('Mathletica חטיבה');
    const sw = await (await request.get('/sw.js')).text();
    expect(sw).toContain('mathletica-middle-shell-');
  });

  test('a Grade 7 activity opens, a Grade 4 URL shows the other-app page', async ({ page }) => {
    await page.goto(GRADE_7_ACTIVITY);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.getByTestId('other-app-page')).toHaveCount(0);
    await page.goto('/grade/4/multiplication');
    await expect(page.getByTestId('other-app-page')).toBeVisible();
  });
});

test.describe('default build (no band)', () => {
  test.use({ baseURL: DEFAULT_URL });

  test('still lists every grade and keeps the original manifest', async ({ page, request }) => {
    const grades = await listedGrades(page);
    expect(grades).toContain(4);
    expect(grades).toContain(7);
    await expect(page).toHaveTitle('Mathletica');
    await expect(page.locator('html')).not.toHaveAttribute('data-band', /.+/);

    const manifest = (await (await request.get('/manifest.webmanifest')).json()) as Record<string, unknown>;
    expect(manifest.name).toBe('Mathletica');
    const sw = await (await request.get('/sw.js')).text();
    expect(sw).toContain("'mathletica-shell-'");
  });

  test('Grade 7 and Grade 4 routes both open', async ({ page }) => {
    await page.goto(GRADE_7_ACTIVITY);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await page.goto('/grade/4/multiplication/multiplication-tables');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.getByTestId('other-app-page')).toHaveCount(0);
  });
});
