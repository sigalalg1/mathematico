import { expect, test, type Page } from './fixtures';

// Primary build only: same port derivation as playwright.config.ts (PW_PORT + 20).
const PORT = Number(process.env.PW_PORT ?? 4173);
const PRIMARY_URL = `http://127.0.0.1:${Number(process.env.PW_PRIMARY_PORT ?? PORT + 20)}`;

type Kind = 'choice' | 'frames' | 'make' | 'ruler' | 'select' | 'clock';

const ACTIVITIES: Array<{ topic: string; id: string; kind: Kind }> = [
  { topic: 'length-measure', id: 'g1bLenCompare', kind: 'choice' },
  { topic: 'length-measure', id: 'g1bLenIndirect', kind: 'choice' },
  { topic: 'length-measure', id: 'g1bLenUnits', kind: 'choice' },
  { topic: 'length-measure', id: 'g1bLenCm', kind: 'choice' },
  { topic: 'length-measure', id: 'g1bRulerMark', kind: 'ruler' },
  { topic: 'place-direction', id: 'g1bPlace', kind: 'choice' },
  { topic: 'place-direction', id: 'g1bLeftRight', kind: 'choice' },
  { topic: 'place-direction', id: 'g1bNearFar', kind: 'choice' },
  { topic: 'place-direction', id: 'g1bGridPath', kind: 'choice' },
  { topic: 'groups-counting', id: 'g1bMixedParts', kind: 'choice' },
  { topic: 'groups-counting', id: 'g1bCountScattered', kind: 'choice' },
  { topic: 'groups-counting', id: 'g1bTapCount', kind: 'select' },
  { topic: 'build-it', id: 'g1bTenFrame', kind: 'frames' },
  { topic: 'build-it', id: 'g1bMakeTen', kind: 'make' },
  { topic: 'build-it', id: 'g1bQuickDraw', kind: 'choice' },
  { topic: 'time-days-table', id: 'g1bClockSet', kind: 'clock' },
  { topic: 'time-days-table', id: 'g1bDuration', kind: 'choice' },
  { topic: 'time-days-table', id: 'g1bDays', kind: 'choice' },
  { topic: 'time-days-table', id: 'g1bMonths', kind: 'choice' },
  { topic: 'time-days-table', id: 'g1bTable', kind: 'choice' },
];

/** Tries each option in turn: a wrong pick returns to the same question for a retry, a right one moves on. */
async function solveByChoosing(page: Page, question: number, total: number) {
  const options = page.locator('.b1-option');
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
      await expect(page.locator('.b1-option').first()).toBeEnabled({ timeout: 4000 });
    }
  }
  throw new Error('no option was accepted');
}

async function solveInteractive(page: Page, kind: Kind) {
  switch (kind) {
    case 'frames': {
      const n = Number((await page.getByTestId('b1-math').innerText()).trim());
      for (let i = 0; i < Math.min(n, 10); i += 1) await page.getByTestId(`b1-frame-1-cell-${i}`).click();
      for (let i = 0; i < n - 10; i += 1) await page.getByTestId(`b1-frame-2-cell-${i}`).click();
      break;
    }
    case 'make': {
      const a = Number(await page.getByTestId('b1-frame-1').getAttribute('data-count'));
      const b = Number(await page.getByTestId('b1-frame-2').getAttribute('data-count'));
      for (let moved = 0; moved < 10 - a; moved += 1) await page.getByTestId(`b1-frame-2-cell-${b - 1 - moved}`).click();
      break;
    }
    case 'ruler': {
      const prompt = await page.locator('.b1-prompt').innerText();
      const numbers = (prompt.match(/\d+/g) ?? []).map(Number);
      const target = numbers.length > 1 ? numbers[0] + numbers[1] : numbers[0];
      for (let i = 0; i < target; i += 1) await page.getByTestId('b1-ruler-plus').click();
      break;
    }
    case 'select': {
      const goal = Number(await page.getByTestId('b1-select').getAttribute('data-goal'));
      const points = page.locator('[data-testid="b1-scatter"] [data-point]');
      for (let i = 0; i < goal; i += 1) await points.nth(i).click();
      break;
    }
    case 'clock': {
      const hour = Number((await page.getByTestId('b1-math').innerText()).split(':')[0]);
      await page.getByTestId(`b1-clock-${hour}`).click();
      return;
    }
    default:
      break;
  }
  await page.getByTestId('b1-check').click();
}

