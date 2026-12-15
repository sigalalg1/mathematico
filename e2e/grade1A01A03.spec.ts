import { expect, test, type Page } from './fixtures';

// Same derivation as playwright.config.ts: the primary band is its own build on PW_PORT + 20.
const PORT = Number(process.env.PW_PORT ?? 4173);
const PRIMARY_URL = `http://127.0.0.1:${Number(process.env.PW_PRIMARY_PORT ?? PORT + 20)}`;

const ACTIVITIES: [string, string][] = [
  ['A01 match', '/grade/1/numbers-to-10/match'],
  ['A01 sequence', '/grade/1/numbers-to-10/sequence'],
  ['A01 number line', '/grade/1/numbers-to-10/number-line'],
  ['A01 compose', '/grade/1/numbers-to-10/compose'],
  ['A01 compare', '/grade/1/numbers-to-10/compare'],
  ['A02 story', '/grade/1/add-subtract-10/story'],
  ['A02 whole and parts', '/grade/1/add-subtract-10/whole-parts'],
  ['A02 fact family', '/grade/1/add-subtract-10/fact-family'],
  ['A02 draw', '/grade/1/add-subtract-10/draw'],
  ['A02 number-line jumps', '/grade/1/add-subtract-10/number-line-jumps'],
  ['A02 facts', '/grade/1/add-subtract-10/facts'],
  ['A03 make ten', '/grade/1/basic-facts/make-ten'],
  ['A03 zero and one', '/grade/1/basic-facts/zero-one'],
  ['A03 doubles', '/grade/1/basic-facts/doubles'],
  ['A03 use five', '/grade/1/basic-facts/use-five'],
];

/** Plays one question: a deliberate first pick, then the right answer read from the feedback line after a miss. */
async function answerOne(page: Page) {
  await expect(page.getByTestId('g1-question')).toBeVisible();
  await page.locator('[data-testid^="tr-option-"]').first().click();
  const feedback = page.locator('.tr-feedback');
  await expect(feedback).toHaveAttribute('data-outcome', /correct|wrong/);
  if ((await feedback.getAttribute('data-outcome')) === 'wrong') {
    // Not only colour: the words, the right answer and an explanation line.
    await expect(feedback).toContainText('התשובה היא');
    await expect(page.getByTestId('g1-explain')).toBeVisible();
    const shown = (await feedback.locator('.math-text').innerText()).trim();
    // The shared retry beat hands the question back; wait until the buttons are live again.
    const right = page.getByTestId(`tr-option-${shown}`);
    await expect(right).toBeEnabled();
    await right.click();
    await expect(feedback).toHaveAttribute('data-outcome', 'correct');
  }
}

test.describe('Grade 1 A01-A03 (primary band)', () => {
  test.use({ baseURL: PRIMARY_URL });

  test('Grade 1 appears on /start with its three topics', async ({ page }) => {
    await page.goto('/start');
    await page.getByRole('link', { name: /כיתה א/ }).click();
    await expect(page).toHaveURL(/\/grade\/1$/);
    for (const topicPath of ['/grade/1/numbers-to-10', '/grade/1/add-subtract-10', '/grade/1/basic-facts']) {
      await expect(page.locator(`a[href="${topicPath}"]`)).toBeVisible();
    }
  });

  test('A02 short lesson steps through to practice', async ({ page }) => {
    await page.goto('/grade/1/add-subtract-10');
    await page.getByRole('link', { name: /שיעור קצר/ }).click();
    for (let step = 0; step < 4; step += 1) await page.getByTestId('g1-lesson-next').click();
    await page.getByTestId('g1-lesson-done').click();
    await expect(page).toHaveURL(/\/grade\/1\/add-subtract-10$/);
  });

  for (const [name, path] of ACTIVITIES) {
    test(`${name}: a full practice reaches the summary`, async ({ page }) => {
      await page.goto(path);
      await page.getByTestId('tr-count-5').click();
      await page.getByTestId('tr-start').click();
      for (let index = 0; index < 5; index += 1) {
        await answerOne(page);
        if (index < 4) await expect(page.locator('.tr-progress-text')).toContainText(`${index + 2}/5`);
      }
      await expect(page.getByTestId('tr-results')).toBeVisible();
    });
  }

  test.describe('phone viewport', () => {
    test.use({ viewport: { width: 390, height: 844 } });

    for (const [name, path] of ACTIVITIES) {
      test(`${name}: no sideways scroll and every answer button is at least 44px`, async ({ page }) => {
        await page.goto(`${path}?difficulty=hard&count=5&start=1`);
        await expect(page.getByTestId('g1-question')).toBeVisible();
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        expect(overflow).toBeLessThanOrEqual(0);
        const boxes = await page.locator('.g1-scene button').evaluateAll((buttons) =>
          buttons.map((button) => {
            const rect = button.getBoundingClientRect();
            return { width: rect.width, height: rect.height };
          }),
        );
        expect(boxes.length).toBeGreaterThan(0);
        for (const box of boxes) {
          expect(box.height).toBeGreaterThanOrEqual(43.5);
          expect(box.width).toBeGreaterThanOrEqual(43.5);
        }
      });
    }
  });
});
