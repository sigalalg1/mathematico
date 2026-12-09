/**
 * "Learn and understand" for the four G7A-10 topics: congruent shapes,
 * translation, reflection and rotation. Every step is a small experiment on
 * the exact coordinate plane of the practice: the student picks a move, a
 * mirror, a centre or a shape and sees the image computed by the same exact
 * motion model that grades the questions. Buttons (not dragging) drive the
 * experiments, so they work with a keyboard and a screen reader, and the
 * translation lesson has undo and reset.
 */
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { LessonSteps, type LessonStep } from './LessonSteps';
import { Block, Choice, Equation } from './MulDivLessons';
import { PlaneView } from '../PlaneView';
import { MathExpr } from '../MathExpr';
import { isolateMath } from './isolateMath';
import { display, superscripts } from '../../../signedNumbers/exprTree';
import { rat } from '../../../signedNumbers/rational';
import { pt, type Pt } from '../../../signedNumbers/plane/planeModel';
import { applyMotion, congruent, isAxis, lineText, mapPoints, sameVertexSet, sqDist, type MirrorLine, type Motion, type Turns } from '../../../signedNumbers/transform/motionModel';
import { polyOf } from '../../../signedNumbers/transform/shapes';
import { named, prime, ptT, scene } from '../../../signedNumbers/units/transKit';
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

const K = (name: string) => `transUnit.lesson.${name}`;
const math = (text: string) => <MathExpr>{display(text)}</MathExpr>;
const NAMES = ['A', 'B', 'C', 'D'];
const signed = (n: number): string => (n < 0 ? `−${-n}` : `${n}`);

/** A shape and its image, both with named corners (the image's names carry a prime). */
function pairFigure(poly: Pt[], image: Pt[], extra: { line?: MirrorLine; center?: Pt; centerLabel?: string } = {}) {
  return scene({
    shapes: [
      { poly, names: NAMES.slice(0, poly.length), tone: 'main' },
      { poly: image, names: NAMES.slice(0, poly.length).map(prime), tone: 'alt' },
    ],
    summary: 'shapes',
    ...extra,
  });
}

const TRI = polyOf([[-4, 1], [-1, 1], [-3, 3]]);

// --- 1. congruent shapes ---------------------------------------------------------------------------------------------------------

const CONG_MOVES: Record<'slide' | 'flip' | 'turn', Motion> = {
  slide: { kind: 'translate', dx: rat(7), dy: rat(1) },
  flip: { kind: 'reflect', line: { kind: 'v', c: rat(0) } },
  turn: { kind: 'rotate', center: pt(0, 0), turns: 1 },
};

function CongSame() {
  const { t } = useTranslation();
  const say = useSay();
  const base = K('cong.steps.same');
  const [move, setMove] = useState<'slide' | 'flip' | 'turn'>('slide');
  const image = mapPoints(CONG_MOVES[move], TRI);
  return (
    <Block>
      <Para>{t(`${base}.intro`)}</Para>
      <Choice options={['slide', 'flip', 'turn'] as const} value={move} onChange={setMove} label={t(`${base}.pick`)} testId="cong-move" render={(option) => t(`${base}.${option}`)} />
      <PlaneView figure={pairFigure(TRI, image)} testId="cong-same-fig" />
      <Equation testId="cong-same-eq">{display('AB = A′B′ = 3')}</Equation>
      <Para note testId="cong-same-note">
        {say(`${base}.note.${move}`)}
      </Para>
    </Block>
  );
}

function CongMatch() {
  const { t } = useTranslation();
  const say = useSay();
  const base = K('cong.steps.match');
  const [vertex, setVertex] = useState<0 | 1 | 2>(0);
  const image = mapPoints(CONG_MOVES.turn, TRI);
  const next = ((vertex + 1) % 3) as 0 | 1 | 2;
  return (
    <Block>
      <Para>{t(`${base}.intro`)}</Para>
      <Choice options={[0, 1, 2] as const} value={vertex} onChange={setVertex} label={t(`${base}.pick`)} testId="cong-vertex" render={(option) => NAMES[option]} />
      <PlaneView figure={pairFigure(TRI, image)} testId="cong-match-fig" />
      <Para note testId="cong-match-note">
        {say(`${base}.note`, { v: NAMES[vertex], w: prime(NAMES[vertex]), side: `${NAMES[vertex]}${NAMES[next]}`, sideImage: `${prime(NAMES[vertex])}${prime(NAMES[next])}` })}
      </Para>
    </Block>
  );
}

