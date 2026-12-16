import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { MathText } from '../../components/MathText';
import { toneForIndex } from '../../components/activityTones';
import type { TrainingQuestionRenderProps } from '../../training/components/TrainingPlayScreen';
import { resolveParams } from '../../grade1Late/params';
import '../../grade1Late/grade1Late.css';
import './grade1Books.css';
import type { BPayload, BShape, BVisual } from './types';
import { BarsVisual, FitVisual, RulerVisual, UnitsVisual, ViaVisual } from './visuals/Length';
import { GridPathVisual, NearFarVisual, PlaceBoxVisual, RowVisual, ShelfVisual } from './visuals/Place';
import { MixedVisual, ScatterVisual } from './visuals/Groups';
import { FramesBoard, QuickDrawing } from './visuals/Build';
import { ClockPairVisual, ClockSetVisual, TableVisual, WeekVisual } from './visuals/Time';
import { ShapeGlyph, ShapeIcon } from './visuals/Shape';

function GroupCard({ option }: { option: string }) {
  const [shape, rawCount] = option.split(':');
  const count = Number(rawCount);
  const perRow = 5;
  const cols = Math.min(perRow, count);
  const rows = Math.ceil(count / perRow);
  return (
    <svg className="b1-group-card" viewBox={`0 0 ${cols * 24 + 8} ${rows * 24 + 8}`} aria-hidden="true" focusable="false">
      {Array.from({ length: count }, (_, i) => (
        <ShapeGlyph key={i} shape={shape as BShape} x={4 + (i % perRow) * 24 + 12} y={4 + Math.floor(i / perRow) * 24 + 12} r={9} />
      ))}
    </svg>
  );
}

function OptionContent({ option, style }: { option: string; style: BPayload['optionStyle'] }) {
  const { t } = useTranslation();
  switch (style) {
    case 'word':
      return <span className="b1-option-word">{t(`grade1Books.words.${option}`)}</span>;
    case 'shape':
      return <ShapeIcon shape={option as BShape} size={52} />;
    case 'group':
      return <GroupCard option={option} />;
    case 'drawing':
      return <QuickDrawing option={option} />;
    default:
      return <MathText>{option}</MathText>;
  }
}

function optionLabel(t: (key: string, params?: Record<string, string | number>) => string, option: string, style: BPayload['optionStyle']): string | undefined {
  if (style === 'shape') return t(`grade1Books.shapes.${option}`);
  if (style === 'group') {
    const [shape, count] = option.split(':');
    return t('grade1Books.groups.groupLabel', { shape: t(`grade1Books.shapes.${shape}`), n: Number(count) });
  }
  return undefined;
}

function RulerMarkBoard({ max, from, locked, onSubmit }: { max: number; from: number; locked: boolean; onSubmit: (value: string) => void }) {
  const { t } = useTranslation();
  const [pos, setPos] = useState(from);
  return (
    <div className="b1-rulermark" data-testid="b1-rulermark">
      <RulerVisual max={max} from={from} flag={pos} />
      <div className="b1-stepper">
        <button type="button" className="btn-secondary b1-step-btn" data-testid="b1-ruler-minus" aria-label={t('grade1Books.length.lower')} disabled={locked || pos <= 0} onClick={() => setPos((value) => Math.max(0, value - 1))}>
          −
        </button>
        <span className="b1-stepper-value" data-testid="b1-ruler-value" aria-live="polite">
          {pos}
        </span>
        <button type="button" className="btn-secondary b1-step-btn" data-testid="b1-ruler-plus" aria-label={t('grade1Books.length.raise')} disabled={locked || pos >= max} onClick={() => setPos((value) => Math.min(max, value + 1))}>
          +
        </button>
      </div>
      <button type="button" className="btn-primary b1-action" data-testid="b1-check" disabled={locked} onClick={() => onSubmit(String(pos))}>
        {t('grade1Books.common.check')}
      </button>
    </div>
  );
}

function ScatterSelect({ points, goal, locked, onSubmit }: { points: { shape: BShape; at: { x: number; y: number } }[]; goal: number | null; locked: boolean; onSubmit: (value: string) => void }) {
  const { t } = useTranslation();
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const toggle = (index: number) =>
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });
  return (
    <div className="b1-select" data-testid="b1-select" data-goal={goal ?? ''}>
      <ScatterVisual points={points} target={null} selected={selected} onToggle={toggle} locked={locked} />
      <div className="b1-frames-actions">
        <p className="b1-frames-count" data-testid="b1-marked" aria-live="polite" aria-label={t('grade1Books.groups.markedLabel', { n: selected.size })}>
          {selected.size}
        </p>
        <button type="button" className="btn-primary b1-action" data-testid="b1-check" disabled={locked || selected.size === 0} onClick={() => onSubmit(String(selected.size))}>
          {t('grade1Books.common.check')}
        </button>
      </div>
    </div>
  );
}

