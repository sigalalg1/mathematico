/**
 * "Learn and understand" for the four angle-property topics (G7A-08): sum and
 * difference, the bisector, adjacent supplementary angles and vertical angles.
 * Each step lets the student turn a ray (drag its end, or use the arrow keys)
 * and shows the measures of the same exact model the practice uses, so what is
 * seen is what is graded. Nothing is measured on the screen: a ray's direction
 * is a whole number of degrees, and every number shown is computed from it.
 */
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { LessonSteps, type LessonStep } from './LessonSteps';
import { Block, Choice, Equation } from './MulDivLessons';
import { AngleView } from '../AngleView';
import { display, superscripts } from '../../../signedNumbers/exprTree';
import { between, type AngleArc, type AngleFigure } from '../../../signedNumbers/angles/angleModel';
import { K } from '../../../signedNumbers/units/angleKit';
import './MulDivLessons.css';
import './AngleLessons.css';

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

const d = (n: number): string => `${n}°`;
const clamp = (value: number, low: number, high: number): number => Math.max(low, Math.min(high, value));

/** The direction of a ray, with the wrap at 0 and 360 handled: a drag past the end stays at the end. */
const within = (degrees: number, low: number, high: number): number => {
  const value = degrees > 180 + (low + high) / 2 ? degrees - 360 : degrees;
  return clamp(value, low, high);
};

function figure(vertex: string, rays: [string, number][], arcs: AngleArc[], extra: Partial<AngleFigure> = {}): AngleFigure {
  return { vertex, rays: rays.map(([id, deg]) => ({ id, deg: ((deg % 360) + 360) % 360 })), arcs, ...extra };
}

// --- 1. sum and difference ----------------------------------------------------------------------------------------------------------

function SumDragStep() {
  const { t } = useTranslation();
  const say = useSay();
  const base = K('lesson.sum.steps.drag');
  const whole = 110;
  const [b, setB] = useState(40);
  const fig = figure(
    'O',
    [['A', 0], ['B', b], ['C', whole]],
    [
      { from: 'A', to: 'B', value: b, label: d(b), level: 0 },
      { from: 'B', to: 'C', value: whole - b, label: d(whole - b), level: 0, tone: 'accent' },
      { from: 'A', to: 'C', value: whole, label: d(whole), level: 1, tone: 'warn', labelRadius: 96 },
    ],
  );
  return (
    <Block>
      <Para>{t(`${base}.intro`)}</Para>
      <AngleView
        figure={fig}
        handle={{ rayId: 'B', onTurn: (deg) => setB(clamp(Math.round(within(deg, 20, whole - 20)), 20, whole - 20)), label: t(`${base}.handle`), valueText: `${b}°` }}
        testId="sum-drag-fig"
      />
      <Equation testId="sum-drag-eq">{`${b}° + ${whole - b}° = ${whole}°`}</Equation>
      <Para note testId="sum-drag-note">
        {say(`${base}.note`, { whole: d(whole) })}
      </Para>
    </Block>
  );
}

const PARTS = {
  two: { from: 0, to: 2, key: 'two' },
  last: { from: 1, to: 3, key: 'last' },
  three: { from: 0, to: 3, key: 'three' },
} as const;

