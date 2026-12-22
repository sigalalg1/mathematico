import { expect, test, type Page } from './fixtures';
import { seededSession } from '../src/grade1/a04a07/common';
import { NUMBERS_TO_20_CONFIG } from '../src/grade1/a04a07/numbersTo20';

const PORT = Number(process.env.PW_PORT ?? 4173);
const PRIMARY_URL = `http://127.0.0.1:${Number(process.env.PW_PRIMARY_PORT ?? PORT + 20)}`;
const PINNED_SEED = Math.floor(0.5 * 0xffffffff);
const KEY = 'mathematico-fox:v1:guest';
const SHOTS = process.env.FOX_SHOTS_DIR;

const ALL = [
  'soccer-ball', 'basketball', 'tennis-racket', 'skateboard', 'sunglasses', 'cap', 'hair-bow', 'wavy-hair', 'purple-shirt',
  'headband-blue', 'headband-purple', 'headband-yellow', 'flower-clip', 'headphones', 'ukulele', 'microphone',
  // second icon sheet (no animation yet)
  'scarf', 'beanie', 'backpack', 'water-bottle', 'wristbands', 'socks', 'bow-tie', 'sneakers', 'cape', 'top-hat', 'magic-wand', 'astro-helmet',
  'roller-skates', 'violin', 'drum', 'camera',
  'dance-celebrate', 'dance-clap', 'dance-disco', 'dance-temple',
];
const FIRST_SHEET = ALL.slice(0, 16);
const SECOND_SHEET = ALL.slice(16, 32);

const ITEM_COUNT = 36; // 32 accessories + 4 dances (the "random" dance cell is extra)

async function seed(page: Page, state: object) {
  await page.addInitScript(
    ([key, value]) => {
      if (!localStorage.getItem(key)) localStorage.setItem(key, value);
    },
    [KEY, JSON.stringify({ v: 2, earned: 1000, ...state })],
  );
}

async function foxState(page: Page) {
  return page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? '{}'), KEY);
}

/** Nothing scrolls and nothing is clipped: the page, the content region and every control are inside the window. */
async function expectFits(page: Page) {
  const m = await page.evaluate(() => {
    const doc = document.scrollingElement!;
    const container = document.querySelector('.cx-container')!;
    const outside: string[] = [];
    for (const el of document.querySelectorAll('.fox-wardrobe button, .fox-wardrobe .fox-stage, .myfox-tabs button')) {
      const r = el.getBoundingClientRect();
      if (r.width === 0 && r.height === 0) continue; // the other view on a narrow screen
      if (r.top < -0.5 || r.left < -0.5 || r.bottom > window.innerHeight + 0.5 || r.right > window.innerWidth + 0.5) outside.push(el.getAttribute('data-testid') ?? el.textContent ?? '?');
    }
    return { docOver: doc.scrollHeight - window.innerHeight, docWide: doc.scrollWidth - window.innerWidth, contOver: container.scrollHeight - container.clientHeight, outside };
  });
  expect(m.docOver).toBeLessThanOrEqual(1);
  expect(m.docWide).toBeLessThanOrEqual(1);
  expect(m.contOver).toBeLessThanOrEqual(1);
  expect(m.outside).toEqual([]);
}

/** Opens the page of the current tab that holds the item (the grid is paginated; a phone shows 6 a page, a desktop 8). */
async function showItem(page: Page, id: string) {
  while (await page.getByTestId('fox-prev').isEnabled()) await page.getByTestId('fox-prev').click();
  for (let guard = 0; guard < 6 && (await page.getByTestId(`fox-item-${id}`).count()) === 0; guard++) await page.getByTestId('fox-next').click();
}

async function walkEveryItem(page: Page, narrow: boolean) {
  const seen = new Set<string>();
  for (const cat of ['sport', 'style', 'music', 'fun', 'dance']) {
    await page.getByTestId(`fox-cat-${cat}`).click();
    for (let guard = 0; guard < 6; guard++) {
      for (const cell of await page.getByTestId(/^fox-item-/).all()) {
        const id = (await cell.getAttribute('data-testid'))!.replace('fox-item-', '');
        await expect(cell).toBeVisible();
        const box = (await cell.boundingBox())!;
        expect(box.width).toBeGreaterThanOrEqual(44);
        expect(box.height).toBeGreaterThanOrEqual(44);
        seen.add(id);
      }
      await expectFits(page);
      if (await page.getByTestId('fox-next').isDisabled()) break;
      await page.getByTestId('fox-next').click();
    }
  }
  seen.delete('random');
  expect(seen.size).toBe(ITEM_COUNT);
  if (narrow) {
    await page.getByTestId('fox-view-fox').click();
    await expectFits(page);
  }
}

