import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { MathExpr } from './MathExpr';
import { isHebrew, localizeMathOps } from '../../i18n/mathOps';
import {
  MINUS,
  getAt,
  childPosition,
  display,
  numberText,
  operationPaths,
  pathKey,
  type Node,
  type Path,
  type Position,
} from '../../signedNumbers/exprTree';
import './ExprView.css';

export interface ExprViewProps {
  node: Node;
  /** Operations become buttons the student can tap. */
  onPick?: (path: Path) => void;
  /** A number (or a minus that belongs to a number) was tapped instead of an operation. */
  onNonOperation?: (path: Path) => void;
  /** Subexpression being worked on: shaded, with its operands. */
  selected?: Path | null;
  /** Operation(s) to point at (a hint, or the answer once revealed). */
  highlight?: Path[];
  /** The operation the student tapped that was not allowed yet. */
  wrong?: Path | null;
  disabled?: boolean;
  size?: 'md' | 'lg';
  testId?: string;
}

/** Is the node at `path` the very first thing of the expression (or of a bracket at its start)? */
function startsExpression(root: Node, path: Path): boolean {
  let current: Node = root;
  for (const index of path) {
    if (index !== 0 || (current.kind !== 'bin' && current.kind !== 'group')) return false;
    const next = getAt(current, [0]);
    if (!next) return false;
    current = next;
  }
  return true;
}

const samePath =(a: Path | null | undefined, b: Path): boolean => !!a && a.length === b.length && a.every((value, index) => value === b[index]);
const isPrefix = (prefix: Path | null | undefined, path: Path): boolean => !!prefix && prefix.length <= path.length && prefix.every((value, index) => value === path[index]);

/**
 * An expression tree as maths: real fraction bars, brackets, negative numbers
 * bracketed where they sit next to an operator. Always left-to-right, even on
 * a Hebrew page. With `onPick`, each operation (binary operator, fraction bar,
 * a minus in front of a bracket) is a button; a minus that belongs to a
 * number is never a button, which is the whole point of the unary/binary
 * distinction.
 */
export function ExprView(props: ExprViewProps) {
  const { node, size = 'md', testId } = props;
  const { t, i18n } = useTranslation();
  const hebrew = isHebrew(i18n.language);
  const order = operationPaths(node).map(pathKey);

  function renderNode(current: Node, path: Path, position: Position): ReactNode {
    const marked = isPrefix(props.selected, path);
    const classes = ['ev-node'];
    // A bracket stays in one piece: wrapping may only happen between the operands outside it.
    if (current.kind === 'group' || current.kind === 'abs' || current.kind === 'pow' || current.kind === 'sqrt') classes.push('ev-keep');
    if (marked) classes.push('is-selected');
    if (props.highlight?.some((candidate) => samePath(candidate, path))) classes.push('is-highlight');
    if (samePath(props.wrong, path)) classes.push('is-wrong');
    const body = renderBody(current, path, position);
    return (
      <span key={pathKey(path)} className={classes.join(' ')} data-path={pathKey(path)}>
        {body}
      </span>
    );
  }

  function operator(path: Path, rawGlyph: string, kind: 'binary' | 'bar' | 'opposite' | 'power' | 'root'): ReactNode {
    const key = pathKey(path);
    const glyph = kind === 'binary' ? localizeMathOps(rawGlyph, i18n.language) : rawGlyph;
    if (!props.onPick) {
      return (
        <span className={`ev-op ev-op-${kind}`} aria-hidden="true">
          {glyph}
        </span>
      );
    }
    const label =
      kind === 'power'
        ? t('signedFoundation.powers.solver.opLabelPower', { exp: glyph })
        : kind === 'root'
          ? t('signedFoundation.powers.solver.opLabelRoot')
          : t('signedFoundation.precedence.solver.opLabel', { op: glyph, position: order.indexOf(key) + 1 });
    return (
      <button
        type="button"
        className={`ev-op ev-op-${kind} is-button`}
        data-testid={`ev-op-${key}`}
        disabled={props.disabled}
        aria-label={label}
        onClick={() => props.onPick?.(path)}
      >
        {glyph}
      </button>
    );
  }

  function renderBody(current: Node, path: Path, position: Position): ReactNode {
    switch (current.kind) {
      case 'num': {
        // The textbook leaves the brackets off the first factor: `-4 · 3`, not `(-4) · 3`.
        const bare = hebrew && position === 'leftMulDiv' && startsExpression(node, path);
        return (
          <span className="ev-num" onClick={() => props.onNonOperation?.(path)}>
            <MathExpr size={size}>{display(numberText(current, bare ? 'root' : position))}</MathExpr>
          </span>
        );
      }
      case 'var':
        return <span className="ev-num">{current.name}</span>;
      case 'neg':
        return (
          <>
            {operator(path, MINUS, 'opposite')}
            {renderNode(current.arg, [...path, 0], 'negArg')}
          </>
        );
      case 'abs':
        return (
          <>
            <span className="ev-paren">|</span>
            {renderNode(current.arg, [...path, 0], 'inside')}
            <span className="ev-paren">|</span>
          </>
        );
      case 'group': {
        const [open, close] = current.bracket === 'square' ? ['[', ']'] : ['(', ')'];
        return (
          <>
            <span className="ev-paren">{open}</span>
            {renderNode(current.arg, [...path, 0], 'inside')}
            <span className="ev-paren">{close}</span>
          </>
        );
      }
      case 'bin':
        return (
          <>
            {renderNode(current.left, [...path, 0], childPosition(current, 0))}
            {operator(path, current.op === '-' ? MINUS : current.op, 'binary')}
            {renderNode(current.right, [...path, 1], childPosition(current, 1))}
          </>
        );
      case 'pow':
        return (
          <span className="ev-pow">
            {renderNode(current.base, [...path, 0], 'powBase')}
            {operator(path, String(current.exp), 'power')}
          </span>
        );
      case 'sqrt':
        return (
          <span className="ev-root">
            {operator(path, '√', 'root')}
            <span className="ev-radicand">{renderNode(current.arg, [...path, 0], 'inside')}</span>
          </span>
        );
      case 'frac':
        return (
          <span className="ev-frac">
            <span className="ev-frac-part">{renderNode(current.num, [...path, 0], 'inside')}</span>
            {operator(path, '', 'bar')}
            <span className="ev-frac-part">{renderNode(current.den, [...path, 1], 'inside')}</span>
          </span>
        );
    }
  }

  return (
    <span className={`ev ev-${size}`} dir="ltr" data-testid={testId ?? 'expr-view'}>
      {renderNode(node, [], 'root')}
    </span>
  );
}