function SumPartsStep() {
  const { t } = useTranslation();
  const say = useSay();
  const base = K('lesson.sum.steps.parts');
  const [which, setWhich] = useState<keyof typeof PARTS>('two');
  const degs = [0, 35, 80, 130];
  const names = ['A', 'B', 'C', 'D'];
  const gap = (i: number) => degs[i + 1] - degs[i];
  const { from, to } = PARTS[which];
  const arcs: AngleArc[] = [];
  for (let i = from; i < to; i += 1) arcs.push({ from: names[i], to: names[i + 1], value: gap(i), label: d(gap(i)), level: 0, fill: true, tone: i % 2 === 0 ? 'main' : 'accent' });
  arcs.push({ from: names[from], to: names[to], value: degs[to] - degs[from], label: d(degs[to] - degs[from]), level: 1, tone: 'warn', labelRadius: 96 });
  const fig = figure('O', names.map((n, i): [string, number] => [n, degs[i]]), arcs);
  const parts = Array.from({ length: to - from }, (_, i) => `∠${names[from + i]}O${names[from + i + 1]}`).join(' + ');
  const sum = Array.from({ length: to - from }, (_, i) => gap(from + i)).join('° + ');
  return (
    <Block>
      <Para>{t(`${base}.intro`)}</Para>
      <Choice options={['two', 'last', 'three'] as (keyof typeof PARTS)[]} value={which} onChange={setWhich} label={t(`${base}.pick`)} testId="sum-parts" render={(option) => t(`${base}.${option}`)} />
      <AngleView figure={fig} testId="sum-parts-fig" />
      <Equation testId="sum-parts-eq">{display(`∠${names[from]}O${names[to]} = ${parts}`)}</Equation>
      <Equation testId="sum-parts-nums">{display(`${sum}° = ${degs[to] - degs[from]}°`)}</Equation>
      <Para note testId="sum-parts-note">
        {say(`${base}.note`, { whole: `∠${names[from]}O${names[to]}` })}
      </Para>
    </Block>
  );
}

function SumDifferenceStep() {
  const { t } = useTranslation();
  const say = useSay();
  const base = K('lesson.sum.steps.difference');
  const whole = 118;
  const [a, setA] = useState(46);
  const fig = figure(
    'O',
    [['A', 0], ['B', a], ['C', whole]],
    [
      { from: 'A', to: 'B', value: a, label: d(a), level: 0 },
      { from: 'B', to: 'C', value: whole - a, label: '?', level: 0, tone: 'warn' },
      { from: 'A', to: 'C', value: whole, label: d(whole), level: 1, labelRadius: 96 },
    ],
  );
  return (
    <Block>
      <Para>{t(`${base}.intro`)}</Para>
      <Choice options={[30, 46, 70, 90]} value={a} onChange={setA} label={t(`${base}.pick`)} testId="sum-diff" render={(option) => display(d(option))} />
      <AngleView figure={fig} testId="sum-diff-fig" />
      <Equation testId="sum-diff-eq">{`${whole}° − ${a}° = ${whole - a}°`}</Equation>
      <Para note testId="sum-diff-note">
        {say(`${base}.note`, { rest: d(whole - a) })}
      </Para>
    </Block>
  );
}

export function SumLesson({ toPractice }: { toPractice: ReactNode }) {
  const { t } = useTranslation();
  const base = K('lesson.sum.steps');
  const steps: LessonStep[] = [
    { id: 'drag', title: t(`${base}.drag.title`), body: <SumDragStep /> },
    { id: 'parts', title: t(`${base}.parts.title`), body: <SumPartsStep /> },
    { id: 'difference', title: t(`${base}.difference.title`), body: <SumDifferenceStep /> },
    { id: 'overlap', title: t(`${base}.overlap.title`), body: <SumOverlapStep /> },
  ];
  return <LessonSteps steps={steps} onDone={toPractice} />;
}

function SumOverlapStep() {
  const { t } = useTranslation();
  const say = useSay();
  const base = K('lesson.sum.steps.overlap');
  const [where, setWhere] = useState<'inside' | 'outside'>('inside');
  const c = 70;
  const bDeg = where === 'inside' ? 35 : 110;
  const ab = between(0, bDeg);
  const bc = between(bDeg, c);
  const fig = figure(
    'O',
    [['A', 0], ['B', bDeg], ['C', c]],
    [
      { from: 'A', to: 'B', value: ab, label: d(ab), level: where === 'inside' ? 0 : 1 },
      { from: 'B', to: 'C', value: bc, label: d(bc), level: 0, tone: 'accent' },
      { from: 'A', to: 'C', value: c, label: d(c), level: where === 'inside' ? 1 : 0, tone: 'warn' },
    ],
  );
  const holds = ab + bc === c;
  return (
    <Block>
      <Para>{t(`${base}.intro`)}</Para>
      <Choice options={['inside', 'outside'] as const} value={where} onChange={setWhere} label={t(`${base}.pick`)} testId="sum-overlap" render={(option) => t(`${base}.${option}`)} />
      <AngleView figure={fig} testId="sum-overlap-fig" />
      <Equation testId="sum-overlap-eq">{`${ab}° + ${bc}° ${holds ? '=' : '≠'} ${c}°`}</Equation>
      <Para note testId="sum-overlap-note">
        {say(`${base}.${holds ? 'works' : 'fails'}`, { sum: d(ab + bc), whole: d(c) })}
      </Para>
    </Block>
  );
}

