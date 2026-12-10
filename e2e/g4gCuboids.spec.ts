import { expect, test, type Page } from '@playwright/test';
import { generateCuboidDiagonalQuestions, generateCuboidQuestions } from '../src/geometry4/units/cuboids/questions';
import { decodeIds, type Geo4Difficulty, type Geo4Question } from '../src/geometry4/question';

// G4G-06 (Grade 4 cuboids, cubes, dimensions and diagonals): both practice units, the interactive solid
// (turning, drawing modes, hidden parts, touch and keyboard selection) and the lessons, in Hebrew (RTL) and
// English on a phone-sized screen and at desktop width.

const CUBOIDS = '/grade/4/geometry/cuboids';
const DIAGONALS = '/grade/4/geometry/cuboid-diagonals';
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
  for (const svg of await page.locator('svg.sv-svg').all()) await expect(svg).toHaveCSS('direction', 'ltr');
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

async function playUntil(page: Page, questions: Geo4Question[], level: Geo4Difficulty, family: string): Promise<Geo4Question> {
  await start(page, level);
  const index = questions.findIndex((q) => q.family === family);
  expect(index, family).toBeGreaterThanOrEqual(0);
  for (let i = 0; i < index; i += 1) {
    await answer(page, questions[i]);
    await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', String(i + 2), { timeout: 15_000 });
  }
  return questions[index];
}