function Visual({ visual, answeredValue, locked, submit }: { visual: BVisual; answeredValue: string | null; locked: boolean; submit: (value: string) => void }) {
  switch (visual.kind) {
    case 'bars':
      return <BarsVisual bars={visual.bars} max={visual.max} />;
    case 'via':
      return <ViaVisual lenA={visual.lenA} lenB={visual.lenB} tiltB={visual.tiltB} max={visual.max} />;
    case 'fit':
      return <FitVisual gap={visual.gap} stick={visual.stick} max={visual.max} />;
    case 'units':
      return <UnitsVisual rows={visual.rows} unit={visual.unit} />;
    case 'ruler':
      return <RulerVisual max={visual.max} from={visual.from} to={visual.to} />;
    case 'rulerMark':
      return <RulerMarkBoard max={visual.max} from={visual.from} locked={locked} onSubmit={submit} />;
    case 'placeBox':
      return <PlaceBoxVisual where={visual.where} side={visual.side} />;
    case 'shelf':
      return <ShelfVisual cols={visual.cols} rows={visual.rows} cells={visual.cells} focus={visual.focus} />;
    case 'row':
      return <RowVisual items={visual.items} focus={visual.focus} second={visual.second} />;
    case 'nearFar':
      return <NearFarVisual refPoint={visual.ref} items={visual.items} />;
    case 'gridPath':
      return <GridPathVisual cols={visual.cols} rows={visual.rows} start={visual.start} items={visual.items} steps={visual.steps} />;
    case 'mixed':
      return <MixedVisual whole={visual.whole} wholeTotal={visual.wholeTotal} part1={visual.part1} part2={visual.part2} />;
    case 'scatter':
      return visual.select ? (
        <ScatterSelect points={visual.points} goal={visual.goal} locked={locked} onSubmit={submit} />
      ) : (
        <ScatterVisual points={visual.points} target={visual.target} />
      );
    case 'frames':
      return <FramesBoard frames={visual.frames} mode={visual.mode} start={visual.start} locked={locked} onSubmit={submit} />;
    case 'clockSet':
      return <ClockSetVisual ask={visual.ask} hour={visual.hour} minute={visual.minute} chosen={answeredValue ? Number(answeredValue) : null} locked={locked} onTap={(n) => submit(String(n))} />;
    case 'clockPair':
      return <ClockPairVisual first={visual.first.hour} second={visual.second.hour} labelled={visual.labelled} />;
    case 'week':
      return <WeekVisual highlight={visual.highlight} />;
    case 'table':
      return <TableVisual rows={visual.rows} show={visual.show} focus={visual.focus} />;
    case 'none':
      return null;
  }
}

/** One Grade 1 book-gap question: a short instruction, the picture, the answer control and a kind hint after a miss. */
export function Grade1BooksQuestionView({ question, phase, lastAnswer, submit }: TrainingQuestionRenderProps<BPayload>) {
  const { t } = useTranslation();
  const q = question.payload!;
  const params = resolveParams(t, q.promptParams);
  const locked = phase === 'feedback';
  const answered = (phase === 'feedback' || phase === 'retry') && lastAnswer !== null;
  const wasWrong = answered && !lastAnswer.isCorrect;
  const wasRight = answered && lastAnswer.isCorrect;

  return (
    <section className={`b1-q b1-q-${q.optionStyle}`} data-testid="b1-question" data-response={q.response} data-visual={q.visual.kind}>
      <p className="b1-prompt">{t(q.promptKey, params)}</p>
      {q.math && (
        <div className="b1-math" data-testid="b1-math">
          <MathText>{q.math}</MathText>
        </div>
      )}
      <div className="b1-visual">
        <Visual key={question.id} visual={q.visual} answeredValue={answered ? lastAnswer.value : null} locked={locked} submit={submit} />
      </div>

      {q.response === 'choice' && (
        <div className={`tr-options b1-options b1-options-${q.optionStyle}`} role="group" aria-label={t('grade1Books.common.choices')}>
          {question.options.map((option, position) => {
            const isPicked = answered && lastAnswer.value === option;
            const classes = ['tr-option', `tr-option-${toneForIndex(position)}`, 'b1-option'];
            if (isPicked) classes.push(lastAnswer.isCorrect ? 'tr-option-correct' : 'tr-option-wrong');
            return (
              <button key={option} type="button" className={classes.join(' ')} data-testid={`tr-option-${option}`} aria-label={optionLabel(t, option, q.optionStyle)} disabled={locked} onClick={() => submit(option)}>
                <OptionContent option={option} style={q.optionStyle} />
                {isPicked && (
                  <span className="b1-option-mark" aria-hidden="true">
                    {lastAnswer.isCorrect ? '✓' : '✕'}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}

      <div className="b1-feedback-slot" role="status" aria-live="polite">
        {wasRight && (
          <p className="b1-feedback is-correct" data-testid="b1-feedback" data-outcome="correct">
            <span className="b1-feedback-icon" aria-hidden="true">
              ✓
            </span>
            {t('grade1Books.common.correct')}
          </p>
        )}
        {wasWrong && (
          <p className="b1-feedback is-wrong" data-testid="b1-feedback" data-outcome="wrong">
            <span className="b1-feedback-icon" aria-hidden="true">
              !
            </span>
            <span>
              {t('grade1Books.common.wrong')} {t(q.explainKey, q.explainParams)} {phase === 'retry' ? t('grade1Books.common.tryAgain') : ''}
            </span>
          </p>
        )}
      </div>
    </section>
  );
}
