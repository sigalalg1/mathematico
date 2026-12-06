import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { LessonSteps, type LessonStep } from './LessonSteps';
import { Block, Choice, Equation, SolverStep } from './MulDivLessons';
import { MathExpr } from '../MathExpr';
import { display, superscripts } from '../../../signedNumbers/exprTree';
import { formatRational, powRational, rat } from '../../../signedNumbers/rational';
import './MulDivLessons.css';
import './PowersRootsLessons.css';

const LRI = '⁦';
const PDI = '⁩';

/** Lesson sentences: interpolated maths is a left-to-right isolate (so a Hebrew sentence cannot mirror it) and `^2` is a superscript. */
function useSay() {
  const { t } = useTranslation();
  return (key: string, values: Record<string, string | number> = {}): string =>
    superscripts(t(key, Object.fromEntries(Object.entries(values).map(([name, value]) => [name, `${LRI}${value}${PDI}`]))));
}

/** A square of small cells: the picture behind "area = side × side". */
function SquareGrid({ side, testId }: { side: number; testId: string }) {
  return (
    <div className="prl-grid" style={{ gridTemplateColumns: `repeat(${side}, 1fr)` }} data-testid={testId} data-side={side} aria-hidden="true">
      {Array.from({ length: side * side }, (_, index) => (
        <span key={index} className="prl-cell" />
      ))}
    </div>
  );
}

const lines = (rows: string[], testId: string) => (
  <ol className="mdl-rows" data-testid={testId}>
    {rows.map((row) => (
      <li key={row}>
        <MathExpr size="lg">{display(row)}</MathExpr>
      </li>
    ))}
  </ol>
);

// --- powers ------------------------------------------------------------------------------------------------------

function AreaStep() {
  const { t } = useTranslation();
  const say = useSay();
  const base = 'signedFoundation.lesson.powers.steps.area';
  const [side, setSide] = useState(3);
  return (
    <Block>
      <p className="mdl-text">{t(`${base}.intro`)}</p>
      <Choice options={[2, 3, 4, 5]} value={side} onChange={setSide} label={t(`${base}.pick`)} testId="prl-side" render={(option) => <MathExpr>{String(option)}</MathExpr>} />
      <SquareGrid side={side} testId="prl-area-grid" />
      <p className="mdl-text" data-testid="prl-area-cells">
        {say(`${base}.cells`, { side })}
      </p>
      <Equation testId="prl-area-equation">{`${side}^2 = ${side} × ${side} = ${side * side}`}</Equation>
      <p className="mdl-text mdl-note" role="status">
        {say(`${base}.note`, { side })}
      </p>
    </Block>
  );
}

function RepeatedStep() {
  const { t } = useTranslation();
  const say = useSay();
  const base = 'signedFoundation.lesson.powers.steps.repeated';
  const [b, setB] = useState(3);
  const [e, setE] = useState(4);
  const value = b ** e;
  return (
    <Block>
      <p className="mdl-text">{t(`${base}.intro`)}</p>
      <p className="mdl-text mdl-note">{t(`${base}.base`)}</p>
      <Choice options={[2, 3, 4, 5]} value={b} onChange={setB} label={t(`${base}.base`)} testId="prl-base" render={(option) => <MathExpr>{String(option)}</MathExpr>} />
      <p className="mdl-text mdl-note">{t(`${base}.exp`)}</p>
      <Choice options={[2, 3, 4]} value={e} onChange={setE} label={t(`${base}.exp`)} testId="prl-exp" render={(option) => <MathExpr>{String(option)}</MathExpr>} />
      <Equation testId="prl-repeated-equation">{`${b}^${e} = ${Array.from({ length: e }, () => b).join(' × ')} = ${value}`}</Equation>
      <p className="mdl-text mdl-note">{say(`${base}.baseNote`, { base: b })}</p>
      <p className="mdl-text mdl-note">{say(`${base}.expNote`, { exp: e })}</p>
      <p className="mdl-text mdl-note" role="status" data-testid="prl-not-product">
        {say(`${base}.notProduct`, { base: b, exp: e, value, times: b * e })}
      </p>
    </Block>
  );
}

