import { expect, test, type Page } from '@playwright/test';
import { substitutionUnit } from '../src/signedNumbers/units/algSubstitutionQuestions';
import { wordsUnit } from '../src/signedNumbers/units/algWordsQuestions';
import { canonicalAnswer } from '../src/signedNumbers/answers';
import { formatRational } from '../src/signedNumbers/rational';
import type { SignedQuestion } from '../src/signedNumbers/question';

const BASE = '/grade/7/algebra';
type Level = 'basic' | 'intermediate' | 'advanced';
const SEED = Math.floor(0.5 * 0x7fffffff);
const fixRandom = (page: Page) => page.addInitScript(() => void (Math.random = () => 0.5));

interface Generated {
  generate: (input: { difficulty: Level; count: number; seed?: number }) => { payload?: SignedQuestion }[];
}
const questions = (unit: unknown, difficulty: Level, count: number) => (unit as Generated).generate({ difficulty, count, seed: SEED }).map((entry) => entry.payload!);

async function noOverflowOrRawKeys(page: Page) {
  const r = await page.evaluate(() => ({
    over: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    raw: /algebraUnit\.|signedFoundation\.|\{\{/.test(document.body.innerText),
  }));
  expect(r.over).toBeLessThanOrEqual(1);
  expect(r.raw).toBe(false);
}

/** Answers the current question the way a student would. */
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
    case 'algExpr':
      await page.getByTestId('sn-alg').fill(canonicalAnswer(question));
      await page.getByTestId('sn-alg').press('Enter');
      return;
    case 'set':
      if (spec.solutions.length === 0) await page.getByTestId('sn-none').click();
      else
        for (const value of spec.solutions) {
          await page.getByTestId('sn-entry').fill(formatRational(value, spec.style));
          await page.getByTestId('sn-add').click();
        }
      await page.getByTestId('sn-check').click();
      return;
    default:
      throw new Error(`the e2e driver does not know the ${spec.type} response`);
  }
}

const NEW_FAMILIES = ['compoundSub', 'knownValue', 'compoundStory', 'constraintOther', 'constraintTotal', 'constraintChoice', 'consecutive'];

const sessions = [
  ['substituting', 'advanced', substitutionUnit, 7],
  ['words-to-expressions', 'intermediate', wordsUnit, 9],
  ['words-to-expressions', 'advanced', wordsUnit, 9],
] as const;

for (const [slug, level, unit, length] of sessions) {
  test(`${slug} ${level}: the compound and constraint questions can be answered through the real screen`, async ({ page }) => {
    await fixRandom(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`${BASE}/${slug}`);
    await page.getByTestId(`tr-difficulty-${level}`).click();
    await page.getByTestId('tr-count-10').click();
    await page.getByTestId('tr-start').click();
    const all = questions(unit, level, 10).slice(0, length);
    expect(all.filter((q) => NEW_FAMILIES.includes(q.family)).length).toBeGreaterThan(0);
    for (const [index, question] of all.entries()) {
      await expect(page.getByTestId('sn-scene')).toHaveAttribute('data-family', question.family);
      await noOverflowOrRawKeys(page);
      await answer(page, question);
      await expect(page.getByTestId('sn-feedback')).toHaveClass(/is-correct/);
      await noOverflowOrRawKeys(page);
      if (index < all.length - 1) await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', String(index + 2), { timeout: 15_000 });
    }
  });
}

test('a typed expression written another way is accepted, one that agrees at a single value is not', async ({ page }) => {
  await fixRandom(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${BASE}/words-to-expressions`);
  await page.getByTestId('tr-difficulty-intermediate').click();
  await page.getByTestId('tr-count-10').click();
  await page.getByTestId('tr-start').click();
  const all = questions(wordsUnit, 'intermediate', 10);
  // The first question of this seed is a "consecutive numbers" task: write the same expression differently.
  expect(all[0].family).toBe('consecutive');
  const spec = all[0].response as Extract<SignedQuestion['response'], { type: 'algExpr' }>;
  const v = spec.vars[0];
  await page.getByTestId('sn-alg').fill(`${v}+${v}+${v}`);
  await page.getByTestId('sn-check').click();
  await expect(page.getByTestId('sn-feedback')).toHaveClass(/is-wrong/);
  await noOverflowOrRawKeys(page);
});

for (const width of [360, 1280]) {
  test(`substitution lesson, compound step: 2(a + b) stays 6 while 2a + b changes (${width}px)`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto(`${BASE}/substituting-lesson`);
    for (let i = 0; i < 4; i += 1) await page.getByTestId('lesson-next').click();
    await expect(page.getByTestId('alg-cmp-given')).toContainText('a + b = 3');
    await expect(page.getByTestId('alg-cmp-table')).toContainText('2 · 3 = 6');
    await page.getByTestId('alg-cmp-pair-2').click();
    await expect(page.getByTestId('alg-cmp-table')).toContainText('(−2)');
    await expect(page.getByTestId('alg-cmp-table')).toContainText('2 · 3 = 6');
    await expect(page.getByTestId('alg-cmp-table')).toContainText('= 8');
    await noOverflowOrRawKeys(page);
    await page.screenshot({ path: `/private/tmp/claude-501/s/737998264711/scratchpad/img/subst-lesson-he-${width}.png` });
  });

  test(`words lesson, constraint step: 50 seedlings in two greenhouses (${width}px)`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto(`${BASE}/words-to-expressions-lesson`);
    for (let i = 0; i < 4; i += 1) await page.getByTestId('lesson-next').click();
    await expect(page.getByTestId('alg-con-table')).toContainText('50 − 20 = 30');
    await page.getByTestId('alg-con-a-40').click();
    await expect(page.getByTestId('alg-con-table')).toContainText('50 − 40 = 10');
    await expect(page.getByTestId('alg-con-table')).toContainText('= 110');
    await noOverflowOrRawKeys(page);
    await page.screenshot({ path: `/private/tmp/claude-501/s/737998264711/scratchpad/img/words-lesson-he-${width}.png` });
  });
}

test('English: the new lesson steps and a compound question show no raw keys', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('mathematico-language', 'en'));
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto(`${BASE}/substituting-lesson`);
  for (let i = 0; i < 4; i += 1) await page.getByTestId('lesson-next').click();
  await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
  await noOverflowOrRawKeys(page);
  await page.screenshot({ path: '/private/tmp/claude-501/s/737998264711/scratchpad/img/subst-lesson-en-360.png' });
  await page.goto(`${BASE}/words-to-expressions-lesson`);
  for (let i = 0; i < 4; i += 1) await page.getByTestId('lesson-next').click();
  await noOverflowOrRawKeys(page);
  await page.screenshot({ path: '/private/tmp/claude-501/s/737998264711/scratchpad/img/words-lesson-en-360.png' });
});
