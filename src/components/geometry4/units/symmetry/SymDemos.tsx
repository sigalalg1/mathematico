/**
 * Interactive demonstrations of the three symmetry lessons (guided mode: these MAY show matches and counts, because
 * they are explanations, not assessment). Everything shown is computed by the shared transformation engine.
 */
import { useMemo, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import {
  DESIGNS,
  FAMILIAR_KINDS,
  LETTERS,
  analyzePolygon,
  approximate,
  closeTri,
  closeUnder,
  familiarShape,
  layoutMotions,
  reflectionMatches,
  rotationMatches,
  vertexCenter,
  type FamiliarKind,
  type Layout,
  type Motion,
  type Vec,
} from '../../../../geometry/transform';
import { connectedComponents } from '../../../../geometry/grid/regions';
import type { GridSpec } from '../../../../geometry/grid/cells';
import { createSeededRandom } from '../../../../utils/seededRandom';
import { CLAIMS, circleFigure, kindFacts, refutes } from '../../../../geometry4/units/symmetry/familiar';
import { boardFigure, triFigure, triRegion } from '../../../../geometry4/units/symmetry/completion';
import { lineAt, makeFig, polyOf, radiusOf, squarePoly, standardFolds } from '../../../../geometry4/units/symmetry/draw';
import { turnFigure } from '../../../../geometry4/units/symmetry/rotation';
import { BoardCells } from './SymBoard';
import { cellName, useBoardCells, useFold } from './symHooks';
import { SymFigure } from './SymFigure';
import { TurnTool } from './SymTools';
import type { SymFig } from '../../../../geometry4/symFigure';
import './symmetry.css';

const tk = (suffix: string): string => `geometry4.symmetry.demo.${suffix}`;
const nameKey = (kind: string): string => `geometry4.familiarShapes.name.${kind}`;
const shapeOf = (kind: FamiliarKind): Vec[] => familiarShape(kind, () => 0.5);

/** A row of exclusive buttons. */
function Pick<T extends string>({ items, value, onChange, label, labelOf, testId }: { items: readonly T[]; value: T; onChange: (v: T) => void; label: string; labelOf: (v: T) => ReactNode; testId: string }) {
  return (
    <div className="sym-tool-row" role="group" aria-label={label}>
      {items.map((item) => (
        <button key={item} type="button" className="sym-btn" aria-pressed={value === item} data-testid={`${testId}-${item}`} onClick={() => onChange(item)}>
          {labelOf(item)}
        </button>
      ))}
    </div>
  );
}

const FOLD_ANGLE: Record<string, number> = { v: 90, h: 0, u: 45, d: 135 };

// ------------------------------------------------------------------ reflection

const FOLD_FIGURES = { butterfly: () => DESIGNS.butterfly(), H: () => LETTERS.H, F: () => LETTERS.F, scalene: () => shapeOf('scalene') } as const;
type FoldFigureId = keyof typeof FOLD_FIGURES;

/** Fold a figure along a line and see whether the two halves land on each other. */
export function FoldDemo() {
  const { t } = useTranslation();
  const [id, setId] = useState<FoldFigureId>('butterfly');
  const { fold, toggle, reset } = useFold();
  const poly = useMemo(() => FOLD_FIGURES[id](), [id]);
  const sym = useMemo(() => analyzePolygon(poly), [poly]);
  const fig = useMemo(() => makeFig({ polys: [polyOf(poly)], folds: standardFolds(sym.center, radiusOf(poly) * 1.35) }), [poly, sym]);
  const folded = fold !== null && fold.progress >= 0.99;
  return (
    <div className="sym-tool" data-testid="demo-fold">
      <Pick items={Object.keys(FOLD_FIGURES) as FoldFigureId[]} value={id} onChange={(v) => { reset(); setId(v); }} label={t(tk('figures'))} labelOf={(v) => t(tk(`fig.${v}`))} testId="demo-fig" />
      <SymFigure fig={fig} label={t('geometry4.symmetry.figureLabel')} fold={fold} />
      <div className="sym-tool-row" role="group" aria-label={t('geometry4.symmetry.fold.group')}>
        {fig.folds!.map((f) => (
          <button key={f.id} type="button" className="sym-btn" aria-pressed={fold?.id === f.id && fold.progress >= 0.5} data-testid={`demo-fold-${f.id}`} onClick={() => toggle(f.id)}>
            {t(`geometry4.symmetry.fold.${f.id}`)}
          </button>
        ))}
      </div>
      <p className="sym-fit" role="status" aria-live="polite" data-testid="demo-fold-result">
        {folded && fold ? t(reflectionMatches(poly, sym.center, FOLD_ANGLE[fold.id]) ? tk('foldMatch') : tk('foldNoMatch')) : ' '}
      </p>
    </div>
  );
}

const AXIS_KINDS: FamiliarKind[] = ['rectangle', 'square', 'parallelogram', 'equilateral', 'isosceles', 'scalene'];

/** Show every axis of a shape, counted by the engine. */
export function AxesDemo() {
  const { t } = useTranslation();
  const [kind, setKind] = useState<FamiliarKind>('rectangle');
  const [shown, setShown] = useState(false);
  const poly = useMemo(() => shapeOf(kind), [kind]);
  const sym = useMemo(() => analyzePolygon(poly), [poly]);
  const fig = useMemo(() => makeFig({ polys: [polyOf(poly)], lines: shown ? sym.axes.map((deg, i) => lineAt(`a${i}`, sym.center, deg, radiusOf(poly) * 1.3, 'axis')) : [] }), [poly, sym, shown]);
  return (
    <div className="sym-tool" data-testid="demo-axes">
      <Pick items={AXIS_KINDS} value={kind} onChange={(v) => { setShown(false); setKind(v); }} label={t(tk('figures'))} labelOf={(v) => t(nameKey(v))} testId="demo-kind" />
      <SymFigure fig={fig} label={t('geometry4.symmetry.figureLabel')} />
      <button type="button" className="sym-btn" aria-pressed={shown} data-testid="demo-axes-show" onClick={() => setShown(!shown)}>
        {t(shown ? tk('hideAxes') : tk('showAxes'))}
      </button>
      <p className="sym-fit" role="status" aria-live="polite" data-testid="demo-axes-count">{shown ? t(tk('axesCount'), { n: sym.axisCount }) : ' '}</p>
    </div>
  );
}

const DIAGONAL_KINDS: FamiliarKind[] = ['square', 'rectangle', 'rhombus', 'parallelogram', 'kite'];

/** A diagonal joins two opposite corners: sometimes it is an axis, sometimes not. */
export function DiagonalDemo() {
  const { t } = useTranslation();
  const [kind, setKind] = useState<FamiliarKind>('rectangle');
  const poly = useMemo(() => shapeOf(kind), [kind]);
  const a = poly[0];
  const b = poly[2];
  const deg = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
  const isAxis = reflectionMatches(poly, a, deg);
  const fig = useMemo(() => makeFig({ polys: [polyOf(poly)], lines: [lineAt('diag', a, deg, Math.hypot(b.x - a.x, b.y - a.y) * 0.62, 'diagonal')] }), [poly, a, b, deg]);
  return (
    <div className="sym-tool" data-testid="demo-diagonal">
      <Pick items={DIAGONAL_KINDS} value={kind} onChange={setKind} label={t(tk('figures'))} labelOf={(v) => t(nameKey(v))} testId="demo-kind" />
      <SymFigure fig={fig} label={t('geometry4.symmetry.figureLabel')} />
      <p className={`sym-fit ${isAxis ? 'is-yes' : 'is-no'}`} role="status" aria-live="polite" data-testid="demo-diagonal-result">
        {t(isAxis ? tk('diagonalAxis') : tk('diagonalNotAxis'))}
      </p>
    </div>
  );
}

// ------------------------------------------------------------------ painting with symmetry (mirror pencil, turn pencil, mandala)

export type PaintMode = 'none' | 'v' | 'h' | 'vh' | 'up' | 'diagonals' | 'turn2' | 'turn4' | 'mandala';

function paintMotions(mode: PaintMode, grid: GridSpec): Motion[] {
  if (mode === 'none') return [];
  if (mode === 'mandala') return [...layoutMotions('turn4', grid), ...layoutMotions('v', grid)];
  return layoutMotions(mode as Layout, grid);
}

/**
 * A pencil that keeps the picture symmetric: tapping a square fills it and all its images under the chosen mirror lines or
 * turns (the exact closure of the shared engine). With turns of 90 degrees and a mirror it is a mandala builder.
 */
export function PaintDemo({ modes, size = 8, initial }: { modes: readonly PaintMode[]; size?: number; initial?: PaintMode }) {
  const { t } = useTranslation();
  const grid = useMemo<GridSpec>(() => ({ cols: size, rows: size }), [size]);
  const [mode, setMode] = useState<PaintMode>(initial ?? modes[0]);
  const [filled, setFilled] = useState<Set<string>>(new Set());
  const motions = useMemo(() => paintMotions(mode, grid), [mode, grid]);
  const cells = useBoardCells('square', size, size);
  const fig = useMemo(() => boardFigure(grid, motions), [grid, motions]);
  const toggle = (key: string) => {
    const orbit = closeUnder(new Set([key]), motions, grid) ?? new Set([key]);
    setFilled((current) => {
      const next = new Set(current);
      if (current.has(key)) orbit.forEach((k) => next.delete(k));
      else orbit.forEach((k) => next.add(k));
      return next;
    });
  };
  return (
    <div className="sym-tool" data-testid="demo-paint">
      <Pick items={modes} value={mode} onChange={(m) => { setMode(m); setFilled(new Set()); }} label={t(tk('paint.modes'))} labelOf={(m) => t(tk(`paint.${m}`))} testId="demo-paint-mode" />
      <SymFigure fig={fig} label={t('geometry4.symmetry.ui.boardLabel')} className="sb" testId="demo-board" under={<BoardCells cells={cells} filled={filled} onToggle={toggle} nameOf={(key, i, on) => cellName(t, 'square', key, i, on)} />} />
      <p className="geo4-note" role="status" aria-live="polite" data-testid="demo-paint-count">{t(tk('paint.count'), { n: filled.size })}</p>
      <button type="button" className="sym-btn" data-testid="demo-paint-clear" disabled={filled.size === 0} onClick={() => setFilled(new Set())}>{t('geometry4.common.reset')}</button>
    </div>
  );
}

const TRI_ORDERS = ['6', '3', '2'] as const;
type TriOrder = (typeof TRI_ORDERS)[number];
const TRI_STEPS: Record<TriOrder, number[]> = { '6': [1, 2, 3, 4, 5], '3': [2, 4], '2': [3] };

/** The same pencil on a triangular grid: turns of 60, 120 or 180 degrees about the marked point (a snowflake maker). */
export function TriPaintDemo() {
  const { t } = useTranslation();
  const [order, setOrder] = useState<TriOrder>('6');
  const [filled, setFilled] = useState<Set<string>>(new Set());
  const region = useMemo(() => triRegion(), []);
  const regionList = useMemo(() => [...region].sort(), [region]);
  const cells = useBoardCells('tri', 0, 0, regionList);
  const fig = useMemo(() => triFigure({ region }), [region]);
  const center = vertexCenter([0, 0]);
  const toggle = (key: string) => {
    const orbit = closeTri(new Set([key]), center, TRI_STEPS[order], region) ?? new Set([key]);
    setFilled((current) => {
      const next = new Set(current);
      if (current.has(key)) orbit.forEach((k) => next.delete(k));
      else orbit.forEach((k) => next.add(k));
      return next;
    });
  };
  return (
    <div className="sym-tool" data-testid="demo-tri">
      <Pick items={TRI_ORDERS} value={order} onChange={(o) => { setOrder(o); setFilled(new Set()); }} label={t(tk('paint.modes'))} labelOf={(o) => t(tk(`tri.${o}`))} testId="demo-tri-order" />
      <SymFigure fig={fig} label={t('geometry4.symmetry.ui.boardLabel')} className="sb" testId="demo-tri-board" under={<BoardCells cells={cells} filled={filled} onToggle={toggle} nameOf={(key, i, on) => cellName(t, 'tri', key, i, on)} />} />
      <p className="geo4-note" role="status" aria-live="polite" data-testid="demo-tri-count">{t(tk('paint.count'), { n: filled.size })}</p>
      <button type="button" className="sym-btn" data-testid="demo-tri-clear" disabled={filled.size === 0} onClick={() => setFilled(new Set())}>{t('geometry4.common.reset')}</button>
    </div>
  );
}

/** Fold a paper, cut squares from the folded part, open it: how many holes? (Holes touching the fold join.) */
export function FoldCutDemo() {
  const { t } = useTranslation();
  const cols = 6;
  const rows = 6;
  const w = cols / 2;
  const [cut, setCut] = useState<Set<string>>(new Set());
  const [open, setOpen] = useState(false);
  const grid = useMemo<GridSpec>(() => ({ cols, rows }), []);
  const opened = useMemo(() => closeUnder(cut, layoutMotions('v', grid), grid) ?? new Set<string>(), [cut, grid]);
  const holes = connectedComponents(opened).length;
  const halfCells = useBoardCells('square', w, rows);
  const toggle = (key: string) =>
    setCut((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  const foldedFig: SymFig = makeFig({ polys: [], lines: [{ id: 'fold', a: [w, -rows], b: [w, 0], tone: 'axis' }], box: [0, -rows, w, 0], pad: 0.05 });
  const openFig: SymFig = makeFig({ polys: [{ pts: [[0, -rows], [cols, -rows], [cols, 0], [0, 0]], tone: 'alt' }, ...[...opened].map((k) => squarePoly(k, 'cut'))], lines: [{ id: 'fold', a: [w, -rows], b: [w, 0], tone: 'axis' }], box: [0, -rows, cols, 0], pad: 0.05 });
  return (
    <div className="sym-tool" data-testid="demo-foldcut">
      {open ? (
        <SymFigure fig={openFig} label={t(tk('foldcut.openedLabel'))} testId="demo-foldcut-open" />
      ) : (
        <SymFigure fig={foldedFig} label={t(tk('foldcut.foldedLabel'))} className="sb" testId="demo-foldcut-folded" under={<BoardCells cells={halfCells} filled={cut} onToggle={toggle} nameOf={(key, i, on) => cellName(t, 'square', key, i, on)} />} />
      )}
      <button type="button" className="sym-btn" aria-pressed={open} data-testid="demo-foldcut-open-btn" onClick={() => setOpen(!open)}>{t(open ? tk('foldcut.fold') : tk('foldcut.open'))}</button>
      <p className="sym-fit" role="status" aria-live="polite" data-testid="demo-foldcut-holes">{open ? t(tk('foldcut.holes'), { n: holes, cuts: cut.size }) : t(tk('foldcut.hint'))}</p>
    </div>
  );
}

// ------------------------------------------------------------------ rotation

const TURN_FIGURES = { pinwheel4: () => DESIGNS.pinwheel4(), snowflake6: () => DESIGNS.snowflake6(), S: () => LETTERS.S, butterfly: () => DESIGNS.butterfly(), equilateral: () => shapeOf('equilateral') } as const;
type TurnFigureId = keyof typeof TURN_FIGURES;

/** The rotation lab: a slider with snap steps turns the figure over its dashed original outline about the marked centre. Guided: it says when the figure fits. */
export function TurnDemo() {
  const { t } = useTranslation();
  const [id, setId] = useState<TurnFigureId>('pinwheel4');
  const [deg, setDeg] = useState(0);
  const poly = useMemo(() => TURN_FIGURES[id](), [id]);
  const sym = useMemo(() => analyzePolygon(poly), [poly]);
  const fig = useMemo(() => turnFigure(poly, sym.center), [poly, sym]);
  const fits = deg % 360 !== 0 && rotationMatches(poly, sym.center, deg);
  return (
    <div className="sym-tool" data-testid="demo-turn">
      <Pick items={Object.keys(TURN_FIGURES) as TurnFigureId[]} value={id} onChange={(v) => { setDeg(0); setId(v); }} label={t(tk('figures'))} labelOf={(v) => t(tk(`fig.${v}`))} testId="demo-fig" />
      <TurnTool fig={fig} label={t('geometry4.symmetry.figureLabel')} step={15} value={deg} onChange={setDeg} fit={deg === 0 || deg === 360 ? null : fits} />
    </div>
  );
}

/** The order: the turns that fit, listed by the engine, the full turn counted once. */
export function OrderDemo() {
  const { t } = useTranslation();
  const [id, setId] = useState<TurnFigureId>('snowflake6');
  const poly = useMemo(() => TURN_FIGURES[id](), [id]);
  const sym = useMemo(() => analyzePolygon(poly), [poly]);
  const fig = useMemo(() => turnFigure(poly, sym.center), [poly, sym]);
  const turns = sym.rotations.map((a) => Math.round(a));
  return (
    <div className="sym-tool" data-testid="demo-order">
      <Pick items={Object.keys(TURN_FIGURES) as TurnFigureId[]} value={id} onChange={setId} label={t(tk('figures'))} labelOf={(v) => t(tk(`fig.${v}`))} testId="demo-fig" />
      <SymFigure fig={fig} label={t('geometry4.symmetry.figureLabel')} />
      <p className="sym-fit" role="status" aria-live="polite" data-testid="demo-order-turns">
        {turns.length === 0 ? t(tk('order.none')) : t(tk('order.turns'), { list: turns.map((a) => `${a}°`).join(', ') })}
      </p>
      <p className="sym-fit is-yes" data-testid="demo-order-result">{t(tk('order.result'), { n: sym.order })}</p>
    </div>
  );
}

const CLASS_FIGURES = { snowflake6: () => DESIGNS.snowflake6(), pinwheel5: () => DESIGNS.pinwheel5(), butterfly: () => DESIGNS.butterfly(), F: () => LETTERS.F, H: () => LETTERS.H, S: () => LETTERS.S } as const;
type ClassFigureId = keyof typeof CLASS_FIGURES;

/** A gallery: pick a design and read its mirror lines, its order and which of the four classes it belongs to. */
export function ClassifyDemo() {
  const { t } = useTranslation();
  const [id, setId] = useState<ClassFigureId>('snowflake6');
  const poly = useMemo(() => CLASS_FIGURES[id](), [id]);
  const sym = useMemo(() => analyzePolygon(poly), [poly]);
  const fig = useMemo(() => makeFig({ polys: [polyOf(poly)], lines: sym.axes.map((deg, i) => lineAt(`a${i}`, sym.center, deg, radiusOf(poly) * 1.3, 'axis')) }), [poly, sym]);
  return (
    <div className="sym-tool" data-testid="demo-classify">
      <Pick items={Object.keys(CLASS_FIGURES) as ClassFigureId[]} value={id} onChange={setId} label={t(tk('figures'))} labelOf={(v) => t(tk(`fig.${v}`))} testId="demo-fig" />
      <SymFigure fig={fig} label={t('geometry4.symmetry.figureLabel')} />
      <p className="sym-fit is-yes" role="status" aria-live="polite" data-testid="demo-classify-result">
        {t(tk('classify.result'), { axes: sym.axisCount, order: sym.order, class: t(`geometry4.symmetry.opt.class.${sym.symmetryClass}`) })}
      </p>
    </div>
  );
}

const AMOUNTS = [0, 0.04, 0.08, 0.14];

/** Ideal against approximate: how much a few moved corners (a photograph) change the symmetry the engine finds. */
export function IdealDemo() {
  const { t } = useTranslation();
  const [level, setLevel] = useState(0);
  const ideal = useMemo(() => DESIGNS.snowflake6(), []);
  const poly = useMemo(() => (level === 0 ? ideal : approximate(ideal, createSeededRandom(11), AMOUNTS[level])), [ideal, level]);
  const sym = useMemo(() => analyzePolygon(poly), [poly]);
  const fig = useMemo(() => makeFig({ polys: [polyOf(ideal, 'ghost'), polyOf(poly)] }), [ideal, poly]);
  return (
    <div className="sym-tool" data-testid="demo-ideal">
      <SymFigure fig={fig} label={t('geometry4.symmetry.figureLabel')} />
      <input className="sym-slider" type="range" min={0} max={3} step={1} value={level} data-testid="demo-ideal-slider" aria-label={t(tk('ideal.slider'))} aria-valuetext={t(tk(`ideal.level.${level}`))} onChange={(e) => setLevel(Number(e.target.value))} />
      <p className="sym-fit" role="status" aria-live="polite" data-testid="demo-ideal-result">{t(tk('ideal.result'), { level: t(tk(`ideal.level.${level}`)), axes: sym.axisCount, order: sym.order })}</p>
    </div>
  );
}

// ------------------------------------------------------------------ familiar shapes

const TABLE_KINDS: FamiliarKind[] = ['equilateral', 'isosceles', 'scalene', 'square', 'rectangle', 'parallelogram', 'isoTrapezoid'];

/** The table of familiar shapes: axes and order, measured by the engine from a drawn instance; the circle has infinitely many of both. */
export function ShapeTable() {
  const { t } = useTranslation();
  const [kind, setKind] = useState<FamiliarKind | 'circle'>('equilateral');
  const poly = useMemo(() => (kind === 'circle' ? null : shapeOf(kind)), [kind]);
  const sym = useMemo(() => (poly ? analyzePolygon(poly) : null), [poly]);
  const fig = useMemo(
    () => (poly && sym ? makeFig({ polys: [polyOf(poly)], lines: sym.axes.map((deg, i) => lineAt(`a${i}`, sym.center, deg, radiusOf(poly) * 1.3, 'axis')) }) : circleFigure()),
    [poly, sym],
  );
  return (
    <div className="sym-tool" data-testid="demo-table">
      <SymFigure fig={fig} label={t('geometry4.symmetry.figureLabel')} />
      <table className="sym-table">
        <thead>
          <tr>
            <th scope="col">{t(tk('table.shape'))}</th>
            <th scope="col">{t(tk('table.axes'))}</th>
            <th scope="col">{t(tk('table.order'))}</th>
          </tr>
        </thead>
        <tbody>
          {[...TABLE_KINDS, 'circle' as const].map((k) => {
            const facts = k === 'circle' ? null : kindFacts(k);
            return (
              <tr key={k} className={kind === k ? 'is-picked' : undefined}>
                <td>
                  <button type="button" aria-pressed={kind === k} data-testid={`demo-table-${k}`} onClick={() => setKind(k)}>
                    {t(nameKey(k))}
                  </button>
                </td>
                <td data-testid={`demo-table-${k}-axes`}>{facts ? facts.axes : '∞'}</td>
                <td data-testid={`demo-table-${k}-order`}>{facts ? facts.order : '∞'}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className="geo4-note">{t(tk('table.note'))}</p>
    </div>
  );
}

/** The circle: every line through the centre is an axis, however many are drawn. */
export function CircleDemo() {
  const { t } = useTranslation();
  const [count, setCount] = useState(3);
  const fig = useMemo(
    () => makeFig({ polys: [], circles: [{ id: 'c', c: [0, 0], r: 1, tone: 'shape' }], lines: Array.from({ length: count }, (_, i) => lineAt(`d${i}`, { x: 0, y: 0 }, (180 / count) * i, 1.25, 'axis')), box: [-1.4, -1.4, 1.4, 1.4], pad: 0 }),
    [count],
  );
  return (
    <div className="sym-tool" data-testid="demo-circle">
      <SymFigure fig={fig} label={t('geometry4.symmetry.figureLabel')} />
      <button type="button" className="sym-btn" data-testid="demo-circle-more" onClick={() => setCount((c) => Math.min(24, c * 2))}>{t(tk('circle.more'))}</button>
      <p className="sym-fit is-yes" role="status" aria-live="polite" data-testid="demo-circle-text">{t(tk('circle.text'), { n: count })}</p>
    </div>
  );
}

const CLAIM_IDS = CLAIMS.map((c) => c.id);

/** A false general claim and a shape that shows it is false (found by the engine among the familiar shapes). */
export function ClaimsDemo() {
  const { t } = useTranslation();
  const [id, setId] = useState<string>(CLAIM_IDS[0]);
  const claim = CLAIMS.find((c) => c.id === id)!;
  const example = useMemo(() => FAMILIAR_KINDS.find((kind) => refutes(claim, kindFacts(kind)))!, [claim]);
  const facts = kindFacts(example);
  const fig = useMemo(() => makeFig({ polys: [polyOf(shapeOf(example))] }), [example]);
  return (
    <div className="sym-tool" data-testid="demo-claims">
      <Pick items={CLAIM_IDS} value={id} onChange={setId} label={t(tk('claims.pick'))} labelOf={(v) => t(`geometry4.familiarShapes.claim.${v}`)} testId="demo-claim" />
      <SymFigure fig={fig} label={t('geometry4.symmetry.figureLabel')} />
      <p className="sym-fit is-yes" role="status" aria-live="polite" data-testid="demo-claims-result">
        {t(tk('claims.result'), { shape: t(nameKey(example)), axes: facts.axes, order: facts.order, sides: facts.sides })}
      </p>
    </div>
  );
}

const ANY = 'any';
const countChoices = (max: number): string[] => [ANY, ...Array.from({ length: max + 1 }, (_, i) => String(i))];

/** Find a shape from its properties: choose the number of axes, the order and the right angles and see which shapes are left. */
export function InferDemo() {
  const { t } = useTranslation();
  const [axes, setAxes] = useState(ANY);
  const [order, setOrder] = useState(ANY);
  const [right, setRight] = useState(ANY);
  const matches = FAMILIAR_KINDS.filter((kind) => {
    const f = kindFacts(kind);
    return (axes === ANY || f.axes === Number(axes)) && (order === ANY || f.order === Number(order)) && (right === ANY || f.rightAngles === Number(right));
  });
  const select = (label: string, value: string, set: (v: string) => void, max: number, testId: string) => (
    <label className="sym-tool-row">
      <span>{label}</span>
      <select className="sym-btn" value={value} data-testid={testId} onChange={(e) => set(e.target.value)}>
        {countChoices(max).map((v) => <option key={v} value={v}>{v === ANY ? t(tk('infer.any')) : v}</option>)}
      </select>
    </label>
  );
  return (
    <div className="sym-tool" data-testid="demo-infer">
      {select(t(tk('infer.axes')), axes, setAxes, 6, 'demo-infer-axes')}
      {select(t(tk('infer.order')), order, setOrder, 6, 'demo-infer-order')}
      {select(t(tk('infer.right')), right, setRight, 4, 'demo-infer-right')}
      <p className="sym-fit is-yes" role="status" aria-live="polite" data-testid="demo-infer-result">
        {matches.length === 0 ? t(tk('infer.none')) : t(tk('infer.matches'), { list: matches.map((k) => t(nameKey(k))).join(', ') })}
      </p>
    </div>
  );
}
