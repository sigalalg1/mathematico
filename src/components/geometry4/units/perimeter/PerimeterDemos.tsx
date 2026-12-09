import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CellGridFigure } from '../../../geometry/grid/CellGridFigure';
import { SelectGrid } from '../../../geometry/grid/SelectGrid';
import { TraceBoard } from '../../../geometry/grid/TraceBoard';
import {
  boundaryEdgeKeys,
  boundaryLength,
  emptySelection,
  makeModel,
  outerBoundaryLength,
  holeBoundaryLength,
  parseEdgeKey,
  rectKeys,
  rectanglesWithArea,
  rectanglesWithPerimeter,
  resetSelection,
  shapeFacts,
  toggleCell,
  undoSelection,
  unionOfRects,
  type Dims,
  type Rect,
  type SelectionState,
} from '../../../../geometry/grid';
import { ltr } from '../../../../geometry4/format';
import { FAMILIES } from '../../../../geometry4/units/perimeter/questions';
import { makeFigure, rectDims, rectLayer, rectWithHole } from '../../../../geometry4/units/perimeter/common';
import type { Evaluation, Geo4Question } from '../../../../geometry4/question';
import { createSeededRandom } from '../../../../utils/seededRandom';
import { Stepper } from '../area/AreaDemos';
import { CellsBlock } from './PerimeterBlocks';
import '../area/AreaUnit.css';
import './PerimeterUnit.css';

const D = 'geometry4.perimeter.demo';

// ------------------------------------------------------------------ 1: trace the boundary

const TRACE_SHAPE = new Set(['0,0', '1,0', '2,0', '0,1', '1,1', '0,2']);

