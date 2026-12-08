/**
 * "Learn and understand" for the four G7A-09 topics: the equilateral triangle,
 * the isosceles triangle, the angle sum of a triangle and the angle sum of a
 * quadrilateral. Every step is a small experiment the student runs (add a
 * triangle round a point, fold along the axis, arrange the three angles on a
 * line, choose a diagonal) next to the exact figure and numbers of the practice.
 * Each lesson says plainly what is an observation and what is the reason.
 */
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { LessonSteps, type LessonStep } from './LessonSteps';
import { Block, Choice, Equation } from './MulDivLessons';
import { PolyView } from '../PolyView';
import { MathExpr } from '../MathExpr';
import { isolateMath } from './isolateMath';
import { display, superscripts } from '../../../signedNumbers/exprTree';
import { insidePolygon, pointOf, type PolyFigure } from '../../../signedNumbers/polygons/polyModel';
import { CONCAVE, CONVEX, anglesFigure, bowtieFigure, equilateralFigure, exteriorFigure, isoFigure, quadFigure, sidesFigure } from '../../../signedNumbers/polygons/lessonFigures';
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

const K = (name: string) => `triUnit.lesson.${name}`;
const d = (n: number) => `${n}°`;
const math = (text: string) => <MathExpr>{display(text)}</MathExpr>;
const degreeList = (numbers: readonly number[]) => math(numbers.map(d).join(', '));

// --- 1. the equilateral triangle -------------------------------------------------------------------------------------

/** Equilateral triangles placed side by side round a point, one at a time. */
function FanDemo({ n }: { n: number }) {
  const R = 95;
  const C = 130;
  const pt = (deg: number, r: number) => `${(C + r * Math.cos((deg * Math.PI) / 180)).toFixed(2)},${(C - r * Math.sin((deg * Math.PI) / 180)).toFixed(2)}`;
  return (
    <figure className="tl-fig" dir="ltr" data-testid="tl-fan">
      <svg className="tl-svg" viewBox="0 0 260 260" role="img" aria-label={`${n}`}>
        {Array.from({ length: n }, (_, i) => (
          <g key={i}>
            <polygon className={`tl-tri tl-tone-${i % 2}`} points={`${C},${C} ${pt(60 * i, R)} ${pt(60 * (i + 1), R)}`} />
            <text className="tl-angle" x={(C + 40 * Math.cos((60 * i + 30) * (Math.PI / 180))).toFixed(1)} y={(C - 40 * Math.sin((60 * i + 30) * (Math.PI / 180))).toFixed(1)} textAnchor="middle" dominantBaseline="central">
              60°
            </text>
          </g>
        ))}
        <circle className="tl-dot" cx={C} cy={C} r={3.5} />
      </svg>
    </figure>
  );
}

function EqAround() {
  const { t } = useTranslation();
  const say = useSay();
  const base = K('eq.steps.around');
  const [n, setN] = useState(1);
  return (
    <Block>
      <Para>{t(`${base}.intro`)}</Para>
      <FanDemo n={n} />
      <div className="tl-buttons">
        <button type="button" className="btn btn-secondary" data-testid="tl-fan-remove" disabled={n <= 0} onClick={() => setN(n - 1)}>
          {t(`${base}.remove`)}
        </button>
        <button type="button" className="btn btn-primary" data-testid="tl-fan-add" disabled={n >= 6} onClick={() => setN(n + 1)}>
          {t(`${base}.add`)}
        </button>
      </div>
      <Equation testId="tl-fan-eq">{`${n} × 60° = ${60 * n}°`}</Equation>
      <Para note testId="tl-fan-note">
        {n === 6 ? say(`${base}.full`) : say(`${base}.left`, { gap: d(360 - 60 * n) })}
      </Para>
      <Para>{t(`${base}.reason`)}</Para>
    </Block>
  );
}

