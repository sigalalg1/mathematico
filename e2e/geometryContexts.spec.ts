import { expect, test, type Page } from '@playwright/test';
import { rectUnit } from '../src/signedNumbers/units/areaRectQuestions';
import { rtUnit } from '../src/signedNumbers/units/areaRightTriQuestions';
import { diagUnit } from '../src/signedNumbers/units/areaDiagQuestions';
import { paReviewUnit } from '../src/signedNumbers/units/areaReviewQuestions';
import { volumeUnit } from '../src/signedNumbers/units/solidVolumeQuestions';
import { cbReviewUnit } from '../src/signedNumbers/units/solidReviewQuestions';
import { canonicalAnswer } from '../src/signedNumbers/answers';
import { formatRational } from '../src/signedNumbers/rational';
import type { SignedQuestion } from '../src/signedNumbers/question';

/**
 * Price and cost problems (perimeter and area) and water-level and displacement
 * problems (cuboid volume), answered through the real screen in Hebrew and
 * English at phone and desktop widths.
 */
const BASE = '/grade/7/geometry';
type Level = 'basic' | 'intermediate' | 'advanced';
const SEED = Math.floor(0.5 * 0x7fffffff);
const fixRandom = (page: Page) => page.addInitScript(() => void (Math.random = () => 0.5));

interface Generated {
  generate: (input: { difficulty: Level; count: number; seed?: number }) => { payload?: SignedQuestion }[];
}
const questions = (unit: unknown, difficulty: Level, count: number) => (unit as Generated).generate({ difficulty, count, seed: SEED }).map((entry) => entry.payload!);

const SESSIONS: [string, string, unknown, Level, string[]][] = [
  ['rectangles', 'rectangles-area', rectUnit, 'basic', ['priceTiles']],
  ['rectangles', 'rectangles-area', rectUnit, 'intermediate', ['priceArea', 'priceFence']],
  ['rectangles', 'rectangles-area', rectUnit, 'advanced', ['priceBorder', 'pricePath', 'priceCompare']],
  ['right triangles', 'right-triangle-area', rtUnit, 'intermediate', ['priceTriangle']],
  ['perpendicular diagonals', 'perpendicular-diagonals', diagUnit, 'intermediate', ['sailCost']],
  ['perimeter and area review', 'perimeter-area-review', paReviewUnit, 'intermediate', ['pd.sailCost']],
  ['volume', 'cuboid-volume', volumeUnit, 'basic', ['levelFromVolume']],
  ['volume', 'cuboid-volume', volumeUnit, 'intermediate', ['levelLitres', 'dm3Convert']],
  ['volume', 'cuboid-volume', volumeUnit, 'advanced', ['displacement', 'pourBetween', 'fillRate']],
  ['cuboid review', 'cuboids-cubes-review', cbReviewUnit, 'advanced', ['volume.displacement']],
];

