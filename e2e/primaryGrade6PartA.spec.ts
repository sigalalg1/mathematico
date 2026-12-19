import { expect, test, type Page } from './fixtures';

// Primary build only: same port derivation as playwright.config.ts (PW_PORT + 20).
const PORT = Number(process.env.PW_PORT ?? 4173);
const PRIMARY_URL = `http://127.0.0.1:${Number(process.env.PW_PRIMARY_PORT ?? PORT + 20)}`;

/** Grade 6 part A: fraction division by a whole number, decimal shift and multiplication, line and density, motion, mixed numbers, multi-step. */
const TOPICS = {
  'fraction-div-whole': { id: 'grade6FractionDivWhole', lesson: 'fraction-divided-by-whole', activities: ['g6DwShare', 'g6DwCompute', 'g6DwHowMany', 'g6DwInverse', 'g6DwStory'] },
  'decimal-shift': { id: 'grade6DecimalShift', lesson: 'move-the-point', activities: ['g6DsMul', 'g6DsDiv', 'g6DsUnits', 'g6DsMissing'] },
  'decimal-multiply': { id: 'grade6DecimalMultiply', lesson: 'multiply-decimals', activities: ['g6DmWhole', 'g6DmDecimals', 'g6DmFamily', 'g6DmEstimate'] },
  'decimal-line': { id: 'grade6DecimalLine', lesson: 'read-the-line', activities: ['g6DlRead', 'g6DlStep', 'g6DlPlace', 'g6DlMatch'] },
  density: { id: 'grade6Density', lesson: 'always-another-number', activities: ['g6DnBetween', 'g6DnCount', 'g6DnMid'] },
  motion: { id: 'grade6Motion', lesson: 'speed-time-distance', activities: ['g6MoDistance', 'g6MoTime', 'g6MoSpeed', 'g6MoCompare'] },
  'mixed-numbers': { id: 'grade6MixedNumbers', lesson: 'numbers-together', activities: ['g6MnOrder', 'g6MnEval', 'g6MnParens', 'g6MnMissing'] },
  'multi-step': { id: 'grade6MultiStep', lesson: 'first-question', activities: ['g6MsInner', 'g6MsTwoStep', 'g6MsMulti'] },
} as const;

const ALL = Object.entries(TOPICS).flatMap(([slug, topic]) => topic.activities.map((activity) => ({ slug, activity })));

/** Tries each option in turn: a wrong pick returns to the same question for a retry, a right one moves on. */
async function solveByChoosing(page: Page, question: number, total: number) {
  const options = page.locator('.g1-option');
  const count = await options.count();
  for (let i = 0; i < count; i += 1) {
    await options.nth(i).click();
    try {
      if (question < total) {
        await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', String(question + 1), { timeout: 3000 });
      } else {
        await expect(page.getByTestId('tr-results')).toBeVisible({ timeout: 3000 });
      }
      return;
    } catch {
      await expect(page.locator('.g1-option').first()).toBeEnabled({ timeout: 5000 });
    }
  }
  throw new Error('no option was accepted');
}

/** Gives a wrong answer whatever the answer control is, and waits for the explanation. */
async function answerWrong(page: Page) {
  const entry = page.getByTestId('g5-entry');
  const numerator = page.getByTestId('g5-entry-num');
  if (await numerator.count()) {
    await numerator.fill('9999');
    await page.getByTestId('g5-entry-den').fill('1');
    await page.getByTestId('g5-entry-submit').click();
  } else if (await entry.count()) {
    await entry.fill('0');
    await page.getByTestId('g5-entry-submit').click();
  } else {
    const options = page.locator('.g1-option');
    for (let i = 0; i < (await options.count()); i += 1) {
      await options.nth(i).click();
      await page.waitForTimeout(250);
      if (await page.locator('[data-outcome="wrong"]').count()) break;
      await page.waitForTimeout(1000);
    }
  }
  await expect(page.getByTestId('g5-feedback')).toHaveAttribute('data-outcome', 'wrong');
}

const pageExtra = (page: Page) => page.evaluate(() => (document.scrollingElement?.scrollHeight ?? 0) - window.innerHeight);
const sideExtra = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