function EqSizes() {
  const { t } = useTranslation();
  const say = useSay();
  const base = K('eq.steps.sizes');
  const [s, setS] = useState(4);
  return (
    <Block>
      <Para>{t(`${base}.intro`)}</Para>
      <Choice options={[2, 4, 7]} value={s} onChange={setS} label={t(`${base}.pick`)} testId="eq-size" render={(option) => (
          <>
            {math(String(option))} {t('triUnit.lesson.cm')}
          </>
        )} />
      <PolyView figure={equilateralFigure(s, 20)} testId="eq-size-fig" />
      <Equation testId="eq-size-eq">{`${s} + ${s} + ${s} = ${3 * s}`}</Equation>
      <Para note testId="eq-size-note">
        {say(`${base}.note`, { s, p: 3 * s })}
      </Para>
    </Block>
  );
}

const TURNS = [0, 40, 100, 200] as const;

function EqTurn() {
  const { t } = useTranslation();
  const say = useSay();
  const base = K('eq.steps.turn');
  const [turn, setTurn] = useState<number>(0);
  return (
    <Block>
      <Para>{t(`${base}.intro`)}</Para>
      <Choice options={[...TURNS]} value={turn} onChange={setTurn} label={t(`${base}.pick`)} testId="eq-turn" render={(option) => math(d(option))} />
      <PolyView figure={equilateralFigure(5, turn)} testId="eq-turn-fig" />
      <Equation testId="eq-turn-eq">{'AB = BC = CA = 5'}</Equation>
      <Para note testId="eq-turn-note">
        {say(`${base}.note`)}
      </Para>
    </Block>
  );
}

const SHAPES: Record<string, [number, number, number]> = { a: [5, 5, 5], b: [5, 5, 7], c: [4, 5, 6] };

function EqNon() {
  const { t } = useTranslation();
  const say = useSay();
  const base = K('eq.steps.non');
  const [pick, setPick] = useState<'a' | 'b' | 'c'>('b');
  const lengths = SHAPES[pick];
  const equal = lengths[0] === lengths[1] && lengths[1] === lengths[2];
  return (
    <Block>
      <Para>{t(`${base}.intro`)}</Para>
      <Choice options={['a', 'b', 'c'] as const} value={pick} onChange={setPick} label={t(`${base}.pick`)} testId="eq-non" render={(option) => math(SHAPES[option].join(', '))} />
      <PolyView figure={sidesFigure(lengths, 30)} testId="eq-non-fig" />
      <Para note testId="eq-non-note">
        {say(`${base}.${equal ? 'yes' : 'no'}`, { sides: lengths.join(', ') })}
      </Para>
    </Block>
  );
}

export function EqLesson({ toPractice }: { toPractice: ReactNode }) {
  const { t } = useTranslation();
  const base = K('eq.steps');
  const steps: LessonStep[] = [
    { id: 'around', title: t(`${base}.around.title`), body: <EqAround /> },
    { id: 'sizes', title: t(`${base}.sizes.title`), body: <EqSizes /> },
    { id: 'turn', title: t(`${base}.turn.title`), body: <EqTurn /> },
    { id: 'non', title: t(`${base}.non.title`), body: <EqNon /> },
  ];
  return <LessonSteps steps={steps} onDone={toPractice} />;
}

// --- 2. the isosceles triangle ------------------------------------------------------------------------------------------------

const ISO_TURNS: Record<string, number> = { up: 0, down: 180, side: 90 };

function IsoParts() {
  const { t } = useTranslation();
  const say = useSay();
  const base = K('iso.steps.parts');
  const [where, setWhere] = useState<'up' | 'down' | 'side'>('up');
  return (
    <Block>
      <Para>{t(`${base}.intro`)}</Para>
      <Choice options={['up', 'down', 'side'] as const} value={where} onChange={setWhere} label={t(`${base}.pick`)} testId="iso-turn" render={(option) => t(`${base}.${option}`)} />
      <PolyView figure={isoFigure(40, ISO_TURNS[where])} testId="iso-parts-fig" />
      <ul className="mdl-checks" data-testid="iso-parts-list">
        <li>{say(`${base}.legs`, { legs: 'AB, AC' })}</li>
        <li>{say(`${base}.base`, { base: 'BC' })}</li>
        <li>{say(`${base}.apex`, { apex: 'A' })}</li>
      </ul>
      <Para note testId="iso-parts-note">
        {say(`${base}.note`)}
      </Para>
    </Block>
  );
}

