/**
 * Answer controls for the add / subtract / abbreviated-notation units: choose
 * the sign of each term, type an abbreviated expression, build a bracketed
 * form, fill a grid / pyramid / path, and pick tiles from a bank.
 */
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { MathExpr } from './MathExpr';
import { formatRational, parseRational, type Rational } from '../../signedNumbers/rational';
import { parseAbbreviated, type Sign } from '../../signedNumbers/expression';
import {
  blankCellIds,
  encodeBank,
  encodeBuild,
  encodeCells,
  encodeSigns,
  type BuildEntry,
  type ResponseSpec,
  type SignedQuestion,
} from '../../signedNumbers/question';
import './OperationResponses.css';

export interface OperationResponseProps {
  question: SignedQuestion;
  answered: boolean;
  right: boolean;
  locked: boolean;
  lastValue: string | null;
  submit: (answer: string) => void;
}

type Props<T extends ResponseSpec['type']> = OperationResponseProps & { spec: Extract<ResponseSpec, { type: T }> };

const show = (value: Rational, style: Parameters<typeof formatRational>[1]) => formatRational(value, style);
const stateClass = (answered: boolean, right: boolean) => (answered ? (right ? ' is-correct' : ' is-wrong') : '');

function Check({ disabled, onClick }: { disabled: boolean; onClick: () => void }) {
  const { t } = useTranslation();
  return (
    <button type="button" className="sn-check" data-testid="sn-check" disabled={disabled} onClick={onClick}>
      {t('signedFoundation.common.check')}
    </button>
  );
}

const MINUS = '−';
const label = (sign: Sign) => (sign === '-' ? MINUS : '+');

/** A two-way plus / minus switch. */
function SignToggle({
  value,
  onChange,
  disabled,
  ariaLabel,
  testId,
}: {
  value: Sign | null;
  onChange: (next: Sign) => void;
  disabled: boolean;
  ariaLabel: string;
  testId: string;
}) {
  return (
    <span className="op-toggle" role="group" aria-label={ariaLabel}>
      {(['+', '-'] as Sign[]).map((sign) => (
        <button
          key={sign}
          type="button"
          className={`op-toggle-btn${value === sign ? ' is-on' : ''}`}
          data-testid={`${testId}-${sign === '+' ? 'plus' : 'minus'}`}
          aria-pressed={value === sign}
          disabled={disabled}
          onClick={() => onChange(sign)}
        >
          {label(sign)}
        </button>
      ))}
    </span>
  );
}

// --- choose the sign of each term -------------------------------------------------------------

export function SignsResponse({ spec, answered, right, locked, submit }: Props<'signs'>) {
  const { t } = useTranslation();
  const [signs, setSigns] = useState<(Sign | null)[]>(() => spec.slots.map(() => null));
  const complete = signs.every((sign) => sign !== null);
  const send = () => complete && !locked && submit(encodeSigns(signs as Sign[]));
  return (
    <>
      <p className="sn-hint">{t(spec.expected ? 'signedFoundation.common.signs.hintRewrite' : 'signedFoundation.common.signs.hintTarget')}</p>
      <ol className={`op-signs${stateClass(answered, right)}`} data-testid="op-signs">
        {spec.slots.map((slot, index) => (
          <li key={index} className="op-sign-slot">
            <span className="op-sign-shown">
              <MathExpr>{slot.shown}</MathExpr>
            </span>
            <span className="op-sign-arrow" aria-hidden="true">
              →
            </span>
            <SignToggle
              value={signs[index]}
              disabled={locked}
              ariaLabel={t('signedFoundation.common.signs.slotLabel', { position: index + 1 })}
              testId={`op-sign-${index}`}
              onChange={(next) => setSigns((current) => current.map((sign, at) => (at === index ? next : sign)))}
            />
            <span className="op-sign-magnitude">
              <MathExpr>{show(slot.magnitude, spec.style)}</MathExpr>
            </span>
          </li>
        ))}
      </ol>
      <Check disabled={!complete || locked} onClick={send} />
    </>
  );
}

// --- type an abbreviated expression --------------------------------------------------------------

