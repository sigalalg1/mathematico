import { expect, test, type Page } from '@playwright/test';
import { generateNetQuestions, generateSurfaceQuestions } from '../src/geometry4/units/surface/questions';
import { decodeIds, type Geo4Difficulty, type Geo4Question } from '../src/geometry4/question';

// G4G-07 (Grade 4 surface area and nets of cubes and boxes): both practice units, tap-to-place net panels,
// the fold controls and the lessons, in Hebrew (RTL) and English on a phone-sized screen and at desktop width.

const SURFACE = '/grade/4/geometry/surface-area';
const NETS = '/grade/4/geometry/nets';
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
  if (r.type === 'netslots') {
    for (const id of decodeIds(value)) await page.getByTestId(`net-slot-${id}`).click();
    await page.getByTestId('geo4-check').click();
    return;
  }
  if (r.type === 'solid') {
    for (const id of decodeIds(value)) {
      if (r.kind === 'segment') for (const end of id.split('-')) await page.getByTestId(`sv-chip-${end}`).click();
      else await page.getByTestId(`sv-chip-${id}`).click();
    }
    await page.getByTestId('geo4-check').click();
    return;
  }
  throw new Error(`unexpected response ${r.type}`);
}

async function start(page: Page, level: Geo4Difficulty) {
  await page.getByTestId(`tr-difficulty-${level}`).click();
  await page.getByTestId(`tr-count-${COUNT}`).click();
  await page.getByTestId('tr-start').click();
}

async function playUntil(page: Page, questions: Geo4Question[], level: Geo4Difficulty, pred: (q: Geo4Question) => boolean): Promise<Geo4Question> {
  await start(page, level);
  const index = questions.findIndex(pred);
  expect(index).toBeGreaterThanOrEqual(0);
  for (let i = 0; i < index; i += 1) {
    await answer(page, questions[i]);
    await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', String(i + 2), { timeout: 15_000 });
  }
  return questions[index];
}

const units = [
  { name: 'surface', path: SURFACE, make: (level: Geo4Difficulty): Geo4Question[] => generateSurfaceQuestions({ difficulty: level, count: COUNT, seed: SEED }).map((e) => e.payload!) },
  { name: 'nets', path: NETS, make: (level: Geo4Difficulty): Geo4Question[] => generateNetQuestions({ difficulty: level, count: COUNT, seed: SEED }).map((e) => e.payload!) },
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
            if (all[i].foldReveal) {
              await expect(page.getByTestId('fold-reveal')).toBeVisible();
              await checkLayout(page);
            }
            if (i < all.length - 1) await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', String(i + 2), { timeout: 15_000 });
          }
          await expect(page.getByTestId('tr-results')).toBeVisible({ timeout: 15_000 });
        });
      }
    }

    test('placing panels: slots are tap and keyboard buttons of at least 30px, a wrong place is explained, undo works', async ({ page }) => {
      await open(page, language, NETS);
      const q = await playUntil(page, units[1].make('basic'), 'basic', (x) => x.response.type === 'netslots');
      if (q.response.type !== 'netslots') throw new Error('netslots');
      await checkLayout(page);
      await expect(page.getByTestId('fold-reveal')).toHaveCount(0);
      const slots = q.response.slots;
      for (const slot of slots) {
        const box = (await page.getByTestId(`net-slot-${slot.id}`).boundingBox())!;
        expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(30);
      }
      await expect(page.getByTestId('geo4-check')).toBeDisabled();
      const wrong = slots.find((s) => !q.evaluate(s.id).correct)!;
      await page.getByTestId(`net-slot-${wrong.id}`).click();
      await expect(page.getByTestId(`net-slot-${wrong.id}`)).toHaveAttribute('aria-pressed', 'true');
      await page.getByTestId('geo4-undo').click();
      await expect(page.getByTestId(`net-slot-${wrong.id}`)).toHaveAttribute('aria-pressed', 'false');
      // keyboard
      await page.getByTestId(`net-slot-${wrong.id}`).focus();
      await page.keyboard.press('Enter');
      await page.getByTestId('geo4-check').click();
      await expect(page.getByTestId('geo4-feedback')).toHaveClass(/is-wrong/);
      await checkLayout(page);
      await page.getByTestId('geo4-reset').click();
      await answer(page, q);
      await expect(page.getByTestId('geo4-feedback')).toHaveClass(/is-correct/);
      await expect(page.getByTestId('fold-reveal')).toBeVisible();
      if (SHOTS) await page.screenshot({ path: `${SHOTS}/reveal-${language}-360.png`, fullPage: true });
    });

    test('lessons: the nets lesson predicts, folds and has working controls; the surface lesson steps through', async ({ page }) => {
      await open(page, language, `${NETS}/learn`);
      await page.getByTestId('predict-yes').click();
      await expect(page.getByTestId('predict-fact')).toHaveClass(/is-right/);
      const slider = page.getByTestId('fold-slider');
      await slider.fill('100');
      await expect(slider).toHaveValue('100');
      await page.getByTestId('fold-reset').click();
      await expect(slider).toHaveValue('0');
      await checkLayout(page);
      for (let i = 0; i < 4; i += 1) {
        await page.getByTestId('geo4-next').click();
        await checkLayout(page);
      }
      await expect(page.getByTestId('geo4-finish')).toBeVisible();
      await page.goto(`${SURFACE}/learn`);
      await checkLayout(page);
      for (let i = 0; i < 4; i += 1) {
        await page.getByTestId('geo4-next').click();
        await checkLayout(page);
      }
      await expect(page.getByTestId('geo4-finish')).toBeVisible();
      if (SHOTS) await page.screenshot({ path: `${SHOTS}/lesson-surface-${language}-360.png`, fullPage: true });
    });

    test('the geometry hub lists both new units and their links work', async ({ page }) => {
      await open(page, language, '/grade/4/geometry');
      await expect(page.getByTestId('geo4-unit-surfaceArea').locator('a')).toHaveCount(2);
      const nets = page.getByTestId('geo4-unit-nets');
      await expect(nets.locator('a')).toHaveCount(2);
      await nets.locator('a').first().click();
      await expect(page).toHaveURL(/\/grade\/4\/geometry\/nets\/learn$/);
      await checkLayout(page);
    });
  });
}

test('desktop 1280px: practice and lessons are laid out cleanly', async ({ page }) => {
  test.setTimeout(300_000);
  for (const [language] of LANGUAGES) {
    await open(page, language, `${NETS}/learn`, 1280);
    await checkLayout(page);
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/lesson-nets-${language}-1280.png`, fullPage: true });
    await page.goto(`${SURFACE}/learn`);
    await checkLayout(page);
    await page.goto(NETS);
    await playUntil(page, units[1].make('intermediate'), 'intermediate', (x) => x.response.type === 'multi');
    await checkLayout(page);
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/nets-multi-${language}-1280.png`, fullPage: true });
    await page.goto(SURFACE);
    await playUntil(page, units[0].make('basic'), 'basic', () => true);
    await checkLayout(page);
  }
});
