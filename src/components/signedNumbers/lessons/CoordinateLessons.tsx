/**
 * "Learn and understand" for the coordinate-plane units (G7A-01): lengths of
 * segments, perimeter and area, and the four quadrants. Each step lets the
 * student move something (drag an endpoint, pick a size) and shows the same
 * exact numbers the practice uses. Length formulas are only ever shown for
 * horizontal and vertical segments.
 */
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { LessonSteps, type LessonStep } from './LessonSteps';
import { Block, Choice, Equation } from './MulDivLessons';
import { PlaneView } from '../PlaneView';
import { DIM_TIMES } from '../../../i18n/mathOps';
import { display, superscripts } from '../../../signedNumbers/exprTree';
import { rat } from '../../../signedNumbers/rational';
import { boundsOf, pt, ptText, quadrantOf, quadrantsOverlapped, type PlaneFigure, type Pt } from '../../../signedNumbers/plane/planeModel';
import { dot, K, planeFor } from '../../../signedNumbers/units/planeKit';
import './MulDivLessons.css';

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
      {children}
    </p>
  );
}

const n = (value: number): string => display(String(value));
const ROMAN = ['', 'I', 'II', 'III', 'IV'];

// --- 1. lengths of segments ---------------------------------------------------------------------------------------------------------

function DragStep() {
  const { t } = useTranslation();
  const say = useSay();
  const base = K('lesson.segments.steps.drag');
  const [orient, setOrient] = useState<'h' | 'v'>('h');
  const [b, setB] = useState(7);
  const a = 1;
  const fixed = 3;
  const A = orient === 'h' ? pt(a, fixed) : pt(fixed, a);
  const B = orient === 'h' ? pt(b, fixed) : pt(fixed, b);
  const len = Math.abs(b - a);
  const figure: PlaneFigure = planeFor(
    { points: [dot('A', A), dot('B', B, { tone: 'accent' })], segments: [{ from: A, to: B, tone: 'accent', dimension: true }] },
    undefined,
    { alsoFit: [pt(0, 0), pt(10, 10)], pad: 0, summary: 'countGrid' },
  );
  const move = (p: Pt) => {
    const value = Math.max(0, Math.min(10, Number(orient === 'h' ? p.x.n : p.y.n)));
    if (value !== a) setB(value);
  };
  return (
    <Block>
      <Para>{t(`${base}.intro`)}</Para>
      <Choice options={['h', 'v'] as const} value={orient} onChange={setOrient} label={t(`${base}.orientation`)} testId="seg-orient" render={(option) => t(`${base}.${option === 'h' ? 'horizontal' : 'vertical'}`)} />
      <PlaneView figure={figure} interaction={{ snap: rat(1), drag: true, onPick: move }} testId="seg-plane" />
      <Choice options={[3, 5, 7, 9]} value={b} onChange={setB} label={t(`${base}.pick`)} testId="seg-b" render={(option) => n(option)} />
      <Equation testId="seg-eq">{`|${b} − ${a}| = ${len}`}</Equation>
      <Para note testId="seg-note">
        {say(`${base}.note`, { axis: orient === 'h' ? 'x' : 'y', a, b, len })}
      </Para>
    </Block>
  );
}

function OrderStep() {
  const { t } = useTranslation();
  const say = useSay();
  const base = K('lesson.segments.steps.order');
  const [dir, setDir] = useState<'aToB' | 'bToA'>('aToB');
  const A = pt(2, 3);
  const B = pt(7, 3);
  const [from, to] = dir === 'aToB' ? [2, 7] : [7, 2];
  const change = to - from;
  const figure = planeFor({ points: [dot('A', A), dot('B', B)], segments: [{ from: A, to: B, tone: 'main' }] }, undefined, { alsoFit: [pt(0, 0), pt(9, 5)], pad: 0, summary: 'countGrid' });
  return (
    <Block>
      <Para>{t(`${base}.intro`)}</Para>
      <Choice options={['aToB', 'bToA'] as const} value={dir} onChange={setDir} label={t(`${base}.pick`)} testId="seg-order" render={(option) => t(`${base}.${option}`)} />
      <PlaneView figure={figure} testId="seg-order-plane" />
      <Equation testId="seg-order-change">{`${to} − ${from} = ${change > 0 ? '+' : ''}${change}`}</Equation>
      <Equation testId="seg-order-len">{`|${change}| = ${Math.abs(change)}`}</Equation>
      <Para note testId="seg-order-note">
        {say(`${base}.note`, { change: `${change > 0 ? '+' : ''}${change}`, len: Math.abs(change) })}
      </Para>
    </Block>
  );
}

