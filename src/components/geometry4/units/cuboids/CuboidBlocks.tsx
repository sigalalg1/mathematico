import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CuboidViewer } from '../../../solids/CuboidViewer';
import { VoxelViewer } from '../../../solids/VoxelViewer';
import type { PickKind, SolidSegment } from '../../../signedNumbers/SolidView';
import { encodeIds, type Geo4Question, type SolidSpec } from '../../../../geometry4/question';
import { segmentId, segmentName, vertexLetter } from '../../../../geometry/solids';
import { ltr } from '../../../../geometry4/format';
import type { BlockProps } from '../../blockTypes';
import { PanelsFigure, RoomPlan } from './CuboidFigures';

const viewerProps = (solid: SolidSpec) => ({
  dims: solid.dims,
  initialView: solid.view,
  initialMode: solid.mode,
  labels: solid.labels,
  highlightEdges: solid.highlightEdges,
  unitGrid: solid.unitGrid,
  tintFaces: solid.tintFaces,
  letters: solid.letters,
  drawDims: solid.drawDims,
  water: solid.water,
});

/** The figures a choice or count question may carry: an interactive solid to turn and look at, six panels, a room plan. */
export function QuestionSolids({ question: q }: { question: Geo4Question }) {
  const { t } = useTranslation();
  return (
    <>
      {q.solid && <CuboidViewer {...viewerProps(q.solid)} segments={q.solid.segments} testId="cuboid-viewer" />}
      {q.voxels && <VoxelViewer cells={q.voxels.cells} initialView={q.voxels.view} plan={q.voxels.plan} accent={q.voxels.accent} testId="voxel-viewer" />}
      {q.panels && <PanelsFigure panels={q.panels} label={t('geometry4.cuboids.panelsLabel')} />}
      {q.room && <RoomPlan figure={q.room} />}
    </>
  );
}

/** Pick faces, edges or vertices on the solid, or build segments between two vertices. The selection is local state, apart from the camera. */
export function SolidPickBlock({ question: q, locked, marks, submit, onEdit }: BlockProps) {
  const { t } = useTranslation();
  const [selected, setSelected] = useState<string[]>([]);
  const [active, setActive] = useState<string | null>(null);
  if (q.response.type !== 'solid' || !q.solid) return null;
  const { kind, max } = q.response;

  const add = (current: string[], id: string): string[] => {
    if (current.includes(id)) return current.filter((x) => x !== id);
    if (max !== undefined && current.length >= max) return max === 1 ? [id] : current;
    return [...current, id];
  };
  const onToggle = (_: PickKind, id: string) => {
    onEdit();
    if (kind !== 'segment') return setSelected((current) => add(current, id));
    if (active === null) return setActive(id);
    // the same vertex twice is not a segment: the second tap on it only cancels the first
    if (active === id) return setActive(null);
    const segment = segmentId(active, id);
    setActive(null);
    setSelected((current) => add(current, segment));
  };

  const segments: SolidSegment[] =
    kind === 'segment'
      ? [
          ...selected.map((id): SolidSegment => ({ id, tone: marks[id] === 'wrong' ? 'warn' : 'accent' })),
          ...Object.entries(marks)
            .filter(([id, mark]) => mark === 'missing' && !selected.includes(id))
            .map(([id]): SolidSegment => ({ id, tone: 'main' })),
        ]
      : [];
  const hint =
    kind === 'segment'
      ? active
        ? t('solids.pick.segmentSecond', { v: ltr(vertexLetter(active)) })
        : t('solids.pick.segmentFirst')
      : t(`solids.pick.${kind}`);

  return (
    <>
      <p className="cb-pick-hint" data-testid="solid-hint">{hint}</p>
      <CuboidViewer
        {...viewerProps(q.solid)}
        segments={segments}
        testId="cuboid-viewer"
        selection={{
          kinds: [kind === 'segment' ? 'vertex' : kind],
          selected: kind === 'segment' ? [] : selected,
          marks: kind === 'segment' ? undefined : marks,
          active,
          onToggle,
          disabled: locked,
        }}
      />
      {kind === 'segment' && (
        <div className="cb-segments" role="group" aria-label={t('solids.pick.segmentsLabel')} data-testid="solid-segments">
          {selected.length === 0 && <span className="geo4-drawn-empty">{t('solids.pick.segmentsEmpty')}</span>}
          {selected.map((id) => (
            <button
              key={id}
              type="button"
              className="geo4-chip"
              disabled={locked}
              data-testid={`solid-seg-${id}`}
              aria-label={t('solids.pick.removeSegment', { s: segmentName(id) })}
              onClick={() => {
                onEdit();
                setSelected((current) => current.filter((x) => x !== id));
              }}
            >
              <span dir="ltr">{segmentName(id)}</span>
              <span aria-hidden="true"> ✕</span>
            </button>
          ))}
        </div>
      )}
      <div className="geo4-actions">
        <button
          type="button"
          className="geo4-secondary"
          data-testid="geo4-undo"
          disabled={locked || (selected.length === 0 && active === null)}
          onClick={() => {
            onEdit();
            if (active) setActive(null);
            else setSelected((current) => current.slice(0, -1));
          }}
        >
          {t('geometry4.common.undo')}
        </button>
        <button type="button" className="geo4-secondary" data-testid="geo4-reset" disabled={locked || (selected.length === 0 && active === null)} onClick={() => { onEdit(); setSelected([]); setActive(null); }}>
          {t('geometry4.common.reset')}
        </button>
        <button type="button" className="geo4-primary" data-testid="geo4-check" disabled={locked || selected.length === 0} onClick={() => submit(encodeIds(selected))}>
          {t('geometry4.common.check')}
        </button>
      </div>
    </>
  );
}