const BRACKET_CASES = ['inside', 'outside', 'cube'] as const;
const BRACKET_ROWS: Record<(typeof BRACKET_CASES)[number], string[]> = {
  inside: ['(-3)^2', '(-3) × (-3)', '9'],
  outside: ['-3^2', '-(3 × 3)', '-9'],
  cube: ['(-3)^3', '(-3) × (-3) × (-3)', '-27'],
};
const BRACKET_LABEL: Record<(typeof BRACKET_CASES)[number], string> = { inside: '(-3)^2', outside: '-3^2', cube: '(-3)^3' };

function BracketStep() {
  const { t } = useTranslation();
  const base = 'signedFoundation.lesson.powers.steps.bracket';
  const [pick, setPick] = useState<(typeof BRACKET_CASES)[number]>('inside');
  return (
    <Block>
      <p className="mdl-text">{t(`${base}.intro`)}</p>
      <Choice
        options={[...BRACKET_CASES]}
        value={pick}
        onChange={setPick}
        label={t(`${base}.pick`)}
        testId="prl-bracket"
        render={(option) => <MathExpr>{display(BRACKET_LABEL[option])}</MathExpr>}
      />
      {lines(BRACKET_ROWS[pick], 'prl-bracket-lines')}
      <p className="mdl-text mdl-note" role="status" data-testid="prl-bracket-note">
        {t(`${base}.${pick}`)}
      </p>
    </Block>
  );
}

function ParityStep() {
  const { t } = useTranslation();
  const say = useSay();
  const base = 'signedFoundation.lesson.powers.steps.parity';
  const [exp, setExp] = useState(1);
  const rows = Array.from({ length: exp }, (_, index) => {
    const k = index + 1;
    return `(-2)^${k} = ${(-2) ** k}`;
  });
  const positive = exp % 2 === 0;
  return (
    <Block>
      <p className="mdl-text">{t(`${base}.intro`)}</p>
      {lines(rows, 'prl-parity-rows')}
      <div className="mdl-choice">
        <button type="button" className="btn btn-secondary" data-testid="prl-parity-next" disabled={exp >= 6} onClick={() => setExp(exp + 1)}>
          {t(`${base}.next`)}
        </button>
        <button type="button" className="btn btn-secondary" data-testid="prl-parity-reset" disabled={exp === 1} onClick={() => setExp(1)}>
          {t(`${base}.reset`)}
        </button>
      </div>
      <p className="mdl-text mdl-note" role="status" data-testid="prl-parity-note">
        {say(`${base}.note`, { sign: t(`${base}.${positive ? 'positive' : 'negative'}`), count: exp })}
      </p>
    </Block>
  );
}

const GROW_BASES = ['3', '1/2', '1', '0', '-1', '-2'] as const;

function GrowStep() {
  const { t } = useTranslation();
  const base = 'signedFoundation.lesson.powers.steps.grow';
  const [pick, setPick] = useState<(typeof GROW_BASES)[number]>('3');
  const [n, d = 1] = pick.split('/').map(Number);
  const b = rat(n, d);
  const rows = [1, 2, 3, 4].map((k) => {
    const value = powRational(b, k);
    const shown = d === 1 ? (n < 0 ? `(${n})` : `${n}`) : `(${pick})`;
    return `${shown}^${k} = ${value ? formatRational(value) : '?'}`;
  });
  const kind = pick === '1' ? 'one' : pick === '0' ? 'zero' : pick === '-1' ? 'minusOne' : n < 0 ? 'negative' : n / d < 1 ? 'small' : 'big';
  return (
    <Block>
      <p className="mdl-text">{t(`${base}.intro`)}</p>
      <Choice options={[...GROW_BASES]} value={pick} onChange={setPick} label={t(`${base}.pick`)} testId="prl-grow" render={(option) => <MathExpr>{display(option)}</MathExpr>} />
      {lines(rows, 'prl-grow-rows')}
      <p className="mdl-text mdl-note" role="status" data-testid="prl-grow-note">
        {t(`${base}.${kind}`)}
      </p>
    </Block>
  );
}