// --- 2. the bisector -----------------------------------------------------------------------------------------------------------------

function BisectDragStep() {
  const { t } = useTranslation();
  const say = useSay();
  const base = K('lesson.bis.steps.drag');
  const whole = 80;
  const [b, setB] = useState(27);
  const equal = b === whole - b;
  const fig = figure(
    'O',
    [['A', 0], ['B', b], ['C', whole]],
    [
      { from: 'A', to: 'B', value: b, label: d(b), level: 0, ...(equal ? { ticks: 1 as const } : {}) },
      { from: 'B', to: 'C', value: whole - b, label: d(whole - b), level: 0, tone: 'accent', ...(equal ? { ticks: 1 as const } : {}) },
      { from: 'A', to: 'C', value: whole, label: d(whole), level: 1, tone: 'warn', labelRadius: 96 },
    ],
  );
  return (
    <Block>
      <Para>{t(`${base}.intro`)}</Para>
      <AngleView
        figure={fig}
        emphasis={equal ? ['B'] : []}
        handle={{ rayId: 'B', onTurn: (deg) => setB(clamp(Math.round(within(deg, 14, whole - 14)), 14, whole - 14)), label: t(`${base}.handle`), valueText: `${b}°` }}
        testId="bis-drag-fig"
      />
      <Equation testId="bis-drag-eq">{`${b}° ${equal ? '=' : '≠'} ${whole - b}°`}</Equation>
      <Para note testId="bis-drag-note">
        {say(`${base}.${equal ? 'equal' : 'unequal'}`, { a: d(b), b: d(whole - b), half: d(whole / 2) })}
      </Para>
    </Block>
  );
}

function BisectHalfStep() {
  const { t } = useTranslation();
  const say = useSay();
  const base = K('lesson.bis.steps.half');
  const [whole, setWhole] = useState(76);
  const half = whole / 2;
  const fig = figure(
    'O',
    [['A', 0], ['B', half], ['C', whole]],
    [
      { from: 'A', to: 'B', value: half, label: d(half), level: 0, ticks: 1 },
      { from: 'B', to: 'C', value: half, label: d(half), level: 0, ticks: 1 },
      { from: 'A', to: 'C', value: whole, label: d(whole), level: 1, tone: 'warn', labelRadius: 96 },
    ],
  );
  return (
    <Block>
      <Para>{t(`${base}.intro`)}</Para>
      <Choice options={[60, 76, 124, 150]} value={whole} onChange={setWhole} label={t(`${base}.pick`)} testId="bis-half" render={(option) => display(d(option))} />
      <AngleView figure={fig} emphasis={['B']} testId="bis-half-fig" />
      <Equation testId="bis-half-eq">{`${whole}° ÷ 2 = ${half}°`}</Equation>
      <Para note testId="bis-half-note">
        {say(`${base}.note`, { whole: d(whole), half: d(half) })}
      </Para>
    </Block>
  );
}

const LOOKS = { near: [36, 40], equal: [38, 38], far: [25, 51] } as const;

function BisectLooksStep() {
  const { t } = useTranslation();
  const say = useSay();
  const base = K('lesson.bis.steps.looks');
  const [kind, setKind] = useState<keyof typeof LOOKS>('near');
  const [a, b] = LOOKS[kind];
  const fig = figure(
    'O',
    [['A', 0], ['B', a], ['C', a + b]],
    [
      { from: 'A', to: 'B', value: a, label: d(a), level: 0 },
      { from: 'B', to: 'C', value: b, label: d(b), level: 0, tone: 'accent' },
    ],
  );
  return (
    <Block>
      <Para>{t(`${base}.intro`)}</Para>
      <Choice options={['near', 'equal', 'far'] as (keyof typeof LOOKS)[]} value={kind} onChange={setKind} label={t(`${base}.pick`)} testId="bis-looks" render={(option) => t(`${base}.${option}`)} />
      <AngleView figure={fig} testId="bis-looks-fig" />
      <Equation testId="bis-looks-eq">{`${a}° ${a === b ? '=' : '≠'} ${b}°`}</Equation>
      <Para note testId="bis-looks-note">
        {say(`${base}.${a === b ? 'yes' : 'no'}`, { a: d(a), b: d(b) })}
      </Para>
    </Block>
  );
}

