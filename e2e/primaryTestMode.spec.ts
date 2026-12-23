import { expect, test, type Page } from './fixtures';

const PORT = Number(process.env.PW_PORT ?? 4173);
const PRIMARY_URL = `http://127.0.0.1:${Number(process.env.PW_PRIMARY_PORT ?? PORT + 20)}`;
const MIDDLE_URL = `http://127.0.0.1:${Number(process.env.PW_MIDDLE_PORT ?? PORT + 30)}`;
const SHOTS = process.env.TESTMODE_SHOTS_DIR;

const panel = (page: Page) => page.getByTestId('testmode-panel');
const open = async (page: Page) => {
  await page.getByTestId('testmode-toggle').click();
  await expect(page.getByTestId('testmode-toggle')).toHaveAttribute('aria-expanded', 'true');
};
const status = (page: Page) => page.getByTestId('testmode-status');
const overflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);

/** A 5-question exam from one grade 1 activity, started from the composer. */
async function startExam(page: Page) {
  await page.goto('/exam');
  await page.getByTestId('exam-pick-g1Match').check();
  await page.getByTestId('exam-options-toggle').click();
  await page.getByRole('group', { name: 'מספר שאלות' }).getByRole('button', { name: '5', exact: true }).click();
  await page.getByTestId('exam-start').click();
  await expect(page.getByTestId('exam-run')).toBeVisible();
}

