import { useMemo, type KeyboardEvent, type ReactNode } from 'react';
import { grade4GeometryStyle as style } from '../../geometry/style';
import type { GeoScene, ScenePoint, SelectTarget } from '../../geometry4/scene';
import { centroidOf, len, sub, type Pt } from '../../geometry4/math';
import type { Mark } from '../../geometry4/question';
import './GeoCanvas.css';

const SIZE = style.viewBox.width;
const HIT = 30;

export type CanvasInteraction =
  | { mode: 'none' }
  | { mode: 'select'; target: SelectTarget; selected: readonly string[]; onToggle: (id: string) => void; disabled?: boolean }
  | { mode: 'draw'; activeVertex: string | null; onVertex: (id: string) => void; disabled?: boolean }
  | { mode: 'grid'; picked: readonly Pt[]; closed: boolean; onPick: (gx: number, gy: number) => void; disabled?: boolean };

export interface DrawnSegment {
  key: string;
  a: string;
  b: string;
}

interface GeoCanvasProps {
  scene: GeoScene;
  /** Accessible name of the whole figure. */
  label: string;
  interaction?: CanvasInteraction;
  /** Visual feedback by object id. Marks also add a glyph so colour is never the only cue. */
  marks?: Record<string, Mark>;
  /** Segments the student has drawn between scene points. */
  drawn?: readonly DrawnSegment[];
  /** Accessible names for objects, by id (default: the object id). */
  nameOf?: (id: string) => string;
  /** Rotate the whole picture for display only (degrees about the stage centre). */
  className?: string;
}

const pointMap = (scene: GeoScene): Map<string, ScenePoint> => new Map(scene.points.map((p) => [p.id, p]));

/** Where a line through a and b leaves the stage, extended on both sides. */
function lineEnds(a: Pt, b: Pt): [Pt, Pt] {
  const d = sub(b, a);
  const l = len(d) || 1;
  const u = { x: d.x / l, y: d.y / l };
  const reach = SIZE * 1.5;
  return [
    { x: a.x - u.x * reach, y: a.y - u.y * reach },
    { x: a.x + u.x * reach, y: a.y + u.y * reach },
  ];
}

/** Clips a segment p→q to the stage box (with a small margin) so arrowheads sit at the edge. */
function clipToBox(p: Pt, q: Pt, margin = 6): [Pt, Pt] {
  const lo = margin;
  const hi = SIZE - margin;
  let t0 = 0;
  let t1 = 1;
  const dx = q.x - p.x;
  const dy = q.y - p.y;
  const edges: [number, number][] = [
    [-dx, p.x - lo],
    [dx, hi - p.x],
    [-dy, p.y - lo],
    [dy, hi - p.y],
  ];
  for (const [pp, qq] of edges) {
    if (pp === 0) {
      if (qq < 0) return [p, p];
    } else {
      const r = qq / pp;
      if (pp < 0) t0 = Math.max(t0, r);
      else t1 = Math.min(t1, r);
    }
  }
  return [
    { x: p.x + t0 * dx, y: p.y + t0 * dy },
    { x: p.x + t1 * dx, y: p.y + t1 * dy },
  ];
}

function Arrowhead({ at, from, className }: { at: Pt; from: Pt; className: string }) {
  const d = sub(at, from);
  const l = len(d) || 1;
  const ux = d.x / l;
  const uy = d.y / l;
  const s = 10;
  const pts = [
    `${at.x},${at.y}`,
    `${at.x - ux * s - uy * s * 0.55},${at.y - uy * s + ux * s * 0.55}`,
    `${at.x - ux * s + uy * s * 0.55},${at.y - uy * s - ux * s * 0.55}`,
  ].join(' ');
  return <polygon points={pts} className={className} />;
}

const GLYPH: Record<Mark, string> = { correct: '✓', wrong: '✕', missing: '＋' };

function onActivate(handler: () => void) {
  return (event: KeyboardEvent) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      handler();
    }
  };
}

/**
 * The one SVG canvas every Grade 4 geometry unit draws on. Always left-to-right
 * (a figure is never mirrored in Hebrew), thin lines, large invisible hit
 * targets. It renders what the scene says and reports taps; it never decides
 * whether an answer is right.
 */
