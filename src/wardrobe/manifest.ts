/*
 * "השועל שלי" wardrobe manifest: the single list of everything the child can dress the fox in or pick as the
 * celebration dance. It is plain data, so the owner can change the unlock targets (`unlockAt`) below without
 * touching any other file. The placement of each accessory on the fox lives in ./placement.ts (one module);
 * the names (he/en) are in the i18n fragment `myFox.json` under `myFox.items.<id>`.
 *
 * `unlockAt` = the OLD gate: how many qualifying practices unlocked the item (0 = available from the start; Infinity = never,
 * the items added after the token economy are only bought). Items are now
 * bought with tokens (prices in ./tokensConfig.ts); the field and its helpers are kept so the gate could be flipped back, and
 * the migration from the old state (v1) uses them to keep everything a child already had.
 * `animation` = path of a ready-made "this is how the fox uses the item" animation. Every accessory has an animated webp
 * (8 frames, ANIM_FRAME_MS each, under ./anim/; the 16 added later have none yet); `still` is its first frame (shown instead when the child prefers reduced
 * motion). An accessory without `animation` keeps the "show me" button disabled (see MyFoxScreen). The four dances are
 * sprite strips (the owner's dance GIFs are the same eight poses, so the sprites stay).
 */

export type WardrobeCategory = 'sport' | 'style' | 'music' | 'fun' | 'dance';

/**
 * One item per slot. Everything worn on the head competes for the `head` slot (cap, hair, headbands, headphones, beanie, top
 * hat, helmet); a clip (bow, flower) is its own slot so it can go with a headband. `neck` (scarf, bow tie) and `back` (cape,
 * backpack, drawn behind the fox) are one item each; `wrist` (wristbands) goes with a held prop in `hand`; `shoes` (socks,
 * sneakers, roller skates) is separate from `feet`, which is the skateboard under the fox. `dance` is not worn: it is the
 * celebration dance.
 */
export type WardrobeSlot = 'head' | 'clip' | 'face' | 'neck' | 'back' | 'body' | 'wrist' | 'hand' | 'shoes' | 'feet' | 'dance';

export interface WardrobeItem {
  id: string;
  category: WardrobeCategory;
  slot: WardrobeSlot;
  /** Transparent webp of the accessory (the dances use their first sprite frame as the thumbnail). */
  image: string;
  /** What is drawn on the fox when it differs from the thumbnail (a pair in the grid, one sock / cuff / shoe on each side on the fox). */
  wornImage?: string;
  /** Old gate (no longer used to unlock): qualifying practices needed; 0 = open from the start. */
  unlockAt: number;
  /** Optional ready-made animation of the fox using this item (an animated webp for accessories, a sprite strip for dances). */
  animation?: string;
  /** First frame of the animation as a still image (poster / reduced motion). Accessories only. */
  still?: string;
}

/** Each accessory animation has 8 frames of this length, and is shown for this many loops before the stage goes back. */
export const ANIM_FRAME_MS = 160;
export const ANIM_FRAMES = 8;
export const ANIM_LOOPS = 3;
export const ANIM_PLAY_MS = ANIM_FRAME_MS * ANIM_FRAMES * ANIM_LOOPS;


export const WARDROBE_DIR = '/brand/primary/wardrobe';
export const FOX_BASE_IMAGE = `${WARDROBE_DIR}/fox-base.webp`;

/** Old gate for items added after the token economy: never opened by practice counts, they are only bought. */
const NEVER = Number.POSITIVE_INFINITY;

const img = (name: string) => `${WARDROBE_DIR}/${name}.webp`;
const anim = (id: string) => ({ animation: `${WARDROBE_DIR}/anim/item-${id}.webp`, still: `${WARDROBE_DIR}/anim/item-${id}-still.webp` });

