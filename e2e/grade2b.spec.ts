import { expect, test, type Page } from './fixtures';

// Primary build only: same port derivation as playwright.config.ts (PW_PORT + 20).
const PORT = Number(process.env.PW_PORT ?? 4173);
const PRIMARY_URL = `http://127.0.0.1:${Number(process.env.PW_PRIMARY_PORT ?? PORT + 20)}`;
// Optional: when set, a screenshot of every new screen is written there (390x844 and 1280x800).
const SHOTS = process.env.G2B_SHOTS;

const MULT = '/grade/2/multiplication-meaning';
const DIV = '/grade/2/division-meaning';
const TABLES = '/grade/2/times-tables';

const ACTIVITIES: Array<{ topic: string; id: string }> = [
  ...['g2MultGroups', 'g2MultSentence', 'g2MultRepeated', 'g2MultDraw', 'g2MultJumps'].map((id) => ({ topic: MULT, id })),
  ...['g2DivShare', 'g2DivGroup', 'g2DivSentence', 'g2FactFamily', 'g2MissingFactor'].map((id) => ({ topic: DIV, id })),
  ...['g2TablesMultiply', 'g2TablesDivide', 'g2TablesSkip'].map((id) => ({ topic: TABLES, id })),
];
const LESSONS = [MULT, DIV, TABLES];

/** Tries each option in turn: a wrong pick returns to the same question for a retry, a right one moves on. */
async function solveByChoosing(page: Page, question: number, total: number) {
  const options = page.locator('.g2b-option');
  const count = await options.count();
  for (let i = 0; i < count; i += 1) {
    await options.nth(i).click();
    try {
      if (question < total) {
        await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', String(question + 1), { timeout: 2500 });
      } else {
        await expect(page.getByTestId('tr-results')).toBeVisible({ timeout: 2500 });
      }
      return;
    } catch {
      // Wrong pick: the engine shows a hint, then unlocks the same question.
      await expect(page.locator('.g2b-option').first()).toBeEnabled({ timeout: 4000 });
    }
  }
  throw new Error('no option was accepted');
}

async function shot(page: Page, name: string) {
  if (!SHOTS) return;
  await page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true });
}