export function PowersLesson({ toPractice }: { toPractice: ReactNode }) {
  const { t } = useTranslation();
  const base = 'signedFoundation.lesson.powers.steps';
  const steps: LessonStep[] = [
    { id: 'area', title: t(`${base}.area.title`), body: <AreaStep /> },
    { id: 'repeated', title: t(`${base}.repeated.title`), body: <RepeatedStep /> },
    { id: 'bracket', title: t(`${base}.bracket.title`), body: <BracketStep /> },
    { id: 'parity', title: t(`${base}.parity.title`), body: <ParityStep /> },
    { id: 'grow', title: t(`${base}.grow.title`), body: <GrowStep /> },
    { id: 'order', title: t(`${base}.order.title`), body: <SolverStep key="order" base={`${base}.order`} expression="-2^2 + 3 × (-2)" /> },
  ];
  return <LessonSteps steps={steps} onDone={toPractice} />;
}

// --- square roots ------------------------------------------------------------------------------------------------

const AREAS = [4, 9, 16, 25, 36];

function SideStep() {
  const { t } = useTranslation();
  const say = useSay();
  const base = 'signedFoundation.lesson.roots.steps.side';
  const [area, setArea] = useState(16);
  const side = Math.round(Math.sqrt(area));
  return (
    <Block>
      <p className="mdl-text">{t(`${base}.intro`)}</p>
      <Choice options={AREAS} value={area} onChange={setArea} label={t(`${base}.pick`)} testId="prl-area" render={(option) => <MathExpr>{String(option)}</MathExpr>} />
      <SquareGrid side={side} testId="prl-root-grid" />
      <Equation testId="prl-side-equation">{`√${area} = ${side}`}</Equation>
      <p className="mdl-text mdl-note" role="status" data-testid="prl-side-note">
        {say(`${base}.note`, { area, side })}
      </p>
    </Block>
  );
}

function PrincipalStep() {
  const { t } = useTranslation();
  const base = 'signedFoundation.lesson.roots.steps.principal';
  const [pick, setPick] = useState<'root' | 'solve'>('root');
  return (
    <Block>
      <p className="mdl-text">{t(`${base}.intro`)}</p>
      <Choice options={['root', 'solve'] as const} value={pick} onChange={setPick} label={t(`${base}.pick`)} testId="prl-principal" render={(option) => t(`${base}.${option}Label`)} />
      <Equation testId="prl-principal-equation">{pick === 'root' ? '√16 = 4' : display('x^2 = 16')}</Equation>
      {pick === 'solve' && (
        <Equation testId="prl-principal-solutions">{display('x = 4 , x = -4')}</Equation>
      )}
      <p className="mdl-text mdl-note" role="status" data-testid="prl-principal-note">
        {t(`${base}.${pick}`)}
      </p>
    </Block>
  );
}

const PERFECT = [
  { radicand: '4/9', root: '2/3', kind: 'fraction' },
  { radicand: '25/16', root: '5/4', kind: 'fraction' },
  { radicand: '0.49', root: '0.7', kind: 'decimal' },
  { radicand: '1.44', root: '1.2', kind: 'decimal' },
  { radicand: '0', root: '0', kind: 'zero' },
  { radicand: '1', root: '1', kind: 'one' },
] as const;

