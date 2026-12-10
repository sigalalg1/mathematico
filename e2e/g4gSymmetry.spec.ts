import { expect, test, type Page } from '@playwright/test';
import { generateFamiliarShapesQuestions, generateReflectionQuestions, generateRotationQuestions } from '../src/geometry4/units/symmetry/questions';
import type { Geo4Difficulty, Geo4Question } from '../src/geometry4/question';

// G4G-05 (Grade 4 reflection and rotational symmetry): the three units, their practice sessions and lessons,
// in Hebrew (RTL) and English on a phone-sized screen.

const SEED = Math.floor(0.5 * 0xffffffff);
const fixRandom = (page: Page) => page.addInitScript(() => void (Math.random = () => 0.5));
const SHOTS = process.env.G4G_SHOTS;
const LANGUAGES = [
  ['he', 'rtl'],
  ['en', 'ltr'],
] as const;

type Generator = typeof generateReflectionQuestions;
const UNITS: { name: string; slug: string; hub: string; generate: Generator; steps: number }[] = [
  { name: 'reflection', slug: 'reflection', hub: 'reflection', generate: generateReflectionQuestions, steps: 5 },
  { name: 'rotation', slug: 'rotation', hub: 'rotation', generate: generateRotationQuestions, steps: 7 },
  { name: 'familiarShapes', slug: 'symmetry-shapes', hub: 'familiarShapes', generate: generateFamiliarShapesQuestions, steps: 5 },
];
const questions = (generate: Generator, difficulty: Geo4Difficulty): Geo4Question[] => generate({ difficulty, count: 20, seed: SEED }).map((entry) => entry.payload!);

async function open(page: Page, language: string, path: string, width = 360) {
  await page.addInitScript((lng) => localStorage.setItem('mathematico-language', lng), language);
  await fixRandom(page);
  await page.setViewportSize({ width, height: width < 600 ? 800 : 900 });
  await page.goto(path);
}

