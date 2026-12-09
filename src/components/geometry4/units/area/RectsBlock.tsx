import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { RectBoard, type BoardMark } from '../../../geometry/grid/RectBoard';
import {
  allCells,
  emptyDraw,
  encodePlan,
  makeModel,
  rectArea,
  removeRect,
  resetDraw,
  tapToDraw,
  undoDraw,
  type DrawState,
} from '../../../../geometry/grid';
import { ltr } from '../../../../geometry4/format';
import type { BlockProps } from '../../blockTypes';
import './AreaUnit.css';

/** Answer control for `rects` questions: draw rooms or parts on the grid (two taps per rectangle), then check. */
export function RectsBlock({ question: q, locked, marks, submit, onEdit }: BlockProps) {
  const { t } = useTranslation();
  const response = q.response.type === 'rects' ? q.response : null;
  const grid = useMemo(() => ({ cols: response?.cols ?? 1, rows: response?.rows ?? 1 }), [response]);
  const model = useMemo(() => {
    const fixed = new Set(response?.locked ?? []);
    const blank = new Set<string>();
    if (response?.target) {
      const target = new Set(response.target);
      for (const key of allCells(grid)) if (!target.has(key)) blank.add(key);
    }
    return { model: makeModel(grid, [...fixed, ...blank]), fixed, blank };
  }, [response, grid]);
  const [draw, setDraw] = useState<DrawState>(emptyDraw);
  const [active, setActive] = useState<string | null>(response?.slots[0]?.id ?? null);
  const [problem, setProblem] = useState<'locked' | 'outside' | null>(null);
  if (!response) return null;
  const slotIds = response.slots.map((s) => s.id);
  const showArea = response.showArea !== false;

  const resolve = (v: string | number) => (typeof v === 'string' ? (v.startsWith('i18n:') ? t(v.slice(5)) : ltr(v)) : v);
  const nextFree = (rects: DrawState['rects'], after: string | null): string | null => {
    const start = after === null ? 0 : slotIds.indexOf(after) + 1;
    const order = [...slotIds.slice(start), ...slotIds.slice(0, start)];
    return order.find((id) => rects[id] === undefined) ?? after;
  };
  const apply = (next: DrawState) => {
    onEdit();
    setProblem(null);
    setDraw(next);
  };

  const onTap = (cell: { c: number; r: number }) => {
    if (active === null) return;
    const step = tapToDraw(model.model, draw, active, cell);
    onEdit();
    setProblem(step.error ?? null);
    setDraw(step.state);
    if (step.made) setActive(nextFree(step.state.rects, active));
  };

  const markOf = Object.fromEntries(Object.entries(marks).filter(([id]) => slotIds.includes(id))) as Record<string, BoardMark>;
  const badges = Object.fromEntries(slotIds.map((id, i) => [id, String(i + 1)]));
  const placed = Object.keys(draw.rects).length;
  const status = draw.anchor ? t('geometry4.area.board.second') : t('geometry4.area.board.first');
  const isNamed = response.slots.some((s) => s.nameKey);

  return (
    <>
      <p className="geo4-hint" data-testid="board-hint">{t('geometry4.area.board.hint')}</p>
      <RectBoard
        grid={grid}
        locked={model.fixed}
        void={model.blank}
        rects={draw.rects}
        slots={slotIds}
        badges={badges}
        activeSlot={active}
        anchor={draw.anchor}
        marks={markOf}
        disabled={locked}
        label={t('geometry4.area.board.label')}
        onTap={onTap}
      />
      <p className={`geo4-note area-status${problem ? ' is-problem' : ''}`} role="status" aria-live="polite" data-testid="board-status">
        {problem ? t(`geometry4.area.board.problem.${problem}`) : status}
      </p>
      <ul className="area-slots" data-testid="board-slots" aria-label={t(isNamed ? 'geometry4.area.board.roomsLabel' : 'geometry4.area.board.partsLabel')}>
        {response.slots.map((slot, i) => {
          const rect = draw.rects[slot.id];
          return (
            <li key={slot.id} className={`area-slot area-slot-${i % 6}${active === slot.id ? ' is-active' : ''}`} data-testid={`slot-${slot.id}`}>
              <button
                type="button"
                className="area-slot-pick"
                aria-pressed={active === slot.id}
                disabled={locked}
                data-testid={`slot-pick-${slot.id}`}
                onClick={() => {
                  setActive(slot.id);
                  setProblem(null);
                  if (draw.anchor) setDraw({ ...draw, anchor: null });
                }}
              >
                <span className="area-slot-badge" aria-hidden="true">{i + 1}</span>
                <span className="area-slot-name">{slot.nameKey ? t(slot.nameKey) : t('geometry4.area.board.part', { n: i + 1 })}</span>
              </button>
              {slot.rules && slot.rules.length > 0 && (
                <span className="area-slot-rules">
                  {slot.rules
                    .map((rule) => t(rule.key, Object.fromEntries(Object.entries(rule.params ?? {}).map(([k, v]) => [k, resolve(v)]))))
                    .join(' · ')}
                </span>
              )}
              {rect && response.showPerimeter && (
                <span className="area-slot-size" dir="ltr" data-testid={`perimeter-${slot.id}`}>
                  {t('geometry4.perimeter.board.perimeter', { w: rect.w, h: rect.h, p: 2 * (rect.w + rect.h) })}
                </span>
              )}
              {rect && showArea && (
                <span className="area-slot-size" dir="ltr" data-testid={`size-${slot.id}`}>
                  {rect.w} × {rect.h} = {rectArea(rect)}
                  {response.unit ? ` ${response.unit.startsWith('i18n:') ? t(response.unit.slice(5)) : response.unit}` : ''}
                </span>
              )}
              {rect && !locked && (
                <button type="button" className="area-slot-remove" aria-label={t('geometry4.area.board.remove', { n: i + 1 })} data-testid={`remove-${slot.id}`} onClick={() => apply(removeRect(draw, slot.id))}>
                  ✕
                </button>
              )}
            </li>
          );
        })}
      </ul>
      <div className="geo4-actions">
        <button type="button" className="geo4-secondary" data-testid="geo4-undo" disabled={locked || (placed === 0 && !draw.anchor && draw.history.length === 0)} onClick={() => apply(undoDraw(draw))}>
          {t('geometry4.common.undo')}
        </button>
        <button type="button" className="geo4-secondary" data-testid="geo4-reset" disabled={locked || (placed === 0 && !draw.anchor)} onClick={() => { apply(resetDraw(draw)); setActive(slotIds[0] ?? null); }}>
          {t('geometry4.common.reset')}
        </button>
        <button type="button" className="geo4-primary" data-testid="geo4-check" disabled={locked || placed === 0} onClick={() => submit(encodePlan(draw.rects))}>
          {t('geometry4.common.check')}
        </button>
      </div>
    </>
  );
}
