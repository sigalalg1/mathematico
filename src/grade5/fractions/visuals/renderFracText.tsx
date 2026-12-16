import type { ReactNode } from 'react';
import { splitToken } from '../frac';
import { Stacked } from './Stacked';

/** A fraction or mixed number, or a `?` standing alone (a question mark closing a sentence is not a blank). */
const TOKEN = /((?:\d+_)?[\d?]+\/[\d?]+)|((?<!\S)\?(?!\S))/g;

/**
 * Turns the engines' plain text into display nodes: `3/4` and `2_3/4` become stacked fractions, a lone `?` an empty
 * box; everything else stays text. Fractions are never shown with a slash.
 */
export function renderFracText(text: string, size: 'sm' | 'md' | 'lg' = 'md'): ReactNode[] {
  const nodes: ReactNode[] = [];
  let last = 0;
  let key = 0;
  for (const match of text.matchAll(TOKEN)) {
    const at = match.index ?? 0;
    if (at > last) nodes.push(text.slice(last, at));
    if (match[1]) {
      const parts = /^(?:(\d+)_)?([\d?]+)\/([\d?]+)$/.exec(match[1])!;
      const split = splitToken(match[1]);
      nodes.push(<Stacked key={key} whole={parts[1] === undefined ? null : Number(parts[1])} n={split ? split.n : parts[2]} d={split ? split.d : parts[3]} size={size} />);
    } else {
      nodes.push(<span key={key} className="g5-blank" aria-label="?" role="img" />);
    }
    key += 1;
    last = at + match[0].length;
  }
  if (last < text.length) nodes.push(text.slice(last));
  return nodes;
}
