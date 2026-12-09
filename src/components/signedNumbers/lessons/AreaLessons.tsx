/**
 * "Learn and understand" for the four G7A-11 topics: perimeter and area of
 * rectangles and composite shapes, the area of a right triangle, the height
 * and area of a triangle, and quadrilaterals with perpendicular diagonals.
 * Every step is a small experiment on the same exact figures as the practice
 * (buttons, not dragging, so they work with a keyboard and a screen reader).
 */
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { LessonSteps, type LessonStep } from './LessonSteps';
import { Block, Choice, Equation } from './MulDivLessons';
import { PlaneView } from '../PlaneView';
import { PolyView } from '../PolyView';
import { isolateMath } from './isolateMath';
import { DIM_TIMES } from '../../../i18n/mathOps';
import { superscripts } from '../../../signedNumbers/exprTree';
import { isPolygonProblem, pt, rectilinearProperties } from '../../../signedNumbers/plane/planeModel';
import { planeFor } from '../../../signedNumbers/units/planeKit';
import {
  APEXES,
  CROSS_ANGLES,
  DIAG_SHAPES,
  FEET,
  HALF_CHOICES,
  NEEDS_PARTS,
  RECT_CHOICES,
  SHAPES,
  cornerFigure,
  diagonalsFigure,
  formulaFigure,
  halfFigure,
  heightFigure,
  lShapeFigure,
  legsFigure,
  rectangleFigure,
  slantedFigure,
  slideFigure,
  slidePerimeter,
  type DiagShape,
  type HalfChoice,
  type RectChoice,
  type TriShape,
} from '../../../signedNumbers/units/areaLessonFigures';
import './MulDivLessons.css';
import './TriangleLessons.css';

const LRI = '⁦';
const PDI = '⁩';

function useSay() {
  const { t } = useTranslation();
  return (key: string, values: Record<string, string | number> = {}): string =>
    superscripts(t(key, Object.fromEntries(Object.entries(values).map(([name, value]) => [name, `${LRI}${String(value).replace(/(^|[^\p{L}\p{N}])-(?=\d)/gu, '$1−')}${PDI}`]))));
}

function Para({ children, note, testId }: { children: ReactNode; note?: boolean; testId?: string }) {
  return (
    <p className={`mdl-text${note ? ' mdl-note' : ''}`} data-testid={testId} role={note ? 'status' : undefined}>
      {typeof children === 'string' ? isolateMath(children) : children}
    </p>
  );
}

const K = (name: string) => `areaUnit.lesson.${name}`;
const one = (value: number): string => (Number.isInteger(value) ? String(value) : value.toFixed(1));

// --- 1. rectangles and composite shapes -----------------------------------------------------------------------------------------

const TILE_SHAPES = {
  rect: { vertices: [[0, 0], [5, 0], [5, 3], [0, 3]], area: '5 × 3 = 15', perimeter: '2 × (5 + 3) = 16', summary: 'rectangle' },
  l: { vertices: [[0, 0], [6, 0], [6, 2], [3, 2], [3, 4], [0, 4]], area: '6 × 2 + 3 × 2 = 18', perimeter: '6 + 2 + 3 + 2 + 3 + 4 = 20', summary: 'lShape' },
} as const;

function RectTiles() {
  const { t } = useTranslation();
  const say = useSay();
  const base = K('rect.steps.tiles');
  const [shape, setShape] = useState<keyof typeof TILE_SHAPES>('rect');
  const [measure, setMeasure] = useState<'area' | 'perimeter'>('area');
  const spec = TILE_SHAPES[shape];
  const vertices = spec.vertices.map(([x, y]) => pt(x, y));
  const props = rectilinearProperties(vertices);
  const value = isPolygonProblem(props) ? 0 : (measure === 'area' ? props.area : props.perimeter).n;
  const plane = planeFor({ polygons: [{ vertices, fill: measure === 'area' }] }, undefined, { grid: 'full', zero: false, summary: spec.summary, minIntervals: 6 });
  return (
    <Block>
      <Para>{t(`${base}.intro`)}</Para>
      <Choice options={['rect', 'l'] as const} value={shape} onChange={setShape} label={t(`${base}.pickShape`)} testId="area-tiles-shape" render={(option) => t(`${base}.${option}`)} />
      <Choice options={['area', 'perimeter'] as const} value={measure} onChange={setMeasure} label={t(`${base}.pickMeasure`)} testId="area-tiles-measure" render={(option) => t(`${base}.${option}`)} />
      <PlaneView figure={plane} testId="area-tiles-fig" />
      <Equation testId="area-tiles-eq">{measure === 'area' ? spec.area : spec.perimeter}</Equation>
      <Para note testId="area-tiles-note">
        {say(`${base}.note.${measure}`, { value })}
      </Para>
    </Block>
  );
}