export function ExpressionResponse({ spec, answered, right, locked, submit }: Props<'expression'>) {
  const { t } = useTranslation();
  const [text, setText] = useState('');
  const parsed = parseAbbreviated(text);
  const valid = parsed.ok;
  const send = () => valid && !locked && submit(text.trim());
  const append = (chunk: string) => setText((current) => `${current}${chunk}`);
  return (
    <>
      <div className={`op-expression${stateClass(answered, right)}`}>
        <input
          className="op-expression-input"
          data-testid="op-expression"
          type="text"
          inputMode="text"
          dir="ltr"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          value={text}
          disabled={locked}
          placeholder="?"
          aria-label={t('signedFoundation.common.expression.label')}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault();
              send();
            }
          }}
        />
        <div className="op-expression-keys">
          {['+', MINUS, '/', ' '].map((chunk) => (
            <button
              key={chunk}
              type="button"
              className="op-key"
              disabled={locked}
              aria-label={chunk === ' ' ? t('signedFoundation.common.expression.space') : chunk === '/' ? t('signedFoundation.common.fractionKey') : chunk === '+' ? t('signedFoundation.common.expression.plus') : t('signedFoundation.common.expression.minus')}
              onClick={() => append(chunk)}
            >
              {chunk === ' ' ? '␣' : chunk}
            </button>
          ))}
          <button type="button" className="op-key" disabled={locked || text === ''} aria-label={t('signedFoundation.common.expression.erase')} onClick={() => setText((current) => current.slice(0, -1))}>
            ⌫
          </button>
        </div>
      </div>
      {!parsed.ok && text.trim() !== '' && (
        <p className="op-problem" role="status" data-testid="op-problem">
          {t(`signedFoundation.common.expression.problem.${parsed.problem}`)}
        </p>
      )}
      <p className="sn-hint">{t(spec.order === 'sequence' ? 'signedFoundation.common.expression.hintSequence' : 'signedFoundation.common.expression.hintAnyOrder')}</p>
      <Check disabled={!valid || locked} onClick={send} />
    </>
  );
}

// --- build a bracketed form ------------------------------------------------------------------------

export function BuildResponse({ spec, answered, right, locked, submit }: Props<'build'>) {
  const { t } = useTranslation();
  const [entries, setEntries] = useState<{ op: Sign | null; operand: Sign | null }[]>(() => spec.terms.map(() => ({ op: null, operand: null })));
  const complete = entries.every((entry, index) => entry.operand !== null && (index === 0 || entry.op !== null));
  const send = () => complete && !locked && submit(encodeBuild(entries.map((entry) => [entry.op, entry.operand] as BuildEntry)));
  const update = (index: number, patch: Partial<{ op: Sign; operand: Sign }>) =>
    setEntries((current) => current.map((entry, at) => (at === index ? { ...entry, ...patch } : entry)));
  return (
    <>
      <p className="sn-hint">{t('signedFoundation.common.build.hint')}</p>
      <ol className={`op-build${stateClass(answered, right)}`} data-testid="op-build">
        {spec.terms.map((term, index) => (
          <li key={index} className="op-build-slot">
            <span className="op-build-target">
              <MathExpr>{index === 0 || term.n < 0 ? show(term, spec.style) : `+${show(term, spec.style)}`}</MathExpr>
            </span>
            <span className="op-build-arrow" aria-hidden="true">
              →
            </span>
            {index > 0 && (
              <SignToggle value={entries[index].op} disabled={locked} testId={`op-build-op-${index}`} ariaLabel={t('signedFoundation.common.build.op', { position: index + 1 })} onChange={(next) => update(index, { op: next })} />
            )}
            <span className="op-build-bracket" aria-hidden="true">
              (
            </span>
            <SignToggle value={entries[index].operand} disabled={locked} testId={`op-build-sign-${index}`} ariaLabel={t('signedFoundation.common.build.sign', { position: index + 1 })} onChange={(next) => update(index, { operand: next })} />
            <span className="op-build-magnitude">
              <MathExpr>{show(term.n < 0 ? { n: -term.n, d: term.d } : term, spec.style)}</MathExpr>
            </span>
            <span className="op-build-bracket" aria-hidden="true">
              )
            </span>
          </li>
        ))}
      </ol>
      <Check disabled={!complete || locked} onClick={send} />
    </>
  );
}

// --- grid / pyramid / path -----------------------------------------------------------------------------

