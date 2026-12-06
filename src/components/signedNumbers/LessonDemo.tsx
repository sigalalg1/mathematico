import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { NumberLine, type NumberLineHop, type NumberLineMarker, type NumberLineSpan } from '../NumberLine';
import { MathExpr } from './MathExpr';
import './LessonDemo.css';

export type LessonMode = 'numberLine' | 'absolute' | 'opposite';

/** The line is always 10 intervals either side of zero; the *scale* (what one interval is worth) varies. */
const HALF_TICKS = 5;
const SCALES = [1, 0.5, 5] as const;

/** Exact text for a multiple of 0.5 — never "-0", never float noise. */
function text(value: number): string {
  const rounded = Math.round(value * 10) / 10;
  return Object.is(rounded, -0) || rounded === 0 ? '0' : String(rounded);
}

/** One checklist goal: a position the student is asked to reach. */
interface Goal {
  id: string;
  /** The tick index (−5…5) the student must move the point to. */
  at: number;
}

const GOALS: Record<LessonMode, Goal[]> = {
  numberLine: [
    { id: 'left', at: -3 },
    { id: 'right', at: 2 },
    { id: 'zero', at: 0 },
  ],
  absolute: [
    { id: 'neg', at: -4 },
    { id: 'pos', at: 4 },
    { id: 'zero', at: 0 },
  ],
  opposite: [
    { id: 'neg', at: -3 },
    { id: 'pos', at: 4 },
    { id: 'zero', at: 0 },
  ],
};

interface LessonDemoProps {
  mode: LessonMode;
}

/**
 * The interactive heart of a lesson: one movable point on the shared number
 * line, with everything the idea needs drawn live around it — distance from
 * zero for absolute value, the mirror image for opposite numbers, the value
 * and its place in the order for the number line itself. Nothing here is a
 * quiz; the student discovers the idea by moving the point, and ticks off
 * small "try it" goals by doing exactly that.
 */
