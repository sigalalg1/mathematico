import { expect, test, type Page } from '@playwright/test';
import { generatePerimeterQuestions } from '../src/geometry4/units/perimeter/questions';
import { decodePlan, type Rect } from '../src/geometry/grid';
import type { Geo4Difficulty, Geo4Question } from '../src/geometry4/question';

// G4G-04 (Grade 4 perimeter versus area): the practice sessions, the trace and build boards, and the lesson,
// in Hebrew (RTL) and English on a phone-sized screen.

const BASE = '/grade/4/geometry/perimeter';
// A fixed random source makes the session repeatable: the page draws this seed.
const SEED = Math.floor(0.5 * 0xffffffff);
const fixRandom = (page: Page) => page.addInitScript(() => void (Math.random = () => 0.5));
const questions = (difficulty: Geo4Difficulty): Geo4Question[] => generatePerimeterQuestions({ difficulty, count: 20, seed: SEED }).map((entry) => entry.payload!);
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
    raw: /geometry4\.|g4g04\.|\{\{|undefined|NaN/.test(document.body.innerText),
  }));
  expect(r.over).toBeLessThanOrEqual(1);
  expect(r.raw).toBe(false);
  for (const svg of await page.locator('svg.gb, svg.gf').all()) await expect(svg).toHaveCSS('direction', 'ltr');
}