/** Tap the edges around the shape: edges shared by two squares are inside, so they are never on the path. */
export function TraceDemo() {
  const { t } = useTranslation();
  const boundary = useMemo(() => boundaryEdgeKeys(TRACE_SHAPE), []);
  const [traced, setTraced] = useState<Set<string>>(new Set());
  const onPath = [...traced].filter((key) => boundary.has(key)).length;
  const inside = [...traced].filter((key) => !boundary.has(key)).length;
  const marks = Object.fromEntries([...traced].filter((key) => !boundary.has(key)).map((key) => [key, 'wrong' as const]));
  return (
    <div className="perim-demo" data-testid="perim-trace">
      <TraceBoard
        cells={TRACE_SHAPE}
        traced={traced}
        marks={marks}
        label={t(`${D}.trace.label`)}
        edgeLabel={(key, on) => {
          const e = parseEdgeKey(key)!;
          return t(e.horizontal ? 'geometry4.perimeter.trace.edgeH' : 'geometry4.perimeter.trace.edgeV', { x: e.x + 1, y: e.y + 1, state: t(on ? 'geometry4.perimeter.trace.on' : 'geometry4.perimeter.trace.off') });
        }}
        onToggle={(key) =>
          setTraced((current) => {
            const next = new Set(current);
            if (next.has(key)) next.delete(key);
            else next.add(key);
            return next;
          })
        }
      />
      <p className="area-demo-facts" role="status" aria-live="polite" data-testid="trace-fact">
        {onPath === boundary.size && inside === 0
          ? t(`${D}.trace.done`, { n: boundary.size })
          : t(`${D}.trace.count`, { n: onPath, total: boundary.size })}
        {inside > 0 ? ` ${t(`${D}.trace.inside`)}` : ''}
      </p>
      <div className="geo4-actions">
        <button type="button" className="geo4-secondary" data-testid="trace-reset" disabled={traced.size === 0} onClick={() => setTraced(new Set())}>
          {t('geometry4.common.reset')}
        </button>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ 2: area and perimeter of a shape you build

const EXPLORE_GRID = { cols: 6, rows: 4 };

/** Build any shape: the area (squares) and the perimeter (edges on the boundary) are shown live, and they are different numbers. */
export function ExploreDemo() {
  const { t } = useTranslation();
  const model = useMemo(() => makeModel(EXPLORE_GRID), []);
  const [state, setState] = useState<SelectionState>(emptySelection);
  const facts = shapeFacts(state.selected);
  return (
    <div className="perim-demo" data-testid="perim-explore">
      <SelectGrid
        grid={EXPLORE_GRID}
        selected={state.selected}
        onToggle={(c, r) => setState((s) => toggleCell(model, s, { c, r }))}
        label={t(`${D}.explore.label`)}
        cellLabel={(c, r, on) => t('geometry4.perimeter.cells.cell', { col: c + 1, row: r + 1, state: t(on ? 'geometry4.perimeter.cells.on' : 'geometry4.perimeter.cells.off') })}
      />
      <p className="area-demo-facts" role="status" aria-live="polite" data-testid="explore-fact">
        {t(`${D}.explore.fact`, { area: facts.area, perimeter: facts.perimeter })}
        {facts.components > 1 ? ` ${t(`${D}.explore.pieces`, { n: facts.components })}` : ''}
      </p>
      <div className="geo4-actions">
        <button type="button" className="geo4-secondary" data-testid="explore-undo" disabled={state.history.length === 0} onClick={() => setState(undoSelection)}>
          {t('geometry4.common.undo')}
        </button>
        <button type="button" className="geo4-secondary" data-testid="explore-reset" disabled={state.selected.size === 0} onClick={() => setState(resetSelection)}>
          {t('geometry4.common.reset')}
        </button>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ 3: rectangle perimeter, equal calculations

/** Change the length and the width: several calculations give the same perimeter, and the area is a different number. */
export function RectDemo() {
  const { t } = useTranslation();
  const [w, setW] = useState(6);
  const [h, setH] = useState(3);
  const rect: Rect = { c: 0, r: 0, w, h };
  const p = boundaryLength(new Set(rectKeys(rect)));
  return (
    <div className="perim-demo" data-testid="perim-rect">
      <CellGridFigure figure={makeFigure([rectLayer(rect, 'shape', { units: false })], rectDims(rect))} label={t(`${D}.rect.figure`, { w, h })} />
      <div className="area-demo-row">
        <Stepper label={t(`${D}.rect.length`)} value={w} min={1} max={9} onChange={setW} testId="perim-w" />
        <Stepper label={t(`${D}.rect.width`)} value={h} min={1} max={7} onChange={setH} testId="perim-h" />
      </div>
      <p className="perim-expression" data-testid="rect-calcs">
        {`${w} + ${h} + ${w} + ${h} = 2 × (${w} + ${h}) = 2 × ${w} + 2 × ${h} = ${p}`}
      </p>
      <p className="area-demo-facts" role="status" aria-live="polite" data-testid="rect-fact">
        {t(`${D}.rect.fact`, { p, area: w * h })}
      </p>
    </div>
  );
}

// ------------------------------------------------------------------ 4: same area / same perimeter

/** All the rectangles of a given area (their perimeters differ) or of a given perimeter (their areas differ). */
export function SameDemo() {
  const { t } = useTranslation();
  const [mode, setMode] = useState<'area' | 'perimeter'>('area');
  const [value, setValue] = useState(12);
  const [picked, setPicked] = useState(0);
  const choices = mode === 'area' ? [12, 16, 24] : [16, 20, 24];
  const rects: Dims[] = mode === 'area' ? rectanglesWithArea(value) : rectanglesWithPerimeter(value);
  const d = rects[Math.min(picked, rects.length - 1)];
  const rect: Rect = { c: 0, r: 0, w: d.b, h: d.a };
  const measure = (x: Dims) => (mode === 'area' ? 2 * (x.a + x.b) : x.a * x.b);
  return (
    <div className="perim-demo" data-testid="perim-same">
      <div className="area-demo-row" role="group" aria-label={t(`${D}.same.mode`)}>
        {(['area', 'perimeter'] as const).map((m) => (
          <button key={m} type="button" className={`geo4-chip${m === mode ? ' area-chip-on' : ''}`} aria-pressed={m === mode} data-testid={`same-mode-${m}`} onClick={() => { setMode(m); setValue(m === 'area' ? 12 : 20); setPicked(0); }}>
            {t(`${D}.same.${m}`)}
          </button>
        ))}
      </div>
      <div className="area-demo-row" role="group" aria-label={t(`${D}.same.pick`)}>
        {choices.map((c) => (
          <button key={c} type="button" className={`geo4-chip${c === value ? ' area-chip-on' : ''}`} aria-pressed={c === value} data-testid={`same-${mode}-${c}`} onClick={() => { setValue(c); setPicked(0); }}>
            {c}
          </button>
        ))}
      </div>
      <CellGridFigure figure={makeFigure([rectLayer(rect, 'shape', { units: false })], rectDims(rect))} label={t(`${D}.rect.figure`, { w: rect.w, h: rect.h })} />
      <table className="perim-table" data-testid="same-table">
        <thead>
          <tr>
            <th>{t(`${D}.same.size`)}</th>
            <th>{t(`${D}.same.${mode === 'area' ? 'perimeterCol' : 'areaCol'}`)}</th>
          </tr>
        </thead>
        <tbody>
          {rects.map((x, i) => (
            <tr key={`${x.a}x${x.b}`} className={i === picked ? 'is-picked' : undefined}>
              <td>
                <button type="button" data-testid={`same-row-${x.a}x${x.b}`} onClick={() => setPicked(i)}>
                  {x.a} × {x.b}
                </button>
              </td>
              <td data-testid={`same-value-${x.a}x${x.b}`}>{measure(x)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="area-demo-facts" role="status" aria-live="polite" data-testid="same-fact">
        {t(`${D}.same.fact.${mode}`, { n: value, count: rects.length })}
      </p>
    </div>
  );
}

// ------------------------------------------------------------------ 5: joining and holes

const JOIN_A: Rect = { c: 0, r: 0, w: 3, h: 2 };
const JOIN_B: Rect = { c: 3, r: 0, w: 2, h: 2 };

/** Two rectangles apart and joined (the shared side is hidden), then a rectangle with a hole: which boundary is measured. */
export function JoinDemo() {
  const { t } = useTranslation();
  const [mode, setMode] = useState<'apart' | 'joined' | 'outer' | 'hole' | 'all'>('apart');
  const hole = useMemo(() => rectWithHole(createSeededRandom(3), 5, 4, 2, 1), []);
  const a = new Set(rectKeys(JOIN_A));
  const b = new Set(rectKeys(JOIN_B));
  const joined = unionOfRects([JOIN_A, JOIN_B]);
  const pa = boundaryLength(a);
  const pb = boundaryLength(b);
  const pj = boundaryLength(joined);
  const isHole = mode === 'outer' || mode === 'hole' || mode === 'all';
  const figure = isHole
    ? makeFigure([{ tone: 'shape', cells: [...hole.cells] }, { tone: 'cut', cells: rectKeys(hole.hole), units: false }])
    : makeFigure([rectLayer(JOIN_A, 'a'), rectLayer(mode === 'apart' ? { ...JOIN_B, c: 4 } : JOIN_B, 'b')]);
  const fact =
    mode === 'apart' ? t(`${D}.join.factApart`, { pa, pb, sum: pa + pb })
    : mode === 'joined' ? t(`${D}.join.factJoined`, { p: pj, sum: pa + pb, shared: (pa + pb - pj) / 2 })
    : mode === 'outer' ? t(`${D}.hole.outer`, { n: outerBoundaryLength(hole.cells) })
    : mode === 'hole' ? t(`${D}.hole.hole`, { n: holeBoundaryLength(hole.cells) })
    : t(`${D}.hole.all`, { outer: outerBoundaryLength(hole.cells), hole: holeBoundaryLength(hole.cells), n: boundaryLength(hole.cells) });
  return (
    <div className="perim-demo" data-testid="perim-join">
      <div className="area-demo-row" role="group" aria-label={t(`${D}.join.pick`)}>
        {(['apart', 'joined', 'outer', 'hole', 'all'] as const).map((m) => (
          <button key={m} type="button" className={`geo4-chip${m === mode ? ' area-chip-on' : ''}`} aria-pressed={m === mode} data-testid={`join-${m}`} onClick={() => setMode(m)}>
            {t(`${D}.join.${m}`)}
          </button>
        ))}
      </div>
      <CellGridFigure figure={figure} label={t(`${D}.join.figure`)} />
      <p className="area-demo-facts" role="status" aria-live="polite" data-testid="join-fact">
        {fact}
      </p>
    </div>
  );
}

// ------------------------------------------------------------------ 6: stories: fence or paint?

const STORIES = ['fence', 'paint', 'frame', 'carpet'] as const;
const STORY_KIND: Record<(typeof STORIES)[number], 'perimeter' | 'area'> = { fence: 'perimeter', paint: 'area', frame: 'perimeter', carpet: 'area' };

/** A story asks for a perimeter (a length around) or an area (a surface): the kind decides the unit. */
export function StoryDemo() {
  const { t } = useTranslation();
  const [story, setStory] = useState<(typeof STORIES)[number]>('fence');
  const kind = STORY_KIND[story];
  const rect: Rect = { c: 0, r: 0, w: 6, h: 4 };
  const figure = kind === 'perimeter' ? makeFigure([rectLayer(rect, 'shape', { units: false })], rectDims(rect)) : makeFigure([rectLayer(rect, 'shape')], rectDims(rect));
  return (
    <div className="perim-demo" data-testid="perim-story">
      <div className="area-demo-row" role="group" aria-label={t(`${D}.story.pick`)}>
        {STORIES.map((s) => (
          <button key={s} type="button" className={`geo4-chip${s === story ? ' area-chip-on' : ''}`} aria-pressed={s === story} data-testid={`story-${s}`} onClick={() => setStory(s)}>
            {t(`${D}.story.${s}`)}
          </button>
        ))}
      </div>
      <CellGridFigure figure={figure} label={t(`${D}.rect.figure`, { w: 6, h: 4 })} />
      <p className="area-demo-facts" role="status" aria-live="polite" data-testid="story-fact">
        {t(`${D}.story.fact.${kind}`, { p: 20, area: 24 })}
      </p>
    </div>
  );
}

// ------------------------------------------------------------------ 7: build a shape

/** A first "build a shape" challenge, played in the lesson with the same board and the same checking as the practice. */
export function BuildDemo() {
  const { t } = useTranslation();
  const question = useMemo<Geo4Question>(() => {
    const family = FAMILIES.find((f) => f.family === 'buildShape')!;
    return family.make({ random: createSeededRandom(5), difficulty: 'basic', index: 0, id: 'lesson-build' });
  }, []);
  const [result, setResult] = useState<Evaluation | null>(null);
  const params = Object.fromEntries(Object.entries(question.promptParams ?? {}).map(([key, v]) => [key, typeof v === 'string' ? ltr(v) : v]));
  return (
    <div className="perim-demo" data-testid="perim-build">
      <p className="geo4-prompt">{t(question.promptKey, params)}</p>
      <CellsBlock question={question} locked={false} marks={{}} onEdit={() => setResult(null)} submit={(value) => setResult(question.evaluate(value))} />
      {result && (
        <p className={`geo4-feedback ${result.correct ? 'is-correct' : 'is-wrong'}`} role="status" aria-live="polite" data-testid="build-result">
          <span className="geo4-feedback-icon" aria-hidden="true">{result.correct ? '✓' : '✕'}</span>
          {t(result.messageKey, result.messageParams)}
        </p>
      )}
    </div>
  );
}