/** The left half of an isosceles triangle folds over the axis of symmetry. */
function FoldDemo({ fold }: { fold: number }) {
  const theta = (fold / 100) * Math.PI;
  const axis = 130;
  const left = axis - 80 * Math.cos(theta);
  const folded = fold >= 100;
  return (
    <figure className="tl-fig" dir="ltr" data-testid="tl-fold">
      <svg className="tl-svg" viewBox="0 0 260 260" role="img" aria-label={`${fold}%`}>
        <polygon className="tl-tri tl-tone-0" points={`${axis},40 ${axis},215 210,215`} />
        <polygon className="tl-tri tl-tone-1" points={`${axis},40 ${axis},215 ${left.toFixed(2)},215`} />
        <line className="tl-axis" x1={axis} y1={28} x2={axis} y2={228} />
        <text className="tl-name" x={axis} y={22} textAnchor="middle">A</text>
        <text className="tl-name" x={folded ? 210 : 44} y={238} textAnchor="middle">{folded ? 'B = C' : 'B'}</text>
        {!folded && (
          <text className="tl-name" x={218} y={238} textAnchor="middle">
            C
          </text>
        )}
      </svg>
    </figure>
  );
}

function IsoFold() {
  const { t } = useTranslation();
  const say = useSay();
  const base = K('iso.steps.fold');
  const [fold, setFold] = useState(0);
  return (
    <Block>
      <Para>{t(`${base}.intro`)}</Para>
      <label className="tl-slider">
        <span>{t(`${base}.slider`)}</span>
        <input type="range" min={0} max={100} step={10} value={fold} data-testid="iso-fold-slider" onChange={(event) => setFold(Number(event.target.value))} />
      </label>
      <FoldDemo fold={fold} />
      <Para note testId="iso-fold-note">
        {fold >= 100 ? say(`${base}.done`) : say(`${base}.partial`)}
      </Para>
      <Para>{t(`${base}.reason`)}</Para>
    </Block>
  );
}

const TRIPLES: Record<string, [number, number, number]> = { a: [5, 5, 8], b: [6, 6, 6], c: [4, 5, 7] };

function IsoInclusive() {
  const { t } = useTranslation();
  const say = useSay();
  const base = K('iso.steps.inclusive');
  const [pick, setPick] = useState<'a' | 'b' | 'c'>('b');
  const lengths = TRIPLES[pick];
  const equalPairs = [lengths[0] === lengths[1], lengths[1] === lengths[2], lengths[2] === lengths[0]].filter(Boolean).length;
  const kind = equalPairs === 3 ? 'equilateral' : equalPairs > 0 ? 'isosceles' : 'scalene';
  return (
    <Block>
      <Para>{t(`${base}.intro`)}</Para>
      <Choice options={['a', 'b', 'c'] as const} value={pick} onChange={setPick} label={t(`${base}.pick`)} testId="iso-incl" render={(option) => math(TRIPLES[option].join(', '))} />
      <PolyView figure={sidesFigure(lengths, 330)} testId="iso-incl-fig" />
      <Para note testId="iso-incl-note">
        {say(`${base}.${kind}`, { sides: lengths.join(', ') })}
      </Para>
    </Block>
  );
}

export function IsoLesson({ toPractice }: { toPractice: ReactNode }) {
  const { t } = useTranslation();
  const base = K('iso.steps');
  const steps: LessonStep[] = [
    { id: 'parts', title: t(`${base}.parts.title`), body: <IsoParts /> },
    { id: 'fold', title: t(`${base}.fold.title`), body: <IsoFold /> },
    { id: 'inclusive', title: t(`${base}.inclusive.title`), body: <IsoInclusive /> },
  ];
  return <LessonSteps steps={steps} onDone={toPractice} />;
}

// --- 3. the angle sum of a triangle ----------------------------------------------------------------------------------------------

const ANGLES: Record<string, [number, number, number]> = { a: [50, 60, 70], b: [30, 40, 110], c: [90, 35, 55] };