function RectSame() {
  const { t } = useTranslation();
  const say = useSay();
  const base = K('rect.steps.same');
  const [pick, setPick] = useState<RectChoice>('a');
  const [w, h] = RECT_CHOICES[pick];
  return (
    <Block>
      <Para>{t(`${base}.intro`)}</Para>
      <Choice options={['a', 'b', 'c'] as const} value={pick} onChange={setPick} label={t(`${base}.pick`)} testId="area-same" render={(option) => `${RECT_CHOICES[option][0]} ${DIM_TIMES} ${RECT_CHOICES[option][1]}`} />
      <PolyView figure={rectangleFigure(w, h)} testId="area-same-fig" />
      <Equation testId="area-same-eq">{`2 × (${w} + ${h}) = ${2 * (w + h)},  ${w} × ${h} = ${w * h}`}</Equation>
      <Para note testId="area-same-note">
        {say(`${base}.note`, { perimeter: 2 * (w + h), area: w * h })}
      </Para>
    </Block>
  );
}

function RectSplit() {
  const { t } = useTranslation();
  const say = useSay();
  const base = K('rect.steps.split');
  const [cut, setCut] = useState<'h' | 'v'>('h');
  return (
    <Block>
      <Para>{t(`${base}.intro`)}</Para>
      <Choice options={['h', 'v'] as const} value={cut} onChange={setCut} label={t(`${base}.pick`)} testId="area-split" render={(option) => t(`${base}.${option}`)} />
      <PolyView figure={lShapeFigure(cut)} testId="area-split-fig" />
      <Equation testId="area-split-eq">{cut === 'h' ? '8 × 3 + 4 × 3 = 36' : '4 × 6 + 4 × 3 = 36'}</Equation>
      <Para note testId="area-split-note">
        {say(`${base}.note`)}
      </Para>
    </Block>
  );
}

export function RectLesson({ toPractice }: { toPractice: ReactNode }) {
  const { t } = useTranslation();
  const base = K('rect.steps');
  const steps: LessonStep[] = [
    { id: 'tiles', title: t(`${base}.tiles.title`), body: <RectTiles /> },
    { id: 'same', title: t(`${base}.same.title`), body: <RectSame /> },
    { id: 'split', title: t(`${base}.split.title`), body: <RectSplit /> },
  ];
  return <LessonSteps steps={steps} onDone={toPractice} />;
}

// --- 2. area of a right triangle ------------------------------------------------------------------------------------------------

function RtHalf() {
  const { t } = useTranslation();
  const say = useSay();
  const base = K('rt.steps.half');
  const [pick, setPick] = useState<HalfChoice>('s34');
  const [w, h] = HALF_CHOICES[pick];
  return (
    <Block>
      <Para>{t(`${base}.intro`)}</Para>
      <Choice options={['s34', 's52', 's63'] as const} value={pick} onChange={setPick} label={t(`${base}.pick`)} testId="rt-half" render={(option) => `${HALF_CHOICES[option][0]} ${DIM_TIMES} ${HALF_CHOICES[option][1]}`} />
      <PolyView figure={halfFigure(w, h)} testId="rt-half-fig" />
      <Equation testId="rt-half-eq">{`${w} × ${h} = ${w * h},  ${w * h} ÷ 2 = ${one((w * h) / 2)}`}</Equation>
      <Para note testId="rt-half-note">
        {say(`${base}.note`, { whole: w * h, half: one((w * h) / 2) })}
      </Para>
    </Block>
  );
}

function RtLegs() {
  const { t } = useTranslation();
  const say = useSay();
  const base = K('rt.steps.legs');
  const [use, setUse] = useState<'legs' | 'hyp'>('legs');
  return (
    <Block>
      <Para>{t(`${base}.intro`)}</Para>
      <Choice options={['legs', 'hyp'] as const} value={use} onChange={setUse} label={t(`${base}.pick`)} testId="rt-legs" render={(option) => t(`${base}.${option}`)} />
      <PolyView figure={legsFigure()} testId="rt-legs-fig" />
      <Equation testId="rt-legs-eq">{use === 'legs' ? '3 × 4 ÷ 2 = 6' : '3 × 5 ÷ 2 = 7.5'}</Equation>
      <Para note testId="rt-legs-note">
        {say(`${base}.note.${use}`)}
      </Para>
    </Block>
  );
}