test.describe('Grade 2 multiplication and division (primary build)', () => {
  test.use({ baseURL: PRIMARY_URL, viewport: { width: 1280, height: 800 } });

  test('Grade 2 lists the three topics and each topic page lists its lesson and activities', async ({ page }) => {
    await page.goto('/grade/2');
    for (const topic of [MULT, DIV, TABLES]) await expect(page.locator(`a[href="${topic}"]`)).toBeVisible();
    for (const { topic, id } of ACTIVITIES) {
      await page.goto(topic);
      await expect(page.locator(`a[href="${topic}/${id}"]`)).toBeVisible();
      await expect(page.locator(`a[href="${topic}/lesson"]`)).toBeVisible();
    }
  });

  for (const { topic, id } of ACTIVITIES) {
    test(`full practice: ${id}`, async ({ page }) => {
      test.setTimeout(120_000);
      await page.goto(`${topic}/${id}`);
      await page.getByTestId('tr-count-5').click();
      await page.getByTestId('tr-start').click();
      for (let question = 1; question <= 5; question += 1) {
        await expect(page.getByTestId('g2b-question')).toBeVisible();
        await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', String(question));
        if (question === 1) await shot(page, `${id}-basic-desktop`);
        await solveByChoosing(page, question, 5);
      }
      await expect(page.getByTestId('tr-results')).toBeVisible();
    });
  }

  test('typing the product works on the hard tables level, with equivalent spellings', async ({ page }) => {
    test.setTimeout(60_000);
    await page.goto(`${TABLES}/g2TablesMultiply`);
    await page.getByTestId('tr-difficulty-hard').click();
    await page.getByTestId('tr-count-5').click();
    await page.getByTestId('tr-start').click();
    for (let question = 1; question <= 5; question += 1) {
      const text = (await page.getByTestId('g2b-math').innerText()).replace(/\s+/g, ' ');
      const [, a, b] = text.match(/(\d+) × (\d+)/) ?? [];
      // Leading zeros and spaces are fine.
      const product = Number(a) * Number(b);
      // The field holds 4 characters: pad a zero (and spaces) only where the padded value still fits (10 × 10 = 100 does not).
      await page.getByTestId('g2b-entry').fill(product < 100 ? ` 0${product}` : String(product));
      await page.getByTestId('g2b-entry').press('Enter');
      await expect(page.getByTestId('g2b-feedback')).toHaveAttribute('data-outcome', 'correct');
      if (question < 5) {
        await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', String(question + 1), { timeout: 3000 });
        // The next question is only on screen once the previous feedback is gone; reading earlier returns the old question.
        await expect(page.getByTestId('g2b-feedback')).toHaveCount(0);
      }
    }
    await expect(page.getByTestId('tr-results')).toBeVisible();
  });

  test('typing a multiplication sentence works on the hard repeated-addition level', async ({ page }) => {
    test.setTimeout(60_000);
    await page.goto(`${MULT}/g2MultRepeated`);
    await page.getByTestId('tr-difficulty-hard').click();
    await page.getByTestId('tr-count-5').click();
    await page.getByTestId('tr-start').click();
    for (let question = 1; question <= 5; question += 1) {
      const terms = (await page.getByTestId('g2b-math').innerText()).split('+').map((part) => Number(part.trim()));
      // Either factor order, typed with an x.
      await page.getByTestId('g2b-entry').fill(question % 2 === 0 ? `${terms[0]}x${terms.length}` : `${terms.length} × ${terms[0]}`);
      await page.getByTestId('g2b-entry').press('Enter');
      await expect(page.getByTestId('g2b-feedback')).toHaveAttribute('data-outcome', 'correct');
      if (question < 5) {
        await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', String(question + 1), { timeout: 3000 });
        // The next question is only on screen once the previous feedback is gone; reading earlier returns the old question.
        await expect(page.getByTestId('g2b-feedback')).toHaveCount(0);
      }
    }
    await expect(page.getByTestId('tr-results')).toBeVisible();
  });

  for (const topic of LESSONS) {
    test(`lesson ${topic} walks to the practice list`, async ({ page }) => {
      await page.goto(`${topic}/lesson`);
      await expect(page.getByTestId('g2b-lesson')).toBeVisible();
      let step = 0;
      while ((await page.getByTestId('g2b-lesson-next').count()) > 0) {
        await shot(page, `lesson${topic.replaceAll('/', '-')}-${step}`);
        await page.getByTestId('g2b-lesson-next').click();
        step += 1;
      }
      await shot(page, `lesson${topic.replaceAll('/', '-')}-${step}`);
      await page.getByTestId('g2b-lesson-practice').click();
      await expect(page).toHaveURL(new RegExp(`${topic}$`));
    });
  }

  test('every screen fits a 390px phone, with answer targets of at least 44px', async ({ page }) => {
    test.setTimeout(180_000);
    await page.setViewportSize({ width: 390, height: 844 });
    for (const { topic, id } of ACTIVITIES) {
      for (const level of ['basic', 'intermediate', 'hard']) {
        await page.goto(`${topic}/${id}?difficulty=${level}&count=5&start=1`);
        await expect(page.getByTestId('g2b-question')).toBeVisible();
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        expect(overflow, `${id} ${level}`).toBeLessThanOrEqual(0);
        const targets = page.locator('.g2b-option, .g2b-entry-input, .g2b-entry-submit');
        const count = await targets.count();
        expect(count, `${id} ${level}`).toBeGreaterThan(0);
        for (let i = 0; i < count; i += 1) {
          const box = await targets.nth(i).boundingBox();
          expect(box!.height, `${id} ${level} target ${i}`).toBeGreaterThanOrEqual(44);
          expect(box!.width, `${id} ${level} target ${i}`).toBeGreaterThanOrEqual(44);
        }
        await shot(page, `${id}-${level}-phone`);
      }
    }
    for (const topic of [...LESSONS, ...LESSONS.map(() => '')].slice(0, 3)) {
      await page.goto(`${topic}/lesson`);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow, topic).toBeLessThanOrEqual(0);
      await page.goto(topic);
      await shot(page, `hub${topic.replaceAll('/', '-')}-phone`);
    }
  });
});
