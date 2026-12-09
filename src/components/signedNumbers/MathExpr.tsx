import { Fragment, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { localizeMathOps } from '../../i18n/mathOps';
import { MathText } from '../MathText';
import { FractionNotation } from '../FractionNotation';
import './MathExpr.css';

/** `3/4` inside a longer expression becomes a stacked fraction; everything else stays text. */
const FRACTION = /(\d+)\/(\d+)/g;
/** An exponent after `^`: whole digits, or a box standing for the unknown. */
const EXPONENT = /^\^([0-9]+|□)/;
/** `√16` or `√2.25`: a root of a single number (the bar covers just that number). */
const ROOT_OF_NUMBER = /^√(\d+(?:[.,]\d+)?)/;

interface MathExprProps {
  children: string;
  className?: string;
  size?: 'sm' | 'md' | 'lg';
}

/** The index of the `)` that closes the `(` at `open`, or -1. */
function closingBracket(text: string, open: number): number {
  let depth = 0;
  for (let at = open; at < text.length; at += 1) {
    if (text[at] === '(') depth += 1;
    else if (text[at] === ')') {
      depth -= 1;
      if (depth === 0) return at;
    }
  }
  return -1;
}

function withFractions(text: string, size: MathExprProps['size'], keyBase: string): ReactNode[] {
  const parts: ReactNode[] = [];
  let last = 0;
  for (const match of text.matchAll(FRACTION)) {
    const start = match.index ?? 0;
    if (start > last) parts.push(text.slice(last, start));
    parts.push(<FractionNotation key={`${keyBase}-f${start}`} numerator={Number(match[1])} denominator={Number(match[2])} size={size === 'lg' ? 'md' : 'sm'} />);
    last = start + match[0].length;
  }
  if (last < text.length) parts.push(text.slice(last));
  return parts;
}

/**
 * Renders the text of an expression: stacked fractions, raised exponents
 * (`(−2)^2`, `2^□`) and a radical sign with a bar over its whole radicand
 * (`√(9 + 16)`). Plain text elsewhere.
 */
function renderMath(text: string, size: MathExprProps['size'], keyBase = 'm'): ReactNode[] {
  const out: ReactNode[] = [];
  let buffer = '';
  const flush = (at: number) => {
    if (buffer) out.push(<Fragment key={`${keyBase}-t${at}`}>{withFractions(buffer, size, `${keyBase}-${at}`)}</Fragment>);
    buffer = '';
  };
  let at = 0;
  while (at < text.length) {
    const rest = text.slice(at);
    const exponent = EXPONENT.exec(rest);
    if (exponent) {
      flush(at);
      out.push(
        <sup key={`${keyBase}-e${at}`} className="math-exp">
          {exponent[1]}
        </sup>,
      );
      at += exponent[0].length;
      continue;
    }
    if (text[at] === '√') {
      const single = ROOT_OF_NUMBER.exec(rest);
      const close = text[at + 1] === '(' ? closingBracket(text, at + 1) : -1;
      if (close > 0 || single) {
        flush(at);
        const inner = close > 0 ? text.slice(at + 2, close) : single![1];
        out.push(
          <span key={`${keyBase}-r${at}`} className="math-root">
            <span className="math-root-sign" aria-hidden="true">
              √
            </span>
            <span className="math-root-bar">{renderMath(inner, size, `${keyBase}-r${at}`)}</span>
          </span>,
        );
        at = close > 0 ? close + 1 : at + single![0].length;
        continue;
      }
    }
    buffer += text[at];
    at += 1;
  }
  flush(at);
  return out;
}

/**
 * Math notation that is always left-to-right (even on the Hebrew page), with
 * fractions written the way they are on paper. `|-1/2|` keeps its bars, its
 * minus and its stacked half in the right order.
 */
export function MathExpr({ children, className, size = 'md' }: MathExprProps) {
  const { i18n } = useTranslation();
  return (
    <MathText className={`math-expr${className ? ` ${className}` : ''}`}>{renderMath(localizeMathOps(children, i18n.language), size)}</MathText>
  );
}