const AREA_CASES = {
  same: { a: polyOf([[0, 0], [6, 0], [6, 2], [0, 2]]), b: polyOf([[8, 0], [11, 0], [11, 4], [8, 4]]), sizes: ['6 × 2 = 12', '3 × 4 = 12'] },
  turned: { a: polyOf([[0, 0], [6, 0], [6, 2], [0, 2]]), b: polyOf([[8, 0], [10, 0], [10, 6], [8, 6]]), sizes: ['6 × 2 = 12', '2 × 6 = 12'] },
} as const;

function CongArea() {
  const { t } = useTranslation();
  const say = useSay();
  const base = K('cong.steps.area');
  const [pick, setPick] = useState<'same' | 'turned'>('same');
  const { a, b, sizes } = AREA_CASES[pick];
  const yes = congruent(a, b);
  return (
    <Block>
      <Para>{t(`${base}.intro`)}</Para>
      <Choice options={['same', 'turned'] as const} value={pick} onChange={setPick} label={t(`${base}.pick`)} testId="cong-area" render={(option) => t(`${base}.${option}`)} />
      <PlaneView figure={scene({ shapes: [{ poly: a, tone: 'main', tint: true, label: 'A' }, { poly: b, tone: 'alt', tint: true, label: 'B' }], summary: 'shapes', zero: false })} testId="cong-area-fig" />
      <Equation testId="cong-area-eq">{sizes.join(',  ')}</Equation>
      <Para note testId="cong-area-note">
        {say(`${base}.${yes ? 'yes' : 'no'}`)}
      </Para>
    </Block>
  );
}

export function CongLesson({ toPractice }: { toPractice: ReactNode }) {
  const { t } = useTranslation();
  const base = K('cong.steps');
  const steps: LessonStep[] = [
    { id: 'same', title: t(`${base}.same.title`), body: <CongSame /> },
    { id: 'match', title: t(`${base}.match.title`), body: <CongMatch /> },
    { id: 'area', title: t(`${base}.area.title`), body: <CongArea /> },
  ];
  return <LessonSteps steps={steps} onDone={toPractice} />;
}

// --- 2. translation -----------------------------------------------------------------------------------------------------------------

type Dir = 'right' | 'left' | 'up' | 'down';
const STEP: Record<Dir, [number, number]> = { right: [1, 0], left: [-1, 0], up: [0, 1], down: [0, -1] };
const LIMIT = 5;

function TrSlide() {
  const { t } = useTranslation();
  const say = useSay();
  const base = K('tr.steps.slide');
  const [moves, setMoves] = useState<Dir[]>([]);
  const dx = moves.reduce((s, m) => s + STEP[m][0], 0);
  const dy = moves.reduce((s, m) => s + STEP[m][1], 0);
  const image = mapPoints({ kind: 'translate', dx: rat(dx), dy: rat(dy) }, TRI);
  const can = (dir: Dir) => Math.abs(dx + STEP[dir][0]) <= LIMIT && Math.abs(dy + STEP[dir][1]) <= LIMIT;
  return (
    <Block>
      <Para>{t(`${base}.intro`)}</Para>
      <PlaneView figure={pairFigure(TRI, image)} testId="tr-slide-fig" />
      <div className="tl-buttons" role="group" aria-label={t(`${base}.pick`)}>
        {(['left', 'right', 'up', 'down'] as const).map((dir) => (
          <button key={dir} type="button" className="btn btn-secondary" data-testid={`tr-step-${dir}`} disabled={!can(dir)} onClick={() => setMoves([...moves, dir])}>
            {t(`${base}.${dir}`)}
          </button>
        ))}
        <button type="button" className="btn btn-secondary" data-testid="tr-undo" disabled={moves.length === 0} onClick={() => setMoves(moves.slice(0, -1))}>
          {t(`${base}.undo`)}
        </button>
        <button type="button" className="btn btn-secondary" data-testid="tr-reset" disabled={moves.length === 0} onClick={() => setMoves([])}>
          {t(`${base}.reset`)}
        </button>
      </div>
      <Equation testId="tr-slide-eq">{display(`${named('A', TRI[0])} → ${named(prime('A'), image[0])}`)}</Equation>
      <Para note testId="tr-slide-note">
        {say(`${base}.note`, { dx: signed(dx), dy: signed(dy) })}
      </Para>
    </Block>
  );
}

const VECTORS = { a: [3, 2], b: [-4, 1], c: [0, -3] } as const;

