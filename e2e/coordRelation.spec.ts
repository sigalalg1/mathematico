import { expect, test, type Page } from '@playwright/test';
import { readingUnit } from '../src/signedNumbers/units/coordReadingQuestions';
import { formatRational } from '../src/signedNumbers/rational';
import { pt, satisfiesPoint } from '../src/signedNumbers/plane/planeModel';
import type { SignedQuestion } from '../src/signedNumbers/question';

/**
 * Coordinate relations (textbook ch.2 ex 13, 20, 22): "x equals y", "y is 1 more
 * than x", "the sum of the coordinates is 7", fill-ins, placing points from a
 * relation, and choosing the listed points that satisfy one.
 */
const PATH = '/grade/7/coordinate-system/read-the-plane';
// A 20-question session waits for the auto-advance after every answer.
test.setTimeout(240_000);
type Level = 'basic' | 'intermediate' | 'advanced';
const SEED = Math.floor(0.5 * 0x7fffffff);
const fixRandom = (page: Page) => page.addInitScript(() => void (Math.random = () => 0.5));
const RELATION_FAMILIES: Record<Level, string[]> = {
  basic: ['relCompare'],
  intermediate: ['relPlaceDerived', 'relPickPoint', 'relWhichHold'],
  advanced: ['relFourPoints', 'relWhichPoints'],
};

const sessionOf = (level: Level, count: number): SignedQuestion[] =>
  (readingUnit as unknown as { generate: (input: { difficulty: Level; count: number; seed: number }) => { payload?: SignedQuestion }[] }).generate({ difficulty: level, count, seed: SEED }).map((entry) => entry.payload!);

async function noOverflowOrRawKeys(page: Page) {
  const r = await page.evaluate(() => ({
    over: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    raw: /coordUnit\.|coordRelation\.|signedFoundation\.|\{\{/.test(document.body.innerText),
  }));
  expect(r.over).toBeLessThanOrEqual(1);
  expect(r.raw).toBe(false);
}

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
    case 'multi':
      for (const id of spec.correctIds) await page.getByTestId(`sn-multi-${id}`).click();
      await page.getByTestId('sn-check').click();
      return;
    case 'points':
      for (const point of spec.mode === 'one' ? spec.example.slice(0, 1) : spec.example) {
        await page.getByTestId('sn-pt-x').fill(formatRational(point.x));
        await page.getByTestId('sn-pt-y').fill(formatRational(point.y));
        if (spec.mode !== 'one') await page.getByTestId('sn-pt-add').click();
      }
      await page.getByTestId('sn-check').click();
      return;
    default:
      throw new Error(`the e2e driver does not know the ${spec.type} response`);
  }
}

async function start(page: Page, level: Level, count: 5 | 10 | 20) {
  await page.goto(PATH);
  await page.getByTestId(`tr-difficulty-${level}`).click();
  await page.getByTestId(`tr-count-${count}`).click();
  await page.getByTestId('tr-start').click();
  await expect(page.getByTestId('sn-scene')).toBeVisible();
}

for (const level of ['basic', 'intermediate', 'advanced'] as const) {
  test(`${level}: a 20-question session with the relation families is answered through the real screen`, async ({ page }) => {
    await fixRandom(page);
    await page.setViewportSize({ width: 390, height: 844 });
    const all = sessionOf(level, 20);
    const families = new Set(all.map((question) => question.family));
    for (const family of RELATION_FAMILIES[level]) expect(families.has(family), `${family} is in the session`).toBe(true);
    await start(page, level, 20);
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

test('several different points on the relation are graded mathematically, not against the stored answer', async ({ page }) => {
  await fixRandom(page);
  await page.setViewportSize({ width: 390, height: 844 });
  const all = sessionOf('advanced', 20);
  const at = all.findIndex((question) => question.family === 'relFourPoints');
  expect(at).toBeGreaterThanOrEqual(0);
  await start(page, 'advanced', 20);
  for (let index = 0; index < at; index += 1) {
    await answer(page, all[index]);
    await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', String(index + 2), { timeout: 15_000 });
  }
  const spec = all[at].response;
  if (spec.type !== 'points' || spec.mode !== 'many' || !spec.rule) throw new Error('shape');
  const count = spec.count!;
  // Wrong: the right number of points, but one of them is far off the relation.
  for (let k = 0; k < count; k += 1) {
    await page.getByTestId('sn-pt-x').fill(String(40 + k));
    await page.getByTestId('sn-pt-y').fill('1');
    await page.getByTestId('sn-pt-add').click();
  }
  await expect(page.getByTestId('sn-pt-count')).toBeVisible();
  await page.getByTestId('sn-check').click();
  await expect(page.getByTestId('sn-feedback')).toHaveClass(/is-wrong/);
  await noOverflowOrRawKeys(page);
  // Right: other points of the same relation than the stored example (a student's own choice).
  await expect(page.getByTestId('sn-scene')).toHaveAttribute('data-family', 'relFourPoints', { timeout: 15_000 });
  const own: [number, number][] = [];
  for (let x = 0; x <= 12 && own.length < count; x += 1) for (let y = 12; y >= 0 && own.length < count; y -= 1) if (satisfiesPoint(pt(x, y), spec.rule) && !spec.example.some((p) => p.x.n === x && p.y.n === y)) own.push([x, y]);
  expect(own.length).toBe(count);
  while ((await page.locator('[data-testid^="sn-pt-chip-"]').count()) > 0) await page.getByTestId('sn-pt-chip-0').click();
  for (const [x, y] of own) {
    await page.getByTestId('sn-pt-x').fill(String(x));
    await page.getByTestId('sn-pt-y').fill(String(y));
    await page.getByTestId('sn-pt-add').click();
  }
  await page.getByTestId('sn-check').click();
  await expect(page.getByTestId('sn-feedback')).toHaveClass(/is-correct/);
});

for (const language of ['he', 'en'] as const) {
  for (const width of [360, 1280]) {
    test(`the relation questions read well and fit ${width}px (${language})`, async ({ page }, testInfo) => {
      await page.addInitScript((lng) => localStorage.setItem('mathematico-language', lng), language);
      await fixRandom(page);
      await page.setViewportSize({ width, height: 900 });
      const shots = process.env.REL_SHOTS;
      const seen = new Set<string>();
      for (const level of ['basic', 'intermediate', 'advanced'] as const) {
        const all = sessionOf(level, 20);
        await start(page, level, 20);
        for (const [index, question] of all.entries()) {
          await expect(page.getByTestId('sn-scene')).toHaveAttribute('data-family', question.family);
          if (RELATION_FAMILIES[level].includes(question.family) && !seen.has(question.family)) {
            seen.add(question.family);
            await noOverflowOrRawKeys(page);
            // Every plane keeps its axes left to right, whatever the page language.
            for (const dir of await page.locator('figure.plane').evaluateAll((nodes) => nodes.map((node) => node.getAttribute('dir')))) expect(dir).toBe('ltr');
            if (shots) await page.screenshot({ path: `${shots}/rel-${language}-${width}-${question.family}.png`, fullPage: true });
          }
          await answer(page, question);
          await expect(page.getByTestId('sn-feedback')).toHaveClass(/is-correct/);
          // Once every relation family of this level has been looked at there is no need to finish the session.
          if (RELATION_FAMILIES[level].every((family) => seen.has(family))) break;
          if (index < all.length - 1) await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', String(index + 2), { timeout: 15_000 });
        }
      }
      expect(seen.size).toBeGreaterThanOrEqual(6);
      testInfo.annotations.push({ type: 'families', description: [...seen].join(',') });
    });
  }
}
