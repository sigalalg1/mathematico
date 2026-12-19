import { existsSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { FOX_DANCE_SPRITES } from '../../components/primary/foxVariants';
import { readFileSync } from 'node:fs';
import { LOOK_SLOTS, WARDROBE_CATEGORIES, WARDROBE_ITEMS, danceItems, itemIdsUnlockedBy, itemsOfCategory, nextUnlockTarget, startingItemIds } from '../manifest';
import { TOKENS_CONFIG, priceOf } from '../tokensConfig';
import { BASE_ASPECT, PLACEMENTS, STAGE_ASPECT, STAGE_PAD, baseBoxStyle, placementStyle } from '../placement';

const PUBLIC = join(__dirname, '..', '..', '..', 'public');
const SECOND_SHEET = ['scarf', 'beanie', 'backpack', 'water-bottle', 'wristbands', 'socks', 'bow-tie', 'sneakers', 'cape', 'top-hat', 'magic-wand', 'astro-helmet', 'roller-skates', 'violin', 'drum', 'camera'];
const SPECIAL = ['cape', 'top-hat', 'magic-wand', 'astro-helmet', 'roller-skates', 'violin', 'drum', 'camera'];

describe('wardrobe manifest', () => {
  it('has unique ids and every image on disk', () => {
    const ids = WARDROBE_ITEMS.map((i) => i.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const item of WARDROBE_ITEMS) {
      expect(existsSync(join(PUBLIC, item.image)), item.id).toBe(true);
      if (item.animation) expect(existsSync(join(PUBLIC, item.animation)), item.id).toBe(true);
      if (item.still) expect(existsSync(join(PUBLIC, item.still)), item.id).toBe(true);
      if (item.wornImage) expect(existsSync(join(PUBLIC, item.wornImage)), item.id).toBe(true);
      expect(item.unlockAt === Number.POSITIVE_INFINITY || (Number.isInteger(item.unlockAt) && item.unlockAt >= 0), item.id).toBe(true);
    }
  });

  it('has the 32 accessories (16 + the second icon sheet) and the 4 dances of the spec', () => {
    expect(WARDROBE_ITEMS.filter((i) => i.slot !== 'dance')).toHaveLength(32);
    expect(danceItems().map((d) => d.animation)).toEqual([...FOX_DANCE_SPRITES]);
  });

  it('gives every wearable item a slot of the look and a placement; the first 16 accessories have an animation and a still, the second sheet none yet', () => {
    for (const item of WARDROBE_ITEMS.filter((i) => i.slot !== 'dance')) {
      expect(LOOK_SLOTS).toContain(item.slot);
      expect(PLACEMENTS[item.id], item.id).toBeDefined();
      if (SECOND_SHEET.includes(item.id)) {
        expect(item.animation, item.id).toBeUndefined();
        expect(item.still, item.id).toBeUndefined();
      } else {
        expect(item.animation, item.id).toBe(`/brand/primary/wardrobe/anim/item-${item.id}.webp`);
        expect(item.still, item.id).toBe(`/brand/primary/wardrobe/anim/item-${item.id}-still.webp`);
      }
    }
  });

  it('second sheet: every item has a category tab, a price (basic 60, special 150), he/en names and a pairs-draw rule', () => {
    const he = JSON.parse(readFileSync(join(__dirname, '..', '..', 'i18n', 'locales', 'he', 'fragments', 'myFox.json'), 'utf8')).myFox;
    const en = JSON.parse(readFileSync(join(__dirname, '..', '..', 'i18n', 'locales', 'en', 'fragments', 'myFox.json'), 'utf8')).myFox;
    expect(SECOND_SHEET).toHaveLength(16);
    for (const id of SECOND_SHEET) {
      const item = WARDROBE_ITEMS.find((i) => i.id === id)!;
      expect(item, id).toBeDefined();
      expect(WARDROBE_CATEGORIES).toContain(item.category);
      expect(TOKENS_CONFIG.prices[id], id).toBe(SPECIAL.includes(id) ? 150 : 60);
      expect(priceOf(id)).toBe(SPECIAL.includes(id) ? 150 : 60);
      expect(he.items[id], id).toBeTruthy();
      expect(en.items[id], id).toBeTruthy();
    }
    for (const c of WARDROBE_CATEGORIES) {
      expect(he.categories[c], c).toBeTruthy();
      expect(en.categories[c], c).toBeTruthy();
      expect(itemsOfCategory(c).length, c).toBeGreaterThan(0);
    }
  });

  it('slots: exclusive slots are shared as decided, the rest coexist', () => {
    const slotOf = (id: string) => WARDROBE_ITEMS.find((i) => i.id === id)!.slot;
    expect(['scarf', 'bow-tie'].map(slotOf)).toEqual(['neck', 'neck']);
    expect(['cape', 'backpack'].map(slotOf)).toEqual(['back', 'back']);
    expect(['cap', 'beanie', 'top-hat', 'astro-helmet', 'headphones'].map(slotOf)).toEqual(['head', 'head', 'head', 'head', 'head']);
    expect(['socks', 'sneakers', 'roller-skates'].map(slotOf)).toEqual(['shoes', 'shoes', 'shoes']);
    expect(['water-bottle', 'magic-wand', 'violin', 'drum', 'camera', 'soccer-ball'].map(slotOf)).toEqual(Array(6).fill('hand'));
    expect(slotOf('wristbands')).toBe('wrist');
    // the skateboard (under the fox) is a different slot from the shoes
    expect(slotOf('skateboard')).toBe('feet');
    // pairs are drawn twice on the fox: one worn picture, a copy for the other side
    for (const id of ['wristbands', 'socks', 'sneakers', 'roller-skates']) {
      expect(WARDROBE_ITEMS.find((i) => i.id === id)!.wornImage, id).toBeTruthy();
      expect(PLACEMENTS[id].also, id).toHaveLength(1);
    }
  });

  it('keeps the new animation payload small (each file under 250 KB, all under 3 MB)', () => {
    let total = 0;
    for (const item of WARDROBE_ITEMS.filter((i) => i.slot !== 'dance' && i.animation)) {
      for (const path of [item.animation!, item.still!]) {
        const size = statSync(join(PUBLIC, path)).size;
        expect(size, path).toBeLessThan(250 * 1024);
        total += size;
      }
    }
    expect(total).toBeLessThan(3 * 1024 * 1024);
  });

  it('keeps the old unlock targets in the data (no longer the gate; used to migrate old profiles)', () => {
    const start = startingItemIds();
    expect(start).toEqual(expect.arrayContaining(['sunglasses', 'cap', 'dance-clap']));
    expect(start).toHaveLength(6);
    expect(itemIdsUnlockedBy(1)).toContain('soccer-ball');
    // the second sheet is only bought: no practice count ever opens it (and a v1 profile is not given it)
    expect(itemIdsUnlockedBy(1000)).toHaveLength(WARDROBE_ITEMS.length - SECOND_SHEET.length);
    expect(itemIdsUnlockedBy(1000)).not.toContain('cape');
    expect(nextUnlockTarget(0)).toBe(1);
    expect(nextUnlockTarget(30)).toBeNull();
  });
});

describe('placement', () => {
  it('keeps every accessory inside the stage box', () => {
    const totalW = 100 + STAGE_PAD.left + STAGE_PAD.right;
    for (const [id, p] of Object.entries(PLACEMENTS).flatMap(([key, base]) => [[key, base] as const, ...(base.also ?? []).map((extra) => [key, extra] as const)])) {
      const s = placementStyle(p);
      const left = parseFloat(s.left);
      const top = parseFloat(s.top);
      const halfW = parseFloat(s.width) / 2;
      expect(left - halfW, id).toBeGreaterThanOrEqual(-0.5);
      expect(left + halfW, id).toBeLessThanOrEqual(100.5);
      expect(top, id).toBeGreaterThan(0);
      expect(top, id).toBeLessThan(100);
      expect(totalW).toBeGreaterThan(100);
    }
  });

  it('is expressed only in percentages, so resizing cannot move anything', () => {
    for (const p of Object.values(PLACEMENTS)) {
      const s = placementStyle(p);
      expect(s.left.endsWith('%') && s.top.endsWith('%') && s.width.endsWith('%')).toBe(true);
    }
    const box = baseBoxStyle();
    expect(Object.values(box).every((v) => v.endsWith('%'))).toBe(true);
    // the base image keeps its own proportions inside the stage
    const w = (parseFloat(box.width) / 100) * STAGE_ASPECT;
    const h = parseFloat(box.height) / 100;
    expect(w / h).toBeCloseTo(BASE_ASPECT.width / BASE_ASPECT.height, 3);
  });

  it('squashes headphones and shirt vertically through the placement module only', () => {
    expect(placementStyle(PLACEMENTS.headphones).transform).toContain('scale(1, 0.5)');
    expect(placementStyle(PLACEMENTS.sunglasses).transform).toContain('scale(1, 1)');
    expect(placementStyle({ cx: 0, cy: 0, w: 1, rot: 0, flip: true }).transform).toContain('scale(-1, 1)');
  });
});
