import { useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { GeoCanvas } from '../../GeoCanvas';
import { classifyTriangle, type AngleClass, type Pt, type SideClass } from '../../../../geometry4/math';
import type { Mark } from '../../../../geometry4/question';
import type { GeoScene } from '../../../../geometry4/scene';
import { POSSIBLE_CELLS, SIDE_KINDS, ANGLE_KINDS, angleDegrees, rightAngleVertex, sideIds, triangleScene, tickMarks } from '../../../../geometry4/units/triangles/tri';
import { DEMO, demoPoints, demoScene, kindOf } from './demoShapes';
import './TriangleDemos.css';

const L = (key: string) => `geometry4.triangles.lesson.${key}`;
const LETTERS = ['A', 'B', 'C'];
const SIDES = sideIds(LETTERS);

function useNames() {
  const { t } = useTranslation();
  return {
    t,
    sideName: (s: SideClass) => t(`geometry4.triangles.name.sides.${s}`),
    angleName: (a: AngleClass) => t(`geometry4.triangles.name.angles.${a}`),
  };
}

/** A caption that is announced politely when it changes. */
function Readout({ id, children }: { id: string; children: React.ReactNode }) {
  return (
    <p className="geo4-tri-readout" role="status" aria-live="polite" data-testid={id}>
      {children}
    </p>
  );
}

function Chips<T extends string>({ items, value, onChange, label, testPrefix }: { items: { id: T; text: string }[]; value: T; onChange: (id: T) => void; label: string; testPrefix: string }) {
  return (
    <div className="geo4-tri-chips" role="group" aria-label={label}>
      {items.map((item) => (
        <button key={item.id} type="button" className={`geo4-tri-chip${value === item.id ? ' is-on' : ''}`} aria-pressed={value === item.id} data-testid={`${testPrefix}-${item.id}`} onClick={() => onChange(item.id)}>
          {item.text}
        </button>
      ))}
    </div>
  );
}

// ------------------------------------------------------------------- 1. basics

/** Tap a corner or a side to see its name: every triangle has 3 vertices and 3 sides. */
export function BasicsDemo() {
  const { t } = useTranslation();
  const [picked, setPicked] = useState<string | null>(null);
  const pts = useMemo(() => demoPoints(DEMO.scaleneAcute.design, 20), []);
  const scene = useMemo(() => demoScene(pts, { letters: LETTERS }), [pts]);
  const isSide = picked?.includes('-');
  return (
    <>
      <GeoCanvas
        scene={scene}
        label={t(L('basics.figure'))}
        interaction={{ mode: 'select', target: 'point', selected: picked && !isSide ? [picked] : [], onToggle: (id) => setPicked((c) => (c === id ? null : id)) }}
        nameOf={(id) => id}
      />
      <div className="geo4-tri-chips" role="group" aria-label={t(L('basics.sidesLabel'))}>
        {SIDES.map((id) => (
          <button key={id} type="button" className={`geo4-tri-chip${picked === id ? ' is-on' : ''}`} aria-pressed={picked === id} data-testid={`basics-side-${id}`} onClick={() => setPicked((c) => (c === id ? null : id))}>
            {t(L('basics.sideButton'), { side: id.replace('-', '') })}
          </button>
        ))}
      </div>
      <Readout id="basics-readout">{picked ? (isSide ? t(L('basics.side'), { side: picked.replace('-', '') }) : t(L('basics.vertex'), { vertex: picked })) : t(L('basics.none'))}</Readout>
    </>
  );
}

// --------------------------------------------------------------------- 2. turn

const TURN_SHAPES = ['isoscelesRight', 'scaleneObtuse', 'equilateral'] as const;

/** Rotation slider (and +45 button): the markings turn with the triangle and its kinds never change. */
export function RotateDemo() {
  const { t, sideName, angleName } = useNames();
  const [shape, setShape] = useState<(typeof TURN_SHAPES)[number]>('isoscelesRight');
  const [turn, setTurn] = useState(0);
  const design = DEMO[shape].design;
  const pts = useMemo(() => demoPoints(design, turn, 96), [design, turn]);
  const base = useMemo(() => demoPoints(design, 0, 96), [design]);
  const kind = kindOf(pts);
  const scene = useMemo(() => demoScene(pts, { letters: LETTERS, showTicks: classifyTriangle(base[0], base[1], base[2]).atLeastTwoEqual, rightMarker: true }), [pts, base]);
  return (
    <>
      <Chips
        label={t(L('turn.shapeLabel'))}
        testPrefix="turn-shape"
        value={shape}
        onChange={(s) => setShape(s)}
        items={TURN_SHAPES.map((id) => ({ id, text: t(L(`turn.shape.${id}`)) }))}
      />
      <GeoCanvas scene={scene} label={t(L('turn.figure'))} />
      <label className="geo4-tri-slider">
        <span>{t(L('turn.slider'), { degrees: turn })}</span>
        <input type="range" min={0} max={360} step={5} value={turn} onChange={(e) => setTurn(Number(e.target.value))} data-testid="turn-slider" aria-label={t(L('turn.slider'), { degrees: turn })} />
      </label>
      <div className="geo4-actions">
        <button type="button" className="geo4-secondary" data-testid="turn-step" onClick={() => setTurn((v) => (v + 45) % 360)}>{t(L('turn.step'))}</button>
        <button type="button" className="geo4-secondary" data-testid="turn-reset" disabled={turn === 0} onClick={() => setTurn(0)}>{t(L('turn.reset'))}</button>
      </div>
      <Readout id="turn-readout">{t(L('turn.readout'), { sides: sideName(kind.sides), angles: angleName(kind.angles) })}</Readout>
    </>
  );
}

// ---------------------------------------------------------------- 3. compare

const COMPARE_SHAPES = ['scaleneAcute', 'isoscelesAcute', 'equilateral'] as const;

/** Tap two sides to compare their lengths; equal sides get matching markers. */
export function SideCompareDemo() {
  const { t } = useTranslation();
  const [shape, setShape] = useState<(typeof COMPARE_SHAPES)[number]>('isoscelesAcute');
  const [picked, setPicked] = useState<string[]>([]);
  const [markers, setMarkers] = useState(false);
  const def = DEMO[shape];
  const pts = useMemo(() => demoPoints(def.design, shape === 'isoscelesAcute' ? 0 : shape === 'scaleneAcute' ? 15 : 0, 100), [def, shape]);
  const lengths = def.lengths!;
  const lens = [0, 1, 2].map((i) => lengths[i]);
  const equalAll = tickMarks(pts);
  const indexOfSide = (id: string) => SIDES.indexOf(id);
  const bothEqual = picked.length === 2 && lens[indexOfSide(picked[0])] === lens[indexOfSide(picked[1])];
  const pickedKey = picked.join(',');
  const scene = useMemo(() => {
    const base = triangleScene(pts, { letters: LETTERS, lengths: lens.map(String) });
    const ticks = [0, 1, 2].map((i) => {
      if (markers) return equalAll[i];
      if (bothEqual && pickedKey.includes(SIDES[i])) return 1 as const;
      return undefined;
    });
    return { ...base, segments: base.segments!.map((seg) => ({ ...seg, ticks: ticks[SIDES.indexOf(seg.id)] })) };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pts, markers, bothEqual, pickedKey]);
  const toggle = (id: string) => setPicked((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur.slice(-1), id]));
  return (
    <>
      <Chips
        label={t(L('compare.shapeLabel'))}
        testPrefix="compare-shape"
        value={shape}
        onChange={(s) => { setShape(s); setPicked([]); }}
        items={COMPARE_SHAPES.map((id) => ({ id, text: t(L(`compare.shape.${id}`)) }))}
      />
      <GeoCanvas scene={scene} label={t(L('compare.figure'))} interaction={{ mode: 'select', target: 'segment', selected: picked, onToggle: toggle }} nameOf={(id) => id.replace('-', '')} />
      <div className="geo4-actions">
        <button type="button" className={`geo4-secondary${markers ? ' is-on' : ''}`} aria-pressed={markers} data-testid="compare-markers" onClick={() => setMarkers((v) => !v)}>
          {t(L('compare.markers'))}
        </button>
      </div>
      <Readout id="compare-readout">
        {picked.length < 2
          ? t(L('compare.pick'))
          : t(L(bothEqual ? 'compare.equal' : 'compare.different'), {
              first: picked[0].replace('-', ''),
              second: picked[1].replace('-', ''),
              a: lens[indexOfSide(picked[0])],
              b: lens[indexOfSide(picked[1])],
            })}
      </Readout>
    </>
  );
}

