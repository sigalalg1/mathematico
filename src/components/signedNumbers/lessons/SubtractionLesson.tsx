import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { NumberLine, type NumberLineHop, type NumberLineMarker } from '../../NumberLine';
import { MathExpr } from '../MathExpr';
import { Counters } from '../OperationResponses';
import { LessonSteps, type LessonStep } from './LessonSteps';
import './SubtractionLesson.css';

const LRI = '⁦';
const PDI = '⁩';
/** Interpolated maths is isolated left-to-right so a "-3" is never reordered inside a Hebrew sentence. */
const ltr = (value: string | number): string => `${LRI}${value}${PDI}`;

/** A whole number written after an operator: negative numbers are bracketed. */
const after = (value: number): string => (value < 0 ? `(${value})` : String(value));

function LessonLine({ min, max, markers, hops }: { min: number; max: number; markers: NumberLineMarker[]; hops: NumberLineHop[] }) {
  const { t } = useTranslation();
  return (
    <NumberLine
      size="lg"
      min={min}
      max={max}
      step={1}
      tickLabel={(value) => String(value)}
      markers={markers}
      hops={hops}
      ariaLabel={t('signedFoundation.lesson.subtraction.lineLabel')}
    />
  );
}

/** Plus / minus buttons around a whole number. */
function Stepper({ value, min, max, onChange, label, testId }: { value: number; min: number; max: number; onChange: (next: number) => void; label: string; testId: string }) {
  const { t } = useTranslation();
  return (
    <div className="sl-stepper" role="group" aria-label={label}>
      <button
        type="button"
        className="sl-step-button"
        data-testid={`${testId}-down`}
        aria-label={t('signedFoundation.lesson.subtraction.controls.decrease')}
        disabled={value <= min}
        onClick={() => onChange(value - 1)}
      >
        −
      </button>
      <span className="sl-step-value" data-testid={`${testId}-value`}>
        <MathExpr>{String(value)}</MathExpr>
      </span>
      <button
        type="button"
        className="sl-step-button"
        data-testid={`${testId}-up`}
        aria-label={t('signedFoundation.lesson.subtraction.controls.increase')}
        disabled={value >= max}
        onClick={() => onChange(value + 1)}
      >
        +
      </button>
    </div>
  );
}

// --- step 1: a subtraction is a move from B to A ------------------------------------------------

const A_FIXED = 2;

function DifferenceStep() {
  const { t } = useTranslation();
  const [b, setB] = useState(3);
  const difference = A_FIXED - b;
  const markers: NumberLineMarker[] = [
    { id: 'a', value: A_FIXED, label: 'A', variant: 'result' },
    { id: 'b', value: b, label: 'B', variant: 'start' },
  ];
  const hops: NumberLineHop[] = difference === 0 ? [] : [{ id: 'move', from: b, to: A_FIXED, label: String(difference) }];
  const direction = difference > 0 ? 'Right' : difference < 0 ? 'Left' : 'None';
  return (
    <div className="sl-step" data-testid="sl-difference">
      <p>{t('signedFoundation.lesson.subtraction.difference.intro')}</p>
      <Stepper value={b} min={-4} max={4} onChange={setB} label={t('signedFoundation.lesson.subtraction.difference.bLabel')} testId="sl-b" />
      <LessonLine min={-6} max={6} markers={markers} hops={hops} />
      <div className="sl-readout" aria-live="polite">
        <MathExpr className="sl-equation">{`A-B = ${A_FIXED}-${after(b)} = ${difference}`}</MathExpr>
        <p data-testid="sl-direction">{t(`signedFoundation.lesson.subtraction.difference.direction${direction}`)}</p>
        <p className="sl-soft">{t('signedFoundation.lesson.subtraction.difference.distance', { distance: ltr(Math.abs(difference)) })}</p>
      </div>
    </div>
  );
}

// --- step 2: subtraction is adding the opposite ---------------------------------------------------

const EXAMPLES: [number, number][] = [
  [5, 3],
  [5, -3],
  [-2, -4],
];