export function CellsResponse({ spec, answered, right, locked, submit }: Props<'cells'>) {
  const { t } = useTranslation();
  const blanks = blankCellIds(spec.cells);
  const [values, setValues] = useState<Record<string, string>>({});
  const complete = blanks.every((id) => parseRational(values[id] ?? '') !== null);
  const send = () => complete && !locked && submit(encodeCells(values));
  const cellOf = (id: string) => spec.cells.find((cell) => cell.id === id)!;
  return (
    <>
      <p className="sn-hint">{t('signedFoundation.common.cells.hint')}</p>
      <div className={`op-puzzle${stateClass(answered, right)}`} data-align={spec.align ?? 'center'} data-testid="op-puzzle" dir="ltr">
        {spec.rows.map((row, rowIndex) => (
          <div key={rowIndex} className="op-puzzle-row">
            {row.map((item, at) => {
              if ('text' in item) {
                return (
                  <span key={at} className="op-puzzle-text">
                    <MathExpr>{item.text}</MathExpr>
                  </span>
                );
              }
              const cell = cellOf(item.cell);
              if (cell.given !== undefined) {
                return (
                  <span key={at} className="op-cell is-given" data-testid={`op-given-${cell.id}`}>
                    <MathExpr>{show(cell.given, spec.style)}</MathExpr>
                  </span>
                );
              }
              return (
                <input
                  key={at}
                  className="op-cell is-blank"
                  data-testid={`op-cell-${cell.id}`}
                  type="text"
                  inputMode="decimal"
                  dir="ltr"
                  autoComplete="off"
                  spellCheck={false}
                  placeholder="?"
                  disabled={locked}
                  value={values[cell.id] ?? ''}
                  aria-label={t('signedFoundation.common.cells.blank', { position: blanks.indexOf(cell.id) + 1 })}
                  onChange={(event) => setValues((current) => ({ ...current, [cell.id]: event.target.value }))}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') {
                      event.preventDefault();
                      send();
                    }
                  }}
                />
              );
            })}
          </div>
        ))}
      </div>
      <p className="sn-hint">{t('signedFoundation.common.typeNumber')}</p>
      <Check disabled={!complete || locked} onClick={send} />
    </>
  );
}

// --- pick tiles from a bank -----------------------------------------------------------------------------------

export function BankResponse({ spec, answered, right, locked, submit }: Props<'bank'>) {
  const { t } = useTranslation();
  const [picked, setPicked] = useState<string[]>([]);
  const toggle = (id: string) => setPicked((current) => (current.includes(id) ? current.filter((candidate) => candidate !== id) : [...current, id]));
  const send = () => picked.length > 0 && !locked && submit(encodeBank(picked));
  return (
    <>
      <p className="sn-hint">
        {spec.count === undefined ? t('signedFoundation.common.bank.hintAny') : t('signedFoundation.common.bank.hintCount', { count: spec.count })}
      </p>
      <div className={`op-bank${stateClass(answered, right)}`} role="group" aria-label={t('signedFoundation.common.bank.label')} data-testid="op-bank">
        {spec.tiles.map((tile) => (
          <button
            key={tile.id}
            type="button"
            className={`sn-tile op-bank-tile${picked.includes(tile.id) ? ' is-picked' : ''}`}
            data-testid={`op-tile-${tile.id}`}
            aria-pressed={picked.includes(tile.id)}
            disabled={locked}
            onClick={() => toggle(tile.id)}
          >
            <MathExpr>{show(tile.value, spec.style)}</MathExpr>
          </button>
        ))}
      </div>
      <Check disabled={picked.length === 0 || locked} onClick={send} />
    </>
  );
}

// --- counters ----------------------------------------------------------------------------------------------------

/** Positive and negative counters; a zero pair is one of each. Purely a picture. */
export function Counters({ positive, negative, caption }: { positive: number; negative: number; caption?: string }) {
  const { t } = useTranslation();
  const pairs = Math.min(positive, negative);
  const dots = (count: number, kind: 'pos' | 'neg') =>
    Array.from({ length: count }, (_, index) => (
      <span key={`${kind}${index}`} className={`op-counter op-counter-${kind}${index < pairs ? ' is-paired' : ''}`} aria-hidden="true">
        {kind === 'pos' ? '+' : MINUS}
      </span>
    ));
  return (
    <figure className="op-counters" data-testid="op-counters" aria-label={t('signedFoundation.common.counters.label', { positive, negative })}>
      <div className="op-counter-row">{dots(positive, 'pos')}</div>
      <div className="op-counter-row">{dots(negative, 'neg')}</div>
      {caption && <figcaption className="sn-hint">{caption}</figcaption>}
    </figure>
  );
}
