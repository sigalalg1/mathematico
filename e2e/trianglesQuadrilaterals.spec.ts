import { expect, test, type Page } from '@playwright/test';
import { eqUnit } from '../src/signedNumbers/units/triEquilateralQuestions';
import { isoUnit } from '../src/signedNumbers/units/triIsoscelesQuestions';
import { triSumUnit } from '../src/signedNumbers/units/triAngleSumQuestions';
import { quadUnit } from '../src/signedNumbers/units/quadAngleSumQuestions';
import { triReviewUnit } from '../src/signedNumbers/units/triReviewQuestions';
import { canonicalAnswer } from '../src/signedNumbers/answers';
import { formatRational } from '../src/signedNumbers/rational';
import type { SignedQuestion } from '../src/signedNumbers/question';

const BASE = '/grade/7/geometry';
type Level = 'basic' | 'intermediate' | 'advanced';
const LEVELS: Level[] = ['basic', 'intermediate', 'advanced'];
// A fixed random source makes the session repeatable: the page draws this seed.
const SEED = Math.floor(0.5 * 0x7fffffff);
const fixRandom = (page: Page) => page.addInitScript(() => void (Math.random = () => 0.5));

interface Generated {
  generate: (input: { difficulty: Level; count: number; seed?: number }) => { payload?: SignedQuestion }[];
}
const questions = (unit: unknown, difficulty: Level, count: number) =>
  (unit as Generated).generate({ difficulty, count, seed: SEED }).map((entry) => entry.payload!);

const practice = [
  ['equilateral triangle', 'equilateral-triangle', eqUnit],
  ['isosceles triangle', 'isosceles-triangle', isoUnit],
  ['triangle angle sum', 'triangle-angle-sum', triSumUnit],
  ['quadrilateral angle sum', 'quadrilateral-angle-sum', quadUnit],
  ['mixed review', 'triangles-quadrilaterals-review', triReviewUnit],
] as const;
const lessons = [
  ['equilateral-triangle-lesson', 'equilateral-triangle'],
  ['isosceles-triangle-lesson', 'isosceles-triangle'],
  ['triangle-angle-sum-lesson', 'triangle-angle-sum'],
  ['quadrilateral-angle-sum-lesson', 'quadrilateral-angle-sum'],
] as const;