function CrossStep() {
  const { t } = useTranslation();
  const say = useSay();
  const base = K('lesson.segments.steps.cross');
  const [b, setB] = useState(5);
  const a = -3;
  const A = pt(a, 2);
  const B = pt(b, 2);
  const total = Math.abs(b - a);
  const crossed = b > 0;
  const figure = planeFor(
    { points: [dot('A', A), dot('B', B, { tone: 'accent' })], segments: [{ from: A, to: B, tone: 'accent', dimension: true }] },
    undefined,
    { alsoFit: [pt(-7, -3), pt(7, 5)], pad: 0, summary: 'crossing' },
  );
  return (
    <Block>
      <Para>{t(`${base}.intro`)}</Para>
      <Choice options={[-6, -1, 2, 5]} value={b} onChange={setB} label={t(`${base}.pick`)} testId="seg-cross-b" render={(option) => n(option)} />
      <PlaneView figure={figure} testId="seg-cross-plane" />
      {crossed && <Equation testId="seg-cross-parts">{`${Math.abs(a)} + ${b} = ${total}`}</Equation>}
      <Equation testId="seg-cross-diff">{display(`|${b < 0 ? `(${b})` : b} − (${a})| = ${total}`)}</Equation>
      <Para note testId="seg-cross-note">
        {say(`${base}.${crossed ? 'crossed' : 'same'}`, { left: Math.abs(a), right: b, total })}
      </Para>
    </Block>
  );
}

type Slant = 'horizontal' | 'vertical' | 'slanted';

function DiagonalStep() {
  const { t } = useTranslation();
  const say = useSay();
  const base = K('lesson.segments.steps.diagonal');
  const [kind, setKind] = useState<Slant>('horizontal');
  const ends: Record<Slant, [Pt, Pt]> = { horizontal: [pt(1, 2), pt(6, 2)], vertical: [pt(2, 1), pt(2, 6)], slanted: [pt(1, 1), pt(6, 4)] };
  const [A, B] = ends[kind];
  const figure = planeFor({ points: [dot('A', A), dot('B', B)], segments: [{ from: A, to: B, tone: kind === 'slanted' ? 'alt' : 'accent' }] }, undefined, { alsoFit: [pt(0, 0), pt(8, 7)], pad: 0, summary: 'segKind' });
  return (
    <Block>
      <Para>{t(`${base}.intro`)}</Para>
      <Choice options={['horizontal', 'vertical', 'slanted'] as Slant[]} value={kind} onChange={setKind} label={t(`${base}.pick`)} testId="seg-kind" render={(option) => t(`${base}.${option}`)} />
      <PlaneView figure={figure} testId="seg-kind-plane" />
      <Para note testId="seg-kind-note">
        {kind === 'slanted' ? t(`${base}.notFor`) : say(`${base}.works`, { len: 5 })}
      </Para>
    </Block>
  );
}

export function SegmentsLesson({ toPractice }: { toPractice: ReactNode }) {
  const { t } = useTranslation();
  const base = K('lesson.segments.steps');
  const steps: LessonStep[] = [
    { id: 'drag', title: t(`${base}.drag.title`), body: <DragStep /> },
    { id: 'order', title: t(`${base}.order.title`), body: <OrderStep /> },
    { id: 'cross', title: t(`${base}.cross.title`), body: <CrossStep /> },
    { id: 'diagonal', title: t(`${base}.diagonal.title`), body: <DiagonalStep /> },
  ];
  return <LessonSteps steps={steps} onDone={toPractice} />;
}