function BisectKindStep() {
  const { t } = useTranslation();
  const base = K('lesson.bis.steps.kind');
  const [kind, setKind] = useState<'angle' | 'segment'>('angle');
  const fig = figure(
    'O',
    [['A', 0], ['B', 35], ['C', 70]],
    [
      { from: 'A', to: 'B', value: 35, ticks: 1, level: 0 },
      { from: 'B', to: 'C', value: 35, ticks: 1, level: 0 },
    ],
  );
  return (
    <Block>
      <Para>{t(`${base}.intro`)}</Para>
      <Choice options={['angle', 'segment'] as const} value={kind} onChange={setKind} label={t(`${base}.pick`)} testId="bis-kind" render={(option) => t(`${base}.${option}`)} />
      <AngleView figure={fig} emphasis={kind === 'angle' ? ['B'] : []} testId="bis-kind-fig" />
      <Para note testId="bis-kind-note">
        {t(`${base}.${kind}Note`)}
      </Para>
    </Block>
  );
}

export function BisectorLesson({ toPractice }: { toPractice: ReactNode }) {
  const { t } = useTranslation();
  const base = K('lesson.bis.steps');
  const steps: LessonStep[] = [
    { id: 'drag', title: t(`${base}.drag.title`), body: <BisectDragStep /> },
    { id: 'half', title: t(`${base}.half.title`), body: <BisectHalfStep /> },
    { id: 'looks', title: t(`${base}.looks.title`), body: <BisectLooksStep /> },
    { id: 'kind', title: t(`${base}.kind.title`), body: <BisectKindStep /> },
  ];
  return <LessonSteps steps={steps} onDone={toPractice} />;
}

// --- 3. adjacent supplementary angles (a linear pair) -------------------------------------------------------------------------------------

function LinearDragStep() {
  const { t } = useTranslation();
  const say = useSay();
  const base = K('lesson.lin.steps.drag');
  const [b, setB] = useState(65);
  const fig = figure(
    'O',
    [['A', 0], ['B', b], ['C', 180]],
    [
      { from: 'A', to: 'B', value: b, label: d(b), level: 0 },
      { from: 'B', to: 'C', value: 180 - b, label: d(180 - b), level: 0, tone: 'accent' },
    ],
    { opposite: [['A', 'C']] },
  );
  return (
    <Block>
      <Para>{t(`${base}.intro`)}</Para>
      <AngleView
        figure={fig}
        handle={{ rayId: 'B', onTurn: (deg) => setB(clamp(Math.round(within(deg, 20, 160)), 20, 160)), label: t(`${base}.handle`), valueText: `${b}°` }}
        testId="lin-drag-fig"
      />
      <Equation testId="lin-drag-eq">{`${b}° + ${180 - b}° = 180°`}</Equation>
      <Para note testId="lin-drag-note">
        {say(`${base}.note`, { a: d(b), rest: d(180 - b) })}
      </Para>
    </Block>
  );
}

type Scene = 'pair' | 'extra' | 'apart';

