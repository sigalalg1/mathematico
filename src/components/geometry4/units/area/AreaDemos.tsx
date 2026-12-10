import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CellGridFigure } from '../../../geometry/grid/CellGridFigure';
import { SelectGrid } from '../../../geometry/grid/SelectGrid';
import { RectsBlock } from './RectsBlock';
import {
  emptySelection,
  makeModel,
  rectKeys,
  resetSelection,
  toggleCell,
  undoSelection,
  unionOfRects,
  verifyPartition,
  type Rect,
  type SelectionState,
} from '../../../../geometry/grid';
import { ltr } from '../../../../geometry4/format';
import { factorPairs, tilesFitSameDirection } from '../../../../geometry4/units/area/facts';
import { FAMILIES } from '../../../../geometry4/units/area/questions';
import type { Evaluation, Geo4Question } from '../../../../geometry4/question';
import { createSeededRandom } from '../../../../utils/seededRandom';
import { makeFigure, rectDims, rectLayer } from '../../../../geometry4/units/area/common';
import './AreaUnit.css';

const P = 'geometry4.area.demo';

// ------------------------------------------------------------------ 1: cover with unit squares

const COVER_GRID = { cols: 6, rows: 4 };

/** Tap squares to cover the rectangle; the count follows. Undo and reset come from the grid engine. */
export function CoverDemo() {
  const { t } = useTranslation();
  const model = useMemo(() => makeModel(COVER_GRID), []);
  const [state, setState] = useState<SelectionState>(emptySelection);
  const done = state.selected.size === COVER_GRID.cols * COVER_GRID.rows;
  return (
    <div className="area-demo" data-testid="area-cover">
      <SelectGrid
        grid={COVER_GRID}
        selected={state.selected}
        onToggle={(c, r) => setState((s) => toggleCell(model, s, { c, r }))}
        label={t(`${P}.cover.label`)}
        cellLabel={(c, r, on) => t(`${P}.cover.cell`, { col: c + 1, row: r + 1, state: t(on ? `${P}.cover.covered` : `${P}.cover.empty`) })}
      />
      <p className="area-demo-facts" role="status" aria-live="polite" data-testid="cover-count">
        {t(`${P}.cover.count`, { n: state.selected.size, total: COVER_GRID.cols * COVER_GRID.rows })}
        {done ? ` ${t(`${P}.cover.done`, { rows: COVER_GRID.rows, cols: COVER_GRID.cols })}` : ''}
      </p>
      <div className="geo4-actions">
        <button type="button" className="geo4-secondary" data-testid="cover-undo" disabled={state.history.length === 0} onClick={() => setState(undoSelection)}>
          {t('geometry4.common.undo')}
        </button>
        <button type="button" className="geo4-secondary" data-testid="cover-reset" disabled={state.selected.size === 0} onClick={() => setState(resetSelection)}>
          {t('geometry4.common.reset')}
        </button>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ 2: rows x columns

export function Stepper({ label, value, min, max, onChange, testId }: { label: string; value: number; min: number; max: number; onChange: (v: number) => void; testId: string }) {
  const { t } = useTranslation();
  return (
    <span className="area-stepper" role="group" aria-label={label}>
      <button type="button" className="area-step-btn" aria-label={t(`${P}.less`, { what: label })} data-testid={`${testId}-less`} disabled={value <= min} onClick={() => onChange(value - 1)}>
        −
      </button>
      <span dir="ltr" className="area-demo-facts" data-testid={`${testId}-value`}>
        {label} {value}
      </span>
      <button type="button" className="area-step-btn" aria-label={t(`${P}.more`, { what: label })} data-testid={`${testId}-more`} disabled={value >= max} onClick={() => onChange(value + 1)}>
        +
      </button>
    </span>
  );
}

/** Change the rows and columns of a rectangle; the area is rows x columns. */
export function DimsDemo() {
  const { t } = useTranslation();
  const [w, setW] = useState(5);
  const [h, setH] = useState(3);
  const rect: Rect = { c: 0, r: 0, w, h };
  return (
    <div className="area-demo" data-testid="area-dims">
      <CellGridFigure figure={makeFigure([rectLayer(rect, 'shape')], rectDims(rect))} label={t(`${P}.dims.figure`, { w, h })} />
      <div className="area-demo-row">
        <Stepper label={t(`${P}.dims.columns`)} value={w} min={1} max={10} onChange={setW} testId="dims-w" />
        <Stepper label={t(`${P}.dims.rows`)} value={h} min={1} max={7} onChange={setH} testId="dims-h" />
      </div>
      <p className="area-demo-facts" role="status" aria-live="polite" data-testid="dims-area">
        {t(`${P}.dims.fact`, { rows: h, cols: w, area: unionOfRects([rect]).size })}
      </p>
    </div>
  );
}

// ------------------------------------------------------------------ 3: same area, different rectangles

const SAME_AREA_CHOICES = [12, 16, 24];

/** Pick an area, then walk through every rectangle with that area: same area, different shapes. */
export function SameAreaDemo() {
  const { t } = useTranslation();
  const [area, setArea] = useState(12);
  const [index, setIndex] = useState(0);
  const pairs = useMemo(() => factorPairs(area).filter(([a]) => a >= 1), [area]);
  const [a, b] = pairs[index % pairs.length];
  const rect: Rect = { c: 0, r: 0, w: b, h: a };
  return (
    <div className="area-demo" data-testid="area-same">
      <div className="area-demo-row" role="group" aria-label={t(`${P}.same.pick`)}>
        {SAME_AREA_CHOICES.map((n) => (
          <button key={n} type="button" className={`geo4-chip${n === area ? ' area-chip-on' : ''}`} aria-pressed={n === area} data-testid={`same-${n}`} onClick={() => { setArea(n); setIndex(0); }}>
            {n}
          </button>
        ))}
      </div>
      <CellGridFigure figure={makeFigure([rectLayer(rect, 'shape')], rectDims(rect))} label={t(`${P}.same.figure`, { w: b, h: a })} />
      <p className="area-demo-facts" role="status" aria-live="polite" data-testid="same-fact">
        {t(`${P}.same.fact`, { rows: a, cols: b, area, n: pairs.length })}
      </p>
      <div className="geo4-actions">
        <button type="button" className="geo4-secondary" data-testid="same-next" onClick={() => setIndex((i) => (i + 1) % pairs.length)}>
          {t(`${P}.same.next`)}
        </button>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ 4: units

/** One unit square, in cm and in m: the unit of area is a square. */
export function UnitsDemo() {
  const { t } = useTranslation();
  const [unit, setUnit] = useState<'cm' | 'm'>('cm');
  const one: Rect = { c: 0, r: 0, w: 1, h: 1 };
  return (
    <div className="area-demo" data-testid="area-units">
      <div className="area-demo-row" role="group" aria-label={t(`${P}.units.pick`)}>
        {(['cm', 'm'] as const).map((u) => (
          <button key={u} type="button" className={`geo4-chip${u === unit ? ' area-chip-on' : ''}`} aria-pressed={u === unit} data-testid={`unit-${u}`} onClick={() => setUnit(u)}>
            {t(`geometry4.area.unit.${u}2`)}
          </button>
        ))}
      </div>
      <CellGridFigure figure={makeFigure([rectLayer(one, 'shape')], [{ x: 0.5, y: -0.5, text: '1', tone: 'dim' }, { x: -0.5, y: 0.5, text: '1', tone: 'dim' }])} label={t(`${P}.units.figure`)} className="area-unit-figure" />
      <p className="area-demo-facts" role="status" aria-live="polite" data-testid="units-fact">
        {t(`${P}.units.${unit}`)}
      </p>
    </div>
  );
}

// ------------------------------------------------------------------ 5: tiles

const FLOOR = { w: 6, h: 4 };

/** Choose a tile size: the floor is covered exactly only when whole tiles fit its sides; the tile count is not the area. */
export function TilingDemo() {
  const { t } = useTranslation();
  const [a, setA] = useState(2);
  const [b, setB] = useState(2);
  const fits = tilesFitSameDirection(FLOOR.w, FLOOR.h, a, b);
  const turned = !(FLOOR.w % a === 0 && FLOOR.h % b === 0);
  const [tw, th] = turned ? [b, a] : [a, b];
  const cols = Math.floor(FLOOR.w / tw);
  const rows = Math.floor(FLOOR.h / th);
  const even: string[] = [];
  const odd: string[] = [];
  const covered = new Set<string>();
  for (let j = 0; j < rows; j += 1) {
    for (let i = 0; i < cols; i += 1) {
      const keys = rectKeys({ c: i * tw, r: j * th, w: tw, h: th });
      keys.forEach((key) => covered.add(key));
      ((i + j) % 2 === 0 ? even : odd).push(...keys);
    }
  }
  const floor = rectKeys({ c: 0, r: 0, w: FLOOR.w, h: FLOOR.h });
  const bare = floor.filter((key) => !covered.has(key));
  return (
    <div className="area-demo" data-testid="area-tiling">
      <CellGridFigure
        figure={makeFigure(
          [
            { tone: 'shape', cells: even, units: false },
            { tone: 'alt', cells: odd, units: false },
            { tone: 'cut', cells: bare, units: false },
          ],
          rectDims({ c: 0, r: 0, w: FLOOR.w, h: FLOOR.h }),
        )}
        label={t(`${P}.tiles.figure`)}
      />
      <div className="area-demo-row">
        <Stepper label={t(`${P}.tiles.width`)} value={a} min={1} max={4} onChange={setA} testId="tile-a" />
        <Stepper label={t(`${P}.tiles.height`)} value={b} min={1} max={4} onChange={setB} testId="tile-b" />
      </div>
      <p className="area-demo-facts" role="status" aria-live="polite" data-testid="tile-fact">
        {fits
          ? t(`${P}.tiles.fits`, { n: cols * rows, tile: a * b, area: FLOOR.w * FLOOR.h })
          : t(`${P}.tiles.noFit`, { bare: bare.length })}
      </p>
    </div>
  );
}

// ------------------------------------------------------------------ 6: composite shapes

const L_TOP: Rect = { c: 0, r: 0, w: 6, h: 2 };
const L_BOTTOM: Rect = { c: 0, r: 2, w: 3, h: 3 };
const L_SHAPE = unionOfRects([L_TOP, L_BOTTOM]);
const CUTS: Record<'across' | 'down' | 'subtract', { parts: Rect[]; whole?: Rect }> = {
  across: { parts: [L_TOP, L_BOTTOM] },
  down: { parts: [{ c: 0, r: 0, w: 3, h: 5 }, { c: 3, r: 0, w: 3, h: 2 }] },
  subtract: { parts: [], whole: { c: 0, r: 0, w: 6, h: 5 } },
};

/** An L-shape: cut it two ways into rectangles (the engine checks they cover it exactly), or complete it and subtract. */
export function CompositeDemo() {
  const { t } = useTranslation();
  const [mode, setMode] = useState<'across' | 'down' | 'subtract'>('across');
  const cut = CUTS[mode];
  const layers =
    mode === 'subtract'
      ? [
          { tone: 'shape' as const, cells: [...L_SHAPE], units: false },
          { tone: 'cut' as const, cells: rectKeys({ c: 3, r: 2, w: 3, h: 3 }), units: false },
        ]
      : cut.parts.map((rect, i) => rectLayer(rect, i === 0 ? ('a' as const) : ('b' as const), { units: false }));
  const check = mode === 'subtract' ? null : verifyPartition(L_SHAPE, cut.parts);
  const sizes = cut.parts.map((rect) => `${rect.w} × ${rect.h}`);
  const areas = cut.parts.map((rect) => rect.w * rect.h);
  return (
    <div className="area-demo" data-testid="area-composite">
      <div className="area-demo-row" role="group" aria-label={t(`${P}.composite.pick`)}>
        {(['across', 'down', 'subtract'] as const).map((m) => (
          <button key={m} type="button" className={`geo4-chip${m === mode ? ' area-chip-on' : ''}`} aria-pressed={m === mode} data-testid={`cut-${m}`} onClick={() => setMode(m)}>
            {t(`${P}.composite.${m}`)}
          </button>
        ))}
      </div>
      <CellGridFigure figure={makeFigure(layers, [])} label={t(`${P}.composite.figure`)} />
      <p className="area-demo-facts" role="status" aria-live="polite" data-testid="composite-fact">
        {mode === 'subtract'
          ? t(`${P}.composite.factSubtract`, { whole: 30, cut: 9, area: L_SHAPE.size })
          : `${t(`${P}.composite.factAdd`, { sum: areas.join(' + '), area: areas.reduce((x, y) => x + y, 0) })} ${check?.ok ? t(`${P}.composite.exact`) : ''}`}
      </p>
      <p className="geo4-note" dir="ltr" data-testid="composite-sizes">
        {mode === 'subtract' ? '6 × 5 − 3 × 3' : sizes.join(' + ')}
      </p>
    </div>
  );
}

// ------------------------------------------------------------------ 7: architect

/** A first architect challenge, played right in the lesson with the same board and the same checking as the practice. */
export function ArchitectDemo() {
  const { t } = useTranslation();
  const question = useMemo<Geo4Question>(() => {
    const family = FAMILIES.find((f) => f.family === 'roomPlan')!;
    return family.make({ random: createSeededRandom(11), difficulty: 'basic', index: 0, id: 'lesson-plan' });
  }, []);
  const [result, setResult] = useState<Evaluation | null>(null);
  const resolve = (v: string | number) => (typeof v === 'string' ? (v.startsWith('i18n:') ? t(v.slice(5)) : ltr(v)) : v);
  const params = Object.fromEntries(Object.entries(question.promptParams ?? {}).map(([key, v]) => [key, resolve(v)]));
  return (
    <div className="area-demo" data-testid="area-architect">
      <p className="geo4-prompt">{t(question.promptKey, params)}</p>
      <RectsBlock
        question={question}
        locked={false}
        marks={result?.marks ?? {}}
        onEdit={() => setResult(null)}
        submit={(value) => setResult(question.evaluate(value))}
      />
      {result && (
        <p className={`geo4-feedback ${result.correct ? 'is-correct' : 'is-wrong'}`} role="status" aria-live="polite" data-testid="architect-result">
          <span className="geo4-feedback-icon" aria-hidden="true">{result.correct ? '✓' : '✕'}</span>
          {t(result.messageKey, Object.fromEntries(Object.entries(result.messageParams ?? {}).map(([key, v]) => [key, resolve(v)])))}
        </p>
      )}
    </div>
  );
}
