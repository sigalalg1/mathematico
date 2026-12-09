import { expect, test, type Page } from '@playwright/test';
import { rectUnit } from '../src/signedNumbers/units/areaRectQuestions';
import { rtUnit } from '../src/signedNumbers/units/areaRightTriQuestions';
import { triAreaUnit } from '../src/signedNumbers/units/areaTriQuestions';
import { diagUnit } from '../src/signedNumbers/units/areaDiagQuestions';
import { paReviewUnit } from '../src/signedNumbers/units/areaReviewQuestions';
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
  ['rectangles and composite shapes', 'rectangles-area', rectUnit],
  ['right triangles', 'right-triangle-area', rtUnit],
  ['triangle height and area', 'triangle-height-area', triAreaUnit],
  ['perpendicular diagonals', 'perpendicular-diagonals', diagUnit],
  ['mixed review', 'perimeter-area-review', paReviewUnit],
] as const;
const lessons = [
  ['rectangles-area-lesson', 'rectangles-area'],
  ['right-triangle-area-lesson', 'right-triangle-area'],
  ['triangle-height-area-lesson', 'triangle-height-area'],
  ['perpendicular-diagonals-lesson', 'perpendicular-diagonals'],
] as const;

async function noOverflowOrRawKeys(page: Page) {
  const r = await page.evaluate(() => ({
    over: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    raw: /areaUnit\.|signedFoundation\.|\{\{/.test(document.body.innerText),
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
    case 'algExpr':
      await page.getByTestId('sn-alg').fill(canonicalAnswer(question));
      await page.getByTestId('sn-alg').press('Enter');
      return;
    case 'open': {
      const values = JSON.parse(canonicalAnswer(question)) as string[];
      for (const [index, name] of spec.vars.entries()) await page.getByTestId(`sn-open-${name}`).fill(values[index]);
      await page.getByTestId('sn-check').click();
      return;
    }
    case 'points': {
      const given = spec.mode === 'set' ? spec.solutions! : spec.example;
      for (const point of spec.mode === 'one' ? given.slice(0, 1) : given) {
        await page.getByTestId('sn-pt-x').fill(formatRational(point.x));
        await page.getByTestId('sn-pt-y').fill(formatRational(point.y));
        if (spec.mode !== 'one') await page.getByTestId('sn-pt-add').click();
      }
      await page.getByTestId('sn-check').click();
      return;
    }
    case 'multi':
      for (const id of spec.correctIds) await page.getByTestId(`sn-multi-${id}`).click();
      await page.getByTestId('sn-check').click();
      return;
    default:
      throw new Error(`the e2e driver does not know the ${spec.type} response`);
  }
}

test('the geometry topic page links to every new lesson and practice', async ({ page }) => {
  await page.goto(BASE);
  for (const slug of [...lessons.flat(), 'perimeter-area-review']) {
    await expect(page.locator(`a[href="${BASE}/${slug}"]`).first()).toBeVisible();
  }
});

for (const [slug, target] of lessons) {
  for (const width of [360, 1280]) {
    test(`${slug} walks through to practice at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await page.goto(`${BASE}/${slug}`);
      await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
      let figures = 0;
      for (let i = 0; i < 12 && (await page.getByTestId('lesson-next').count()); i += 1) {
        await noOverflowOrRawKeys(page);
        figures = Math.max(figures, await page.locator('figure svg, svg').count());
        await page.getByTestId('lesson-next').click();
      }
      await noOverflowOrRawKeys(page);
      expect(figures).toBeGreaterThan(0);
      await page.getByTestId('lesson-to-practice').click();
      await expect(page).toHaveURL(new RegExp(`${BASE}/${target}$`));
    });
  }
}

test('the triangle lesson reacts to the buttons: a right angle makes a height, and moving a corner keeps the area', async ({ page }) => {
  await page.goto(`${BASE}/triangle-height-area-lesson`);
  await page.getByTestId('tri-foot-5').click();
  await expect(page.getByTestId('tri-height-note')).toBeVisible();
  await page.getByTestId('lesson-next').click();
  await page.getByTestId('tri-shape-obtuse').click();
  await expect(page.getByTestId('tri-formula-eq')).toBeVisible();
  await page.getByTestId('lesson-next').click();
  await page.getByTestId('tri-apex-9').click();
  await expect(page.getByTestId('tri-slide-eq')).toContainText('12');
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
        await noOverflowOrRawKeys(page);
        await answer(page, question);
        await expect(page.getByTestId('sn-feedback')).toHaveClass(/is-correct/);
        if (index < all.length - 1) await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', String(index + 2), { timeout: 15_000 });
      }
      await expect(page.getByTestId('tr-results')).toBeVisible({ timeout: 15_000 });
    });
  }
}

for (const language of ['he', 'en'] as const) {
  test(`figures and units stay left to right and the page has no raw keys (${language})`, async ({ page }) => {
    await page.addInitScript((lng) => localStorage.setItem('mathematico-language', lng), language);
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto(`${BASE}/rectangles-area`);
    await page.getByTestId('tr-difficulty-intermediate').click();
    await page.getByTestId('tr-count-5').click();
    await page.getByTestId('tr-start').click();
    await expect(page.getByTestId('sn-scene')).toBeVisible();
    await noOverflowOrRawKeys(page);
    await expect(page.locator('html')).toHaveAttribute('dir', language === 'he' ? 'rtl' : 'ltr');
    // The drawing is always laid out left to right, even in a right-to-left page.
    const directions = await page.getByTestId('poly-view').evaluateAll((els) => els.map((el) => getComputedStyle(el).direction));
    for (const direction of directions) expect(direction).toBe('ltr');
  });
}
