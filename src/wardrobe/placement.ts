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
}

/** Stacking order of the slots (higher is in front). The skateboard goes under the fox, the held prop in front of it. */
export const SLOT_Z: Record<string, number> = { feet: 5, body: 20, face: 30, head: 40, clip: 45, hand: 50 };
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
export function placementStyle(p: Placement) {
  return {
    left: `${((STAGE_PAD.left + p.cx) / TOTAL_W) * 100}%`,
    top: `${((STAGE_PAD.top + p.cy) / TOTAL_H) * 100}%`,
    width: `${(p.w / TOTAL_W) * 100}%`,
    transform: `translate(-50%, -50%) rotate(${p.rot}deg) scale(1, ${p.sy ?? 1})`,
  };
}
