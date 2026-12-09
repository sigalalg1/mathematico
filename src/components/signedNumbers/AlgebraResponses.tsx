/**
 * Answer control and drawings for the algebra units: a typed expression (with
 * a preview of how it was read), growing dot patterns and a split rectangle.
 */
import { useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { MathExpr } from './MathExpr';
import { localizeMathOps } from '../../i18n/mathOps';
import { parseAlgebra } from '../../signedNumbers/algebra/algParse';
import { algText } from '../../signedNumbers/algebra/algPrint';
import type { AlgFigure, ResponseSpec } from '../../signedNumbers/question';
import './AlgebraResponses.css';

type Spec = Extract<ResponseSpec, { type: 'algExpr' }>;

const stateClass = (answered: boolean, right: boolean) => (answered ? (right ? ' is-correct' : ' is-wrong') : '');
const LRI = '⁦';
const PDI = '⁩';

export function AlgExprResponse({
  spec,
  answered,
  right,
  locked,
  submit,
}: {
  spec: Spec;
  answered: boolean;
  right: boolean;
  locked: boolean;
  submit: (answer: string) => void;
}) {
  const { t, i18n } = useTranslation();
  const [text, setText] = useState('');
  const [attempted, setAttempted] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const parsed = useMemo(() => (text.trim() === '' ? null : parseAlgebra(text, spec.vars)), [text, spec.vars]);
  const preview = parsed?.ok ? algText(parsed.node) : null;
  const problem = parsed && !parsed.ok ? parsed : null;
  const insert = (key: string) => {
    setText((current) => `${current}${key}`);
    setAttempted(false);
    input.current?.focus();
  };
  const send = () => {
    if (locked || !parsed) return;
    if (!parsed.ok) {
      setAttempted(true);
      return;
    }
    submit(text.trim());
  };
  const keys = [...spec.vars, '+', '−', '×', '(', ')', '²'];
  const letter = spec.vars[0];
  return (
    <>
      <p className="sn-hint">{t('algebraUnit.common.typeHint', { vars: `${LRI}${spec.vars.join(', ')}${PDI}`, ex1: `${LRI}2${letter} + 3${PDI}`, ex2: `${LRI}3(${letter} + 2)${PDI}` })}</p>
      <div className={`sn-expr${stateClass(answered, right)}`}>
        <input
          ref={input}
          className="sn-expr-input"
          data-testid="sn-alg"
          type="text"
          inputMode="text"
          dir="ltr"
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="off"
          spellCheck={false}
          value={text}
          disabled={locked}
          aria-label={t('algebraUnit.common.inputLabel')}
          placeholder={`2${letter} + 3`}
          onChange={(event) => {
            setText(event.target.value);
            setAttempted(false);
          }}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault();
              send();
            }
          }}
        />
        <div className="sn-expr-keys" dir="ltr" role="group" aria-label={t('algebraUnit.common.keys')}>
          {keys.map((key) => (
            <button key={key} type="button" className="sn-entry-key" disabled={locked} onClick={() => insert(localizeMathOps(key, i18n.language))} data-testid={`sn-alg-key-${key}`}>
              {localizeMathOps(key, i18n.language)}
            </button>
          ))}
          <button
            type="button"
            className="sn-entry-key"
            disabled={locked || text === ''}
            onClick={() => setText((current) => current.slice(0, -1))}
            aria-label={t('algebraUnit.common.backspace')}
          >
            ⌫
          </button>
        </div>
        {preview !== null && (
          <p className="alg-preview" data-testid="sn-alg-preview">
            {t('algebraUnit.common.readAs')} <MathExpr size="md">{preview}</MathExpr>
          </p>
        )}
        {attempted && problem && (
          <p className="alg-problem" role="alert" data-testid="sn-alg-problem">
            {t(`algebraUnit.fb.${problem.problem}`, { letter: `${LRI}${problem.detail ?? ''}${PDI}`, allowed: `${LRI}${spec.vars.join(', ')}${PDI}`, max: 2 })}
          </p>
        )}
      </div>
      <button type="button" className="sn-check" data-testid="sn-check" disabled={text.trim() === '' || locked} onClick={send}>
        {t('signedFoundation.common.check')}
      </button>
    </>
  );
}

// --- drawings ------------------------------------------------------------------------------------------------------------------

const STEP = 16;

function DotStage({ cells, label }: { cells: [number, number, 'fixed' | 'grow'][]; label: string }) {
  const cols = Math.max(...cells.map(([col]) => col)) + 1;
  const rows = Math.max(...cells.map(([, row]) => row)) + 1;
  return (
    <figure className="alg-stage" data-testid="alg-stage" data-dots={cells.length}>
      <svg
        viewBox={`0 0 ${cols * STEP} ${rows * STEP}`}
        style={{ width: `${cols * 1.15}rem`, maxWidth: '100%' }}
        role="img"
        aria-label={`${label}: ${cells.length}`}
        direction="ltr"
      >
        {cells.map(([col, row, part]) => (
          <circle key={`${col}-${row}`} cx={col * STEP + STEP / 2} cy={row * STEP + STEP / 2} r={STEP * 0.36} className={`alg-dot alg-dot-${part}`} />
        ))}
      </svg>
      <figcaption>{label}</figcaption>
    </figure>
  );
}

export function AlgFigureView({ figure }: { figure: AlgFigure }) {
  const { t, i18n } = useTranslation();
  if (figure.kind === 'dots') {
    return (
      <div className="alg-figure" data-testid="alg-figure">
        <div className="alg-stages">
          {figure.stages.map((stage, index) => (
            <DotStage key={index} cells={stage.cells} label={t('algebraUnit.common.stage', { n: figure.first + index })} />
          ))}
        </div>
        <p className="alg-legend">
          <span className="alg-key alg-dot-grow" aria-hidden="true" /> {t('algebraUnit.common.legendGrow')} <span className="alg-key alg-dot-fixed" aria-hidden="true" /> {t('algebraUnit.common.legendFixed')}
        </p>
      </div>
    );
  }
  const total = figure.parts.reduce((sum, part) => sum + part.width, 0);
  const width = 260;
  const starts = figure.parts.reduce<number[]>((list, _part, index) => [...list, index === 0 ? 28 : list[index - 1] + (figure.parts[index - 1].width / total) * width], []);
  return (
    <div className="alg-figure" data-testid="alg-rect">
      <svg viewBox="0 0 300 120" className="alg-rect" role="img" aria-label={t('algebraUnit.common.rectLabel')} direction="ltr">
        <text x="14" y="62" textAnchor="middle" className="alg-rect-label">
          {figure.height}
        </text>
        {figure.parts.map((part, index) => {
          const w = (part.width / total) * width;
          const x = starts[index];
          return (
            <g key={index}>
              <rect x={x} y={10} width={w} height={90} className={`alg-rect-part alg-rect-part-${index % 2}`} />
              <text x={x + w / 2} y={113} textAnchor="middle" className="alg-rect-label">
                {part.label}
              </text>
              <text x={x + w / 2} y={60} textAnchor="middle" className="alg-rect-area">
                {index === 0 ? `${figure.height}${part.label}` : localizeMathOps(`${figure.height} × ${part.label}`, i18n.language)}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