const units = [
  { name: 'cuboids', path: CUBOIDS, make: (level: Geo4Difficulty): Geo4Question[] => generateCuboidQuestions({ difficulty: level, count: COUNT, seed: SEED }).map((e) => e.payload!) },
  { name: 'diagonals', path: DIAGONALS, make: (level: Geo4Difficulty): Geo4Question[] => generateCuboidDiagonalQuestions({ difficulty: level, count: COUNT, seed: SEED }).map((e) => e.payload!) },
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

    test('the solid turns with the buttons and with a drag, resets, and the three drawing modes show or hide the back', async ({ page }) => {
      await open(page, language, DIAGONALS);
      await playUntil(page, units[1].make('basic'), 'basic', 'pickSegment');
      await checkLayout(page);
      const viewer = page.getByTestId('cuboid-viewer');
      const yaw0 = await viewer.getAttribute('data-yaw');
      await page.getByTestId('cv-right').click();
      const yaw1 = await viewer.getAttribute('data-yaw');
      expect(yaw1).not.toBe(yaw0);
      await page.getByTestId('cv-left').click();
      expect(await viewer.getAttribute('data-yaw')).toBe(yaw0);
      // a horizontal drag turns the solid by a quarter turn
      const box = (await page.getByTestId('cuboid-viewer-figure').boundingBox())!;
      await page.mouse.move(box.x + 30, box.y + box.height / 2);
      await page.mouse.down();
      await page.mouse.move(box.x + 140, box.y + box.height / 2, { steps: 6 });
      await page.mouse.up();
      expect(await viewer.getAttribute('data-yaw')).not.toBe(yaw0);
      await page.getByTestId('cv-reset').click();
      expect(await viewer.getAttribute('data-yaw')).toBe(yaw0);
      await page.getByTestId('cv-mode-solid').click();
      await expect(viewer.locator('line[data-hidden="true"]')).toHaveCount(0);
      await page.getByTestId('cv-mode-transparent').click();
      await expect(viewer.locator('line[data-hidden="true"]')).toHaveCount(3);
      await page.getByTestId('cv-mode-wireframe').click();
      await expect(viewer.locator('polygon[data-testid^="sv-face-"]')).toHaveCount(0);
      if (SHOTS) await page.screenshot({ path: `${SHOTS}/solid-wireframe-${language}-360.png`, fullPage: true });
    });

    test('touch selection: vertex buttons and the vertices on the solid are usable, hidden vertices included, and a repeated vertex is refused', async ({ page }) => {
      await open(page, language, DIAGONALS);
      await playUntil(page, units[1].make('basic'), 'basic', 'pickSegment');
      await page.getByTestId('cv-mode-wireframe').click();
      for (const chip of await page.locator('[data-testid^="sv-chip-"]').all()) expect((await chip.boundingBox())!.height).toBeGreaterThanOrEqual(44);
      expect((await page.getByTestId('cv-left').boundingBox())!.height).toBeGreaterThanOrEqual(44);
      expect((await page.getByTestId('geo4-check').boundingBox())!.height).toBeGreaterThanOrEqual(44);
      const dot = (await page.getByTestId('sv-sel-vertex-110').boundingBox())!;
      expect(Math.min(dot.width, dot.height)).toBeGreaterThanOrEqual(30);
      // tap a vertex on the drawing, then the same vertex again: nothing is drawn
      await page.getByTestId('sv-sel-vertex-110').dispatchEvent('click');
      await expect(page.getByTestId('sv-chip-110')).toHaveAttribute('aria-pressed', 'true');
      await page.getByTestId('sv-sel-vertex-110').dispatchEvent('click');
      await expect(page.getByTestId('sv-chip-110')).toHaveAttribute('aria-pressed', 'false');
      await expect(page.getByTestId('geo4-check')).toBeDisabled();
      // the keyboard reaches the same buttons
      await page.getByTestId('sv-chip-000').focus();
      await page.keyboard.press('Enter');
      await page.getByTestId('sv-chip-111').focus();
      await page.keyboard.press('Space');
      await expect(page.getByTestId('solid-seg-000-111')).toBeVisible();
      await checkLayout(page);
    });

    test('hidden parts: the hidden edges are selectable from the buttons and a wrong choice is explained', async ({ page }) => {
      await open(page, language, CUBOIDS);
      const q = await playUntil(page, units[0].make('intermediate'), 'intermediate', 'hiddenParts');
      await checkLayout(page);
      const ids = decodeIds(q.solution);
      await page.getByTestId(`sv-chip-${ids[0]}`).click();
      await page.getByTestId('geo4-check').click();
      await expect(page.getByTestId('geo4-feedback')).toHaveClass(/is-wrong/);
      await checkLayout(page);
      await page.getByTestId('geo4-reset').click();
      await answer(page, q);
      await expect(page.getByTestId('geo4-feedback')).toHaveClass(/is-correct/);
    });

    test('lessons: the cuboid lesson and the diagonal lesson work step by step', async ({ page }) => {
      await open(page, language, `${CUBOIDS}/learn`);
      await expect(page.getByTestId('cuboid-explore')).toBeVisible();
      await page.getByTestId('explore-all').click();
      await expect(page.getByTestId('explore-fact')).toContainText('6');
      await checkLayout(page);
      for (let i = 0; i < 4; i += 1) {
        await page.getByTestId('geo4-next').click();
        await checkLayout(page);
      }
      await expect(page.getByTestId('cuboid-stack')).toBeVisible();
      await expect(page.getByTestId('geo4-finish')).toBeVisible();
      await page.goto(`${DIAGONALS}/learn`);
      await page.getByTestId('sv-chip-000').click();
      await page.getByTestId('sv-chip-111').click();
      await page.getByTestId('pairs-guess-body').click();
      await expect(page.getByTestId('pairs-fact')).toHaveClass(/is-right/);
      await checkLayout(page);
      await page.getByTestId('geo4-next').click();
      await page.getByTestId('four-show').click();
      await expect(page.getByTestId('four-fact')).toContainText('4');
      await checkLayout(page);
      if (SHOTS) await page.screenshot({ path: `${SHOTS}/lesson-four-${language}-360.png`, fullPage: true });
    });

    test('the geometry hub lists both cuboid units and their links work', async ({ page }) => {
      await open(page, language, '/grade/4/geometry');
      const unit = page.getByTestId('geo4-unit-cuboids');
      await expect(unit.locator('a')).toHaveCount(2);
      await expect(page.getByTestId('geo4-unit-cuboidDiagonals').locator('a')).toHaveCount(2);
      await unit.locator('a').first().click();
      await expect(page).toHaveURL(/\/grade\/4\/geometry\/cuboids\/learn$/);
      await checkLayout(page);
    });
  });
}

test('desktop 1280px: practice and lessons are laid out cleanly', async ({ page }) => {
  test.setTimeout(300_000);
  for (const [language] of LANGUAGES) {
    await open(page, language, `${CUBOIDS}/learn`, 1280);
    await checkLayout(page);
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/lesson-1-${language}-1280.png`, fullPage: true });
    await page.goto(CUBOIDS);
    await playUntil(page, units[0].make('basic'), 'basic', 'selectParts');
    await checkLayout(page);
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/select-${language}-1280.png`, fullPage: true });
    await page.goto(DIAGONALS);
    await playUntil(page, units[1].make('intermediate'), 'intermediate', 'pickSegment');
    await checkLayout(page);
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/segment-${language}-1280.png`, fullPage: true });
  }
});