/** Draws every rectangle of a plan: pick the slot, tap two corner cells (dispatched clicks, a wide board scrolls sideways). */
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
  if (r.type === 'cells') {
    for (const key of value.split(';')) await page.getByTestId(`sg-${key.replace(',', '-')}`).click();
    await page.getByTestId('geo4-check').click();
    return;
  }
  if (r.type === 'trace') {
    for (const key of value.split(';')) await page.getByTestId(`edge-${key}`).dispatchEvent('click');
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

async function playUntil(page: Page, level: Geo4Difficulty, family: string): Promise<Geo4Question> {
  await start(page, level);
  const all = questions(level);
  const index = all.findIndex((q) => q.family === family);
  expect(index, family).toBeGreaterThanOrEqual(0);
  for (let i = 0; i < index; i += 1) {
    await answer(page, all[i]);
    await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', String(i + 2), { timeout: 15_000 });
  }
  return all[index];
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

    test('tracing: edges have a usable tap size, a shared edge is explained, the whole boundary is accepted', async ({ page }) => {
      await open(page, language, BASE);
      const q = await playUntil(page, 'basic', 'traceEdges');
      if (q.response.type !== 'trace') throw new Error('trace');
      await checkLayout(page);
      const boundary = q.solution.split(';');
      const edges = await page.locator('[data-testid^="edge-"]').evaluateAll((els) => els.map((el) => el.getAttribute('data-testid')!.slice(5)));
      const inside = edges.find((e) => !boundary.includes(e));
      if (inside) {
        for (const e of boundary) await page.getByTestId(`edge-${e}`).dispatchEvent('click');
        await page.getByTestId(`edge-${inside}`).dispatchEvent('click');
        await page.getByTestId('geo4-check').click();
        await expect(page.getByTestId('geo4-feedback')).toHaveClass(/is-wrong/);
        await checkLayout(page);
        if (SHOTS) await page.screenshot({ path: `${SHOTS}/trace-wrong-${language}-360.png`, fullPage: true });
        await page.getByTestId('geo4-reset').click();
      }
      expect((await page.getByTestId('geo4-check').boundingBox())!.height).toBeGreaterThanOrEqual(44);
      await answer(page, q);
      await expect(page.getByTestId('geo4-feedback')).toHaveClass(/is-correct/);
    });

    test('building: squares have a usable tap size, the area and perimeter are shown live, a valid different shape is accepted', async ({ page }) => {
      await open(page, language, BASE);
      const q = await playUntil(page, 'basic', 'buildShape');
      if (q.response.type !== 'cells') throw new Error('cells');
      await checkLayout(page);
      const cell = (await page.getByTestId('sg-0-0').boundingBox())!;
      expect(cell.width).toBeGreaterThanOrEqual(26);
      await page.getByTestId('sg-0-0').click();
      await expect(page.getByTestId('cells-stats')).toContainText('4');
      await page.getByTestId('geo4-check').click();
      await expect(page.getByTestId('geo4-feedback')).toHaveClass(/is-wrong/);
      await checkLayout(page);
      await page.getByTestId('geo4-reset').click();
      await answer(page, q);
      await expect(page.getByTestId('geo4-feedback')).toHaveClass(/is-correct/);
    });

    test('a count question shows its length unit after the box; the figure is an image', async ({ page }) => {
      await open(page, language, BASE);
      await playUntil(page, 'basic', 'rectPerimeter');
      await expect(page.getByTestId('geo4-count-unit')).toHaveText(language === 'he' ? /^(ס״מ|מ׳)$/ : /^(cm|m)$/);
      await expect(page.getByTestId('cell-figure')).toBeVisible();
      await checkLayout(page);
    });

    test('lesson: trace, explore, rectangle, same area / same perimeter, joins and holes, stories and a playable build', async ({ page }) => {
      await open(page, language, `${BASE}/learn`);
      const next = () => page.getByTestId('geo4-next').click();
      await expect(page.getByTestId('perim-trace')).toBeVisible();
      await page.getByTestId('edge-h:0,0').dispatchEvent('click');
      await expect(page.getByTestId('trace-fact')).toContainText('1');
      expect((await page.getByTestId('trace-reset').boundingBox())!.height).toBeGreaterThanOrEqual(44);
      await checkLayout(page);
      if (SHOTS) await page.screenshot({ path: `${SHOTS}/lesson-trace-${language}-360.png`, fullPage: true });
      await next();
      await page.getByTestId('sg-0-0').click();
      await page.getByTestId('sg-1-0').click();
      await expect(page.getByTestId('explore-fact')).toContainText('6');
      await checkLayout(page);
      if (SHOTS) await page.screenshot({ path: `${SHOTS}/lesson-explore-${language}-360.png`, fullPage: true });
      await next();
      await page.getByTestId('perim-w-more').click();
      await expect(page.getByTestId('rect-calcs')).toHaveText(/= 20$/);
      expect((await page.getByTestId('perim-w-more').boundingBox())!.width).toBeGreaterThanOrEqual(44);
      await checkLayout(page);
      if (SHOTS) await page.screenshot({ path: `${SHOTS}/lesson-rect-${language}-360.png`, fullPage: true });
      await next();
      await expect(page.getByTestId('same-value-3x4')).toHaveText('14');
      await page.getByTestId('same-mode-perimeter').click();
      await expect(page.getByTestId('same-value-5x5')).toHaveText('25');
      await checkLayout(page);
      if (SHOTS) await page.screenshot({ path: `${SHOTS}/lesson-same-${language}-360.png`, fullPage: true });
      await next();
      await page.getByTestId('join-joined').click();
      await expect(page.getByTestId('join-fact')).toContainText('14');
      await page.getByTestId('join-all').click();
      await checkLayout(page);
      if (SHOTS) await page.screenshot({ path: `${SHOTS}/lesson-join-${language}-360.png`, fullPage: true });
      await next();
      await page.getByTestId('story-paint').click();
      await checkLayout(page);
      if (SHOTS) await page.screenshot({ path: `${SHOTS}/lesson-story-${language}-360.png`, fullPage: true });
      await next();
      await expect(page.getByTestId('perim-build')).toBeVisible();
      await page.getByTestId('sg-0-0').click();
      await page.getByTestId('geo4-check').click();
      await expect(page.getByTestId('build-result')).toHaveClass(/is-wrong/);
      await checkLayout(page);
      if (SHOTS) await page.screenshot({ path: `${SHOTS}/lesson-build-${language}-360.png`, fullPage: true });
      await expect(page.getByTestId('geo4-finish')).toBeVisible();
    });

    test('the geometry hub lists the Perimeter unit and its two links work', async ({ page }) => {
      await open(page, language, '/grade/4/geometry');
      const unit = page.getByTestId('geo4-unit-perimeter');
      await expect(unit).toBeVisible();
      await expect(unit.locator('a')).toHaveCount(2);
      await unit.locator('a').first().click();
      await expect(page).toHaveURL(/\/grade\/4\/geometry\/perimeter\/learn$/);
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
    await page.screenshot({ path: `${SHOTS}/lesson-same-${language}-1280.png`, fullPage: true });
    await page.getByTestId('geo4-next').click();
    await page.getByTestId('join-all').click();
    await page.screenshot({ path: `${SHOTS}/lesson-join-${language}-1280.png`, fullPage: true });
    await page.goto(BASE);
    const q = await playUntil(page, 'basic', 'buildShape');
    await page.screenshot({ path: `${SHOTS}/build-${language}-1280.png`, fullPage: true });
    await answer(page, q);
    await page.screenshot({ path: `${SHOTS}/build-solved-${language}-1280.png`, fullPage: true });
    await page.goto(BASE);
    await playUntil(page, 'basic', 'traceEdges');
    await page.screenshot({ path: `${SHOTS}/trace-${language}-1280.png`, fullPage: true });
  }
});
