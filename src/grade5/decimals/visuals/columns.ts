/** Column layout helpers for the vertical calculation (pure, shared by the picture and the engine). */

export function splitDecimal(text: string): { whole: string; fraction: string } {
  const [whole, fraction = ''] = text.split('.');
  return { whole, fraction };
}

/** How many whole and fraction columns a calculation needs so that the decimal points line up. */
export function columnsOf(top: string, bottom: string, result: string | null): { wholeLen: number; fractionLen: number } {
  const parts = [top, bottom, ...(result ? [result] : [])].map(splitDecimal);
  return { wholeLen: Math.max(...parts.map((p) => p.whole.length)), fractionLen: Math.max(...parts.map((p) => p.fraction.length)) };
}