function TrVector() {
  const { t } = useTranslation();
  const say = useSay();
  const base = K('tr.steps.vector');
  const [pick, setPick] = useState<keyof typeof VECTORS>('a');
  const [dx, dy] = VECTORS[pick];
  const P = pt(-1, 2);
  const Q = applyMotion({ kind: 'translate', dx: rat(dx), dy: rat(dy) }, P);
  const figure = scene({ points: [{ id: 'P', at: P, label: 'P', tone: 'main' }, { id: 'Q', at: Q, label: prime('P'), tone: 'alt' }], summary: 'point' });
  return (
    <Block>
      <Para>{t(`${base}.intro`)}</Para>
      <Choice options={['a', 'b', 'c'] as const} value={pick} onChange={setPick} label={t(`${base}.pick`)} testId="tr-vector" render={(option) => math(`(${signed(VECTORS[option][0])}, ${signed(VECTORS[option][1])})`)} />
      <PlaneView figure={figure} testId="tr-vector-fig" />
      <Equation testId="tr-vector-eq">{display(`${named('P', P)} → ${named(prime('P'), Q)}`)}</Equation>
      <Para note testId="tr-vector-note">
        {say(`${base}.note`, { dx: signed(dx), dy: signed(dy) })}
      </Para>
    </Block>
  );
}

const F_SHAPE = polyOf([[1, 1], [4, 1], [1, 3]]);
const NEVER: Record<'slide' | 'flip' | 'turn', Motion> = {
  slide: { kind: 'translate', dx: rat(-6), dy: rat(1) },
  flip: { kind: 'reflect', line: { kind: 'v', c: rat(0) } },
  turn: { kind: 'rotate', center: pt(0, 0), turns: 1 },
};

function TrNever() {
  const { t } = useTranslation();
  const say = useSay();
  const base = K('tr.steps.never');
  const [move, setMove] = useState<'slide' | 'flip' | 'turn'>('flip');
  const image = mapPoints(NEVER[move], F_SHAPE);
  return (
    <Block>
      <Para>{t(`${base}.intro`)}</Para>
      <Choice options={['slide', 'flip', 'turn'] as const} value={move} onChange={setMove} label={t(`${base}.pick`)} testId="tr-never" render={(option) => t(`${base}.${option}`)} />
      <PlaneView figure={pairFigure(F_SHAPE, image)} testId="tr-never-fig" />
      <Para note testId="tr-never-note">
        {say(`${base}.note.${move}`)}
      </Para>
    </Block>
  );
}

export function TrLesson({ toPractice }: { toPractice: ReactNode }) {
  const { t } = useTranslation();
  const base = K('tr.steps');
  const steps: LessonStep[] = [
    { id: 'slide', title: t(`${base}.slide.title`), body: <TrSlide /> },
    { id: 'vector', title: t(`${base}.vector.title`), body: <TrVector /> },
    { id: 'never', title: t(`${base}.never.title`), body: <TrNever /> },
  ];
  return <LessonSteps steps={steps} onDone={toPractice} />;
}

// --- 3. reflection ---------------------------------------------------------------------------------------------------------------------

const MIRRORS: Record<'yAxis' | 'xAxis' | 'x3', MirrorLine> = {
  yAxis: { kind: 'v', c: rat(0) },
  xAxis: { kind: 'h', c: rat(0) },
  x3: { kind: 'v', c: rat(3) },
};

function RfMirror() {
  const { t } = useTranslation();
  const say = useSay();
  const base = K('rf.steps.mirror');
  const [pick, setPick] = useState<keyof typeof MIRRORS>('yAxis');
  const line = MIRRORS[pick];
  const image = mapPoints({ kind: 'reflect', line }, TRI);
  const gap = line.kind === 'v' ? Math.abs(TRI[0].x.n / TRI[0].x.d - line.c.n / line.c.d) : Math.abs(TRI[0].y.n / TRI[0].y.d - line.c.n / line.c.d);
  return (
    <Block>
      <Para>{t(`${base}.intro`)}</Para>
      <Choice options={['yAxis', 'xAxis', 'x3'] as const} value={pick} onChange={setPick} label={t(`${base}.pick`)} testId="rf-mirror" render={(option) => (option === 'x3' ? math(lineText(MIRRORS.x3)) : t(`${base}.${option}`))} />
      <PlaneView figure={pairFigure(TRI, image, { line })} testId="rf-mirror-fig" />
      <Equation testId="rf-mirror-eq">{display(`${named('A', TRI[0])} → ${named(prime('A'), image[0])}`)}</Equation>
      <Para note testId="rf-mirror-note">
        {say(`${base}.note`, { d: gap })}
      </Para>
    </Block>
  );
}

const ON_LINE = { kind: 'v', c: rat(2) } as const satisfies MirrorLine;
const POINTS = { a: pt(2, 3), b: pt(0, 3), c: pt(5, 1) } as const;