// ------------------------------------------------------------------ 4/6. kinds

const KIND_SHAPES: Record<SideClass, keyof typeof DEMO> = { scalene: 'scaleneAcute', isosceles: 'isoscelesAcute', equilateral: 'equilateral' };

/** The three kinds by sides, with matching markers; optionally the "at least two equal" checklist (every equilateral is isosceles). */
export function SideKindsDemo({ checklist = false }: { checklist?: boolean }) {
  const { t, sideName } = useNames();
  const [kind, setKind] = useState<SideClass>(checklist ? 'equilateral' : 'isosceles');
  const rotation = kind === 'scalene' ? 12 : kind === 'isosceles' ? -8 : 0;
  const pts = useMemo(() => demoPoints(DEMO[KIND_SHAPES[kind]].design, rotation, 100), [kind, rotation]);
  const info = classifyTriangle(pts[0], pts[1], pts[2]);
  const equalCount = info.sides === 'equilateral' ? 3 : info.sides === 'isosceles' ? 2 : 0;
  const scene = useMemo(() => demoScene(pts, { letters: LETTERS, showTicks: true }), [pts]);
  const rows: { id: string; ok: boolean; text: string }[] = [
    { id: 'three', ok: info.sides === 'equilateral', text: t(L('kinds.checkThree')) },
    { id: 'two', ok: info.atLeastTwoEqual, text: t(L('kinds.checkTwo')) },
  ];
  return (
    <>
      <Chips label={t(L('kinds.label'))} testPrefix="kinds" value={kind} onChange={setKind} items={SIDE_KINDS.slice().reverse().map((id) => ({ id, text: sideName(id) }))} />
      <GeoCanvas scene={scene} label={t(L('kinds.figure'))} />
      <Readout id="kinds-readout">{t(L(`kinds.readout.${kind}`), { count: equalCount })}</Readout>
      {checklist && (
        <ul className="geo4-tri-checklist" data-testid="kinds-checklist">
          {rows.map((row) => (
            <li key={row.id} className={row.ok ? 'is-yes' : 'is-no'} data-testid={`kinds-check-${row.id}`}>
              <span aria-hidden="true">{row.ok ? '✓' : '✕'}</span> {row.text}
              <span className="geo4-visually-hidden"> {t(row.ok ? L('kinds.yes') : L('kinds.no'))}</span>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

// ------------------------------------------------------------- 5. legs and base

/** The two equal sides of an isosceles triangle are its legs; the third is the base. Tap a side or use the buttons. */
export function LegsBaseDemo() {
  const { t } = useTranslation();
  const [show, setShow] = useState<'none' | 'legs' | 'base'>('none');
  const pts = useMemo(() => demoPoints(DEMO.isoscelesAcute.design, 150, 100), []);
  const info = useMemo(() => classifyTriangle(pts[0], pts[1], pts[2]), [pts]);
  const legsIdx = useMemo(() => [0, 1, 2].filter((i) => [0, 1, 2].some((j) => j !== i && Math.abs(info.lengths[i] - info.lengths[j]) < 1e-6)), [info]);
  const baseIdx = [0, 1, 2].find((i) => !legsIdx.includes(i))!;
  const scene = useMemo(() => {
    const base = triangleScene(pts, { letters: LETTERS });
    const text = (i: number) => (show === 'legs' && legsIdx.includes(i) ? t(L('legs.leg')) : show === 'base' && i === baseIdx ? t(L('legs.base')) : undefined);
    return { ...base, segments: base.segments!.map((seg) => { const i = SIDES.indexOf(seg.id); return { ...seg, label: text(i), ticks: legsIdx.includes(i) ? (1 as const) : undefined }; }) };
  }, [pts, show, t, legsIdx, baseIdx]);
  const selected = show === 'legs' ? legsIdx.map((i) => SIDES[i]) : show === 'base' ? [SIDES[baseIdx]] : [];
  const onToggle = (id: string) => setShow(legsIdx.includes(SIDES.indexOf(id)) ? 'legs' : 'base');
  return (
    <>
      <GeoCanvas scene={scene} label={t(L('legs.figure'))} interaction={{ mode: 'select', target: 'segment', selected, onToggle }} nameOf={(id) => id.replace('-', '')} />
      <div className="geo4-actions">
        <button type="button" className="geo4-secondary" aria-pressed={show === 'legs'} data-testid="legs-show-legs" onClick={() => setShow('legs')}>{t(L('legs.showLegs'))}</button>
        <button type="button" className="geo4-secondary" aria-pressed={show === 'base'} data-testid="legs-show-base" onClick={() => setShow('base')}>{t(L('legs.showBase'))}</button>
      </div>
      <Readout id="legs-readout">{t(L(`legs.readout.${show}`))}</Readout>
    </>
  );
}

// ------------------------------------------------------------- 7. angle kinds

const ANGLE_SHAPES: Record<AngleClass, keyof typeof DEMO> = { acute: 'scaleneAcute', right: 'scaleneRight', obtuse: 'scaleneObtuse' };

/** Acute / right / obtuse with the special angle highlighted (a square marker for the right angle). */
export function AngleKindsDemo() {
  const { t, angleName } = useNames();
  const [kind, setKind] = useState<AngleClass>('right');
  const pts = useMemo(() => demoPoints(DEMO[ANGLE_SHAPES[kind]].design, kind === 'right' ? 200 : kind === 'obtuse' ? 10 : 30, 100), [kind]);
  const { scene, marks } = useMemo(() => {
    const right = rightAngleVertex(pts);
    const degrees = angleDegrees(pts);
    const obtuse = degrees.findIndex((d) => d > 90 + 1e-6);
    const angles = [0, 1, 2].map((i) => ({ marker: (i === right ? 'right' : 'arc') as 'right' | 'arc' }));
    const sc = triangleScene(pts, { letters: LETTERS, angles });
    const hi = kind === 'right' ? right : kind === 'obtuse' ? obtuse : -1;
    const m: Record<string, Mark> = {};
    if (hi >= 0) m[`angle-${LETTERS[hi]}`] = 'correct';
    return { scene: sc, marks: m };
  }, [pts, kind]);
  return (
    <>
      <Chips label={t(L('angles.label'))} testPrefix="angles" value={kind} onChange={setKind} items={ANGLE_KINDS.map((id) => ({ id, text: angleName(id) }))} />
      <GeoCanvas scene={scene} label={t(L('angles.figure'))} marks={marks} />
      <Readout id="angles-readout">{t(L(`angles.readout.${kind}`))}</Readout>
    </>
  );
}

// ------------------------------------------------------------- 8. move a corner

const GRID = { cols: 8, rows: 8, spacing: 36, originX: 16, originY: 16 };
const A_AT = { x: 1, y: 6 };
const B_AT = { x: 7, y: 6 };
const PRESETS: { id: string; at: Pt }[] = [
  { id: 'isosceles', at: { x: 4, y: 1 } },
  { id: 'isoscelesRight', at: { x: 4, y: 3 } },
  { id: 'scaleneRight', at: { x: 1, y: 1 } },
  { id: 'scaleneAcute', at: { x: 3, y: 2 } },
  { id: 'isoscelesObtuse', at: { x: 4, y: 5 } },
  { id: 'scaleneObtuse', at: { x: 2, y: 5 } },
];
const px = (g: Pt): Pt => ({ x: GRID.originX + g.x * GRID.spacing, y: GRID.originY + g.y * GRID.spacing });

/** Drag corner C (or tap a grid point, use the arrow buttons or arrow keys, or pick a preset) and watch BOTH kinds update live. */
export function VertexDemo() {
  const { t, sideName, angleName } = useNames();
  const [c, setC] = useState<Pt>({ x: 4, y: 1 });
  const dragging = useRef(false);
  const wrapper = useRef<HTMLDivElement>(null);
  const clamp = (v: number, hi: number) => Math.max(0, Math.min(hi, v));
  const move = (dx: number, dy: number) => setC((cur) => ({ x: clamp(cur.x + dx, GRID.cols), y: clamp(cur.y + dy, GRID.rows) }));
  const pts = [px(A_AT), px(B_AT), px(c)];
  const info = classifyTriangle(pts[0], pts[1], pts[2]);
  const scene = useMemo<GeoScene>(() => {
    const base = triangleScene(pts, { letters: LETTERS, labels: true, ticks: info.valid ? tickMarks(pts) : undefined, rightMarker: info.valid });
    // hide ticks when no sides are equal (all different)
    const equalAny = info.valid && info.atLeastTwoEqual;
    return { ...base, segments: base.segments!.map((s) => ({ ...s, ticks: equalAny && info.valid ? s.ticks : undefined })), grid: GRID };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [c.x, c.y]);
  const fromPointer = (event: PointerEvent): Pt | null => {
    const svg = wrapper.current?.querySelector('svg');
    if (!svg) return null;
    const rect = svg.getBoundingClientRect();
    if (rect.width === 0) return null;
    const sx = ((event.clientX - rect.left) * 320) / rect.width;
    const sy = ((event.clientY - rect.top) * 320) / rect.height;
    return { x: sx, y: sy };
  };
  const onDown = (event: PointerEvent) => {
    const p = fromPointer(event);
    const target = px(c);
    if (p && Math.hypot(p.x - target.x, p.y - target.y) < 30) {
      dragging.current = true;
      (event.currentTarget as HTMLElement).setPointerCapture?.(event.pointerId);
    }
  };
  const onMove = (event: PointerEvent) => {
    if (!dragging.current) return;
    const p = fromPointer(event);
    if (!p) return;
    setC({ x: clamp(Math.round((p.x - GRID.originX) / GRID.spacing), GRID.cols), y: clamp(Math.round((p.y - GRID.originY) / GRID.spacing), GRID.rows) });
  };
  const onKey = (event: KeyboardEvent) => {
    const delta: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    const d = delta[event.key];
    if (d) {
      event.preventDefault();
      move(d[0], d[1]);
    }
  };
  return (
    <>
      <div
        ref={wrapper}
        data-testid="vertex-drag"
        className="geo4-tri-drag"
        tabIndex={0}
        role="group"
        aria-label={t(L('vertex.figure'))}
        onKeyDown={onKey}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={() => { dragging.current = false; }}
        onPointerCancel={() => { dragging.current = false; }}
      >
        <GeoCanvas
          scene={scene}
          label={t(L('vertex.figure'))}
          interaction={{ mode: 'grid', picked: [], closed: false, onPick: (x, y) => setC({ x, y }) }}
        />
      </div>
      <div className="geo4-tri-pad" role="group" aria-label={t(L('vertex.padLabel'))}>
        <button type="button" className="geo4-secondary" data-testid="vertex-move-up" aria-label={t(L('vertex.up'))} onClick={() => move(0, -1)}>↑</button>
        <button type="button" className="geo4-secondary" data-testid="vertex-move-left" aria-label={t(L('vertex.left'))} onClick={() => move(-1, 0)}>←</button>
        <button type="button" className="geo4-secondary" data-testid="vertex-move-down" aria-label={t(L('vertex.down'))} onClick={() => move(0, 1)}>↓</button>
        <button type="button" className="geo4-secondary" data-testid="vertex-move-right" aria-label={t(L('vertex.right'))} onClick={() => move(1, 0)}>→</button>
      </div>
      <Chips
        label={t(L('vertex.presets'))}
        testPrefix="vertex-preset"
        value={(PRESETS.find((p) => p.at.x === c.x && p.at.y === c.y)?.id ?? '') as string}
        onChange={(id) => setC(PRESETS.find((p) => p.id === id)!.at)}
        items={PRESETS.map((p) => ({ id: p.id, text: t(L(`vertex.preset.${p.id}`)) }))}
      />
      <Readout id="vertex-readout">
        {info.valid ? (
          <>
            <span data-testid="vertex-sides">{t(L('vertex.bySides'), { kind: info.atLeastTwoEqual ? sideName('isosceles') : sideName('scalene') })}</span>{' '}
            <span data-testid="vertex-angles">{t(L('vertex.byAngles'), { kind: angleName(info.angles) })}</span>
          </>
        ) : (
          <span data-testid="vertex-flat">{t(L('vertex.flat'))}</span>
        )}
      </Readout>
    </>
  );
}

// ----------------------------------------------------------- 9. both at once

const BOTH_EXAMPLES = ['isoscelesRight', 'scaleneObtuse', 'equilateral'] as const;
type View = 'sides' | 'angles' | 'both';

/** One triangle, two separate descriptions: by sides and by angles. */
export function BothDemo() {
  const { t, sideName, angleName } = useNames();
  const [example, setExample] = useState<(typeof BOTH_EXAMPLES)[number]>('isoscelesRight');
  const [view, setView] = useState<View>('both');
  const pts = useMemo(() => demoPoints(DEMO[example].design, example === 'equilateral' ? 20 : 205, 100), [example]);
  const kind = kindOf(pts);
  const scene = useMemo(() => {
    const right = rightAngleVertex(pts);
    const angles = view === 'sides' ? undefined : [0, 1, 2].map((i) => (i === right ? { marker: 'right' as const } : undefined));
    return demoScene(pts, { letters: LETTERS, showTicks: view !== 'angles', angles });
  }, [pts, view]);
  const text =
    view === 'sides'
      ? t(L('both.sidesOnly'), { kind: kind.sides === 'equilateral' ? `${sideName('equilateral')}` : sideName(kind.sides) })
      : view === 'angles'
        ? t(L('both.anglesOnly'), { kind: angleName(kind.angles) })
        : t(`geometry4.triangles.combo.${kind.sides}.${kind.angles}`);
  return (
    <>
      <Chips label={t(L('both.exampleLabel'))} testPrefix="both-example" value={example} onChange={setExample} items={BOTH_EXAMPLES.map((id) => ({ id, text: t(L(`both.example.${id}`)) }))} />
      <GeoCanvas scene={scene} label={t(L('both.figure'))} />
      <Chips
        label={t(L('both.viewLabel'))}
        testPrefix="both-view"
        value={view}
        onChange={setView}
        items={(['sides', 'angles', 'both'] as View[]).map((id) => ({ id, text: t(L(`both.view.${id}`)) }))}
      />
      <Readout id="both-readout">{text}</Readout>
    </>
  );
}

// ---------------------------------------------------------- 10. the double table

const TABLE_SIDES: SideClass[] = ['scalene', 'isosceles', 'equilateral'];

/** Every box of the sides x angles table: tap one to find out whether a triangle like that exists. */
export function MatrixDemo() {
  const { t, sideName, angleName } = useNames();
  const [picked, setPicked] = useState<{ s: SideClass; a: AngleClass } | null>(null);
  const [seen, setSeen] = useState<Set<string>>(() => new Set());
  const possible = (s: SideClass, a: AngleClass) => POSSIBLE_CELLS.some((c) => c.sides === s && c.angles === a);
  const key = (s: SideClass, a: AngleClass) => `${s}.${a}`;
  const pts = useMemo(() => {
    if (!picked || !possible(picked.s, picked.a)) return null;
    const shape = ({ 'scalene.acute': 'scaleneAcute', 'scalene.right': 'scaleneRight', 'scalene.obtuse': 'scaleneObtuse', 'isosceles.acute': 'isoscelesAcute', 'isosceles.right': 'isoscelesRight', 'isosceles.obtuse': 'isoscelesObtuse', 'equilateral.acute': 'equilateral' } as Record<string, keyof typeof DEMO>)[key(picked.s, picked.a)];
    return demoPoints(DEMO[shape].design, picked.s === 'equilateral' ? 0 : 25, 92);
  }, [picked]);
  const scene = useMemo(() => {
    if (!pts) return null;
    const right = rightAngleVertex(pts);
    return demoScene(pts, { letters: LETTERS, showTicks: true, angles: [0, 1, 2].map((i) => (i === right ? { marker: 'right' as const } : undefined)) });
  }, [pts]);
  const reveal = () => setSeen(new Set(POSSIBLE_CELLS.map((c) => key(c.sides, c.angles)).concat(['equilateral.right', 'equilateral.obtuse'])));
  return (
    <>
      <div className="geo4-tri-table" role="group" aria-label={t(L('table.label'))}>
        <span className="geo4-tri-corner" aria-hidden="true" />
        {ANGLE_KINDS.map((a) => <span key={a} className="geo4-tri-colhead">{angleName(a)}</span>)}
        {TABLE_SIDES.map((s) => (
          <div key={s} className="geo4-tri-rowgroup">
            <span className="geo4-tri-rowhead">{sideName(s)}</span>
            {ANGLE_KINDS.map((a) => {
              const known = seen.has(key(s, a));
              const ok = possible(s, a);
              return (
                <button
                  key={a}
                  type="button"
                  className={`geo4-tri-cell${known ? (ok ? ' is-yes' : ' is-no') : ''}${picked?.s === s && picked.a === a ? ' is-picked' : ''}`}
                  data-testid={`table-cell-${s}-${a}`}
                  aria-pressed={picked?.s === s && picked.a === a}
                  aria-label={t(L('table.cellLabel'), { sides: sideName(s), angles: angleName(a), state: known ? t(ok ? L('table.yes') : L('table.no')) : t(L('table.unknown')) })}
                  onClick={() => { setPicked({ s, a }); setSeen((cur) => new Set(cur).add(key(s, a))); }}
                >
                  <span aria-hidden="true">{known ? (ok ? '✓' : '✕') : '?'}</span>
                </button>
              );
            })}
          </div>
        ))}
      </div>
      {scene && <GeoCanvas scene={scene} label={t(L('table.example'))} className="geo4-tri-example" />}
      <Readout id="table-readout">
        {!picked ? t(L('table.none')) : possible(picked.s, picked.a) ? t(L(`table.possible.${key(picked.s, picked.a)}`)) : t(L(`table.impossible.${key(picked.s, picked.a)}`))}
      </Readout>
      <div className="geo4-actions">
        <button type="button" className="geo4-secondary" data-testid="table-reveal" onClick={reveal}>{t(L('table.reveal'))}</button>
      </div>
    </>
  );
}

