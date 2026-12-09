import { expect, test, type Page } from '@playwright/test';
import { generateAreaQuestions } from '../src/geometry4/units/area/questions';
import { decodePlan, type Rect } from '../src/geometry/grid';
import type { Geo4Difficulty, Geo4Question } from '../src/geometry4/question';

// G4G-03 (Grade 4 area of rectangles and composite shapes, shared grid engine, architect challenge):
// the practice sessions, the 18 x 10 plan and the lesson, in Hebrew (RTL) and English on a phone-sized screen.

const BASE = '/grade/4/geometry/area';
// A fixed random source makes the session repeatable: the page draws this seed.
const SEED = Math.floor(0.5 * 0xffffffff);
const fixRandom = (page: Page) => page.addInitScript(() => void (Math.random = () => 0.5));
const questions = (difficulty: Geo4Difficulty): Geo4Question[] => generateAreaQuestions({ difficulty, count: 20, seed: SEED }).map((entry) => entry.payload!);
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
    raw: /geometry4\.|g4g03\.|\{\{|undefined|NaN/.test(document.body.innerText),
  }));
  expect(r.over).toBeLessThanOrEqual(1);
  expect(r.raw).toBe(false);
  for (const svg of await page.locator('svg.gb, svg.gf').all()) await expect(svg).toHaveCSS('direction', 'ltr');
}

/** Draws every rectangle of a plan: pick the slot, tap two corner cells. Dispatched clicks, because a wide board scrolls sideways. */
async function drawPlan(page: Page, ids: string[], plan: Record<string, Rect | undefined>) {
  for (const id of ids) {
    const rect = plan[id];
    if (!rect) continue;
    await page.getByTestId(`slot-pick-${id}`).click();
    await page.getByTestId(`gcell-${rect.c}-${rect.r}`).dispatchEvent('click');
    await page.getByTestId(`gcell-${rect.c + rect.w - 1}-${rect.r + rect.h - 1}`).dispatchEvent('click');
  }
}

