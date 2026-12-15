import { readFileSync } from 'node:fs';
import { expect, test, type Page } from './fixtures';

// Primary build only: same port derivation as playwright.config.ts (PW_PORT + 20).
const PORT = Number(process.env.PW_PORT ?? 4173);
const PRIMARY_URL = `http://127.0.0.1:${Number(process.env.PW_PRIMARY_PORT ?? PORT + 20)}`;
// Optional: when set, a screenshot of every new screen is written there (390x844 and 1280x800).
const SHOTS = process.env.G3C_SHOTS;

const DIST = '/grade/3/distributive';
const DIV = '/grade/3/division-one-digit';
const GEM = '/grade/3/gematria';
const TIME = '/grade/3/time';

const ACTIVITIES: Array<{ topic: string; id: string }> = [
  ...['g3DistSteps', 'g3DistMissing', 'g3DistChoose'].map((id) => ({ topic: DIST, id })),
  ...['g3DivPartial', 'g3DivLong', 'g3DivQuotient', 'g3DivStory'].map((id) => ({ topic: DIV, id })),
  ...['g3GemLetters', 'g3GemWord', 'g3GemFind'].map((id) => ({ topic: GEM, id })),
  ...['g3ClockRead', 'g3ClockMatch', 'g3Elapsed', 'g3Convert', 'g3Schedule'].map((id) => ({ topic: TIME, id })),
];
const LESSONS = [DIST, DIV, GEM, TIME];

const gematria = JSON.parse(readFileSync('src/grade3/c/data/gematria.json', 'utf8')) as { letters: string[]; values: number[] };
const letterValue = (letter: string) => gematria.values[gematria.letters.indexOf(letter)];

/** Digits of the long-division steps, as on paper. */
function longDivisionAnswers(dividend: number, divisor: number): number[] {
  const digits = String(dividend).split('').map(Number);
  const out: number[] = [];
  let current = 0;
  let started = false;
  digits.forEach((digit, col) => {
    current = current * 10 + digit;
    if (!started && current < divisor && col < digits.length - 1) return;
    started = true;
    const q = Math.floor(current / divisor);
    out.push(q, q * divisor, current - q * divisor);
    current -= q * divisor;
  });
  return out;
}

async function fillBoxes(page: Page, values: number[]) {
  for (let i = 0; i < values.length; i += 1) await page.getByTestId(`g3c-box-${i}`).fill(String(values[i]));
  await page.getByTestId('g3c-entry-submit').click();
}

/** Works out the right typed answer from what is on screen (the picture), then submits it. */
async function solveTyped(page: Page, id: string, level: string): Promise<void> {
  const question = page.getByTestId('g3c-question');
  const response = await question.getAttribute('data-response');
  if (response === 'entry' && id === 'g3DistMissing') {
    const area = page.getByTestId('g3c-area');
    const [a, b1, b2] = await Promise.all(['data-a', 'data-b1', 'data-b2'].map(async (name) => Number(await area.getAttribute(name))));
    const math = (await page.getByTestId('g3c-math').innerText()).replace(/\s+/g, ' ');
    const [left, right] = math.split(' = ');
    const last = right.split('+').pop()!.trim();
    let answer: number;
    if (left.includes('+')) answer = b1 + b2;
    else if (last === '?') answer = a * b2;
    else if (last.includes('?')) answer = b2;
    else answer = a * b1;
    await page.getByTestId('g3c-entry').fill(String(answer));
    await page.getByTestId('g3c-entry').press('Enter');
    return;
  }
  if (response === 'entry' && id === 'g3DivQuotient') {
    const grid = page.getByTestId('g3c-longdiv');
    const q = Number(await grid.getAttribute('data-dividend')) / Number(await grid.getAttribute('data-divisor'));
    await page.getByTestId('g3c-entry').fill(String(q));
    await page.getByTestId('g3c-entry').press('Enter');
    return;
  }
  if (response === 'entry') {
    // Convert (basic): hours to minutes, or minutes to hours (Hebrew wording).
    const text = await page.locator('.g3c-prompt').innerText();
    const hToMin = /דקות יש ב-(\d+) שעות/.exec(text);
    const minToH = /שעות יש ב-(\d+) דקות/.exec(text);
    const value = hToMin ? Number(hToMin[1]) * 60 : Number(minToH![1]) / 60;
    await page.getByTestId('g3c-entry').fill(String(value));
    await page.getByTestId('g3c-entry').press('Enter');
    return;
  }
  switch (id) {
    case 'g3DistSteps': {
      const area = page.getByTestId('g3c-area');
      const [a, b1, b2] = await Promise.all(['data-a', 'data-b1', 'data-b2'].map(async (name) => Number(await area.getAttribute(name))));
      await fillBoxes(page, [a * b1, a * b2, a * (b1 + b2)]);
      return;
    }
    case 'g3DivPartial': {
      const bar = page.getByTestId('g3c-bar');
      const [total, p1, p2] = await Promise.all(['data-total', 'data-p1', 'data-p2'].map(async (name) => Number(await bar.getAttribute(name))));
      const divisor = Number(/÷ (\d)/.exec((await page.getByTestId('g3c-math').innerText()).replace(/\s+/g, ' '))![1]);
      expect(p1 + p2).toBe(total);
      await fillBoxes(page, [p1 / divisor, p2 / divisor, total / divisor]);
      return;
    }
    case 'g3DivLong': {
      const grid = page.getByTestId('g3c-longdiv');
      await fillBoxes(page, longDivisionAnswers(Number(await grid.getAttribute('data-dividend')), Number(await grid.getAttribute('data-divisor'))));
      return;
    }
    case 'g3GemWord': {
      const word = (await page.getByTestId('g3c-letters').innerText()).trim();
      const values = [...word].map(letterValue);
      await fillBoxes(page, level === 'hard' ? [values.reduce((x, y) => x + y, 0)] : [...values, values.reduce((x, y) => x + y, 0)]);
      return;
    }
    case 'g3ClockRead': {
      const clock = page.locator('svg[data-hour]').first();
      await fillBoxes(page, [Number(await clock.getAttribute('data-hour')), Number(await clock.getAttribute('data-minute'))]);
      return;
    }
    default:
      throw new Error(`no typed solver for ${id}`);
  }
}

