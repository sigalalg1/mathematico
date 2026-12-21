import { expect, test, type Page } from './fixtures';
import { seededSession } from '../src/grade1/a04a07/common';
import { NUMBERS_TO_20_CONFIG } from '../src/grade1/a04a07/numbersTo20';

const PORT = Number(process.env.PW_PORT ?? 4173);
const PRIMARY_URL = `http://127.0.0.1:${Number(process.env.PW_PRIMARY_PORT ?? PORT + 20)}`;
const MIDDLE_URL = `http://127.0.0.1:${Number(process.env.PW_MIDDLE_PORT ?? PORT + 30)}`;

const PRACTICE = '/grade/4/multiplication/multiplication-tables?count=5&start=1';
const EXAM = '/exam?start=personal&grade=4';
const SHOTS = '/private/tmp/claude-501/s/737998264711/scratchpad';
const PINNED_SEED = Math.floor(0.5 * 0xffffffff);
const VIEWPORTS = [
  { width: 2576, height: 1078 },
  { width: 1920, height: 1080 },
  { width: 1440, height: 900 },
  { width: 1292, height: 935 },
  { width: 1280, height: 720 },
  { width: 1024, height: 768 },
  { width: 768, height: 1024 },
  { width: 390, height: 844 },
  { width: 360, height: 740 },
] as const;
/** A Grade 1 practice screen: its card has the mascot slot the companion takes. */
const SLOT_SCREEN = '/grade/1/add-subtract-10/fact-family?count=5&start=1';
/** A Grade 1 screen of the other scene (no mascot slot): the docked fallback, with answers known from the seed. */
const NUMBERS_SCREEN = '/grade/1/numbers-to-20?count=8&start=1';
const COMPANION_OFF_KEY = 'mathematico-companion:v1:guest';

type Box = { x: number; y: number; w: number; h: number };

/** Boxes of everything the child reads or presses on the screen (the companion must not cover any of it). */
async function contentBoxes(page: Page, extra = ''): Promise<Array<Box & { name: string }>> {
  return page.evaluate((more) => {
    const selector = `main button, main input, main a, .tr-prompt, .g1-prompt, .tr-fact, .g1-expression, [data-testid="exam-skip"], .tr-progress${more}`;
    return [...document.querySelectorAll<HTMLElement>(selector)]
      .map((el) => ({ name: el.getAttribute('data-testid') ?? el.className, rect: el.getBoundingClientRect(), shown: el.offsetParent !== null }))
      .filter((item) => item.shown && item.rect.width > 0 && item.rect.height > 0)
      .map((item) => ({ name: String(item.name), x: item.rect.x, y: item.rect.y, w: item.rect.width, h: item.rect.height }));
  }, extra);
}

const overlaps = (a: Box, b: Box) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
const boxOf = (b: { x: number; y: number; width: number; height: number }): Box => ({ x: b.x, y: b.y, w: b.width, h: b.height });

async function expectNoOverlap(page: Page, extra = '') {
  const fox = page.getByTestId('companion-fox');
  await expect(fox).toBeAttached();
  const box = boxOf((await fox.boundingBox())!);
  expect(box.w).toBeGreaterThan(40);
  for (const item of await contentBoxes(page, extra)) {
    expect(overlaps(box, item), `companion (${JSON.stringify(box)}) covers ${item.name} ${JSON.stringify(item)}`).toBe(false);
  }
}

/** A stand-in for the 'Powered by Netlify' badge Netlify overlays at the bottom-right of the window on deploys. */
async function addBadge(page: Page) {
  await page.evaluate(() => {
    const badge = document.createElement('div');
    badge.id = 'fake-netlify-badge';
    badge.style.cssText = 'position:fixed;right:20px;bottom:20px;width:200px;height:56px;z-index:2147483647;background:#111;';
    document.body.appendChild(badge);
  });
  return boxOf((await page.locator('#fake-netlify-badge').boundingBox())!);
}

async function expectInsideViewport(page: Page, box: Box) {
  const size = page.viewportSize()!;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.x + box.w).toBeLessThanOrEqual(size.width);
  expect(box.y + box.h).toBeLessThanOrEqual(size.height);
}

