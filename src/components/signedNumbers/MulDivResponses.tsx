/**
 * Answer controls for the multiplication, division, four-operation and
 * order-of-operations units: tap an operation, evaluate step by step, give
 * numbers for an open task, type an expression.
 */
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ExprView } from './ExprView';
import { NumberEntry } from './NumberEntry';
import { StepSolver } from './StepSolver';
import { MathExpr } from './MathExpr';
import { localizeMathOps } from '../../i18n/mathOps';
import { parseRational } from '../../signedNumbers/rational';
import { parsePathKey, pathKey, display, type Path } from '../../signedNumbers/exprTree';
import { readyPaths } from '../../signedNumbers/exprSolver';
import type { ResponseSpec } from '../../signedNumbers/question';
import type { OperationResponseProps } from './OperationResponses';
import './MulDivResponses.css';

type Props<T extends ResponseSpec['type']> = OperationResponseProps & { spec: Extract<ResponseSpec, { type: T }> };

const stateClass = (answered: boolean, right: boolean) => (answered ? (right ? ' is-correct' : ' is-wrong') : '');

function Check({ disabled, onClick }: { disabled: boolean; onClick: () => void }) {
  const { t } = useTranslation();
  return (
    <button type="button" className="sn-check" data-testid="sn-check" disabled={disabled} onClick={onClick}>
      {t('signedFoundation.common.check')}
    </button>
  );
}

// --- tap the operation that comes next ---------------------------------------------------------------------

export function PickOpResponse({ spec, answered, right, locked, lastValue, submit }: Props<'pickOp'>) {
  const { t } = useTranslation();
  const wrong: Path | null = answered && !right && lastValue ? parsePathKey(lastValue) : null;
  return (
    <>
      <p className="sn-hint">{t('signedFoundation.precedence.solver.pickHint')}</p>
      <div className={`sn-pickop${stateClass(answered, right)}`} data-testid="sn-pickop">
        <ExprView
          node={spec.tree}
          size="lg"
          onPick={locked ? undefined : (path) => submit(pathKey(path))}
          highlight={answered ? readyPaths(spec.tree) : undefined}
          wrong={wrong}
          disabled={locked}
        />
      </div>
    </>
  );
}

// --- evaluate: step by step or just the answer -------------------------------------------------------------------

export function SolveResponse({ spec, right, locked, submit }: Props<'solve'>) {
  return (
    <StepSolver
      // The solver restarts when the expression changes (a new question mounts a new component anyway).
      tree={spec.tree}
      style={spec.style}
      guided={spec.guided}
      locked={locked || right}
      onFinish={submit}
    />
  );
}

// --- open task: numbers that satisfy conditions ---------------------------------------------------------------------

export function OpenResponse({ spec, answered, right, locked, submit }: Props<'open'>) {
  const { t } = useTranslation();
  const [values, setValues] = useState<string[]>(() => spec.vars.map(() => ''));
  const parsed = values.map((value) => parseRational(value));
  const complete = parsed.every((value) => value !== null);
  const send = () => complete && !locked && submit(JSON.stringify(values.map((value) => value.trim())));
  return (
    <>
      <p className="sn-hint">{t('signedFoundation.signedMulDiv.open.hint')}</p>
      <div className={`sn-open${stateClass(answered, right)}`} data-testid="sn-open">
        {spec.vars.map((name, index) => (
          <label key={name} className="sn-open-field">
            <span className="sn-open-name">{name} =</span>
            <NumberEntry
              value={values[index]}
              onChange={(next) => setValues((current) => current.map((value, at) => (at === index ? next : value)))}
              onSubmit={send}
              disabled={locked}
              label={t('signedFoundation.signedMulDiv.open.fieldLabel', { name })}
              testId={`sn-open-${name}`}
            />
          </label>
        ))}
      </div>
      <Check disabled={!complete || locked} onClick={send} />
    </>
  );
}

// --- type an expression ---------------------------------------------------------------------------------------------------

const KEYS = ['+', '−', '×', '÷', '(', ')'];

export function TypedExprResponse({ spec, answered, right, locked, submit }: Props<'typedExpr'>) {
  const { t, i18n } = useTranslation();
  const [text, setText] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const insert = (key: string) => {
    setText((current) => `${current}${key}`);
    input.current?.focus();
  };
  const send = () => text.trim() !== '' && !locked && submit(text.trim());
  return (
    <>
      <p className="sn-hint">{t('signedFoundation.precedence.construct.hint', { ops: spec.ops.length })}</p>
      <div className={`sn-expr${stateClass(answered, right)}`}>
        <input
          ref={input}
          className="sn-expr-input"
          data-testid="sn-expr"
          type="text"
          inputMode="text"
          dir="ltr"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          value={text}
          disabled={locked}
          aria-label={t('signedFoundation.precedence.construct.label')}
          placeholder={localizeMathOps('(8 − 3) × 2', i18n.language)}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault();
              send();
            }
          }}
        />
        <div className="sn-expr-keys" role="group" aria-label={t('signedFoundation.precedence.construct.keys')}>
          {KEYS.map((key) => (
            <button key={key} type="button" className="sn-entry-key" disabled={locked} onClick={() => insert(localizeMathOps(key, i18n.language))} data-testid={`sn-expr-key-${key}`}>
              {localizeMathOps(key, i18n.language)}
            </button>
          ))}
          <button type="button" className="sn-entry-key" disabled={locked || text === ''} onClick={() => setText((current) => current.slice(0, -1))} aria-label={t('signedFoundation.precedence.construct.backspace')}>
            ⌫
          </button>
        </div>
      </div>
      <p className="sn-hint">
        {t('signedFoundation.precedence.construct.numbers')} <MathExpr>{display(spec.numbers.map((value) => (value.n < 0 ? `(${value.n}${value.d === 1 ? '' : `/${value.d}`})` : `${value.n}${value.d === 1 ? '' : `/${value.d}`}`)).join('  '))}</MathExpr>
      </p>
      <Check disabled={text.trim() === '' || locked} onClick={send} />
    </>
  );
}