function LinearDefinitionStep() {
  const { t } = useTranslation();
  const say = useSay();
  const base = K('lesson.lin.steps.definition');
  const [scene, setScene] = useState<Scene>('pair');
  // pair: AOB and BOC. extra: AOB and BOD (the other arm is not opposite OA). apart: AOB and COD.
  const rays: [string, number][] = [['A', 0], ['B', 60], ['C', 180], ['D', scene === 'apart' ? 250 : 125]];
  const arcSpecs = {
    pair: { first: ['A', 'B'], second: ['B', 'C'] },
    extra: { first: ['A', 'B'], second: ['B', 'D'] },
    apart: { first: ['A', 'B'], second: ['C', 'D'] },
  } as const;
  const spec = arcSpecs[scene];
  const val = (a: string, b: string) => between(rays.find((r) => r[0] === a)![1], rays.find((r) => r[0] === b)![1]);
  const fig = figure(
    'O',
    rays,
    [
      { from: spec.first[0], to: spec.first[1], value: val(spec.first[0], spec.first[1]), label: d(val(spec.first[0], spec.first[1])), level: 0, fill: true },
      { from: spec.second[0], to: spec.second[1], value: val(spec.second[0], spec.second[1]), label: d(val(spec.second[0], spec.second[1])), level: scene === 'extra' ? 1 : 0, fill: true, tone: 'accent' },
    ],
    { opposite: [['A', 'C']] },
  );
  const sum = val(spec.first[0], spec.first[1]) + val(spec.second[0], spec.second[1]);
  const arm = scene !== 'apart';
  const opp = scene === 'pair';
  return (
    <Block>
      <Para>{t(`${base}.intro`)}</Para>
      <Choice options={['pair', 'extra', 'apart'] as (Scene)[]} value={scene} onChange={setScene} label={t(`${base}.pick`)} testId="lin-scene" render={(option) => t(`${base}.${option}`)} />
      <AngleView figure={fig} testId="lin-def-fig" />
      <ul className="mdl-checks" data-testid="lin-checks">
        <li>{t(`${base}.checkArm`)} {arm ? '✓' : '✗'}</li>
        <li>{t(`${base}.checkOpposite`)} {opp ? '✓' : '✗'}</li>
      </ul>
      <Para note testId="lin-def-note">
        {say(`${base}.${scene}Note`, { sum: d(sum) })}
      </Para>
    </Block>
  );
}

function LinearEqualStep() {
  const { t } = useTranslation();
  const say = useSay();
  const base = K('lesson.lin.steps.equal');
  const [b, setB] = useState(90);
  const fig = figure(
    'O',
    [['A', 0], ['B', b], ['C', 180]],
    [
      { from: 'A', to: 'B', value: b, label: d(b), level: 0, ...(b === 90 ? { right: true } : {}) },
      { from: 'B', to: 'C', value: 180 - b, label: d(180 - b), level: 0, tone: 'accent' },
    ],
    { opposite: [['A', 'C']] },
  );
  return (
    <Block>
      <Para>{t(`${base}.intro`)}</Para>
      <Choice options={[50, 90, 120]} value={b} onChange={setB} label={t(`${base}.pick`)} testId="lin-equal" render={(option) => display(d(option))} />
      <AngleView figure={fig} testId="lin-equal-fig" />
      <Equation testId="lin-equal-eq">{`${b}° ${b === 180 - b ? '=' : '≠'} ${180 - b}°`}</Equation>
      <Para note testId="lin-equal-note">
        {say(`${base}.${b === 90 ? 'equal' : 'unequal'}`, { a: d(b), rest: d(180 - b) })}
      </Para>
    </Block>
  );
}

function LinearHalvesStep() {
  const { t } = useTranslation();
  const say = useSay();
  const base = K('lesson.lin.steps.halves');
  const [b, setB] = useState(80);
  const fig = figure(
    'O',
    [['A', 0], ['D', b / 2], ['B', b], ['E', 90 + b / 2], ['C', 180]],
    [
      { from: 'A', to: 'D', value: b / 2, ticks: 1, level: 0 },
      { from: 'D', to: 'B', value: b / 2, ticks: 1, level: 0 },
      { from: 'B', to: 'E', value: 90 - b / 2, ticks: 2, level: 0 },
      { from: 'E', to: 'C', value: 90 - b / 2, ticks: 2, level: 0 },
      { from: 'D', to: 'E', value: 90, right: true, level: 1 },
    ],
    { opposite: [['A', 'C']] },
  );
  return (
    <Block>
      <Para>{t(`${base}.intro`)}</Para>
      <Choice options={[50, 80, 120]} value={b} onChange={setB} label={t(`${base}.pick`)} testId="lin-halves" render={(option) => display(d(option))} />
      <AngleView figure={fig} emphasis={['D', 'E']} testId="lin-halves-fig" />
      <Equation testId="lin-halves-eq">{`${b / 2}° + ${90 - b / 2}° = 90°`}</Equation>
      <Para note testId="lin-halves-note">
        {say(`${base}.note`, { b: d(b), half: d(b / 2), rest: d(90 - b / 2) })}
      </Para>
    </Block>
  );
}