function RtCut() {
  const { t } = useTranslation();
  const say = useSay();
  const base = K('rt.steps.cut');
  const [part, setPart] = useState<'whole' | 'cut' | 'left'>('whole');
  const eq = { whole: '8 × 6 = 48', cut: '3 × 2 ÷ 2 = 3', left: '48 − 3 = 45' } as const;
  return (
    <Block>
      <Para>{t(`${base}.intro`)}</Para>
      <Choice options={['whole', 'cut', 'left'] as const} value={part} onChange={setPart} label={t(`${base}.pick`)} testId="rt-cut" render={(option) => t(`${base}.${option}`)} />
      <PolyView figure={cornerFigure()} testId="rt-cut-fig" />
      <Equation testId="rt-cut-eq">{eq[part]}</Equation>
      <Para note testId="rt-cut-note">
        {say(`${base}.note.${part}`)}
      </Para>
    </Block>
  );
}

export function RtLesson({ toPractice }: { toPractice: ReactNode }) {
  const { t } = useTranslation();
  const base = K('rt.steps');
  const steps: LessonStep[] = [
    { id: 'half', title: t(`${base}.half.title`), body: <RtHalf /> },
    { id: 'legs', title: t(`${base}.legs.title`), body: <RtLegs /> },
    { id: 'cut', title: t(`${base}.cut.title`), body: <RtCut /> },
  ];
  return <LessonSteps steps={steps} onDone={toPractice} />;
}

// --- 3. height and area of a triangle -------------------------------------------------------------------------------------------

function TriHeight() {
  const { t } = useTranslation();
  const say = useSay();
  const base = K('tri.steps.height');
  const [foot, setFoot] = useState<(typeof FEET)[number]>(2);
  const height = foot === 5;
  return (
    <Block>
      <Para>{t(`${base}.intro`)}</Para>
      <Choice options={[...FEET]} value={foot} onChange={setFoot} label={t(`${base}.pick`)} testId="tri-foot" render={(option) => `D = ${option}`} />
      <PolyView figure={heightFigure(foot)} testId="tri-height-fig" />
      <Para note testId="tri-height-note">
        {say(`${base}.note.${height ? 'yes' : 'no'}`)}
      </Para>
    </Block>
  );
}

function TriFormula() {
  const { t } = useTranslation();
  const say = useSay();
  const base = K('tri.steps.formula');
  const [shape, setShape] = useState<TriShape>('acute');
  return (
    <Block>
      <Para>{t(`${base}.intro`)}</Para>
      <Choice options={Object.keys(SHAPES) as TriShape[]} value={shape} onChange={setShape} label={t(`${base}.pick`)} testId="tri-shape" render={(option) => t(`${base}.${option}`)} />
      <PolyView figure={formulaFigure(shape)} testId="tri-formula-fig" />
      <Equation testId="tri-formula-eq">6 × 4 ÷ 2 = 12</Equation>
      <Para note testId="tri-formula-note">
        {say(`${base}.note.${shape}`)}
      </Para>
    </Block>
  );
}

function TriSlide() {
  const { t } = useTranslation();
  const say = useSay();
  const base = K('tri.steps.slide');
  const [apex, setApex] = useState<(typeof APEXES)[number]>(3);
  return (
    <Block>
      <Para>{t(`${base}.intro`)}</Para>
      <Choice options={[...APEXES]} value={apex} onChange={setApex} label={t(`${base}.pick`)} testId="tri-apex" render={(option) => `x = ${option}`} />
      <PolyView figure={slideFigure(apex)} testId="tri-slide-fig" />
      <Equation testId="tri-slide-eq">6 × 4 ÷ 2 = 12</Equation>
      <Para note testId="tri-slide-note">
        {say(`${base}.note`, { perimeter: one(Math.round(slidePerimeter(apex) * 10) / 10) })}
      </Para>
    </Block>
  );
}

