/*
 * ALL calibration of the wardrobe preview lives in this file.
 *
 * The preview is one box (the "stage") with a fixed aspect ratio. Inside it the base fox image sits at a fixed place,
 * and every accessory is an absolutely positioned <img> whose position and size are PERCENTAGES. Nothing is measured in
 * pixels, so when the preview is resized (phone, tablet, desktop, a small window) every accessory moves and scales with
 * the fox exactly as before.
 *
 * Numbers below are % of the BASE IMAGE BOX (the tightly cropped fox-base.webp, 826 x 1129 px):
 *   cx, cy  centre of the accessory (0 = left / top edge of the fox image, 100 = right / bottom edge)
 *   w       width of the accessory (the height follows the accessory's own aspect ratio)
 *   rot     rotation in degrees, clockwise, around the accessory's centre
 *   sy      optional vertical scale (e.g. 0.6 squashes headphones so the cups stay beside the face)
 *   flip    optional mirror (a shoe drawn for the left foot, mirrored for the right one)
 *   also    optional further copies of the same picture (the second wrist, the second foot); each copy has its own cx, cy, rot, w
 * The stage adds a margin around the fox image (STAGE_PAD, also in % of the base box) so props that stick out of the
 * fox (a racket, a skateboard under the feet) are never clipped.
 *
 * To re-calibrate an item, change only its line in PLACEMENTS.
 */

export const BASE_ASPECT = { width: 826, height: 1129 };

/** Margin around the fox image inside the stage, in % of the base image box. */
export const STAGE_PAD = { left: 12, right: 12, top: 8, bottom: 16 };

export interface Placement {
  cx: number;
  cy: number;
  w: number;
  rot: number;
  /** Optional vertical squash/stretch (1 = the art's own proportions), applied after the rotation. */
  sy?: number;
  /** Mirror the picture left to right (applied before the rotation). */
  flip?: boolean;
  /** More copies of the worn picture (a pair: the other wrist, the other foot). */
  also?: Omit<Placement, 'also'>[];
}

/**
 * Stacking order of the slots (higher is in front). The cape / backpack go behind the fox and the skateboard under it; shoes
 * and socks are over the fox's feet; the held prop is in front of everything.
 */
export const SLOT_Z: Record<string, number> = { back: 8, feet: 5, shoes: 15, body: 20, wrist: 22, neck: 25, face: 30, head: 40, clip: 45, hand: 50 };
export const BASE_Z = 10;

export const PLACEMENTS: Record<string, Placement> = {
  sunglasses: { cx: 61.4, cy: 26.4, w: 32.5, rot: 0 },
  cap: { cx: 61.4, cy: 11.5, w: 29, rot: 0 },
  'wavy-hair': { cx: 61.7, cy: 16, w: 42, rot: 0 },
  'headband-blue': { cx: 61.7, cy: 19, w: 33, rot: 0 },
  'headband-purple': { cx: 61.7, cy: 19, w: 33, rot: 0 },
  'headband-yellow': { cx: 61.7, cy: 19, w: 33, rot: 0 },
  headphones: { cx: 61.7, cy: 10.8, w: 62, rot: 0, sy: 0.5 },
  'hair-bow': { cx: 80, cy: 17, w: 16, rot: 18 },
  'flower-clip': { cx: 79, cy: 22, w: 14, rot: 0 },
  'purple-shirt': { cx: 60.8, cy: 56.5, w: 49, rot: 0, sy: 0.85 },
  'soccer-ball': { cx: 33, cy: 76, w: 21, rot: 0 },
  basketball: { cx: 33, cy: 76, w: 21, rot: 0 },
  'tennis-racket': { cx: 96.4, cy: 62.4, w: 32, rot: 5 },
  ukulele: { cx: 52, cy: 70, w: 40, rot: -35 },
  microphone: { cx: 86, cy: 67, w: 15, rot: 20 },
  skateboard: { cx: 61, cy: 95.5, w: 74, rot: 28 },
  // second icon sheet
  backpack: { cx: 61.5, cy: 55, w: 60, rot: 0 },
  cape: { cx: 61.5, cy: 60, w: 78, rot: 0 },
  scarf: { cx: 61.5, cy: 54.5, w: 31, rot: 0 },
  'bow-tie': { cx: 61.5, cy: 46, w: 17, rot: 0 },
  beanie: { cx: 61.7, cy: 9.2, w: 44, rot: 0 },
  'top-hat': { cx: 61.5, cy: 5.5, w: 38, rot: 0 },
  'astro-helmet': { cx: 61.7, cy: 24, w: 66, rot: 0 },
  'water-bottle': { cx: 35.5, cy: 67.5, w: 11.5, rot: 0 },
  'magic-wand': { cx: 97, cy: 63.5, w: 22, rot: 18 },
  violin: { cx: 36, cy: 68, w: 26, rot: 8 },
  drum: { cx: 60, cy: 73.5, w: 40, rot: 0 },
  camera: { cx: 38, cy: 68.5, w: 24, rot: 0 },
  wristbands: { cx: 36.2, cy: 64.4, w: 10.5, rot: 22, also: [{ cx: 85.2, cy: 63.9, w: 10.5, rot: -22, flip: true }] },
  socks: { cx: 32.5, cy: 94, w: 18, rot: 0, also: [{ cx: 87.8, cy: 94, w: 18, rot: 0, flip: true }] },
  sneakers: { cx: 32.2, cy: 95.8, w: 23.5, rot: 0, also: [{ cx: 88.2, cy: 95.8, w: 23.5, rot: 0, flip: true }] },
  'roller-skates': { cx: 32.5, cy: 94.5, w: 22, rot: 0, also: [{ cx: 87.8, cy: 94.5, w: 22, rot: 0, flip: true }] },
};

const TOTAL_W = 100 + STAGE_PAD.left + STAGE_PAD.right;
const TOTAL_H = 100 + STAGE_PAD.top + STAGE_PAD.bottom;

/** Aspect ratio (width / height) of the whole stage box. */
export const STAGE_ASPECT = (BASE_ASPECT.width * TOTAL_W) / (BASE_ASPECT.height * TOTAL_H);

/** Where the base fox image sits inside the stage, as CSS percentages of the stage. */
export function baseBoxStyle() {
  return {
    left: `${(STAGE_PAD.left / TOTAL_W) * 100}%`,
    top: `${(STAGE_PAD.top / TOTAL_H) * 100}%`,
    width: `${(100 / TOTAL_W) * 100}%`,
    height: `${(100 / TOTAL_H) * 100}%`,
  };
}

/** CSS (all percentages of the stage) for one accessory. The image keeps its own aspect ratio via `height: auto`. */
export function placementStyle(p: Omit<Placement, 'also'>) {
  return {
    left: `${((STAGE_PAD.left + p.cx) / TOTAL_W) * 100}%`,
    top: `${((STAGE_PAD.top + p.cy) / TOTAL_H) * 100}%`,
    width: `${(p.w / TOTAL_W) * 100}%`,
    transform: `translate(-50%, -50%) rotate(${p.rot}deg) scale(${p.flip ? -1 : 1}, ${p.sy ?? 1})`,
  };
}