function OppositeStep() {
  const { t } = useTranslation();
  const [example, setExample] = useState(0);
  const [opFlipped, setOpFlipped] = useState(false);
  const [numFlipped, setNumFlipped] = useState(false);
  const [a, b] = EXAMPLES[example];
  const original = a - b;
  const operand = numFlipped ? -b : b;
  const value = opFlipped ? a + operand : a - operand;
  const same = value === original;
  const reset = (index: number) => {
    setExample(index);
    setOpFlipped(false);
    setNumFlipped(false);
  };
  return (
    <div className="sl-step" data-testid="sl-opposite">
      <p>{t('signedFoundation.lesson.subtraction.opposite.intro')}</p>
      <div className="sl-chips" role="group" aria-label={t('signedFoundation.lesson.subtraction.opposite.examplesLabel')}>
        {EXAMPLES.map(([x, y], index) => (
          <button
            key={index}
            type="button"
            className={`sl-chip${index === example ? ' is-on' : ''}`}
            aria-pressed={index === example}
            data-testid={`sl-example-${index}`}
            onClick={() => reset(index)}
          >
            <MathExpr>{`${x}-${after(y)}`}</MathExpr>
          </button>
        ))}
      </div>
      <p className="sl-soft">{t('signedFoundation.lesson.subtraction.opposite.original', { value: ltr(original) })}</p>
      <div className="sl-rewrite" dir="ltr" data-testid="sl-rewrite-expr" aria-live="polite">
        <span className="sl-term">{a}</span>
        <span className={`sl-op${opFlipped ? ' is-changed' : ''}`} title={t('signedFoundation.lesson.subtraction.opposite.operationLabel')}>
          {opFlipped ? '+' : '−'}
        </span>
        <span className={`sl-term sl-operand${numFlipped ? ' is-changed' : ''}`} title={t('signedFoundation.lesson.subtraction.opposite.numberLabel')}>
          {after(operand)}
        </span>
        <span className="sl-term">{`= ${value}`}</span>
      </div>
      <div className="sl-actions">
        <button type="button" className={`sl-toggle${opFlipped ? ' is-on' : ''}`} aria-pressed={opFlipped} data-testid="sl-flip-op" onClick={() => setOpFlipped((current) => !current)}>
          {t('signedFoundation.lesson.subtraction.opposite.flipOperation')}
        </button>
        <button type="button" className={`sl-toggle${numFlipped ? ' is-on' : ''}`} aria-pressed={numFlipped} data-testid="sl-flip-num" onClick={() => setNumFlipped((current) => !current)}>
          {t('signedFoundation.lesson.subtraction.opposite.flipNumber')}
        </button>
      </div>
      <p className={`sl-verdict ${same ? 'is-good' : 'is-bad'}`} data-testid="sl-verdict" role="status">
        {t(`signedFoundation.lesson.subtraction.opposite.${same ? 'same' : 'changed'}`)}
      </p>
      {opFlipped && numFlipped && <p className="sl-key">{t('signedFoundation.lesson.subtraction.opposite.done')}</p>}
    </div>
  );
}

// --- step 3: subtracting a negative moves right --------------------------------------------------------

const START = 1;
const CHOICES = [3, 1, -1, -3];

function NegativeStep() {
  const { t } = useTranslation();
  const [b, setB] = useState<number | null>(null);
  const [seen, setSeen] = useState<Set<'left' | 'right'>>(() => new Set());
  const choose = (value: number) => {
    setB(value);
    setSeen((current) => new Set(current).add(value > 0 ? 'left' : 'right'));
  };
  const result = b === null ? START : START - b;
  const markers: NumberLineMarker[] = [{ id: 'start', value: START, label: String(START), variant: 'start' }];
  const hops: NumberLineHop[] = [];
  if (b !== null) {
    markers.push({ id: 'end', value: result, label: String(result), variant: 'result' });
    hops.push({ id: 'move', from: START, to: result, label: b < 0 ? `+${-b}` : String(-b) });
  }
  return (
    <div className="sl-step" data-testid="sl-negative">
      <p>{t('signedFoundation.lesson.subtraction.negative.intro')}</p>
      <LessonLine min={-6} max={6} markers={markers} hops={hops} />
      <div className="sl-actions" role="group">
        {CHOICES.map((choice) => (
          <button
            key={choice}
            type="button"
            className={`sl-toggle${b === choice ? ' is-on' : ''}`}
            aria-pressed={b === choice}
            data-testid={`sl-subtract-${choice < 0 ? 'neg' : 'pos'}${Math.abs(choice)}`}
            onClick={() => choose(choice)}
          >
            {t('signedFoundation.lesson.subtraction.negative.choose', { b: ltr(choice > 0 ? `+${choice}` : choice) })}
          </button>
        ))}
      </div>
      <div className="sl-readout" aria-live="polite">
        {b === null ? (
          <p>{t('signedFoundation.lesson.subtraction.negative.pick')}</p>
        ) : (
          <>
            <MathExpr className="sl-equation">{`${START}-${after(b)} = ${START}+${after(-b)} = ${result}`}</MathExpr>
            <p data-testid="sl-negative-direction">{t(`signedFoundation.lesson.subtraction.negative.${b < 0 ? 'right' : 'left'}`)}</p>
          </>
        )}
      </div>
      {seen.size === 2 && (
        <p className="sl-key" data-testid="sl-negative-both">
          {t('signedFoundation.lesson.subtraction.negative.both')}
        </p>
      )}
    </div>
  );
}

// --- step 4: counters and zero pairs -----------------------------------------------------------------------

const TO_TAKE = 3;

