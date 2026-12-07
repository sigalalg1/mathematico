/**
 * Prints an algebra tree the way a textbook writes it (`2x + 3`, `3(x + 2)`,
 * `x^2`, `5 − x`), or — with an environment — the way it looks right after
 * substitution: every occurrence of a substituted variable is marked, shown
 * in brackets when negative, and every product is written with `×` so that
 * `2(−3)` can never be misread as the number 2 next to a bracket.
 */
import { formatRational, type NumberStyle, type Rational } from '../rational';
import { MINUS, display, type Node } from '../exprTree';

export interface Seg {
  text: string;
  /** A substituted value: highlighted by the view. */
  hl?: boolean;
}

export interface PrintOptions {
  /** Variables to replace by numbers (each occurrence is marked). */
  env?: Record<string, Rational>;
  /** Write every product with ×. Implied for a substituted expression. */
  explicit?: boolean;
  style?: NumberStyle;
}

type Ctx = 'root' | 'addLeft' | 'addRight' | 'mulLeft' | 'mulRight' | 'divRight' | 'powBase' | 'negArg' | 'inside';

const PREC: Record<string, number> = { '+': 1, '-': 1, '×': 2, '÷': 2 };

const raw = (text: string): Seg => ({ text });

/** The first thing the node prints, to decide whether a product can be written without a sign. */
function leftmost(node: Node, env: Record<string, Rational>): Node {
  if (node.kind === 'bin' && node.op === '×') return leftmost(node.left, env);
  if (node.kind === 'pow') return leftmost(node.base, env);
  return node;
}

const isSubstituted = (node: Node, env: Record<string, Rational>): boolean => node.kind === 'var' && node.name in env;

const startsWithLetterOrBracket = (node: Node, env: Record<string, Rational>): boolean => {
  const first = leftmost(node, env);
  return (first.kind === 'var' && !isSubstituted(first, env)) || first.kind === 'group';
};

export function algSegments(node: Node, options: PrintOptions = {}): Seg[] {
  const env = options.env ?? {};
  const substituting = Object.keys(env).length > 0;
  const explicit = options.explicit ?? substituting;
  const style = options.style ?? 'auto';

  const valueText = (value: Rational, nodeStyle: NumberStyle | undefined, ctx: Ctx, always: boolean): string => {
    const text = display(formatRational(value, nodeStyle ?? style));
    const compound = value.d !== 1 && (ctx === 'mulLeft' || ctx === 'mulRight' || ctx === 'divRight' || ctx === 'powBase' || ctx === 'negArg');
    const negative = value.n < 0 && (always || ctx === 'addRight' || ctx === 'mulLeft' || ctx === 'mulRight' || ctx === 'divRight' || ctx === 'powBase' || ctx === 'negArg');
    return negative || compound ? `(${text})` : text;
  };

  const wrap = (segs: Seg[]): Seg[] => [raw('('), ...segs, raw(')')];

  const visit = (current: Node, ctx: Ctx): Seg[] => {
    switch (current.kind) {
      case 'num':
        return [raw(valueText(current.value, current.style, ctx, false))];
      case 'var': {
        const value = env[current.name];
        return value ? [{ text: valueText(value, undefined, ctx, true), hl: true }] : [raw(current.name)];
      }
      case 'neg': {
        const inner = current.arg.kind === 'bin' ? wrap(visit(current.arg, 'inside')) : visit(current.arg, 'negArg');
        return [raw(MINUS), ...inner];
      }
      case 'group':
        return wrap(visit(current.arg, 'inside'));
      case 'abs':
      case 'sqrt':
      case 'frac':
        return [raw('?')];
      case 'pow': {
        const base = current.base;
        const simple = base.kind === 'var' ? !isSubstituted(base, env) : base.kind === 'group';
        const baseSegs = simple ? visit(base, 'inside') : base.kind === 'num' || isSubstituted(base, env) ? visit(base, 'powBase') : wrap(visit(base, 'inside'));
        return [...baseSegs, raw(`^${current.exp}`)];
      }
      case 'bin': {
        const parentPrec = PREC[current.op];
        const childNeedsBrackets = (child: Node, side: 'left' | 'right'): boolean => {
          if (child.kind !== 'bin') return false;
          const childPrec = PREC[child.op];
          if (childPrec < parentPrec) return true;
          return childPrec === parentPrec && side === 'right' && (current.op === '-' || current.op === '÷');
        };
        const leftCtx: Ctx = current.op === '+' || current.op === '-' ? 'addLeft' : 'mulLeft';
        const rightCtx: Ctx = current.op === '+' || current.op === '-' ? 'addRight' : current.op === '÷' ? 'divRight' : 'mulRight';
        const side = (child: Node, ctx: Ctx, which: 'left' | 'right'): Seg[] => (childNeedsBrackets(child, which) ? wrap(visit(child, 'inside')) : visit(child, ctx));
        const sameLetters = current.left.kind === 'var' && current.right.kind === 'var' && current.left.name === current.right.name;
        const implicit = current.op === '×' && !explicit && startsWithLetterOrBracket(current.right, env) && current.left.kind !== 'neg' && !sameLetters;
        let segs: Seg[];
        if (implicit) {
          // `−2x`: a negative number leading a product reads naturally only at the start of a term.
          const left = current.left.kind === 'num' && current.left.value.n < 0 ? [raw(display(formatRational(current.left.value, current.left.style ?? style)))] : side(current.left, leftCtx, 'left');
          segs = [...left, ...side(current.right, rightCtx, 'right')];
          const leadsNegative = current.left.kind === 'num' && current.left.value.n < 0;
          if (leadsNegative && ctx !== 'root' && ctx !== 'addLeft' && ctx !== 'inside') return wrap(segs);
          return segs;
        }
        const glyph = current.op === '-' ? MINUS : current.op;
        segs = [...side(current.left, leftCtx, 'left'), raw(` ${glyph} `), ...side(current.right, rightCtx, 'right')];
        return segs;
      }
    }
  };

  return visit(node, 'root');
}

export const algText = (node: Node, options: PrintOptions = {}): string => algSegments(node, options).map((seg) => seg.text).join('');
