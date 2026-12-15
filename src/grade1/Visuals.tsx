import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { MathText } from '../components/MathText';
import type { G1Payload } from './common';
import {
  familyView,
  framesOf,
  hopPath,
  lineOf,
  liveCounters,
  tickLabelled,
  type CellState,
  type FramePlan,
  type LinePlan,
} from './plans';

/**
 * The pictures of the Grade 1 arithmetic activities. Each component only paints
 * a plan from `plans.ts`, which is computed from the question's own payload.
 * Colour is never the only carrier of meaning: a crossed-out counter has an X,
 * a counter still to be found is a dashed hole with a question mark.
 */

// --- counters and ten-frames --------------------------------------------------------------------

function Dot({ state }: { state: CellState }) {
  if (state === 'empty') return null;
  return (
    <span className={`g1-dot g1-dot-${state}`} aria-hidden="true">
      {state === 'ghost' ? '?' : state === 'cross' ? '×' : null}
    </span>
  );
}

export function Frame({ plan, markable = false }: { plan: FramePlan; markable?: boolean }) {
  const { t } = useTranslation();
  const [marked, setMarked] = useState<Set<number>>(() => new Set());
  const label = t('g1a.a11y.counters', { count: liveCounters([plan]) });

  if (markable) {
    // Tapping a counter ticks it off: a scratch aid for counting, never part of the answer.
    return (
      <div className={`g1-frame${plan.bordered ? ' is-bordered' : ''} is-markable`} role="group" aria-label={label}>
        {plan.cells.map((state, index) =>
          state === 'empty' ? (
            <span key={index} className="g1-cell" />
          ) : (
            <button
              key={index}
              type="button"
              className={`g1-cell g1-cell-btn${marked.has(index) ? ' is-marked' : ''}`}
              aria-pressed={marked.has(index)}
              aria-label={t('g1a.a11y.tick', { number: index + 1 })}
              onClick={() =>
                setMarked((current) => {
                  const next = new Set(current);
                  if (next.has(index)) next.delete(index);
                  else next.add(index);
                  return next;
                })
              }
            >
              <Dot state={state} />
            </button>
          ),
        )}
      </div>
    );
  }

  return (
    <div className={`g1-frame${plan.bordered ? ' is-bordered' : ''}`} role="img" aria-label={label}>
      {plan.cells.map((state, index) => (
        <span key={index} className="g1-cell">
          <Dot state={state} />
        </span>
      ))}
    </div>
  );
}

/** A group of `n` counters, used as an answer picture. */
export function Group({ n }: { n: number }) {
  const cells: CellState[] = Array.from({ length: 10 }, (_, index) => (index < n ? 'a' : 'empty'));
  // An empty group is drawn as an empty tray, so zero is visible too.
  return <Frame plan={{ cells, bordered: n === 0 }} />;
}

// --- number line --------------------------------------------------------------------------------

const TICK = 40;

export function NumberLine({ plan, reveal = false }: { plan: LinePlan; reveal?: boolean }) {
  const { t } = useTranslation();
  const ticks = Array.from({ length: plan.max + 1 }, (_, index) => index);
  const x = (tick: number) => TICK / 2 + tick * TICK;
  const width = (plan.max + 1) * TICK;
  const path = plan.hops ? hopPath(plan.hops.from, plan.hops.delta) : [];
  const end = path.length > 0 ? path[path.length - 1] : null;
  const label = plan.hops
    ? t('g1a.a11y.hops', { from: plan.hops.from, count: Math.abs(plan.hops.delta), direction: t(plan.hops.delta >= 0 ? 'g1a.a11y.forward' : 'g1a.a11y.backward') })
    : t('g1a.a11y.line', { max: plan.max });

  return (
    <svg className="g1-line" viewBox={`0 0 ${width} 110`} role="img" aria-label={label} direction="ltr">
      <line x1={x(0) - 14} x2={x(plan.max) + 14} y1={70} y2={70} className="g1-line-axis" />
      {ticks.map((tick) => (
        <g key={tick}>
          <line x1={x(tick)} x2={x(tick)} y1={62} y2={78} className="g1-line-tick" />
          {tickLabelled(plan, tick) && (
            <text x={x(tick)} y={102} textAnchor="middle" className="g1-line-label">
              {tick}
            </text>
          )}
        </g>
      ))}
      {path.slice(0, -1).map((tick, index) => {
        const next = path[index + 1];
        const mid = (x(tick) + x(next)) / 2;
        return (
          <path key={tick} d={`M ${x(tick)} 62 Q ${mid} 14 ${x(next)} 62`} className="g1-line-hop" fill="none" />
        );
      })}
      {plan.hops && <circle cx={x(plan.hops.from)} cy={70} r={9} className="g1-line-start" />}
      {end !== null && (
        <g>
          <circle cx={x(end)} cy={70} r={13} className="g1-line-end" />
          <text x={x(end)} y={76} textAnchor="middle" className="g1-line-q">
            {reveal ? end : '?'}
          </text>
        </g>
      )}
      {plan.marked !== null && (
        <g>
          <circle cx={x(plan.marked)} cy={40} r={13} className="g1-line-marker" />
          <path d={`M ${x(plan.marked) - 7} 50 L ${x(plan.marked)} 62 L ${x(plan.marked) + 7} 50 Z`} className="g1-line-marker" />
        </g>
      )}
    </svg>
  );
}

