import { expect, test } from './fixtures';

const PORT = Number(process.env.PW_PORT ?? 4173);
const PRIMARY_URL = `http://127.0.0.1:${Number(process.env.PW_PRIMARY_PORT ?? PORT + 20)}`;

// Single-exercise and short screens must fit a laptop or tablet window without page scroll.
const SIZES = [
  [1280, 720],
  [1280, 650],
  [1440, 800],
  [1024, 700],
  [820, 1180],
  [1180, 820],
] as const;

const PAGES = [
  { name: 'home', path: '/' },
  { name: 'practice (choices)', path: '/grade/4/multiplication/multiplication-tables?count=5&start=1' },
  { name: 'practice (basketball scene)', path: '/grade/4/multiplication/basketball-monkey?count=5&start=1' },
  { name: 'practice (balloon scene)', path: '/grade/4/multiplication/monkey-balloon-shooter' },
  { name: 'exam run', path: '/exam?start=personal&grade=4' },
  { name: 'account', path: '/account' },
  { name: 'profile', path: '/profile' },
];

test.describe('primary app: no page scroll on single-exercise and short screens', () => {
  test.use({ baseURL: PRIMARY_URL });

  for (const [width, height] of SIZES) {
    for (const item of PAGES) {
      test(`${item.name} at ${width}x${height}`, async ({ page }) => {
        await page.setViewportSize({ width, height });
        await page.goto(item.path);
        await page.waitForSelector('h1');
        await page.waitForTimeout(600);
        const extra = await page.evaluate(() => (document.scrollingElement?.scrollHeight ?? 0) - window.innerHeight);
        expect(extra).toBeLessThanOrEqual(1);
      });
    }
  }
});
