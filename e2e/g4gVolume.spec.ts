import { expect, test, type Page } from '@playwright/test';
import { generateCapacityQuestions, generateDensityQuestions, generateVolumeQuestions } from '../src/geometry4/units/volume/questions';
import { decodeIds, type Geo4Difficulty, type Geo4Question } from '../src/geometry4/question';

// G4G-08 (Grade 4 volume, capacity, units and density): the three practice units, building a solid cube by cube and a box
// with steppers, the lessons and the hub, in Hebrew (RTL) and English on a phone-sized screen and at desktop width.

const VOLUME = '/grade/4/geometry/volume';
const CAPACITY = '/grade/4/geometry/capacity';
const DENSITY = '/grade/4/geometry/density';
const SEED = Math.floor(0.5 * 0xffffffff);
const COUNT = 10;
const fixRandom = (page: Page) => page.addInitScript(() => void (Math.random = () => 0.5));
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
    raw: /geometry4\.|solids\.|\{\{|undefined|NaN/.test(document.body.innerText),
  }));
  expect(r.over).toBeLessThanOrEqual(1);
  expect(r.raw).toBe(false);
  for (const svg of await page.locator('svg.nf-svg, svg.sv-svg').all()) await expect(svg).toHaveCSS('direction', 'ltr');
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
  if (r.type === 'multi') {
    for (const id of decodeIds(value)) await page.getByTestId(`geo4-multi-${id}`).click();
    await page.getByTestId('geo4-check').click();
    return;
  }
  if (r.type === 'dims') {
    const edges = value.split(',').map(Number);
    for (let axis = 0; axis < edges.length; axis += 1) for (let i = 1; i < edges[axis]; i += 1) await page.getByTestId(`dims-${axis}-more`).click();
    await page.getByTestId('geo4-check').click();
    return;
  }
  if (r.type === 'plan') {
    const rows = value.split(';').map((row) => row.split(',').map(Number));
    for (let y = 0; y < rows.length; y += 1) for (let x = 0; x < rows[y].length; x += 1) for (let i = 0; i < rows[y][x]; i += 1) await page.getByTestId(`stack-cell-${y}-${x}`).click();
    await page.getByTestId('geo4-check').click();
    return;
  }
  throw new Error(`unexpected response ${r.type}`);
}

async function start(page: Page, level: Geo4Difficulty, count = COUNT) {
  await page.getByTestId(`tr-difficulty-${level}`).click();
  await page.getByTestId(`tr-count-${count}`).click();
  await page.getByTestId('tr-start').click();
}

async function playUntil(page: Page, questions: Geo4Question[], level: Geo4Difficulty, pred: (q: Geo4Question) => boolean, count = COUNT): Promise<Geo4Question> {
  await start(page, level, count);
  const index = questions.findIndex(pred);
  expect(index).toBeGreaterThanOrEqual(0);
  for (let i = 0; i < index; i += 1) {
    await answer(page, questions[i]);
    await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', String(i + 2), { timeout: 15_000 });
  }
  return questions[index];
}

const units = [
  { name: 'volume', path: VOLUME, make: (level: Geo4Difficulty, count = COUNT): Geo4Question[] => generateVolumeQuestions({ difficulty: level, count, seed: SEED }).map((e) => e.payload!) },
  { name: 'capacity', path: CAPACITY, make: (level: Geo4Difficulty, count = COUNT): Geo4Question[] => generateCapacityQuestions({ difficulty: level, count, seed: SEED }).map((e) => e.payload!) },
  { name: 'density', path: DENSITY, make: (level: Geo4Difficulty, count = COUNT): Geo4Question[] => generateDensityQuestions({ difficulty: level, count, seed: SEED }).map((e) => e.payload!) },
];