export function LinearLesson({ toPractice }: { toPractice: ReactNode }) {
  const { t } = useTranslation();
  const base = K('lesson.lin.steps');
  const steps: LessonStep[] = [
    { id: 'drag', title: t(`${base}.drag.title`), body: <LinearDragStep /> },
    { id: 'definition', title: t(`${base}.definition.title`), body: <LinearDefinitionStep /> },
    { id: 'equal', title: t(`${base}.equal.title`), body: <LinearEqualStep /> },
    { id: 'halves', title: t(`${base}.halves.title`), body: <LinearHalvesStep /> },
  ];
  return <LessonSteps steps={steps} onDone={toPractice} />;
}

// --- 4. vertical angles ---------------------------------------------------------------------------------------------------------------------

function crossFigure(alpha: number, arcs: AngleArc[], extra: Partial<AngleFigure> = {}): AngleFigure {
  return figure('O', [['A', 0], ['B', alpha], ['C', 180], ['D', 180 + alpha]], arcs, { opposite: [['A', 'C'], ['B', 'D']], ...extra });
}

function VerticalDragStep() {
  const { t } = useTranslation();
  const say = useSay();
  const base = K('lesson.vert.steps.drag');
  const [alpha, setAlpha] = useState(55);
  const fig = crossFigure(alpha, [
    { from: 'A', to: 'B', value: alpha, label: d(alpha), level: 0 },
    { from: 'B', to: 'C', value: 180 - alpha, label: d(180 - alpha), level: 0, tone: 'accent' },
    { from: 'C', to: 'D', value: alpha, label: d(alpha), level: 0 },
    { from: 'D', to: 'A', value: 180 - alpha, label: d(180 - alpha), level: 0, tone: 'accent' },
  ]);
  return (
    <Block>
      <Para>{t(`${base}.intro`)}</Para>
      <AngleView
        figure={fig}
        handle={{ rayId: 'B', onTurn: (deg) => setAlpha(clamp(Math.round(within(deg, 25, 155)), 25, 155)), label: t(`${base}.handle`), valueText: `${alpha}°` }}
        testId="vert-drag-fig"
      />
      <Equation testId="vert-drag-eq">{`${alpha}° = ${alpha}°,  ${180 - alpha}° = ${180 - alpha}°`}</Equation>
      <Para note testId="vert-drag-note">
        {say(`${base}.note`, { a: d(alpha), rest: d(180 - alpha) })}
      </Para>
    </Block>
  );
}

const PAIRS = {
  first: [['A', 'B'], ['C', 'D']],
  second: [['B', 'C'], ['D', 'A']],
  adjacent: [['A', 'B'], ['B', 'C']],
} as const;

function VerticalPairsStep() {
  const { t } = useTranslation();
  const say = useSay();
  const base = K('lesson.vert.steps.pairs');
  const [which, setWhich] = useState<keyof typeof PAIRS>('first');
  const alpha = 62;
  const value = (a: string, b: string) => (['A-B', 'C-D'].includes(`${a}-${b}`) ? alpha : 180 - alpha);
  const [one, two] = PAIRS[which];
  const fig = crossFigure(alpha, [
    { from: one[0], to: one[1], value: value(one[0], one[1]), label: d(value(one[0], one[1])), level: 0, fill: true },
    { from: two[0], to: two[1], value: value(two[0], two[1]), label: d(value(two[0], two[1])), level: 0, fill: true, tone: 'accent' },
  ]);
  const vertical = which !== 'adjacent';
  return (
    <Block>
      <Para>{t(`${base}.intro`)}</Para>
      <Choice options={['first', 'second', 'adjacent'] as (keyof typeof PAIRS)[]} value={which} onChange={setWhich} label={t(`${base}.pick`)} testId="vert-pairs" render={(option) => t(`${base}.${option}`)} />
      <AngleView figure={fig} testId="vert-pairs-fig" />
      <Equation testId="vert-pairs-eq">{`${value(one[0], one[1])}° ${vertical ? '=' : '≠'} ${value(two[0], two[1])}°`}</Equation>
      <Para note testId="vert-pairs-note">
        {say(`${base}.${vertical ? 'noteVertical' : 'noteAdjacent'}`, { sum: d(value(one[0], one[1]) + value(two[0], two[1])) })}
      </Para>
    </Block>
  );
}

