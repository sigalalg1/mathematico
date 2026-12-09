import { expect, test, type Page } from '@playwright/test';
import { generateDiagonalsQuestions } from '../src/geometry4/units/diagonals/questions';
import { decodeIds, type Geo4Difficulty, type Geo4Question } from '../src/geometry4/question';
import { splitSegmentKey } from '../src/geometry4/math';

// G4G-01 (Grade 4 polygons and diagonals): construction with toggle/remove/undo, drawing from one vertex,
// the new vertex families, and the new lesson step, in Hebrew (RTL) and English on a phone-sized screen.

const BASE = '/grade/4/geometry/diagonals';
// A fixed random source makes the session repeatable: the page draws this seed.
const SEED = Math.floor(0.5 * 0xffffffff);
const fixRandom = (page: Page) => page.addInitScript(() => void (Math.random = () => 0.5));
const questions = (difficulty: Geo4Difficulty): Geo4Question[] => generateDiagonalsQuestions({ difficulty, count: 20, seed: SEED }).map((entry) => entry.payload!);
const LANGUAGES = [
  ['he', 'rtl'],
  ['en', 'ltr'],
] as const;
const SHOTS = process.env.G4G_SHOTS;

async function open(page: Page, language: string, path: string) {
  await page.addInitScript((lng) => localStorage.setItem('mathematico-language', lng), language);
  await fixRandom(page);
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto(path);
}