/** A short number line whose ticks are the answer buttons (kept to 0..5 so every tick stays a 44px target). */
export function LineTapRow({
  max,
  disabled,
  onPick,
  lastValue,
  correct,
}: {
  max: number;
  disabled: boolean;
  onPick: (value: string) => void;
  lastValue: string | null;
  correct: string | null;
}) {
  return (
    <div className="g1-taprow" dir="ltr">
      {Array.from({ length: max + 1 }, (_, tick) => {
        const value = String(tick);
        const state = correct === value ? ' is-correct' : lastValue === value ? ' is-wrong' : '';
        return (
          <button
            key={tick}
            type="button"
            className={`g1-tap${state}`}
            data-testid={`tr-option-${value}`}
            disabled={disabled}
            onClick={() => onPick(value)}
          >
            <span className="g1-tap-tick" aria-hidden="true" />
            <MathText>{value}</MathText>
          </button>
        );
      })}
    </div>
  );
}

// --- other pictures --------------------------------------------------------------------------------

export function Sequence({ items }: { items: (number | null)[] }) {
  return (
    <ol className="g1-seq" dir="ltr">
      {items.map((item, index) => (
        <li key={index} className={`g1-seq-chip${item === null ? ' is-gap' : ''}`}>
          {item === null ? '?' : item}
        </li>
      ))}
    </ol>
  );
}

export function Bond({ whole, a, b }: { whole: number | null; a: number | null; b: number | null }) {
  const { t } = useTranslation();
  const show = (value: number | null) => (value === null ? '?' : String(value));
  const node = (cx: number, cy: number, value: number | null, role: 'whole' | 'part') => (
    <g key={`${cx}-${cy}`}>
      <circle cx={cx} cy={cy} r={28} className={`g1-bond-circle is-${role}${value === null ? ' is-gap' : ''}`} />
      <text x={cx} y={cy + 10} textAnchor="middle" className={`g1-bond-text is-${role}${value === null ? ' is-gap' : ''}`}>
        {show(value)}
      </text>
    </g>
  );
  return (
    <svg
      className="g1-bond"
      viewBox="0 0 200 150"
      role="img"
      aria-label={t('g1a.a11y.bond', { whole: show(whole), a: show(a), b: show(b) })}
      direction="ltr"
    >
      <path d="M 80 52 L 52 92 M 120 52 L 148 92" className="g1-bond-arms" />
      {node(100, 30, whole, 'whole')}
      {node(46, 118, a, 'part')}
      {node(154, 118, b, 'part')}
    </svg>
  );
}

function Numeral({ value }: { value: number | string }) {
  return (
    <MathText className="g1-numeral">{value}</MathText>
  );
}

// --- the picture of one task ----------------------------------------------------------------------------

export function TaskVisual({ payload, reveal = false }: { payload: G1Payload; reveal?: boolean }) {
  const frames = framesOf(payload);
  const line = lineOf(payload);

  switch (payload.task) {
    case 'pickGroup':
    case 'lineTap':
      return <Numeral value={payload.task === 'pickGroup' ? payload.n : payload.target} />;
    case 'sequence':
      return <Sequence items={payload.items} />;
    case 'compare':
      return (
        <div className="g1-compare" dir="ltr">
          <div className="g1-compare-side">
            {frames && <Frame plan={frames[0]} />}
            <Numeral value={payload.left} />
          </div>
          <span className="g1-compare-mid" aria-hidden="true">
            ?
          </span>
          <div className="g1-compare-side">
            {frames && <Frame plan={frames[1]} />}
            <Numeral value={payload.right} />
          </div>
        </div>
      );
    case 'parts':
      return (
        <div className="g1-stack">
          <Bond whole={payload.whole} a={payload.a} b={payload.b} />
          {frames && <Frame plan={frames[0]} />}
        </div>
      );
    case 'family': {
      const view = familyView(payload);
      if (!view) return null;
      return (
        <div className="g1-stack">
          <div className="g1-trio" dir="ltr">
            {view.trio.map((value, index) => (
              <span key={index} className="g1-bond-node">
                {value}
              </span>
            ))}
          </div>
          <ul className="g1-lines" dir="ltr">
            {view.lines.map((text) => (
              <li key={text} className={text.includes('?') ? 'is-gap' : undefined}>
                {text}
              </li>
            ))}
          </ul>
        </div>
      );
    }
    case 'familyOdd':
      return (
        <div className="g1-trio" dir="ltr">
          {payload.trio.map((value, index) => (
            <span key={index} className="g1-bond-node">
              {value}
            </span>
          ))}
        </div>
      );
    case 'fact':
      return null;
    default:
      break;
  }

  if (line) return <NumberLine plan={line} reveal={reveal} />;
  if (frames) {
    return (
      <div className={`g1-frames${frames.length > 1 ? ' is-pair' : ''}`}>
        {frames.map((plan, index) => (
          <Frame key={index} plan={plan} markable={payload.task === 'draw' && index === 0} />
        ))}
      </div>
    );
  }
  return null;
}