for (const [language, dir] of LANGUAGES) {
  test.describe(`${language} ${dir} at 360px`, () => {
    test.setTimeout(300_000);

    for (const unit of units) {
      for (const level of ['basic', 'intermediate', 'advanced'] as const) {
        test(`${unit.name}: the whole ${level} session can be completed correctly, with no overflow or raw keys`, async ({ page }) => {
          await open(page, language, unit.path);
          await expect(page.locator('html')).toHaveAttribute('dir', dir);
          await start(page, level);
          const all = unit.make(level);
          const shot = new Set<string>();
          for (let i = 0; i < all.length; i += 1) {
            await expect(page.getByTestId('geo4-question')).toHaveAttribute('data-family', all[i].family);
            await checkLayout(page);
            if (SHOTS && !shot.has(all[i].family)) {
              shot.add(all[i].family);
              await page.screenshot({ path: `${SHOTS}/${unit.name}-${level}-${all[i].family}-${language}-360.png`, fullPage: true });
            }
            await answer(page, all[i]);
            await expect(page.getByTestId('geo4-feedback')).toHaveClass(/is-correct/);
            if (i < all.length - 1) await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', String(i + 2), { timeout: 15_000 });
          }
          await expect(page.getByTestId('tr-results')).toBeVisible({ timeout: 15_000 });
        });
      }
    }

    test('building a solid: the taps are buttons of at least 30px, undo and remove work, a wrong solid is explained', async ({ page }) => {
      await open(page, language, VOLUME);
      const q = await playUntil(page, units[0].make('basic', 20), 'basic', (x) => x.response.type === 'plan', 20);
      await checkLayout(page);
      await expect(page.getByTestId('geo4-check')).toBeDisabled();
      const box = (await page.getByTestId('stack-cell-0-0').boundingBox())!;
      expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(30);
      await page.getByTestId('stack-cell-0-0').click();
      await page.getByTestId('stack-cell-0-0').click();
      await expect(page.getByTestId('stack-count')).toContainText('2');
      await page.getByTestId('geo4-undo').click();
      await expect(page.getByTestId('stack-count')).toContainText('1');
      await page.getByTestId('stack-mode-remove').click();
      await page.getByTestId('stack-cell-0-0').click();
      await expect(page.getByTestId('geo4-check')).toBeDisabled();
      await page.getByTestId('stack-mode-add').click();
      await page.getByTestId('stack-cell-0-0').click();
      await page.getByTestId('geo4-check').click();
      await expect(page.getByTestId('geo4-feedback')).toHaveClass(/is-wrong/);
      await checkLayout(page);
      await page.getByTestId('geo4-reset').click();
      await answer(page, q);
      await expect(page.getByTestId('geo4-feedback')).toHaveClass(/is-correct/);
      if (SHOTS) await page.screenshot({ path: `${SHOTS}/build-solid-${language}-360.png`, fullPage: true });
    });

    test('building a box: the steppers change one edge at a time, the product follows, a wrong box is explained', async ({ page }) => {
      await open(page, language, VOLUME);
      const q = await playUntil(page, units[0].make('intermediate'), 'intermediate', (x) => x.response.type === 'dims');
      await checkLayout(page);
      await page.getByTestId('dims-0-more').click();
      await page.getByTestId('dims-1-more').click();
      await page.getByTestId('dims-2-more').click();
      await expect(page.getByTestId('dims-product')).toContainText('8');
      await page.getByTestId('geo4-check').click();
      await expect(page.getByTestId('geo4-feedback')).toHaveClass(/is-wrong/);
      await checkLayout(page);
      await page.getByTestId('geo4-reset').click();
      await expect(page.getByTestId('dims-product')).toContainText('1');
      await answer(page, q);
      await expect(page.getByTestId('geo4-feedback')).toHaveClass(/is-correct/);
    });

    test('lessons: every step of the three lessons renders and the last step leads back to the hub', async ({ page }) => {
      for (const [path, steps] of [[VOLUME, 5], [CAPACITY, 5], [DENSITY, 4]] as const) {
        await open(page, language, `${path}/learn`);
        await checkLayout(page);
        for (let i = 0; i < steps - 1; i += 1) {
          await page.getByTestId('geo4-next').click();
          await checkLayout(page);
        }
        await expect(page.getByTestId('geo4-finish')).toBeVisible();
        if (SHOTS) await page.screenshot({ path: `${SHOTS}/lesson-${path.split('/').pop()}-${language}-360.png`, fullPage: true });
      }
    });

    test('the volume lesson builds a solid from the floor and the cube count follows', async ({ page }) => {
      await open(page, language, `${VOLUME}/learn`);
      const cell = page.getByTestId('vb-cell-0-0');
      const before = Number(await cell.textContent());
      await cell.click();
      await expect(cell).toHaveText(String(before + 1));
      await page.getByTestId('vb-mode-remove').click();
      await cell.click();
      await expect(cell).toHaveText(String(before));
      await checkLayout(page);
    });

    test('the geometry hub lists the three new units and their links work', async ({ page }) => {
      await open(page, language, '/grade/4/geometry');
      for (const id of ['volume', 'capacity', 'density']) await expect(page.getByTestId(`geo4-unit-${id}`).locator('a')).toHaveCount(2);
      await page.getByTestId('geo4-unit-density').locator('a').first().click();
      await expect(page).toHaveURL(/\/grade\/4\/geometry\/density\/learn$/);
      await checkLayout(page);
    });
  });
}

test('desktop 1280px: practice and lessons are laid out cleanly', async ({ page }) => {
  test.setTimeout(300_000);
  for (const [language] of LANGUAGES) {
    await open(page, language, `${VOLUME}/learn`, 1280);
    await checkLayout(page);
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/lesson-volume-${language}-1280.png`, fullPage: true });
    await page.goto(`${CAPACITY}/learn`);
    await checkLayout(page);
    await page.goto(VOLUME);
    await playUntil(page, units[0].make('basic', 20), 'basic', (x) => x.response.type === 'plan', 20);
    await checkLayout(page);
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/build-solid-${language}-1280.png`, fullPage: true });
    await page.goto(CAPACITY);
    await playUntil(page, units[1].make('intermediate'), 'intermediate', () => true);
    await checkLayout(page);
    await page.goto(DENSITY);
    await playUntil(page, units[2].make('basic'), 'basic', () => true);
    await checkLayout(page);
  }
});
