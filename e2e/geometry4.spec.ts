import { expect, test } from '@playwright/test';

const units = [
  ['concepts', 'concepts'],
  ['lines', 'parallel-perpendicular'],
  ['polygons', 'polygons'],
  ['triangles', 'triangles'],
  ['diagonals', 'diagonals'],
] as const;

test('Grade 4 → Geometry hub lists five units, each with a lesson and a practice link', async ({ page }) => {
  await page.goto('/grade/4');
  await page.locator('.g4-topic-card[href="/grade/4/geometry"]').click();
  await expect(page).toHaveURL(/\/grade\/4\/geometry$/);
  for (const [id, slug] of units) {
    const section = page.getByTestId(`geo4-unit-${id}`);
    await expect(section).toBeVisible();
    await expect(section.locator(`a[href="/grade/4/geometry/${slug}"]`)).toHaveCount(1);
    await expect(section.locator(`a[href="/grade/4/geometry/${slug}/learn"]`)).toHaveCount(1);
  }
});

test('the hub reads in English LTR as well', async ({ page }) => {
  await page.goto('/grade/4/geometry');
  await page.getByRole('button', { name: 'שפה' }).click();
  await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
  await expect(page.getByRole('heading', { level: 1, name: 'Geometry' })).toBeVisible();
});

for (const [id, slug] of units) {
  test(`${id}: the lesson opens and moves between ideas`, async ({ page }) => {
    await page.goto(`/grade/4/geometry/${slug}/learn`);
    await expect(page.getByTestId('geo4-lesson')).toBeVisible();
    const next = page.getByTestId('geo4-next');
    // Concept library lessons use their own stepper; the others use the shared step buttons.
    if (await next.count()) {
      const first = await page.getByTestId('geo4-step-title').innerText();
      await next.click();
      expect(await page.getByTestId('geo4-step-title').innerText()).not.toBe(first);
    }
    // No figure is ever mirrored by Hebrew RTL.
    for (const svg of await page.locator('svg.geo4-canvas').all()) await expect(svg).toHaveCSS('direction', 'ltr');
  });

  test(`${id}: practice starts at every level and shows an interactive question`, async ({ page }) => {
    for (const level of ['basic', 'intermediate', 'advanced']) {
      await page.goto(`/grade/4/geometry/${slug}`);
      await expect(page.getByTestId('tr-count-5')).toBeVisible();
      await expect(page.getByTestId('tr-count-10')).toBeVisible();
      await expect(page.getByTestId('tr-count-20')).toBeVisible();
      await page.getByTestId(`tr-difficulty-${level}`).click();
      await page.getByTestId('tr-count-5').click();
      await page.getByTestId('tr-start').click();
      await expect(page.getByTestId('geo4-question')).toBeVisible();
      await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '1');
    }
  });
}

test('diagonals lesson: tapping two vertices explains whether the segment is a side or a diagonal', async ({ page }) => {
  await page.goto('/grade/4/geometry/diagonals/learn');
  const explorer = page.getByTestId('diag-explorer');
  await expect(explorer).toBeVisible();
  const vertices = explorer.locator('[data-testid^="geo-hit-"]');
  const before = await page.getByTestId('diag-message').innerText();
  await vertices.nth(0).click();
  await vertices.nth(2).click();
  await expect(page.getByTestId('diag-message')).not.toHaveText(before);
  await expect(page.getByTestId('diag-message')).toHaveAttribute('data-kind', /diagonal/i);
});

test('a wrong answer explains itself and keeps the question for a retry', async ({ page }) => {
  test.setTimeout(60_000);
  // Triangles basic questions are all single-choice thumbnails or names: pick options until one is wrong.
  await page.goto('/grade/4/geometry/triangles');
  await page.getByTestId('tr-difficulty-basic').click();
  await page.getByTestId('tr-count-5').click();
  await page.getByTestId('tr-start').click();
  for (let attempt = 0; attempt < 6; attempt += 1) {
    const options = page.locator('[data-testid^="geo4-option-"]');
    if (!(await options.count())) {
      await page.reload();
      await page.getByTestId('tr-difficulty-basic').click();
      await page.getByTestId('tr-count-5').click();
      await page.getByTestId('tr-start').click();
      continue;
    }
    await options.first().click();
    const feedback = page.getByTestId('geo4-feedback');
    await expect(feedback).toBeVisible();
    if (await page.locator('.geo4-feedback.is-wrong').count()) {
      await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '1');
      return;
    }
    await page.reload();
    await page.getByTestId('tr-difficulty-basic').click();
    await page.getByTestId('tr-count-5').click();
    await page.getByTestId('tr-start').click();
  }
});