/** The three angles of a triangle laid side by side round one point: they fill a straight line. */
function LineDemo({ angles }: { angles: [number, number, number] }) {
  const C = 130;
  const Y = 150;
  const R = 70;
  const sectors = angles.map((value, i) => {
    const from = 180 - angles.slice(0, i).reduce((s, n) => s + n, 0);
    const rad = (deg: number) => (deg * Math.PI) / 180;
    const p = (deg: number) => `${(C + R * Math.cos(rad(deg))).toFixed(2)},${(Y - R * Math.sin(rad(deg))).toFixed(2)}`;
    const mid = from - value / 2;
    return (
      <g key={i}>
        <path className={`tl-sector tl-tone-${i % 3}`} d={`M ${C} ${Y} L ${p(from)} A ${R} ${R} 0 0 1 ${p(from - value)} Z`} />
        <text className="tl-angle" x={(C + (R * 0.62) * Math.cos(rad(mid))).toFixed(1)} y={(Y - R * 0.62 * Math.sin(rad(mid))).toFixed(1)} textAnchor="middle" dominantBaseline="central">
          {value}°
        </text>
      </g>
    );
  });
  return (
    <figure className="tl-fig" dir="ltr" data-testid="tl-line">
      <svg className="tl-svg" viewBox="0 0 260 200" role="img" aria-label="180">
        <line className="tl-axis" x1={20} y1={Y} x2={240} y2={Y} />
        {sectors}
        <circle className="tl-dot" cx={C} cy={Y} r={3.5} />
      </svg>
    </figure>
  );
}

function SumCut() {
  const { t } = useTranslation();
  const say = useSay();
  const base = K('sum.steps.cut');
  const [pick, setPick] = useState<'a' | 'b' | 'c'>('a');
  const [arranged, setArranged] = useState(false);
  const angles = ANGLES[pick];
  return (
    <Block>
      <Para>{t(`${base}.intro`)}</Para>
      <Choice options={['a', 'b', 'c'] as const} value={pick} onChange={setPick} label={t(`${base}.pick`)} testId="sum-cut" render={(option) => degreeList(ANGLES[option])} />
      {arranged ? <LineDemo angles={angles} /> : <PolyView figure={anglesFigure(angles, 15)} testId="sum-cut-fig" />}
      <div className="tl-buttons">
        <button type="button" className="btn btn-primary" data-testid="sum-cut-toggle" aria-pressed={arranged} onClick={() => setArranged(!arranged)}>
          {t(`${base}.${arranged ? 'back' : 'arrange'}`)}
        </button>
      </div>
      <Equation testId="sum-cut-eq">{display(`${angles[0]}° + ${angles[1]}° + ${angles[2]}° = ${angles[0] + angles[1] + angles[2]}°`)}</Equation>
      <Para note testId="sum-cut-note">
        {arranged ? say(`${base}.straight`) : say(`${base}.corners`)}
      </Para>
      <Para>{t(`${base}.experiment`)}</Para>
    </Block>
  );
}

function SumThird() {
  const { t } = useTranslation();
  const say = useSay();
  const base = K('sum.steps.third');
  const [pick, setPick] = useState<'a' | 'b' | 'c'>('a');
  const [hidden, setHidden] = useState(2);
  const angles = ANGLES[pick];
  const known = angles.filter((_, i) => i !== hidden);
  return (
    <Block>
      <Para>{t(`${base}.intro`)}</Para>
      <Choice options={['a', 'b', 'c'] as const} value={pick} onChange={setPick} label={t(`${base}.pick`)} testId="sum-third" render={(option) => degreeList(ANGLES[option])} />
      <Choice options={[0, 1, 2]} value={hidden} onChange={setHidden} label={t(`${base}.hide`)} testId="sum-third-hide" render={(option) => ['A', 'B', 'C'][option]} />
      <PolyView figure={anglesFigure(angles, 15, hidden)} testId="sum-third-fig" />
      <Equation testId="sum-third-eq">{display(`180° − ${known[0]}° − ${known[1]}° = ${angles[hidden]}°`)}</Equation>
      <Para note testId="sum-third-note">
        {say(`${base}.note`, { answer: d(angles[hidden]) })}
      </Para>
    </Block>
  );
}