function CountersStep() {
  const { t } = useTranslation();
  const [positive, setPositive] = useState(2);
  const [negative, setNegative] = useState(0);
  const [taken, setTaken] = useState(0);
  const done = taken === TO_TAKE;
  return (
    <div className="sl-step" data-testid="sl-counters">
      <p>{t('signedFoundation.lesson.subtraction.counters.intro')}</p>
      <MathExpr className="sl-equation">{`2-(-3)`}</MathExpr>
      <Counters positive={positive} negative={negative} />
      <div className="sl-actions">
        <button
          type="button"
          className="sl-toggle"
          data-testid="sl-add-pair"
          disabled={done}
          onClick={() => {
            setPositive((current) => current + 1);
            setNegative((current) => current + 1);
          }}
        >
          {t('signedFoundation.lesson.subtraction.counters.addPair')}
        </button>
        <button
          type="button"
          className="sl-toggle"
          data-testid="sl-take-negative"
          disabled={negative === 0 || done}
          onClick={() => {
            setNegative((current) => current - 1);
            setTaken((current) => current + 1);
          }}
        >
          {t('signedFoundation.lesson.subtraction.counters.takeNegative')}
        </button>
        <button
          type="button"
          className="sl-toggle"
          data-testid="sl-reset-counters"
          onClick={() => {
            setPositive(2);
            setNegative(0);
            setTaken(0);
          }}
        >
          {t('signedFoundation.lesson.subtraction.counters.reset')}
        </button>
      </div>
      <div className="sl-readout" aria-live="polite">
        <p data-testid="sl-counters-status">{t('signedFoundation.lesson.subtraction.counters.status', { value: ltr(positive - negative), taken: ltr(taken) })}</p>
        {negative === 0 && !done && <p className="sl-soft">{t('signedFoundation.lesson.subtraction.counters.noNegative')}</p>}
        {done && (
          <p className="sl-key" data-testid="sl-counters-done">
            {t('signedFoundation.lesson.subtraction.counters.done')}
          </p>
        )}
      </div>
    </div>
  );
}

// --- step 5: the order matters -----------------------------------------------------------------------------

function OrderStep() {
  const { t } = useTranslation();
  const [swapped, setSwapped] = useState(false);
  const [regrouped, setRegrouped] = useState(false);
  const first = swapped ? { text: '3-5', value: 3 - 5 } : { text: '5-3', value: 5 - 3 };
  const second = regrouped ? { text: '8-(5-2)', value: 8 - (5 - 2) } : { text: '(8-5)-2', value: 8 - 5 - 2 };
  const changed = swapped || regrouped;
  return (
    <div className="sl-step" data-testid="sl-order">
      <p>{t('signedFoundation.lesson.subtraction.order.intro')}</p>
      <div className="sl-readout" aria-live="polite">
        <MathExpr className="sl-equation" >{`${first.text} = ${first.value}`}</MathExpr>
        <MathExpr className="sl-equation">{`${second.text} = ${second.value}`}</MathExpr>
      </div>
      <div className="sl-actions">
        <button type="button" className={`sl-toggle${swapped ? ' is-on' : ''}`} aria-pressed={swapped} data-testid="sl-swap" onClick={() => setSwapped((current) => !current)}>
          {t('signedFoundation.lesson.subtraction.order.swap')}
        </button>
        <button type="button" className={`sl-toggle${regrouped ? ' is-on' : ''}`} aria-pressed={regrouped} data-testid="sl-regroup" onClick={() => setRegrouped((current) => !current)}>
          {t('signedFoundation.lesson.subtraction.order.regroup')}
        </button>
      </div>
      <p className={`sl-verdict ${changed ? 'is-bad' : 'is-good'}`} data-testid="sl-order-verdict" role="status">
        {t(`signedFoundation.lesson.subtraction.order.${changed ? 'different' : 'same'}`)}
      </p>
      <p className="sl-key">{t('signedFoundation.lesson.subtraction.order.advice')}</p>
    </div>
  );
}

/** Chapter 8 lesson: difference as a move, adding the opposite, subtracting a negative, counters, and order. */
export function SubtractionLesson({ toPractice }: { toPractice: ReactNode }) {
  const { t } = useTranslation();
  const steps: LessonStep[] = [
    { id: 'difference', title: t('signedFoundation.lesson.subtraction.difference.title'), body: <DifferenceStep /> },
    { id: 'opposite', title: t('signedFoundation.lesson.subtraction.opposite.title'), body: <OppositeStep /> },
    { id: 'negative', title: t('signedFoundation.lesson.subtraction.negative.title'), body: <NegativeStep /> },
    { id: 'counters', title: t('signedFoundation.lesson.subtraction.counters.title'), body: <CountersStep /> },
    { id: 'order', title: t('signedFoundation.lesson.subtraction.order.title'), body: <OrderStep /> },
  ];
  return <LessonSteps steps={steps} onDone={toPractice} />;
}