async function checkLayout(page: Page) {
  const r = await page.evaluate(() => ({
    over: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    raw: /geometry4\.|g4g01\.|\{\{/.test(document.body.innerText),
  }));
  expect(r.over).toBeLessThanOrEqual(1);
  expect(r.raw).toBe(false);
  for (const svg of await page.locator('svg.geo4-canvas').all()) await expect(svg).toHaveCSS('direction', 'ltr');
}

const hit = (page: Page, id: string) => page.getByTestId(`geo-hit-${id}`);
/** Taps with a dispatched click: in a figure with every diagonal drawn the centres of segments overlap. */
const press = (page: Page, id: string) => hit(page, id).dispatchEvent('click');

async function answer(page: Page, q: Geo4Question) {
  const r = q.response;
  if (r.type === 'choice') {
    await page.getByTestId(`geo4-option-${q.solution}`).click();
    return;
  }
  if (r.type === 'count') {
    await page.getByTestId('geo4-count-input').fill(q.solution);
    await page.getByTestId('geo4-check').click();
    return;
  }
  for (const id of decodeIds(q.solution)) {
    if (r.type === 'draw') {
      const [a, b] = splitSegmentKey(id);
      await hit(page, a).click();
      await hit(page, b).click();
    } else await press(page, id);
  }
  await page.getByTestId('geo4-check').click();
}

async function start(page: Page, level: Geo4Difficulty) {
  await page.getByTestId(`tr-difficulty-${level}`).click();
  await page.getByTestId('tr-count-20').click();
  await page.getByTestId('tr-start').click();
}

for (const [language, dir] of LANGUAGES) {
  test.describe(`${language} ${dir} at 360px`, () => {
    test.setTimeout(240_000);

    test('construction: tap two vertices, toggle by tapping again, remove with the chip, undo, submit', async ({ page }) => {
      await open(page, language, BASE);
      await expect(page.locator('html')).toHaveAttribute('dir', dir);
      await start(page, 'intermediate');
      const all = questions('intermediate');
      const index = all.findIndex((q) => q.family === 'draw-all-from-vertex');
      expect(index).toBeGreaterThanOrEqual(0);
      for (let i = 0; i < index; i += 1) {
        await expect(page.getByTestId('geo4-question')).toHaveAttribute('data-family', all[i].family);
        await answer(page, all[i]);
        await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', String(i + 2), { timeout: 15_000 });
      }
      const q = all[index];
      await expect(page.getByTestId('geo4-question')).toHaveAttribute('data-family', 'draw-all-from-vertex');
      const vertex = q.promptParams!.v as string;
      const solution = decodeIds(q.solution);
      const other = splitSegmentKey(solution[0]).find((id) => id !== vertex)!;
      const key = solution[0];
      const chip = page.getByTestId(`geo4-drawn-${key}`);

      await expect(page.getByTestId('geo4-draw-hint')).toBeVisible();
      await expect(page.getByTestId('geo4-check')).toBeDisabled();
      await hit(page, vertex).click();
      await hit(page, other).click();
      await expect(chip).toBeVisible();
      await expect(page.getByTestId(`geo-drawn-${key}`)).toBeVisible();
      // Tap targets: chip and action buttons are at least 44px tall.
      expect((await chip.boundingBox())!.height).toBeGreaterThanOrEqual(44);
      expect((await page.getByTestId('geo4-undo').boundingBox())!.height).toBeGreaterThanOrEqual(44);
      if (SHOTS) await page.screenshot({ path: `${SHOTS}/construct-${language}-360.png`, fullPage: true });
      // Same two vertices again, other order: the segment is removed.
      await hit(page, other).click();
      await hit(page, vertex).click();
      await expect(chip).toHaveCount(0);
      // Chip removal (keyboard: Tab to the chip, Enter).
      await hit(page, vertex).click();
      await hit(page, other).click();
      await chip.focus();
      await page.keyboard.press('Enter');
      await expect(chip).toHaveCount(0);
      // Undo.
      await hit(page, vertex).click();
      await hit(page, other).click();
      await page.getByTestId('geo4-undo').click();
      await expect(chip).toHaveCount(0);
      // One diagonal is not all of them: the answer is refused and explained, then the full set is accepted.
      await hit(page, vertex).click();
      await hit(page, other).click();
      await page.getByTestId('geo4-check').click();
      if (solution.length > 1) {
        await expect(page.getByTestId('geo4-feedback')).toHaveClass(/is-wrong/);
        await page.getByTestId('geo4-reset').click();
        await expect(page.getByTestId('geo4-drawn-list').locator('button')).toHaveCount(0);
        await answer(page, q);
      }
      await expect(page.getByTestId('geo4-feedback')).toHaveClass(/is-correct/);
      await checkLayout(page);
      if (SHOTS) await page.screenshot({ path: `${SHOTS}/construct-done-${language}-360.png`, fullPage: true });
    });

    for (const level of ['intermediate', 'advanced'] as const) {
      test(`the whole ${level} session (all new families included) can be completed correctly`, async ({ page }) => {
        await open(page, language, BASE);
        await start(page, level);
        const all = questions(level);
        const shotFamilies = new Set(['select-from-vertex', 'nonadjacent-vertices', 'compare-vertices', 'busiest-vertex', 'draw-two-vertices', 'concave-select-all']);
        const shot = new Set<string>();
        for (let i = 0; i < all.length; i += 1) {
          await expect(page.getByTestId('geo4-question')).toHaveAttribute('data-family', all[i].family);
          await checkLayout(page);
          if (SHOTS && shotFamilies.has(all[i].family) && !shot.has(all[i].family)) {
            shot.add(all[i].family);
            await page.screenshot({ path: `${SHOTS}/${all[i].family}-${language}-360.png`, fullPage: true });
          }
          await answer(page, all[i]);
          await expect(page.getByTestId('geo4-feedback')).toHaveClass(/is-correct/);
          if (i < all.length - 1) await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', String(i + 2), { timeout: 15_000 });
        }
        await expect(page.getByTestId('tr-results')).toBeVisible({ timeout: 15_000 });
      });
    }

    test('lesson: the last step compares the vertices of one polygon', async ({ page }) => {
      await open(page, language, `${BASE}/learn`);
      for (let i = 0; i < 9; i += 1) await page.getByTestId('geo4-next').click();
      await expect(page.getByTestId('vc-demo')).toBeVisible();
      const vertices = page.locator('[data-testid^="geo-hit-"]');
      await expect(vertices).toHaveCount(6);
      for (const n of [0, 2, 4]) await vertices.nth(n).click();
      await expect(page.getByTestId('vc-summary')).toHaveAttribute('data-state', 'same');
      await expect(page.getByTestId('vc-table').locator('td[data-testid^="vc-row-"]').filter({ hasText: '3' })).toHaveCount(3);
      await page.getByTestId('vc-shape-dent').click();
      await expect(vertices).toHaveCount(5);
      await checkLayout(page);
      if (SHOTS) await page.screenshot({ path: `${SHOTS}/lesson-vertices-${language}-360.png`, fullPage: true });
    });
  });
}

test('desktop 1280px: the construction and the lesson step are laid out cleanly', async ({ page }) => {
  test.skip(!SHOTS, 'screenshots only when G4G_SHOTS is set');
  test.setTimeout(240_000);
  for (const [language] of LANGUAGES) {
    await page.addInitScript((lng) => localStorage.setItem('mathematico-language', lng), language);
    await fixRandom(page);
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto(`${BASE}/learn`);
    for (let i = 0; i < 9; i += 1) await page.getByTestId('geo4-next').click();
    await page.locator('[data-testid^="geo-hit-"]').nth(0).click();
    await page.screenshot({ path: `${SHOTS}/lesson-vertices-${language}-1280.png`, fullPage: true });
    await page.goto(BASE);
    await start(page, 'intermediate');
    const all = questions('intermediate');
    const index = all.findIndex((q) => q.family === 'draw-all-from-vertex');
    for (let i = 0; i < index; i += 1) {
      await answer(page, all[i]);
      await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', String(i + 2), { timeout: 15_000 });
    }
    const vertex = all[index].promptParams!.v as string;
    const solution = decodeIds(all[index].solution);
    for (const key of solution.slice(0, 2)) {
      const [a, b] = splitSegmentKey(key);
      await hit(page, a).click();
      await hit(page, b).click();
    }
    expect(vertex.length).toBe(1);
    await page.screenshot({ path: `${SHOTS}/construct-${language}-1280.png`, fullPage: true });
  }
});