const EXTERIORS: Record<string, [number, number, number]> = { a: [50, 70, 60], b: [40, 80, 60], c: [65, 55, 60] };

function SumExterior() {
  const { t } = useTranslation();
  const say = useSay();
  const base = K('sum.steps.exterior');
  const [pick, setPick] = useState<'a' | 'b' | 'c'>('a');
  const [a, b, c] = EXTERIORS[pick];
  return (
    <Block>
      <Para>{t(`${base}.intro`)}</Para>
      <Choice options={['a', 'b', 'c'] as const} value={pick} onChange={setPick} label={t(`${base}.pick`)} testId="sum-ext" render={(option) => math(d(EXTERIORS[option][1]))} />
      <PolyView figure={exteriorFigure(a, b, c, 340)} testId="sum-ext-fig" />
      <Equation testId="sum-ext-eq1">{display(`${b}° + ${180 - b}° = 180°`)}</Equation>
      <Equation testId="sum-ext-eq2">{display(`${a}° + ${c}° = ${a + c}° = ${180 - b}°`)}</Equation>
      <Para note testId="sum-ext-note">
        {say(`${base}.note`, { ext: d(180 - b) })}
      </Para>
    </Block>
  );
}

const SETS: Record<string, [number, number, number]> = { a: [70, 60, 50], b: [100, 50, 40], c: [95, 95, -10], d: [80, 70, 40], e: [120, 30, 0] };

function SumPossible() {
  const { t } = useTranslation();
  const say = useSay();
  const base = K('sum.steps.possible');
  const [pick, setPick] = useState<keyof typeof SETS>('a');
  const set = SETS[pick];
  const sum = set[0] + set[1] + set[2];
  const ok = sum === 180 && set.every((n) => n > 0);
  const reason = ok ? 'ok' : set.some((n) => n <= 0) ? 'positive' : 'sum';
  return (
    <Block>
      <Para>{t(`${base}.intro`)}</Para>
      <Choice options={['a', 'b', 'c', 'd', 'e'] as const} value={pick} onChange={setPick} label={t(`${base}.pick`)} testId="sum-poss" render={(option) => degreeList(SETS[option])} />
      <Equation testId="sum-poss-eq">{display(`${set[0]}° + ${set[1]}° + ${set[2]}° = ${sum}°`)}</Equation>
      <Para note testId="sum-poss-note">
        {say(`${base}.${reason}`, { sum: d(sum) })}
      </Para>
    </Block>
  );
}

export function SumLesson({ toPractice }: { toPractice: ReactNode }) {
  const { t } = useTranslation();
  const base = K('sum.steps');
  const steps: LessonStep[] = [
    { id: 'cut', title: t(`${base}.cut.title`), body: <SumCut /> },
    { id: 'third', title: t(`${base}.third.title`), body: <SumThird /> },
    { id: 'exterior', title: t(`${base}.exterior.title`), body: <SumExterior /> },
    { id: 'possible', title: t(`${base}.possible.title`), body: <SumPossible /> },
  ];
  return <LessonSteps steps={steps} onDone={toPractice} />;
}

// --- 4. the angle sum of a quadrilateral ----------------------------------------------------------------------------------------

/** Is the segment between two corners inside the polygon? Decided on the drawn coordinates. */
function insideDiagonal(figure: PolyFigure, a: string, b: string): boolean {
  const pa = pointOf(figure, a);
  const pb = pointOf(figure, b);
  return insidePolygon({ x: (pa.x + pb.x) / 2, y: (pa.y + pb.y) / 2 }, (figure.outline ?? []).map((id) => pointOf(figure, id)));
}

