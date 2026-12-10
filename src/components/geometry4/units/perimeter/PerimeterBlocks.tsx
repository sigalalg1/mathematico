import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { SelectGrid } from '../../../geometry/grid/SelectGrid';
import { TraceBoard } from '../../../geometry/grid/TraceBoard';
import {
  emptySelection,
  encodeCells,
  makeModel,
  parseEdgeKey,
  resetSelection,
  shapeFacts,
  toggleCell,
  undoSelection,
  type SelectionState,
} from '../../../../geometry/grid';
import type { BlockProps } from '../../blockTypes';
import './PerimeterUnit.css';

/** `build a shape` questions: tap squares (the engine's selection reducers), read the area and the perimeter, check. */
export function CellsBlock({ question: q, locked, submit, onEdit }: BlockProps) {
  const { t } = useTranslation();
  const response = q.response.type === 'cells' ? q.response : null;
  const model = useMemo(() => makeModel({ cols: response?.cols ?? 1, rows: response?.rows ?? 1 }, response?.locked ?? []), [response]);
  const [state, setState] = useState<SelectionState>(emptySelection);
  if (!response) return null;
  const facts = shapeFacts(state.selected);
  const apply = (next: SelectionState) => {
    onEdit();
    setState(next);
  };
  return (
    <>
      <p className="geo4-hint" data-testid="cells-hint">{t('geometry4.perimeter.cells.hint')}</p>
      <SelectGrid
        grid={model.grid}
        selected={state.selected}
        locked={model.locked}
        onToggle={(c, r) => !locked && apply(toggleCell(model, state, { c, r }))}
        label={t('geometry4.perimeter.cells.label')}
        cellLabel={(c, r, on) => t('geometry4.perimeter.cells.cell', { col: c + 1, row: r + 1, state: t(on ? 'geometry4.perimeter.cells.on' : 'geometry4.perimeter.cells.off') })}
      />
      {response.showStats !== false && (
        <p className="geo4-note perim-stats" role="status" aria-live="polite" data-testid="cells-stats">
          {t('geometry4.perimeter.cells.stats', { area: facts.area, perimeter: facts.perimeter })}
        </p>
      )}
      <div className="geo4-actions">
        <button type="button" className="geo4-secondary" data-testid="geo4-undo" disabled={locked || state.history.length === 0} onClick={() => apply(undoSelection(state))}>
          {t('geometry4.common.undo')}
        </button>
        <button type="button" className="geo4-secondary" data-testid="geo4-reset" disabled={locked || state.selected.size === 0} onClick={() => apply(resetSelection(state))}>
          {t('geometry4.common.reset')}
        </button>
        <button type="button" className="geo4-primary" data-testid="geo4-check" disabled={locked || state.selected.size === 0} onClick={() => submit(encodeCells(state.selected))}>
          {t('geometry4.common.check')}
        </button>
      </div>
    </>
  );
}

/** `trace the boundary` questions: tap the unit edges around the shape; the number of edges traced is shown. */
export function TraceBlock({ question: q, locked, marks, submit, onEdit }: BlockProps) {
  const { t } = useTranslation();
  const response = q.response.type === 'trace' ? q.response : null;
  const cells = useMemo(() => new Set(response?.cells ?? []), [response]);
  const [traced, setTraced] = useState<Set<string>>(new Set());
  if (!response) return null;
  const toggle = (key: string) => {
    onEdit();
    setTraced((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };
  return (
    <>
      <p className="geo4-hint" data-testid="trace-hint">{t(`geometry4.perimeter.trace.hint.${response.scope}`)}</p>
      <TraceBoard
        cells={cells}
        traced={traced}
        marks={marks}
        disabled={locked}
        label={t('geometry4.perimeter.trace.label')}
        edgeLabel={(key, on) => {
          const e = parseEdgeKey(key)!;
          return t(e.horizontal ? 'geometry4.perimeter.trace.edgeH' : 'geometry4.perimeter.trace.edgeV', { x: e.x + 1, y: e.y + 1, state: t(on ? 'geometry4.perimeter.trace.on' : 'geometry4.perimeter.trace.off') });
        }}
        onToggle={toggle}
      />
      <p className="geo4-note perim-stats" role="status" aria-live="polite" data-testid="trace-count">
        {t('geometry4.perimeter.trace.count', { n: traced.size })}
      </p>
      <div className="geo4-actions">
        <button type="button" className="geo4-secondary" data-testid="geo4-reset" disabled={locked || traced.size === 0} onClick={() => { onEdit(); setTraced(new Set()); }}>
          {t('geometry4.common.reset')}
        </button>
        <button type="button" className="geo4-primary" data-testid="geo4-check" disabled={locked || traced.size === 0} onClick={() => submit([...traced].sort().join(';'))}>
          {t('geometry4.common.check')}
        </button>
      </div>
    </>
  );
}