async function finishPractice(page: Page, count: number) {
  await page.addInitScript(() => {
    Math.random = () => 0.5;
  });
  await page.goto(`/grade/1/numbers-to-20?count=${count}&start=1`);
  for (const q of seededSession(NUMBERS_TO_20_CONFIG, 'basic', count, PINNED_SEED)) {
    await expect(page.getByTestId('g1-question')).toBeVisible();
    await page.getByTestId(`tr-option-${q.answer}`).click();
    await expect(page.getByTestId('g1-feedback')).toHaveAttribute('data-outcome', 'correct');
  }
  await expect(page.getByTestId('tr-results')).toBeVisible();
}

test.describe('primary: my fox (wardrobe, rewards)', () => {
  test.use({ baseURL: PRIMARY_URL });

  for (const [name, size] of [['desktop 1280x720', { width: 1280, height: 720 }], ['desktop 1440x900', { width: 1440, height: 900 }], ['desktop 1512x1280', { width: 1512, height: 1280 }], ['phone 390x844', { width: 390, height: 844 }]] as const) {
    test(`every item is reachable without scroll or clipping (${name})`, async ({ page }) => {
      await page.setViewportSize(size);
      await seed(page, { owned: ALL, look: { face: 'sunglasses', head: 'headband-blue', hand: 'soccer-ball', body: 'purple-shirt' } });
      await page.goto('/activity?tab=fox');
      await expect(page.getByTestId('my-fox')).toBeVisible();
      await expectFits(page);
      await walkEveryItem(page, size.width < 700);
      if (SHOTS) {
        if (size.width < 700) await page.getByTestId('fox-view-items').click();
        await page.getByTestId('fox-cat-style').click();
        await page.screenshot({ path: `${SHOTS}/myfox-wardrobe-${size.width}.png` });
        if (size.width < 700) {
          await page.getByTestId('fox-view-fox').click();
          await page.screenshot({ path: `${SHOTS}/myfox-wardrobe-${size.width}-fox.png` });
        }
      }
    });
  }

  for (const [name, size] of [['desktop 1280x720', { width: 1280, height: 720 }], ['desktop 1440x900', { width: 1440, height: 900 }], ['phone 390x844', { width: 390, height: 844 }]] as const) {
    test(`second sheet: paging, buy and equip a new item, exclusive slots, no scroll (${name})`, async ({ page }) => {
      await page.setViewportSize(size);
      const narrow = size.width < 700;
      await seed(page, {});
      await page.goto('/activity?tab=fox');
      await expectFits(page);
      // sport has 10 items: two pages
      await page.getByTestId('fox-cat-sport').click();
      await expect(page.getByTestId('fox-page')).toContainText('1 מתוך 2');
      await expect(page.getByTestId('fox-prev')).toBeDisabled();
      await page.getByTestId('fox-next').click();
      await expect(page.getByTestId('fox-page')).toContainText('2 מתוך 2');
      await expect(page.getByTestId('fox-next')).toBeDisabled();
      await expectFits(page);
      await page.getByTestId('fox-prev').click();
      await expect(page.getByTestId('fox-page')).toContainText('1 מתוך 2');
      // a special item: price 150, try on, buy, wear, save
      await page.getByTestId('fox-cat-fun').click();
      await expect(page.getByTestId('fox-price-top-hat')).toHaveText('150');
      await page.getByTestId('fox-item-top-hat').click();
      await expect(page.locator('[data-item="top-hat"]')).toHaveCount(1);
      await expect(page.getByTestId('fox-buy')).toHaveText('קניה ב-150 אסימונים');
      await page.getByTestId('fox-buy').click();
      await expect(page.getByTestId('fox-balance')).toHaveText('850 אסימונים');
      await expect(page.getByTestId('fox-item-top-hat')).toHaveAttribute('data-owned', 'true');
      await expectFits(page);
      // a basic item in a compatible slot: coexists; a same-slot item replaces
      await page.getByTestId('fox-cat-style').click();
      await showItem(page, 'scarf');
      await page.getByTestId('fox-item-scarf').click();
      await expect(page.getByTestId('fox-price-scarf')).toHaveText('60');
      await page.getByTestId('fox-buy').click();
      await expect(page.getByTestId('fox-balance')).toHaveText('790 אסימונים');
      await expect(page.locator('[data-item="top-hat"]')).toHaveCount(1);
      await expect(page.locator('[data-item="scarf"]')).toHaveCount(1);
      await showItem(page, 'bow-tie');
      await page.getByTestId('fox-item-bow-tie').click(); // same neck slot: replaces the scarf in the preview
      await expect(page.locator('[data-item="scarf"]')).toHaveCount(0);
      await expect(page.locator('[data-item="bow-tie"]')).toHaveCount(1);
      await showItem(page, 'scarf');
      await page.getByTestId('fox-item-scarf').click();
      await expect(page.locator('[data-item="bow-tie"]')).toHaveCount(0);
      await expect(page.locator('[data-item="scarf"]')).toHaveCount(1);
      await page.getByTestId('fox-cat-sport').click();
      await showItem(page, 'wristbands');
      await page.getByTestId('fox-item-wristbands').click(); // a pair: drawn on both wrists
      await expect(page.locator('[data-item="wristbands"], [data-item-copy="wristbands"]')).toHaveCount(2);
      await expectFits(page);
      if (narrow) await page.getByTestId('fox-view-fox').click();
      if (SHOTS) await page.screenshot({ path: `${SHOTS}/items2-look-${size.width}.png` });
      if (narrow) await page.getByTestId('fox-view-items').click();
      await page.getByTestId('fox-save').click();
      await expect(page).toHaveURL(/\/home$/);
      expect((await foxState(page)).look).toEqual({ head: 'top-hat', neck: 'scarf' }); // the unowned wristbands were only tried on
      expect((await foxState(page)).owned).toEqual(['top-hat', 'scarf']);
      await page.goto('/activity?tab=fox');
      await expect(page.locator('[data-item="top-hat"]')).toHaveCount(1);
      await expect(page.locator('[data-item="scarf"]')).toHaveCount(1);
    });
  }

  test('the preview stays calibrated when it is resized', async ({ page }) => {
    await seed(page, { owned: ALL, look: { face: 'sunglasses', head: 'cap', hand: 'basketball' } });
    const rel = async () =>
      page.evaluate(() => {
        const stage = document.querySelector('.fox-stage')!.getBoundingClientRect();
        return ['sunglasses', 'cap', 'basketball'].map((id) => {
          const r = document.querySelector(`[data-item="${id}"]`)!.getBoundingClientRect();
          return [(r.left + r.width / 2 - stage.left) / stage.width, (r.top + r.height / 2 - stage.top) / stage.height, r.width / stage.width];
        });
      });
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto('/activity?tab=fox');
    const big = await rel();
    await page.setViewportSize({ width: 1000, height: 600 });
    const small = await rel();
    for (const [i, row] of big.entries()) for (const [j, v] of row.entries()) expect(small[i][j]).toBeCloseTo(v, 2);
  });

  test('the look and the dance persist after a reload', async ({ page }) => {
    await seed(page, { owned: ['cap', 'sunglasses', 'dance-temple'] });
    await page.goto('/activity?tab=fox');
    await page.getByTestId('fox-cat-style').click();
    await page.getByTestId('fox-item-cap').click();
    await page.getByTestId('fox-item-sunglasses').click();
    await page.getByTestId('fox-cat-dance').click();
    await page.getByTestId('fox-item-dance-temple').click();
    await page.getByTestId('fox-save').click();
    await expect(page).toHaveURL(/\/home$/); // opened directly: saving goes home
    await page.goto('/activity?tab=fox');
    await expect(page.locator('[data-item="cap"]')).toHaveCount(1);
    await expect(page.locator('[data-item="sunglasses"]')).toHaveCount(1);
    await page.getByTestId('fox-cat-dance').click();
    await expect(page.getByTestId('fox-item-dance-temple')).toHaveAttribute('aria-checked', 'true');
    expect((await foxState(page)).dance).toBe('dance-temple');
  });

  for (const [name, size] of [['desktop 1280x720', { width: 1280, height: 720 }], ['phone 390x844', { width: 390, height: 844 }]] as const) {
    test(`buy flow: balance, price, try-on, buy, owned, persists after reload (${name})`, async ({ page }) => {
      await page.setViewportSize(size);
      await seed(page, {});
      await page.goto('/activity?tab=fox');
      await expect(page.getByTestId('fox-balance')).toHaveText('1000 אסימונים');
      await page.getByTestId('fox-cat-sport').click();
      await expect(page.getByTestId('fox-price-basketball')).toHaveText('80');
      await page.getByTestId('fox-item-basketball').click();
      await expect(page.locator('[data-item="basketball"]')).toHaveCount(1); // tried on
      await expect(page.getByTestId('fox-buy')).toHaveText('קניה ב-80 אסימונים');
      await expectFits(page);
      if (SHOTS) await page.screenshot({ path: `${SHOTS}/tokens-buy-${size.width}.png` });
      await page.getByTestId('fox-buy').click();
      await expect(page.getByTestId('fox-note')).toContainText('קנית כדורסל');
      await expect(page.getByTestId('fox-happy')).toBeVisible();
      await expect(page.getByTestId('fox-happy')).toHaveAttribute('aria-label', 'שועל שמח חוגג');
      await expectFits(page); // the celebration never pushes the screen out of the window
      if (SHOTS) await page.screenshot({ path: `${SHOTS}/tokens-bought-${size.width}.png` });
      await expect(page.getByTestId('fox-balance')).toHaveText('920 אסימונים');
      await expect(page.getByTestId('fox-balance').getByTestId('token-jar')).toBeVisible();
      await expect(page.getByTestId('fox-buy')).toHaveCount(0);
      await expect(page.getByTestId('fox-item-basketball')).toHaveAttribute('data-owned', 'true');
      await expectFits(page);
      await page.getByTestId('fox-save').click();
      await expect(page).toHaveURL(/\/home$/);
      await page.goto('/activity?tab=fox');
      await expect(page.getByTestId('fox-balance')).toHaveText('920 אסימונים');
      await expect(page.locator('[data-item="basketball"]')).toHaveCount(1);
      await expect(page.getByTestId('fox-item-basketball')).toHaveAttribute('data-owned', 'true');
      const state = await foxState(page);
      expect(state.owned).toEqual(['basketball']);
      expect(state.earned - state.spent).toBe(920);
    });

    test(`not enough tokens: disabled buy with a calm note (${name})`, async ({ page }) => {
      await page.setViewportSize(size);
      await seed(page, { earned: 100, owned: [] });
      await page.goto('/activity?tab=fox');
      await page.getByTestId('fox-item-skateboard').click();
      await expect(page.getByTestId('fox-buy')).toBeDisabled();
      await expect(page.getByTestId('fox-note')).toHaveText('חסרים לך 300 אסימונים');
      await expectFits(page);
      if (SHOTS) await page.screenshot({ path: `${SHOTS}/tokens-poor-${size.width}.png` });
      await page.getByTestId('fox-buy').click({ force: true });
      expect((await foxState(page)).owned).toEqual([]);
    });
  }

  test('show me plays the item animation (lazy, caption, one at a time), stop works and the look comes back', async ({ page }) => {
    await seed(page, { owned: ALL });
    const animRequests: string[] = [];
    page.on('request', (r) => {
      if (r.url().includes('/wardrobe/anim/')) animRequests.push(new URL(r.url()).pathname);
    });
    await page.goto('/activity?tab=fox');
    await expect(page.getByTestId('fox-stage')).toBeVisible();
    await page.getByTestId('fox-item-soccer-ball').click();
    await expect(page.getByTestId('fox-show')).toBeEnabled();
    expect(animRequests).toEqual([]); // nothing is preloaded
    await page.getByTestId('fox-show').click();
    await expect(page.getByTestId('fox-stage-anim')).toBeVisible();
    await expect(page.getByTestId('fox-stage-anim')).toHaveAttribute('data-animated', 'true');
    await expect(page.getByTestId('fox-stage')).toHaveCount(0);
    await expect(page.getByTestId('fox-caption')).toHaveText('כך השועל משתמש בפריט');
    await expect.poll(() => page.getByTestId('fox-anim-img').evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth)).toBe(320);
    expect(animRequests).toEqual(['/brand/primary/wardrobe/anim/item-soccer-ball.webp']);
    await page.getByTestId('fox-stop').click();
    await expect(page.getByTestId('fox-stage-anim')).toHaveCount(0);
    await expect(page.locator('[data-item="soccer-ball"]')).toHaveCount(1);
    // another item: still only one animation on screen at a time
    await page.getByTestId('fox-item-basketball').click();
    await page.getByTestId('fox-show').click();
    await expect(page.getByTestId('fox-stage-anim')).toHaveCount(1);
    await expect(page.getByTestId('fox-anim-img')).toHaveAttribute('src', /item-basketball\.webp$/);
    // it ends by itself after three loops (about 3.8 s) and goes back to the preview
    await expect(page.getByTestId('fox-stage-anim')).toHaveCount(0, { timeout: 8000 });
    await expect(page.getByTestId('fox-show')).toBeEnabled();
  });

  test('the first 16 accessories have a served animation and still, the second sheet none', async ({ page }) => {
    await seed(page, { owned: ALL });
    await page.goto('/activity?tab=fox');
    const ids: string[] = [];
    for (const cat of ['sport', 'style', 'music', 'fun']) {
      await page.getByTestId(`fox-cat-${cat}`).click();
      for (let guard = 0; guard < 4; guard++) {
        for (const cell of await page.getByTestId(/^fox-item-/).all()) ids.push((await cell.getAttribute('data-testid'))!.replace('fox-item-', ''));
        if (await page.getByTestId('fox-next').isDisabled()) break;
        await page.getByTestId('fox-next').click();
      }
    }
    expect(ids.sort()).toEqual([...FIRST_SHEET, ...SECOND_SHEET].sort());
    for (const id of FIRST_SHEET) {
      for (const suffix of ['', '-still']) {
        const res = await page.request.get(`/brand/primary/wardrobe/anim/item-${id}${suffix}.webp`);
        expect(res.status(), id + suffix).toBe(200);
        expect(res.headers()['content-type']).toContain('image/webp');
      }
    }
  });

  test('a new item has no animation: show me is disabled with a calm caption', async ({ page }) => {
    await seed(page, { owned: ALL });
    await page.goto('/activity?tab=fox');
    await page.getByTestId('fox-cat-fun').click();
    await page.getByTestId('fox-item-top-hat').click();
    await expect(page.getByTestId('fox-show')).toBeDisabled();
    await expect(page.getByTestId('fox-caption')).toContainText('אין אנימציה');
  });

  test('reduced motion shows the still picture with the caption, no animation', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await seed(page, { owned: ALL });
    await page.goto('/activity?tab=fox');
    await page.getByTestId('fox-item-tennis-racket').click();
    await page.getByTestId('fox-show').click();
    await expect(page.getByTestId('fox-stage-anim')).toHaveAttribute('data-animated', 'false');
    await expect(page.getByTestId('fox-anim-img')).toHaveAttribute('src', /item-tennis-racket-still\.webp$/);
    await expect(page.getByTestId('fox-caption')).toHaveText('כך השועל משתמש בפריט');
    await page.getByTestId('fox-stop').click();
    await expect(page.getByTestId('fox-stage-anim')).toHaveCount(0);
  });

  test.describe('missing media', () => {
    test.use({ serviceWorkers: 'block' }); // so page.route sees the image request

    test('the animation fails to load: the fox goes back and says so, and the button works again', async ({ page }) => {
      await seed(page, { owned: ALL });
      await page.route(/\/wardrobe\/anim\//, (route) => route.fulfill({ status: 404, body: 'missing' }));
      await page.goto('/activity?tab=fox');
      await page.getByTestId('fox-item-soccer-ball').click();
      await page.getByTestId('fox-show').click();
      await expect(page.getByTestId('fox-stage-anim')).toHaveCount(0);
      await expect(page.getByTestId('fox-stage')).toBeVisible();
      await expect(page.getByTestId('fox-caption')).toContainText('אין אנימציה');
      await expect(page.getByTestId('fox-show')).toBeEnabled();
    });
  });

  for (const [name, size] of [['desktop 1280x720', { width: 1280, height: 720 }], ['phone 390x844', { width: 390, height: 844 }]] as const) {
    test(`the item and dance demos fit without scroll or layout shift (${name})`, async ({ page }) => {
      await page.setViewportSize(size);
      await seed(page, { owned: ALL });
      await page.goto('/activity?tab=fox');
      const narrow = size.width < 700;
      const area = async () => page.locator('.fox-stage-area').boundingBox();
      if (narrow) await page.getByTestId('fox-view-fox').click();
      const before = await area();
      await expectFits(page);
      const shots: [string, string][] = [
        ['sport', 'tennis-racket'],
        ['style', 'sunglasses'],
        ['music', 'ukulele'],
        ['style', 'headband-blue'],
      ];
      for (const [cat, id] of shots) {
        if (narrow) await page.getByTestId('fox-view-items').click();
        await page.getByTestId(`fox-cat-${cat}`).click();
        await page.getByTestId(`fox-item-${id}`).click();
        if (narrow) await page.getByTestId('fox-view-fox').click();
        await page.getByTestId('fox-show').click();
        await expect(page.getByTestId('fox-stage-anim')).toBeVisible();
        await expect.poll(() => page.getByTestId('fox-anim-img').evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth)).toBe(320);
        await expectFits(page);
        expect(await area()).toEqual(before);
        if (SHOTS) await page.screenshot({ path: `${SHOTS}/foxanim-${id}-${size.width}.png` });
        await page.getByTestId('fox-stop').click();
        await expect(page.getByTestId('fox-stage')).toBeVisible();
        expect(await area()).toEqual(before);
      }
      if (narrow) await page.getByTestId('fox-view-items').click();
      await page.getByTestId('fox-cat-dance').click();
      await page.getByTestId('fox-item-dance-disco').click();
      if (narrow) await page.getByTestId('fox-view-fox').click();
      await page.getByTestId('fox-show').click();
      await expect(page.getByTestId('fox-stage-dance')).toBeVisible();
      await expectFits(page);
      if (SHOTS) await page.screenshot({ path: `${SHOTS}/foxanim-dance-disco-${size.width}.png` });
    });
  }

  test('show me plays the chosen dance and can be stopped', async ({ page }) => {
    await seed(page, { owned: ALL });
    await page.goto('/activity?tab=fox');
    await page.getByTestId('fox-cat-dance').click();
    await page.getByTestId('fox-item-dance-disco').click();
    await page.getByTestId('fox-show').click();
    await expect(page.getByTestId('fox-stage-dance')).toBeVisible();
    await expect(page.getByTestId('fox-stage-dance').locator('.fox-stage-dance')).toHaveCSS('background-image', /fox-dance-disco\.webp/);
    await page.getByTestId('fox-stop').click();
    await expect(page.getByTestId('fox-stage-dance')).toHaveCount(0);
  });

  test('a qualifying practice earns tokens once, shows the earn line, and survives reloads', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await finishPractice(page, 5);
    // 5 answered, all correct: 5 * 2 + 5 * 3 = 25
    expect((await foxState(page)).count).toBe(1);
    await expect(page.getByTestId('summary-tokens-earned')).toHaveText('הרווחת 25 אסימונים');
    await expect(page.getByTestId('summary-tokens-earned').getByTestId('token-coin')).toBeVisible();
    await expect(page.getByTestId('fox-happy')).toBeVisible();
    // the dance mascot and the happy fox are both there and do not overlap
    const boxes = await page.evaluate(() => {
      const r = (sel: string) => document.querySelector(sel)!.getBoundingClientRect();
      const a = r('.tr-results-mascot'), b = r('[data-testid="fox-happy"]');
      return { overlap: a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom };
    });
    expect(boxes.overlap).toBe(false);
    await expect(page.getByTestId('fox-happy')).toHaveAttribute('data-animated', 'true');
    await expect(page.getByTestId('summary-tokens-balance')).toContainText('1025 אסימונים');
    await expect(page.getByTestId('fox-unlock')).toHaveCount(0);
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/tokens-summary-1280.png` });
    // the balance line leads to my fox without a full reload
    await page.evaluate(() => { (window as unknown as { __keep: boolean }).__keep = true; });
    await page.getByTestId('summary-fox-link').click();
    await expect(page).toHaveURL(/\/activity\?tab=fox/);
    expect(await page.evaluate(() => (window as unknown as { __keep?: boolean }).__keep)).toBe(true);
    await page.goBack();
    await expect(page.getByTestId('summary-fox-link')).toBeVisible();
    await page.reload();
    const state = await foxState(page);
    expect(state.count).toBe(1);
    expect(state.earned - state.spent).toBe(1025);
    await page.goto('/activity?tab=fox');
    await expect(page.getByTestId('fox-balance')).toHaveText('1025 אסימונים');
    // existing achievements keep working next to the fox tab
    await page.getByTestId('activity-tab-progress').click();
    await expect(page.getByTestId('scoreboard')).toBeVisible();
  });

  test('the summary earn line fits on a phone', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await finishPractice(page, 5);
    await expect(page.getByTestId('summary-tokens-earned')).toBeVisible();
    const sbox = await page.getByTestId('fox-happy').boundingBox();
    expect(sbox!.x).toBeGreaterThanOrEqual(0);
    expect(sbox!.x + sbox!.width).toBeLessThanOrEqual(390);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/tokens-summary-390.png` });
  });

  test('the daily cap: a practice beyond it still counts but pays 0 and says so', async ({ page }) => {
    const day = await page.evaluate(() => {
      const d = new Date();
      const p = (n: number) => String(n).padStart(2, '0');
      return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
    });
    await seed(page, { day, dayEarned: 100, earned: 1100 });
    await finishPractice(page, 5);
    expect((await foxState(page)).count).toBe(1);
    await expect(page.getByTestId('summary-tokens-earned')).toHaveCount(0);
    await expect(page.getByTestId('summary-tokens-cap')).toContainText('מכסת האסימונים להיום');
    await expect(page.getByTestId('summary-tokens-balance')).toContainText('1100 אסימונים');
  });

  test('an abandoned practice (fewer than 5 answered questions) is not counted', async ({ page }) => {
    await page.addInitScript(() => {
      Math.random = () => 0.5;
    });
    await page.goto('/grade/1/numbers-to-20?count=5&start=1');
    for (const q of seededSession(NUMBERS_TO_20_CONFIG, 'basic', 5, PINNED_SEED).slice(0, 3)) {
      await expect(page.getByTestId('g1-question')).toBeVisible();
      await page.getByTestId(`tr-option-${q.answer}`).click();
      await expect(page.getByTestId('g1-feedback')).toHaveAttribute('data-outcome', 'correct');
    }
    await page.goto('/home');
    expect((await foxState(page)).count ?? 0).toBe(0);
  });

  test('header: the token balance sits by the trophy and opens "my fox", no page scroll on home', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await seed(page, { earned: 1234 });
    await page.goto('/home');
    await expect(page.getByTestId('header-token-count')).toHaveText('1234');
    await expect(page.getByTestId('header-fox-tokens')).toHaveAccessibleName(/יש לך 1234 אסימונים/);
    await expect(page.getByTestId('header-fox-tokens').getByTestId('token-jar')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollHeight <= window.innerHeight + 1)).toBe(true);
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/myfox-home-1280.png` });
    await page.getByTestId('header-fox-tokens').click();
    await expect(page).toHaveURL(/\/activity\?tab=fox$/);
    await expect(page.getByTestId('my-fox')).toBeVisible();
  });

  test('save returns to the page the user came from, or home when opened directly', async ({ page }) => {
    await seed(page, { owned: ['cap'] });
    await page.goto('/home');
    await page.getByTestId('header-fox-tokens').click();
    await expect(page).toHaveURL(/\/activity\?tab=fox$/);
    await page.getByTestId('fox-cat-style').click();
    await page.getByTestId('fox-item-cap').click();
    await page.getByTestId('fox-save').click();
    await expect(page).toHaveURL(/\/home$/);
    expect((await foxState(page)).look).toEqual({ head: 'cap' });
    // reached from another in-app page (the achievements page), not only home
    await page.goto('/activity');
    await page.getByTestId('activity-tab-fox').click();
    await page.getByTestId('fox-save').click();
    await expect(page).toHaveURL(/\/home$/); // the tab switch replaced the entry: there is no earlier in-app page
    // direct open
    await page.goto('/activity?tab=fox');
    await page.getByTestId('fox-save').click();
    await expect(page).toHaveURL(/\/home$/);
  });

  test('the achievements page opens on the progress tab and the trophy still leads there', async ({ page }) => {
    await page.goto('/home');
    await page.getByTestId('trophy-link').click();
    await expect(page).toHaveURL(/\/activity$/);
    await expect(page.getByTestId('activity-tab-progress')).toHaveAttribute('aria-selected', 'true');
    await page.getByTestId('activity-tab-fox').click();
    await expect(page).toHaveURL(/tab=fox/);
    await expect(page.getByTestId('my-fox')).toBeVisible();
  });

  test('the fox in the user pill is the entry to my fox: caption on hover and focus, no layout shift, tap navigates', async ({ page }) => {
    for (const size of [{ width: 1280, height: 720 }, { width: 390, height: 844 }]) {
      await page.setViewportSize(size);
      await page.goto('/home');
      const link = page.getByTestId('header-fox-link');
      const caption = page.getByTestId('header-fox-caption');
      await expect(link).toHaveAccessibleName('שדרגו את השועל');
      await expect(link).toHaveAttribute('href', '/activity?tab=fox');
      // it is the fox inside the user pill, not the logo
      await expect(page.getByTestId('header-me').getByTestId('header-fox-link')).toHaveCount(1);
      await expect(page.locator('.cx-brand a[href="/activity?tab=fox"]')).toHaveCount(0);
      await expect(caption).toHaveCSS('opacity', '0');
      // the brand never runs into the header tools, and they share one row
      const rects = await page.evaluate(() => {
        const r = (sel: string) => document.querySelector(sel)!.getBoundingClientRect();
        const b = r('.cx-brand'), t = r('.cx-me');
        return { brandLeft: b.left, brandRight: b.right, brandTop: b.top, toolsLeft: t.left, toolsRight: t.right, toolsTop: t.top };
      });
      expect(rects.brandLeft >= rects.toolsRight - 0.5 || rects.brandRight <= rects.toolsLeft + 0.5).toBe(true);
      expect(Math.abs(rects.brandTop - rects.toolsTop)).toBeLessThan(20);
      const box = (await link.boundingBox())!;
      expect(box.height).toBeGreaterThanOrEqual(44);
      const before = await page.evaluate(() => ({ h: document.querySelector('.cx-site-header')!.getBoundingClientRect().height, main: document.querySelector('.cx-container')!.getBoundingClientRect().top, y: window.scrollY }));

      // keyboard focus shows the caption and the grown fox, inside the window and without moving anything
      await link.focus();
      await page.keyboard.press('Tab');
      await page.keyboard.press('Shift+Tab');
      await expect(link).toBeFocused();
      await expect(caption).toHaveCSS('opacity', '1');
      await expect(caption).toHaveText('שדרגו את השועל');
      const cap = (await caption.boundingBox())!;
      expect(cap.x).toBeGreaterThanOrEqual(-0.5);
      expect(cap.x + cap.width).toBeLessThanOrEqual(size.width + 0.5);
      const during = await page.evaluate(() => ({ h: document.querySelector('.cx-site-header')!.getBoundingClientRect().height, main: document.querySelector('.cx-container')!.getBoundingClientRect().top, y: window.scrollY }));
      expect(during).toEqual(before);
      if (size.width > 600) await expectFits(page); // the phone home scrolls by design

      if (size.width > 600) {
        await page.mouse.move(0, 400);
        await page.keyboard.press('Tab');
        await link.blur();
        await expect(caption).toHaveCSS('opacity', '0');
        await link.hover();
        await expect(caption).toHaveCSS('opacity', '1');
      }

      await link.click();
      await expect(page).toHaveURL(/\/activity\?tab=fox/);
      await expect(page.getByTestId('my-fox')).toBeVisible();
      // the existing tab is still there
      await expect(page.getByTestId('activity-tab-fox')).toBeVisible();
    }
  });

  test('reduced motion: the caption shows but the fox does not grow', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/home');
    const link = page.getByTestId('header-fox-link');
    await link.focus();
    await expect(page.getByTestId('header-fox-caption')).toHaveCSS('opacity', '1');
    expect(await link.locator('.cx-user-fox').evaluate((el) => getComputedStyle(el).transform)).toBe('none');
  });

  test('the wordmark still leads home', async ({ page }) => {
    await page.goto('/activity?tab=fox');
    await page.locator('.cx-brand .brand-home-link').click();
    await expect(page).toHaveURL(/\/$|\/home$/);
  });
});

test.describe('primary: token art', () => {
  test.use({ baseURL: PRIMARY_URL });
  test('the happy fox, coin and jar are served and decode (no placeholder svg)', async ({ page }) => {
    await page.goto('/home');
    for (const f of ['token-coin', 'token-jar', 'fox-happy-sheet']) {
      const res = await page.request.get(`/brand/primary/tokens/${f}.webp`);
      expect(res.ok()).toBe(true);
      expect(res.headers()['content-type']).toContain('image/webp');
    }
  });

  test('reduced motion: the happy fox on the summary stays on its first frame', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width: 1280, height: 720 });
    await finishPractice(page, 5);
    await expect(page.getByTestId('fox-happy')).toHaveAttribute('data-animated', 'false');
  });
});
