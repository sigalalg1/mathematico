import { useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { SolidView, type PickKind, type SolidMode, type SolidSegment, type SolidSelection } from '../signedNumbers/SolidView';
import { PITCHES, YAWS, type EdgeLabel, type SolidFigure, type Vec, type View } from '../../signedNumbers/solids/solidModel';
import { CUBOID_EDGES, CUBOID_FACES, VERTEX_IDS, vertexLetter } from '../../geometry/solids/cuboid';
import './CuboidViewer.css';

const ALL_MODES: SolidMode[] = ['solid', 'transparent', 'wireframe'];

export interface ViewerSelection extends Omit<SolidSelection, 'kinds'> {
  kinds: PickKind[];
  /** Also list every selectable element as a button (the keyboard and screen reader alternative; reaches hidden parts). Default true. */
  chips?: boolean;
}

export interface CuboidViewerProps {
  dims: Vec;
  initialView: View;
  /** The way the solid is first drawn; the student can change it among `modes`. */
  initialMode?: SolidMode;
  modes?: SolidMode[];
  labels?: EdgeLabel[];
  /** Letters A to H at the vertices (default true). */
  letters?: boolean;
  /** Edges (by letters, `AB`) drawn in the highlight style. */
  highlightEdges?: string[];
  segments?: SolidSegment[];
  unitGrid?: boolean;
  tintFaces?: boolean;
  selection?: ViewerSelection;
  /** The shown proportions when the drawing is not to scale. */
  drawDims?: Vec;
  /** G4G-08: water in the box up to this fraction of its height (the figure only shows the level; numbers are in the question). */
  water?: { fraction: number };
  testId?: string;
  /** Turn the camera controls off (a fixed picture). */
  fixed?: boolean;
  onViewChange?: (view: View) => void;
}

const yawStep = (yaw: number, by: number): number => YAWS[(YAWS.indexOf(yaw) + by + YAWS.length * 4) % YAWS.length];
const nearestYaw = (yaw: number): number => YAWS.reduce((best, y) => (Math.abs(y - yaw) < Math.abs(best - yaw) ? y : best), YAWS[0]);

/**
 * An interactive cuboid for both grades (G4G-06): discrete viewpoints (turn left or right by 90 degrees, from above
 * or below), reset, solid / transparent / wireframe, dimension labels, optional unit grid and tinted faces, and
 * selection of faces, edges and vertices. Camera, mode and selection are independent of any answer: the caller owns
 * the selection. The model, projection and hidden-part rules are the shared ones in `src/signedNumbers/solids`.
 */
export function CuboidViewer(props: CuboidViewerProps) {
  const { dims, initialView, modes = ALL_MODES, labels, letters = true, highlightEdges, segments, unitGrid, tintFaces, selection, drawDims, water, fixed, onViewChange } = props;
  const { t } = useTranslation();
  const start: View = { yaw: nearestYaw(initialView.yaw), pitch: initialView.pitch };
  const [view, setView] = useState<View>(start);
  const [mode, setMode] = useState<SolidMode>(props.initialMode ?? 'transparent');
  const drag = useRef<number | null>(null);
  const testId = props.testId ?? 'cuboid-viewer';

  const update = (next: View) => {
    setView(next);
    onViewChange?.(next);
  };
  const figure: SolidFigure = useMemo(
    () => ({
      kind: 'box',
      dims,
      view,
      summary: 'solids.viewer.summary',
      vertexLetters: letters,
      ...(labels ? { edgeLabels: labels } : {}),
      ...(highlightEdges ? { hiEdges: highlightEdges } : {}),
      ...(drawDims ? { drawDims } : {}),
      ...(water ? { water } : {}),
    }),
    [dims, view, letters, labels, highlightEdges, drawDims, water],
  );
  const kinds = selection?.kinds ?? [];

  return (
    <div className="cv" data-testid={testId} data-mode={mode} data-yaw={view.yaw} data-pitch={view.pitch}>
      <div
        className="cv-stage"
        onPointerDown={(event) => {
          if (!fixed) drag.current = event.clientX;
        }}
        onPointerMove={(event) => {
          if (fixed || drag.current === null) return;
          const dx = event.clientX - drag.current;
          if (Math.abs(dx) >= 56) {
            drag.current = event.clientX;
            update({ ...view, yaw: yawStep(view.yaw, dx > 0 ? -1 : 1) });
          }
        }}
        onPointerUp={() => {
          drag.current = null;
        }}
        onPointerCancel={() => {
          drag.current = null;
        }}
      >
        <SolidView
          figure={figure}
          testId={`${testId}-figure`}
          mode={mode}
          segments={segments}
          unitGrid={unitGrid}
          tintFaces={tintFaces}
          selection={selection ? { ...selection, kinds } : undefined}
        />
      </div>
      {!fixed && (
        <div className="cv-controls" role="group" aria-label={t('solids.viewer.controls')}>
          <button type="button" className="cv-btn" data-testid="cv-left" onClick={() => update({ ...view, yaw: yawStep(view.yaw, -1) })}>
            <span aria-hidden="true">⟲ </span>
            {t('solids.viewer.turnLeft')}
          </button>
          <button type="button" className="cv-btn" data-testid="cv-right" onClick={() => update({ ...view, yaw: yawStep(view.yaw, 1) })}>
            <span aria-hidden="true">⟳ </span>
            {t('solids.viewer.turnRight')}
          </button>
          <button type="button" className="cv-btn" data-testid="cv-pitch" onClick={() => update({ ...view, pitch: view.pitch > 0 ? PITCHES[1] : PITCHES[0] })}>
            {view.pitch > 0 ? t('solids.viewer.fromBelow') : t('solids.viewer.fromAbove')}
          </button>
          <button type="button" className="cv-btn" data-testid="cv-reset" onClick={() => update(start)}>
            {t('solids.viewer.resetView')}
          </button>
        </div>
      )}
      {modes.length > 1 && (
        <div className="cv-modes" role="group" aria-label={t('solids.viewer.modes')}>
          {modes.map((m) => (
            <button key={m} type="button" className="cv-btn cv-mode" aria-pressed={mode === m} data-testid={`cv-mode-${m}`} onClick={() => setMode(m)}>
              {t(`solids.viewer.mode.${m}`)}
            </button>
          ))}
        </div>
      )}
      {selection && selection.chips !== false && <Chips selection={{ ...selection, kinds }} />}
    </div>
  );
}

function Chips({ selection }: { selection: SolidSelection }) {
  const { t } = useTranslation();
  const chip = (kind: PickKind, id: string, text: string) => (
    <button
      key={id}
      type="button"
      className={`cv-chip${selection.selected.includes(id) ? ' is-sel' : ''}${selection.marks?.[id] ? ` is-${selection.marks[id]}` : ''}`}
      aria-pressed={selection.selected.includes(id) || selection.active === id}
      disabled={selection.disabled}
      data-testid={`sv-chip-${id}`}
      onClick={() => selection.onToggle(kind, id)}
    >
      <bdi dir="ltr">{text}</bdi>
      {selection.marks?.[id] === 'correct' && <span aria-hidden="true"> ✓</span>}
      {selection.marks?.[id] === 'wrong' && <span aria-hidden="true"> ✕</span>}
      {selection.marks?.[id] === 'missing' && <span aria-hidden="true"> ?</span>}
    </button>
  );
  return (
    <div className="cv-chips" data-testid="cv-chips">
      {selection.kinds.includes('face') && (
        <div className="cv-chip-group" role="group" aria-label={t('solids.viewer.faces')}>
          <span className="cv-chip-title">{t('solids.viewer.faces')}</span>
          {CUBOID_FACES.map((face) => chip('face', face.id, face.name))}
        </div>
      )}
      {selection.kinds.includes('edge') && (
        <div className="cv-chip-group" role="group" aria-label={t('solids.viewer.edges')}>
          <span className="cv-chip-title">{t('solids.viewer.edges')}</span>
          {CUBOID_EDGES.map((edge) => chip('edge', edge.id, edge.name))}
        </div>
      )}
      {selection.kinds.includes('vertex') && (
        <div className="cv-chip-group" role="group" aria-label={t('solids.viewer.vertices')}>
          <span className="cv-chip-title">{t('solids.viewer.vertices')}</span>
          {VERTEX_IDS.map((id) => chip('vertex', id, vertexLetter(id)))}
        </div>
      )}
    </div>
  );
}
