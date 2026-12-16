/** How much of cell `index` (column by column, top to bottom) is shaded, from 0 to 1. */
export function cellFill(index: number, shaded: number, of: 10 | 100 | 1000): number {
  if (of === 10) return Math.floor(index / 10) < shaded ? 1 : 0;
  if (of === 100) return index < shaded ? 1 : 0;
  const full = Math.floor(shaded / 10);
  if (index < full) return 1;
  return index === full ? (shaded % 10) / 10 : 0;
}