export function GeoCanvas({ scene, label, interaction = { mode: 'none' }, marks = {}, drawn = [], nameOf = (id) => id, className }: GeoCanvasProps) {
  const points = useMemo(() => pointMap(scene), [scene]);
  const center = useMemo(() => centroidOf(scene.points), [scene]);
  const at = (id: string): Pt => {
    const p = points.get(id);
    if (!p) throw new Error(`GeoCanvas: unknown point ${id}`);
    return p;
  };
  const toneClass = (id: string, selected: boolean) =>
    `${selected ? ' is-selected' : ''}${marks[id] ? ` is-${marks[id]}` : ''}`;
  const select = interaction.mode === 'select' ? interaction : null;
  const selectedSet = new Set(select?.selected ?? []);
  const isTap = (target: SelectTarget) => select !== null && select.target === target && !select.disabled;
  const drawing = interaction.mode === 'draw' ? interaction : null;
  const grid = interaction.mode === 'grid' ? interaction : null;

  const glyph = (id: string, p: Pt) =>
    marks[id] ? (
      <text key={`g-${id}`} x={p.x} y={p.y} className={`geo4-glyph is-${marks[id]}`} textAnchor="middle" dominantBaseline="central" aria-hidden="true">
        {GLYPH[marks[id]!]}
      </text>
    ) : null;

  function hit(id: string, target: SelectTarget, shape: ReactNode) {
    const selected = selectedSet.has(id);
    return (
      <g
        key={`hit-${id}`}
        className="geo4-hit"
        role="button"
        tabIndex={0}
        aria-pressed={selected}
        aria-label={nameOf(id)}
        data-testid={`geo-hit-${id}`}
        data-target={target}
        onClick={() => select!.onToggle(id)}
        onKeyDown={onActivate(() => select!.onToggle(id))}
      >
        {shape}
      </g>
    );
  }

  const labelFor = (p: ScenePoint): Pt => {
    const away = p.labelAngle !== undefined ? (p.labelAngle * Math.PI) / 180 : Math.atan2(p.y - center.y, p.x - center.x);
    const r = style.labelOffset;
    return { x: p.x + Math.cos(away) * r, y: p.y + Math.sin(away) * r };
  };

  return (
    <svg
      className={`geo4-canvas${className ? ` ${className}` : ''}`}
      viewBox={`0 0 ${SIZE} ${SIZE}`}
      style={{ direction: 'ltr' }}
      role={interaction.mode === 'none' ? 'img' : 'group'}
      aria-label={label}
      data-testid="geo-canvas"
    >
      {scene.grid && <GridDots scene={scene} />}

      {scene.polygons?.map((poly) => {
        const pts = poly.vertices.map(at);
        const path = pts.map((p) => `${p.x},${p.y}`).join(' ');
        const selected = selectedSet.has(poly.id);
        const Tag = poly.open ? 'polyline' : 'polygon';
        return (
          <g key={poly.id} className={`geo4-polygon${toneClass(poly.id, selected)}${poly.fill ? ' has-fill' : ''}`} data-testid={`geo-shape-${poly.id}`}>
            <Tag points={path} className="geo4-polygon-shape" />
            {isTap('polygon') && hit(poly.id, 'polygon', <Tag points={path} className="geo4-hit-fill" />)}
            {glyph(poly.id, centroidOf(pts))}
          </g>
        );
      })}

      {scene.circles?.map((c) => (
        <circle key={c.id} cx={c.cx} cy={c.cy} r={c.r} className={`geo4-circle${toneClass(c.id, false)}`} />
      ))}

      {scene.lines?.map((line) => {
        const [p, q] = lineEnds(at(line.a), at(line.b));
        const [e1, e2] = clipToBox(p, q);
        const selected = selectedSet.has(line.id);
        const mid = { x: (at(line.a).x + at(line.b).x) / 2, y: (at(line.a).y + at(line.b).y) / 2 };
        return (
          <g key={line.id} className={`geo4-line${toneClass(line.id, selected)}`} data-testid={`geo-shape-${line.id}`}>
            <line x1={e1.x} y1={e1.y} x2={e2.x} y2={e2.y} className="geo4-stroke" />
            <Arrowhead at={e1} from={e2} className="geo4-arrow" />
            <Arrowhead at={e2} from={e1} className="geo4-arrow" />
            {line.label && (
              <text x={e1.x + (e2.x - e1.x) * 0.1} y={e1.y + (e2.y - e1.y) * 0.1 - 10} className="geo4-segment-label" textAnchor="middle">
                {line.label}
              </text>
            )}
            {isTap('line') && hit(line.id, 'line', <line x1={e1.x} y1={e1.y} x2={e2.x} y2={e2.y} className="geo4-hit-stroke" />)}
            {glyph(line.id, mid)}
          </g>
        );
      })}

      {scene.rays?.map((ray) => {
        const from = at(ray.from);
        const [, far] = lineEnds(from, at(ray.through));
        const [e1, e2] = clipToBox(from, far);
        return (
          <g key={ray.id} className={`geo4-ray${toneClass(ray.id, false)}`} data-testid={`geo-shape-${ray.id}`}>
            <line x1={e1.x} y1={e1.y} x2={e2.x} y2={e2.y} className="geo4-stroke" />
            <Arrowhead at={e2} from={e1} className="geo4-arrow" />
          </g>
        );
      })}

      {scene.segments?.map((seg) => {
        const a = at(seg.a);
        const b = at(seg.b);
        const selected = selectedSet.has(seg.id);
        const m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
        const d = sub(b, a);
        const l = len(d) || 1;
        const n = { x: -d.y / l, y: d.x / l };
        const u = { x: d.x / l, y: d.y / l };
        return (
          <g key={seg.id} className={`geo4-segment${toneClass(seg.id, selected)}${seg.dashed ? ' is-dashed' : ''}`} data-testid={`geo-shape-${seg.id}`}>
            <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} className="geo4-stroke" />
            {seg.arrows && (
              <>
                <Arrowhead at={a} from={b} className="geo4-arrow" />
                <Arrowhead at={b} from={a} className="geo4-arrow" />
              </>
            )}
            {seg.ticks &&
              Array.from({ length: seg.ticks }, (_, i) => {
                const off = (i - (seg.ticks! - 1) / 2) * 6;
                const c = { x: m.x + u.x * off, y: m.y + u.y * off };
                return <line key={i} x1={c.x - n.x * 7} y1={c.y - n.y * 7} x2={c.x + n.x * 7} y2={c.y + n.y * 7} className="geo4-tick" />;
              })}
            {seg.parallelMarks &&
              Array.from({ length: seg.parallelMarks }, (_, i) => {
                const off = (i - (seg.parallelMarks! - 1) / 2) * 9;
                const c = { x: m.x + u.x * off, y: m.y + u.y * off };
                const tip = { x: c.x + u.x * 5, y: c.y + u.y * 5 };
                return (
                  <polyline
                    key={i}
                    points={`${c.x - u.x * 3 + n.x * 6},${c.y - u.y * 3 + n.y * 6} ${tip.x},${tip.y} ${c.x - u.x * 3 - n.x * 6},${c.y - u.y * 3 - n.y * 6}`}
                    className="geo4-tick"
                  />
                );
              })}
            {seg.label && (
              <text x={m.x + n.x * 16} y={m.y + n.y * 16} className="geo4-segment-label" textAnchor="middle" dominantBaseline="middle">
                {seg.label}
              </text>
            )}
            {isTap('segment') && hit(seg.id, 'segment', <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} className="geo4-hit-stroke" />)}
            {glyph(seg.id, { x: m.x + n.x * 14, y: m.y + n.y * 14 })}
          </g>
        );
      })}

      {drawn.map((seg) => {
        const a = at(seg.a);
        const b = at(seg.b);
        return (
          <g key={`drawn-${seg.key}`} className={`geo4-segment is-drawn${toneClass(seg.key, false)}`} data-testid={`geo-drawn-${seg.key}`}>
            <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} className="geo4-stroke" />
            {glyph(seg.key, { x: (a.x + b.x) / 2 + 12, y: (a.y + b.y) / 2 - 12 })}
          </g>
        );
      })}

      {scene.angles?.map((ang) => {
        const v = at(ang.vertex);
        const a = at(ang.a);
        const b = at(ang.b);
        const ua = sub(a, v);
        const ub = sub(b, v);
        const la = len(ua) || 1;
        const lb = len(ub) || 1;
        const selected = selectedSet.has(ang.id);
        const size = ang.marker === 'right' ? style.rightAngleMarkerSize + 4 : style.arcBaseRadius * 0.8;
        const pa = { x: v.x + (ua.x / la) * size, y: v.y + (ua.y / la) * size };
        const pb = { x: v.x + (ub.x / lb) * size, y: v.y + (ub.y / lb) * size };
        const cornerP = { x: pa.x + pb.x - v.x, y: pa.y + pb.y - v.y };
        const sweep = ua.x * ub.y - ua.y * ub.x > 0 ? 1 : 0;
        const bis = { x: ua.x / la + ub.x / lb, y: ua.y / la + ub.y / lb };
        const bl = len(bis) || 1;
        const labelAt = { x: v.x + (bis.x / bl) * (size + 14), y: v.y + (bis.y / bl) * (size + 14) };
        return (
          <g key={ang.id} className={`geo4-angle${toneClass(ang.id, selected)}`} data-testid={`geo-shape-${ang.id}`}>
            {ang.marker === 'right' ? (
              <polyline points={`${pa.x},${pa.y} ${cornerP.x},${cornerP.y} ${pb.x},${pb.y}`} className="geo4-angle-mark" />
            ) : (
              <path d={`M ${pa.x} ${pa.y} A ${size} ${size} 0 0 ${sweep} ${pb.x} ${pb.y}`} className="geo4-angle-mark" />
            )}
            {ang.label && (
              <text x={labelAt.x} y={labelAt.y} className="geo4-segment-label" textAnchor="middle" dominantBaseline="middle">
                {ang.label}
              </text>
            )}
            {isTap('angle') && hit(ang.id, 'angle', <circle cx={labelAt.x - (bis.x / bl) * 8} cy={labelAt.y - (bis.y / bl) * 8} r={HIT * 0.8} className="geo4-hit-fill" />)}
            {glyph(ang.id, { x: labelAt.x + (bis.x / bl) * 12, y: labelAt.y + (bis.y / bl) * 12 })}
          </g>
        );
      })}

      {grid && (
        <GridTargets
          scene={scene}
          grid={grid}
        />
      )}

      {scene.points.map((p) => {
        const selected = selectedSet.has(p.id) || drawing?.activeVertex === p.id;
        const lp = labelFor(p);
        const tappablePoint = (select !== null && select.target === 'point' && !select.disabled) || (drawing !== null && !drawing.disabled);
        return (
          <g key={p.id} className={`geo4-point${toneClass(p.id, selected)}${drawing?.activeVertex === p.id ? ' is-active' : ''}`} data-testid={`geo-point-${p.id}`}>
            {selected && <circle cx={p.x} cy={p.y} r={style.vertexRadius + 7} className="geo4-ring" />}
            {p.dot !== false && <circle cx={p.x} cy={p.y} r={style.vertexRadius} className="geo4-dot" />}
            {p.label && (
              <text x={lp.x} y={lp.y} className="geo4-label" textAnchor="middle" dominantBaseline="middle">
                {p.label}
              </text>
            )}
            {glyph(p.id, { x: p.x, y: p.y - 22 })}
            {tappablePoint &&
              (drawing ? (
                <g
                  role="button"
                  tabIndex={0}
                  aria-pressed={drawing.activeVertex === p.id}
                  aria-label={nameOf(p.id)}
                  data-testid={`geo-hit-${p.id}`}
                  className="geo4-hit"
                  onClick={() => drawing.onVertex(p.id)}
                  onKeyDown={onActivate(() => drawing.onVertex(p.id))}
                >
                  <circle cx={p.x} cy={p.y} r={HIT * 0.75} className="geo4-hit-fill" />
                </g>
              ) : (
                hit(p.id, 'point', <circle cx={p.x} cy={p.y} r={HIT * 0.75} className="geo4-hit-fill" />)
              ))}
          </g>
        );
      })}
    </svg>
  );
}