// --- 2. perimeter and area ------------------------------------------------------------------------------------------------------

function useRect() {
  const [w, setW] = useState(5);
  const [h, setH] = useState(3);
  const verts = [pt(1, 1), pt(1 + w, 1), pt(1 + w, 1 + h), pt(1, 1 + h)];
  return { w, h, setW, setH, verts };
}

function SizePickers({ base, w, h, setW, setH }: { base: string; w: number; h: number; setW: (v: number) => void; setH: (v: number) => void }) {
  const { t } = useTranslation();
  return (
    <>
      <Choice options={[2, 3, 5, 6]} value={w} onChange={setW} label={t(`${base}.width`)} testId="pa-w" render={(option) => `${t(`${base}.width`)} ${n(option)}`} />
      <Choice options={[2, 3, 4]} value={h} onChange={setH} label={t(`${base}.height`)} testId="pa-h" render={(option) => `${t(`${base}.height`)} ${n(option)}`} />
    </>
  );
}

const labelled = (verts: Pt[]) => verts.map((p, i) => dot('ABCD'[i], p));
const BOX_PA = [pt(0, 0), pt(8, 6)];

function SidesStep() {
  const { t } = useTranslation();
  const say = useSay();
  const base = K('lesson.perimArea.steps.sides');
  const { w, h, setW, setH, verts } = useRect();
  const figure = planeFor(
    { polygons: [{ vertices: verts }], points: labelled(verts), segments: [{ from: verts[0], to: verts[1], tone: 'accent', dimension: true }, { from: verts[1], to: verts[2], tone: 'alt', dimension: true }] },
    undefined,
    { alsoFit: BOX_PA, pad: 0, summary: 'rectangle' },
  );
  return (
    <Block>
      <Para>{t(`${base}.intro`)}</Para>
      <SizePickers base={base} w={w} h={h} setW={setW} setH={setH} />
      <PlaneView figure={figure} testId="pa-plane-sides" />
      <Equation testId="pa-sides-eq">{`AB = ${w}   BC = ${h}`}</Equation>
      <Para note>{say(`${base}.note`, { w, h })}</Para>
    </Block>
  );
}

function PerimeterStep() {
  const { t } = useTranslation();
  const say = useSay();
  const base = K('lesson.perimArea.steps.perimeter');
  const { w, h, setW, setH, verts } = useRect();
  const p = 2 * (w + h);
  const figure = planeFor({ polygons: [{ vertices: verts, tone: 'accent' }], points: labelled(verts) }, undefined, { alsoFit: BOX_PA, pad: 0, summary: 'rectangle' });
  return (
    <Block>
      <Para>{t(`${base}.intro`)}</Para>
      <SizePickers base={base} w={w} h={h} setW={setW} setH={setH} />
      <PlaneView figure={figure} testId="pa-plane-perimeter" />
      <Equation testId="pa-perimeter-eq">{`${w} + ${h} + ${w} + ${h} = ${p}`}</Equation>
      <Para note testId="pa-perimeter-note">{say(`${base}.note`, { p })}</Para>
    </Block>
  );
}

function AreaStep() {
  const { t } = useTranslation();
  const say = useSay();
  const base = K('lesson.perimArea.steps.area');
  const { w, h, setW, setH, verts } = useRect();
  const area = w * h;
  const figure = planeFor({ polygons: [{ vertices: verts, fill: true }], points: labelled(verts) }, undefined, { alsoFit: BOX_PA, pad: 0, summary: 'rectangle' });
  return (
    <Block>
      <Para>{t(`${base}.intro`)}</Para>
      <SizePickers base={base} w={w} h={h} setW={setW} setH={setH} />
      <PlaneView figure={figure} testId="pa-plane-area" />
      <Equation testId="pa-area-eq">{`${w} × ${h} = ${area}`}</Equation>
      <Para note testId="pa-area-note">{say(`${base}.note`, { w, h, a: area })}</Para>
    </Block>
  );
}

const NOTCHES: [number, number][] = [[1, 1], [2, 1], [2, 2]];

