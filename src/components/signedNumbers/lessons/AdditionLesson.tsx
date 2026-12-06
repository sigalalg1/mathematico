import { useMemo, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { NumberLine, type NumberLineHop, type NumberLineMarker } from '../../NumberLine';
import { MathExpr } from '../MathExpr';
import { Counters } from '../OperationResponses';
import { LessonSteps, type LessonStep } from './LessonSteps';
import { rat, formatRational } from '../../../signedNumbers/rational';
import { sumExplanation, sumSteps, sumText } from '../../../signedNumbers/units/additionQuestions';
import './AdditionLesson.css';

const LRI = '⁦';
const PDI = '⁩';
/** Keeps interpolated maths left-to-right inside a Hebrew sentence. */
const iso = (value: string | number): string => `${LRI}${value}${PDI}`;
const text = (value: number): string => formatRational(rat(value));
const LESSON = 'signedFoundation.lesson.addition';

/** A checklist of "things to try", ticked as the student does them. */
function Goals({ ids, reached, prefix }: { ids: string[]; reached: Set<string>; prefix: string }) {
  const { t } = useTranslation();
  return (
    <ul className="al-goals" aria-label={t('signedFoundation.lesson.goalsLabel')}>
      {ids.map((id) => {
        const done = reached.has(id);
        return (
          <li key={id} className={`al-goal${done ? ' is-done' : ''}`} data-testid={`add-goal-${id}`} data-done={done}>
            <span aria-hidden="true">{done ? '✓' : '○'}</span>
            <span>{t(`${prefix}.goals.${id}`)}</span>
            <span className="al-sr">{done ? t('signedFoundation.lesson.done') : t('signedFoundation.lesson.todo')}</span>
          </li>
        );
      })}
    </ul>
  );
}

function Stepper({
  id,
  label,
  value,
  min,
  max,
  downLabel,
  upLabel,
  onChange,
}: {
  id: string;
  label: string;
  value: number;
  min: number;
  max: number;
  downLabel: string;
  upLabel: string;
  onChange: (value: number) => void;
}) {
  return (
    <div className="al-stepper" role="group" aria-label={label}>
      <span className="al-stepper-label">{label}</span>
      <div className="al-stepper-row">
        <button type="button" className="al-button" aria-label={downLabel} data-testid={`add-${id}-down`} disabled={value <= min} onClick={() => onChange(value - 1)}>
          −
        </button>
        <MathExpr className="al-stepper-value">{text(value)}</MathExpr>
        <button type="button" className="al-button" aria-label={upLabel} data-testid={`add-${id}-up`} disabled={value >= max} onClick={() => onChange(value + 1)}>
          +
        </button>
      </div>
    </div>
  );
}

function lineFor(start: number, result: number, ariaLabel: string, half: number) {
  const markers: NumberLineMarker[] = [{ id: 'start', value: start, label: text(start), variant: 'start' }];
  const hops: NumberLineHop[] = [];
  if (result !== start) {
    markers.push({ id: 'result', value: result, label: text(result), variant: 'result' });
    hops.push({ id: 'move', from: start, to: result, variant: 'default' });
  }
  return (
    <NumberLine
      size="lg"
      min={-half}
      max={half}
      step={1}
      tickLabel={(value) => text(value)}
      markers={markers}
      hops={hops}
      hopSeed={`${start}:${result}`}
      ariaLabel={ariaLabel}
    />
  );
}

// --- step 1: position, movement, result ------------------------------------------------------------

const MOVES = [-5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5];

function MoveStep() {
  const { t } = useTranslation();
  const [start, setStart] = useState(2);
  const [move, setMove] = useState(3);
  const [reached, setReached] = useState<Set<string>>(() => new Set());
  const result = start + move;

  const record = (nextStart: number, nextMove: number) => {
    const nextResult = nextStart + nextMove;
    setReached((current) => {
      const next = new Set(current);
      next.add(nextMove > 0 ? 'right' : nextMove < 0 ? 'left' : 'zero');
      if (nextStart !== 0 && nextResult !== 0 && Math.sign(nextStart) !== Math.sign(nextResult)) next.add('cross');
      return next;
    });
  };
  const changeStart = (value: number) => {
    setStart(value);
    record(value, move);
  };
  const changeMove = (value: number) => {
    setMove(value);
    record(start, value);
  };

  const direction = move > 0 ? 'right' : move < 0 ? 'left' : 'stay';
  const crossed = start !== 0 && result !== 0 && Math.sign(start) !== Math.sign(result);

  return (
    <div className="al-step" data-testid="add-move-step">
      <p>{t(`${LESSON}.steps.move.intro`)}</p>
      {lineFor(start, result, t(`${LESSON}.lineLabel`), 10)}
      <Stepper
        id="start"
        label={t(`${LESSON}.steps.move.startLabel`)}
        value={start}
        min={-5}
        max={5}
        downLabel={t(`${LESSON}.steps.move.startDown`)}
        upLabel={t(`${LESSON}.steps.move.startUp`)}
        onChange={changeStart}
      />
      <div className="al-moves" role="group" aria-label={t(`${LESSON}.steps.move.moveLabel`)}>
        <span className="al-stepper-label">{t(`${LESSON}.steps.move.moveLabel`)}</span>
        <div className="al-move-row">
          {MOVES.map((value) => (
            <button
              key={value}
              type="button"
              className={`al-button al-move${value === move ? ' is-on' : ''}`}
              aria-pressed={value === move}
              aria-label={t(`${LESSON}.steps.move.moveButton`, { value: iso(value > 0 ? `+${value}` : text(value)) })}
              data-testid={`add-move-${value}`}
              onClick={() => changeMove(value)}
            >
              {value > 0 ? `+${value}` : text(value)}
            </button>
          ))}
        </div>
      </div>
      <dl className="al-roles" data-testid="add-roles">
        <div className="al-role">
          <dt>{t(`${LESSON}.steps.move.position`)}</dt>
          <dd data-testid="add-role-position">
            <MathExpr>{text(start)}</MathExpr>
          </dd>
        </div>
        <div className="al-role">
          <dt>{t(`${LESSON}.steps.move.movement`)}</dt>
          <dd data-testid="add-role-movement">
            <MathExpr>{text(move)}</MathExpr>
          </dd>
        </div>
        <div className="al-role">
          <dt>{t(`${LESSON}.steps.move.result`)}</dt>
          <dd data-testid="add-role-result">
            <MathExpr>{text(result)}</MathExpr>
          </dd>
        </div>
      </dl>
      <div className="al-readout" aria-live="polite">
        <MathExpr className="al-equation">{`${sumText([rat(start), rat(move)])} = ${text(result)}`}</MathExpr>
        <p data-testid="add-direction">{t(`${LESSON}.steps.move.${direction}`, { n: iso(Math.abs(move)) })}</p>
        {crossed && <p className="al-key">{t(`${LESSON}.steps.move.crossed`)}</p>}
      </div>
      <Goals ids={['right', 'left', 'cross', 'zero']} reached={reached} prefix={`${LESSON}.steps.move`} />
    </div>
  );
}

// --- step 2: counters ------------------------------------------------------------------------------------

const MAX_COUNTERS = 6;

function CounterStep() {
  const { t } = useTranslation();
  const [positive, setPositive] = useState(0);
  const [negative, setNegative] = useState(0);
  const [reached, setReached] = useState<Set<string>>(() => new Set());
  const pairs = Math.min(positive, negative);

  const mark = (id: string) => setReached((current) => (current.has(id) ? current : new Set(current).add(id)));
  const update = (nextPositive: number, nextNegative: number) => {
    setPositive(nextPositive);
    setNegative(nextNegative);
    if (nextPositive === 4 && nextNegative === 3) mark('build');
    if (nextPositive === nextNegative && nextPositive > 0) mark('opposites');
  };
  const cancel = () => {
    if (pairs === 0) return;
    setPositive(positive - pairs);
    setNegative(negative - pairs);
    mark('cancel');
  };

  return (
    <div className="al-step" data-testid="add-counters-step">
      <p>{t(`${LESSON}.steps.counters.intro`)}</p>
      <div className="al-counters">
        {positive + negative === 0 ? <div className="al-counters-empty" aria-hidden="true" /> : <Counters positive={positive} negative={negative} />}
      </div>
      <div className="al-actions">
        <button type="button" className="al-button al-wide" data-testid="add-counter-pos" disabled={positive >= MAX_COUNTERS} onClick={() => update(positive + 1, negative)}>
          {t(`${LESSON}.steps.counters.addPositive`)}
        </button>
        <button type="button" className="al-button al-wide" data-testid="add-counter-neg" disabled={negative >= MAX_COUNTERS} onClick={() => update(positive, negative + 1)}>
          {t(`${LESSON}.steps.counters.addNegative`)}
        </button>
        <button type="button" className="al-button al-wide" data-testid="add-counter-cancel" disabled={pairs === 0} onClick={cancel}>
          {t(`${LESSON}.steps.counters.cancel`)}
        </button>
        <button type="button" className="al-button al-wide" data-testid="add-counter-reset" onClick={() => update(0, 0)}>
          {t(`${LESSON}.steps.counters.reset`)}
        </button>
      </div>
      <div className="al-readout" aria-live="polite">
        <MathExpr className="al-equation" size="lg">{`${sumText([rat(positive), rat(-negative)])} = ${text(positive - negative)}`}</MathExpr>
        <p data-testid="add-counter-pairs">{pairs > 0 ? t(`${LESSON}.steps.counters.pairs`, { pairs: iso(pairs) }) : t(`${LESSON}.steps.counters.noPairs`)}</p>
      </div>
      <Goals ids={['build', 'cancel', 'opposites']} reached={reached} prefix={`${LESSON}.steps.counters`} />
      <p className="al-takeaway">{t(`${LESSON}.steps.counters.takeaway`)}</p>
    </div>
  );
}

// --- steps 3 and 4: the two sign rules, discovered by trying --------------------------------------------------

function RuleStep({ mode }: { mode: 'same' | 'different' }) {
  const { t } = useTranslation();
  const [a, setA] = useState(mode === 'same' ? 3 : -5);
  const [b, setB] = useState(2);
  const [reached, setReached] = useState<Set<string>>(() => new Set());
  const prefix = `${LESSON}.steps.${mode}`;

  const record = (x: number, y: number) => {
    setReached((current) => {
      const next = new Set(current);
      if (mode === 'same') {
        if (x > 0 && y > 0) next.add('pos');
        if (x < 0 && y < 0) next.add('neg');
      } else if (x * y < 0) {
        if (Math.abs(x) === Math.abs(y)) next.add('equal');
        else if ((Math.abs(x) > Math.abs(y)) === x > 0) next.add('posBig');
        else next.add('negBig');
      }
      return next;
    });
  };
  const changeA = (value: number) => {
    setA(value);
    record(value, b);
  };
  const changeB = (value: number) => {
    setB(value);
    record(a, value);
  };

  const rule = useMemo(() => sumExplanation(rat(a), rat(b), 'auto'), [a, b]);
  const steps = useMemo(() => sumSteps(rat(a), rat(b), 'auto'), [a, b]);
  const total = a + b;
  const isolated = Object.fromEntries(Object.entries(rule.values).map(([name, value]) => [name, iso(value)]));

  return (
    <div className="al-step" data-testid={`add-${mode}-step`}>
      <p>{t(`${prefix}.intro`)}</p>
      {lineFor(a, total, t(`${LESSON}.steps.numbers.lineLabel`), 12)}
      <div className="al-pair">
        <Stepper
          id="a"
          label={t(`${LESSON}.steps.numbers.first`)}
          value={a}
          min={-6}
          max={6}
          downLabel={t(`${LESSON}.steps.numbers.firstDown`)}
          upLabel={t(`${LESSON}.steps.numbers.firstUp`)}
          onChange={changeA}
        />
        <Stepper
          id="b"
          label={t(`${LESSON}.steps.numbers.second`)}
          value={b}
          min={-6}
          max={6}
          downLabel={t(`${LESSON}.steps.numbers.secondDown`)}
          upLabel={t(`${LESSON}.steps.numbers.secondUp`)}
          onChange={changeB}
        />
      </div>
      <div className="al-readout" aria-live="polite">
        <MathExpr className="al-equation">{`${sumText([rat(a), rat(b)])} = ${text(total)}`}</MathExpr>
        <p data-testid="add-rule">{t(rule.key, isolated)}</p>
        <ul className="al-calc" data-testid="add-calc">
          {steps.map((step, index) => (
            <li key={index}>
              <MathExpr>{step}</MathExpr>
            </li>
          ))}
        </ul>
      </div>
      <Goals ids={mode === 'same' ? ['pos', 'neg'] : ['posBig', 'negBig', 'equal']} reached={reached} prefix={prefix} />
      <p className="al-takeaway">{t(`${prefix}.takeaway`)}</p>
    </div>
  );
}

// --- step 5: order and grouping ---------------------------------------------------------------------------------------

const ORDER_TERMS = [4, -3, 7, -7, 2];

function OrderStep() {
  const { t } = useTranslation();
  const [reversed, setReversed] = useState(false);
  const [selected, setSelected] = useState<number | null>(null);
  const [grouped, setGrouped] = useState<number[]>([]);
  const [message, setMessage] = useState<ReactNode>(null);
  const [reached, setReached] = useState<Set<string>>(() => new Set());
  const total = ORDER_TERMS.reduce((sum, term) => sum + term, 0);
  const order = ORDER_TERMS.map((_, index) => index);
  if (reversed) order.reverse();

  const mark = (id: string) => setReached((current) => (current.has(id) ? current : new Set(current).add(id)));

  const pick = (index: number) => {
    if (grouped.includes(index)) return;
    if (selected === null) {
      setSelected(index);
      setMessage(null);
      return;
    }
    if (selected === index) {
      setSelected(null);
      return;
    }
    const a = ORDER_TERMS[selected];
    const b = ORDER_TERMS[index];
    if (a + b === 0) {
      setGrouped([...grouped, selected, index]);
      setMessage(t(`${LESSON}.steps.order.grouped`, { a: iso(text(a)), b: iso(text(b)) }));
      mark('group');
    } else {
      setMessage(t(`${LESSON}.steps.order.notOpposite`, { a: iso(text(a)), b: iso(text(b)) }));
    }
    setSelected(null);
  };

  const toggleReverse = () => {
    setReversed((current) => !current);
    setSelected(null);
    setMessage(t(`${LESSON}.steps.order.sameTotal`));
    mark('reverse');
  };

  return (
    <div className="al-step" data-testid="add-order-step">
      <p>{t(`${LESSON}.steps.order.intro`)}</p>
      <ul className="al-tiles" data-testid="add-tiles">
        {order.map((index) => {
          const value = ORDER_TERMS[index];
          const isGrouped = grouped.includes(index);
          return (
            <li key={index}>
              <button
                type="button"
                className={`al-button al-tile${selected === index ? ' is-on' : ''}${isGrouped ? ' is-grouped' : ''}`}
                aria-pressed={selected === index}
                aria-label={t(`${LESSON}.steps.order.tile`, { value: iso(text(value)) })}
                data-testid={`add-tile-${index}`}
                disabled={isGrouped}
                onClick={() => pick(index)}
              >
                <MathExpr>{value > 0 ? `+${text(value)}` : text(value)}</MathExpr>
              </button>
            </li>
          );
        })}
      </ul>
      <div className="al-actions">
        <button type="button" className="al-button al-wide" data-testid="add-reverse" onClick={toggleReverse}>
          {t(`${LESSON}.steps.order.reverse`)}
        </button>
      </div>
      <div className="al-readout" aria-live="polite">
        <MathExpr className="al-equation">{`${sumText(order.map((index) => rat(ORDER_TERMS[index])))} = ${text(total)}`}</MathExpr>
        <p data-testid="add-order-total">{t(`${LESSON}.steps.order.total`, { total: iso(text(total)) })}</p>
        <p data-testid="add-order-message">{message ?? t(`${LESSON}.steps.order.tapPair`)}</p>
      </div>
      <Goals ids={['group', 'reverse']} reached={reached} prefix={`${LESSON}.steps.order`} />
      <p className="al-takeaway">{t(`${LESSON}.steps.order.takeaway`)}</p>
    </div>
  );
}

// --- the lesson ---------------------------------------------------------------------------------------------------------

/** "Learn and understand" for addition: movement on the line, counters, the two sign rules and order/grouping. */
export function AdditionLesson({ toPractice }: { toPractice: ReactNode }) {
  const { t } = useTranslation();
  const steps: LessonStep[] = [
    { id: 'move', title: t(`${LESSON}.steps.move.title`), body: <MoveStep key="move" /> },
    { id: 'counters', title: t(`${LESSON}.steps.counters.title`), body: <CounterStep key="counters" /> },
    { id: 'same', title: t(`${LESSON}.steps.same.title`), body: <RuleStep key="same" mode="same" /> },
    { id: 'different', title: t(`${LESSON}.steps.different.title`), body: <RuleStep key="different" mode="different" /> },
    { id: 'order', title: t(`${LESSON}.steps.order.title`), body: <OrderStep key="order" /> },
  ];
  return <LessonSteps steps={steps} onDone={toPractice} />;
}