export const WARDROBE_ITEMS: readonly WardrobeItem[] = [
  // sport
  { id: 'soccer-ball', category: 'sport', slot: 'hand', image: img('soccer-ball'), unlockAt: 1, ...anim('soccer-ball') },
  { id: 'basketball', category: 'sport', slot: 'hand', image: img('basketball'), unlockAt: 2, ...anim('basketball') },
  { id: 'tennis-racket', category: 'sport', slot: 'hand', image: img('tennis-racket'), unlockAt: 7, ...anim('tennis-racket') },
  { id: 'skateboard', category: 'sport', slot: 'feet', image: img('skateboard'), unlockAt: 30, ...anim('skateboard') },
  { id: 'backpack', category: 'sport', slot: 'back', image: img('backpack'), unlockAt: NEVER },
  { id: 'water-bottle', category: 'sport', slot: 'hand', image: img('water-bottle'), unlockAt: NEVER },
  { id: 'wristbands', category: 'sport', slot: 'wrist', image: img('wristbands'), wornImage: img('wristbands-one'), unlockAt: NEVER },
  { id: 'socks', category: 'sport', slot: 'shoes', image: img('socks'), wornImage: img('socks-one'), unlockAt: NEVER },
  { id: 'sneakers', category: 'sport', slot: 'shoes', image: img('sneakers'), wornImage: img('sneakers-one'), unlockAt: NEVER },
  { id: 'roller-skates', category: 'sport', slot: 'shoes', image: img('roller-skates'), wornImage: img('roller-skates-one'), unlockAt: NEVER },
  // style
  { id: 'sunglasses', category: 'style', slot: 'face', image: img('sunglasses'), unlockAt: 0, ...anim('sunglasses') },
  { id: 'cap', category: 'style', slot: 'head', image: img('cap'), unlockAt: 0, ...anim('cap') },
  { id: 'hair-bow', category: 'style', slot: 'clip', image: img('hair-bow'), unlockAt: 3, ...anim('hair-bow') },
  { id: 'wavy-hair', category: 'style', slot: 'head', image: img('wavy-hair'), unlockAt: 9, ...anim('wavy-hair') },
  { id: 'purple-shirt', category: 'style', slot: 'body', image: img('purple-shirt'), unlockAt: 13, ...anim('purple-shirt') },
  { id: 'headband-blue', category: 'style', slot: 'head', image: img('headband-blue'), unlockAt: 4, ...anim('headband-blue') },
  { id: 'headband-purple', category: 'style', slot: 'head', image: img('headband-purple'), unlockAt: 21, ...anim('headband-purple') },
  { id: 'headband-yellow', category: 'style', slot: 'head', image: img('headband-yellow'), unlockAt: 11, ...anim('headband-yellow') },
  { id: 'flower-clip', category: 'style', slot: 'clip', image: img('flower-clip'), unlockAt: 25, ...anim('flower-clip') },
  { id: 'scarf', category: 'style', slot: 'neck', image: img('scarf'), unlockAt: NEVER },
  { id: 'beanie', category: 'style', slot: 'head', image: img('beanie'), unlockAt: NEVER },
  { id: 'bow-tie', category: 'style', slot: 'neck', image: img('bow-tie'), unlockAt: NEVER },
  // music
  { id: 'headphones', category: 'music', slot: 'head', image: img('headphones'), unlockAt: 5, ...anim('headphones') },
  { id: 'ukulele', category: 'music', slot: 'hand', image: img('ukulele'), unlockAt: 15, ...anim('ukulele') },
  { id: 'microphone', category: 'music', slot: 'hand', image: img('microphone'), unlockAt: 18, ...anim('microphone') },
  { id: 'violin', category: 'music', slot: 'hand', image: img('violin'), unlockAt: NEVER },
  { id: 'drum', category: 'music', slot: 'hand', image: img('drum'), unlockAt: NEVER },
  // fun: the magical / special set
  { id: 'cape', category: 'fun', slot: 'back', image: img('cape'), unlockAt: NEVER },
  { id: 'top-hat', category: 'fun', slot: 'head', image: img('top-hat'), unlockAt: NEVER },
  { id: 'magic-wand', category: 'fun', slot: 'hand', image: img('magic-wand'), unlockAt: NEVER },
  { id: 'astro-helmet', category: 'fun', slot: 'head', image: img('astro-helmet'), unlockAt: NEVER },
  { id: 'camera', category: 'fun', slot: 'hand', image: img('camera'), unlockAt: NEVER },
  // celebration dances (the same four sprite strips as the practice-summary fox, see components/primary/foxVariants.ts)
  { id: 'dance-celebrate', category: 'dance', slot: 'dance', image: '/brand/primary/fox-dance.webp', unlockAt: 0, animation: '/brand/primary/fox-dance.webp' },
  { id: 'dance-clap', category: 'dance', slot: 'dance', image: '/brand/primary/fox-dance-clap.webp', unlockAt: 0, animation: '/brand/primary/fox-dance-clap.webp' },
  { id: 'dance-disco', category: 'dance', slot: 'dance', image: '/brand/primary/fox-dance-disco.webp', unlockAt: 0, animation: '/brand/primary/fox-dance-disco.webp' },
  { id: 'dance-temple', category: 'dance', slot: 'dance', image: '/brand/primary/fox-dance-temple.webp', unlockAt: 0, animation: '/brand/primary/fox-dance-temple.webp' },
];

export const WARDROBE_CATEGORIES: readonly WardrobeCategory[] = ['sport', 'style', 'music', 'fun', 'dance'];

/** Slots a look can hold (everything but the dance), in the order they are listed. */
export const LOOK_SLOTS: readonly Exclude<WardrobeSlot, 'dance'>[] = ['back', 'feet', 'shoes', 'body', 'wrist', 'neck', 'face', 'head', 'clip', 'hand'];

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
    if (unlocked.has(item.id) || item.unlockAt <= count || !Number.isFinite(item.unlockAt)) continue;
    if (best === null || item.unlockAt < best) best = item.unlockAt;
  }
  return best;
}
