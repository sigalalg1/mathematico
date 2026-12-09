import { expect, test, type Page } from '@playwright/test';
import { generateQuadrilateralsQuestions } from '../src/geometry4/units/quadrilaterals/questions';
import { decodeGridPoints, decodeIds, type Geo4Difficulty, type Geo4Question } from '../src/geometry4/question';
import { parsePieces, type Piece } from '../src/geometry4/trianglePieces';

// G4G-02 (Grade 4 quadrilaterals, rectangles, squares and shapes made of triangles): the recognition,
// construction and compose families and the lesson, in Hebrew (RTL) and English on a phone-sized screen.

const BASE = '/grade/4/geometry/quadrilaterals';
// A fixed random source makes the session repeatable: the page draws this seed.
const SEED = Math.floor(0.5 * 0xffffffff);
const fixRandom = (page: Page) => page.addInitScript(() => void (Math.random = () => 0.5));
const questions = (difficulty: Geo4Difficulty): Geo4Question[] => generateQuadrilateralsQuestions({ difficulty, count: 20, seed: SEED }).map((entry) => entry.payload!);
const LANGUAGES = [
  ['he', 'rtl'],
  ['en', 'ltr'],
] as const;
const SHOTS = process.env.G4G_SHOTS;

async function open(page: Page, language: string, path: string, width = 360) {
  await page.addInitScript((lng) => localStorage.setItem('mathematico-language', lng), language);
  await fixRandom(page);
  await page.setViewportSize({ width, height: width < 600 ? 800 : 900 });
  await page.goto(path);
}