function LShapeStep() {
  const { t } = useTranslation();
  const say = useSay();
  const base = K('lesson.perimArea.steps.lshape');
  const [notch, setNotch] = useState<string>('1x1');
  const [w, h] = notch.split('x').map(Number);
  const W = 5;
  const H = 4;
  const verts = [pt(1, 1), pt(1 + W, 1), pt(1 + W, 1 + H - h), pt(1 + W - w, 1 + H - h), pt(1 + W - w, 1 + H), pt(1, 1 + H)];
  const perimeter = 2 * (W + H);
  const area = W * H - w * h;
  const figure = planeFor({ polygons: [{ vertices: verts, fill: true }] }, undefined, { alsoFit: BOX_PA, pad: 0, summary: 'lShape' });
  return (
    <Block>
      <Para>{t(`${base}.intro`)}</Para>
      <Choice options={NOTCHES.map(([nw, nh]) => `${nw}x${nh}`)} value={notch} onChange={setNotch} label={t(`${base}.pick`)} testId="pa-notch" render={(option) => option.replace('x', ` ${DIM_TIMES} `)} />
      <PlaneView figure={figure} testId="pa-plane-l" />
      <Equation testId="pa-l-perimeter">{`2 × (${W} + ${H}) = ${perimeter}`}</Equation>
      <Equation testId="pa-l-area">{`${W} × ${H} − ${w} × ${h} = ${area}`}</Equation>
      <Para note testId="pa-l-note">{say(`${base}.note`, { p: perimeter, notch: w * h, a: area })}</Para>
    </Block>
  );
}

export function PerimAreaLesson({ toPractice }: { toPractice: ReactNode }) {
  const { t } = useTranslation();
  const base = K('lesson.perimArea.steps');
  const steps: LessonStep[] = [
    { id: 'sides', title: t(`${base}.sides.title`), body: <SidesStep /> },
    { id: 'perimeter', title: t(`${base}.perimeter.title`), body: <PerimeterStep /> },
    { id: 'area', title: t(`${base}.area.title`), body: <AreaStep /> },
    { id: 'lshape', title: t(`${base}.lshape.title`), body: <LShapeStep /> },
  ];
  return <LessonSteps steps={steps} onDone={toPractice} />;
}

// --- 3. the four quadrants ---------------------------------------------------------------------------------------------------------

const PRESETS: Pt[] = [pt(3, 2), pt(-3, 2), pt(-3, -2), pt(3, -2)];

function SignsStep() {
  const { t } = useTranslation();
  const say = useSay();
  const base = K('lesson.quadrants.steps.signs');
  const [p, setP] = useState<Pt>(pt(3, 2));
  const q = quadrantOf(p);
  const figure = planeFor({ points: [dot('P', p, { tone: 'accent', showPair: true })] }, undefined, { alsoFit: [pt(-5, -5), pt(5, 5)], pad: 0, summary: 'quadrantPlot' });
  return (
    <Block>
      <Para>{t(`${base}.intro`)}</Para>
      <Choice
        options={PRESETS.map((preset) => ptText(preset))}
        value={ptText(p)}
        onChange={(text) => setP(PRESETS.find((preset) => ptText(preset) === text)!)}
        label={t(`${base}.pick`)}
        testId="quad-preset"
        render={(option) => display(option)}
      />
      <PlaneView figure={figure} interaction={{ snap: rat(1), drag: true, onPick: (point) => setP(point) }} testId="quad-plane" />
      <Para note testId="quad-signs-note">
        {say(`${base}.${q === 0 ? 'axis' : `q${q}`}`, { P: ptText(p) })}
      </Para>
    </Block>
  );
}

const AXIS_CHOICES = ['3|0', '0|-2', '0|0', '2|3'];