function RfOnLine() {
  const { t } = useTranslation();
  const say = useSay();
  const base = K('rf.steps.onLine');
  const [pick, setPick] = useState<keyof typeof POINTS>('a');
  const P = POINTS[pick];
  const Q = applyMotion({ kind: 'reflect', line: ON_LINE }, P);
  const stays = P.x.n === Q.x.n && P.x.d === Q.x.d;
  const figure = scene({ points: [{ id: 'P', at: P, label: 'P', tone: 'main' }, ...(stays ? [] : [{ id: 'Q', at: Q, label: prime('P'), tone: 'alt' as const }])], line: ON_LINE, summary: 'mirror' });
  return (
    <Block>
      <Para>{say(`${base}.intro`, { line: lineText(ON_LINE) })}</Para>
      <Choice options={['a', 'b', 'c'] as const} value={pick} onChange={setPick} label={t(`${base}.pick`)} testId="rf-point" render={(option) => math(ptT(POINTS[option]))} />
      <PlaneView figure={figure} testId="rf-onLine-fig" />
      <Equation testId="rf-onLine-eq">{display(`${named('P', P)} → ${named(prime('P'), Q)}`)}</Equation>
      <Para note testId="rf-onLine-note">
        {say(`${base}.${stays ? 'stays' : 'moves'}`, { line: lineText(ON_LINE) })}
      </Para>
    </Block>
  );
}

const AXIS_SHAPES = {
  square: polyOf([[-2, -2], [2, -2], [2, 2], [-2, 2]]),
  rectangle: polyOf([[-3, -1], [3, -1], [3, 1], [-3, 1]]),
  parallelogram: polyOf([[-3, -1], [1, -1], [3, 1], [-1, 1]]),
} as const;
const CANDIDATES: Record<'v' | 'h' | 'up' | 'down', MirrorLine> = {
  v: { kind: 'v', c: rat(0) },
  h: { kind: 'h', c: rat(0) },
  up: { kind: 'up', c: rat(0) },
  down: { kind: 'down', c: rat(0) },
};

function RfAxes() {
  const { t } = useTranslation();
  const say = useSay();
  const base = K('rf.steps.axes');
  const [shape, setShape] = useState<keyof typeof AXIS_SHAPES>('rectangle');
  const [which, setWhich] = useState<keyof typeof CANDIDATES>('up');
  const poly = AXIS_SHAPES[shape];
  const line = CANDIDATES[which];
  const image = mapPoints({ kind: 'reflect', line }, poly);
  const axis = isAxis(poly, line);
  return (
    <Block>
      <Para>{t(`${base}.intro`)}</Para>
      <Choice options={['square', 'rectangle', 'parallelogram'] as const} value={shape} onChange={setShape} label={t(`${base}.pickShape`)} testId="rf-shape" render={(option) => t(`${base}.${option}`)} />
      <Choice options={['v', 'h', 'up', 'down'] as const} value={which} onChange={setWhich} label={t(`${base}.pickLine`)} testId="rf-line" render={(option) => math(lineText(CANDIDATES[option]))} />
      <PlaneView figure={scene({ shapes: [{ poly, tone: 'main', tint: true }, { poly: image, tone: 'alt' }], line, summary: 'mirror' })} testId="rf-axes-fig" />
      <Para note testId="rf-axes-note">
        {say(`${base}.${axis ? 'axis' : 'notAxis'}`, { line: lineText(line) })}
      </Para>
    </Block>
  );
}

export function RfLesson({ toPractice }: { toPractice: ReactNode }) {
  const { t } = useTranslation();
  const base = K('rf.steps');
  const steps: LessonStep[] = [
    { id: 'mirror', title: t(`${base}.mirror.title`), body: <RfMirror /> },
    { id: 'onLine', title: t(`${base}.onLine.title`), body: <RfOnLine /> },
    { id: 'axes', title: t(`${base}.axes.title`), body: <RfAxes /> },
  ];
  return <LessonSteps steps={steps} onDone={toPractice} />;
}

// --- 4. rotation -------------------------------------------------------------------------------------------------------------------------

const ROT_SHAPE = polyOf([[1, 1], [4, 1], [1, 3]]);
const RULE: Record<Turns, string> = { 1: '(x, y) → (−y, x)', 2: '(x, y) → (−x, −y)', 3: '(x, y) → (y, −x)' };

