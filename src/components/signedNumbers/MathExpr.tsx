import { Fragment } from 'react';
import { MathText } from '../MathText';
import { FractionNotation } from '../FractionNotation';

/** `3/4` inside a longer expression becomes a stacked fraction; everything else stays text. */
const FRACTION = /(\d+)\/(\d+)/g;

interface MathExprProps {
  children: string;
  className?: string;
  size?: 'sm' | 'md' | 'lg';
}

/**
 * Math notation that is always left-to-right (even on the Hebrew page), with
 * fractions written the way they are on paper. `|-1/2|` keeps its bars, its
 * minus and its stacked half in the right order.
 */
export function MathExpr({ children, className, size = 'md' }: MathExprProps) {
  const parts: Array<{ text: string } | { numerator: number; denominator: number }> = [];
  let last = 0;
  for (const match of children.matchAll(FRACTION)) {
    const start = match.index ?? 0;
    if (start > last) parts.push({ text: children.slice(last, start) });
    parts.push({ numerator: Number(match[1]), denominator: Number(match[2]) });
    last = start + match[0].length;
  }
  if (last < children.length) parts.push({ text: children.slice(last) });

  return (
    <MathText className={`math-expr${className ? ` ${className}` : ''}`}>
      {parts.map((part, index) => (
        <Fragment key={index}>
          {'text' in part ? (
            part.text
          ) : (
            <FractionNotation numerator={part.numerator} denominator={part.denominator} size={size === 'lg' ? 'md' : 'sm'} />
          )}
        </Fragment>
      ))}
    </MathText>
  );
}
