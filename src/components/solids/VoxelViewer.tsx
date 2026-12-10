import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { SolidView } from '../signedNumbers/SolidView';
import { YAWS, type SolidFigure, type View, type Voxel } from '../../signedNumbers/solids/solidModel';
import { countVoxels, layerCounts } from '../../geometry/solids/voxels';
import './CuboidViewer.css';

export interface VoxelViewerProps {
  cells: Voxel[];
  /** The way it is first drawn; the student can turn it in steps of 90 degrees. */
  initialView: View;
  /** Heights of the columns, printed under the picture (the plan stays as in the first view). */
  plan?: number[][];
  accent?: Voxel[];
  /** Offer the layer slider (show the floor layer, then one more, ...). Default true. */
  layers?: boolean;
  /** Say how many cubes are in view. Off in a counting question: the number is the answer. */
  showCount?: boolean;
  testId?: string;
}

const yawStep = (yaw: number, by: number): number => YAWS[(YAWS.indexOf(yaw) + by + YAWS.length * 4) % YAWS.length];
const nearestYaw = (yaw: number): number => YAWS.reduce((best, y) => (Math.abs(y - yaw) < Math.abs(best - yaw) ? y : best), YAWS[0]);

/**
 * A solid of unit cubes for both grades (G4G-08): turn it by 90 degrees, and show it layer by layer from the floor up. Only
 * the cubes of the solid are drawn (each face once, hidden cubes behind others are not drawn separately), so a large solid
 * stays light. Pure presentation over the shared voxel model: what is counted is the cell list, never the picture.
 */
export function VoxelViewer({ cells, initialView, plan, accent, layers = true, showCount = false, testId = 'voxel-viewer' }: VoxelViewerProps) {
  const { t } = useTranslation();
  const start: View = { yaw: nearestYaw(initialView.yaw), pitch: initialView.pitch };
  const [view, setView] = useState<View>(start);
  const perLayer = useMemo(() => layerCounts(cells), [cells]);
  const [upTo, setUpTo] = useState<number | null>(null);
  const shownLayers = Math.min(upTo ?? perLayer.length, perLayer.length);
  const shown = useMemo(() => cells.filter((c) => c[2] < shownLayers), [cells, shownLayers]);
  const all = shownLayers >= perLayer.length;
  const figure: SolidFigure = {
    kind: 'voxels',
    cells: shown,
    view,
    ...(accent ? { accent } : {}),
    ...(plan && all ? { plan } : {}),
    summary: 'solids.voxel.summary',
  };
  const turned = view.yaw !== start.yaw;
  return (
    <div className="cv" data-testid={testId} data-yaw={view.yaw} data-layers={shownLayers}>
      {shown.length > 0 && <SolidView figure={figure} testId={`${testId}-figure`} />}
      {plan && turned && all && <p className="cb-pick-hint" data-testid="voxel-plan-turned">{t('solids.voxel.planFixed')}</p>}
      <div className="cv-controls" role="group" aria-label={t('solids.viewer.controls')}>
        <button type="button" className="cv-btn" data-testid="vv-left" onClick={() => setView({ ...view, yaw: yawStep(view.yaw, -1) })}>
          <span aria-hidden="true">⟲ </span>
          {t('solids.viewer.turnLeft')}
        </button>
        <button type="button" className="cv-btn" data-testid="vv-right" onClick={() => setView({ ...view, yaw: yawStep(view.yaw, 1) })}>
          <span aria-hidden="true">⟳ </span>
          {t('solids.viewer.turnRight')}
        </button>
        <button type="button" className="cv-btn" data-testid="vv-reset" onClick={() => { setView(start); setUpTo(null); }}>
          {t('solids.viewer.resetView')}
        </button>
      </div>
      {layers && perLayer.length > 1 && (
        <div className="cv-controls" role="group" aria-label={t('solids.voxel.layersLabel')}>
          <button type="button" className="cv-btn" data-testid="vv-less" disabled={shownLayers <= 1} onClick={() => setUpTo(shownLayers - 1)}>
            {t('solids.voxel.fewerLayers')}
          </button>
          <span className="cb-step-value" data-testid="vv-layers" dir="ltr">
            {t('solids.voxel.layersShown', { k: shownLayers, n: perLayer.length })}
          </span>
          <button type="button" className="cv-btn" data-testid="vv-more" disabled={all} onClick={() => setUpTo(shownLayers + 1)}>
            {t('solids.voxel.moreLayers')}
          </button>
        </div>
      )}
      {showCount && (
        <p className="cb-fact" role="status" data-testid="vv-count">
          {t('solids.voxel.count', { n: countVoxels(shown) })}
        </p>
      )}
    </div>
  );
}