async function noOverflowOrRawKeys(page: Page) {
  const r = await page.evaluate(() => ({
    over: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    raw: /areaUnit\.|cuboidUnit\.|signedFoundation\.|\{\{/.test(document.body.innerText),
  }));
  expect(r.over).toBeLessThanOrEqual(1);
  expect(r.raw).toBe(false);
}

async function enter(page: Page, text: string) {
  await page.getByTestId('sn-entry').fill(text);
  await page.getByTestId('sn-check').click();
}

async function answer(page: Page, question: SignedQuestion) {
  const spec = question.response;
  if (spec.type === 'choice') {
    await page.getByTestId(`sn-option-${spec.correctIds[0]}`).click();
    return;
  }
  if (spec.type === 'numeric') {
    await enter(page, formatRational(spec.example, spec.style));
    return;
  }
  if (spec.type === 'algExpr') {
    await page.getByTestId('sn-alg').fill(canonicalAnswer(question));
    await page.getByTestId('sn-alg').press('Enter');
    return;
  }
  if (spec.type === 'open') {
    const values = JSON.parse(canonicalAnswer(question)) as string[];
    for (const [index, name] of spec.vars.entries()) await page.getByTestId(`sn-open-${name}`).fill(values[index]);
    await page.getByTestId('sn-check').click();
    return;
  }
  if (spec.type === 'multi') {
    for (const id of spec.correctIds) await page.getByTestId(`sn-multi-${id}`).click();
    await page.getByTestId('sn-check').click();
    return;
  }
  throw new Error(`the e2e driver does not know the ${spec.type} response`);
}

for (const [name, slug, unit, level, families] of SESSIONS) {
  test(`${name} ${level}: a 20-question session with ${families.join(', ')} is answered through the real screen`, async ({ page }) => {
    test.setTimeout(180_000);
    await fixRandom(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`${BASE}/${slug}`);
    await page.getByTestId(`tr-difficulty-${level}`).click();
    await page.getByTestId('tr-count-20').click();
    await page.getByTestId('tr-start').click();
    const all = questions(unit, level, 20);
    for (const family of families) expect(all.map((q) => q.family), family).toContain(family);
    let trapped = false;
    for (const [index, question] of all.entries()) {
      await expect(page.getByTestId('sn-scene')).toHaveAttribute('data-family', question.family);
      await noOverflowOrRawKeys(page);
      // The first question of a new family is first answered with its first wrong answer: the slip is named, then the right answer is accepted.
      if (!trapped && families.includes(question.family) && question.response.type === 'numeric' && question.traps?.length) {
        trapped = true;
        await enter(page, question.traps[0].answer);
        await expect(page.getByTestId('sn-feedback')).toHaveClass(/is-wrong/);
        await expect(page.locator('.sn-feedback-misconception')).toBeVisible();
        await noOverflowOrRawKeys(page);
        await page.getByTestId('sn-entry').fill(formatRational(question.response.example, question.response.style));
        await page.getByTestId('sn-check').click();
      } else {
        await answer(page, question);
      }
      await expect(page.getByTestId('sn-feedback')).toHaveClass(/is-correct/);
      if (index < all.length - 1) await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', String(index + 2), { timeout: 15_000 });
    }
    await expect(page.getByTestId('tr-results')).toBeVisible({ timeout: 15_000 });
  });
}

for (const language of ['he', 'en'] as const) {
  for (const width of [360, 1280]) {
    test(`a water tank with its level and a cost problem read well (${language}, ${width}px)`, async ({ page }) => {
      await fixRandom(page);
      await page.addInitScript((lng) => localStorage.setItem('mathematico-language', lng), language);
      await page.setViewportSize({ width, height: 900 });
      await page.goto(`${BASE}/cuboid-volume`);
      await page.getByTestId('tr-difficulty-advanced').click();
      await page.getByTestId('tr-count-20').click();
      await page.getByTestId('tr-start').click();
      const all = questions(volumeUnit, 'advanced', 20);
      const target = all.findIndex((q) => q.family === 'displacement');
      expect(target).toBeGreaterThanOrEqual(0);
      for (const [index, question] of all.slice(0, target).entries()) {
        await answer(page, question);
        await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', String(index + 2), { timeout: 15_000 });
      }
      await expect(page.getByTestId('sn-scene')).toHaveAttribute('data-family', 'displacement');
      await expect(page.locator('html')).toHaveAttribute('dir', language === 'he' ? 'rtl' : 'ltr');
      // The water, the earlier level and the stone are drawn, left to right whatever the page direction.
      await expect(page.getByTestId('sv-water')).toBeVisible();
      await expect(page.getByTestId('sv-water-was')).toHaveCount(1);
      await expect(page.getByTestId('sv-object')).toHaveCount(1);
      expect(await page.getByTestId('solid-view').evaluate((el) => getComputedStyle(el).direction)).toBe('ltr');
      const prompt = await page.getByTestId('sn-prompt').innerText();
      expect(prompt).toContain(language === 'he' ? 'סמ״ק' : 'cm³');
      if (language === 'he') expect(prompt).not.toMatch(/[A-Za-z]{2,}\s*\d/);
      await noOverflowOrRawKeys(page);
      if (process.env.SHOTS_DIR) await page.screenshot({ path: `${process.env.SHOTS_DIR}/water-${language}-${width}.png`, fullPage: true });
    });

    test(`the shade sail and the tiling cost read well in Hebrew units and shekels (${language}, ${width}px)`, async ({ page }) => {
      await fixRandom(page);
      await page.addInitScript((lng) => localStorage.setItem('mathematico-language', lng), language);
      await page.setViewportSize({ width, height: 900 });
      await page.goto(`${BASE}/perpendicular-diagonals`);
      await page.getByTestId('tr-difficulty-intermediate').click();
      await page.getByTestId('tr-count-20').click();
      await page.getByTestId('tr-start').click();
      const all = questions(diagUnit, 'intermediate', 20);
      const target = all.findIndex((q) => q.family === 'sailCost');
      expect(target).toBeGreaterThanOrEqual(0);
      for (const [index, question] of all.slice(0, target).entries()) {
        await answer(page, question);
        await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', String(index + 2), { timeout: 15_000 });
      }
      await expect(page.getByTestId('sn-scene')).toHaveAttribute('data-family', 'sailCost');
      const prompt = await page.getByTestId('sn-prompt').innerText();
      expect(prompt).toContain(language === 'he' ? 'ש״ח' : 'NIS');
      await noOverflowOrRawKeys(page);
      if (process.env.SHOTS_DIR) await page.screenshot({ path: `${process.env.SHOTS_DIR}/sail-${language}-${width}.png`, fullPage: true });
    });
  }
}
