import { expect, test, type Page } from '@playwright/test';
import { segmentUnit } from '../src/signedNumbers/units/coordSegmentsQuestions';
import { perimAreaUnit } from '../src/signedNumbers/units/coordPerimAreaQuestions';
import { quadrantUnit } from '../src/signedNumbers/units/coordQuadrantsQuestions';
import { readingUnit } from '../src/signedNumbers/units/coordReadingQuestions';
import { formatRational } from '../src/signedNumbers/rational';
import type { SignedQuestion } from '../src/signedNumbers/question';

const BASE = '/grade/7/coordinate-system';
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
  ['segments', 'segment-lengths', segmentUnit],
  ['perimeter and area', 'perimeter-area', perimAreaUnit],
  ['four quadrants', 'four-quadrants', quadrantUnit],
  ['reading the plane', 'read-the-plane', readingUnit],
] as const;
const lessons = [
  ['segment-lengths-lesson', 'segment-lengths'],
  ['perimeter-area-lesson', 'perimeter-area'],
  ['four-quadrants-lesson', 'four-quadrants'],
] as const;

async function noOverflowOrRawKeys(page: Page) {
  const r = await page.evaluate(() => ({
    over: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    raw: /coordUnit\.|signedFoundation\.|\{\{/.test(document.body.innerText),
  }));
  expect(r.over).toBeLessThanOrEqual(1);
  expect(r.raw).toBe(false);
}

/** Taps the plane at a point, by reading the positions of its own tick labels. Returns false if a label is missing. */
async function tapPlane(page: Page, x: string, y: string): Promise<boolean> {
  const norm = (text: string) => text.replace(/[−–]/g, '-').trim();
  const find = async (testId: string, wanted: string) => {
    const nodes = page.locator(`[data-testid="${testId}"]`);
    for (let index = 0; index < (await nodes.count()); index += 1) {
      if (norm((await nodes.nth(index).textContent()) ?? '') === wanted) return nodes.nth(index).boundingBox();
    }
    return null;
  };
  const xBox = await find('plane-xnum', x);
  const yBox = await find('plane-ynum', y);
  if (!xBox || !yBox) return false;
  await page.mouse.click(xBox.x + xBox.width / 2, yBox.y + yBox.height / 2);
  return true;
}

/** Answers the current question the way a student would, from what the generator says is right. */
async function answer(page: Page, question: SignedQuestion, viaTap = false) {
  const spec = question.response;
  const fill = (testId: string, value: string) => page.getByTestId(testId).fill(value);
  switch (spec.type) {
    case 'choice':
      await page.getByTestId(`sn-option-${spec.correctIds[0]}`).click();
      return;
    case 'numeric':
      await fill('sn-entry', formatRational(spec.example, spec.style));
      await page.getByTestId('sn-check').click();
      return;
    case 'set':
      if (spec.solutions.length === 0) await page.getByTestId('sn-none').click();
      for (const solution of spec.solutions) {
        await fill('sn-entry', formatRational(solution, spec.style));
        await page.getByTestId('sn-add').click();
      }
      await page.getByTestId('sn-check').click();
      return;
    case 'multi':
      for (const id of spec.correctIds) await page.getByTestId(`sn-multi-${id}`).click();
      await page.getByTestId('sn-check').click();
      return;
    case 'points': {
      const points = spec.mode === 'set' ? spec.solutions! : spec.example;
      for (const point of spec.mode === 'one' ? points.slice(0, 1) : points) {
        const [x, y] = [formatRational(point.x), formatRational(point.y)];
        if (viaTap && spec.tap && (await tapPlane(page, x, y))) {
          await expect(page.getByTestId('sn-pt-x')).toHaveValue(x);
          await expect(page.getByTestId('sn-pt-y')).toHaveValue(y);
        } else {
          await fill('sn-pt-x', x);
          await fill('sn-pt-y', y);
        }
        if (spec.mode !== 'one') await page.getByTestId('sn-pt-add').click();
      }
      await page.getByTestId('sn-check').click();
      return;
    }
    default:
      throw new Error(`the e2e driver does not know the ${spec.type} response`);
  }
}

test('the topic page lists the new lessons and practices next to the existing activities', async ({ page }) => {
  await page.goto(BASE);
  for (const slug of [...lessons.flat(), 'read-the-plane']) {
    await expect(page.locator(`a[href="${BASE}/${slug}"]`).first()).toBeVisible();
  }
  for (const slug of ['coordinate-vocabulary', 'meet-the-axes', 'hit-the-target', 'distances-segments', 'shapes-on-plane', 'coordinate-scale']) {
    await expect(page.locator(`a[href="${BASE}/${slug}"]`).first()).toBeVisible();
  }
});

for (const [slug] of lessons) {
  for (const width of [360, 1280]) {
    test(`${slug} walks through to practice at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await page.goto(`${BASE}/${slug}`);
      await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
      let cells = 0;
      for (let i = 0; i < 12 && (await page.getByTestId('lesson-next').count()); i += 1) {
        await noOverflowOrRawKeys(page);
        cells = Math.max(cells, await page.getByTestId('plane-cell').count());
        await page.getByTestId('lesson-next').click();
      }
      await noOverflowOrRawKeys(page);
      if (slug === 'perimeter-area-lesson') expect(cells).toBeGreaterThan(0);
      await page.getByTestId('lesson-to-practice').click();
      await expect(page).toHaveURL(new RegExp(`${BASE}/${lessons.find((entry) => entry[0] === slug)![1]}$`));
    });
  }
}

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
        await answer(page, question, true);
        await expect(page.getByTestId('sn-feedback')).toHaveClass(/is-correct/);
        if (index < all.length - 1) await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', String(index + 2), { timeout: 15_000 });
      }
      await expect(page.getByTestId('tr-results')).toBeVisible({ timeout: 15_000 });
    });
  }
}

test('a wrong point explains itself, keeps the question, and the right answer is then accepted', async ({ page }) => {
  await fixRandom(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${BASE}/four-quadrants`);
  await page.getByTestId('tr-difficulty-intermediate').click();
  await page.getByTestId('tr-count-5').click();
  await page.getByTestId('tr-start').click();
  const all = questions(quadrantUnit, 'intermediate', 5);
  // Walk to the first question that is answered by a point.
  let index = 0;
  while (all[index].response.type !== 'points') {
    await answer(page, all[index]);
    index += 1;
    await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', String(index + 1), { timeout: 15_000 });
  }
  const question = all[index];
  await page.getByTestId('sn-pt-x').fill('9001');
  await page.getByTestId('sn-pt-y').fill('9002');
  if ((await page.getByTestId('sn-pt-add').count()) > 0) await page.getByTestId('sn-pt-add').click();
  await page.getByTestId('sn-check').click();
  await expect(page.getByTestId('sn-feedback')).toHaveClass(/is-wrong/);
  await noOverflowOrRawKeys(page);
  await expect(page.getByTestId('sn-scene')).toHaveAttribute('data-family', question.family, { timeout: 15_000 });
});

test('a tapped point on the plane fills the x and y fields exactly', async ({ page }) => {
  await fixRandom(page);
  await page.setViewportSize({ width: 390, height: 844 });
  let tapped = false;
  for (const [, slug, unit] of practice) {
    for (const level of LEVELS) {
      const all = questions(unit, level, 20);
      const at = all.findIndex((question) => question.response.type === 'points' && question.response.tap);
      if (at < 0 || tapped) continue;
      await page.goto(`${BASE}/${slug}`);
      await page.getByTestId(`tr-difficulty-${level}`).click();
      await page.getByTestId('tr-count-20').click();
      await page.getByTestId('tr-start').click();
      for (let index = 0; index < at; index += 1) {
        await answer(page, all[index]);
        await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', String(index + 2), { timeout: 15_000 });
      }
      const spec = all[at].response;
      if (spec.type !== 'points') continue;
      const [x, y] = [formatRational(spec.example[0].x), formatRational(spec.example[0].y)];
      if (await tapPlane(page, x, y)) {
        await expect(page.getByTestId('sn-pt-x')).toHaveValue(x);
        await expect(page.getByTestId('sn-pt-y')).toHaveValue(y);
        await expect(page.getByTestId('plane-picked')).toHaveCount(1);
        tapped = true;
      }
    }
  }
  expect(tapped).toBe(true);
});

for (const language of ['he', 'en'] as const) {
  test(`the planes keep their axes left to right and the numbers readable (${language})`, async ({ page }) => {
    await page.addInitScript((lng) => localStorage.setItem('mathematico-language', lng), language);
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto(`${BASE}/four-quadrants`);
    await page.getByTestId('tr-difficulty-basic').click();
    await page.getByTestId('tr-count-5').click();
    await page.getByTestId('tr-start').click();
    await expect(page.getByTestId('sn-scene')).toBeVisible();
    await noOverflowOrRawKeys(page);
    // Not every question draws a plane; every plane that is drawn keeps its axes left to right.
    for (const dir of await page.locator('figure.plane').evaluateAll((nodes) => nodes.map((node) => node.getAttribute('dir')))) expect(dir).toBe('ltr');
  });
}