export function LessonDemo({ mode }: LessonDemoProps) {
  const { t } = useTranslation();
  const [tick, setTick] = useState(HALF_TICKS + 2); // index along the line, 0…10
  const [scaleIndex, setScaleIndex] = useState(0);
  const [reached, setReached] = useState<Set<string>>(() => new Set());

  const unit = mode === 'numberLine' ? SCALES[scaleIndex] : 1;
  const position = tick - HALF_TICKS; // −5…5, in intervals
  const value = position * unit;
  const goals = GOALS[mode];

  function move(next: number) {
    setTick(next);
    const at = next - HALF_TICKS;
    setReached((current) => {
      const goal = goals.find((candidate) => candidate.at === at);
      if (!goal || current.has(goal.id)) return current;
      return new Set(current).add(goal.id);
    });
  }

  const label = text(value);
  const opposite = text(-value);

  const { markers, spans, hops } = useMemo(() => {
    const markers: NumberLineMarker[] = [];
    const spans: NumberLineSpan[] = [];
    const hops: NumberLineHop[] = [];
    if (mode === 'absolute') {
      spans.push({ id: 'distance', from: 0, to: value, label: text(Math.abs(value)), variant: 'correct' });
      if (value !== 0) markers.push({ id: 'mirror', value: -value, label: opposite, variant: 'ghost' });
    }
    if (mode === 'opposite') {
      if (value !== 0) {
        markers.push({ id: 'mirror', value: -value, label: opposite, variant: 'result' });
        hops.push({ id: 'flip', from: value, to: -value, variant: 'default' });
      }
    }
    if (mode === 'numberLine') {
      markers.push({ id: 'ref', value: -3 * unit, label: text(-3 * unit), variant: 'start' });
    }
    return { markers, spans, hops };
  }, [mode, value, opposite, unit]);

  const sign = value > 0 ? 'positive' : value < 0 ? 'negative' : 'zero';
  const refValue = -3 * unit;
  const comparison = value < refValue ? '<' : value > refValue ? '>' : '=';

  return (
    <div className="lesson-demo" data-testid="lesson-demo" data-mode={mode}>
      {mode === 'numberLine' && (
        <div className="lesson-scale" role="group" aria-label={t('signedFoundation.lesson.scaleLabel')}>
          <span className="lesson-scale-title">{t('signedFoundation.lesson.scaleTitle')}</span>
          {SCALES.map((scale, index) => (
            <button
              key={scale}
              type="button"
              className={`lesson-scale-button${index === scaleIndex ? ' is-on' : ''}`}
              aria-pressed={index === scaleIndex}
              data-testid={`lesson-scale-${scale}`}
              onClick={() => setScaleIndex(index)}
            >
              {scale}
            </button>
          ))}
        </div>
      )}

      <NumberLine
        size="lg"
        min={-HALF_TICKS * unit}
        max={HALF_TICKS * unit}
        step={unit}
        tickLabel={(tickValue) => text(tickValue)}
        markers={markers}
        spans={spans}
        hops={hops}
        symmetryAxisAt={mode === 'opposite' ? 0 : null}
        ariaLabel={t('signedFoundation.lesson.lineLabel')}
        placement={{
          steps: HALF_TICKS * 2,
          index: tick,
          onChange: move,
          label: label,
          ariaLabel: t('signedFoundation.lesson.handleLabel'),
          valueText: (index) => text((index - HALF_TICKS) * unit),
        }}
      />

      <div className="lesson-readout" aria-live="polite" data-testid="lesson-readout">
        {mode === 'absolute' && (
          <>
            <MathExpr className="lesson-equation">{`|${label}| = ${text(Math.abs(value))}`}</MathExpr>
            {value !== 0 && <MathExpr className="lesson-equation lesson-equation-soft">{`|${opposite}| = ${text(Math.abs(value))}`}</MathExpr>}
            <p className="lesson-fact">
              {value === 0
                ? t('signedFoundation.lesson.absolute.atZero')
                : t('signedFoundation.lesson.absolute.distance', { distance: `⁦${text(Math.abs(value))}⁩` })}
            </p>
            <p className="lesson-fact lesson-fact-key">{t('signedFoundation.lesson.absolute.neverNegative')}</p>
          </>
        )}

        {mode === 'opposite' && (
          <>
            <MathExpr className="lesson-equation">{value === 0 ? '0 ↔ 0' : `${label} ↔ ${opposite}`}</MathExpr>
            <p className="lesson-fact">
              {value === 0
                ? t('signedFoundation.lesson.opposite.atZero')
                : t('signedFoundation.lesson.opposite.mirror', { distance: `⁦${text(Math.abs(value))}⁩` })}
            </p>
            <MathExpr className="lesson-equation lesson-equation-soft">{`|${label}| = |${opposite}| = ${text(Math.abs(value))}`}</MathExpr>
          </>
        )}

        {mode === 'numberLine' && (
          <>
            <MathExpr className="lesson-equation">{`${label} ${comparison} ${text(refValue)}`}</MathExpr>
            <p className="lesson-fact">{t(`signedFoundation.lesson.numberLine.${sign}`)}</p>
            <p className="lesson-fact lesson-fact-key">
              {t('signedFoundation.lesson.numberLine.tickNote', {
                tick: `⁦${Math.abs(position)}⁩`,
                value: `⁦${text(Math.abs(value))}⁩`,
              })}
            </p>
          </>
        )}
      </div>

      <ul className="lesson-goals" aria-label={t('signedFoundation.lesson.goalsLabel')}>
        {goals.map((goal) => {
          const done = reached.has(goal.id);
          return (
            <li key={goal.id} className={`lesson-goal${done ? ' is-done' : ''}`} data-done={done}>
              <span aria-hidden="true" className="lesson-goal-mark">
                {done ? '✓' : '○'}
              </span>
              <span>{t(`signedFoundation.lesson.${mode}.goals.${goal.id}`)}</span>
              <span className="sr-only">{done ? t('signedFoundation.lesson.done') : t('signedFoundation.lesson.todo')}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
