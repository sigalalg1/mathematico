import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Stepper } from '../../../solids/Stepper';
import { VoxelViewer } from '../../../solids/VoxelViewer';
import { QuestionSolids } from '../cuboids/CuboidBlocks';
import { encodeDims } from '../../../../geometry4/units/volume/common';
import { ltr } from '../../../../geometry4/format';
import { emptyPlan, encodePlan, planTotal, planVoxels, stepColumn, type Plan } from '../../../../geometry/solids';
import { YAWS } from '../../../../geometry/solids';
import type { BlockProps } from '../../blockTypes';
import './volume.css';

/** Build a box with three steppers: any box that matches the description is accepted by the question, never one stored answer. */
export function DimsBlock({ question: q, locked, submit, onEdit }: BlockProps) {
  const { t } = useTranslation();
  const response = q.response;
  const [dims, setDims] = useState<[number, number, number]>([1, 1, 1]);
  if (response.type !== 'dims') return null;
  const names = [t('geometry4.volume.edge.l'), t('geometry4.volume.edge.w'), t('geometry4.volume.edge.h')];
  const unit = response.unit ? (response.unit.startsWith('i18n:') ? t(response.unit.slice(5)) : response.unit) : '';
  const set = (axis: number, n: number) => {
    onEdit();
    setDims((d) => d.map((v, i) => (i === axis ? n : v)) as [number, number, number]);
  };
  return (
    <>
      <QuestionSolids question={q} />
      <div className="cb-steppers" data-testid="dims-builder">
        {names.map((name, axis) => (
          <Stepper key={axis} id={`dims-${axis}`} label={name} value={dims[axis]} set={(n) => set(axis, n)} min={response.min} max={response.max} unit={unit} />
        ))}
      </div>
      <p className="cb-fact" role="status" data-testid="dims-product">
        {t('geometry4.volume.ui.product', { dims: ltr(dims.join(' × ')), n: dims[0] * dims[1] * dims[2] })}
      </p>
      <div className="geo4-actions">
        <button type="button" className="geo4-secondary" data-testid="geo4-reset" disabled={locked || dims.every((d) => d === 1)} onClick={() => { onEdit(); setDims([1, 1, 1]); }}>
          {t('geometry4.common.reset')}
        </button>
        <button type="button" className="geo4-primary" data-testid="geo4-check" disabled={locked} onClick={() => submit(encodeDims(dims))}>
          {t('geometry4.common.check')}
        </button>
      </div>
    </>
  );
}

/**
 * Build a solid of unit cubes on a small floor: tap a column to add a cube on top, switch to remove to take one off. A column
 * stands on the floor, so nothing floats. Undo and reset work; any solid that matches the question is accepted.
 */
export function StackBlock({ question: q, locked, submit, onEdit }: BlockProps) {
  const { t } = useTranslation();
  const response = q.response;
  const [history, setHistory] = useState<Plan[]>([]);
  const [removing, setRemoving] = useState(false);
  const [plan, setPlan] = useState<Plan>(() => (response.type === 'plan' ? emptyPlan(response.cols, response.rows) : []));
  if (response.type !== 'plan') return null;
  const { cols, rows, maxHeight } = response;
  const total = planTotal(plan);
  const apply = (row: number, col: number) => {
    onEdit();
    const next = stepColumn(plan, row, col, removing ? -1 : 1, maxHeight);
    if (next[row][col] === plan[row][col]) return;
    setHistory((h) => [...h, plan]);
    setPlan(next);
  };
  return (
    <>
      <div className="cv-modes" role="group" aria-label={t('geometry4.volume.ui.stackMode')}>
        {[false, true].map((remove) => (
          <button key={String(remove)} type="button" className="cv-btn" aria-pressed={removing === remove} data-testid={`stack-mode-${remove ? 'remove' : 'add'}`} disabled={locked} onClick={() => setRemoving(remove)}>
            {t(`geometry4.volume.ui.${remove ? 'removeCube' : 'addCube'}`)}
          </button>
        ))}
      </div>
      <div className="vb-floor" role="group" aria-label={t('geometry4.volume.ui.floor')} style={{ gridTemplateColumns: `repeat(${cols}, 3.25rem)` }} data-testid="stack-floor">
        {Array.from({ length: rows }, (_, row) =>
          Array.from({ length: cols }, (_, col) => (
            <button
              key={`${row}-${col}`}
              type="button"
              className="vb-cell"
              data-testid={`stack-cell-${row}-${col}`}
              disabled={locked}
              aria-label={t('geometry4.volume.ui.cell', { row: rows - row, col: col + 1, h: plan[row][col] })}
              onClick={() => apply(row, col)}
            >
              {plan[row][col]}
            </button>
          )),
        )}
      </div>
      {total > 0 ? <VoxelViewer cells={planVoxels(plan)} initialView={{ yaw: YAWS[0], pitch: 25 }} layers={false} testId="stack-viewer" /> : <p className="cb-pick-hint">{t('geometry4.volume.ui.emptyStack')}</p>}
      <p className="cb-fact" role="status" data-testid="stack-count">
        {t('geometry4.volume.ui.stackCount', { n: total })}
      </p>
      <div className="geo4-actions">
        <button type="button" className="geo4-secondary" data-testid="geo4-undo" disabled={locked || history.length === 0} onClick={() => { onEdit(); setPlan(history[history.length - 1]); setHistory((h) => h.slice(0, -1)); }}>
          {t('geometry4.common.undo')}
        </button>
        <button type="button" className="geo4-secondary" data-testid="geo4-reset" disabled={locked || total === 0} onClick={() => { onEdit(); setHistory((h) => [...h, plan]); setPlan(emptyPlan(cols, rows)); }}>
          {t('geometry4.common.reset')}
        </button>
        <button type="button" className="geo4-primary" data-testid="geo4-check" disabled={locked || total === 0} onClick={() => submit(encodePlan(plan))}>
          {t('geometry4.common.check')}
        </button>
      </div>
    </>
  );
}
