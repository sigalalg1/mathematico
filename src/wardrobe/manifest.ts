/*
 * "השועל שלי" wardrobe manifest: the single list of everything the child can dress the fox in or pick as the
 * celebration dance. It is plain data, so the owner can change the unlock targets (`unlockAt`) below without
 * touching any other file. The placement of each accessory on the fox lives in ./placement.ts (one module);
 * the names (he/en) are in the i18n fragment `myFox.json` under `myFox.items.<id>`.
 *
 * `unlockAt` = how many qualifying practices unlock the item (0 = available from the start).
 * `animation` = path of a ready-made "this is how the fox uses the item" animation (sprite strip). Accessories have
 * none yet: the "show me" button stays disabled for them (see MyFoxScreen). The four dances are sprite strips.
 */

export type WardrobeCategory = 'sport' | 'style' | 'music' | 'dance';

/**
 * One item per slot. Everything worn on the head competes for the `head` slot (cap, hair, headbands, headphones);
 * a clip (bow, flower) is its own slot so it can go with a headband. `dance` is not worn: it is the celebration dance.
 */
export type WardrobeSlot = 'head' | 'clip' | 'face' | 'body' | 'hand' | 'feet' | 'dance';

export interface WardrobeItem {
  id: string;
  category: WardrobeCategory;
  slot: WardrobeSlot;
  /** Transparent webp of the accessory (the dances use their first sprite frame as the thumbnail). */
  image: string;
  /** Qualifying practices needed; 0 = open from the start. */
  unlockAt: number;
  /** Optional ready-made animation of the fox using this item (a sprite strip of 8 frames). */
  animation?: string;
}

export const WARDROBE_DIR = '/brand/primary/wardrobe';
export const FOX_BASE_IMAGE = `${WARDROBE_DIR}/fox-base.webp`;

const img = (name: string) => `${WARDROBE_DIR}/${name}.webp`;

export const WARDROBE_ITEMS: readonly WardrobeItem[] = [
  // sport
  { id: 'soccer-ball', category: 'sport', slot: 'hand', image: img('soccer-ball'), unlockAt: 1 },
  { id: 'basketball', category: 'sport', slot: 'hand', image: img('basketball'), unlockAt: 2 },
  { id: 'tennis-racket', category: 'sport', slot: 'hand', image: img('tennis-racket'), unlockAt: 7 },
  { id: 'skateboard', category: 'sport', slot: 'feet', image: img('skateboard'), unlockAt: 30 },
  // style
  { id: 'sunglasses', category: 'style', slot: 'face', image: img('sunglasses'), unlockAt: 0 },
  { id: 'cap', category: 'style', slot: 'head', image: img('cap'), unlockAt: 0 },
  { id: 'hair-bow', category: 'style', slot: 'clip', image: img('hair-bow'), unlockAt: 3 },
  { id: 'wavy-hair', category: 'style', slot: 'head', image: img('wavy-hair'), unlockAt: 9 },
  { id: 'purple-shirt', category: 'style', slot: 'body', image: img('purple-shirt'), unlockAt: 13 },
  { id: 'headband-blue', category: 'style', slot: 'head', image: img('headband-blue'), unlockAt: 4 },
  { id: 'headband-purple', category: 'style', slot: 'head', image: img('headband-purple'), unlockAt: 21 },
  { id: 'headband-yellow', category: 'style', slot: 'head', image: img('headband-yellow'), unlockAt: 11 },
  { id: 'flower-clip', category: 'style', slot: 'clip', image: img('flower-clip'), unlockAt: 25 },
  // music
  { id: 'headphones', category: 'music', slot: 'head', image: img('headphones'), unlockAt: 5 },
  { id: 'ukulele', category: 'music', slot: 'hand', image: img('ukulele'), unlockAt: 15 },
  { id: 'microphone', category: 'music', slot: 'hand', image: img('microphone'), unlockAt: 18 },
  // celebration dances (the same four sprite strips as the practice-summary fox, see components/primary/foxVariants.ts)
  { id: 'dance-celebrate', category: 'dance', slot: 'dance', image: '/brand/primary/fox-dance.webp', unlockAt: 0, animation: '/brand/primary/fox-dance.webp' },
  { id: 'dance-clap', category: 'dance', slot: 'dance', image: '/brand/primary/fox-dance-clap.webp', unlockAt: 0, animation: '/brand/primary/fox-dance-clap.webp' },
  { id: 'dance-disco', category: 'dance', slot: 'dance', image: '/brand/primary/fox-dance-disco.webp', unlockAt: 0, animation: '/brand/primary/fox-dance-disco.webp' },
  { id: 'dance-temple', category: 'dance', slot: 'dance', image: '/brand/primary/fox-dance-temple.webp', unlockAt: 0, animation: '/brand/primary/fox-dance-temple.webp' },
];

export const WARDROBE_CATEGORIES: readonly WardrobeCategory[] = ['sport', 'style', 'music', 'dance'];

/** Slots a look can hold (everything but the dance), in the order they are listed. */
export const LOOK_SLOTS: readonly Exclude<WardrobeSlot, 'dance'>[] = ['head', 'clip', 'face', 'body', 'hand', 'feet'];

/** The celebration dance value that keeps today's behaviour: a random dance, never the same twice in a row. */
export const RANDOM_DANCE = 'random';

export function findItem(id: string): WardrobeItem | undefined {
  return WARDROBE_ITEMS.find((item) => item.id === id);
}

export function itemsOfCategory(category: WardrobeCategory): WardrobeItem[] {
  return WARDROBE_ITEMS.filter((item) => item.category === category);
}

export function danceItems(): WardrobeItem[] {
  return itemsOfCategory('dance');
}

/** Index of a dance item in FOX_DANCE_SPRITES order (the order of the dance items above). */
export function danceIndex(id: string): number {
  return danceItems().findIndex((item) => item.id === id);
}

/** Ids open from the start (target 0). */
export function startingItemIds(): string[] {
  return WARDROBE_ITEMS.filter((item) => item.unlockAt <= 0).map((item) => item.id);
}

/** Every item whose target has been reached by `count` qualifying practices. */
export function itemIdsUnlockedBy(count: number): string[] {
  return WARDROBE_ITEMS.filter((item) => item.unlockAt <= count).map((item) => item.id);
}

/** The smallest target above `count`, or null when everything is open. */
export function nextUnlockTarget(count: number, unlocked: ReadonlySet<string> = new Set()): number | null {
  let best: number | null = null;
  for (const item of WARDROBE_ITEMS) {
    if (unlocked.has(item.id) || item.unlockAt <= count) continue;
    if (best === null || item.unlockAt < best) best = item.unlockAt;
  }
  return best;
}
