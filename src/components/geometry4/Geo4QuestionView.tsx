import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { TrainingQuestionRenderProps } from '../../training/components/TrainingPlayScreen';
import { MathText } from '../MathText';
import { encodeGridPoints, encodeIds, type Evaluation, type Geo4Question } from '../../geometry4/question';
import { segmentKey } from '../../geometry4/math';
import { ltr } from '../../geometry4/format';
import { GeoCanvas, type DrawnSegment } from './GeoCanvas';
import { ComposeBlock } from './ComposeBlock';
import { RectsBlock } from './units/area/RectsBlock';
import { CellsBlock, TraceBlock } from './units/perimeter/PerimeterBlocks';
import { AxesBlock, FigureWithTool, MultiBlock, SymGridBlock, TurnBlock } from './units/symmetry/SymBlocks';
import { SymFigure } from './units/symmetry/SymFigure';
import { CellGridFigure } from '../geometry/grid/CellGridFigure';
import { PanelsFigure, ShapeIcon } from './units/cuboids/CuboidFigures';
import { QuestionSolids, SolidPickBlock } from './units/cuboids/CuboidBlocks';
import { FoldReveal, NetSlotsBlock, OptionFigure, QuestionNets } from './units/nets/NetBlocks';
import { DimsBlock, StackBlock } from './units/volume/VolumeBlocks';
import { MatchBlock } from './MatchBlock';
import { MatrixBlock } from './MatrixBlock';
import type { BlockProps } from './blockTypes';
import './Geo4QuestionView.css';

/**
 * Renders any Grade 4 geometry question: the instruction, the figure, the
 * right kind of answer control, and (after answering) feedback that explains
 * the idea and marks the figure. All correctness comes from `question.evaluate`.
 */
export function Geo4QuestionView({ question, phase, lastAnswer, submit }: TrainingQuestionRenderProps<Geo4Question>) {
  const q = question.payload!;
  const { t } = useTranslation();
  const answered = phase === 'feedback' || phase === 'retry';
  // Feedback marks stay until the student edits their answer.
  const [editedAfter, setEditedAfter] = useState<string | null>(null);
  const evaluation: Evaluation | null = useMemo(
    () => (answered && lastAnswer ? q.evaluate(lastAnswer.value) : null),
    [answered, lastAnswer, q],
  );
  const showMarks = evaluation !== null && editedAfter !== lastAnswer?.value;
  const marks = showMarks ? (evaluation?.marks ?? {}) : {};
  const locked = phase === 'feedback';
  const block: BlockProps = { question: q, locked, marks, submit, onEdit: () => lastAnswer && setEditedAfter(lastAnswer.value) };

  // Letters/numbers are isolated LTR; `i18n:<key>` values (names) are translated instead.
  const resolve = (v: string | number) => (typeof v === 'string' ? (v.startsWith('i18n:') ? t(v.slice(5)) : ltr(v)) : v);
  const params = Object.fromEntries(Object.entries(q.promptParams ?? {}).map(([k, v]) => [k, resolve(v)]));

  return (
    <section className="geo4-q" data-testid="geo4-question" data-family={q.family} data-type={q.response.type}>
      <p className="geo4-prompt">{t(q.promptKey, params)}</p>
      {q.noteKey && <p className="geo4-note">{t(q.noteKey)}</p>}
      <QuestionNets question={q} />
      {renderBlock(block)}
      {answered && <FoldReveal question={q} />}
      {answered && evaluation && showMarks && (
        <p className={`geo4-feedback ${evaluation.correct ? 'is-correct' : 'is-wrong'}`} role="status" aria-live="polite" data-testid="geo4-feedback">
          <span className="geo4-feedback-icon" aria-hidden="true">{evaluation.correct ? '✓' : '✕'}</span>
          {t(evaluation.messageKey, Object.fromEntries(Object.entries(evaluation.messageParams ?? {}).map(([k, v]) => [k, resolve(v)])))}
          {!evaluation.correct && phase === 'retry' && <span className="geo4-retry"> {t('geometry4.common.tryAgain')}</span>}
        </p>
      )}
    </section>
  );
}

function renderBlock(block: BlockProps) {
  const type = block.question.response.type;
  switch (type) {
    case 'choice':
      return <ChoiceBlock {...block} />;
    case 'select':
      return <SelectBlock {...block} />;
    case 'draw':
      return <DrawBlock {...block} />;
    case 'grid':
      return <GridBlock {...block} />;
    case 'count':
      return <CountBlock {...block} />;
    case 'match':
      return <MatchBlock {...block} />;
    case 'matrix':
      return <MatrixBlock {...block} />;
    case 'compose':
      return <ComposeBlock {...block} />;
    case 'rects':
      return <RectsBlock {...block} />;
    case 'cells':
      return <CellsBlock {...block} />;
    case 'trace':
      return <TraceBlock {...block} />;
    case 'symgrid':
      return <SymGridBlock {...block} />;
    case 'axes':
      return <AxesBlock {...block} />;
    case 'multi':
      return <MultiBlock {...block} />;
    case 'turn':
      return <TurnBlock {...block} />;
    case 'solid':
      return <SolidPickBlock {...block} />;
    case 'netslots':
      return <NetSlotsBlock {...block} />;
    case 'dims':
      return <DimsBlock {...block} />;
    case 'plan':
      return <StackBlock {...block} />;
    default:
      return null;
  }
}