function RotQuarter() {
  const { t } = useTranslation();
  const say = useSay();
  const base = K('rot.steps.quarter');
  const [turns, setTurns] = useState<Turns>(1);
  const image = mapPoints({ kind: 'rotate', center: pt(0, 0), turns }, ROT_SHAPE);
  return (
    <Block>
      <Para>{t(`${base}.intro`)}</Para>
      <Choice options={[1, 2, 3] as const} value={turns} onChange={setTurns} label={t(`${base}.pick`)} testId="rot-turn" render={(option) => t(`transUnit.common.turn.t${option}`)} />
      <PlaneView figure={pairFigure(ROT_SHAPE, image, { center: pt(0, 0), centerLabel: 'O' })} testId="rot-quarter-fig" />
      <Equation testId="rot-quarter-eq">{display(RULE[turns])}</Equation>
      <Para note testId="rot-quarter-note">
        {say(`${base}.note`, { from: ptT(ROT_SHAPE[0]), to: ptT(image[0]) })}
      </Para>
    </Block>
  );
}

const CENTRES = { o: pt(0, 0), c: pt(2, 1), d: pt(-1, -2) } as const;

function RotCentre() {
  const { t } = useTranslation();
  const say = useSay();
  const base = K('rot.steps.centre');
  const [pick, setPick] = useState<keyof typeof CENTRES>('o');
  const center = CENTRES[pick];
  const image = mapPoints({ kind: 'rotate', center, turns: 1 }, ROT_SHAPE);
  const same = sqDist(center, ROT_SHAPE[0]);
  return (
    <Block>
      <Para>{t(`${base}.intro`)}</Para>
      <Choice options={['o', 'c', 'd'] as const} value={pick} onChange={setPick} label={t(`${base}.pick`)} testId="rot-centre" render={(option) => math(ptT(CENTRES[option]))} />
      <PlaneView figure={pairFigure(ROT_SHAPE, image, { center, centerLabel: pick === 'o' ? 'O' : 'C' })} testId="rot-centre-fig" />
      <Equation testId="rot-centre-eq">{display(`${named('A', ROT_SHAPE[0])} → ${named(prime('A'), image[0])}`)}</Equation>
      <Para note testId="rot-centre-note">
        {say(`${base}.note`, { sq: `${same.n}` })}
      </Para>
    </Block>
  );
}

const SYM_SHAPES = {
  square: polyOf([[-2, -2], [2, -2], [2, 2], [-2, 2]]),
  rectangle: polyOf([[-3, -1], [3, -1], [3, 1], [-3, 1]]),
  parallelogram: polyOf([[-3, -1], [1, -1], [3, 1], [-1, 1]]),
  triangle: polyOf([[-2, -1], [2, -1], [0, 3]]),
} as const;

function RotSymmetry() {
  const { t } = useTranslation();
  const say = useSay();
  const base = K('rot.steps.symmetry');
  const [shape, setShape] = useState<keyof typeof SYM_SHAPES>('rectangle');
  const [turns, setTurns] = useState<Turns>(1);
  const poly = SYM_SHAPES[shape];
  const image = mapPoints({ kind: 'rotate', center: pt(0, 0), turns }, poly);
  const fits = sameVertexSet(poly, image);
  return (
    <Block>
      <Para>{t(`${base}.intro`)}</Para>
      <Choice options={['square', 'rectangle', 'parallelogram', 'triangle'] as const} value={shape} onChange={setShape} label={t(`${base}.pickShape`)} testId="rot-shape" render={(option) => t(`${base}.${option}`)} />
      <Choice options={[1, 2, 3] as const} value={turns} onChange={setTurns} label={t(`${base}.pickTurn`)} testId="rot-sym-turn" render={(option) => t(`transUnit.common.turn.t${option}`)} />
      <PlaneView figure={scene({ shapes: [{ poly, tone: 'main', tint: true }, { poly: image, tone: 'alt' }], center: pt(0, 0), centerLabel: 'O', summary: 'turn' })} testId="rot-symmetry-fig" />
      <Para note testId="rot-symmetry-note">
        {say(`${base}.${fits ? 'fits' : 'doesNot'}`)}
      </Para>
    </Block>
  );
}

export function RotLesson({ toPractice }: { toPractice: ReactNode }) {
  const { t } = useTranslation();
  const base = K('rot.steps');
  const steps: LessonStep[] = [
    { id: 'quarter', title: t(`${base}.quarter.title`), body: <RotQuarter /> },
    { id: 'centre', title: t(`${base}.centre.title`), body: <RotCentre /> },
    { id: 'symmetry', title: t(`${base}.symmetry.title`), body: <RotSymmetry /> },
  ];
  return <LessonSteps steps={steps} onDone={toPractice} />;
}