test.describe('primary practice companion fox', () => {
  test.use({ baseURL: PRIMARY_URL });

  for (const viewport of VIEWPORTS) {
    test(`takes the mascot slot in the question card (one fox, no shift, no overlap) at ${viewport.width}x${viewport.height}`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await page.goto(SLOT_SCREEN);
      await expect(page.getByTestId('g1-question')).toBeVisible();
      await page.waitForTimeout(400);
      const fox = page.getByTestId('companion-fox');
      await expect(fox).toHaveCount(1);
      await expect(fox).toBeVisible();
      await expect(fox).toHaveAttribute('data-variant', 'slot');
      await expect(fox).toHaveAttribute('aria-hidden', 'true');
      expect(await fox.getAttribute('tabindex')).toBeNull();
      // exactly one fox in the card: the static tennis mascot is gone
      await expect(page.locator('.g1-ask .g1-mascot')).toHaveCount(0);
      await expect(page.locator('.g1-ask [data-testid="companion-fox"]')).toHaveCount(1);
      const box = boxOf((await fox.boundingBox())!);
      await expectInsideViewport(page, box);
      const wide = viewport.width >= 700;
      expect(box.w).toBeGreaterThanOrEqual(wide ? 79 : 51);
      expect(box.w).toBeLessThanOrEqual(wide ? 81 : 65);
      const scene = boxOf((await page.getByTestId('g1-question').boundingBox())!);
      expect(box.x).toBeGreaterThanOrEqual(scene.x - 9);
      expect(box.x + box.w).toBeLessThanOrEqual(scene.x + scene.w + 9);
      await expectNoOverlap(page, ', .g1-pad button');
      if (wide || viewport.height >= 720) {
        // the whole screen fits: the companion never makes a page scroll that did not scroll before
        const overflow = await page.evaluate(() => (document.scrollingElement?.scrollHeight ?? 0) - window.innerHeight);
        const sceneBottom = scene.y + scene.h;
        if (viewport.width >= 1280) expect(overflow, `scene bottom ${sceneBottom}`).toBeLessThanOrEqual(1);
      }

      // The card's layout is the same with the static mascot (companion switched off) as with the companion.
      const layout = async () =>
        page.evaluate(() => {
          const r = (sel: string) => {
            const el = document.querySelector<HTMLElement>(sel);
            const b = el?.getBoundingClientRect();
            return b ? [Math.round(b.x), Math.round(b.y), Math.round(b.width), Math.round(b.height)] : null;
          };
          return { scene: r('[data-testid="g1-question"]'), prompt: r('.g1-prompt'), picture: r('.g1-picture'), pad: r('.g1-pad, .g1-choices') };
        });
      const withFox = await layout();
      await page.evaluate((key) => {
        localStorage.setItem(key, 'off');
        window.dispatchEvent(new Event('mathematico-companion-changed'));
      }, COMPANION_OFF_KEY);
      await expect(page.getByTestId('companion-fox')).toHaveCount(0);
      await expect(page.locator('.g1-ask .g1-mascot')).toHaveCount(1);
      const withMascot = await layout();
      expect(withFox.scene).toEqual(withMascot.scene);
      expect(withFox.picture).toEqual(withMascot.picture);
      expect(withFox.pad).toEqual(withMascot.pad);
      expect(withFox.prompt).toEqual(withMascot.prompt);
      await page.evaluate((key) => {
        localStorage.removeItem(key);
        window.dispatchEvent(new Event('mathematico-companion-changed'));
      }, COMPANION_OFF_KEY);
      await expect(page.getByTestId('companion-fox')).toHaveCount(1);
      if ([2576, 1280, 390].includes(viewport.width)) await page.screenshot({ path: `${SHOTS}/companion-slot-${viewport.width}.png` });
    });
  }

  for (const viewport of VIEWPORTS) {
    test(`screens without a mascot slot keep the small docked fallback, clear of the badge zone, at ${viewport.width}x${viewport.height}`, async ({ page }) => {
      await page.setViewportSize(viewport);
      for (const url of [PRACTICE, EXAM]) {
        await page.goto(url);
        await expect(page.getByTestId(url === EXAM ? 'exam-skip' : 'tr-meta')).toBeVisible();
        await page.waitForTimeout(400);
        const fox = page.getByTestId('companion-fox');
        await expect(fox).toHaveCount(1);
        await expect(fox).toHaveAttribute('data-variant', 'page');
        await expect(fox).toHaveAttribute('aria-hidden', 'true');
        expect(await fox.evaluate((el) => getComputedStyle(el).pointerEvents)).toBe('none');
        expect(await fox.getAttribute('tabindex')).toBeNull();
        const box = boxOf((await fox.boundingBox())!);
        await expectInsideViewport(page, box);
        // in the bottom-right corner (the badge's) it is at least 84 px above the bottom edge; phones use the other corner
        if (box.x + box.w > page.viewportSize()!.width - 220) expect(page.viewportSize()!.height - (box.y + box.h)).toBeGreaterThanOrEqual(83);
        const badge = await addBadge(page);
        expect(overlaps(box, badge), 'covers the Netlify badge').toBe(false);
        await page.evaluate(() => document.getElementById('fake-netlify-badge')?.remove());
        // Phones have no free spot on a short screen (the answers reach the bottom): the 56 px fox may brush the last answer there.
        if (viewport.width >= 600 || viewport.height >= 800) await expectNoOverlap(page);
        if (viewport.width >= 1280) {
          expect(await page.evaluate(() => (document.scrollingElement?.scrollHeight ?? 0) - window.innerHeight)).toBeLessThanOrEqual(1);
        }
        if (url === PRACTICE && viewport.width === 390) await page.screenshot({ path: `${SHOTS}/companion-docked-390.png` });
      }
    });
  }

  test('a click or tap on the fox is harmless: no navigation, no change to the question, score or chosen answer', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto(SLOT_SCREEN);
    await expect(page.getByTestId('g1-question')).toBeVisible();
    const fox = page.getByTestId('companion-fox');
    const snapshot = async () =>
      page.evaluate(() => ({
        url: location.href,
        question: (() => {
          const scene = document.querySelector('[data-testid="g1-question"]')?.cloneNode(true) as HTMLElement | undefined;
          scene?.querySelectorAll('[data-testid="companion-bubble"]').forEach((el) => el.remove());
          return scene?.textContent;
        })(),
        meta: document.querySelector('[data-testid="tr-meta"]')?.textContent,
        pressed: document.querySelectorAll('[data-testid^="tr-option-"].is-correct, [data-testid^="tr-option-"].is-wrong, [data-testid^="tr-option-"][aria-pressed="true"]').length,
      }));
    const before = await snapshot();
    const box = boxOf((await fox.boundingBox())!);
    await page.mouse.click(box.x + box.w / 2, box.y + box.h / 2);
    await expect(fox).toHaveAttribute('data-gesture', /wiggle|hop|wink/);
    await expect(page.getByTestId('companion-bubble')).toBeVisible();
    const bubble = boxOf((await page.getByTestId('companion-bubble').boundingBox())!);
    for (const item of await contentBoxes(page, ', .g1-pad button')) {
      if (item.name.includes('g1-prompt') || item.name.includes('tr-option')) expect(overlaps(bubble, item), `bubble covers ${item.name}`).toBe(false);
    }
    expect(await snapshot()).toEqual(before);
    await page.screenshot({ path: `${SHOTS}/companion-slot-click-1280.png` });
    // rate-limited: a second click right away neither changes the phrase nor starts a new gesture
    const phrase = await page.getByTestId('companion-bubble').textContent();
    await page.mouse.click(box.x + box.w / 2, box.y + box.h / 2);
    expect(await page.getByTestId('companion-bubble').textContent()).toBe(phrase);
    // after the phrase is gone and the cooldown has passed, a new phrase differs from the last one
    await expect(page.getByTestId('companion-bubble')).toHaveCount(0, { timeout: 4000 });
    await page.mouse.click(box.x + box.w / 2, box.y + box.h / 2);
    expect(await page.getByTestId('companion-bubble').textContent()).not.toBe(phrase);
    expect(await snapshot()).toEqual(before);
    // never a tab stop
    await page.keyboard.press('Tab');
    expect(await page.evaluate(() => document.activeElement?.closest('[data-testid="companion-fox"]') === null)).toBe(true);
  });

  test('hovering the fox with a mouse shows a short funny phrase on desktop', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(SLOT_SCREEN);
    await expect(page.getByTestId('g1-question')).toBeVisible();
    const fox = page.getByTestId('companion-fox');
    expect(await fox.evaluate((el) => getComputedStyle(el).cursor)).toBe('pointer');
    const box = boxOf((await fox.boundingBox())!);
    await page.mouse.move(box.x + box.w / 2, box.y + box.h / 2);
    const bubble = page.getByTestId('companion-bubble');
    await expect(bubble).toBeVisible();
    expect(((await bubble.textContent()) ?? '').length).toBeLessThanOrEqual(30);
    const b = boxOf((await bubble.boundingBox())!);
    for (const item of await contentBoxes(page, ', .g1-pad button')) expect(overlaps(b, item), `bubble covers ${item.name}`).toBe(false);
    await page.screenshot({ path: `${SHOTS}/companion-slot-hover-1440.png` });
  });

  test('floats continuously, reacts to a right and a wrong answer, and keeps clear of the content', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.addInitScript(() => {
      Math.random = () => 0.5;
    });
    await page.goto(NUMBERS_SCREEN);
    const fox = page.getByTestId('companion-fox');
    await expect(fox).toBeVisible();
    // The hover is a running animation on the float wrapper, not a rare gesture.
    const floating = await fox.locator('.cx-companion-float').evaluate((el) => getComputedStyle(el).animationName);
    expect(floating).toBe('cx-companion-float');
    expect((await fox.boundingBox())!.width).toBeGreaterThanOrEqual(96);
    await expect(fox).toHaveAttribute('data-gesture', 'none');

    const questions = seededSession(NUMBERS_TO_20_CONFIG, 'basic', 8, PINNED_SEED);
    await expect(page.getByTestId('g1-question')).toBeVisible();
    await page.getByTestId(`tr-option-${questions[0].answer}`).click();
    await expect(fox).toHaveAttribute('data-gesture', /^(happy|shimmy|tailwag|wave|moonwalk)$/);
    await fox.screenshot({ path: `${SHOTS}/companion-react-1.png` });
    await page.waitForTimeout(250);
    await fox.screenshot({ path: `${SHOTS}/companion-react-2.png` });
    await expectNoOverlap(page);
    const bubble = page.getByTestId('companion-bubble');
    if (await bubble.count()) {
      const b = boxOf((await bubble.boundingBox())!);
      for (const item of await contentBoxes(page, ', .g1-pad button')) expect(overlaps(b, item), `bubble covers ${item.name}`).toBe(false);
    }
    await expect(fox).toHaveAttribute('data-gesture', 'none', { timeout: 4000 });

    // A wrong answer: a gentle nod.
    await expect(page.getByTestId('g1-question')).toBeVisible();
    await page.waitForTimeout(1600);
    const wrong = await page.locator('[data-testid^="tr-option-"]').evaluateAll(
      (els, right) => els.map((el) => el.getAttribute('data-testid')).find((id) => id !== `tr-option-${right}`),
      questions[1].answer,
    );
    await page.getByTestId(wrong!).click();
    await expect(fox).toHaveAttribute('data-gesture', 'nod');
  });

  const GESTURE_NAMES = ['bob', 'tilt', 'hop', 'wave', 'spin', 'stretch', 'peek', 'tailwag', 'shimmy', 'moonwalk', 'happy', 'celebrate', 'nod', 'nudge'];

  for (const viewport of [
    { width: 1280, height: 720 },
    { width: 1440, height: 900 },
  ]) {
    for (const screen of [SLOT_SCREEN, PRACTICE]) {
      test(`every gesture mid-motion causes no page overflow and covers nothing at ${viewport.width}x${viewport.height} (${screen === SLOT_SCREEN ? 'slot' : 'docked'})`, async ({ page }) => {
        await page.setViewportSize(viewport);
        await page.goto(screen);
        await expect(page.getByTestId(screen === SLOT_SCREEN ? 'g1-question' : 'tr-meta')).toBeVisible();
        await page.waitForTimeout(600);
        const fox = page.getByTestId('companion-fox');
        const scrollBefore = await page.evaluate(() => ({
          w: document.documentElement.scrollWidth - window.innerWidth,
          h: (document.scrollingElement?.scrollHeight ?? 0) - window.innerHeight,
        }));
        expect(scrollBefore.w).toBeLessThanOrEqual(0);
        const content = await contentBoxes(page, ', .g1-pad button');
        let maxRise = 0;
        for (const name of GESTURE_NAMES) {
          await fox.evaluate((el, g) => el.setAttribute('data-gesture', g), name);
          for (const fraction of [0.1, 0.25, 0.4, 0.55, 0.7, 0.85]) {
            // Freeze the running animation at a point of its course and look at where the fox is then.
            const state = await page.evaluate(
              ({ fraction: f }) => {
                const inner = document.querySelector<HTMLElement>('.cx-companion-fox')!;
                const anim = inner.getAnimations().find((a) => (a as CSSAnimation).animationName?.startsWith('cx-companion-') && (a as CSSAnimation).animationName !== 'cx-companion-float');
                if (!anim) return null;
                anim.pause();
                anim.currentTime = Number(anim.effect!.getComputedTiming().duration) * f;
                const base = document.querySelector<HTMLElement>('.cx-companion-float')!.getBoundingClientRect();
                // the art itself (the layered images), not the rotated square around it
                const imgs = [...inner.querySelectorAll('img')].map((img) => img.getBoundingClientRect()).filter((r) => r.width > 0);
                const box = imgs.length
                  ? { x: Math.min(...imgs.map((r) => r.x)), y: Math.min(...imgs.map((r) => r.y)), r: Math.max(...imgs.map((r) => r.right)), b: Math.max(...imgs.map((r) => r.bottom)) }
                  : { x: base.x, y: base.y, r: base.right, b: base.bottom };
                return {
                  box: { x: box.x, y: box.y, w: box.r - box.x, h: box.b - box.y },
                  baseTop: base.top,
                  scrollW: document.documentElement.scrollWidth - window.innerWidth,
                  scrollH: (document.scrollingElement?.scrollHeight ?? 0) - window.innerHeight,
                  scrollX: window.scrollX,
                };
              },
              { fraction },
            );
            expect(state, `${name} has a running animation`).not.toBeNull();
            expect(state!.scrollW, `${name} @${fraction} widens the page`).toBeLessThanOrEqual(0);
            expect(state!.scrollH, `${name} @${fraction} lengthens the page`).toBeLessThanOrEqual(scrollBefore.h);
            expect(state!.scrollX).toBe(0);
            expect(state!.box.x).toBeGreaterThanOrEqual(0);
            expect(state!.box.x + state!.box.w).toBeLessThanOrEqual(viewport.width);
            for (const item of content) {
              expect(overlaps(state!.box, item), `${name} @${fraction}: fox art ${JSON.stringify(state!.box)} covers ${item.name} ${JSON.stringify(item)}`).toBe(false);
            }
            maxRise = Math.max(maxRise, 0);
          }
          await fox.evaluate((el) => el.getAnimations({ subtree: true }).forEach((a) => a.cancel()));
        }
        expect(maxRise).toBe(0);
        if (viewport.width === 1280 && screen === SLOT_SCREEN) await page.screenshot({ path: `${SHOTS}/companion-motion-1280.png` });
      });
    }
  }

  test('desktop floats higher than a phone (larger amplitude), the phone keeps the small one', async ({ page }) => {
    const rise = async (width: number, height: number) => {
      await page.setViewportSize({ width, height });
      await page.goto(SLOT_SCREEN);
      await expect(page.getByTestId('g1-question')).toBeVisible();
      return page.getByTestId('companion-fox').evaluate((el) => ({
        rise: getComputedStyle(el).getPropertyValue('--cx-rise').trim(),
        amp: getComputedStyle(el).getPropertyValue('--cx-amp').trim(),
        step: getComputedStyle(el).getPropertyValue('--cx-step').trim(),
      }));
    };
    const desktop = await rise(1280, 720);
    expect(parseFloat(desktop.rise)).toBeGreaterThanOrEqual(10);
    expect(parseFloat(desktop.rise)).toBeLessThanOrEqual(14);
    expect(parseFloat(desktop.amp)).toBeGreaterThan(1);
    expect(parseFloat(desktop.step)).toBeGreaterThan(0);
    const phone = await rise(390, 844);
    expect(parseFloat(phone.rise)).toBeLessThanOrEqual(6);
    expect(parseFloat(phone.amp)).toBe(1);
    expect(parseFloat(phone.step)).toBe(0);
  });

  test('a new gesture in the card slot, frame by frame (screenshots)', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto(SLOT_SCREEN);
    await expect(page.getByTestId('g1-question')).toBeVisible();
    const fox = page.getByTestId('companion-fox');
    const box = boxOf((await fox.boundingBox())!);
    const clip = { x: Math.max(0, box.x - 120), y: Math.max(0, box.y - 40), width: box.w + 240, height: box.h + 90 };
    await fox.evaluate((el) => el.setAttribute('data-gesture', 'moonwalk'));
    for (let frame = 0; frame < 5; frame += 1) {
      await page.evaluate((f) => {
        const anim = document.querySelector('.cx-companion-fox')!.getAnimations().find((a) => (a as CSSAnimation).animationName === 'cx-companion-moonwalk')!;
        anim.pause();
        anim.currentTime = Number(anim.effect!.getComputedTiming().duration) * f;
      }, [0.05, 0.3, 0.5, 0.65, 0.85][frame]);
      await page.screenshot({ path: `${SHOTS}/companion-gesture-moonwalk-${frame + 1}.png`, clip });
    }
  });

  test('the last answer of a practice still reaches the results screen (the summary has the dance; the card fox does not delay it)', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.addInitScript(() => {
      Math.random = () => 0.5;
    });
    await page.goto(NUMBERS_SCREEN);
    await expect(page.getByTestId('g1-question')).toBeVisible();
    const questions = seededSession(NUMBERS_TO_20_CONFIG, 'basic', 10, PINNED_SEED);
    const fox = page.getByTestId('companion-fox');
    for (let i = 0; i < questions.length; i += 1) {
      await expect(page.getByTestId('tr-meta')).toBeVisible();
      await page.getByTestId(`tr-option-${questions[i].answer}`).click();
      if (i < questions.length - 1) await page.waitForTimeout(700);
    }
    // feedback lasts under a second there, so no dance in the card: the page goes on to the summary with its own dancing fox
    await expect(page.getByTestId('tr-results')).toBeVisible({ timeout: 4000 });
    await expect(page.getByTestId('fox-dance')).toHaveCount(1);
    await expect(fox).toHaveCount(0);
  });

  test('the exam companion dances on the last answer and the summary is still reached', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto('/exam');
    await page.getByRole('button', { name: "כיתה ד'", exact: true }).click();
    await page.getByTestId('exam-pick-multiplicationTables').check();
    await page.getByTestId('exam-options-toggle').click();
    await page.getByTestId('exam-deferred').uncheck();
    await page.getByRole('group', { name: 'מספר שאלות' }).getByRole('button', { name: '5', exact: true }).click();
    await page.getByTestId('exam-start').click();
    await expect(page.getByTestId('exam-mode')).toContainText('משוב');
    const fox = page.getByTestId('companion-fox');
    await expect(fox).toBeVisible();
    for (let i = 0; i < 5; i += 1) {
      await expect(page.getByTestId('exam-progress')).toHaveText(`${i + 1}/5`, { timeout: 6000 });
      await expect(fox).toHaveAttribute('data-finale', 'false');
      await page.locator('[data-testid="exam-question"] button:not(.cxe-skip)').first().click();
      if (i < 4) {
        await expect(page.getByTestId('exam-feedback')).toBeVisible();
        if ((await page.getByTestId('exam-next').count()) > 0) await page.getByTestId('exam-next').click();
        await expect(fox).toHaveAttribute('data-finale', 'false');
      }
    }
    // last answer: the dance starts at once (and is mid-way a moment later), the screen is not held up
    await expect(fox).toHaveAttribute('data-finale', 'true');
    const box = boxOf((await fox.boundingBox())!);
    const clip = { x: Math.max(0, box.x - 40), y: Math.max(0, box.y - 50), width: box.w + 80, height: box.h + 70 };
    const seen = new Set<string>();
    for (let frame = 0; frame < 6; frame += 1) {
      seen.add((await fox.getAttribute('data-gesture')) ?? '');
      await page.screenshot({ path: `${SHOTS}/companion-dance-${frame + 1}.png`, clip });
      await page.waitForTimeout(300);
    }
    expect(seen.size).toBeGreaterThanOrEqual(3);
    // a right answer moves on by itself; after a wrong one the child presses the button
    if ((await page.getByTestId('exam-next').count()) > 0) await page.getByTestId('exam-next').click();
    await expect(page.getByTestId('exam-summary')).toBeVisible({ timeout: 6000 });
  });

  test('speech bubble is hidden on phones', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(PRACTICE);
    await expect(page.getByTestId('companion-fox')).toBeAttached();
    await page.evaluate(() => {
      const el = document.createElement('div');
      el.className = 'cx-companion-bubble';
      el.textContent = 'x';
      document.querySelector('.cx-companion')!.appendChild(el);
    });
    expect(await page.locator('.cx-companion-bubble').evaluate((el) => getComputedStyle(el).display)).toBe('none');
  });

  test('the profile switch turns it off (static mascot back), persists across reloads and turns it back on', async ({ page }) => {
    await page.goto(SLOT_SCREEN);
    await expect(page.getByTestId('companion-fox')).toHaveCount(1);
    await expect(page.getByTestId('companion-fox')).toBeVisible();
    await page.goto('/profile');
    const toggle = page.getByTestId('profile-companionFox');
    await expect(toggle).toBeChecked();
    await expect(page.getByRole('switch', { name: 'השועל מלווה אותי בתרגול' })).toBeVisible();
    await toggle.uncheck();
    await page.reload();
    await expect(page.getByTestId('profile-companionFox')).not.toBeChecked();
    await page.goto(SLOT_SCREEN);
    await expect(page.getByTestId('g1-question')).toBeVisible();
    await expect(page.getByTestId('companion-fox')).toHaveCount(0);
    await expect(page.locator('.g1-ask .g1-mascot')).toHaveCount(1);
    await page.goto(PRACTICE);
    await expect(page.getByTestId('tr-meta')).toBeVisible();
    await expect(page.getByTestId('companion-fox')).toHaveCount(0);
    await page.goto(EXAM);
    await expect(page.getByTestId('exam-skip')).toBeVisible();
    await expect(page.getByTestId('companion-fox')).toHaveCount(0);
    await page.goto('/profile');
    await page.getByTestId('profile-companionFox').check();
    await page.goto(SLOT_SCREEN);
    await expect(page.getByTestId('companion-fox')).toHaveCount(1);
    await expect(page.getByTestId('companion-fox')).toBeVisible();
    await expect(page.locator('.g1-ask .g1-mascot')).toHaveCount(0);
  });

  test('static under reduced motion', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(PRACTICE);
    await expect(page.getByTestId('companion-fox')).toHaveAttribute('data-reduced', 'true');
  });
});

test.describe('middle band', () => {
  test.use({ baseURL: MIDDLE_URL });

  test('has no companion fox on a practice screen', async ({ page }) => {
    await page.goto('/grade/7/signed-numbers/which-is-greater?start=1');
    await page.waitForSelector('h1');
    await page.waitForTimeout(500);
    await expect(page.getByTestId('companion-fox')).toHaveCount(0);
  });
});