/** Tries each option in turn: a wrong pick returns to the same question for a retry, a right one moves on. */
async function solveByChoosing(page: Page, question: number, total: number) {
  const options = page.locator('.g3c-option');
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
      await expect(page.locator('.g3c-option').first()).toBeEnabled({ timeout: 4000 });
    }
  }
  throw new Error('no option was accepted');
}

async function advance(page: Page, question: number, total: number) {
  if (question < total) {
    await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', String(question + 1), { timeout: 3500 });
    // The next question is only on screen once the previous feedback is gone.
    await expect(page.getByTestId('g3c-feedback')).toHaveCount(0);
  } else {
    await expect(page.getByTestId('tr-results')).toBeVisible({ timeout: 3500 });
  }
}

async function shot(page: Page, name: string) {
  if (!SHOTS) return;
  await page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true });
}

async function practice(page: Page, topic: string, id: string, level: string) {
  await page.goto(`${topic}/${id}`);
  await page.getByTestId(`tr-difficulty-${level}`).click();
  await page.getByTestId('tr-count-5').click();
  await page.getByTestId('tr-start').click();
  for (let question = 1; question <= 5; question += 1) {
    await expect(page.getByTestId('g3c-question')).toBeVisible();
    await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', String(question));
    if (question === 1) await shot(page, `${id}-${level}-desktop`);
    const response = await page.getByTestId('g3c-question').getAttribute('data-response');
    if (response === 'choice') {
      await solveByChoosing(page, question, 5);
    } else {
      await solveTyped(page, id, level);
      await expect(page.getByTestId('g3c-feedback')).toHaveAttribute('data-outcome', 'correct');
      await advance(page, question, 5);
    }
  }
  await expect(page.getByTestId('tr-results')).toBeVisible();
}

test.describe('Grade 3 part C: distributive, division, gematria, time (primary build)', () => {
  test.use({ baseURL: PRIMARY_URL, viewport: { width: 1280, height: 800 } });

  test('Grade 3 lists the four topics and each topic page lists its lesson and activities', async ({ page }) => {
    await page.goto('/grade/3');
    for (const topic of [DIST, DIV, GEM, TIME]) await expect(page.locator(`a[href="${topic}"]`)).toBeVisible();
    for (const { topic, id } of ACTIVITIES) {
      await page.goto(topic);
      await expect(page.locator(`a[href="${topic}/${id}"]`)).toBeVisible();
      await expect(page.locator(`a[href="${topic}/lesson"]`)).toBeVisible();
    }
  });

  for (const { topic, id } of ACTIVITIES) {
    test(`full practice: ${id} (basic)`, async ({ page }) => {
      test.setTimeout(120_000);
      await practice(page, topic, id, 'basic');
    });
  }

  // The typed levels: every typed activity at the intermediate and hard levels.
  const TYPED_HARD: Array<{ topic: string; id: string; level: string }> = [
    { topic: DIST, id: 'g3DistSteps', level: 'hard' },
    { topic: DIST, id: 'g3DistMissing', level: 'intermediate' },
    { topic: DIV, id: 'g3DivPartial', level: 'hard' },
    { topic: DIV, id: 'g3DivLong', level: 'hard' },
    { topic: DIV, id: 'g3DivQuotient', level: 'hard' },
    { topic: GEM, id: 'g3GemWord', level: 'intermediate' },
    { topic: GEM, id: 'g3GemWord', level: 'hard' },
    { topic: TIME, id: 'g3ClockRead', level: 'intermediate' },
  ];
  for (const { topic, id, level } of TYPED_HARD) {
    test(`full practice: ${id} (${level})`, async ({ page }) => {
      test.setTimeout(120_000);
      await practice(page, topic, id, level);
    });
  }

  for (const topic of LESSONS) {
    test(`lesson ${topic} walks to the practice list`, async ({ page }) => {
      await page.goto(`${topic}/lesson`);
      await expect(page.getByTestId('g3c-lesson')).toBeVisible();
      let step = 0;
      while ((await page.getByTestId('g3c-lesson-next').count()) > 0) {
        await shot(page, `lesson${topic.replaceAll('/', '-')}-${step}`);
        await page.getByTestId('g3c-lesson-next').click();
        step += 1;
      }
      await shot(page, `lesson${topic.replaceAll('/', '-')}-${step}`);
      await page.getByTestId('g3c-lesson-practice').click();
      await expect(page).toHaveURL(new RegExp(`${topic}$`));
    });
  }

  test('every screen fits a 390px phone, with answer targets of at least 44px', async ({ page }) => {
    test.setTimeout(300_000);
    await page.setViewportSize({ width: 390, height: 844 });
    for (const { topic, id } of ACTIVITIES) {
      for (const level of ['basic', 'intermediate', 'hard']) {
        await page.goto(`${topic}/${id}?difficulty=${level}&count=5&start=1`);
        await expect(page.getByTestId('g3c-question')).toBeVisible();
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        expect(overflow, `${id} ${level}`).toBeLessThanOrEqual(0);
        const targets = page.locator('.g3c-option, .g3c-entry-input, .g3c-entry-submit, .g3c-box');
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