function PerfectStep() {
  const { t } = useTranslation();
  const base = 'signedFoundation.lesson.roots.steps.perfect';
  const [pick, setPick] = useState<string>('4/9');
  const item = PERFECT.find((entry) => entry.radicand === pick) ?? PERFECT[0];
  return (
    <Block>
      <p className="mdl-text">{t(`${base}.intro`)}</p>
      <Choice options={PERFECT.map((entry) => entry.radicand)} value={pick} onChange={setPick} label={t(`${base}.pick`)} testId="prl-perfect" render={(option) => <MathExpr>{`√(${option})`}</MathExpr>} />
      <Equation testId="prl-perfect-equation">{`√(${item.radicand}) = ${item.root}`}</Equation>
      <p className="mdl-text mdl-note" role="status" data-testid="prl-perfect-note">
        {t(`${base}.${item.kind}`)}
      </p>
      <Equation testId="prl-perfect-check">{`(${item.root})^2 = ${item.radicand}`}</Equation>
      <p className="mdl-text mdl-note">{t(`${base}.check`)}</p>
    </Block>
  );
}

function BetweenStep() {
  const { t } = useTranslation();
  const say = useSay();
  const base = 'signedFoundation.lesson.roots.steps.between';
  const [n, setN] = useState(20);
  const low = Math.floor(Math.sqrt(n));
  const high = low + 1;
  return (
    <Block>
      <p className="mdl-text">{t(`${base}.intro`)}</p>
      <Choice options={[2, 5, 10, 20, 30, 45]} value={n} onChange={setN} label={t(`${base}.pick`)} testId="prl-between" render={(option) => <MathExpr>{`√${option}`}</MathExpr>} />
      <Equation testId="prl-between-equation">{display(`${low} < √${n} < ${high}`)}</Equation>
      <p className="mdl-text mdl-note" role="status" data-testid="prl-between-note">
        {say(`${base}.note`, { n, low, high, lowSq: low * low, highSq: high * high })}
      </p>
    </Block>
  );
}

const BAR_CASES = ['together', 'apart'] as const;
const BAR_ROWS: Record<(typeof BAR_CASES)[number], string[]> = {
  together: ['√(9 + 16)', '√25', '5'],
  apart: ['√9 + √16', '3 + 4', '7'],
};

function BarStep() {
  const { t } = useTranslation();
  const base = 'signedFoundation.lesson.roots.steps.bar';
  const [pick, setPick] = useState<(typeof BAR_CASES)[number]>('together');
  return (
    <Block>
      <p className="mdl-text">{t(`${base}.intro`)}</p>
      <Choice options={[...BAR_CASES]} value={pick} onChange={setPick} label={t(`${base}.pick`)} testId="prl-bar" render={(option) => <MathExpr>{BAR_ROWS[option][0]}</MathExpr>} />
      {lines(BAR_ROWS[pick], 'prl-bar-lines')}
      <p className="mdl-text mdl-note" role="status" data-testid="prl-bar-note">
        {t(`${base}.${pick}`)}
      </p>
      <p className="mdl-text mdl-note">{t(`${base}.different`)}</p>
    </Block>
  );
}

export function RootsLesson({ toPractice }: { toPractice: ReactNode }) {
  const { t } = useTranslation();
  const base = 'signedFoundation.lesson.roots.steps';
  const steps: LessonStep[] = [
    { id: 'side', title: t(`${base}.side.title`), body: <SideStep /> },
    { id: 'principal', title: t(`${base}.principal.title`), body: <PrincipalStep /> },
    { id: 'perfect', title: t(`${base}.perfect.title`), body: <PerfectStep /> },
    { id: 'between', title: t(`${base}.between.title`), body: <BetweenStep /> },
    { id: 'bar', title: t(`${base}.bar.title`), body: <BarStep /> },
    { id: 'negative', title: t(`${base}.negative.title`), body: <SolverStep key="negative" base={`${base}.negative`} expression="√(5 - 14)" /> },
  ];
  return <LessonSteps steps={steps} onDone={toPractice} />;
}