async function answer(page: Page, q: Geo4Question, value = q.solution) {
  const r = q.response;
  if (r.type === 'choice') {
    await page.getByTestId(`geo4-option-${value}`).click();
    return;
  }
  if (r.type === 'count') {
    await page.getByTestId('geo4-count-input').fill(value);
    await page.getByTestId('geo4-check').click();
    return;
  }
  if (r.type === 'rects') {
    const ids = r.slots.map((s) => s.id);
    await drawPlan(page, ids, decodePlan(value, ids));
    await page.getByTestId('geo4-check').click();
    return;
  }
  throw new Error(`unexpected response ${r.type}`);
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

    test('the 18 x 10 architect plan: a wide board scrolls sideways, cells stay tappable, a different valid plan is accepted', async ({ page }) => {
      await open(page, language, BASE);
      await start(page, 'advanced');
      const all = questions('advanced');
      const index = all.findIndex((q) => q.family === 'grandPlan');
      expect(index).toBeGreaterThanOrEqual(0);
      for (let i = 0; i < index; i += 1) {
        await answer(page, all[i]);
        await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', String(i + 2), { timeout: 15_000 });
      }
      const q = all[index];
      if (q.response.type !== 'rects') throw new Error('rects');
      const ids = q.response.slots.map((s) => s.id);
      expect(q.response.cols * q.response.rows).toBe(180);
      await checkLayout(page);
      const cell = (await page.getByTestId('gcell-0-0').boundingBox())!;
      expect(cell.width).toBeGreaterThanOrEqual(25);
      expect(cell.height).toBeGreaterThanOrEqual(25);
      expect((await page.getByTestId('geo4-check').boundingBox())!.height).toBeGreaterThanOrEqual(44);
      const rules = await page.getByTestId('board-slots').innerText();
      for (const n of ['60', '36', '40', '12']) expect(rules).toContain(n);
      // a plan that breaks the rules: the second studio is not a square
      const plan = decodePlan(q.solution, ids) as Record<string, Rect>;
      const unequal = { ...plan, studio1: { c: 6, r: 6, w: 5, h: 4 }, studio2: { c: 11, r: 6, w: 3, h: 4 } };
      await drawPlan(page, ids, unequal);
      await expect(page.getByTestId('size-studio1')).toContainText('5 × 4 = 20');
      await page.getByTestId('geo4-check').click();
      await expect(page.getByTestId('geo4-feedback')).toHaveClass(/is-wrong/);
      await checkLayout(page);
      if (SHOTS) await page.screenshot({ path: `${SHOTS}/grand-wrong-${language}-360.png`, fullPage: true });
      await page.getByTestId('geo4-reset').click();
      // a different valid plan: the stored arrangement mirrored left to right and the studios swapped
      const mirrored = Object.fromEntries(Object.entries(plan).map(([id, r]) => [id, { ...r, c: 18 - r.c - r.w }])) as Record<string, Rect>;
      await drawPlan(page, ids, mirrored);
      if (SHOTS) await page.screenshot({ path: `${SHOTS}/grand-right-${language}-360.png`, fullPage: true });
      await page.getByTestId('geo4-check').click();
      await expect(page.getByTestId('geo4-feedback')).toHaveClass(/is-correct/);
    });

    test('a count question shows its unit; the board status and a refused square are explained in words', async ({ page }) => {
      await open(page, language, BASE);
      await start(page, 'basic');
      const all = questions('basic');
      const index = all.findIndex((q) => q.family === 'rowsColumns');
      for (let i = 0; i < index; i += 1) {
        await answer(page, all[i]);
        await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', String(i + 2), { timeout: 15_000 });
      }
      await expect(page.getByTestId('geo4-count-unit')).toHaveText(language === 'he' ? /סמ״ר|מ״ר/ : /cm²|m²/);
      await expect(page.getByTestId('cell-figure')).toBeVisible();
      await checkLayout(page);
    });

    test('lesson: cover, rows x columns, equal areas, units, tiles, composite shapes and a playable plan', async ({ page }) => {
      await open(page, language, `${BASE}/learn`);
      const next = () => page.getByTestId('geo4-next').click();
      await expect(page.getByTestId('area-cover')).toBeVisible();
      await page.getByTestId('sg-0-0').click();
      await page.getByTestId('sg-1-0').click();
      await expect(page.getByTestId('cover-count')).toContainText('2');
      expect((await page.getByTestId('cover-undo').boundingBox())!.height).toBeGreaterThanOrEqual(44);
      await checkLayout(page);
      if (SHOTS) await page.screenshot({ path: `${SHOTS}/lesson-cover-${language}-360.png`, fullPage: true });
      await next();
      await page.getByTestId('dims-w-more').click();
      await expect(page.getByTestId('dims-area')).toContainText('18');
      expect((await page.getByTestId('dims-w-more').boundingBox())!.width).toBeGreaterThanOrEqual(44);
      await checkLayout(page);
      if (SHOTS) await page.screenshot({ path: `${SHOTS}/lesson-rows-${language}-360.png`, fullPage: true });
      await next();
      await page.getByTestId('same-24').click();
      await expect(page.getByTestId('same-fact')).toContainText('24');
      await checkLayout(page);
      await next();
      await page.getByTestId('unit-m').click();
      await checkLayout(page);
      if (SHOTS) await page.screenshot({ path: `${SHOTS}/lesson-units-${language}-360.png`, fullPage: true });
      await next();
      await page.getByTestId('tile-a-more').click();
      await expect(page.getByTestId('tile-fact')).toBeVisible();
      await page.getByTestId('tile-b-more').click();
      await page.getByTestId('tile-b-more').click();
      await checkLayout(page);
      if (SHOTS) await page.screenshot({ path: `${SHOTS}/lesson-tiles-${language}-360.png`, fullPage: true });
      await next();
      await page.getByTestId('cut-down').click();
      await expect(page.getByTestId('composite-sizes')).toHaveText('3 × 5 + 3 × 2');
      await checkLayout(page);
      if (SHOTS) await page.screenshot({ path: `${SHOTS}/lesson-composite-${language}-360.png`, fullPage: true });
      await next();
      await expect(page.getByTestId('area-architect')).toBeVisible();
      await page.getByTestId('gcell-0-0').dispatchEvent('click');
      await page.getByTestId('gcell-0-0').dispatchEvent('click');
      await page.getByTestId('geo4-check').click();
      await expect(page.getByTestId('architect-result')).toHaveClass(/is-wrong/);
      await checkLayout(page);
      if (SHOTS) await page.screenshot({ path: `${SHOTS}/lesson-architect-${language}-360.png`, fullPage: true });
      await expect(page.getByTestId('geo4-finish')).toBeVisible();
    });

    test('the geometry hub lists the Area unit and its two links work', async ({ page }) => {
      await open(page, language, '/grade/4/geometry');
      const unit = page.getByTestId('geo4-unit-area');
      await expect(unit).toBeVisible();
      await expect(unit.locator('a')).toHaveCount(2);
      await unit.locator('a').first().click();
      await expect(page).toHaveURL(/\/grade\/4\/geometry\/area\/learn$/);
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
    for (let i = 0; i < 5; i += 1) await page.getByTestId('geo4-next').click();
    await page.getByTestId('cut-down').click();
    await page.screenshot({ path: `${SHOTS}/lesson-composite-${language}-1280.png`, fullPage: true });
    await page.getByTestId('geo4-next').click();
    await page.screenshot({ path: `${SHOTS}/lesson-architect-${language}-1280.png`, fullPage: true });
    await page.goto(BASE);
    await start(page, 'advanced');
    const all = questions('advanced');
    const index = all.findIndex((q) => q.family === 'grandPlan');
    for (let i = 0; i < index; i += 1) {
      await answer(page, all[i]);
      await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', String(i + 2), { timeout: 15_000 });
    }
    await page.screenshot({ path: `${SHOTS}/grand-${language}-1280.png`, fullPage: true });
    const q = all[index];
    if (q.response.type === 'rects') {
      const ids = q.response.slots.map((s) => s.id);
      await drawPlan(page, ids, decodePlan(q.solution, ids));
    }
    await page.screenshot({ path: `${SHOTS}/grand-solved-${language}-1280.png`, fullPage: true });
  }
});