test.describe('primary test mode (?test=1)', () => {
  test.use({ baseURL: PRIMARY_URL });

  test('absent by default, present with ?test=1, kept across navigation and reload, gone with ?test=0', async ({ page }) => {
    await page.goto('/home');
    await expect(page.locator('body')).toBeVisible();
    await expect(panel(page)).toHaveCount(0);

    await page.goto('/home?test=1');
    await expect(panel(page)).toBeVisible();
    await expect(page.getByTestId('testmode-badge')).toBeVisible();
    // client-side navigation: the variable is gone from the URL, the panel stays
    await page.evaluate(() => {
      window.history.pushState({}, '', '/topics');
      window.dispatchEvent(new PopStateEvent('popstate'));
    });
    await expect(page).toHaveURL(/\/topics$/);
    await expect(panel(page)).toBeVisible();
    await page.reload();
    await expect(panel(page)).toBeVisible();

    await page.goto('/home?test=0');
    await expect(panel(page)).toHaveCount(0);
    await page.goto('/home');
    await expect(panel(page)).toHaveCount(0);
  });

  test('a new tab does not inherit it (sessionStorage), and ?test=1 works on any page', async ({ page, context }) => {
    await page.goto('/topics?test=1');
    await expect(panel(page)).toBeVisible();
    const other = await context.newPage();
    await other.goto('/home');
    await expect(other.getByTestId('testmode-panel')).toHaveCount(0);
    await other.close();
  });

  test('exam: finish now with all correct / some wrong / all skipped reaches the real summary', async ({ page }) => {
    const cases = [
      { button: 'testmode-exam-finish-correct', total: 'ענית על 5 שאלות, ו־5 מהן נכונות.', skipped: false },
      { button: 'testmode-exam-finish-some-wrong', total: 'ענית על 5 שאלות, ו־3 מהן נכונות.', skipped: false },
      { button: 'testmode-exam-finish-skipped', total: null, skipped: true },
    ] as const;
    for (const c of cases) {
      await page.goto('/exam?test=1');
      await startExam(page);
      await open(page);
      await page.getByTestId(c.button).click();
      await expect(page.getByTestId('exam-summary')).toBeVisible();
      if (c.total) await expect(page.getByTestId('exam-total')).toHaveText(c.total);
      if (c.skipped) await expect(page.getByTestId('exam-skipped-total')).toContainText('דילגת על 5');
      if (SHOTS && c.button.endsWith('some-wrong')) await page.screenshot({ path: `${SHOTS}/testmode-exam-summary.png` });
    }
  });

  test('exam: answers already given are kept', async ({ page }) => {
    await page.goto('/exam?test=1');
    await startExam(page);
    await page.locator('[data-testid="exam-question"] button:not(.cxe-skip)').first().click(); // 1 answered (right or wrong)
    await open(page);
    await page.getByTestId('testmode-exam-finish-skipped').click();
    await expect(page.getByTestId('exam-summary')).toBeVisible();
    await expect(page.getByTestId('exam-total')).toContainText('ענית על 1 שאלות');
    await expect(page.getByTestId('exam-skipped-total')).toContainText('דילגת על 4');
  });

  test('practice: finish now reaches the real results, is recorded, and counts on the achievements page and for the fox', async ({ page }) => {
    await page.goto('/grade/1/numbers-to-20?count=5&start=1&test=1');
    await expect(page.getByTestId('g1-question')).toBeVisible();
    await open(page);
    await expect(page.getByTestId('testmode-exam-finish-correct')).toBeDisabled();
    await page.getByTestId('testmode-practice-finish-some-wrong').click();
    await expect(page.getByTestId('tr-results')).toBeVisible();
    // The results actions (#229): a big "again", "review my mistakes", a small "change settings", and no link back to the topic.
    await expect(page.locator('.cx-again')).toHaveText('עוד אימון');
    await expect(page.getByTestId('tr-review-toggle')).toBeVisible();
    await expect(page.getByTestId('tr-change-settings')).toBeVisible();
    await expect(page.locator('.tr-results-actions .tr-back')).toHaveCount(0);
    await expect(page.getByTestId('testmode-status')).toContainText('5');

    const sessions = await page.evaluate(() => JSON.parse(localStorage.getItem('mathematico-guest-activity') ?? '[]') as { questionsCount: number; correctCount: number }[]);
    expect(sessions.reduce((sum, s) => sum + s.questionsCount, 0)).toBe(5);
    expect(sessions.reduce((sum, s) => sum + s.correctCount, 0)).toBe(3);
    const fox = await page.evaluate(() => JSON.parse(localStorage.getItem('mathematico-fox:v1:guest') ?? '{}') as { count?: number });
    expect(fox.count).toBe(1); // a qualifying practice, counted by the real rewards path

    await page.goto('/activity');
    await expect(panel(page)).toBeVisible();
    await expect(page.getByTestId('scoreboard')).toBeVisible();
    await expect(page.getByTestId('scoreboard')).toContainText('5');
  });

  test('fox: unlock all items then undo (local only)', async ({ page }) => {
    await page.goto('/activity?tab=fox&test=1');
    await open(page);
    await page.getByTestId('testmode-fox-unlock-all').click();
    await expect(status(page)).toContainText('נפתחו');
    await expect(page.getByTestId('fox-cat-sport')).toBeVisible();
    await page.getByTestId('testmode-fox-undo').click();
    await expect(status(page)).toContainText('בוטל');
    const fox = await page.evaluate(() => JSON.parse(localStorage.getItem('mathematico-fox:v1:guest') ?? '{}') as { owned?: string[] });
    expect(fox.owned ?? []).toEqual([]);
  });

  test('tokens: set 20000 then buy an expensive item; add 100; reset the fox', async ({ page }) => {
    await page.goto('/activity?tab=fox&test=1');
    await open(page);
    await page.getByTestId('testmode-tokens-set-20000').click();
    await expect(status(page)).toContainText('היתרה הוצבה על 20000');
    await expect(page.getByTestId('fox-balance')).toHaveText('20000 אסימונים');
    await page.getByTestId('testmode-toggle').click(); // collapse: the open panel may sit over wardrobe cells
    await page.getByTestId('fox-cat-sport').click();
    await page.getByTestId('fox-item-skateboard').click();
    await page.getByTestId('fox-buy').click();
    await expect(page.getByTestId('fox-item-skateboard')).toHaveAttribute('data-owned', 'true');
    await expect(page.getByTestId('fox-balance')).toHaveText('19600 אסימונים');
    await open(page);
    await page.getByTestId('testmode-tokens-add-100').click();
    await expect(page.getByTestId('fox-balance')).toHaveText('19700 אסימונים');
    await page.getByTestId('testmode-fox-reset').click();
    await expect(page.getByTestId('fox-balance')).toHaveText('1000 אסימונים');
    await page.getByTestId('testmode-fox-undo').click();
    await expect(page.getByTestId('fox-balance')).toHaveText('19700 אסימונים');
  });

  test('tokens: reset daily cap lets a practice pay again', async ({ page }) => {
    await page.addInitScript(() => {
      const d = new Date();
      const p = (n: number) => String(n).padStart(2, '0');
      const day = `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
      if (!localStorage.getItem('mathematico-fox:v1:guest')) {
        localStorage.setItem('mathematico-fox:v1:guest', JSON.stringify({ v: 2, count: 0, earned: 1000, spent: 0, granted: true, day, dayEarned: 100, owned: [], look: {}, dance: 'random', counted: [] }));
      }
    });
    await page.goto('/grade/1/numbers-to-20?count=5&start=1&test=1');
    await expect(page.getByTestId('g1-question')).toBeVisible();
    await open(page);
    await page.getByTestId('testmode-tokens-reset-daily-cap').click();
    await expect(status(page)).toContainText('אופסה');
    await page.getByTestId('testmode-practice-finish-correct').click();
    await expect(page.getByTestId('tr-results')).toBeVisible();
    await expect
      .poll(() => page.evaluate(() => { const f = JSON.parse(localStorage.getItem('mathematico-fox:v1:guest') ?? '{}'); return f.earned - f.spent; }))
      .toBe(1025);
  });

  test('desktop 1280x720: the collapsed and the open panel do not cover the main exam button', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto('/exam?test=1');
    await startExam(page);
    const skip = page.getByTestId('exam-skip');
    const overlaps = async () => {
      const a = (await skip.boundingBox())!;
      const b = (await panel(page).boundingBox())!;
      return !(a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y);
    };
    expect(await overlaps()).toBe(false);
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/testmode-1280-collapsed.png` });
    await open(page);
    expect(await overlaps()).toBe(false);
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/testmode-1280-open.png` });
  });

  test('phone 390x844: no horizontal overflow, collapsed or open', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/home?test=1');
    await expect(panel(page)).toBeVisible();
    expect(await overflow(page)).toBe(false);
    await open(page);
    expect(await overflow(page)).toBe(false);
    const box = (await panel(page).boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(390);
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/testmode-390-open.png` });
    await page.goto('/exam?test=1');
    await startExam(page);
    expect(await overflow(page)).toBe(false);
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/testmode-390-exam.png` });
  });
});

test.describe('test mode in the middle band', () => {
  test.use({ baseURL: MIDDLE_URL });

  test('?test=1 does nothing', async ({ page }) => {
    await page.goto('/?test=1');
    await expect(page.locator('body')).toBeVisible();
    await expect(page.getByTestId('testmode-panel')).toHaveCount(0);
    expect(await page.evaluate(() => sessionStorage.getItem('mathematico-test-mode'))).toBeNull();
  });
});