function useNames() {
  const { t } = useTranslation();
  return (id: string) => (/^[A-Za-z]{1,2}-[A-Za-z]{1,2}$/.test(id) ? id.replace('-', '') : id) || t('geometry4.common.object');
}

function ChoiceBlock({ question: q, locked, marks, submit, onEdit }: BlockProps) {
  const { t } = useTranslation();
  if (q.response.type !== 'choice') return null;
  const { options, columns = options.length > 3 ? 2 : 1 } = q.response;
  return (
    <>
      {q.scene && <GeoCanvas scene={q.scene} label={t(q.promptKey)} marks={marks} />}
      {q.figure && <CellGridFigure figure={q.figure} label={t('geometry4.area.figureLabel')} />}
      {q.symFigure && <FigureWithTool question={q} marks={marks} />}
      <QuestionSolids question={q} />
      <div className="geo4-options" data-columns={columns}>
        {options.map((option) => (
          <button
            key={option.id}
            type="button"
            className="geo4-option"
            data-testid={`geo4-option-${option.id}`}
            disabled={locked}
            onClick={() => {
              onEdit();
              submit(option.id);
            }}
          >
            {option.scene && <GeoCanvas scene={option.scene} label={option.label ?? option.id} className="geo4-thumb" />}
            {option.sym && <SymFigure fig={option.sym} label={t('geometry4.symmetry.optionLabel', { name: option.label ?? option.id })} className="sf-thumb" testId={`sym-opt-${option.id}`} />}
            {option.icon && <ShapeIcon id={option.icon} />}
            {option.panels && <PanelsFigure panels={option.panels} label={t('geometry4.cuboids.panelsOption', { name: option.label ?? option.id })} compact />}
            <OptionFigure option={option} />
            {option.labelKey && <span>{t(option.labelKey)}</span>}
            {option.label && <MathText>{option.label}</MathText>}
            {option.unit && <span className="geo4-option-unit">{t(option.unit)}</span>}
          </button>
        ))}
      </div>
    </>
  );
}

function SelectBlock({ question: q, locked, marks, submit, onEdit }: BlockProps) {
  const { t } = useTranslation();
  const nameOf = useNames();
  const [selected, setSelected] = useState<string[]>([]);
  if (q.response.type !== 'select' || !q.scene) return null;
  const { target, max } = q.response;
  const toggle = (id: string) => {
    onEdit();
    setSelected((current) => {
      if (current.includes(id)) return current.filter((x) => x !== id);
      if (max === 1) return [id];
      if (max !== undefined && current.length >= max) return current;
      return [...current, id];
    });
  };
  return (
    <>
      <GeoCanvas scene={q.scene} label={t(q.promptKey)} interaction={{ mode: 'select', target, selected, onToggle: toggle, disabled: locked }} marks={marks} nameOf={nameOf} />
      <div className="geo4-actions">
        <button type="button" className="geo4-secondary" disabled={locked || selected.length === 0} onClick={() => { onEdit(); setSelected([]); }}>
          {t('geometry4.common.clear')}
        </button>
        <button type="button" className="geo4-primary" data-testid="geo4-check" disabled={locked || selected.length === 0} onClick={() => submit(encodeIds(selected))}>
          {t('geometry4.common.check')}
        </button>
      </div>
    </>
  );
}