test.describe('Grade 1 book gaps (primary build)', () => {
  test.use({ baseURL: PRIMARY_URL });

  test('Grade 1 lists the five new topics', async ({ page }) => {
    await page.goto('/start');
    await page.getByRole('link', { name: /כיתה א/ }).click();
    await expect(page).toHaveURL(/\/grade\/1$/);
    for (const topic of ['length-measure', 'place-direction', 'groups-counting', 'build-it', 'time-days-table']) {
      await expect(page.locator(`a[href="/grade/1/${topic}"]`)).toBeVisible();
    }
  });

  for (const topic of ['length-measure', 'place-direction', 'groups-counting', 'build-it', 'time-days-table']) {
    test(`topic page ${topic} lists its activities`, async ({ page }) => {
      await page.goto(`/grade/1/${topic}`);
      const expected = ACTIVITIES.filter((activity) => activity.topic === topic);
      for (const { id } of expected) await expect(page.locator(`a[href="/grade/1/${topic}/${id}"]`)).toBeVisible();
    });
  }

  for (const { topic, id, kind } of ACTIVITIES) {
    test(`full practice: ${id}`, async ({ page }) => {
      test.setTimeout(120_000);
      await page.goto(`/grade/1/${topic}/${id}`);
      await page.getByTestId('tr-count-5').click();
      await page.getByTestId('tr-start').click();
      for (let question = 1; question <= 5; question += 1) {
        await expect(page.getByTestId('b1-question')).toBeVisible();
        await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', String(question));
        if (kind === 'choice') {
          await solveByChoosing(page, question, 5);
        } else {
          await solveInteractive(page, kind);
          await expect(page.getByTestId('b1-feedback')).toHaveAttribute('data-outcome', 'correct');
          if (question < 5) await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', String(question + 1), { timeout: 3000 });
        }
      }
      await expect(page.getByTestId('tr-results')).toBeVisible();
    });
  }

  test('the screens fit a 390px phone without sideways scrolling, at every level', async ({ page }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width: 390, height: 844 });
    for (const { topic, id } of ACTIVITIES) {
      for (const level of ['basic', 'intermediate', 'hard']) {
        await page.goto(`/grade/1/${topic}/${id}?difficulty=${level}&count=5&start=1`);
        await expect(page.getByTestId('b1-question')).toBeVisible();
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        expect(overflow, `${id} ${level}`).toBeLessThanOrEqual(0);
      }
    }
  });

  test('answer buttons, frame squares, clock numbers and tap targets are at least 44px', async ({ page }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width: 390, height: 844 });
    for (const { topic, id } of ACTIVITIES) {
      await page.goto(`/grade/1/${topic}/${id}?difficulty=hard&count=5&start=1`);
      await expect(page.getByTestId('b1-question')).toBeVisible();
      const sizes = await page.evaluate(() => {
        const selectors = ['.b1-option', '.b1-cell-btn', '.b1-step-btn', '.b1-action', '[data-testid^="b1-clock-"]', '.b1-hit'];
        const out: { selector: string; w: number; h: number }[] = [];
        for (const selector of selectors) {
          for (const el of Array.from(document.querySelectorAll(selector))) {
            const box = el.getBoundingClientRect();
            if (box.width > 0) out.push({ selector, w: box.width, h: box.height });
          }
        }
        return out;
      });
      for (const size of sizes) {
        expect(size.h, `${id} ${size.selector} height`).toBeGreaterThanOrEqual(43.5);
        // The clock number buttons are circles drawn inside the picture: judged by their circle, not the text.
        expect(size.w, `${id} ${size.selector} width`).toBeGreaterThanOrEqual(43.5);
      }
    }
  });
});
