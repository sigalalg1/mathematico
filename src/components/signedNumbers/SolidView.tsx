import { useTranslation } from 'react-i18next';
import {
  EDGES,
  FACES,
  VERTEX_NAMES,
  boxVertices,
  depthOf,
  drawDimsFor,
  edgeVisible,
  faceVisible,
  foldCorners,
  netBounds,
  paintOrder,
  project,
  vertexVisible,
  voxelKey,
  type NetDrawing,
  type NetRect,
  type SolidFigure,
  type Vec,
  type View,
} from '../../signedNumbers/solids/solidModel';
import './SolidView.css';

const W = 300;
const H = 250;
const PAD = 34;
const f = (n: number): string => n.toFixed(1);

export type PickKind = 'face' | 'edge' | 'vertex';

interface Fit {
  at: (p: [number, number]) => [number, number];
  scale: number;
}

/** Scales projected points to fit the frame (centred), flipping y for the screen. */
function fit(points: [number, number][], width = W, height = H, pad = PAD, maxScale = 60): Fit {
  const xs = points.map((p) => p[0]);
  const ys = points.map((p) => p[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const scale = Math.min((width - 2 * pad) / Math.max(x1 - x0, 1e-6), (height - 2 * pad) / Math.max(y1 - y0, 1e-6), maxScale);
  const cx = (x0 + x1) / 2;
  const cy = (y0 + y1) / 2;
  return { scale, at: ([x, y]) => [width / 2 + (x - cx) * scale, height / 2 - (y - cy) * scale] };
}

interface Props {
  figure: SolidFigure;
  /** Show the answer on the figure (`?` becomes its value). */
  revealed?: boolean;
  testId?: string;
  className?: string;
  /** A tap or key press on a face, an edge or a vertex (lessons). */
  onPick?: (kind: PickKind, name: string) => void;
  picked?: { kind: PickKind; name: string } | null;
}

/** A cuboid, a stack of unit cubes or nets, drawn left to right whatever the page direction. */
export function SolidView({ figure, revealed = false, testId = 'solid-view', className, onPick, picked = null }: Props) {
  const { t } = useTranslation();
  const summary = t(figure.summary, { defaultValue: figure.summary });
  const clamped = figure.kind === 'box' && figure.drawDims === undefined && drawDimsFor(figure.dims).scaled;
  const notToScale = (figure.kind === 'box' && (figure.notToScale || clamped)) || false;
  return (
    <figure className={`sv${className ? ` ${className}` : ''}`} data-testid={testId} dir="ltr">
      {figure.kind === 'box' && <BoxSvg figure={figure} revealed={revealed} label={summary} onPick={onPick} picked={picked} />}
      {figure.kind === 'voxels' && <VoxelSvg figure={figure} label={summary} />}
      {figure.kind === 'nets' && <NetsSvg nets={figure.nets} stacked={figure.stacked} revealed={revealed} label={summary} />}
      {figure.kind === 'voxels' && figure.plan && (
        <figcaption className="sv-note" data-testid="sv-plan-note">
          {t('cuboidUnit.common.planNote')}
        </figcaption>
      )}
      {notToScale && (
        <figcaption className="sv-note" data-testid="sv-not-to-scale">
          {t('cuboidUnit.common.notToScale')}
        </figcaption>
      )}
    </figure>
  );
}

// --- a cuboid -----------------------------------------------------------------------------------------------------------------

type BoxFigure = Extract<SolidFigure, { kind: 'box' }>;

function BoxSvg({ figure, revealed, label, onPick, picked }: { figure: BoxFigure; revealed: boolean; label: string; onPick?: Props['onPick']; picked: Props['picked'] }) {
  const draw: Vec = figure.drawDims ?? drawDimsFor(figure.dims).draw;
  const vertices = boxVertices(draw);
  const shown = vertices.map((p) => project(p, figure.view));
  const fitted = fit(shown);
  const at = (i: number) => fitted.at(shown[i]);
  const centre = fitted.at(project([draw[0] / 2, draw[1] / 2, draw[2] / 2], figure.view));
  const shade = new Set(figure.shadeFaces ?? []);
  const hi = new Set(figure.hiEdges ?? []);
  const isPicked = (kind: PickKind, name: string) => picked?.kind === kind && picked.name === name;
  // Back faces first, so the faces facing the camera sit on top.
  const faces = [...FACES].sort((a, b) => Number(faceVisible(a, figure.view)) - Number(faceVisible(b, figure.view)));
  const outward = (x: number, y: number, by: number): [number, number] => {
    const dx = x - centre[0];
    const dy = y - centre[1];
    const length = Math.hypot(dx, dy) || 1;
    return [x + (dx / length) * by, y + (dy / length) * by];
  };
  return (
    <svg className="sv-svg" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label}>
      {faces.map((face) => {
        const open = figure.open && face.index === 5;
        const visible = faceVisible(face, figure.view);
        const points = face.verts.map((i) => at(i).map(f).join(',')).join(' ');
        return (
          <polygon
            key={face.name}
            className={`sv-face${visible ? '' : ' is-back'}${shade.has(face.name) || isPicked('face', face.name) ? ' is-shade' : ''}${open ? ' is-open' : ''}`}
            points={points}
            data-testid={`sv-face-${face.name}`}
          />
        );
      })}
      {figure.water && (
        <g data-testid="sv-water" data-fraction={figure.water.fraction}>
          {FACES.filter((face) => faceVisible(face, figure.view)).map((face) => {
            const level = boxVertices([draw[0], draw[1], draw[2] * figure.water!.fraction]).map((p) => fitted.at(project(p, figure.view)));
            return <polygon key={face.name} className="sv-water" points={face.verts.map((i) => level[i].map(f).join(',')).join(' ')} />;
          })}
          {figure.water.was !== undefined && (
            <polygon
              className="sv-water-was"
              data-testid="sv-water-was"
              points={FACES[5].verts
                .map((i) => fitted.at(project(boxVertices([draw[0], draw[1], draw[2] * figure.water!.was!])[i], figure.view)).map(f).join(','))
                .join(' ')}
            />
          )}
          {figure.water.object && (
            <ellipse
              className="sv-object"
              data-testid="sv-object"
              cx={f(fitted.at(project([draw[0] / 2, draw[1] / 2, draw[2] * 0.08], figure.view))[0])}
              cy={f(fitted.at(project([draw[0] / 2, draw[1] / 2, draw[2] * 0.08], figure.view))[1])}
              rx={f(fitted.scale * Math.min(draw[0], draw[1]) * 0.22)}
              ry={f(fitted.scale * Math.min(draw[0], draw[1]) * 0.15)}
            />
          )}
        </g>
      )}
      {EDGES.map((edge) => {
        const [x1, y1] = at(edge.from);
        const [x2, y2] = at(edge.to);
        const seen = edgeVisible(edge, figure.view);
        if (!seen && figure.hideHidden) return null;
        return (
          <line
            key={edge.name}
            className={`sv-edge${seen ? '' : ' is-hidden'}${hi.has(edge.name) || isPicked('edge', edge.name) ? ' is-hi' : ''}`}
            x1={f(x1)}
            y1={f(y1)}
            x2={f(x2)}
            y2={f(y2)}
            data-testid={`sv-edge-${edge.name}`}
            data-hidden={seen ? undefined : 'true'}
          />
        );
      })}
      {figure.open && (
        <polygon className="sv-rim" points={FACES[5].verts.map((i) => at(i).map(f).join(',')).join(' ')} fill="none" data-testid="sv-rim" />
      )}
      {figure.vertexLetters &&
        vertices.map((_, i) => {
          const [x, y] = at(i);
          const [tx, ty] = outward(x, y, 13);
          const seen = vertexVisible(i, figure.view);
          if (!seen && figure.hideHidden) return null;
          return (
            <text key={i} className={`sv-vertex${seen ? '' : ' is-hidden'}`} x={f(tx)} y={f(ty)} textAnchor="middle" dominantBaseline="central" data-testid={`sv-vertex-${VERTEX_NAMES[i]}`}>
              {VERTEX_NAMES[i]}
            </text>
          );
        })}
      {vertices.map((_, i) => {
        const [x, y] = at(i);
        if (figure.hideHidden && !vertexVisible(i, figure.view)) return null;
        return <circle key={i} className={`sv-dot${vertexVisible(i, figure.view) ? '' : ' is-hidden'}${isPicked('vertex', VERTEX_NAMES[i]) ? ' is-hi' : ''}`} cx={f(x)} cy={f(y)} r={isPicked('vertex', VERTEX_NAMES[i]) ? 5.5 : 3} />;
      })}
      {(figure.edgeLabels ?? []).map((edgeLabel) => {
        const edge = EDGES.find((e) => e.name === edgeLabel.edge)!;
        const [x1, y1] = at(edge.from);
        const [x2, y2] = at(edge.to);
        const [tx, ty] = outward((x1 + x2) / 2, (y1 + y2) / 2, 12);
        const text = revealed && edgeLabel.tone === 'warn' ? String(edgeLabel.value) : edgeLabel.text;
        return (
          <text key={edgeLabel.edge} className={`sv-label sv-${edgeLabel.tone ?? 'main'}`} x={f(tx)} y={f(ty)} textAnchor="middle" dominantBaseline="central" data-testid="sv-edge-label">
            {text}
          </text>
        );
      })}
      {onPick && (
        <g className="sv-hits">
          {FACES.filter((face) => faceVisible(face, figure.view)).map((face) => (
            <polygon
              key={face.name}
              className="sv-hit"
              points={face.verts.map((i) => at(i).map(f).join(',')).join(' ')}
              role="button"
              tabIndex={0}
              aria-label={face.name}
              data-testid={`sv-pick-face-${face.name}`}
              onClick={() => onPick('face', face.name)}
              onKeyDown={(event) => (event.key === 'Enter' || event.key === ' ') && (event.preventDefault(), onPick('face', face.name))}
            />
          ))}
          {EDGES.map((edge) => {
            const [x1, y1] = at(edge.from);
            const [x2, y2] = at(edge.to);
            return (
              <line
                key={edge.name}
                className="sv-hit sv-hit-line"
                x1={f(x1)}
                y1={f(y1)}
                x2={f(x2)}
                y2={f(y2)}
                role="button"
                tabIndex={0}
                aria-label={edge.name}
                data-testid={`sv-pick-edge-${edge.name}`}
                onClick={() => onPick('edge', edge.name)}
                onKeyDown={(event) => (event.key === 'Enter' || event.key === ' ') && (event.preventDefault(), onPick('edge', edge.name))}
              />
            );
          })}
          {vertices.map((_, i) => {
            const [x, y] = at(i);
            return (
              <circle
                key={i}
                className="sv-hit"
                cx={f(x)}
                cy={f(y)}
                r={13}
                role="button"
                tabIndex={0}
                aria-label={VERTEX_NAMES[i]}
                data-testid={`sv-pick-vertex-${VERTEX_NAMES[i]}`}
                onClick={() => onPick('vertex', VERTEX_NAMES[i])}
                onKeyDown={(event) => (event.key === 'Enter' || event.key === ' ') && (event.preventDefault(), onPick('vertex', VERTEX_NAMES[i]))}
              />
            );
          })}
        </g>
      )}
    </svg>
  );
}

// --- unit cubes ---------------------------------------------------------------------------------------------------------------

type VoxelFigure = Extract<SolidFigure, { kind: 'voxels' }>;
const CUBE = boxVertices([1, 1, 1]);

function VoxelSvg({ figure, label }: { figure: VoxelFigure; label: string }) {
  const { view } = figure;
  const planHeight = figure.plan ? figure.plan.length * 22 + 14 : 0;
  const height = H + planHeight;
  const corners = figure.cells.flatMap(([x, y, z]) => CUBE.map((c) => project([x + c[0], y + c[1], z + c[2]], view)));
  const fitted = fit(corners, W, H, 26, 48);
  const accent = new Set((figure.accent ?? []).map(voxelKey));
  const ordered = paintOrder(figure.cells, view);
  return (
    <svg className="sv-svg" viewBox={`0 0 ${W} ${height}`} role="img" aria-label={label}>
      {ordered.map((cell) => {
        const [x, y, z] = cell;
        return FACES.filter((face) => faceVisible(face, view)).map((face) => (
          <polygon
            key={`${cell.join()}-${face.index}`}
            className={`sv-cube sv-cube-${face.axis === 2 ? 'top' : face.axis === 0 ? 'side' : 'front'}${accent.has(voxelKey(cell)) ? ' is-accent' : ''}`}
            points={face.verts.map((i) => fitted.at(project([x + CUBE[i][0], y + CUBE[i][1], z + CUBE[i][2]], view)).map(f).join(',')).join(' ')}
          />
        ));
      })}
      {figure.plan && (
        <g className="sv-plan" data-testid="sv-plan">
          {[...figure.plan].reverse().map((row, r) =>
            row.map((height, c) => {
              const size = 22;
              const x0 = W / 2 - (row.length * size) / 2 + c * size;
              const y0 = H + 4 + r * size;
              return (
                <g key={`${r}-${c}`}>
                  <rect className="sv-plan-cell" x={f(x0)} y={f(y0)} width={size} height={size} />
                  <text className="sv-plan-text" x={f(x0 + size / 2)} y={f(y0 + size / 2)} textAnchor="middle" dominantBaseline="central">
                    {height}
                  </text>
                </g>
              );
            }),
          )}
        </g>
      )}
    </svg>
  );
}

// --- nets ---------------------------------------------------------------------------------------------------------------------

function NetsSvg({ nets, stacked, revealed, label }: { nets: NetDrawing[]; stacked?: boolean; revealed: boolean; label: string }) {
  const columns = nets.length > 1 && !stacked ? 2 : 1;
  const rows = Math.ceil(nets.length / columns);
  const cellW = W / columns;
  const cellH = nets.length === 1 ? H - 30 : stacked ? 112 : 150;
  const height = nets.length === 1 ? H : rows * (cellH + 14);
  return (
    <svg className="sv-svg" viewBox={`0 0 ${W} ${height}`} role="img" aria-label={label}>
      {nets.map((net, index) => {
        const ox = (index % columns) * cellW;
        const oy = Math.floor(index / columns) * (cellH + 14);
        return <NetCell key={index} net={net} ox={ox} oy={oy + (net.caption ? 14 : 0)} width={cellW} height={cellH - (net.caption ? 8 : 0)} revealed={revealed} />;
      })}
    </svg>
  );
}

function NetCell({ net, ox, oy, width, height, revealed }: { net: NetDrawing; ox: number; oy: number; width: number; height: number; revealed: boolean }) {
  const rects: NetRect[] = [...net.rects, ...(net.slots ?? []).map((s) => s.rect)];
  const { w, h } = netBounds(rects);
  const x0 = Math.min(...rects.map((r) => r.x));
  const y0 = Math.min(...rects.map((r) => r.y));
  const pad = 22;
  const scale = Math.min((width - 2 * pad) / w, (height - 2 * pad) / h, 44);
  const left = ox + (width - w * scale) / 2;
  const top = oy + (height - h * scale) / 2;
  const px = (r: NetRect) => ({ x: left + (r.x - x0) * scale, y: top + (h - (r.y - y0 + r.h)) * scale, w: r.w * scale, h: r.h * scale });
  const shaded = new Set(net.shaded ?? []);
  return (
    <g className="sv-net" data-testid="sv-net">
      {net.caption && (
        <text className="sv-caption" x={f(ox + width / 2)} y={f(oy - 4)} textAnchor="middle" data-testid="sv-net-caption">
          {net.caption}
        </text>
      )}
      {(net.slots ?? []).map((slot) => {
        const p = px(slot.rect);
        return (
          <g key={slot.id} data-testid={`sv-slot-${slot.id}`}>
            <rect className="sv-slot" x={f(p.x)} y={f(p.y)} width={f(p.w)} height={f(p.h)} />
            <text className="sv-slot-text" x={f(p.x + p.w / 2)} y={f(p.y + p.h / 2)} textAnchor="middle" dominantBaseline="central">
              {slot.id}
            </text>
          </g>
        );
      })}
      {net.rects.map((rect, i) => {
        const p = px(rect);
        return (
          <g key={i}>
            <rect className={`sv-net-face${shaded.has(i) ? ' is-shade' : ''}`} x={f(p.x)} y={f(p.y)} width={f(p.w)} height={f(p.h)} />
            {net.grid &&
              Array.from({ length: rect.w + rect.h - 2 }, (_, k) =>
                k < rect.w - 1 ? (
                  <line key={k} className="sv-grid" x1={f(p.x + (k + 1) * scale)} y1={f(p.y)} x2={f(p.x + (k + 1) * scale)} y2={f(p.y + p.h)} />
                ) : (
                  <line key={k} className="sv-grid" x1={f(p.x)} y1={f(p.y + (k - rect.w + 2) * scale)} x2={f(p.x + p.w)} y2={f(p.y + (k - rect.w + 2) * scale)} />
                ),
              )}
            {net.faceText?.[i] !== undefined && (
              <text className="sv-face-text" x={f(p.x + p.w / 2)} y={f(p.y + p.h / 2)} textAnchor="middle" dominantBaseline="central">
                {net.faceText[i]}
              </text>
            )}
          </g>
        );
      })}
      {(net.sides ?? []).map((side, i) => {
        const p = px(net.rects[side.rect]);
        const mid: Record<string, [number, number]> = {
          N: [p.x + p.w / 2, p.y - 9],
          S: [p.x + p.w / 2, p.y + p.h + 10],
          E: [p.x + p.w + 11, p.y + p.h / 2],
          W: [p.x - 11, p.y + p.h / 2],
        };
        const [tx, ty] = mid[side.side];
        return (
          <text key={i} className={`sv-label sv-${side.tone ?? 'main'}`} x={f(tx)} y={f(ty)} textAnchor="middle" dominantBaseline="central" data-testid="sv-side-label">
            {revealed && side.tone === 'warn' ? String(side.value) : side.text}
          </text>
        );
      })}
    </g>
  );
}

// --- folding a net (lessons) --------------------------------------------------------------------------------------------------

const AXIS_CLASS = ['x', 'y', 'z'];

/** A net folded up by `degrees`, faces coloured by the axis they will be square to (opposite faces share a colour). */
export function FoldView({ rects, faces, degrees, view, testId = 'fold-view', label }: { rects: NetRect[]; faces: string[]; degrees: number; view: View; testId?: string; label: string }) {
  const frames = [0, 45, 90].map((d) => foldCorners(rects, d).flat());
  const everything = frames.flat().map((p) => project(p, view));
  const fitted = fit(everything, W, H, 26, 50);
  const now = foldCorners(rects, degrees);
  const order = now.map((corners, i) => ({ i, corners, depth: corners.reduce((sum, p) => sum + depthOf(p, view), 0) / 4 })).sort((a, b) => a.depth - b.depth);
  return (
    <figure className="sv" data-testid={testId} dir="ltr">
      <svg className="sv-svg" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label}>
        {order.map(({ i, corners }) => {
          const axis = 'xyz'.indexOf(faces[i][0]);
          return <polygon key={i} className={`sv-fold sv-fold-${AXIS_CLASS[axis]}`} points={corners.map((p) => fitted.at(project(p, view)).map(f).join(',')).join(' ')} data-testid={`fold-face-${i}`} />;
        })}
      </svg>
    </figure>
  );
}