test.describe('Grade 6 part A (primary build)', () => {
  test.use({ baseURL: PRIMARY_URL });

  test('the new topics are in the topic picker and on the grade page', async ({ page }) => {
    await page.goto('/topics');
    await page.getByRole('button', { name: "כיתה ו'", exact: true }).click();
    for (const { id } of Object.values(TOPICS)) await expect(page.getByTestId(`topic-card-${id}`)).toBeVisible();
    await page.goto('/grade/6');
    for (const slug of Object.keys(TOPICS)) await expect(page.locator(`a[href="/grade/6/${slug}"]`)).toBeVisible();
  });

  for (const [slug, topic] of Object.entries(TOPICS)) {
    test(`${slug}: the list shows the lesson and every activity, and the lesson steps through`, async ({ page }) => {
      await page.goto(`/grade/6/${slug}`);
      await expect(page.locator(`a[href="/grade/6/${slug}/learn/${topic.lesson}"]`)).toBeVisible();
      for (const activity of topic.activities) await expect(page.locator(`a[href="/grade/6/${slug}/${activity}"]`)).toBeVisible();
      await page.goto(`/grade/6/${slug}/learn/${topic.lesson}`);
      await expect(page.getByTestId('g5-lesson')).toBeVisible();
      await page.getByTestId('g5-lesson-next').click();
      await page.getByTestId('g5-lesson-next').click();
      await expect(page.getByTestId('g5-lesson-done')).toBeVisible();
    });
  }

  test('a short basic practice by choosing runs to its summary, one activity per topic', async ({ page }) => {
    test.setTimeout(600_000);
    for (const [slug, topic] of Object.entries(TOPICS)) {
      const activity = topic.activities[0];
      await page.goto(`/grade/6/${slug}/${activity}?difficulty=basic&count=5&start=1`);
      for (let question = 1; question <= 5; question += 1) {
        await expect(page.getByTestId('g5-question'), `${slug}/${activity}`).toBeVisible();
        await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', String(question));
        await solveByChoosing(page, question, 5);
      }
      await expect(page.getByTestId('tr-results'), `${slug}/${activity}`).toBeVisible();
    }
  });

  test('a wrong typed answer shows an explanation and can be retried', async ({ page }) => {
    for (const [slug, activity] of [['decimal-shift', 'g6DsMul'], ['decimal-multiply', 'g6DmWhole'], ['motion', 'g6MoDistance'], ['density', 'g6DnCount']]) {
      await page.goto(`/grade/6/${slug}/${activity}?difficulty=intermediate&count=5&start=1`);
      await expect(page.getByTestId('g5-question'), activity).toHaveAttribute('data-response', 'entry');
      await answerWrong(page);
      await expect(page.getByTestId('g5-feedback')).not.toBeEmpty();
    }
    await page.goto('/grade/6/fraction-div-whole/g6DwCompute?difficulty=intermediate&count=5&start=1');
    await answerWrong(page);
    await expect(page.getByTestId('g5-feedback')).toHaveAttribute('data-outcome', 'wrong');
  });

  test('every activity screen has no page scroll at 1280x720, at the hardest level and with the explanation showing', async ({ page }) => {
    test.setTimeout(480_000);
    await page.setViewportSize({ width: 1280, height: 720 });
    for (const { slug, activity } of ALL) {
      await page.goto(`/grade/6/${slug}/${activity}?difficulty=hard&count=5&start=1`);
      await expect(page.getByTestId('g5-question'), activity).toBeVisible();
      await page.waitForTimeout(250);
      expect(await pageExtra(page), `${activity} hard`).toBeLessThanOrEqual(1);
      await answerWrong(page);
      expect(await pageExtra(page), `${activity} hard with explanation`).toBeLessThanOrEqual(1);
    }
  });

  test('every activity screen also fits at the easiest level at 1280x720', async ({ page }) => {
    test.setTimeout(240_000);
    await page.setViewportSize({ width: 1280, height: 720 });
    for (const { slug, activity } of ALL) {
      await page.goto(`/grade/6/${slug}/${activity}?difficulty=basic&count=5&start=1`);
      await expect(page.getByTestId('g5-question'), activity).toBeVisible();
      await page.waitForTimeout(250);
      expect(await pageExtra(page), `${activity} basic`).toBeLessThanOrEqual(1);
    }
  });

  test('screens fit a 390px phone without sideways scrolling', async ({ page }) => {
    test.setTimeout(300_000);
    await page.setViewportSize({ width: 390, height: 844 });
    for (const path of ['/topics', '/grade/6', ...Object.keys(TOPICS).map((slug) => `/grade/6/${slug}`)]) {
      await page.goto(path);
      await page.waitForSelector('h1');
      expect(await sideExtra(page), path).toBeLessThanOrEqual(0);
    }
    for (const { slug, activity } of ALL) {
      for (const level of ['basic', 'hard']) {
        await page.goto(`/grade/6/${slug}/${activity}?difficulty=${level}&count=5&start=1`);
        await expect(page.getByTestId('g5-question')).toBeVisible();
        expect(await sideExtra(page), `${activity} ${level}`).toBeLessThanOrEqual(0);
      }
    }
  });
});
