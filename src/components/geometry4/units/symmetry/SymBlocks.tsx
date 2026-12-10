import { useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { BlockProps } from '../../blockTypes';
import { SymFigure } from './SymFigure';
import { BoardCells } from './SymBoard';
import { cellName, useBoardCells } from './symHooks';
import { ToolFigure, TurnTool } from './SymTools';
import { OptionFigure } from '../nets/NetBlocks';
import { encodeKeys } from '../../../../geometry4/units/symmetry/completion';
import './symmetry.css';

/** Pattern completion: tap squares (or triangles) to fill them; the cells given at the start stay. Keyboard: Tab to a cell, Enter or Space to toggle. */
export function SymGridBlock({ question: q, locked, marks, submit, onEdit }: BlockProps) {
  const { t } = useTranslation();
  const response = q.response.type === 'symgrid' ? q.response : null;
  const lattice = response?.lattice ?? 'square';
  const cells = useBoardCells(lattice, response?.cols ?? 0, response?.rows ?? 0, response?.region);
  const given = useMemo(() => new Set(response?.given ?? []), [response]);
  const [filled, setFilled] = useState<Set<string>>(() => new Set(response?.given ?? []));
  const [history, setHistory] = useState<Set<string>[]>([]);
  // The live pattern: taps that arrive faster than a re-render (a fast tapper, a test driver) must not overwrite each other.
  const live = useRef(filled);
  if (!response || !q.symFigure) return null;
  const change = (next: Set<string>) => {
    onEdit();
    const before = live.current;
    setHistory((h) => [...h, before]);
    live.current = next;
    setFilled(next);
  };
  const toggle = (key: string) => {
    if (locked || given.has(key)) return;
    const next = new Set(live.current);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    change(next);
  };
  const added = filled.size - given.size;
  const board = <BoardCells cells={cells} filled={filled} given={given} marks={marks} locked={locked} onToggle={toggle} nameOf={(key, index, on) => cellName(t, lattice, key, index, on)} />;
  return (
    <>
      <p className="geo4-hint" data-testid="sym-grid-hint">{t(lattice === 'square' ? 'geometry4.symmetry.ui.gridHintSquare' : 'geometry4.symmetry.ui.gridHintTri')}</p>
      <SymFigure fig={q.symFigure} label={t('geometry4.symmetry.ui.boardLabel')} className="sb" testId="sym-board" under={board} />
      <p className="geo4-note" role="status" aria-live="polite" data-testid="sym-grid-count">{t('geometry4.symmetry.ui.added', { n: added })}</p>
      <div className="geo4-actions">
        <button type="button" className="geo4-secondary" data-testid="geo4-undo" disabled={locked || history.length === 0} onClick={() => { onEdit(); live.current = history[history.length - 1]; setFilled(history[history.length - 1]); setHistory((h) => h.slice(0, -1)); }}>
          {t('geometry4.common.undo')}
        </button>
        <button type="button" className="geo4-secondary" data-testid="geo4-reset" disabled={locked || added === 0} onClick={() => change(new Set(given))}>
          {t('geometry4.common.reset')}
        </button>
        <button type="button" className="geo4-primary" data-testid="geo4-check" disabled={locked || added === 0} onClick={() => submit(encodeKeys(live.current, lattice))}>
          {t('geometry4.common.check')}
        </button>
      </div>
    </>
  );
}

/** Pick every mirror line among the drawn lines (or say that none is). Not revealed until Check. */
export function AxesBlock({ question: q, locked, marks, submit, onEdit }: BlockProps) {
  const { t } = useTranslation();
  const [picked, setPicked] = useState<Set<string>>(new Set());
  if (q.response.type !== 'axes' || !q.symFigure) return null;
  const toggle = (id: string) => {
    onEdit();
    setPicked((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };
  const labelOf = (id: string) => q.symFigure!.lines?.find((l) => l.id === id)?.label ?? id;
  return (
    <>
      <p className="geo4-hint" data-testid="axes-hint">{t('geometry4.symmetry.ui.axesHint')}</p>
      <SymFigure
        fig={q.symFigure}
        label={t('geometry4.symmetry.figureLabel')}
        marks={marks}
        lineTap={{ selected: picked, onToggle: toggle, disabled: locked, nameOf: (id, on) => t('geometry4.symmetry.ui.lineName', { name: labelOf(id), state: t(on ? 'geometry4.symmetry.ui.picked' : 'geometry4.symmetry.ui.notPicked') }) }}
      />
      <p className="geo4-note" role="status" aria-live="polite" data-testid="axes-count">{t('geometry4.symmetry.ui.pickedCount', { n: picked.size })}</p>
      <div className="geo4-actions">
        <button type="button" className="geo4-secondary" data-testid="geo4-reset" disabled={locked || picked.size === 0} onClick={() => { onEdit(); setPicked(new Set()); }}>
          {t('geometry4.common.reset')}
        </button>
        <button type="button" className="geo4-secondary" data-testid="axes-none" disabled={locked} onClick={() => submit('')}>
          {t('geometry4.symmetry.ui.noAxis')}
        </button>
        <button type="button" className="geo4-primary" data-testid="geo4-check" disabled={locked || picked.size === 0} onClick={() => submit([...picked].sort().join(','))}>
          {t('geometry4.common.check')}
        </button>
      </div>
    </>
  );
}

/** Pick every option that applies. Checking with nothing picked means "none of them". */
export function MultiBlock({ question: q, locked, marks, submit, onEdit }: BlockProps) {
  const { t } = useTranslation();
  const [picked, setPicked] = useState<Set<string>>(new Set());
  if (q.response.type !== 'multi') return null;
  const { options, columns = 4 } = q.response;
  const toggle = (id: string) => {
    onEdit();
    setPicked((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };
  return (
    <>
      {q.symFigure && <FigureWithTool question={q} marks={marks} />}
      <div className="sym-multi" data-columns={columns} role="group" aria-label={t('geometry4.symmetry.ui.multiLabel')}>
        {options.map((option) => (
          <button
            key={option.id}
            type="button"
            className={`sym-btn${marks[option.id] ? ` is-${marks[option.id]}` : ''}`}
            aria-pressed={picked.has(option.id)}
            disabled={locked}
            data-testid={`geo4-multi-${option.id}`}
            onClick={() => toggle(option.id)}
          >
            <OptionFigure option={option} />
            {option.label ?? (option.labelKey ? t(option.labelKey) : option.id)}
            {option.unit && <span className="geo4-option-unit"> {t(option.unit)}</span>}
          </button>
        ))}
      </div>
      <p className="geo4-note" data-testid="multi-hint">{t('geometry4.symmetry.ui.multiHint', { n: picked.size })}</p>
      <div className="geo4-actions">
        <button type="button" className="geo4-secondary" data-testid="geo4-reset" disabled={locked || picked.size === 0} onClick={() => { onEdit(); setPicked(new Set()); }}>
          {t('geometry4.common.reset')}
        </button>
        <button type="button" className="geo4-primary" data-testid="geo4-check" disabled={locked} onClick={() => submit([...picked].sort().join(','))}>
          {t('geometry4.common.check')}
        </button>
      </div>
    </>
  );
}

/** Turn the figure with the slider (snaps to the step; buttons and keyboard work too) and check the chosen angle. No match is shown until Check. */
export function TurnBlock({ question: q, locked, submit, onEdit }: BlockProps) {
  const { t } = useTranslation();
  const [deg, setDeg] = useState(0);
  if (q.response.type !== 'turn' || !q.symFigure) return null;
  return (
    <>
      <TurnTool fig={q.symFigure} label={t('geometry4.symmetry.figureLabel')} step={q.response.step} value={deg} disabled={locked} onChange={(d) => { onEdit(); setDeg(d); }} />
      <div className="geo4-actions">
        <button type="button" className="geo4-primary" data-testid="geo4-check" disabled={locked} onClick={() => submit(String(deg))}>
          {t('geometry4.common.check')}
        </button>
      </div>
    </>
  );
}

/** The figure of a question as a tool (turn slider or fold buttons) or a plain drawing. */
export function FigureWithTool({ question: q, marks }: { question: BlockProps['question']; marks: BlockProps['marks'] }) {
  const { t } = useTranslation();
  if (!q.symFigure) return null;
  return <ToolFigure fig={q.symFigure} label={t('geometry4.symmetry.figureLabel')} marks={marks} />;
}