export function TriLesson({ toPractice }: { toPractice: ReactNode }) {
  const { t } = useTranslation();
  const base = K('tri.steps');
  const steps: LessonStep[] = [
    { id: 'height', title: t(`${base}.height.title`), body: <TriHeight /> },
    { id: 'formula', title: t(`${base}.formula.title`), body: <TriFormula /> },
    { id: 'slide', title: t(`${base}.slide.title`), body: <TriSlide /> },
  ];
  return <LessonSteps steps={steps} onDone={toPractice} />;
}

// --- 4. quadrilaterals with perpendicular diagonals ---------------------------------------------------------------------------

function PdCross() {
  const { t } = useTranslation();
  const say = useSay();
  const base = K('pd.steps.cross');
  const [shape, setShape] = useState<DiagShape>('kite');
  const s = DIAG_SHAPES[shape];
  const d1 = s.l + s.r;
  const d2 = s.u + s.d;
  return (
    <Block>
      <Para>{t(`${base}.intro`)}</Para>
      <Choice options={['kite', 'rhombus', 'irregular'] as const} value={shape} onChange={setShape} label={t(`${base}.pick`)} testId="pd-shape" render={(option) => t(`${base}.${option}`)} />
      <PolyView figure={diagonalsFigure(s)} testId="pd-cross-fig" />
      <Equation testId="pd-cross-eq">{`${d1} × ${d2} ÷ 2 = ${(d1 * d2) / 2}`}</Equation>
      <Para note testId="pd-cross-note">
        {say(`${base}.note`, { d1, d2, area: (d1 * d2) / 2 })}
      </Para>
    </Block>
  );
}

function PdWhy() {
  const { t } = useTranslation();
  const say = useSay();
  const base = K('pd.steps.why');
  const [part, setPart] = useState<'upper' | 'lower' | 'both'>('upper');
  const s = NEEDS_PARTS;
  const d1 = s.l + s.r;
  const eq = { upper: `${d1} × ${s.u} ÷ 2 = ${(d1 * s.u) / 2}`, lower: `${d1} × ${s.d} ÷ 2 = ${(d1 * s.d) / 2}`, both: `${(d1 * s.u) / 2} + ${(d1 * s.d) / 2} = ${(d1 * (s.u + s.d)) / 2}` } as const;
  return (
    <Block>
      <Para>{t(`${base}.intro`)}</Para>
      <Choice options={['upper', 'lower', 'both'] as const} value={part} onChange={setPart} label={t(`${base}.pick`)} testId="pd-why" render={(option) => t(`${base}.${option}`)} />
      <PolyView figure={diagonalsFigure(s)} testId="pd-why-fig" />
      <Equation testId="pd-why-eq">{eq[part]}</Equation>
      <Para note testId="pd-why-note">
        {say(`${base}.note.${part}`, { d1, d2: s.u + s.d, area: (d1 * (s.u + s.d)) / 2 })}
      </Para>
    </Block>
  );
}

function PdNeeds() {
  const { t } = useTranslation();
  const say = useSay();
  const base = K('pd.steps.needs');
  const [phi, setPhi] = useState<(typeof CROSS_ANGLES)[number]>(90);
  const { figure, drawnArea } = slantedFigure(phi);
  const d1 = NEEDS_PARTS.l + NEEDS_PARTS.r;
  const d2 = NEEDS_PARTS.u + NEEDS_PARTS.d;
  const formula = (d1 * d2) / 2;
  return (
    <Block>
      <Para>{t(`${base}.intro`)}</Para>
      <Choice options={[...CROSS_ANGLES]} value={phi} onChange={setPhi} label={t(`${base}.pick`)} testId="pd-angle" render={(option) => `${option}°`} />
      <PolyView figure={figure} testId="pd-needs-fig" />
      <Equation testId="pd-needs-eq">{`${d1} × ${d2} ÷ 2 = ${formula}`}</Equation>
      <Para note testId="pd-needs-note">
        {say(`${base}.note.${phi === 90 ? 'right' : 'slanted'}`, { formula, drawn: one(Math.round(drawnArea * 10) / 10), phi })}
      </Para>
    </Block>
  );
}

export function PdLesson({ toPractice }: { toPractice: ReactNode }) {
  const { t } = useTranslation();
  const base = K('pd.steps');
  const steps: LessonStep[] = [
    { id: 'cross', title: t(`${base}.cross.title`), body: <PdCross /> },
    { id: 'why', title: t(`${base}.why.title`), body: <PdWhy /> },
    { id: 'needs', title: t(`${base}.needs.title`), body: <PdNeeds /> },
  ];
  return <LessonSteps steps={steps} onDone={toPractice} />;
}