function AxesStep() {
  const { t } = useTranslation();
  const say = useSay();
  const base = K('lesson.quadrants.steps.axes');
  const [id, setId] = useState('3|0');
  const [x, y] = id.split('|').map(Number);
  const p = pt(x, y);
  const q = quadrantOf(p);
  const figure = planeFor({ points: [dot('P', p, { tone: 'accent', showPair: true })] }, undefined, { alsoFit: [pt(-4, -4), pt(4, 4)], pad: 0, summary: 'quadrantPlot' });
  return (
    <Block>
      <Para>{t(`${base}.intro`)}</Para>
      <Choice options={AXIS_CHOICES} value={id} onChange={setId} label={t(`${base}.pick`)} testId="quad-axis" render={(option) => display(`(${option.replace('|', ', ')})`)} />
      <PlaneView figure={figure} testId="quad-axes-plane" />
      <Para note testId="quad-axes-note">
        {q === 0 ? say(`${base}.axis`, { P: ptText(p) }) : say(`${base}.quadrant`, { P: ptText(p), q: ROMAN[q] })}
      </Para>
    </Block>
  );
}

function AcrossStep() {
  const { t } = useTranslation();
  const say = useSay();
  const base = K('lesson.quadrants.steps.across');
  const [right, setRight] = useState(4);
  const verts = [pt(-3, 3), pt(right, 3), pt(right, -2), pt(-3, -2)];
  const w = right + 3;
  const perimeter = 2 * (w + 5);
  const area = w * 5;
  const figure = planeFor({ polygons: [{ vertices: verts, fill: true }], points: labelled(verts) }, undefined, { alsoFit: [pt(-5, -4), pt(6, 5)], pad: 0, summary: 'spanRect' });
  return (
    <Block>
      <Para>{t(`${base}.intro`)}</Para>
      <Choice options={[1, 3, 4, 6]} value={right} onChange={setRight} label={t(`${base}.pick`)} testId="quad-right" render={(option) => n(option)} />
      <PlaneView figure={figure} testId="quad-across-plane" />
      <Equation testId="quad-across-w">{display(`${right} − (−3) = ${w}`)}</Equation>
      <Equation testId="quad-across-h">{display('3 − (−2) = 5')}</Equation>
      <Para note testId="quad-across-note">{say(`${base}.note`, { p: perimeter, a: area })}</Para>
    </Block>
  );
}

const SHAPES = {
  one: [1, 1, 4, 3],
  two: [-3, 1, 2, 4],
  four: [-3, -2, 2, 3],
  edge: [0, -2, 4, 3],
} as const;

function InsideStep() {
  const { t } = useTranslation();
  const say = useSay();
  const base = K('lesson.quadrants.steps.inside');
  const [kind, setKind] = useState<keyof typeof SHAPES>('two');
  const [x1, y1, x2, y2] = SHAPES[kind];
  const verts = [pt(x1, y1), pt(x2, y1), pt(x2, y2), pt(x1, y2)];
  const list = quadrantsOverlapped(boundsOf(verts)).map((q) => ROMAN[q]).join(', ');
  const figure = planeFor({ polygons: [{ vertices: verts, fill: true }], points: labelled(verts) }, undefined, { alsoFit: [pt(-5, -4), pt(6, 5)], pad: 0, summary: 'spanRect' });
  return (
    <Block>
      <Para>{t(`${base}.intro`)}</Para>
      <Choice options={['one', 'two', 'four', 'edge'] as (keyof typeof SHAPES)[]} value={kind} onChange={setKind} label={t(`${base}.pick`)} testId="quad-shape" render={(option) => t(`${base}.${option}`)} />
      <PlaneView figure={figure} testId="quad-inside-plane" />
      <Para note testId="quad-inside-note">{say(`${base}.note`, { list })}</Para>
    </Block>
  );
}

export function QuadrantsLesson({ toPractice }: { toPractice: ReactNode }) {
  const { t } = useTranslation();
  const base = K('lesson.quadrants.steps');
  const steps: LessonStep[] = [
    { id: 'signs', title: t(`${base}.signs.title`), body: <SignsStep /> },
    { id: 'axes', title: t(`${base}.axes.title`), body: <AxesStep /> },
    { id: 'across', title: t(`${base}.across.title`), body: <AcrossStep /> },
    { id: 'inside', title: t(`${base}.inside.title`), body: <InsideStep /> },
  ];
  return <LessonSteps steps={steps} onDone={toPractice} />;
}