function GridDots({ scene }: { scene: GeoScene }) {
  const g = scene.grid!;
  const dots = Array.from({ length: (g.cols + 1) * (g.rows + 1) }, (_, i) => {
    const gx = Math.floor(i / (g.rows + 1));
    const gy = i % (g.rows + 1);
    return <circle key={`${gx}-${gy}`} cx={g.originX + gx * g.spacing} cy={g.originY + gy * g.spacing} r={2} className="geo4-grid-dot" />;
  });
  return <g aria-hidden="true">{dots}</g>;
}

/** Tappable grid points plus the shape the student has built so far. Grid y grows downward, like the screen. */
function GridTargets({ scene, grid }: { scene: GeoScene; grid: Extract<CanvasInteraction, { mode: 'grid' }> }) {
  const g = scene.grid;
  if (!g) return null;
  const px = (gx: number) => g.originX + gx * g.spacing;
  const py = (gy: number) => g.originY + gy * g.spacing;
  const picked = grid.picked;
  const path = picked.map((p) => `${px(p.x)},${py(p.y)}`).join(' ');
  const stepHit = Math.min(g.spacing, 44);
  const cells = Array.from({ length: (g.cols + 1) * (g.rows + 1) }, (_, i) => ({ gx: Math.floor(i / (g.rows + 1)), gy: i % (g.rows + 1) }));
  const targets = cells.map(({ gx, gy }) => {
    const chosen = picked.findIndex((p) => p.x === gx && p.y === gy);
    return (
      <g
        key={`t-${gx}-${gy}`}
        role="button"
        tabIndex={grid.disabled ? -1 : 0}
        aria-label={`${gx},${gy}`}
        aria-pressed={chosen >= 0}
        data-testid={`grid-${gx}-${gy}`}
        className="geo4-hit"
        onClick={() => !grid.disabled && grid.onPick(gx, gy)}
        onKeyDown={onActivate(() => !grid.disabled && grid.onPick(gx, gy))}
      >
        <rect x={px(gx) - stepHit / 2} y={py(gy) - stepHit / 2} width={stepHit} height={stepHit} className="geo4-hit-fill" />
        {chosen >= 0 && <circle cx={px(gx)} cy={py(gy)} r={style.vertexRadius} className="geo4-dot is-built" />}
      </g>
    );
  });
  return (
    <g>
      {picked.length > 1 && (grid.closed && picked.length > 2 ? <polygon points={path} className="geo4-built" /> : <polyline points={path} className="geo4-built" />)}
      {targets}
    </g>
  );
}