function DrawBlock({ question: q, locked, marks, submit, onEdit }: BlockProps) {
  const { t } = useTranslation();
  const nameOf = useNames();
  const [drawn, setDrawn] = useState<DrawnSegment[]>([]);
  const [active, setActive] = useState<string | null>(null);
  if (q.response.type !== 'draw' || !q.scene) return null;
  const max = q.response.max;
  const onVertex = (id: string) => {
    onEdit();
    if (active === null) return setActive(id);
    if (active === id) return setActive(null);
    const key = segmentKey(active, id);
    setActive(null);
    // Tapping the same two vertices again takes the segment away (toggle); AC and CA are one segment.
    setDrawn((current) => {
      if (current.some((s) => s.key === key)) return current.filter((s) => s.key !== key);
      return max !== undefined && current.length >= max ? current : [...current, { key, a: active, b: id }];
    });
  };
  const removeSegment = (key: string) => {
    onEdit();
    setDrawn((current) => current.filter((s) => s.key !== key));
  };
  const drawnShown: DrawnSegment[] = drawn;
  return (
    <>
      <p className="geo4-hint">{active ? t('geometry4.common.drawPickSecond', { vertex: ltr(nameOf(active)) }) : t('geometry4.common.drawPickFirst')}</p>
      <GeoCanvas scene={q.scene} label={t(q.promptKey)} interaction={{ mode: 'draw', activeVertex: active, onVertex, disabled: locked }} drawn={drawnShown} marks={marks} nameOf={nameOf} />
      <p className="geo4-note" data-testid="geo4-draw-hint">{t('g4g01.draw.removeHint')}</p>
      <div className="geo4-drawn" role="group" aria-label={t('g4g01.draw.listLabel')} data-testid="geo4-drawn-list">
        {drawn.length === 0 && <span className="geo4-drawn-empty">{t('g4g01.draw.listEmpty')}</span>}
        {drawn.map((s) => (
          <button
            key={s.key}
            type="button"
            className="geo4-chip"
            disabled={locked}
            data-testid={`geo4-drawn-${s.key}`}
            aria-label={t('g4g01.draw.remove', { segs: nameOf(s.key) })}
            onClick={() => removeSegment(s.key)}
          >
            <span dir="ltr">{nameOf(s.key)}</span>
            <span aria-hidden="true"> ✕</span>
          </button>
        ))}
      </div>
      <div className="geo4-actions">
        <button type="button" className="geo4-secondary" data-testid="geo4-undo" disabled={locked || (drawn.length === 0 && active === null)} onClick={() => { onEdit(); if (active) setActive(null); else setDrawn((c) => c.slice(0, -1)); }}>
          {t('geometry4.common.undo')}
        </button>
        <button type="button" className="geo4-secondary" data-testid="geo4-reset" disabled={locked || (drawn.length === 0 && active === null)} onClick={() => { onEdit(); setDrawn([]); setActive(null); }}>
          {t('geometry4.common.reset')}
        </button>
        <button type="button" className="geo4-primary" data-testid="geo4-check" disabled={locked || drawn.length === 0} onClick={() => submit(encodeIds(drawn.map((s) => s.key)))}>
          {t('geometry4.common.check')}
        </button>
      </div>
    </>
  );
}

function GridBlock({ question: q, locked, marks, submit, onEdit }: BlockProps) {
  const { t } = useTranslation();
  const [picked, setPicked] = useState<{ x: number; y: number }[]>([]);
  if (q.response.type !== 'grid' || !q.scene) return null;
  const { minPoints, maxPoints, closed = true } = q.response;
  const onPick = (x: number, y: number) => {
    onEdit();
    setPicked((current) => {
      const last = current[current.length - 1];
      if (last && last.x === x && last.y === y) return current.slice(0, -1); // tap the last point again to undo it
      if (current.some((p) => p.x === x && p.y === y) || current.length >= maxPoints) return current;
      return [...current, { x, y }];
    });
  };
  return (
    <>
      <p className="geo4-hint">{t('geometry4.common.gridHint')}</p>
      <GeoCanvas scene={q.scene} label={t(q.promptKey)} interaction={{ mode: 'grid', picked, closed, onPick, disabled: locked }} marks={marks} />
      <div className="geo4-actions">
        <button type="button" className="geo4-secondary" data-testid="geo4-undo" disabled={locked || picked.length === 0} onClick={() => { onEdit(); setPicked((c) => c.slice(0, -1)); }}>
          {t('geometry4.common.undo')}
        </button>
        <button type="button" className="geo4-secondary" data-testid="geo4-reset" disabled={locked || picked.length === 0} onClick={() => { onEdit(); setPicked([]); }}>
          {t('geometry4.common.reset')}
        </button>
        <button type="button" className="geo4-primary" data-testid="geo4-check" disabled={locked || picked.length < minPoints} onClick={() => submit(encodeGridPoints(picked))}>
          {t('geometry4.common.check')}
        </button>
      </div>
    </>
  );
}

function CountBlock({ question: q, locked, submit, onEdit, marks }: BlockProps) {
  const { t } = useTranslation();
  const [text, setText] = useState('');
  if (q.response.type !== 'count') return null;
  return (
    <>
      {q.scene && <GeoCanvas scene={q.scene} label={t(q.promptKey)} marks={marks} />}
      {q.figure && <CellGridFigure figure={q.figure} label={t('geometry4.area.figureLabel')} />}
      {q.symFigure && <FigureWithTool question={q} marks={marks} />}
      <QuestionSolids question={q} />
      <form
        className="geo4-count"
        onSubmit={(event) => {
          event.preventDefault();
          if (/^\d+$/.test(text.trim())) submit(String(Number(text.trim())));
        }}
      >
        <input
          className="geo4-count-input"
          data-testid="geo4-count-input"
          inputMode="numeric"
          pattern="[0-9]*"
          dir="ltr"
          aria-label={t('geometry4.common.countLabel')}
          placeholder="?"
          value={text}
          disabled={locked}
          onChange={(event) => {
            onEdit();
            // as many digits as the largest answer the question accepts (three, unless the question says more)
            setText(event.target.value.replace(/[^\d]/g, '').slice(0, String(q.response.type === 'count' ? (q.response.max ?? 999) : 999).length));
          }}
        />
        {q.response.unit && (
          <span className="geo4-unit" dir="ltr" data-testid="geo4-count-unit">
            {q.response.unit.startsWith('i18n:') ? t(q.response.unit.slice(5)) : q.response.unit}
          </span>
        )}
        <button type="submit" className="geo4-primary" data-testid="geo4-check" disabled={locked || !/^\d+$/.test(text)}>
          {t('geometry4.common.check')}
        </button>
      </form>
    </>
  );
}