async function noOverflowOrRawKeys(page: Page) {
  const r = await page.evaluate(() => ({
    over: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    raw: /triUnit\.|signedFoundation\.|\{\{/.test(document.body.innerText),
  }));
  expect(r.over).toBeLessThanOrEqual(1);
  expect(r.raw).toBe(false);
}

/** Answers the current question the way a student would, from what the generator says is right. */
async function answer(page: Page, question: SignedQuestion) {
  const spec = question.response;
  switch (spec.type) {
    case 'choice':
      await page.getByTestId(`sn-option-${spec.correctIds[0]}`).click();
      return;
    case 'numeric':
      await page.getByTestId('sn-entry').fill(formatRational(spec.example, spec.style));
      await page.getByTestId('sn-check').click();
      return;
    case 'open': {
      const values = JSON.parse(canonicalAnswer(question)) as string[];
      for (const [index, name] of spec.vars.entries()) await page.getByTestId(`sn-open-${name}`).fill(values[index]);
      await page.getByTestId('sn-check').click();
      return;
    }
    default:
      throw new Error(`the e2e driver does not know the ${spec.type} response`);
  }
}

test('the geometry topic page links to every new lesson and practice', async ({ page }) => {
  await page.goto(BASE);
  for (const slug of [...lessons.flat(), 'triangles-quadrilaterals-review']) {
    await expect(page.locator(`a[href="${BASE}/${slug}"]`).first()).toBeVisible();
  }
});

for (const [slug] of lessons) {
  for (const width of [360, 1280]) {
    test(`${slug} walks through to practice at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await page.goto(`${BASE}/${slug}`);
      await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
      let figures = 0;
      for (let i = 0; i < 12 && (await page.getByTestId('lesson-next').count()); i += 1) {
        await noOverflowOrRawKeys(page);
        figures = Math.max(figures, await page.locator('figure svg').count());
        await page.getByTestId('lesson-next').click();
      }
      await noOverflowOrRawKeys(page);
      expect(figures).toBeGreaterThan(0);
      await page.getByTestId('lesson-to-practice').click();
      await expect(page).toHaveURL(new RegExp(`${BASE}/${lessons.find((entry) => entry[0] === slug)![1]}$`));
    });
  }
}

test('six equilateral triangles can be added round a point, one at a time', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${BASE}/equilateral-triangle-lesson`);
  for (let i = 0; i < 5; i += 1) await page.getByTestId('tl-fan-add').click();
  await expect(page.getByTestId('tl-fan-eq')).toContainText('360');
  await expect(page.getByTestId('tl-fan-add')).toBeDisabled();
});

test('the fold slider brings the two halves of an isosceles triangle together', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${BASE}/isosceles-triangle-lesson`);
  await page.getByTestId('lesson-next').click();
  const slider = page.getByTestId('iso-fold-slider');
  await slider.fill('100');
  await expect(page.getByTestId('iso-fold-note')).toBeVisible();
});

for (const [name, slug] of practice) {
  for (const width of [360, 1280]) {
    test(`${name} practice: three levels, 5/10/20, no timer, fits ${width}px (he)`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      for (const level of LEVELS) {
        await page.goto(`${BASE}/${slug}`);
        for (const count of [5, 10, 20]) await expect(page.getByTestId(`tr-count-${count}`)).toBeVisible();
        await expect(page.getByTestId('tr-mode-challenge')).toHaveCount(0);
        await page.getByTestId(`tr-difficulty-${level}`).click();
        await page.getByTestId('tr-count-5').click();
        await page.getByTestId('tr-start').click();
        await expect(page.getByTestId('sn-scene')).toBeVisible();
        await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuemax', '5');
        await noOverflowOrRawKeys(page);
      }
    });
  }
}

for (const [name, slug, unit] of practice) {
  for (const level of LEVELS) {
    test(`${name} ${level}: a whole 5-question session can be answered through the real screen`, async ({ page }) => {
      await fixRandom(page);
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto(`${BASE}/${slug}`);
      await page.getByTestId(`tr-difficulty-${level}`).click();
      await page.getByTestId('tr-count-5').click();
      await page.getByTestId('tr-start').click();
      const all = questions(unit, level, 5);
      for (const [index, question] of all.entries()) {
        await expect(page.getByTestId('sn-scene')).toHaveAttribute('data-family', question.family);
        if (question.poly) await expect(page.getByTestId('poly-view')).toBeVisible();
        await noOverflowOrRawKeys(page);
        await answer(page, question);
        await expect(page.getByTestId('sn-feedback')).toHaveClass(/is-correct/);
        if (index < all.length - 1) await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', String(index + 2), { timeout: 15_000 });
      }
      await expect(page.getByTestId('tr-results')).toBeVisible({ timeout: 15_000 });
    });
  }
}

test('a wrong degree answer explains itself and keeps the question', async ({ page }) => {
  await fixRandom(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${BASE}/triangle-angle-sum`);
  await page.getByTestId('tr-difficulty-basic').click();
  await page.getByTestId('tr-count-5').click();
  await page.getByTestId('tr-start').click();
  const all = questions(triSumUnit, 'basic', 5);
  let index = 0;
  while (all[index].response.type !== 'numeric') {
    await answer(page, all[index]);
    index += 1;
    await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', String(index + 1), { timeout: 15_000 });
  }
  await page.getByTestId('sn-entry').fill('7');
  await page.getByTestId('sn-check').click();
  await expect(page.getByTestId('sn-feedback')).toHaveClass(/is-wrong/);
  await noOverflowOrRawKeys(page);
  await expect(page.getByTestId('sn-scene')).toHaveAttribute('data-family', all[index].family, { timeout: 15_000 });
});

for (const language of ['he', 'en'] as const) {
  test(`the figures stay left to right and the page has no raw keys (${language})`, async ({ page }) => {
    await page.addInitScript((lng) => localStorage.setItem('mathematico-language', lng), language);
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto(`${BASE}/quadrilateral-angle-sum`);
    await page.getByTestId('tr-difficulty-intermediate').click();
    await page.getByTestId('tr-count-5').click();
    await page.getByTestId('tr-start').click();
    await expect(page.getByTestId('sn-scene')).toBeVisible();
    await noOverflowOrRawKeys(page);
    for (const dir of await page.getByTestId('poly-view').evaluateAll((nodes) => nodes.map((node) => node.getAttribute('dir') ?? node.closest('[dir]')?.getAttribute('dir')))) {
      expect(dir).toBe('ltr');
    }
  });
}
