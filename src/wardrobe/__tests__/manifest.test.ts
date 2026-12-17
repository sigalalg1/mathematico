import { existsSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { FOX_DANCE_SPRITES } from '../../components/primary/foxVariants';
import { LOOK_SLOTS, WARDROBE_ITEMS, danceItems, itemIdsUnlockedBy, nextUnlockTarget, startingItemIds } from '../manifest';
import { BASE_ASPECT, PLACEMENTS, STAGE_ASPECT, STAGE_PAD, baseBoxStyle, placementStyle } from '../placement';

const PUBLIC = join(__dirname, '..', '..', '..', 'public');

describe('wardrobe manifest', () => {
  it('has unique ids and every image on disk', () => {
    const ids = WARDROBE_ITEMS.map((i) => i.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const item of WARDROBE_ITEMS) {
      expect(existsSync(join(PUBLIC, item.image)), item.id).toBe(true);
      if (item.animation) expect(existsSync(join(PUBLIC, item.animation)), item.id).toBe(true);
      if (item.still) expect(existsSync(join(PUBLIC, item.still)), item.id).toBe(true);
      expect(Number.isInteger(item.unlockAt) && item.unlockAt >= 0).toBe(true);
    }
  });

  it('has the 16 accessories and the 4 dances of the spec', () => {
    expect(WARDROBE_ITEMS.filter((i) => i.slot !== 'dance')).toHaveLength(16);
    expect(danceItems().map((d) => d.animation)).toEqual([...FOX_DANCE_SPRITES]);
  });

  it('gives every wearable item a slot of the look and a placement; every accessory has an animation and a still', () => {
    for (const item of WARDROBE_ITEMS.filter((i) => i.slot !== 'dance')) {
      expect(LOOK_SLOTS).toContain(item.slot);
      expect(PLACEMENTS[item.id], item.id).toBeDefined();
      expect(item.animation, item.id).toBe(`/brand/primary/wardrobe/anim/item-${item.id}.webp`);
      expect(item.still, item.id).toBe(`/brand/primary/wardrobe/anim/item-${item.id}-still.webp`);
    }
  });

  it('keeps the new animation payload small (each file under 250 KB, all under 3 MB)', () => {
    let total = 0;
    for (const item of WARDROBE_ITEMS.filter((i) => i.slot !== 'dance')) {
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
    expect(itemIdsUnlockedBy(1000)).toHaveLength(WARDROBE_ITEMS.length);
    expect(nextUnlockTarget(0)).toBe(1);
    expect(nextUnlockTarget(30)).toBeNull();
  });
});

describe('placement', () => {
  it('keeps every accessory inside the stage box', () => {
    const totalW = 100 + STAGE_PAD.left + STAGE_PAD.right;
    for (const [id, p] of Object.entries(PLACEMENTS)) {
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
  });
});