async function checkLayout(page: Page) {
  const r = await page.evaluate(() => ({
    over: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    raw: /geometry4\.|g4g02\.|\{\{/.test(document.body.innerText),
  }));
  expect(r.over).toBeLessThanOrEqual(1);
  expect(r.raw).toBe(false);
  for (const svg of await page.locator('svg.geo4-canvas').all()) await expect(svg).toHaveCSS('direction', 'ltr');
}

/** The state of one board cell, as the cell cycle names it (0 empty, 1-4 one triangle, 5-6 two triangles). */
const cellState = (pieces: readonly Piece[], x: number, y: number): number => {
  const here = pieces.filter((p) => p.x === x && p.y === y);
  if (here.length === 0) return 0;
  if (here.length === 1) return here[0].o + 1;
  return here.some((p) => p.o === 0) ? 5 : 6;
};

/** Taps with a dispatched click: figure labels and marks can sit over a hit area. */
const press = (page: Page, id: string) => page.getByTestId(`geo-hit-${id}`).dispatchEvent('click');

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
  if (r.type === 'grid') {
    for (const p of decodeGridPoints(q.solution)) await page.getByTestId(`grid-${p.x}-${p.y}`).click();
    await page.getByTestId('geo4-check').click();
    return;
  }
  if (r.type === 'compose') {
    const pieces = parsePieces(q.solution, { cols: r.cols, rows: r.rows }) ?? [];
    for (const cell of new Set(pieces.map((p) => `${p.x},${p.y}`))) {
      const [x, y] = cell.split(',').map(Number);
      for (let i = 0; i < cellState(pieces, x, y); i += 1) await page.getByTestId(`cell-${x}-${y}`).click();
    }
    await page.getByTestId('geo4-check').click();
    return;
  }
  for (const id of decodeIds(q.solution)) await press(page, id);
  await page.getByTestId('geo4-check').click();
}

async function start(page: Page, level: Geo4Difficulty) {
  await page.getByTestId(`tr-difficulty-${level}`).click();
  await page.getByTestId('tr-count-20').click();
  await page.getByTestId('tr-start').click();
}

for (const [language, dir] of LANGUAGES) {
  test.describe(`${language} ${dir} at 360px`, () => {
    test.setTimeout(300_000);

    for (const level of ['basic', 'intermediate', 'advanced'] as const) {
      test(`the whole ${level} session can be completed correctly, with no overflow or raw keys`, async ({ page }) => {
        await open(page, language, BASE);
        await expect(page.locator('html')).toHaveAttribute('dir', dir);
        await start(page, level);
        const all = questions(level);
        const shot = new Set<string>();
        for (let i = 0; i < all.length; i += 1) {
          await expect(page.getByTestId('geo4-question')).toHaveAttribute('data-family', all[i].family);
          await checkLayout(page);
          if (SHOTS && !shot.has(all[i].family)) {
            shot.add(all[i].family);
            await page.screenshot({ path: `${SHOTS}/${level}-${all[i].family}-${language}-360.png`, fullPage: true });
          }
          await answer(page, all[i]);
          await expect(page.getByTestId('geo4-feedback')).toHaveClass(/is-correct/);
          if (i < all.length - 1) await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', String(i + 2), { timeout: 15_000 });
        }
        await expect(page.getByTestId('tr-results')).toBeVisible({ timeout: 15_000 });
      });
    }

    test('compose board: tap targets are at least 44px, a cell cycles, the count follows, a wrong shape is explained', async ({ page }) => {
      await open(page, language, BASE);
      await start(page, 'advanced');
      const all = questions('advanced');
      const index = all.findIndex((q) => q.family === 'composeShape');
      expect(index).toBeGreaterThanOrEqual(0);
      for (let i = 0; i < index; i += 1) {
        await answer(page, all[i]);
        await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', String(i + 2), { timeout: 15_000 });
      }
      const cell = page.getByTestId('cell-0-0');
      const box = (await cell.boundingBox())!;
      expect(box.width).toBeGreaterThanOrEqual(44);
      expect(box.height).toBeGreaterThanOrEqual(44);
      await expect(page.getByTestId('geo4-check')).toBeDisabled();
      await cell.click();
      await expect(cell).toHaveAttribute('data-state', '1');
      await cell.focus();
      await page.keyboard.press('Enter');
      await expect(cell).toHaveAttribute('data-state', '2');
      await page.getByTestId('geo4-check').click();
      await expect(page.getByTestId('geo4-feedback')).toHaveClass(/is-wrong/);
      expect((await page.getByTestId('geo4-check').boundingBox())!.height).toBeGreaterThanOrEqual(44);
      await checkLayout(page);
      if (SHOTS) await page.screenshot({ path: `${SHOTS}/compose-wrong-${language}-360.png`, fullPage: true });
      await page.getByTestId('geo4-reset').click();
      await expect(cell).toHaveAttribute('data-state', '0');
      await answer(page, all[index]);
      await expect(page.getByTestId('geo4-feedback')).toHaveClass(/is-correct/);
    });

    test('lesson: sides, families, the trapezoid rule, the exact right angle, shapes from triangles', async ({ page }) => {
      await open(page, language, `${BASE}/learn`);
      const next = () => page.getByTestId('geo4-next').click();
      await expect(page.getByTestId('quad-sides')).toBeVisible();
      await page.locator('[data-testid^="geo-hit-"]').nth(1).dispatchEvent('click');
      await checkLayout(page);
      if (SHOTS) await page.screenshot({ path: `${SHOTS}/lesson-sides-${language}-360.png`, fullPage: true });
      await next();
      await expect(page.getByTestId('quad-explorer')).toBeVisible();
      await page.getByTestId('explore-square').click();
      await expect(page.getByTestId('explore-squareIsRect')).toBeVisible();
      await checkLayout(page);
      if (SHOTS) await page.screenshot({ path: `${SHOTS}/lesson-explorer-${language}-360.png`, fullPage: true });
      await next();
      await next();
      await page.getByTestId('explore-trapezoid').click();
      await expect(page.getByTestId('explore-convention')).toBeVisible();
      await checkLayout(page);
      if (SHOTS) await page.screenshot({ path: `${SHOTS}/lesson-trapezoid-${language}-360.png`, fullPage: true });
      await next();
      await expect(page.getByTestId('quad-precise')).toBeVisible();
      const right = page.getByTestId('precise-right');
      expect((await right.boundingBox())!.height).toBeGreaterThanOrEqual(44);
      await right.click();
      await expect(page.getByTestId('precise-corners').locator('[data-right="true"]')).toHaveCount(2);
      await checkLayout(page);
      if (SHOTS) await page.screenshot({ path: `${SHOTS}/lesson-precise-${language}-360.png`, fullPage: true });
      await next();
      await expect(page.getByTestId('quad-compose')).toBeVisible();
      for (let i = 0; i < 5; i += 1) await page.getByTestId('cell-0-0').click();
      await expect(page.getByTestId('compose-demo-count')).toContainText('2');
      await checkLayout(page);
      if (SHOTS) await page.screenshot({ path: `${SHOTS}/lesson-compose-${language}-360.png`, fullPage: true });
      await next();
      await expect(page.getByTestId('quad-triangles-link')).toBeVisible();
      await checkLayout(page);
    });
  });
}

test('desktop 1280px: practice and lesson are laid out cleanly', async ({ page }) => {
  test.skip(!SHOTS, 'screenshots only when G4G_SHOTS is set');
  test.setTimeout(300_000);
  for (const [language] of LANGUAGES) {
    await open(page, language, `${BASE}/learn`, 1280);
    await page.screenshot({ path: `${SHOTS}/lesson-1-${language}-1280.png`, fullPage: true });
    for (let i = 0; i < 3; i += 1) await page.getByTestId('geo4-next').click();
    await page.getByTestId('explore-trapezoid').click();
    await page.screenshot({ path: `${SHOTS}/lesson-trapezoid-${language}-1280.png`, fullPage: true });
    for (let i = 0; i < 2; i += 1) await page.getByTestId('geo4-next').click();
    for (let i = 0; i < 5; i += 1) await page.getByTestId('cell-0-0').click();
    await page.screenshot({ path: `${SHOTS}/lesson-compose-${language}-1280.png`, fullPage: true });
    await page.goto(BASE);
    await start(page, 'advanced');
    const all = questions('advanced');
    const index = all.findIndex((q) => q.family === 'composeShape');
    for (let i = 0; i < index; i += 1) {
      await answer(page, all[i]);
      await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', String(i + 2), { timeout: 15_000 });
    }
    await page.getByTestId('cell-0-0').click();
    await page.screenshot({ path: `${SHOTS}/compose-${language}-1280.png`, fullPage: true });
  }
});
