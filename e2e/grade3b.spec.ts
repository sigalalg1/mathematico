import { expect, test, type Page } from './fixtures';

// Primary build only: same port derivation as playwright.config.ts (PW_PORT + 20).
const PORT = Number(process.env.PW_PORT ?? 4173);
const PRIMARY_URL = `http://127.0.0.1:${Number(process.env.PW_PRIMARY_PORT ?? PORT + 20)}`;
// Optional: when set, a screenshot of every new screen is written there (390x844 and 1280x800).
const SHOTS = process.env.G3B_SHOTS;

const TABLES = '/grade/3/multiplication-tables';
const DIVIS = '/grade/3/divisibility-signs';
const ORDER = '/grade/3/order-of-operations';
const REM = '/grade/3/division-with-remainder';

const ACTIVITIES: Array<{ topic: string; id: string }> = [
  ...['g3TablesMultiply', 'g3TablesDivide', 'g3ZeroOne', 'g3FactFamily', 'g3MissingFactor'].map((id) => ({ topic: TABLES, id })),
  ...['g3DivisYesNo', 'g3DivisPick', 'g3DivisDigit', 'g3DivisReason'].map((id) => ({ topic: DIVIS, id })),
  ...['g3OrderValue', 'g3OrderFirst', 'g3OrderStep'].map((id) => ({ topic: ORDER, id })),
  ...['g3RemMeaning', 'g3RemDivide', 'g3RemCheck', 'g3RemStory'].map((id) => ({ topic: REM, id })),
];
const LESSONS = [TABLES, DIVIS, ORDER, REM];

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

/** Moves on after a typed answer: waits for the next question to replace the feedback. */
async function nextAfterTyped(page: Page, question: number, total: number) {
  await expect(page.getByTestId('g3b-feedback')).toHaveAttribute('data-outcome', 'correct');
  if (question < total) {
    await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', String(question + 1), { timeout: 3000 });
    await expect(page.getByTestId('g3b-feedback')).toHaveCount(0);
  }
}

test.describe('Grade 3 multiplication, division and rules (primary build)', () => {
  test.use({ baseURL: PRIMARY_URL, viewport: { width: 1280, height: 800 } });

  test('Grade 3 lists the four topics and each topic page lists its lesson and activities', async ({ page }) => {
    await page.goto('/grade/3');
    for (const topic of [TABLES, DIVIS, ORDER, REM]) await expect(page.locator(`a[href="${topic}"]`)).toBeVisible();
    for (const { topic, id } of ACTIVITIES) {
      await page.goto(topic);
      await expect(page.locator(`a[href="${topic}/${id}"]`)).toBeVisible();
      await expect(page.locator(`a[href="${topic}/lesson"]`)).toBeVisible();
    }
    await shot(page, 'grade3-hub');
  });

  for (const { topic, id } of ACTIVITIES) {
    test(`full practice: ${id}`, async ({ page }) => {
      test.setTimeout(120_000);
      await page.goto(`${topic}/${id}`);
      await page.getByTestId('tr-count-5').click();
      await page.getByTestId('tr-start').click();
      for (let question = 1; question <= 5; question += 1) {
        await expect(page.getByTestId('g3b-question')).toBeVisible();
        await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', String(question));
        if (question === 1) await shot(page, `${id}-basic-desktop`);
        await solveByChoosing(page, question, 5);
      }
      await expect(page.getByTestId('tr-results')).toBeVisible();
    });
  }

  test('typing a value works on the hard order-of-operations level', async ({ page }) => {
    test.setTimeout(60_000);
    await page.goto(`${ORDER}/g3OrderValue`);
    await page.getByTestId('tr-difficulty-hard').click();
    await page.getByTestId('tr-count-5').click();
    await page.getByTestId('tr-start').click();
    for (let question = 1; question <= 5; question += 1) {
      const text = (await page.getByTestId('g3b-math').innerText()).replace('= ?', '').replace(/\s+/g, '');
      // Evaluate with the standard rule (the page only ever shows digits, + − × ÷ and brackets).
      const value = Function(`"use strict"; return (${text.replaceAll('×', '*').replaceAll('÷', '/').replaceAll('−', '-')});`)() as number;
      await page.getByTestId('g3b-entry').fill(String(value));
      await page.getByTestId('g3b-entry').press('Enter');
      await nextAfterTyped(page, question, 5);
    }
    await expect(page.getByTestId('tr-results')).toBeVisible();
  });

  test('typing the quotient and the remainder works on the hard division level', async ({ page }) => {
    test.setTimeout(60_000);
    await page.goto(`${REM}/g3RemDivide`);
    await page.getByTestId('tr-difficulty-hard').click();
    await page.getByTestId('tr-count-5').click();
    await page.getByTestId('tr-start').click();
    for (let question = 1; question <= 5; question += 1) {
      const [, dividend, divisor] = (await page.getByTestId('g3b-math').innerText()).replace(/\s+/g, ' ').match(/(\d+) ÷ (\d+)/) ?? [];
      if (question === 1) await shot(page, 'g3RemDivide-hard-desktop');
      await page.getByTestId('g3b-entry-quotient').fill(String(Math.floor(Number(dividend) / Number(divisor))));
      await page.getByTestId('g3b-entry-remainder').fill(String(Number(dividend) % Number(divisor)));
      await page.getByTestId('g3b-entry-remainder').press('Enter');
      await nextAfterTyped(page, question, 5);
    }
    await expect(page.getByTestId('tr-results')).toBeVisible();
  });

  for (const topic of LESSONS) {
    test(`lesson ${topic} walks to the practice list`, async ({ page }) => {
      await page.goto(`${topic}/lesson`);
      await expect(page.getByTestId('g3b-lesson')).toBeVisible();
      let step = 0;
      while ((await page.getByTestId('g3b-lesson-next').count()) > 0) {
        await shot(page, `lesson${topic.replaceAll('/', '-')}-${step}`);
        await page.getByTestId('g3b-lesson-next').click();
        step += 1;
      }
      await shot(page, `lesson${topic.replaceAll('/', '-')}-${step}`);
      await page.getByTestId('g3b-lesson-practice').click();
      await expect(page).toHaveURL(new RegExp(`${topic}$`));
    });
  }

  test('every screen fits a 390px phone, with answer targets of at least 44px', async ({ page }) => {
    test.setTimeout(240_000);
    await page.setViewportSize({ width: 390, height: 844 });
    for (const { topic, id } of ACTIVITIES) {
      for (const level of ['basic', 'intermediate', 'hard']) {
        await page.goto(`${topic}/${id}?difficulty=${level}&count=5&start=1`);
        await expect(page.getByTestId('g3b-question')).toBeVisible();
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
    for (const topic of LESSONS) {
      await page.goto(`${topic}/lesson`);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow, topic).toBeLessThanOrEqual(0);
      await page.goto(topic);
      await shot(page, `hub${topic.replaceAll('/', '-')}-phone`);
    }
  });
});