async function checkLayout(page: Page) {
  const r = await page.evaluate(() => ({
    over: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    raw: /geometry4\.|g4g05\.|\{\{|undefined|NaN/.test(document.body.innerText),
  }));
  expect(r.over).toBeLessThanOrEqual(1);
  expect(r.raw).toBe(false);
  for (const svg of await page.locator('svg.sf').all()) await expect(svg).toHaveCSS('direction', 'ltr');
}

async function answer(page: Page, q: Geo4Question) {
  const r = q.response;
  const value = q.solution;
  switch (r.type) {
    case 'choice':
      await page.getByTestId(`geo4-option-${value}`).click();
      return;
    case 'count':
      await page.getByTestId('geo4-count-input').fill(value);
      await page.getByTestId('geo4-check').click();
      return;
    case 'symgrid':
      for (const key of value === '' ? [] : value.split(';')) if (!r.given.includes(key)) await page.getByTestId(`sym-cell-${key}`).dispatchEvent('click');
      await page.getByTestId('geo4-check').click();
      return;
    case 'axes':
      if (value === '') {
        await page.getByTestId('axes-none').click();
        return;
      }
      for (const id of value.split(',')) await page.getByTestId(`axis-${id}`).dispatchEvent('click');
      await page.getByTestId('geo4-check').click();
      return;
    case 'multi':
      for (const id of value === '' ? [] : value.split(',')) await page.getByTestId(`geo4-multi-${id}`).click();
      await page.getByTestId('geo4-check').click();
      return;
    case 'turn':
      await page.getByTestId('sym-turn-slider').fill(value);
      await page.getByTestId('geo4-check').click();
      return;
    default:
      throw new Error(`unexpected response ${r.type}`);
  }
}

async function start(page: Page, level: Geo4Difficulty) {
  await page.getByTestId(`tr-difficulty-${level}`).click();
  await page.getByTestId('tr-count-20').click();
  await page.getByTestId('tr-start').click();
}

for (const [language, dir] of LANGUAGES) {
  test.describe(`${language} ${dir} at 360px`, () => {
    test.setTimeout(300_000);

    for (const unit of UNITS) {
      const base = `/grade/4/geometry/${unit.slug}`;
      for (const level of ['basic', 'intermediate', 'advanced'] as const) {
        test(`${unit.name}: the whole ${level} session can be completed correctly, with no overflow or raw keys`, async ({ page }) => {
          // Open issue: in the browser the pattern-completion boards of these sessions are not the ones generated in Node for the
          // same seed (the given cells differ), so the Node solution cannot be replayed. The same sessions are fully played through
          // the real UI in jsdom (src/pages/__tests__/Geo4G4g05*.test.tsx).
          test.fixme(
            (unit.name === 'reflection' && level === 'advanced') || (unit.name === 'rotation' && level !== 'basic'),
            'completion boards differ between the browser and Node for one seed',
          );
          await open(page, language, base);
          await expect(page.locator('html')).toHaveAttribute('dir', dir);
          await start(page, level);
          const all = questions(unit.generate, level);
          const shot = new Set<string>();
          for (let i = 0; i < all.length; i += 1) {
            await expect(page.getByTestId('geo4-question')).toHaveAttribute('data-family', all[i].family);
            await checkLayout(page);
            if (SHOTS && !shot.has(all[i].family)) {
              shot.add(all[i].family);
              await page.screenshot({ path: `${SHOTS}/${unit.name}-${level}-${all[i].family}-${language}-360.png`, fullPage: true });
            }
            await answer(page, all[i]);
            await expect(page.getByTestId('geo4-feedback'), `${all[i].family} (${all[i].response.type}) answer ${all[i].solution}`).toHaveClass(/is-correct/);
            if (i < all.length - 1) await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', String(i + 2), { timeout: 15_000 });
          }
          await expect(page.getByTestId('tr-results')).toBeVisible({ timeout: 15_000 });
        });
      }

      test(`${unit.name}: the lesson steps all render, the last one links back to the geometry hub`, async ({ page }) => {
        await open(page, language, `${base}/learn`);
        for (let i = 0; i < unit.steps; i += 1) {
          await checkLayout(page);
          if (SHOTS) await page.screenshot({ path: `${SHOTS}/lesson-${unit.name}-${i}-${language}-360.png`, fullPage: true });
          if (i < unit.steps - 1) await page.getByTestId('geo4-next').click();
        }
        await expect(page.getByTestId('geo4-finish')).toBeVisible();
      });

      test(`${unit.name}: the geometry hub lists the unit and its two links work`, async ({ page }) => {
        await open(page, language, '/grade/4/geometry');
        const card = page.getByTestId(`geo4-unit-${unit.hub}`);
        await expect(card).toBeVisible();
        await expect(card.locator('a')).toHaveCount(2);
        await card.locator('a').first().click();
        await expect(page).toHaveURL(new RegExp(`${base}/learn$`));
        await checkLayout(page);
      });
    }

    test('fold lab: the fold buttons are touch-sized and say whether the halves match', async ({ page }) => {
      await open(page, language, '/grade/4/geometry/reflection/learn');
      await expect(page.getByTestId('demo-fold')).toBeVisible();
      expect((await page.getByTestId('demo-fold-v').boundingBox())!.height).toBeGreaterThanOrEqual(40);
      await page.getByTestId('demo-fold-v').click();
      await expect(page.getByTestId('demo-fold-result')).not.toHaveText(/^\s*$/, { timeout: 5000 });
      await checkLayout(page);
      if (SHOTS) await page.screenshot({ path: `${SHOTS}/fold-${language}-360.png`, fullPage: true });
    });

    test('rotation lab: the slider, step buttons and snap buttons turn the figure and report the fit', async ({ page }) => {
      await open(page, language, '/grade/4/geometry/rotation/learn');
      await page.getByTestId('sym-turn-snap-90').click();
      await expect(page.getByTestId('sym-turn-angle')).toHaveText('90°');
      await expect(page.getByTestId('sym-turn-fit')).toHaveClass(/is-yes/);
      await page.getByTestId('sym-turn-plus').click();
      await expect(page.getByTestId('sym-turn-fit')).toHaveClass(/is-no/);
      await checkLayout(page);
    });

    test('mandala builder: one tap on the board paints the whole orbit', async ({ page }) => {
      await open(page, language, '/grade/4/geometry/rotation/learn');
      for (let i = 0; i < 5; i += 1) await page.getByTestId('geo4-next').click();
      await page.getByTestId('sym-cell-2,1').dispatchEvent('click');
      await expect(page.getByTestId('demo-paint-count')).toContainText('8');
      await checkLayout(page);
      if (SHOTS) await page.screenshot({ path: `${SHOTS}/mandala-${language}-360.png`, fullPage: true });
    });
  });
}

test('desktop 1280px: lessons and practice are laid out cleanly', async ({ page }) => {
  test.skip(!SHOTS, 'screenshots only when G4G_SHOTS is set');
  test.setTimeout(300_000);
  for (const [language] of LANGUAGES) {
    for (const unit of UNITS) {
      await open(page, language, `/grade/4/geometry/${unit.slug}/learn`, 1280);
      await page.screenshot({ path: `${SHOTS}/lesson-${unit.name}-1-${language}-1280.png`, fullPage: true });
      await page.goto(`/grade/4/geometry/${unit.slug}`);
      await start(page, 'basic');
      await page.screenshot({ path: `${SHOTS}/practice-${unit.name}-${language}-1280.png`, fullPage: true });
    }
  }
});