function VerticalWhyStep() {
  const { t } = useTranslation();
  const say = useSay();
  const base = K('lesson.vert.steps.why');
  const [alpha, setAlpha] = useState(70);
  const fig = crossFigure(alpha, [
    { from: 'A', to: 'B', value: alpha, level: 0, ticks: 1 },
    { from: 'B', to: 'C', value: 180 - alpha, level: 0, ticks: 2 },
    { from: 'C', to: 'D', value: alpha, level: 0, ticks: 1 },
  ]);
  return (
    <Block>
      <Para>{t(`${base}.intro`)}</Para>
      <Choice options={[40, 70, 130]} value={alpha} onChange={setAlpha} label={t(`${base}.pick`)} testId="vert-why" render={(option) => display(d(option))} />
      <AngleView figure={fig} testId="vert-why-fig" />
      <Equation testId="vert-why-eq1">{display(`∠AOB + ∠BOC = ${alpha}° + ${180 - alpha}° = 180°`)}</Equation>
      <Equation testId="vert-why-eq2">{display(`∠COD + ∠BOC = ${alpha}° + ${180 - alpha}° = 180°`)}</Equation>
      <Para note testId="vert-why-note">
        {say(`${base}.note`, { a: d(alpha), rest: d(180 - alpha) })}
      </Para>
    </Block>
  );
}

function VerticalLinesStep() {
  const { t } = useTranslation();
  const say = useSay();
  const base = K('lesson.vert.steps.lines');
  const [full, setFull] = useState<'lines' | 'rays'>('lines');
  const alpha = 70;
  const dDeg = full === 'lines' ? 180 + alpha : 180 + alpha + 22;
  const fig = figure(
    'O',
    [['A', 0], ['B', alpha], ['C', 180], ['D', dDeg]],
    [
      { from: 'A', to: 'B', value: alpha, label: d(alpha), level: 0, fill: true },
      { from: 'C', to: 'D', value: dDeg - 180, label: d(dDeg - 180), level: 0, fill: true, tone: 'accent' },
    ],
    { opposite: full === 'lines' ? [['A', 'C'], ['B', 'D']] : [['A', 'C']] },
  );
  return (
    <Block>
      <Para>{t(`${base}.intro`)}</Para>
      <Choice options={['lines', 'rays'] as const} value={full} onChange={setFull} label={t(`${base}.pick`)} testId="vert-lines" render={(option) => t(`${base}.${option}`)} />
      <AngleView figure={fig} testId="vert-lines-fig" />
      <Equation testId="vert-lines-eq">{`${alpha}° ${full === 'lines' ? '=' : '≠'} ${dDeg - 180}°`}</Equation>
      <Para note testId="vert-lines-note">
        {say(`${base}.${full}Note`, { a: d(alpha), b: d(dDeg - 180) })}
      </Para>
    </Block>
  );
}

export function VerticalLesson({ toPractice }: { toPractice: ReactNode }) {
  const { t } = useTranslation();
  const base = K('lesson.vert.steps');
  const steps: LessonStep[] = [
    { id: 'drag', title: t(`${base}.drag.title`), body: <VerticalDragStep /> },
    { id: 'pairs', title: t(`${base}.pairs.title`), body: <VerticalPairsStep /> },
    { id: 'why', title: t(`${base}.why.title`), body: <VerticalWhyStep /> },
    { id: 'lines', title: t(`${base}.lines.title`), body: <VerticalLinesStep /> },
  ];
  return <LessonSteps steps={steps} onDone={toPractice} />;
}