function QuadDiagonal() {
  const { t } = useTranslation();
  const say = useSay();
  const base = K('quad.steps.diagonal');
  const [kind, setKind] = useState<'convex' | 'concave'>('convex');
  const [diag, setDiag] = useState<'AC' | 'BD'>('BD');
  const figure = quadFigure(kind, diag, 25);
  const inside = insideDiagonal(figure, diag[0], diag[1]);
  return (
    <Block>
      <Para>{t(`${base}.intro`)}</Para>
      <Choice options={['convex', 'concave'] as const} value={kind} onChange={setKind} label={t(`${base}.pickShape`)} testId="quad-shape" render={(option) => t(`${base}.${option}`)} />
      <Choice options={['AC', 'BD'] as const} value={diag} onChange={setDiag} label={t(`${base}.pickDiagonal`)} testId="quad-diag" render={(option) => option} />
      <PolyView figure={figure} testId="quad-diag-fig" />
      <Equation testId="quad-diag-eq">{inside ? '180° + 180° = 360°' : `${diag} ✗`}</Equation>
      <Para note testId="quad-diag-note">
        {inside ? say(`${base}.inside`, { diag }) : say(`${base}.outside`, { diag })}
      </Para>
    </Block>
  );
}

function QuadSum() {
  const { t } = useTranslation();
  const say = useSay();
  const base = K('quad.steps.sum');
  const [kind, setKind] = useState<'convex' | 'concave'>('concave');
  const angles = kind === 'convex' ? CONVEX : CONCAVE;
  const total = angles.reduce((s, n) => s + n, 0);
  return (
    <Block>
      <Para>{t(`${base}.intro`)}</Para>
      <Choice options={['convex', 'concave'] as const} value={kind} onChange={setKind} label={t(`${base}.pick`)} testId="quad-sum" render={(option) => t(`${base}.${option}`)} />
      <PolyView figure={quadFigure(kind, 'BD', 20)} testId="quad-sum-fig" />
      <Equation testId="quad-sum-eq">{display(`${angles.join('° + ')}° = ${total}°`)}</Equation>
      <Para note testId="quad-sum-note">
        {kind === 'concave' ? say(`${base}.reflex`, { reflex: d(210) }) : say(`${base}.convexNote`)}
      </Para>
    </Block>
  );
}

function QuadBoth() {
  const { t } = useTranslation();
  const say = useSay();
  const base = K('quad.steps.both');
  const [step, setStep] = useState<0 | 1 | 2>(0);
  return (
    <Block>
      <Para>{t(`${base}.intro`)}</Para>
      <PolyView figure={quadFigure('convex', 'both', 25)} testId="quad-both-fig" />
      <Choice options={[0, 1, 2] as const} value={step} onChange={setStep} label={t(`${base}.pick`)} testId="quad-both" render={(option) => t(`${base}.step${option}`)} />
      <Equation testId="quad-both-eq">{step === 0 ? '4 × 180° = 720°' : step === 1 ? '360°' : '720° − 360° = 360°'}</Equation>
      <Para note testId="quad-both-note">
        {say(`${base}.note${step}`)}
      </Para>
    </Block>
  );
}

function QuadKinds() {
  const { t } = useTranslation();
  const say = useSay();
  const base = K('quad.steps.kinds');
  const [kind, setKind] = useState<'convex' | 'concave' | 'crossing'>('concave');
  const figure = kind === 'crossing' ? bowtieFigure(25) : quadFigure(kind, 'none', 25);
  return (
    <Block>
      <Para>{t(`${base}.intro`)}</Para>
      <Choice options={['convex', 'concave', 'crossing'] as const} value={kind} onChange={setKind} label={t(`${base}.pick`)} testId="quad-kind" render={(option) => t(`${base}.${option}`)} />
      <PolyView figure={figure} testId="quad-kind-fig" />
      <Para note testId="quad-kind-note">
        {say(`${base}.note_${kind}`)}
      </Para>
    </Block>
  );
}

export function QuadLesson({ toPractice }: { toPractice: ReactNode }) {
  const { t } = useTranslation();
  const base = K('quad.steps');
  const steps: LessonStep[] = [
    { id: 'kinds', title: t(`${base}.kinds.title`), body: <QuadKinds /> },
    { id: 'diagonal', title: t(`${base}.diagonal.title`), body: <QuadDiagonal /> },
    { id: 'sum', title: t(`${base}.sum.title`), body: <QuadSum /> },
    { id: 'both', title: t(`${base}.both.title`), body: <QuadBoth /> },
  ];
  return <LessonSteps steps={steps} onDone={toPractice} />;
}
